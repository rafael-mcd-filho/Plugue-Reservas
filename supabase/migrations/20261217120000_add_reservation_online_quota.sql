-- The setting is opt-in per company. Existing schedule rows start without a quota.
ALTER TABLE public.reservation_schedule_rule_slots
  ADD COLUMN IF NOT EXISTS online_quota_percent smallint
    CONSTRAINT reservation_schedule_slot_online_quota_check CHECK (online_quota_percent BETWEEN 1 AND 100);

CREATE INDEX IF NOT EXISTS idx_schedule_slot_online_quota
  ON public.reservation_schedule_rule_slots(rule_id, block_id, time)
  WHERE online_quota_percent IS NOT NULL;

-- Return the smallest number of reservable seats across the intersections
-- between this stay and the protected windows. NULL means no quota applies.
CREATE OR REPLACE FUNCTION public.reservation_online_quota_remaining(
  _company_id uuid, _date date, _time time, _duration integer, _exclude uuid DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  _start timestamp := _date + _time;
  _end timestamp := _start + make_interval(mins => GREATEST(_duration, 1));
  _remaining integer;
BEGIN
  IF _start IS NULL OR _duration IS NULL OR NOT isfinite(_date)
    OR NOT COALESCE(public.company_feature_enabled(_company_id, 'reservation_online_quota'), false)
  THEN RETURN NULL; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.reservation_schedule_rules rule
    JOIN public.reservation_schedule_rule_slots slot ON slot.rule_id = rule.id
    WHERE rule.company_id = _company_id AND rule.enabled AND rule.archived_at IS NULL
      AND slot.online_quota_percent IS NOT NULL
  ) THEN RETURN NULL; END IF;

  WITH service_days AS (
    SELECT day::date AS day
    FROM public.companies c
    CROSS JOIN LATERAL generate_series(
      _start::date - GREATEST(1, ceil(c.reservation_duration / 1440.0)::integer),
      _end::date::timestamp, interval '1 day'
    ) day
    WHERE c.id = _company_id
  ), protected AS MATERIALIZED (
    SELECT GREATEST(_start, service.day + slot.time) AS starts_at,
      LEAST(_end, service.day + slot.time + make_interval(mins =>
        GREATEST(COALESCE(slot.duration_minutes, schedule.default_duration_minutes, c.reservation_duration, 30), 1)
      )) AS ends_at,
      GREATEST(COALESCE(slot.max_guests_per_slot,
        CASE WHEN schedule.availability_mode = 'tables' THEN c.max_guests_per_slot END, 0), 0)
        * slot.online_quota_percent / 100 AS quota
    FROM service_days service
    CROSS JOIN LATERAL public.get_public_reservation_schedule(_company_id, service.day) schedule
    JOIN public.companies c ON c.id = _company_id
    JOIN public.reservation_schedule_rule_slots slot
      ON slot.rule_id = schedule.rule_id AND slot.block_id IS NOT DISTINCT FROM schedule.block_id
    WHERE schedule.source <> 'blocked' AND slot.online_quota_percent IS NOT NULL
  ), stays AS MATERIALIZED (
    SELECT r.date + r.time AS starts_at,
      r.date + r.time + make_interval(mins => GREATEST(COALESCE(r.duration_minutes, 30), 1)) AS ends_at,
      r.party_size
    FROM public.reservations r
    WHERE r.company_id = _company_id
      AND r.date <= _end::date
      AND (r.date >= _start::date - 1 OR r.duration_minutes > 1440)
      AND (r.date + r.time) < _end
      AND (r.date + r.time + make_interval(mins => GREATEST(COALESCE(r.duration_minutes, 30), 1))) > _start
      AND r.id IS DISTINCT FROM _exclude
      AND r.source IS DISTINCT FROM 'waitlist' AND r.origin_waitlist_id IS NULL
      AND public.is_reservation_occupying_capacity(r.id, r.status, r.created_at)
  )
  SELECT min(GREATEST(protected_window.quota - COALESCE(peak.guests, 0), 0))::integer
  INTO _remaining
  FROM protected protected_window
  CROSS JOIN LATERAL (
    SELECT max(occupancy.guests) AS guests
    FROM (
      SELECT sum(sum(event.delta)) OVER (ORDER BY event.event_time) AS guests
      FROM stays stay
      CROSS JOIN LATERAL (VALUES
        (GREATEST(stay.starts_at, protected_window.starts_at), stay.party_size),
        (LEAST(stay.ends_at, protected_window.ends_at), -stay.party_size)
      ) event(event_time, delta)
      WHERE stay.starts_at < protected_window.ends_at AND stay.ends_at > protected_window.starts_at
      GROUP BY event.event_time
    ) occupancy
  ) peak
  WHERE protected_window.starts_at < protected_window.ends_at;

  RETURN _remaining;
