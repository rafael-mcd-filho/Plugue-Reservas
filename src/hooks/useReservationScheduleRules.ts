import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { sortReservationScheduleSlotSettings } from '@/lib/reservation-schedule';
import { toast } from 'sonner';

export type ReservationScheduleRuleScope = 'weekly' | 'date_specific' | 'date_range';
export type ReservationAvailabilityMode = 'tables' | 'capacity';

export interface ReservationScheduleSlotSection {
  id?: string;
  section_id: string;
  capacity_guests: number | null;
  enabled: boolean;
  sort_order: number;
}

export interface ReservationScheduleRuleSlot {
  id: string;
  rule_id: string;
  block_id: string;
  time: string;
  is_full?: boolean;
  online_quota_percent?: number | null;
  allow_section_selection?: boolean;
  reservation_schedule_rule_slot_sections?: ReservationScheduleSlotSection[];
  sort_order: number;
  duration_minutes: number | null;
  max_party_size_per_reservation: number | null;
  max_reservations_per_slot: number | null;
  max_guests_per_slot: number | null;
  created_at: string;
}

export interface ReservationScheduleRuleBlock {
  id: string;
  rule_id: string;
  name: string;
  weekdays: number[] | null;
  availability_mode: ReservationAvailabilityMode;
  default_duration_minutes: number | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
  reservation_schedule_rule_slots: ReservationScheduleRuleSlot[];
}

export interface ReservationScheduleRule {
  id: string;
  company_id: string;
  name: string;
  scope: ReservationScheduleRuleScope;
  weekdays: number[] | null;
  start_date: string | null;
  end_date: string | null;
  enabled: boolean;
  priority: number;
  max_party_size_per_reservation: number | null;
  availability_mode: ReservationAvailabilityMode | null;
  publish_at: string | null;
  default_duration_minutes: number | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  reservation_schedule_rule_blocks: ReservationScheduleRuleBlock[];
  reservation_schedule_rule_slots: ReservationScheduleRuleSlot[];
}

// A lista de arquivadas nao precisa dos blocos: mostra apenas identificacao,
// periodo e a data em que a regra saiu do ar.
export type ArchivedReservationScheduleRule = Pick<
  ReservationScheduleRule,
  'id' | 'company_id' | 'name' | 'scope' | 'start_date' | 'end_date' | 'enabled' | 'priority' | 'publish_at' | 'archived_at' | 'created_at'
>;

export interface ReservationScheduleRuleDraft {
  id?: string;
  company_id: string;
  name: string;
  scope: ReservationScheduleRuleScope;
  weekdays: number[] | null;
  start_date: string | null;
  end_date: string | null;
  enabled: boolean;
  priority: number;
  publish_at: string | null;
  blocks: Array<{
    id?: string;
    name: string;
    weekdays: number[] | null;
    availability_mode: ReservationAvailabilityMode;
    slots: Array<{
      time: string;
      is_full: boolean;
      online_quota_percent?: number | null;
      allow_section_selection?: boolean;
      sections?: ReservationScheduleSlotSection[];
      duration_minutes: number | null;
      max_party_size_per_reservation: number | null;
      max_reservations_per_slot: number | null;
      max_guests_per_slot: number | null;
    }>;
  }>;
}

function getErrorMessage(error: unknown) {
  return typeof error === 'object' && error !== null && 'message' in error
    ? String((error as { message?: unknown }).message ?? '')
    : '';
}

