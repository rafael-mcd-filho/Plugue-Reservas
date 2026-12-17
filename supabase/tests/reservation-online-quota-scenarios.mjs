import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export async function runReservationOnlineQuotaScenarios({
  db, company, otherCompany, admin, operator, outsider, premium, actor, loadFunction, migration,
}) {
  const query = (sql, args = []) => db.query(sql, args);
  const value = async (sql, args = []) => (await query(sql, args)).rows[0]?.value;
  const owner = () => db.exec('RESET ROLE');
  await owner();
  await db.exec(`
    ALTER TABLE companies ADD COLUMN plan_tier text DEFAULT 'enterprise',
      ADD COLUMN opening_hours jsonb, ADD COLUMN reservation_slot_interval_minutes integer;
    CREATE TABLE company_feature_overrides(company_id uuid, feature_key text, enabled boolean,
      PRIMARY KEY(company_id, feature_key));
    ALTER TABLE reservations ADD COLUMN origin_waitlist_id uuid, ADD COLUMN checked_in_at timestamptz;
    ALTER TABLE reservation_schedule_rules ADD COLUMN created_at timestamptz DEFAULT now(),
      ADD COLUMN updated_at timestamptz DEFAULT now();
    ALTER TABLE reservation_schedule_rule_blocks ADD COLUMN created_at timestamptz DEFAULT now(),
      ADD COLUMN updated_at timestamptz DEFAULT now();
    CREATE TABLE reservation_public_change_requests(reservation_id uuid, request_id uuid, fingerprint jsonb, result jsonb);
    CREATE TABLE public_rate_limits(scope text, identifier text, company_id uuid, created_at timestamptz DEFAULT now());
    DROP FUNCTION public.get_public_reservation_schedule(uuid,date);
  `);
  await loadFunction('20260608130000_sync_nps_feature_config', 'company_feature_enabled');
  await loadFunction('20260608130000_sync_nps_feature_config', 'get_company_feature_flags');
  await loadFunction('20260608150000_reservation_capacity_schedule_foundation', 'get_public_reservation_schedule');
  await loadFunction('20260608150000_reservation_capacity_schedule_foundation', 'resolve_reservation_slot_duration');
  for (const name of [
    '_public_reservation_change_snapshot', '_public_reservation_change_reason',
    'get_public_reservation_change_options', 'change_public_reservation',
  ]) await loadFunction('20261122150000_public_reservation_changes', name);
  await db.exec('UPDATE companies SET public_reservation_changes_enabled = true, max_guests_per_slot = 100');

  const quotaMigration = await migration('20261217120000_add_reservation_online_quota');
  await db.exec(quotaMigration);
  await db.exec(quotaMigration);
  assert.equal(await value('SELECT count(*)::int value FROM reservation_schedule_rule_slots WHERE online_quota_percent IS NOT NULL'), 0);
  assert.equal(await value("SELECT company_feature_enabled($1,'reservation_online_quota') value", [company]), false);
  assert.equal(await value("SELECT company_feature_enabled($1,'reservation_online_quota') value", [otherCompany]), false);
  assert.equal(await value("SELECT has_function_privilege('anon','reservation_online_quota_remaining(uuid,date,time,integer,uuid)','EXECUTE') value"), false);
  assert.equal(await value("SELECT has_function_privilege('anon','get_panel_reservation_online_quota_remaining(uuid,date,time,uuid)','EXECUTE') value"), false);

  const enable = (enabled) => query(
    "INSERT INTO company_feature_overrides VALUES($1,'reservation_online_quota',$2) ON CONFLICT(company_id,feature_key) DO UPDATE SET enabled=EXCLUDED.enabled",
    [company, enabled],
  );
  const saturday = await value("SELECT (current_date + (13 - extract(dow FROM current_date)::integer) % 7 + 7)::text value");
  const sunday = await value('SELECT ($1::date+1)::text value', [saturday]);
  const monday = await value('SELECT ($1::date+2)::text value', [saturday]);
  const dateSpecific = await value('SELECT ($1::date+7)::text value', [saturday]);
  const slot = (time, duration_minutes, online_quota_percent, max_guests_per_slot = 100) => ({
    time, duration_minutes, online_quota_percent, max_guests_per_slot,
  });
  const weekend = [
    { name: 'Sábado', weekdays: [6], availability_mode: 'capacity', slots: [
      slot('19:00', 60), slot('20:00', 120), slot('20:30', 120), slot('21:00', 120, 40),
      slot('22:00', 60), slot('23:30', 90, 40),
    ] },
    { name: 'Domingo', weekdays: [0], availability_mode: 'capacity', slots: [slot('00:00', 60), slot('19:00', 60)] },
    { name: 'Dias úteis', weekdays: [1, 2, 3, 4, 5], availability_mode: 'capacity', slots: [slot('21:00', 120)] },
  ];
  const save = (blocks, id = null, date = null) => value(
    'SELECT upsert_reservation_schedule_rule($1,$2,$3,$4,$5,$5,true,100,NULL,$6) value',
    [company, 'Agenda da cota online', date ? 'date_specific' : 'weekly', id, date, JSON.stringify(blocks)],
  );
  await actor('authenticated', admin);
  await assert.rejects(save(weekend), /Ative a cota online/);
  await owner();
  await enable(true);
  await actor('authenticated', admin);
  assert.equal(await value("SELECT enabled value FROM get_company_feature_flags($1) WHERE feature_key='reservation_online_quota'", [company]), true);
  const ruleId = await save(weekend);
  const malformed = (percent, capacity = 100) => [{ name: 'Teste', weekdays: [6], availability_mode: 'tables',
    slots: [slot('21:00', 120, percent, capacity)] }];
  for (const percent of [-1, 0, 101, 1.5, '40', true]) {
    await assert.rejects(save(malformed(percent), ruleId), /percentual inteiro/);
  }
  await owner();
  await query('UPDATE companies SET max_guests_per_slot=0 WHERE id=$1', [company]);
  await actor('authenticated', admin);
  await assert.rejects(save(malformed(40, null), ruleId), /Defina a capacidade total/);
  await owner();
  await query('UPDATE companies SET max_guests_per_slot=100 WHERE id=$1', [company]);
  const emptySlots = weekend.map(block => ({ ...block, slots: block.slots.map(({ online_quota_percent, ...rest }) => rest) }));
  await enable(false);
  await actor('authenticated', admin);
  await save(emptySlots, ruleId);
  await owner();
  assert.equal(await value('SELECT count(*)::int value FROM reservation_schedule_rule_slots WHERE rule_id=$1 AND online_quota_percent=40', [ruleId]), 2);
  await enable(true);

  const remaining = (day, time, duration, exclude = null) => value(
    'SELECT reservation_online_quota_remaining($1,$2,$3,$4,$5) value',
    [company, day, time, duration, exclude],
  );
  const staff = (day, time, guests) => value(
    "SELECT to_jsonb(create_panel_reservation($1,$2,$3,$4,'Reserva manual','+5511999999999')) value",
    [company, day, time, guests],
  );
  const book = (day, time, party_size, status = 'confirmed', extra = {}) => value(
    'SELECT to_jsonb(create_public_reservation($1,$2)) value',
    [JSON.stringify({ company_id: company, date: day, time, party_size, guest_name: 'Reserva pública',
      guest_phone: '+5511999999999', public_tracking_code: randomUUID(), ...extra }), status],
  );
  const available = (day, time, guests, id = company) => value(
    'SELECT to_jsonb(a) value FROM get_public_reservation_availability($1,$2,$3) a WHERE time_slot=$4::time',
    [id, day, guests, time],
  );
  const quotaLockHeld = () => value(`SELECT EXISTS (
    SELECT 1 FROM pg_locks WHERE locktype='advisory' AND granted AND objsubid=1
      AND classid::bigint=((hashtextextended('reservation-online-quota|' || $1::text,0)>>32)&4294967295)
      AND objid::bigint=(hashtextextended('reservation-online-quota|' || $1::text,0)&4294967295)
  ) value`, [company]);

  await actor('authenticated', operator);
  await staff(saturday, '20:00', 30);
  await staff(saturday, '22:00', 30);
  const movable = await staff(saturday, '19:00', 9);
  await owner();
  await query(`INSERT INTO reservations(company_id,date,time,party_size,duration_minutes,status,source,created_in_mode)
    VALUES ($1,$2,'21:00',5,90,'checked_in','waitlist','capacity'),
           ($1,$2,'21:00',50,60,'cancelled','reservation','capacity')`, [company, saturday]);

  assert.equal(await remaining(saturday, '21:00', 120), 10, 'simultaneous occupancy, rather than the sum of successive groups');
  assert.equal(await remaining(saturday, '19:00', 120), null, 'a stay ending at 21:00 touches no protected minute');
  assert.equal(await remaining(monday, '21:00', 120), null, 'weekly quota is limited to configured days');
  await actor('authenticated', operator);
  assert.equal(await value('SELECT get_panel_reservation_online_quota_remaining($1,$2,$3) value', [company, saturday, '21:00']), 10);
  await actor('authenticated', outsider);
  await assert.rejects(value('SELECT get_panel_reservation_online_quota_remaining($1,$2,$3) value', [company, saturday, '21:00']), { code: '42501' });

  await actor('anon');
  const before = await available(saturday, '20:30', 11);
  assert.equal(before.unavailable_reason, 'online_quota', 'a non-configured arrival can overlap the protected stay');
  assert.equal(before.max_guests_per_slot, 100, 'physical capacity is preserved');
  const context = await value('SELECT to_jsonb(c) value FROM get_public_reservation_booking_context($1,$2,11) c WHERE time_slot=\'20:30\'', [company, saturday]);
  assert.equal(context.available, false);
  await assert.rejects(book(saturday, '20:30', 11), { code: 'PRQ01' });
  await owner();
  await db.exec('BEGIN');
  await actor('anon');
  const held = await book(saturday, '20:30', 10, 'pending_payment');
  assert.equal(await quotaLockHeld(), true);
  await db.exec('COMMIT');
  assert.equal((await available(saturday, '21:00', 1)).unavailable_reason, 'online_quota');
  await assert.rejects(book(saturday, '21:00', 1), { code: 'PRQ01' });

  await owner();
  await query("UPDATE reservations SET public_tracking_code=$2 WHERE id=$1", [movable.id, randomUUID()]);
  const tracking = await value("SELECT to_jsonb(r) value FROM reservations r WHERE id=$1", [movable.id]);
  await actor('anon');
  const offered = await value('SELECT get_public_reservation_change_options($1,$2,$3,9) value',
    [tracking.public_tracking_code, 'quota-preview', saturday]);
  assert.equal(offered.slots.find(option => option.time === '21:00').reason, 'full');
  const change = await value("SELECT change_public_reservation($1,'quota-submit',$2,'21:00',9,$3,$4) value",
    [tracking.public_tracking_code, saturday, tracking.updated_at, randomUUID()]);
  assert.equal(change.reason, 'full');
  assert.equal(change.changed, false);

  await actor('authenticated', operator);
  await staff(saturday, '21:00', 1);
  await staff(saturday, '23:30', 40);
  await actor('anon');
  assert.equal((await available(sunday, '00:00', 1)).unavailable_reason, 'online_quota');
  await assert.rejects(book(sunday, '00:00', 1), { code: 'PRQ01' });
  await owner();
  assert.equal(await remaining(saturday, '20:30', 240), 0, 'the smallest quota wins when the stay intersects two windows');
  assert.equal(await remaining(saturday, '20:30', 120, held.id), 9, 'editing can exclude the existing reservation');

  const expired = await value(`INSERT INTO reservations(company_id,date,time,party_size,duration_minutes,status,source,created_in_mode)
    VALUES($1,$2,'21:00',1,120,'payment_expired','reservation','capacity') RETURNING id value`, [company, saturday]);
  const payment = await value(`INSERT INTO reservation_payments(company_id,reservation_id,base_amount,charged_amount,billing_type,status,expires_at)
    VALUES($1,$2,20,20,'PIX','expired',now()-interval '1 hour') RETURNING id value`, [company, expired]);
  await actor('service_role');
  const late = await value("SELECT confirm_reservation_payment($1,$2,'RECEIVED',now(),'{}'::jsonb,'quota-test') value", [payment, company]);
  assert.equal(late.status, 'late_paid');
  await owner();
  assert.equal(await value('SELECT status value FROM reservations WHERE id=$1', [expired]), 'paid_after_expiration');

  await actor('authenticated', admin);
  const exceptionId = await save([{ name: 'Exceção', availability_mode: 'tables',
    slots: [slot('21:00', 120, 40, null)] }], null, dateSpecific);
  await owner();
  assert.equal(await remaining(dateSpecific, '21:00', 120), 40, 'table mode uses the global limit when slot capacity is empty');
  await actor('authenticated', admin);
  await save([{ name: 'Exceção', availability_mode: 'tables', slots: [{
    ...slot('21:00', 120, 4, null), allow_section_selection: true, sections: [{ section_id: premium }],
  }] }], exceptionId, dateSpecific);
  await actor('anon');
  assert.equal((await available(dateSpecific, '21:00', 5)).unavailable_reason, 'online_quota');
  const sections = await value("SELECT get_public_reservation_section_options($1,$2,'21:00',5) value", [company, dateSpecific]);
  assert.equal(sections.online_quota_reached, true);
  await assert.rejects(book(dateSpecific, '21:00', 5, 'confirmed', { selected_section_id: premium }), { code: 'PRQ01' });
  await actor('authenticated', admin);
  await save([{ name: 'Exceção', availability_mode: 'tables', slots: [slot('21:00', 120, null, null)] }], exceptionId, dateSpecific);
  await owner();
  assert.equal(await remaining(dateSpecific, '21:00', 120), null, 'explicitly empty quota clears it, and the exception supersedes the weekly rule');

  await query(`WITH rule AS (
    INSERT INTO reservation_schedule_rules(company_id,name,scope,enabled,priority,availability_mode)
    VALUES($1,'Outra unidade','weekly',true,100,'capacity') RETURNING id
  ), block AS (
    INSERT INTO reservation_schedule_rule_blocks(rule_id,name,weekdays,availability_mode,sort_order)
    SELECT id,'Sábado',ARRAY[6],'capacity',10 FROM rule RETURNING id,rule_id
  )
  INSERT INTO reservation_schedule_rule_slots(rule_id,block_id,time,online_quota_percent,max_guests_per_slot)
    SELECT rule_id,id,'21:00',1,100 FROM block`, [otherCompany]);
  assert.equal(await value('SELECT reservation_online_quota_remaining($1,$2,$3,120) value', [otherCompany, saturday, '21:00']), null);
  assert.equal((await available(saturday, '21:00', 20, otherCompany)).available, true);
  await enable(false);
  await actor('anon');
  assert.equal((await available(saturday, '21:00', 1)).available, true);
  await owner();
  await db.exec('BEGIN');
  await actor('anon');
  await book(saturday, '21:00', 1);
  assert.equal(await quotaLockHeld(), false);
  await db.exec('COMMIT');
  console.log('Online quota SQL regressions passed: opt-in, rule persistence, peak occupancy, midnight, public creation, operator override, customer change and late payment.');
}