END;
$$;

-- A stay can touch quota windows on either side of midnight. Take the same
-- company lock before the existing date, slot, capacity and table locks.
CREATE OR REPLACE FUNCTION public.lock_reservation_online_quota(_company_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF public.company_feature_enabled(_company_id, 'reservation_online_quota') THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('reservation-online-quota|' || _company_id::text, 0));
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_panel_reservation_online_quota_remaining(
  _company_id uuid, _date date, _time time, _reservation_id uuid DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE _actor uuid := public.effective_auth_uid(_company_id);
BEGIN
  IF _actor IS NULL OR NOT (
    public.has_role(_actor, 'superadmin'::public.app_role)
    OR public.has_role_in_company(_actor, 'admin'::public.app_role, _company_id)
    OR public.has_role_in_company(_actor, 'operator'::public.app_role, _company_id)
  ) THEN RAISE EXCEPTION 'Nao autorizado.' USING ERRCODE = '42501'; END IF;

  IF NOT COALESCE(public.company_feature_enabled(_company_id, 'reservation_online_quota'), false) THEN
    RETURN NULL;
  END IF;
  RETURN public.reservation_online_quota_remaining(_company_id, _date, _time,
    public.resolve_reservation_slot_duration(_company_id, _date, _time), _reservation_id);
END;
$$;

REVOKE ALL ON FUNCTION public.reservation_online_quota_remaining(uuid,date,time,integer,uuid),
  public.lock_reservation_online_quota(uuid),
  public.get_panel_reservation_online_quota_remaining(uuid,date,time,uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_panel_reservation_online_quota_remaining(uuid,date,time,uuid) TO authenticated;

-- Targeted changes retain the signatures, grants and previously shipped
-- availability, payment, support-access and table-combination logic.
DO $quota$
DECLARE
  _definition text;
  _anchor text;
  _signature regprocedure;
  _lock record;
BEGIN
  _signature := 'public.get_company_feature_flags(uuid)'::regprocedure;
  _definition := replace(pg_get_functiondef(_signature), E'\r\n', E'\n');
  IF position('reservation_online_quota' IN _definition) = 0 THEN
    _anchor := '''nps_surveys''';
    IF position(_anchor IN _definition) = 0 THEN RAISE EXCEPTION 'Missing quota feature flag anchor'; END IF;
    EXECUTE replace(_definition, _anchor, _anchor || E',\n    ''reservation_online_quota''');
  END IF;

  _signature := 'public.upsert_reservation_schedule_rule(uuid,text,text,uuid,date,date,boolean,integer,timestamptz,jsonb)'::regprocedure;
  _definition := replace(pg_get_functiondef(_signature), E'\r\n', E'\n');
  IF position('_previous_online_quotas' IN _definition) = 0 THEN
    IF position('  _saved_id uuid;' IN _definition) = 0
      OR position('    DELETE FROM public.reservation_schedule_rule_slots' IN _definition) = 0
      OR position('      INSERT INTO public.reservation_schedule_rule_slots (' IN _definition) = 0
      OR position(E'        is_full\n' IN _definition) = 0
      OR position(E'        COALESCE((_slot_item ->> ''is_full'')::boolean, false)\n' IN _definition) = 0
    THEN RAISE EXCEPTION 'Missing quota schedule save anchors'; END IF;
    _definition := replace(_definition, '  _saved_id uuid;', E'  _saved_id uuid;\n  _previous_online_quotas jsonb;\n  _online_quota_percent smallint;');
    _anchor := '    DELETE FROM public.reservation_schedule_rule_slots';
    _definition := replace(_definition, _anchor, $snapshot$
    SELECT jsonb_agg(jsonb_build_object('block_id', slot.block_id, 'days', block.weekdays,
      'time', slot.time, 'percent', slot.online_quota_percent))
    INTO _previous_online_quotas
    FROM public.reservation_schedule_rule_slots slot
    LEFT JOIN public.reservation_schedule_rule_blocks block ON block.id = slot.block_id
    WHERE slot.rule_id = _saved_id AND slot.online_quota_percent IS NOT NULL;

$snapshot$ || _anchor);
    _anchor := '      INSERT INTO public.reservation_schedule_rule_slots (';
    _definition := replace(_definition, _anchor, $validate$
      IF NOT (_slot_item ? 'online_quota_percent') THEN
        -- Old clients and disabled companies can still edit rules. Preserve
        -- stored quotas for the matching block and time when the field is omitted.
        SELECT (old.value ->> 'percent')::smallint INTO _online_quota_percent
        FROM jsonb_array_elements(_previous_online_quotas) old
        WHERE (old.value ->> 'time')::time = (_slot_item ->> 'time')::time
          AND (old.value ->> 'block_id' = _block_item ->> 'id'
            OR old.value -> 'days' = COALESCE(to_jsonb(_block_weekdays), 'null'::jsonb))
        ORDER BY (old.value ->> 'block_id' = _block_item ->> 'id') DESC NULLS LAST
        LIMIT 1;
      ELSIF _slot_item -> 'online_quota_percent' = 'null'::jsonb THEN
        _online_quota_percent := NULL;
      ELSE
        IF NOT COALESCE(public.company_feature_enabled(_company_id, 'reservation_online_quota'), false) THEN
          RAISE EXCEPTION 'Ative a cota online para esta empresa antes de configurar o horario.';
        END IF;
        IF jsonb_typeof(_slot_item -> 'online_quota_percent') <> 'number'
          OR (_slot_item ->> 'online_quota_percent') !~ '^(100|[1-9][0-9]?)$' THEN
          RAISE EXCEPTION 'A cota online deve ser um percentual inteiro de 1 a 100.';
        END IF;
        IF COALESCE(NULLIF(_slot_item ->> 'max_guests_per_slot', '')::integer,
          CASE WHEN _mode = 'tables' THEN
            (SELECT max_guests_per_slot FROM public.companies WHERE id = _company_id)
          END, 0) <= 0 THEN
          RAISE EXCEPTION 'Defina a capacidade total para configurar a cota online deste horario.';
        END IF;
        _online_quota_percent := (_slot_item ->> 'online_quota_percent')::smallint;
      END IF;
$validate$ || _anchor);
    _definition := replace(_definition, E'        is_full\n', E'        is_full,\n        online_quota_percent\n');
    _definition := replace(_definition, E'        COALESCE((_slot_item ->> ''is_full'')::boolean, false)\n',
      E'        COALESCE((_slot_item ->> ''is_full'')::boolean, false),\n        _online_quota_percent\n');
    EXECUTE _definition;
  END IF;

  _signature := 'public.get_public_reservation_availability(uuid,date,integer)'::regprocedure;
  _definition := replace(pg_get_functiondef(_signature), E'\r\n', E'\n');
  IF position('online_quota.remaining' IN _definition) = 0 THEN
    IF position(E'      ELSE true\n    END,\n    CASE' IN _definition) = 0
      OR position(E'      ELSE NULL\n    END,\n    metrics.total_units' IN _definition) = 0
      OR position(E'  FROM normalized_metrics metrics\n  WHERE' IN _definition) = 0
    THEN RAISE EXCEPTION 'Missing quota availability anchors'; END IF;
    _definition := replace(_definition, E'      ELSE true\n    END,\n    CASE',
      E'      WHEN online_quota.remaining < _party_size THEN false\n      ELSE true\n    END,\n    CASE');
    _definition := replace(_definition, E'      ELSE NULL\n    END,\n    metrics.total_units',
      E'      WHEN online_quota.remaining < _party_size THEN ''online_quota''\n      ELSE NULL\n    END,\n    metrics.total_units');
    _definition := replace(_definition, E'  FROM normalized_metrics metrics\n  WHERE', $availability$  FROM normalized_metrics metrics
  CROSS JOIN LATERAL (
    SELECT CASE WHEN (SELECT public.company_feature_enabled(_company_id, 'reservation_online_quota'))
      THEN public.reservation_online_quota_remaining(_company_id, _date, metrics.time_slot, metrics.duration_minutes)
    END AS remaining
    OFFSET 0
  ) online_quota
  WHERE$availability$);
    EXECUTE _definition;
  END IF;

  FOR _lock IN
    SELECT * FROM (VALUES
      ('public.create_public_reservation(jsonb,text)', '_company_id',
        E'  PERFORM pg_advisory_xact_lock(\n    hashtextextended(format(''reservation-date|'),
      ('public.create_panel_reservation(uuid,date,time,integer,text,text,text,date,text,text,uuid,boolean,text,text)',
        '_company_id', E'  PERFORM pg_advisory_xact_lock(\n    hashtextextended(format(''reservation-slot|'),
      ('public.update_panel_reservation(uuid,date,time,integer,text,text,text,text,text,uuid,boolean,boolean,text)',
        '_reservation.company_id', E'  PERFORM pg_advisory_xact_lock(\n    hashtextextended(format(''reservation-slot|'),
      ('public.change_public_reservation(text,text,date,time,integer,timestamptz,uuid)', '_entry.company_id',
        '  -- Lock both dates in a fixed order'),
      ('public.confirm_reservation_payment(uuid,uuid,text,timestamptz,jsonb,text)', '_company_id',
        '    _duration := GREATEST(COALESCE(_reservation.duration_minutes, 30), 1);')
    ) locks(signature, company_expression, anchor)
  LOOP
    _signature := _lock.signature::regprocedure;
    _definition := replace(pg_get_functiondef(_signature), E'\r\n', E'\n');
    IF position('PERFORM public.lock_reservation_online_quota' IN _definition) = 0 THEN
      IF position(_lock.anchor IN _definition) = 0 THEN RAISE EXCEPTION 'Missing quota lock anchor for %', _signature; END IF;
      EXECUTE replace(_definition, _lock.anchor,
        format(E'%sPERFORM public.lock_reservation_online_quota(%s);\n',
          substring(_lock.anchor FROM '^ *'), _lock.company_expression) || _lock.anchor);
    END IF;
  END LOOP;

  _signature := 'public.create_public_reservation(jsonb,text)'::regprocedure;
  _definition := replace(pg_get_functiondef(_signature), E'\r\n', E'\n');
  IF position('PRQ01' IN _definition) = 0 THEN
    _anchor := '  -- reservation_section_pricing_resolution:';
    IF position(_anchor IN _definition) = 0 THEN RAISE EXCEPTION 'Missing quota public creation anchor'; END IF;
    EXECUTE replace(_definition, _anchor, $submit$
  IF public.reservation_online_quota_remaining(_company_id, _date, _time, _duration_minutes) < _party_size THEN
    RAISE EXCEPTION 'Este horário está lotado. Escolha outro horário.' USING ERRCODE = 'PRQ01';
  END IF;

$submit$ || _anchor);
  END IF;

  _signature := 'public._public_reservation_change_slot(uuid,date,time,integer)'::regprocedure;
  _definition := replace(pg_get_functiondef(_signature), E'\r\n', E'\n');
  IF position('public.reservation_online_quota_remaining' IN _definition) = 0 THEN
    _anchor := '  IF _reason IS NULL AND COALESCE(_schedule.availability_mode';
    IF position(_anchor IN _definition) = 0 THEN RAISE EXCEPTION 'Missing quota public change anchor'; END IF;
    EXECUTE replace(_definition, _anchor, $change$
  IF _reason IS NULL AND
    public.reservation_online_quota_remaining(_entry.company_id, _date, _time, _duration, _entry.id) < _party_size
  THEN _reason := 'full'; END IF;

$change$ || _anchor);
  END IF;

  _signature := 'public.confirm_reservation_payment(uuid,uuid,text,timestamptz,jsonb,text)'::regprocedure;
  _definition := replace(pg_get_functiondef(_signature), E'\r\n', E'\n');
  IF position('public.reservation_online_quota_remaining' IN _definition) = 0 THEN
    _anchor := E'    IF _conflict THEN\n      _late := true;';
    IF position(_anchor IN _definition) = 0 THEN RAISE EXCEPTION 'Missing quota payment confirmation anchor'; END IF;
    EXECUTE replace(_definition, _anchor, $payment$
    IF public.reservation_online_quota_remaining(
      _company_id, _reservation.date, _reservation.time, _duration, _reservation.id
    ) < _reservation.party_size THEN _conflict := true; END IF;
$payment$ || _anchor);
  END IF;

  _signature := 'public.get_public_reservation_section_options(uuid,date,time,integer)'::regprocedure;
  _definition := replace(pg_get_functiondef(_signature), E'\r\n', E'\n');
  IF position('online_quota_reached' IN _definition) = 0 THEN
    _anchor := '  SELECT id INTO _map_id FROM public.get_active_table_map';
    IF position(_anchor IN _definition) = 0 THEN RAISE EXCEPTION 'Missing quota section options anchor'; END IF;
    EXECUTE replace(_definition, _anchor, $sections$  IF _availability.unavailable_reason = 'online_quota' THEN
    RETURN jsonb_build_object('enabled', true, 'rule_id', _rule.id, 'options', '[]'::jsonb, 'online_quota_reached', true);
  END IF;
$sections$ || _anchor);
  END IF;
END;
$quota$;