function invalidateScheduleRuleQueries(queryClient: ReturnType<typeof useQueryClient>, companyId: string) {
  queryClient.invalidateQueries({ queryKey: ['reservation-schedule-rules', companyId] });
  queryClient.invalidateQueries({ queryKey: ['reservation-schedule-rules-archived', companyId] });
  queryClient.invalidateQueries({ queryKey: ['reservation-schedule-rule-usage', companyId] });
  queryClient.invalidateQueries({ queryKey: ['public-reservation-schedule', companyId] });
  queryClient.invalidateQueries({ queryKey: ['public-reservation-schedules-preview', companyId] });
  queryClient.invalidateQueries({ queryKey: ['public-reservation-schedules-calendar-preview', companyId] });
  queryClient.invalidateQueries({ queryKey: ['public-reservation-booking-context', companyId] });
  queryClient.invalidateQueries({ queryKey: ['public-reservation-section-options', companyId] });
  queryClient.invalidateQueries({ queryKey: ['reservation-pricing-sections', companyId] });
  queryClient.invalidateQueries({ queryKey: ['calendar-public-schedule', companyId] });
  queryClient.invalidateQueries({ queryKey: ['calendar-day-capacity', companyId] });
  queryClient.invalidateQueries({ queryKey: ['calendar-slot-tables', companyId] });
  queryClient.invalidateQueries({ queryKey: ['operator-public-schedule', companyId] });
  queryClient.invalidateQueries({ queryKey: ['operator-public-availability', companyId] });
}

export function useReservationScheduleRules(companyId: string | null | undefined) {
  return useQuery({
    queryKey: ['reservation-schedule-rules', companyId],
    queryFn: async () => {
      const loadRules = (selection: string) => supabase
        .from('reservation_schedule_rules' as any)
        .select(selection)
        .eq('company_id', companyId)
        .is('archived_at', null)
        .order('priority', { ascending: true })
        .order('created_at', { ascending: false });
      let { data, error } = await loadRules('*, reservation_schedule_rule_blocks(*, reservation_schedule_rule_slots(*, reservation_schedule_rule_slot_sections(*))), reservation_schedule_rule_slots(*, reservation_schedule_rule_slot_sections(*))');
      if (error && ['PGRST200', 'PGRST205', '42P01'].includes(error.code)
        && /reservation_schedule_rule_slot_sections/.test([error.message, error.details, error.hint].join(' '))) {
        ({ data, error } = await loadRules('*, reservation_schedule_rule_blocks(*, reservation_schedule_rule_slots(*)), reservation_schedule_rule_slots(*)'));
      }
      if (error) throw error;

      return ((data ?? []) as unknown as ReservationScheduleRule[]).map((rule) => ({
        ...rule,
        reservation_schedule_rule_blocks: [...(rule.reservation_schedule_rule_blocks ?? [])]
          .map((block) => ({
            ...block,
            reservation_schedule_rule_slots: [...(block.reservation_schedule_rule_slots ?? [])]
              .sort((left, right) => left.time.localeCompare(right.time)),
          }))
          .sort((left, right) => left.sort_order - right.sort_order || left.created_at.localeCompare(right.created_at)),
        reservation_schedule_rule_slots: [...(rule.reservation_schedule_rule_slots ?? [])]
          .sort((left, right) => left.time.localeCompare(right.time)),
      }));
    },
    enabled: !!companyId,
  });
}

export function useReservationTableSections(companyId: string, enabled = true) {
  return useQuery({
    queryKey: ['reservation-table-sections', companyId],
    queryFn: async () => {
      const { data, error } = await (supabase.from as any)('table_sections')
        .select('id, name').eq('company_id', companyId).order('sort_order').order('name');
      if (error) throw error;
      return (data ?? []) as Array<{ id: string; name: string }>;
    },
    enabled: enabled && !!companyId,
  });
}

export function useArchivedReservationScheduleRules(companyId: string | null | undefined) {
  return useQuery({
    queryKey: ['reservation-schedule-rules-archived', companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('reservation_schedule_rules' as any)
        .select('id, company_id, name, scope, start_date, end_date, enabled, priority, publish_at, archived_at, created_at')
        .eq('company_id', companyId)
        .not('archived_at', 'is', null)
        .order('archived_at', { ascending: false });

      if (error) throw error;

      return (data ?? []) as unknown as ArchivedReservationScheduleRule[];
    },
    enabled: !!companyId,
  });
}

// Quantas reservas cada regra ja publicou. Regra sem reserva pode ser excluida
// de vez; com reservas, apagar apagaria o vinculo de origem delas.
export function useReservationScheduleRuleUsage(companyId: string | null | undefined) {
  return useQuery({
    queryKey: ['reservation-schedule-rule-usage', companyId],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)('get_reservation_schedule_rule_usage', {
        _company_id: companyId,
      });

      if (error) throw error;

      const usage = new Map<string, number>();
      ((data ?? []) as Array<{ rule_id: string; reservations_count: number | null }>).forEach((row) => {
        usage.set(row.rule_id, Number(row.reservations_count ?? 0));
      });
      return usage;
    },
    enabled: !!companyId,
  });
}

export function useSaveReservationScheduleRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (draft: ReservationScheduleRuleDraft) => {
      if (draft.blocks.some((block) => block.slots.some((slot) => slot.allow_section_selection))) {
        const capability = await (supabase.from as any)('reservation_schedule_rule_slot_sections').select('id').limit(0);
        if (capability.error) throw new Error('A escolha de ambientes ainda não está disponível. Atualize o sistema antes de ativar essa opção.');
      }
      const { data, error } = await (supabase.rpc as any)('upsert_reservation_schedule_rule', {
        _company_id: draft.company_id,
        _rule_id: draft.id ?? null,
        _name: draft.name.trim(),
        _scope: draft.scope,
        _start_date: draft.scope === 'weekly' ? null : draft.start_date,
        _end_date: draft.scope === 'date_range' ? draft.end_date : draft.start_date,
        _enabled: draft.enabled,
        _priority: draft.priority,
        _publish_at: draft.publish_at,
        _blocks: draft.blocks.map((block) => ({
          ...(block.id ? { id: block.id } : {}),
          name: block.name.trim(),
          weekdays: block.weekdays,
          availability_mode: block.availability_mode,
          slots: sortReservationScheduleSlotSettings(block.slots),
        })),
      });

      if (error) throw error;
      return { id: data as string, companyId: draft.company_id, editing: !!draft.id };
    },
    onSuccess: ({ companyId, editing }) => {
      invalidateScheduleRuleQueries(queryClient, companyId);
      toast.success(editing ? 'Regra atualizada.' : 'Regra criada.');
    },
    onError: (error) => {
      toast.error(getErrorMessage(error) || 'Não foi possível salvar a regra.');
    },
  });
}

export function useArchiveReservationScheduleRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, companyId }: { id: string; companyId: string }) => {
      const { error } = await (supabase.rpc as any)('archive_reservation_schedule_rule', {
        _rule_id: id,
      });

      if (error) throw error;
      return companyId;
    },
    onSuccess: (companyId) => {
      invalidateScheduleRuleQueries(queryClient, companyId);
      toast.success('Regra arquivada.');
    },
    onError: (error) => {
      toast.error(getErrorMessage(error) || 'Não foi possível arquivar a regra.');
    },
  });
}

export function useRestoreReservationScheduleRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, companyId }: { id: string; companyId: string }) => {
      const { error } = await (supabase.rpc as any)('restore_reservation_schedule_rule', {
        _rule_id: id,
      });

      if (error) throw error;
      return companyId;
    },
    onSuccess: (companyId) => {
      invalidateScheduleRuleQueries(queryClient, companyId);
      toast.success('Regra restaurada como rascunho. Ative quando quiser usar.');
    },
    onError: (error) => {
      toast.error(getErrorMessage(error) || 'Não foi possível restaurar a regra.');
    },
  });
}

export function useDeleteReservationScheduleRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, companyId }: { id: string; companyId: string }) => {
      const { error } = await (supabase.rpc as any)('delete_reservation_schedule_rule', {
        _rule_id: id,
      });

      if (error) throw error;
      return companyId;
    },
    onSuccess: (companyId) => {
      invalidateScheduleRuleQueries(queryClient, companyId);
      toast.success('Regra excluída.');
    },
    onError: (error) => {
      toast.error(getErrorMessage(error) || 'Não foi possível excluir a regra.');
    },
  });
}
