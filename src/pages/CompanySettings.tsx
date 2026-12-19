import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import {
  Save,
  Clock,
  CreditCard,
  MapPin,
  Info,
  Instagram,
  Loader2,
  MessageCircle,
  Phone,
  Trash2,
  Upload,
  Megaphone,
  ImageIcon,
  Video,
  Users,
  Copy,
  Eye,
  Banknote,
  QrCode,
  Wallet,
  CalendarCheck,
  Globe,
  LayoutTemplate,
  ChevronLeft,
  ChevronRight,
  type LucideIcon,
} from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import BlockedDatesTab from '@/components/company/BlockedDatesTab';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PhoneInput } from '@/components/ui/phone-input';
import { normalizePhoneE164 } from '@/lib/phone';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { RichTextEditor } from '@/components/ui/rich-text-editor';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import type { Company } from '@/hooks/useCompanies';
import InfoTooltip from '@/components/dashboard/InfoTooltip';
import { useCompanyFeatureFlags } from '@/hooks/useCompanyFeatures';
import { useUnsavedChangesWarning } from '@/hooks/useUnsavedChangesWarning';
import { useCompanySlug } from '@/contexts/CompanySlugContext';
import { getGoogleMapsEmbedUrl, normalizeGoogleMapsEmbedInput } from '@/lib/maps';
import {
  DEFAULT_PUBLIC_RESERVATION_EXIT_PROMPT_PRIMARY_TEXT,
  DEFAULT_PUBLIC_RESERVATION_EXIT_PROMPT_PRIMARY_TEXT_SIZE,
  DEFAULT_PUBLIC_RESERVATION_EXIT_PROMPT_SECONDARY_TEXT,
  DEFAULT_PUBLIC_RESERVATION_EXIT_PROMPT_SECONDARY_TEXT_SIZE,
  PUBLIC_RESERVATION_EXIT_PROMPT_SIZE_OPTIONS,
  PUBLIC_RESERVATION_EXIT_PROMPT_TEXT_HELPER,
  getPublicReservationExitPromptTextClassName,
  getPublicReservationExitPromptTextValue,
  normalizePublicReservationExitPromptTextSize,
  renderPublicReservationExitPromptText,
  type PublicReservationExitPromptMarkupTag,
} from '@/lib/publicReservationExitPrompt';
import { cn } from '@/lib/utils';
import { toSafeRichTextHtml } from '@/lib/richText';
import { getPhoneValidationMessage, normalizeInstagramHandle } from '@/lib/validation';
import { normalizeLargePartyThreshold, normalizeReservationLateToleranceMinutes } from '@/lib/reservation-flow';
import {
  getCompanyHeroMediaStoragePath,
  HERO_MEDIA_MAX_IMAGES,
  partitionPendingHeroMediaUploads,
  validateHeroMediaFiles,
  type HeroMediaType,
  type PendingHeroMediaUploadRecord,
} from '@/lib/hero-media';
import {
  DEFAULT_COMPANY_TIME_ZONE,
  buildCompanyTimeZoneOptions,
  normalizeCompanyTimeZone,
} from '@/lib/company-time-zones';
import { ReservationScheduleRulesCard } from '@/components/company/ReservationScheduleRulesCard';
import { PublicReservationChangesSettings } from '@/components/settings/PublicReservationChangesSettings';
import OpeningHoursCard from '@/components/settings/OpeningHoursCard';
import {
  DEFAULT_PUBLIC_RESERVATION_CHANGE_MIN_NOTICE_MINUTES,
  parsePublicReservationChangeMinNoticeMinutes,
} from '@/lib/public-reservation-change-settings';
import {
  COMPANY_SETTINGS_SECTION_DESCRIPTIONS,
  COMPANY_SETTINGS_SECTION_LABELS,
  getCompanySettingsSectionPath,
  isCompanySettingsSection,
  resolveCompanySettingsSection,
  type CompanySettingsSection,
} from '@/lib/company-settings-sections';

interface OpeningHour {
  day: string;
  open: string;
  close: string;
  closed?: boolean;
}

interface CompanyPublicNoticeSettings {
  id: string;
  company_id: string;
  text: string | null;
  image_url: string | null;
  is_active: boolean;
  active_until: string | null;
}

interface CompanyNpsConfigSettings {
  company_id: string;
  google_review_url: string | null;
}

const DEFAULT_HOURS: OpeningHour[] = [
  { day: 'Seg', open: '17:30', close: '22:30' },
  { day: 'Ter', open: '17:30', close: '22:30' },
  { day: 'Qua', open: '17:30', close: '22:30' },
  { day: 'Qui', open: '17:30', close: '22:30' },
  { day: 'Sex', open: '17:30', close: '22:30' },
  { day: 'Sáb', open: '17:30', close: '22:30' },
  { day: 'Dom', open: '17:30', close: '22:30' },
];

const PAYMENT_OPTIONS = [
  { key: 'dinheiro', label: 'Dinheiro', description: 'Pagamento em espécie', icon: Banknote },
  { key: 'credito', label: 'Cartão de crédito', description: 'Visa, Mastercard, Elo, etc.', icon: CreditCard },
  { key: 'debito', label: 'Cartão de débito', description: 'Débito à vista', icon: CreditCard },
  { key: 'pix', label: 'Pix', description: 'Transferência instantânea', icon: QrCode },
  { key: 'vale_refeicao', label: 'Vale refeição', description: 'Alelo, Sodexo, VR, etc.', icon: Wallet },
];

const DEFAULT_PAYMENTS: Record<string, boolean> = {
  dinheiro: true,
  credito: true,
  debito: true,
  pix: true,
  vale_refeicao: false,
};

const settingsCardClassName = 'rounded-2xl border border-[rgba(0,0,0,0.08)] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.03)]';
const settingsFieldClassName = 'h-10 w-full rounded-lg border-[rgba(0,0,0,0.14)] bg-white shadow-none';
const settingsTextAreaClassName = 'rounded-xl border-[rgba(0,0,0,0.14)] bg-white shadow-none';
const settingsBadgeClassName = 'flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary';
const SHOW_PUBLIC_WAITLIST_DIRECT_LINK_SETTINGS = false;
const SHOW_PUBLIC_NOTICE_SETTINGS_IN_PUBLIC_TAB = false;
function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}

const settingsFieldGroupClassName = 'flex min-w-0 flex-col gap-2';
const settingsLabelClassName = 'flex min-h-5 items-center gap-1.5 leading-5';
// A página pública reúne três assuntos independentes; cada um vira uma aba para
// a tela caber sem rolagem longa.
const PUBLIC_PAGE_TABS = [
  { value: 'aparencia' as const, label: 'Aparência', icon: ImageIcon },
  { value: 'acoes' as const, label: 'Ações', icon: MessageCircle },
  { value: 'mensagens' as const, label: 'Mensagens', icon: Megaphone },
];

type PublicPageTab = (typeof PUBLIC_PAGE_TABS)[number]['value'];

const PUBLIC_MESSAGE_PREVIEW_TABS = [
  { value: 'aviso' as const, label: 'Aviso' },
  { value: 'recuperacao' as const, label: 'Recuperação' },
];

type PublicMessagePreview = (typeof PUBLIC_MESSAGE_PREVIEW_TABS)[number]['value'];

const PUBLIC_HEADER_STYLE_OPTIONS = [
  {
    value: 'classic' as const,
    label: 'Clássico',
    description: 'Banner escuro com a mídia ao fundo e a logo no topo.',
  },
  {
    value: 'modern' as const,
    label: 'Moderno',
    description: 'Fundo claro com a mídia em destaque e a logo sobreposta.',
  },
];

// Miniatura do topo da pagina publica, so para o lojista comparar os dois estilos.
function PublicHeaderStylePreview({ variant }: { variant: 'classic' | 'modern' }) {
  const faixa = 'rounded-full';

  if (variant === 'modern') {
    return (
      <div className="overflow-hidden rounded-lg border border-[rgba(0,0,0,0.08)] bg-[#F0ECE5] p-2" aria-hidden="true">
        <div className="relative">
          <div className="h-14 rounded-md bg-[linear-gradient(150deg,#7A3608_0%,#3A1B06_55%,#1C1108_100%)]" />
          <div className="absolute -bottom-3 left-1/2 h-6 w-6 -translate-x-1/2 rounded-full bg-[#8B2F2F] ring-2 ring-[#F0ECE5]" />
        </div>
        <div className="mt-5 flex flex-col items-center gap-1.5">
          <span className={cn(faixa, 'h-1.5 w-20 bg-foreground/25')} />
          <span className={cn(faixa, 'h-1 w-12 bg-foreground/15')} />
          <span className="mt-1 h-3 w-full rounded bg-white" />
          <span className="mt-0.5 h-3 w-full rounded bg-primary/70" />
        </div>
      </div>
    );
  }

  return (
    <div
      className="overflow-hidden rounded-lg border border-[rgba(0,0,0,0.08)] p-2"
      style={{ background: 'linear-gradient(170deg, #130D06 0%, #1C1108 50%, #2E1800 100%)' }}
      aria-hidden="true"
    >
      <div className="flex flex-col items-center gap-1.5 py-1">
        <span className="h-6 w-6 rounded-full bg-[#8B2F2F] ring-1 ring-white/20" />
        <span className={cn(faixa, 'h-1.5 w-10 bg-[#F5D08A]/70')} />
        <span className={cn(faixa, 'h-1.5 w-20 bg-white/70')} />
        <span className={cn(faixa, 'h-1 w-12 bg-white/25')} />
        <span className="mt-1 h-3 w-full rounded bg-white/90" />
        <span className="mt-0.5 h-3 w-full rounded bg-primary/80" />
      </div>
    </div>
  );
}
// Painel de configuração: cabeçalho enxuto e conteúdo sem padding próprio, para
// que as linhas encostem nas bordas e as divisórias atravessem o cartão.
function SettingsPanel({
  icon: Icon,
  title,
  description,
  action,
  children,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('overflow-hidden rounded-2xl border border-[rgba(0,0,0,0.08)] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.03)]', className)}>
      <header className="flex items-start justify-between gap-3 border-b border-[rgba(0,0,0,0.06)] px-4 py-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <Icon className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground">{title}</h3>
            {description && <p className="mt-0.5 text-xs leading-snug text-muted-foreground">{description}</p>}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </header>
      {children}
    </section>
  );
}

// Uma configuração por linha: rótulo e explicação à esquerda, controle à direita.
function SettingRow({
  title,
  description,
  control,
  children,
}: {
  title: string;
  description?: string;
  control?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="border-t border-[rgba(0,0,0,0.06)] px-4 py-3 first:border-t-0">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="min-w-0 space-y-0.5">
          <p className="text-sm font-medium text-foreground">{title}</p>
          {description && <p className="text-xs leading-snug text-muted-foreground">{description}</p>}
        </div>
        {control && <div className="shrink-0">{control}</div>}
      </div>
      {children}
    </div>
  );
}

// Moldura de celular para as prévias: o que o visitante vê, no formato em que vê.
function PhonePreviewFrame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[15rem]">
      <div className="overflow-hidden rounded-[1.75rem] border-[5px] border-[#17130f] bg-[#17130f] shadow-[0_18px_38px_rgba(30,18,6,0.2)]">
        <div className="relative aspect-[9/16] overflow-hidden rounded-[1.3rem] bg-white">
          {children}
        </div>
      </div>
      <p className="mt-2 text-center text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
        {label}
      </p>
    </div>
  );
}

// Prévia do topo público: junta mídia, estilo do topo e os botões flutuantes,
// que hoje se configuram em telas diferentes sem nunca aparecerem juntos.
function PublicHeroPreview({
  variant,
  mediaUrl,
  mediaType,
  logoUrl,
  companyName,
  showWhatsapp,
  showHeroReserve,
  showSticky,
}: {
  variant: 'classic' | 'modern';
  mediaUrl?: string;
  mediaType: string;
  logoUrl?: string;
  companyName: string;
  showWhatsapp: boolean;
  showHeroReserve: boolean;
  showSticky: boolean;
}) {
  const media = mediaUrl ? (
    mediaType === 'video' ? (
      <video src={mediaUrl} className="h-full w-full object-cover" muted loop autoPlay playsInline />
    ) : (
      <img src={mediaUrl} alt="" className="h-full w-full object-cover" />
    )
  ) : null;

  const logo = (
    <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-[#8B2F2F] text-[10px] font-semibold text-white ring-2 ring-white/70">
      {logoUrl ? <img src={logoUrl} alt="" className="h-full w-full object-cover" /> : companyName.slice(0, 1).toUpperCase()}
    </span>
  );

  return (
    <div className="relative h-full w-full">
      {variant === 'modern' ? (
        <div className="flex h-full flex-col bg-[#F5F1EA]">
          <div className="relative h-[38%] overflow-hidden rounded-b-[1.1rem] bg-[linear-gradient(150deg,#7A3608_0%,#3A1B06_55%,#1C1108_100%)]">
            {media}
          </div>
          <div className="-mt-4 flex flex-col items-center px-3">
            {logo}
            <p className="mt-1.5 max-w-full truncate text-[11px] font-semibold text-foreground">{companyName}</p>
            <span className="mt-1 h-1 w-10 rounded-full bg-foreground/15" />
            <div className="mt-3 w-full space-y-1.5">
              <span className="block h-6 w-full rounded-lg bg-white shadow-sm" />
              {showHeroReserve && <span className="block h-6 w-full rounded-lg bg-primary" />}
            </div>
          </div>
        </div>
      ) : (
        <div className="relative h-full bg-[linear-gradient(170deg,#130D06_0%,#1C1108_50%,#2E1800_100%)]">
          {media && <div className="absolute inset-0 opacity-55">{media}</div>}
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(10,6,2,0.35)_0%,rgba(10,6,2,0.78)_78%)]" />
          <div className="relative flex h-full flex-col items-center px-3 pt-8">
            {logo}
            <p className="mt-1.5 max-w-full truncate text-[11px] font-semibold text-white">{companyName}</p>
            <span className="mt-1 h-1 w-10 rounded-full bg-[#F5D08A]/70" />
            <div className="mt-auto w-full space-y-1.5 pb-3">
              <span className="block h-6 w-full rounded-lg bg-white/92" />
              {showHeroReserve && <span className="block h-6 w-full rounded-lg bg-primary" />}
            </div>
          </div>
        </div>
      )}

      {showWhatsapp && (
        <span className={`absolute right-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#25D366] shadow-md ${showSticky ? 'bottom-12' : 'bottom-3'}`}>
          <MessageCircle className="h-3.5 w-3.5 text-white" />
        </span>
      )}

      {showSticky && (
        <div className="absolute inset-x-0 bottom-0 border-t border-black/5 bg-white/95 px-3 py-2 backdrop-blur">
          <span className="flex h-7 items-center justify-center rounded-lg bg-primary text-[10px] font-semibold text-primary-foreground">
            Reservar agora
          </span>
        </div>
      )}
    </div>
  );
}

const MAX_LOGO_FILE_SIZE = 2 * 1024 * 1024;
const MAX_NOTICE_IMAGE_FILE_SIZE = 2 * 1024 * 1024;
const COMPANY_SETTINGS_SELECT = 'description, logo_url, time_zone, hero_media_urls, hero_media_url, hero_media_type, opening_hours, payment_methods, address, phone, instagram, whatsapp, show_public_whatsapp_button, show_public_hero_reserve_button, show_public_sticky_reserve_button, show_public_reservation_exit_prompt, public_waitlist_enabled, google_maps_url, reservation_duration, reservation_slot_interval_minutes, max_guests_per_slot, public_header_style, large_party_whatsapp_threshold, reservation_late_tolerance_minutes, public_reservation_exit_prompt_primary_text, public_reservation_exit_prompt_primary_text_size, public_reservation_exit_prompt_secondary_text, public_reservation_exit_prompt_secondary_text_size';
const COMPANY_SETTINGS_SELECT_WITHOUT_HERO_RESERVE = COMPANY_SETTINGS_SELECT.replace('show_public_hero_reserve_button, ', '');
const COMPANY_SETTINGS_SELECT_WITH_LEGACY_HERO_MEDIA = 'description, logo_url, time_zone, hero_media_url, hero_media_type, opening_hours, payment_methods, address, phone, instagram, whatsapp, show_public_whatsapp_button, show_public_sticky_reserve_button, show_public_reservation_exit_prompt, public_waitlist_enabled, google_maps_url, reservation_duration, reservation_slot_interval_minutes, max_guests_per_slot, public_header_style, large_party_whatsapp_threshold, reservation_late_tolerance_minutes, public_reservation_exit_prompt_primary_text, public_reservation_exit_prompt_primary_text_size, public_reservation_exit_prompt_secondary_text, public_reservation_exit_prompt_secondary_text_size';
const COMPANY_SETTINGS_SELECT_WITH_EXIT_PROMPT = 'description, logo_url, time_zone, opening_hours, payment_methods, address, phone, instagram, whatsapp, show_public_whatsapp_button, show_public_sticky_reserve_button, show_public_reservation_exit_prompt, public_waitlist_enabled, google_maps_url, reservation_duration, reservation_slot_interval_minutes, max_guests_per_slot';
const COMPANY_SETTINGS_SELECT_WITH_STICKY = 'description, logo_url, time_zone, opening_hours, payment_methods, address, phone, instagram, whatsapp, show_public_whatsapp_button, show_public_sticky_reserve_button, public_waitlist_enabled, google_maps_url, reservation_duration, reservation_slot_interval_minutes, max_guests_per_slot';
const COMPANY_SETTINGS_SELECT_LEGACY = 'description, logo_url, time_zone, opening_hours, payment_methods, address, phone, instagram, whatsapp, show_public_whatsapp_button, public_waitlist_enabled, google_maps_url, reservation_duration, max_guests_per_slot';

function isMissingCompanySettingsColumnError(error: unknown, columnName: string) {
  const code = typeof error === 'object' && error !== null && 'code' in error ? String((error as { code?: unknown }).code ?? '') : '';
  const message = typeof error === 'object' && error !== null && 'message' in error ? String((error as { message?: unknown }).message ?? '') : '';

  return (code === '42703' || message.toLowerCase().includes('does not exist'))
    && message.includes(columnName);
}

function isMissingAnyCompanySettingsColumnError(error: unknown, columnNames: readonly string[]) {
  return columnNames.some((columnName) => isMissingCompanySettingsColumnError(error, columnName));
}

type CompanyUpdatePayload = Record<string, unknown>;

// Colunas criadas por migracoes recentes: em bancos que ainda nao as receberam a coluna sai do
// payload e o restante do salvamento segue normalmente.
const OPTIONAL_COMPANY_COLUMNS = [
  'hero_media_urls',
  'hero_media_url',
  'hero_media_type',
  'public_header_style',
  'public_reservation_exit_prompt_primary_text',
  'public_reservation_exit_prompt_primary_text_size',
  'public_reservation_exit_prompt_secondary_text',
  'public_reservation_exit_prompt_secondary_text_size',
  'show_public_reservation_exit_prompt',
  'show_public_hero_reserve_button',
  'show_public_sticky_reserve_button',
  'large_party_whatsapp_threshold',
  'reservation_late_tolerance_minutes',
  'reservation_slot_interval_minutes',
];

/** Grava so as colunas recebidas e devolve as que realmente foram persistidas. */
async function updateCompanySettingsColumns(companyId: string, payload: CompanyUpdatePayload) {
  const attemptPayload: CompanyUpdatePayload = { ...payload };

  for (;;) {
    const result = await supabase
      .from('companies' as any)
      .update(attemptPayload)
      .eq('id', companyId)
      .select('id')
      .maybeSingle();

    if (!result.error) {
      if (!result.data) throw new Error('Sem permissão para salvar as configurações desta unidade.');
      return new Set(Object.keys(attemptPayload));
    }

    const missingColumn = OPTIONAL_COMPANY_COLUMNS.find((column) => (
      column in attemptPayload && isMissingCompanySettingsColumnError(result.error, column)
    ));

    if (!missingColumn) throw result.error;
    delete attemptPayload[missingColumn];
  }
}

function slugify(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
}

function toDateTimeLocalValue(value?: string | null) {
  if (!value) return '';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}

function fromDateTimeLocalValue(value: string) {
  if (!value) return null;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return date.toISOString();
}

function normalizeOptionalHttpUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Valores do formulario derivados da empresa gravada. Alimenta o seed e a marca de "nao salvo". */
function buildCompanyFormValues(company: Company) {
  const storedHeroMediaUrls = getStoredHeroMediaUrls(company);
  const storedHeroMediaType: HeroMediaType | '' = storedHeroMediaUrls.length === 0
    ? ''
    : company.hero_media_type === 'video'
      ? 'video'
      : 'image';

  return {
    hours: (company.opening_hours as OpeningHour[]) || DEFAULT_HOURS,
    payments: (company.payment_methods as Record<string, boolean>) || DEFAULT_PAYMENTS,
    description: company.description || '',
    logoUrl: company.logo_url || '',
    heroMediaUrls: storedHeroMediaUrls.slice(0, storedHeroMediaType === 'video' ? 1 : HERO_MEDIA_MAX_IMAGES),
    heroMediaType: storedHeroMediaType,
    publicHeaderStyle: ((company as any).public_header_style === 'modern' ? 'modern' : 'classic') as 'classic' | 'modern',
    address: company.address || '',
    phone: normalizePhoneE164(company.phone_e164 ?? company.phone),
    instagram: normalizeInstagramHandle(company.instagram),
    whatsapp: normalizePhoneE164(company.whatsapp_e164 ?? company.whatsapp),
    showPublicWhatsappButton: (company.show_public_whatsapp_button ?? true) ? 'show' : 'hide',
    showPublicHeroReserveButton: company.show_public_hero_reserve_button ?? true,
    showPublicStickyReserveButton: (company as any).show_public_sticky_reserve_button ?? true,
    showPublicReservationExitPrompt: (company as any).show_public_reservation_exit_prompt ?? false,
    publicReservationExitPromptPrimaryText: getPublicReservationExitPromptTextValue(
      (company as any).public_reservation_exit_prompt_primary_text,
      DEFAULT_PUBLIC_RESERVATION_EXIT_PROMPT_PRIMARY_TEXT,
    ),
    publicReservationExitPromptPrimaryTextSize: normalizePublicReservationExitPromptTextSize(
      (company as any).public_reservation_exit_prompt_primary_text_size,
      DEFAULT_PUBLIC_RESERVATION_EXIT_PROMPT_PRIMARY_TEXT_SIZE,
    ),
    publicReservationExitPromptSecondaryText: getPublicReservationExitPromptTextValue(
      (company as any).public_reservation_exit_prompt_secondary_text,
      DEFAULT_PUBLIC_RESERVATION_EXIT_PROMPT_SECONDARY_TEXT,
    ),
    publicReservationExitPromptSecondaryTextSize: normalizePublicReservationExitPromptTextSize(
      (company as any).public_reservation_exit_prompt_secondary_text_size,
      DEFAULT_PUBLIC_RESERVATION_EXIT_PROMPT_SECONDARY_TEXT_SIZE,
    ),
    publicWaitlistEnabled: company.public_waitlist_enabled ?? false,
    googleMapsUrl: company.google_maps_url || '',
    timeZone: normalizeCompanyTimeZone((company as any).time_zone),
    reservationDuration: (company as any).reservation_duration ?? 30,
    reservationSlotIntervalMinutes: (company as any).reservation_slot_interval_minutes
      ?? (company as any).reservation_duration
      ?? 30,
    maxGuestsPerSlot: (company as any).max_guests_per_slot ?? 0,
    largePartyThreshold: normalizeLargePartyThreshold((company as any).large_party_whatsapp_threshold),
    reservationLateToleranceMinutes: normalizeReservationLateToleranceMinutes(
      (company as any).reservation_late_tolerance_minutes,
    ),
    publicReservationChangesEnabled: company.public_reservation_changes_enabled === true,
    publicReservationChangeMinNoticeMinutes: String(
      parsePublicReservationChangeMinNoticeMinutes(String(company.public_reservation_change_min_notice_minutes ?? ''))
      ?? DEFAULT_PUBLIC_RESERVATION_CHANGE_MIN_NOTICE_MINUTES,
    ),
  };
}

function buildNoticeFormValues(notice: CompanyPublicNoticeSettings | null) {
  if (!notice) {
    return { noticeText: '', noticeImageUrl: '', noticeActive: false, noticeActiveUntil: '' };
  }

  const noticeExpiresAt = notice.active_until ? new Date(notice.active_until) : null;

  return {
    noticeText: notice.text || '',
    noticeImageUrl: notice.image_url || '',
    noticeActive: notice.is_active && !!noticeExpiresAt && noticeExpiresAt.getTime() > Date.now(),
    noticeActiveUntil: toDateTimeLocalValue(notice.active_until),
  };
}

type CompanyFormValues = ReturnType<typeof buildCompanyFormValues>;
type NoticeFormValues = ReturnType<typeof buildNoticeFormValues>;

function hasFormChanges<T extends Record<string, unknown>>(saved: T, current: T) {
  return (Object.keys(saved) as (keyof T)[]).some(
    (key) => JSON.stringify(saved[key]) !== JSON.stringify(current[key]),
  );
}

function getStoredHeroMediaUrls(company: Company): string[] {
  const galleryUrls = Array.isArray(company.hero_media_urls)
    ? company.hero_media_urls.filter((url): url is string => typeof url === 'string' && url.length > 0)
    : [];

  return galleryUrls.length > 0
    ? galleryUrls
    : (company.hero_media_url ? [company.hero_media_url] : []);
}

// Cada secao de configuracoes tem rota propria; a rota base redireciona para a primeira delas
// e ainda aceita o ?tab= antigo para nao quebrar links salvos.
export default function CompanySettingsRoute() {
  const { slug: routeSlug, section } = useParams<{ slug: string; section?: string }>();
  const [searchParams] = useSearchParams();

  if (!isCompanySettingsSection(section)) {
    const fallbackSection = resolveCompanySettingsSection(section, searchParams.get('tab'));
    return <Navigate to={getCompanySettingsSectionPath(routeSlug ?? '', fallbackSection)} replace />;
  }

  // A key remonta a pagina a cada troca de secao: o que nao foi salvo é descartado e o
  // formulario volta a refletir exatamente o que esta gravado.
  return <CompanySettingsSectionPage key={section} section={section} />;
}

function CompanySettingsSectionPage({ section }: { section: CompanySettingsSection }) {
  const { companyId, companyName, slug } = useCompanySlug();
  const qc = useQueryClient();

  const { data: company, isLoading, error: companyError } = useQuery({
    queryKey: ['company-settings', companyId],
    queryFn: async () => {
      const selectAttempts = [
        {
          select: `${COMPANY_SETTINGS_SELECT}, phone_e164, whatsapp_e164, public_reservation_changes_enabled, public_reservation_change_min_notice_minutes`,
          missingColumns: ['phone_e164', 'whatsapp_e164', ...OPTIONAL_COMPANY_COLUMNS, 'public_reservation_changes_enabled', 'public_reservation_change_min_notice_minutes'],
        },
        {
          select: `${COMPANY_SETTINGS_SELECT}, public_reservation_changes_enabled, public_reservation_change_min_notice_minutes`,
          missingColumns: [...OPTIONAL_COMPANY_COLUMNS, 'public_reservation_changes_enabled', 'public_reservation_change_min_notice_minutes'],
        },
        {
          select: `${COMPANY_SETTINGS_SELECT}, phone_e164, whatsapp_e164`,
          missingColumns: ['phone_e164', 'whatsapp_e164', ...OPTIONAL_COMPANY_COLUMNS],
        },
        {
          select: COMPANY_SETTINGS_SELECT,
          missingColumns: [
            'show_public_hero_reserve_button',
            'hero_media_urls',
            'hero_media_url',
            'hero_media_type',
            'public_header_style',
            'public_reservation_exit_prompt_primary_text',
            'public_reservation_exit_prompt_primary_text_size',
            'public_reservation_exit_prompt_secondary_text',
            'public_reservation_exit_prompt_secondary_text_size',
            'large_party_whatsapp_threshold',
            'reservation_late_tolerance_minutes',
            'reservation_slot_interval_minutes',
          ],
        },
        {
          select: COMPANY_SETTINGS_SELECT_WITHOUT_HERO_RESERVE,
          missingColumns: [
            'hero_media_urls',
            'hero_media_url',
            'hero_media_type',
            'public_header_style',
            'public_reservation_exit_prompt_primary_text',
            'public_reservation_exit_prompt_primary_text_size',
            'public_reservation_exit_prompt_secondary_text',
            'public_reservation_exit_prompt_secondary_text_size',
            'large_party_whatsapp_threshold',
            'reservation_late_tolerance_minutes',
            'reservation_slot_interval_minutes',
          ],
        },
        {
          select: COMPANY_SETTINGS_SELECT_WITH_LEGACY_HERO_MEDIA,
          missingColumns: [
            'hero_media_url',
            'hero_media_type',
            'public_header_style',
            'public_reservation_exit_prompt_primary_text',
            'public_reservation_exit_prompt_primary_text_size',
            'public_reservation_exit_prompt_secondary_text',
            'public_reservation_exit_prompt_secondary_text_size',
            'large_party_whatsapp_threshold',
            'reservation_late_tolerance_minutes',
            'reservation_slot_interval_minutes',
          ],
        },
        {
          select: COMPANY_SETTINGS_SELECT_WITH_EXIT_PROMPT,
          missingColumns: ['show_public_reservation_exit_prompt', 'reservation_slot_interval_minutes'],
        },
        {
          select: COMPANY_SETTINGS_SELECT_WITH_STICKY,
          missingColumns: ['show_public_sticky_reserve_button', 'reservation_slot_interval_minutes'],
        },
        {
          select: COMPANY_SETTINGS_SELECT_LEGACY,
          missingColumns: [],
        },
      ] as const;

      for (const attempt of selectAttempts) {
        const result = await supabase
          .from('companies' as any)
          .select(attempt.select)
          .eq('id', companyId)
          .maybeSingle();

        if (!result.error) {
          return result.data as unknown as Company | null;
        }

        if (attempt.missingColumns.length > 0 && isMissingAnyCompanySettingsColumnError(result.error, attempt.missingColumns)) {
          continue;
        }

        throw result.error;
      }

      return null;
    },
    enabled: !!companyId,
    retry: false,
  });

  const { data: featureFlags } = useCompanyFeatureFlags(companyId);

  const { data: publicNotice } = useQuery({
    queryKey: ['company-public-notice-settings', companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('company_public_notices' as any)
        .select('id, company_id, text, image_url, is_active, active_until')
        .eq('company_id', companyId!)
        .maybeSingle();

      if (error) throw error;
      return data as unknown as CompanyPublicNoticeSettings | null;
    },
    enabled: !!companyId,
  });

  const { data: npsConfig } = useQuery({
    queryKey: ['company-nps-config', companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('company_nps_configs' as any)
        .select('company_id, google_review_url')
        .eq('company_id', companyId!)
        .maybeSingle();

      if (error) {
        console.warn('NPS config not available yet:', error);
        return null;
      }

      return data as unknown as CompanyNpsConfigSettings | null;
    },
    enabled: !!companyId,
  });

  const [hours, setHours] = useState<OpeningHour[]>(DEFAULT_HOURS);
  const [payments, setPayments] = useState<Record<string, boolean>>(DEFAULT_PAYMENTS);
  const [description, setDescription] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [instagram, setInstagram] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [showPublicWhatsappButton, setShowPublicWhatsappButton] = useState('show');
  const [showPublicHeroReserveButton, setShowPublicHeroReserveButton] = useState(true);
  const [showPublicStickyReserveButton, setShowPublicStickyReserveButton] = useState(true);
  const [showPublicReservationExitPrompt, setShowPublicReservationExitPrompt] = useState(false);
  const [publicReservationExitPromptPrimaryText, setPublicReservationExitPromptPrimaryText] = useState(DEFAULT_PUBLIC_RESERVATION_EXIT_PROMPT_PRIMARY_TEXT);
  const [publicReservationExitPromptPrimaryTextSize, setPublicReservationExitPromptPrimaryTextSize] = useState(DEFAULT_PUBLIC_RESERVATION_EXIT_PROMPT_PRIMARY_TEXT_SIZE);
  const [publicReservationExitPromptSecondaryText, setPublicReservationExitPromptSecondaryText] = useState(DEFAULT_PUBLIC_RESERVATION_EXIT_PROMPT_SECONDARY_TEXT);
  const [publicReservationExitPromptSecondaryTextSize, setPublicReservationExitPromptSecondaryTextSize] = useState(DEFAULT_PUBLIC_RESERVATION_EXIT_PROMPT_SECONDARY_TEXT_SIZE);
  const [publicWaitlistEnabled, setPublicWaitlistEnabled] = useState(false);
  const [googleMapsUrl, setGoogleMapsUrl] = useState('');
  const [googleReviewUrl, setGoogleReviewUrl] = useState('');
  const [timeZone, setTimeZone] = useState(DEFAULT_COMPANY_TIME_ZONE);
  const [reservationDuration, setReservationDuration] = useState(30);
  const [reservationSlotIntervalMinutes, setReservationSlotIntervalMinutes] = useState(30);
  const [maxGuestsPerSlot, setMaxGuestsPerSlot] = useState(0);
  const [largePartyThreshold, setLargePartyThreshold] = useState(10);
  const [reservationLateToleranceMinutes, setReservationLateToleranceMinutes] = useState(10);
  const [publicReservationChangesEnabled, setPublicReservationChangesEnabled] = useState(false);
  const [publicReservationChangeMinNoticeMinutes, setPublicReservationChangeMinNoticeMinutes] = useState(String(DEFAULT_PUBLIC_RESERVATION_CHANGE_MIN_NOTICE_MINUTES));
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [heroMediaUrls, setHeroMediaUrls] = useState<string[]>([]);
  const [heroMediaType, setHeroMediaType] = useState<HeroMediaType | ''>('');
  const [publicHeaderStyle, setPublicHeaderStyle] = useState<'classic' | 'modern'>('classic');
  const [uploadingHeroMedia, setUploadingHeroMedia] = useState(false);
  const [noticeText, setNoticeText] = useState('');
  const [noticeImageUrl, setNoticeImageUrl] = useState('');
  const [noticeActive, setNoticeActive] = useState(false);
  const [publicPageTab, setPublicPageTab] = useState<PublicPageTab>('aparencia');
  const [publicMessagePreview, setPublicMessagePreview] = useState<PublicMessagePreview>('aviso');
  const [publicPreviewOpen, setPublicPreviewOpen] = useState(false);
  const [noticeActiveUntil, setNoticeActiveUntil] = useState('');
  const [uploadingNoticeImage, setUploadingNoticeImage] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const activeCompanyIdRef = useRef<string | null>(companyId ?? null);
  const savingCompanyIdsRef = useRef(new Set<string>());
  const pendingHeroMediaUploadsRef = useRef(new Map<string, PendingHeroMediaUploadRecord>());
  const publicReservationExitPromptPrimaryTextRef = useRef<HTMLTextAreaElement | null>(null);
  const publicReservationExitPromptSecondaryTextRef = useRef<HTMLTextAreaElement | null>(null);
  const savedFormRef = useRef<{
    company: CompanyFormValues | null;
    notice: NoticeFormValues | null;
    googleReviewUrl: string | null;
  }>({ company: null, notice: null, googleReviewUrl: null });

  const reconcilePendingHeroMediaUploads = useCallback(async (
    targetCompanyId: string,
    persistedUrls: readonly string[],
    candidates?: readonly PendingHeroMediaUploadRecord[],
  ) => {
    const pendingUploads = candidates ?? Array.from(pendingHeroMediaUploadsRef.current.values())
      .filter((upload) => upload.companyId === targetCompanyId);
    const { persisted, orphaned: orphanedUploads } = partitionPendingHeroMediaUploads(
      pendingUploads,
      targetCompanyId,
      persistedUrls,
    );

    for (const upload of persisted) {
      const currentUpload = pendingHeroMediaUploadsRef.current.get(upload.url);
      if (!currentUpload || currentUpload.path !== upload.path) continue;
      pendingHeroMediaUploadsRef.current.delete(upload.url);
    }

    if (orphanedUploads.length === 0) return null;

    const orphanedPaths = Array.from(new Set(orphanedUploads.map((upload) => upload.path)));
    const { error } = await supabase.storage
      .from('system-assets')
      .remove(orphanedPaths);

    if (error) return error.message;

    for (const upload of orphanedUploads) {
      const currentUpload = pendingHeroMediaUploadsRef.current.get(upload.url);
      if (currentUpload?.path === upload.path) {
        pendingHeroMediaUploadsRef.current.delete(upload.url);
      }
    }

    return null;
  }, []);

  useEffect(() => {
    activeCompanyIdRef.current = companyId ?? null;
    const mountedCompanyId = companyId;
    const savingCompanyIds = savingCompanyIdsRef.current;

    return () => {
      activeCompanyIdRef.current = null;
      if (!mountedCompanyId || savingCompanyIds.has(mountedCompanyId)) return;

      void reconcilePendingHeroMediaUploads(mountedCompanyId, []).then((cleanupError) => {
        if (cleanupError) {
          console.warn('Não foi possível limpar uploads pendentes da mídia de fundo:', cleanupError);
        }
      });
    };
  }, [companyId, reconcilePendingHeroMediaUploads]);

  useEffect(() => {
    setInitialized(false);
    setGoogleReviewUrl('');
    savedFormRef.current = { company: null, notice: null, googleReviewUrl: null };
  }, [companyId]);

  useEffect(() => {
    if (!company || initialized) return;

    const values = buildCompanyFormValues(company);

    setHours(values.hours);
    setPayments(values.payments);
    setDescription(values.description);
    setLogoUrl(values.logoUrl);
    setHeroMediaUrls(values.heroMediaUrls);
    setHeroMediaType(values.heroMediaType);
    setPublicHeaderStyle(values.publicHeaderStyle);
    setAddress(values.address);
    setPhone(values.phone);
    setInstagram(values.instagram);
    setWhatsapp(values.whatsapp);
    setShowPublicWhatsappButton(values.showPublicWhatsappButton);
    setShowPublicHeroReserveButton(values.showPublicHeroReserveButton);
    setShowPublicStickyReserveButton(values.showPublicStickyReserveButton);
    setShowPublicReservationExitPrompt(values.showPublicReservationExitPrompt);
    setPublicReservationExitPromptPrimaryText(values.publicReservationExitPromptPrimaryText);
    setPublicReservationExitPromptPrimaryTextSize(values.publicReservationExitPromptPrimaryTextSize);
    setPublicReservationExitPromptSecondaryText(values.publicReservationExitPromptSecondaryText);
    setPublicReservationExitPromptSecondaryTextSize(values.publicReservationExitPromptSecondaryTextSize);
    setPublicWaitlistEnabled(values.publicWaitlistEnabled);
    setGoogleMapsUrl(values.googleMapsUrl);
    setTimeZone(values.timeZone);
    setReservationDuration(values.reservationDuration);
    setReservationSlotIntervalMinutes(values.reservationSlotIntervalMinutes);
    setMaxGuestsPerSlot(values.maxGuestsPerSlot);
    setLargePartyThreshold(values.largePartyThreshold);
    setReservationLateToleranceMinutes(values.reservationLateToleranceMinutes);
    setPublicReservationChangesEnabled(values.publicReservationChangesEnabled);
    setPublicReservationChangeMinNoticeMinutes(values.publicReservationChangeMinNoticeMinutes);
    // A linha de base é registrada junto com o seed para nunca ficar defasada dele.
    savedFormRef.current.company = values;
    setInitialized(true);
  }, [company, initialized]);

  useEffect(() => {
    if (publicNotice === undefined) return;

    const values = buildNoticeFormValues(publicNotice);

    setNoticeText(values.noticeText);
    setNoticeImageUrl(values.noticeImageUrl);
    setNoticeActive(values.noticeActive);
    setNoticeActiveUntil(values.noticeActiveUntil);
    savedFormRef.current.notice = values;
  }, [publicNotice]);

  useEffect(() => {
    if (npsConfig === undefined) return;
    setGoogleReviewUrl(npsConfig?.google_review_url || '');
    savedFormRef.current.googleReviewUrl = npsConfig?.google_review_url || '';
  }, [npsConfig]);

  const publicCustomizationLocked = featureFlags
    ? !featureFlags.features.custom_public_page
    : false;
  const publicReservationChangesAvailable = typeof company?.public_reservation_changes_enabled === 'boolean'
    && parsePublicReservationChangeMinNoticeMinutes(String(company.public_reservation_change_min_notice_minutes ?? '')) !== null;

  const currentCompanyFormValues: CompanyFormValues = {
    hours,
    payments,
    description,
    logoUrl,
    heroMediaUrls,
    heroMediaType,
    publicHeaderStyle,
    address,
    phone,
    instagram,
    whatsapp,
    showPublicWhatsappButton,
    showPublicHeroReserveButton,
    showPublicStickyReserveButton,
    showPublicReservationExitPrompt,
    publicReservationExitPromptPrimaryText,
    publicReservationExitPromptPrimaryTextSize,
    publicReservationExitPromptSecondaryText,
    publicReservationExitPromptSecondaryTextSize,
    publicWaitlistEnabled,
    googleMapsUrl,
    timeZone,
    reservationDuration,
    reservationSlotIntervalMinutes,
    maxGuestsPerSlot,
    largePartyThreshold,
    reservationLateToleranceMinutes,
    publicReservationChangesEnabled,
    publicReservationChangeMinNoticeMinutes,
  };
  const currentNoticeFormValues: NoticeFormValues = {
    noticeText,
    noticeImageUrl,
    noticeActive,
    noticeActiveUntil,
  };
  const currentFormRef = useRef({
    company: currentCompanyFormValues,
    notice: currentNoticeFormValues,
    googleReviewUrl,
  });
  currentFormRef.current = {
    company: currentCompanyFormValues,
    notice: currentNoticeFormValues,
    googleReviewUrl,
  };

  // Cada bloco só entra na conta depois de ter recebido o valor gravado, senão o formulário
  // apareceria como alterado no intervalo entre a query responder e o seed rodar.
  const savedForm = savedFormRef.current;
  const hasUnsavedChanges = (
    (!!savedForm.company && hasFormChanges(savedForm.company, currentCompanyFormValues))
    || (!!savedForm.notice && hasFormChanges(savedForm.notice, currentNoticeFormValues))
    || (savedForm.googleReviewUrl !== null && savedForm.googleReviewUrl !== googleReviewUrl)
  );
  useUnsavedChangesWarning(hasUnsavedChanges);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!company) throw new Error('Empresa não encontrada');

      const targetCompanyId = companyId!;
      const companyUpdate: CompanyUpdatePayload = {};
      let heroMediaCleanupError: string | null = null;

      if (section === 'agenda') {
        companyUpdate.opening_hours = hours;
      }

      if (section === 'empresa') {
        const normalizedMapsEmbedUrl = normalizeGoogleMapsEmbedInput(googleMapsUrl);
        const normalizedGoogleReviewUrl = normalizeOptionalHttpUrl(googleReviewUrl);

        if (googleMapsUrl.trim() && !normalizedMapsEmbedUrl) {
          throw new Error('Use um link de incorporação válido do Google Maps.');
        }

        if (googleReviewUrl.trim() && !normalizedGoogleReviewUrl) {
          throw new Error('Use um link valido para avaliacao no Google.');
        }

        const phoneError = getPhoneValidationMessage(phone, 'um telefone');
        if (phoneError) {
          throw new Error(phoneError);
        }

        const whatsappError = getPhoneValidationMessage(whatsapp, 'um WhatsApp');
        if (whatsappError) {
          throw new Error(whatsappError);
        }

        companyUpdate.time_zone = normalizeCompanyTimeZone(timeZone);
        companyUpdate.payment_methods = payments;
        companyUpdate.address = address;
        companyUpdate.phone = normalizePhoneE164(phone);
        companyUpdate.instagram = normalizeInstagramHandle(instagram) || null;
        companyUpdate.google_maps_url = normalizedMapsEmbedUrl || null;

        // Campos bloqueados pelo plano ficam de fora do update em vez de serem reescritos.
        if (!publicCustomizationLocked) {
          companyUpdate.description = toSafeRichTextHtml(description);
          companyUpdate.logo_url = logoUrl;
          companyUpdate.whatsapp = normalizePhoneE164(whatsapp);
        }
      }

      if (section === 'reservas') {
        companyUpdate.reservation_duration = reservationDuration;
        companyUpdate.reservation_slot_interval_minutes = reservationSlotIntervalMinutes;
        companyUpdate.max_guests_per_slot = maxGuestsPerSlot;
        companyUpdate.large_party_whatsapp_threshold = normalizeLargePartyThreshold(largePartyThreshold);
        companyUpdate.reservation_late_tolerance_minutes = normalizeReservationLateToleranceMinutes(reservationLateToleranceMinutes);
        if (publicReservationChangesAvailable) {
          const minNoticeMinutes = parsePublicReservationChangeMinNoticeMinutes(publicReservationChangeMinNoticeMinutes);
          if (minNoticeMinutes === null) {
            throw new Error('Informe a antecedência mínima para alterar em minutos inteiros, entre 0 e 10080.');
          }
          companyUpdate.public_reservation_changes_enabled = publicReservationChangesEnabled;
          companyUpdate.public_reservation_change_min_notice_minutes = minNoticeMinutes;
        }
      }

      const originalHeroMediaUrls = getStoredHeroMediaUrls(company);
      const finalHeroMediaUrls = heroMediaUrls.slice(0, heroMediaType === 'video' ? 1 : HERO_MEDIA_MAX_IMAGES);
      const trimmedNoticeText = noticeText.trim();
      const hasNoticeContent = !!trimmedNoticeText || !!noticeImageUrl;
      const noticeActiveUntilIso = fromDateTimeLocalValue(noticeActiveUntil);
      const savesHeroMedia = section === 'pagina-publica' && !publicCustomizationLocked;

      if (section === 'pagina-publica') {
        if (!publicCustomizationLocked && noticeActive) {
          if (!hasNoticeContent) {
            throw new Error('Informe um texto ou uma imagem para ativar o aviso.');
          }

          if (!noticeActiveUntilIso) {
            throw new Error('Informe até quando o aviso deve ficar ativo.');
          }

          if (new Date(noticeActiveUntilIso).getTime() <= Date.now()) {
            throw new Error('A data final do aviso precisa ser futura.');
          }
        }

        companyUpdate.public_waitlist_enabled = publicWaitlistEnabled;
        companyUpdate.show_public_hero_reserve_button = showPublicHeroReserveButton;
        companyUpdate.show_public_sticky_reserve_button = showPublicStickyReserveButton;
        // A recuperacao ao sair e um aviso da pagina publica, nao uma regra de reserva.
        companyUpdate.show_public_reservation_exit_prompt = showPublicReservationExitPrompt;
        companyUpdate.public_reservation_exit_prompt_primary_text = publicReservationExitPromptPrimaryText.replace(/\r\n/g, '\n');
        companyUpdate.public_reservation_exit_prompt_primary_text_size = publicReservationExitPromptPrimaryTextSize;
        companyUpdate.public_reservation_exit_prompt_secondary_text = publicReservationExitPromptSecondaryText.replace(/\r\n/g, '\n');
        companyUpdate.public_reservation_exit_prompt_secondary_text_size = publicReservationExitPromptSecondaryTextSize;

        if (savesHeroMedia) {
          companyUpdate.show_public_whatsapp_button = showPublicWhatsappButton === 'show';
          companyUpdate.public_header_style = publicHeaderStyle;
          companyUpdate.hero_media_urls = finalHeroMediaUrls;
          companyUpdate.hero_media_url = finalHeroMediaUrls[0] || null;
          companyUpdate.hero_media_type = heroMediaType || null;
        }
      }

      const persistedColumns = Object.keys(companyUpdate).length > 0
        ? await updateCompanySettingsColumns(targetCompanyId, {
          ...companyUpdate,
          updated_at: new Date().toISOString(),
        })
        : new Set<string>();

      if (section === 'pagina-publica') {
        const persistedHeroMediaUrls = persistedColumns.has('hero_media_urls')
          ? finalHeroMediaUrls
          : persistedColumns.has('hero_media_url')
            ? finalHeroMediaUrls.slice(0, 1)
            : originalHeroMediaUrls;

        heroMediaCleanupError = await reconcilePendingHeroMediaUploads(
          targetCompanyId,
          persistedHeroMediaUrls,
          Array.from(pendingHeroMediaUploadsRef.current.values())
            .filter((upload) => upload.companyId === targetCompanyId),
        );

        if (!publicCustomizationLocked && (publicNotice || hasNoticeContent || noticeActiveUntilIso || noticeActive)) {
          const { error: noticeError } = await supabase
            .from('company_public_notices' as any)
            .upsert({
              company_id: targetCompanyId,
              text: trimmedNoticeText || null,
              image_url: noticeImageUrl || null,
              is_active: noticeActive,
              active_until: noticeActiveUntilIso,
            }, { onConflict: 'company_id' });

          if (noticeError) throw noticeError;
        }

        const persistedHeroMediaUrlSet = new Set(persistedHeroMediaUrls);
        const systemAssetsPublicUrl = supabase.storage
          .from('system-assets')
          .getPublicUrl('')
          .data.publicUrl;
        const staleHeroMediaPaths = Array.from(new Set(
          originalHeroMediaUrls
            .filter((url) => !persistedHeroMediaUrlSet.has(url))
            .map((url) => getCompanyHeroMediaStoragePath(url, targetCompanyId, systemAssetsPublicUrl))
            .filter((path): path is string => !!path),
        ));
        if (staleHeroMediaPaths.length > 0) {
          const { error: cleanupError } = await supabase.storage
            .from('system-assets')
            .remove(staleHeroMediaPaths);

          if (cleanupError) {
            console.warn('Não foi possível limpar mídias de fundo substituídas:', cleanupError);
            heroMediaCleanupError ??= cleanupError.message;
          }
        }
      }

      if (section === 'empresa') {
        const { error: npsConfigError } = await supabase
          .from('company_nps_configs' as any)
          .upsert({
            company_id: targetCompanyId,
            google_review_url: normalizeOptionalHttpUrl(googleReviewUrl),
            updated_at: new Date().toISOString(),
          } as any, { onConflict: 'company_id' });

        if (npsConfigError) {
          throw npsConfigError;
        }
      }

      return { heroMediaCleanupError };
    },
    onMutate: () => {
      const targetCompanyId = companyId;
      if (targetCompanyId) savingCompanyIdsRef.current.add(targetCompanyId);
      return { targetCompanyId };
    },
    onSuccess: ({ heroMediaCleanupError }) => {
      // O que está na tela passa a ser a nova referência: normalizações feitas no save
      // (sanitização da descrição, link do mapa) não devem reacender o aviso de não salvo.
      savedFormRef.current = { ...currentFormRef.current };
      qc.invalidateQueries({ queryKey: ['company-settings', companyId] });
      qc.invalidateQueries({ queryKey: ['company-public', slug] });
      qc.invalidateQueries({ queryKey: ['reservation-settings', companyId] });
      if (section === 'reservas') {
        qc.invalidateQueries({ queryKey: ['public-reservation-change-options'] });
      }
      qc.invalidateQueries({ queryKey: ['company-public-notice', companyId] });
      qc.invalidateQueries({ queryKey: ['company-public-notice-settings', companyId] });
      qc.invalidateQueries({ queryKey: ['company-nps-config', companyId] });
      toast.success(`Configurações de ${COMPANY_SETTINGS_SECTION_LABELS[section]} salvas!`);
      if (heroMediaCleanupError) {
        toast.warning('As configurações foram salvas, mas alguns arquivos antigos não puderam ser removidos.');
      }
    },
    onError: (error: any) => {
      toast.error(`Erro ao salvar: ${error.message}`);
    },
    onSettled: (_data, _error, _variables, context) => {
      if (context?.targetCompanyId) {
        savingCompanyIdsRef.current.delete(context.targetCompanyId);

        if (activeCompanyIdRef.current !== context.targetCompanyId) {
          void reconcilePendingHeroMediaUploads(context.targetCompanyId, []).then((cleanupError) => {
            if (cleanupError) {
              console.warn('Não foi possível limpar uploads pendentes apó sair da empresa:', cleanupError);
            }
          });
        }
      }
    },
  });

  const updateHour = (index: number, field: keyof OpeningHour, value: string | boolean) => {
    setHours((current) => current.map((hour, currentIndex) => (
      currentIndex === index ? { ...hour, [field]: value } : hour
    )));
  };

  // Copia o horário de um dia para todos os dias que estão abertos.
  const applyHourToOpenDays = (index: number) => {
    setHours((current) => {
      const source = current[index];
      if (!source) return current;
      return current.map((hour) => (hour.closed ? hour : { ...hour, open: source.open, close: source.close }));
    });
  };

  const publicWaitlistUrl = typeof window === 'undefined'
    ? `/${slug}/fila`
    : `${window.location.origin}/${slug}/fila`;

  const copyPublicWaitlistUrl = async () => {
    try {
      await navigator.clipboard.writeText(publicWaitlistUrl);
      toast.success('Link da fila copiado!');
    } catch {
      toast.error('Não foi possível copiar o link.');
    }
  };

  const previewCompanyName = companyName || 'sua empresa';
  // Exemplo do resumo que o modal real monta com a reserva em andamento. Usa uma
  // data próxima para a prévia nunca parecer velha.
  const previewReservationExample = useMemo(() => {
    const exampleDate = new Date();
    exampleDate.setDate(exampleDate.getDate() + 2);
    const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' })
      .format(exampleDate)
      .replace('.', '');
    const dayMonth = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' }).format(exampleDate);
    return `${weekday}, ${dayMonth} · 20:00 · 2 pessoas`;
  }, []);
  const previewReservationExitPromptPrimaryText = useMemo(
    () => getPublicReservationExitPromptTextValue(
      publicReservationExitPromptPrimaryText,
      DEFAULT_PUBLIC_RESERVATION_EXIT_PROMPT_PRIMARY_TEXT,
    ),
    [publicReservationExitPromptPrimaryText],
  );
  const previewReservationExitPromptSecondaryText = useMemo(
    () => getPublicReservationExitPromptTextValue(
      publicReservationExitPromptSecondaryText,
      DEFAULT_PUBLIC_RESERVATION_EXIT_PROMPT_SECONDARY_TEXT,
    ),
    [publicReservationExitPromptSecondaryText],
  );
  const previewReservationExitPromptPrimaryTextSize = useMemo(
    () => normalizePublicReservationExitPromptTextSize(
      publicReservationExitPromptPrimaryTextSize,
      DEFAULT_PUBLIC_RESERVATION_EXIT_PROMPT_PRIMARY_TEXT_SIZE,
    ),
    [publicReservationExitPromptPrimaryTextSize],
  );
  const previewReservationExitPromptSecondaryTextSize = useMemo(
    () => normalizePublicReservationExitPromptTextSize(
      publicReservationExitPromptSecondaryTextSize,
      DEFAULT_PUBLIC_RESERVATION_EXIT_PROMPT_SECONDARY_TEXT_SIZE,
    ),
    [publicReservationExitPromptSecondaryTextSize],
  );

  const wrapPublicReservationExitPromptSelection = (
    field: 'primary' | 'secondary',
    tag: PublicReservationExitPromptMarkupTag,
  ) => {
    const textarea = field === 'primary'
      ? publicReservationExitPromptPrimaryTextRef.current
      : publicReservationExitPromptSecondaryTextRef.current;
    const value = field === 'primary'
      ? publicReservationExitPromptPrimaryText
      : publicReservationExitPromptSecondaryText;
    const setValue = field === 'primary'
      ? setPublicReservationExitPromptPrimaryText
      : setPublicReservationExitPromptSecondaryText;
    const openTag = `{${tag}}`;
    const closeTag = `{/${tag}}`;

    if (!textarea) {
      setValue((current) => `${current}${openTag}texto${closeTag}`);
      return;
    }

    const selectionStart = textarea.selectionStart ?? value.length;
    const selectionEnd = textarea.selectionEnd ?? value.length;
    const selectedText = value.slice(selectionStart, selectionEnd);
    const wrappedText = selectedText || 'texto';
    const nextValue = `${value.slice(0, selectionStart)}${openTag}${wrappedText}${closeTag}${value.slice(selectionEnd)}`;

    setValue(nextValue);

    requestAnimationFrame(() => {
      textarea.focus();
      const innerStart = selectionStart + openTag.length;
      const innerEnd = innerStart + wrappedText.length;
      textarea.setSelectionRange(innerStart, innerEnd);
    });
  };

  const insertPublicReservationExitPromptToken = (field: 'primary' | 'secondary', token: '{empresa}') => {
    const textarea = field === 'primary'
      ? publicReservationExitPromptPrimaryTextRef.current
      : publicReservationExitPromptSecondaryTextRef.current;
    const value = field === 'primary'
      ? publicReservationExitPromptPrimaryText
      : publicReservationExitPromptSecondaryText;
    const setValue = field === 'primary'
      ? setPublicReservationExitPromptPrimaryText
      : setPublicReservationExitPromptSecondaryText;

    if (!textarea) {
      setValue((current) => `${current}${token}`);
      return;
    }

    const selectionStart = textarea.selectionStart ?? value.length;
    const selectionEnd = textarea.selectionEnd ?? value.length;
    const nextValue = `${value.slice(0, selectionStart)}${token}${value.slice(selectionEnd)}`;

    setValue(nextValue);

    requestAnimationFrame(() => {
      const cursor = selectionStart + token.length;
      textarea.focus();
      textarea.setSelectionRange(cursor, cursor);
    });
  };

  const handleLogoUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file || publicCustomizationLocked) {
      event.target.value = '';
      return;
    }

    if (!file.type.startsWith('image/')) {
      toast.error('Selecione um arquivo de imagem válido');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_LOGO_FILE_SIZE) {
      toast.error('O logo deve ter no máximo 2MB');
      event.target.value = '';
      return;
    }

    setUploadingLogo(true);

    try {
      const extension = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png';
      const slugBase = slugify(slug || companyName || 'empresa');
      const filePath = `company-logos/${companyId}/${slugBase || 'empresa'}-${Date.now()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from('system-assets')
        .upload(filePath, file, { upsert: false });

      if (uploadError) {
        throw uploadError;
      }

      const { data: publicUrlData } = supabase.storage
        .from('system-assets')
        .getPublicUrl(filePath);

      setLogoUrl(publicUrlData.publicUrl);
      toast.success('Logo enviado com sucesso');
    } catch (error: any) {
      toast.error(`Erro ao enviar logo: ${error.message}`);
    } finally {
      setUploadingLogo(false);
      event.target.value = '';
    }
  };

  const handleNoticeImageUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file || publicCustomizationLocked) {
      event.target.value = '';
      return;
    }

    if (!file.type.startsWith('image/')) {
      toast.error('Selecione um arquivo de imagem válido');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_NOTICE_IMAGE_FILE_SIZE) {
      toast.error('A imagem do aviso deve ter no máximo 2MB');
      event.target.value = '';
      return;
    }

    setUploadingNoticeImage(true);

    try {
      const extension = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png';
      const slugBase = slugify(slug || companyName || 'empresa');
      const filePath = `company-notices/${companyId}/${slugBase || 'empresa'}-${Date.now()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from('system-assets')
        .upload(filePath, file, { upsert: false });

      if (uploadError) {
        throw uploadError;
      }

      const { data: publicUrlData } = supabase.storage
        .from('system-assets')
        .getPublicUrl(filePath);

      setNoticeImageUrl(publicUrlData.publicUrl);
      toast.success('Imagem do aviso enviada com sucesso');
    } catch (error: any) {
      toast.error(`Erro ao enviar imagem: ${error.message}`);
    } finally {
      setUploadingNoticeImage(false);
      event.target.value = '';
    }
  };

  const handleHeroMediaUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);

    if (files.length === 0 || publicCustomizationLocked || saveMutation.isPending || !companyId) {
      event.target.value = '';
      return;
    }

    const validation = validateHeroMediaFiles(files);
    if ('error' in validation) {
      toast.error(validation.error);
      event.target.value = '';
      return;
    }

    if (
      validation.type === 'image'
      && heroMediaType === 'image'
      && heroMediaUrls.length + files.length > HERO_MEDIA_MAX_IMAGES
    ) {
      const availableSlots = HERO_MEDIA_MAX_IMAGES - heroMediaUrls.length;
      toast.error(
        availableSlots > 0
          ? `Você pode adicionar mais ${availableSlots} ${availableSlots === 1 ? 'imagem' : 'imagens'}.`
          : 'A galeria já possui o máximo de 4 imagens. Remova uma para adicionar outra.',
      );
      event.target.value = '';
      return;
    }

    setUploadingHeroMedia(true);
    const uploadedPaths: string[] = [];
    const uploadCompanyId = companyId;

    try {
      const slugBase = slugify(slug || companyName || 'empresa');
      const uploadBatchId = Date.now();
      const uploadedUrls: string[] = [];

      for (const [index, file] of files.entries()) {
        const extension = (file.name.split('.').pop() || (validation.type === 'video' ? 'mp4' : 'png'))
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '') || 'png';
        const filePath = `company-hero-media/${uploadCompanyId}/${slugBase || 'empresa'}-${uploadBatchId}-${index + 1}.${extension}`;
        const { error: uploadError } = await supabase.storage
          .from('system-assets')
          .upload(filePath, file, { upsert: false });

        if (uploadError) throw uploadError;
        uploadedPaths.push(filePath);

        const { data: publicUrlData } = supabase.storage
          .from('system-assets')
          .getPublicUrl(filePath);

        uploadedUrls.push(publicUrlData.publicUrl);
      }

      if (activeCompanyIdRef.current !== uploadCompanyId) {
        const { error: abandonedUploadError } = await supabase.storage
          .from('system-assets')
          .remove(uploadedPaths);

        if (abandonedUploadError) {
          console.warn('Não foi possível limpar um upload abandonado da mídia de fundo:', abandonedUploadError);
        }
        return;
      }

      for (const [index, url] of uploadedUrls.entries()) {
        pendingHeroMediaUploadsRef.current.set(url, {
          companyId: uploadCompanyId,
          path: uploadedPaths[index],
          url,
        });
      }

      setHeroMediaUrls((current) => (
        validation.type === 'image' && heroMediaType === 'image'
          ? [...current, ...uploadedUrls]
          : uploadedUrls
      ));
      setHeroMediaType(validation.type);
      toast.success(
        validation.type === 'video'
          ? 'Vídeo enviado. Salve as configurações para confirmar a alteração.'
          : `${files.length} ${files.length === 1 ? 'imagem enviada' : 'imagens enviadas'}. Salve as configurações para confirmar.`,
      );
    } catch (error: any) {
      if (uploadedPaths.length > 0) {
        const { error: rollbackError } = await supabase.storage
          .from('system-assets')
          .remove(uploadedPaths);

        if (rollbackError) {
          console.warn('Não foi possível limpar um upload incompleto da mídia de fundo:', rollbackError);
        }
      }
      toast.error(`Erro ao enviar mídia de fundo: ${error.message}`);
    } finally {
      setUploadingHeroMedia(false);
      event.target.value = '';
    }
  };

  const moveHeroImage = (index: number, direction: -1 | 1) => {
    if (publicCustomizationLocked || uploadingHeroMedia) return;

    setHeroMediaUrls((current) => {
      const destination = index + direction;
      if (destination < 0 || destination >= current.length) return current;

      const reordered = [...current];
      [reordered[index], reordered[destination]] = [reordered[destination], reordered[index]];
      return reordered;
    });
  };

  const removeHeroMedia = (index: number) => {
    if (publicCustomizationLocked || uploadingHeroMedia) return;

    const remaining = heroMediaUrls.filter((_, currentIndex) => currentIndex !== index);
    setHeroMediaUrls(remaining);
    if (remaining.length === 0) setHeroMediaType('');
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-[400px] w-full" />
      </div>
    );
  }

  if (companyError) {
    return (
      <Card className="rounded-xl border-destructive/30">
        <CardHeader>
          <CardTitle>Erro ao carregar configurações</CardTitle>
          <CardDescription>
            {companyError instanceof Error ? companyError.message : 'Não foi possível carregar os dados desta unidade.'}
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const publicPagePreview = (
    publicPageTab === 'mensagens' ? (
      <div className="space-y-2">
        <div className="flex gap-1 rounded-lg border border-[rgba(0,0,0,0.08)] bg-muted/30 p-0.5">
          {PUBLIC_MESSAGE_PREVIEW_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setPublicMessagePreview(tab.value)}
              aria-pressed={publicMessagePreview === tab.value}
              className={cn(
                'flex-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors active:scale-100',
                publicMessagePreview === tab.value
                  ? 'bg-white text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <PhonePreviewFrame label="Prévia">
          <div className="flex h-full flex-col justify-center bg-[linear-gradient(180deg,#2a1c0e_0%,#150d06_100%)] p-3">
            {publicMessagePreview === 'aviso' ? (
              <div className="space-y-2 rounded-xl bg-white p-3 shadow-lg">
                {noticeImageUrl && (
                  <img src={noticeImageUrl} alt="" className="max-h-24 w-full rounded-lg object-cover" />
                )}
                <p className="whitespace-pre-line text-[11px] leading-snug text-foreground">
                  {noticeText.trim() || 'O texto do aviso aparece aqui.'}
                </p>
                <span className="block h-6 rounded-lg bg-primary" />
              </div>
            ) : (
              <div className="space-y-3 rounded-xl bg-white px-3 py-4 text-center shadow-lg">
                {/* A prévia acompanha o modal real: logo, título, textos, resumo
                    da reserva e botão. */}
                <span className="mx-auto flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-primary/20 bg-primary-soft text-xs font-semibold text-primary">
                  {logoUrl
                    ? <img src={logoUrl} alt="" className="h-full w-full object-cover" />
                    : (companyName || 'E').slice(0, 1).toUpperCase()}
                </span>
                <p className="font-serif text-base font-semibold leading-tight text-foreground">
                  Tem certeza que quer
                  <span className="mt-0.5 block text-primary">parar por aqui?</span>
                </p>
                {/* As classes vêm do mesmo helper da página pública, senão o
                    seletor de tamanho não teria efeito visível aqui. */}
                {previewReservationExitPromptPrimaryText.trim() && (
                  <p className={cn('scale-[0.72] transform-gpu', getPublicReservationExitPromptTextClassName('primary', previewReservationExitPromptPrimaryTextSize))}>
                    {renderPublicReservationExitPromptText(previewReservationExitPromptPrimaryText, previewCompanyName, 'foreground')}
                  </p>
                )}
                {previewReservationExitPromptSecondaryText.trim() && (
                  <p className={cn('scale-[0.72] transform-gpu', getPublicReservationExitPromptTextClassName('secondary', previewReservationExitPromptSecondaryTextSize))}>
                    {renderPublicReservationExitPromptText(previewReservationExitPromptSecondaryText, previewCompanyName)}
                  </p>
                )}
                <div className="rounded-lg border border-primary/25 bg-primary/5 px-2 py-1.5">
                  <p className="text-[10px] font-semibold text-foreground">
                    {previewReservationExample}
                  </p>
                  <p className="mt-0.5 text-[9px] font-semibold text-amber-800">
                    Restam 2 mesas neste horário
                  </p>
                </div>
                <span className="flex h-8 items-center justify-center rounded-lg bg-[linear-gradient(180deg,hsl(30_55%_54%)_0%,hsl(30_51%_46%)_100%)] text-[10px] font-semibold text-primary-foreground shadow-sm">
                  Quero garantir minha vaga
                </span>
                <p className="text-[10px] text-foreground/50 underline underline-offset-2">Sair mesmo assim</p>
              </div>
            )}
          </div>
        </PhonePreviewFrame>
      </div>
    ) : (
      <PhonePreviewFrame label="Prévia no celular">
        <PublicHeroPreview
          variant={publicHeaderStyle}
          mediaUrl={heroMediaUrls[0]}
          mediaType={heroMediaType}
          logoUrl={logoUrl}
          companyName={companyName || 'Sua empresa'}
          showWhatsapp={showPublicWhatsappButton === 'show' && !publicCustomizationLocked}
          showHeroReserve={showPublicHeroReserveButton}
          showSticky={showPublicStickyReserveButton}
        />
      </PhonePreviewFrame>
    )
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            {COMPANY_SETTINGS_SECTION_LABELS[section]}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {COMPANY_SETTINGS_SECTION_DESCRIPTIONS[section]} · {companyName}
          </p>
        </div>
        {/* Disponibilidade salva cada regra no card dela; a página pública tem a
            própria barra fixa no rodapé, para não repetir o botão duas vezes. */}
        {section !== 'disponibilidade' && section !== 'pagina-publica' && (
          <div className="flex items-center gap-3 self-start">
            {hasUnsavedChanges && !saveMutation.isPending && (
              <span
                role="status"
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/80 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800"
              >
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                Não salvo
              </span>
            )}
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending || uploadingHeroMedia}
              className="h-10 gap-2 rounded-lg px-4"
            >
              <Save className="h-4 w-4" />
              {saveMutation.isPending ? 'Salvando...' : 'Salvar'}
            </Button>
          </div>
        )}
      </div>

      {publicCustomizationLocked && (section === 'empresa' || section === 'pagina-publica') && (
        <Card className="rounded-xl border border-primary/20 bg-primary-soft shadow-none">
          <CardContent className="py-3">
            <p className="text-sm font-medium text-primary">Página pública customizada indisponível neste plano.</p>
            <p className="mt-1 text-sm text-primary/85">
              Logo, descrição e botão do WhatsApp ficam bloqueados. Endereço, mapa e pagamentos continuam disponíveis.
            </p>
          </CardContent>
        </Card>
      )}

      {section === 'agenda' && (
        <div className="space-y-4">
          <OpeningHoursCard hours={hours} onChange={updateHour} onApplyToOpenDays={applyHourToOpenDays} />

          <BlockedDatesTab companyId={companyId} />

        </div>
      )}

      {section === 'reservas' && (
        <div className="space-y-4">
          <section
            aria-labelledby="general-rules-heading"
            className="overflow-hidden rounded-2xl border border-[rgba(0,0,0,0.08)] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.03)]"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-[rgba(0,0,0,0.06)] px-5 py-4">
              <h2 id="general-rules-heading" className="text-base font-semibold text-foreground">Regras gerais</h2>
              <p className="text-xs text-muted-foreground">Valem quando uma regra de disponibilidade não diz outra coisa.</p>
            </div>
            <div className="grid gap-x-6 gap-y-5 px-5 py-5 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-sm font-medium text-foreground">Quanto tempo a mesa fica ocupada</Label>
                <Select value={String(reservationDuration)} onValueChange={(value) => setReservationDuration(Number(value))}>
                  <SelectTrigger className={settingsFieldClassName} aria-label="Selecionar duração da reserva">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="15">15 min</SelectItem>
                    <SelectItem value="30">30 min</SelectItem>
                    <SelectItem value="45">45 min</SelectItem>
                    <SelectItem value="60">1 hora</SelectItem>
                    <SelectItem value="90">1h30</SelectItem>
                    <SelectItem value="120">2 horas</SelectItem>
                    <SelectItem value="140">2h20</SelectItem>
                    <SelectItem value="150">2h30</SelectItem>
                    <SelectItem value="160">2h40</SelectItem>
                    <SelectItem value="180">3 horas</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs leading-snug text-muted-foreground">Ocupa a mesa e os lugares do horário durante esse tempo.</p>
              </div>

              <div className="space-y-1.5">
                <Label className="text-sm font-medium text-foreground">Intervalo entre horários</Label>
                <Select value={String(reservationSlotIntervalMinutes)} onValueChange={(value) => setReservationSlotIntervalMinutes(Number(value))}>
                  <SelectTrigger className={settingsFieldClassName} aria-label="Selecionar intervalo da grade pública">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="15">15 min</SelectItem>
                    <SelectItem value="30">30 min</SelectItem>
                    <SelectItem value="45">45 min</SelectItem>
                    <SelectItem value="60">1 hora</SelectItem>
                    <SelectItem value="90">1h30</SelectItem>
                    <SelectItem value="120">2 horas</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs leading-snug text-muted-foreground">Monta os horários da página pública quando não há regra de disponibilidade.</p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="company-settings-max-guests" className="text-sm font-medium text-foreground">Lugares por horário</Label>
                <div className="flex h-10 overflow-hidden rounded-lg border border-[rgba(0,0,0,0.14)] bg-white focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-1">
                  <input
                    id="company-settings-max-guests"
                    name="max_guests_per_slot"
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={maxGuestsPerSlot > 0 ? maxGuestsPerSlot : ''}
                    onChange={(event) => setMaxGuestsPerSlot(Math.max(0, Number(event.target.value) || 0))}
                    placeholder="Sem limite"
                    className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground"
                  />
                  <span className="flex items-center border-l border-[rgba(0,0,0,0.08)] bg-muted/40 px-3 text-sm text-muted-foreground">pessoas</span>
                </div>
                <p className="text-xs leading-snug text-muted-foreground">Máximo de pessoas por horário. Deixe vazio para não ter limite.</p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="company-settings-large-party-threshold" className="text-sm font-medium text-foreground">Grupos grandes vão para o WhatsApp a partir de</Label>
                <div className="flex h-10 overflow-hidden rounded-lg border border-[rgba(0,0,0,0.14)] bg-white focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-1">
                  <input
                    id="company-settings-large-party-threshold"
                    name="large_party_whatsapp_threshold"
                    type="number"
                    min={2}
                    max={20}
                    inputMode="numeric"
                    value={largePartyThreshold}
                    onChange={(event) => setLargePartyThreshold(normalizeLargePartyThreshold(Number(event.target.value)))}
                    placeholder="10"
                    className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground"
                  />
                  <span className="flex items-center border-l border-[rgba(0,0,0,0.08)] bg-muted/40 px-3 text-sm text-muted-foreground">pessoas</span>
                </div>
                <p className="text-xs leading-snug text-muted-foreground">Ex.: 20 manda grupos de 20 pessoas ou mais para o WhatsApp.</p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="company-settings-late-tolerance" className="text-sm font-medium text-foreground">Tolerância de atraso</Label>
                <div className="flex h-10 overflow-hidden rounded-lg border border-[rgba(0,0,0,0.14)] bg-white focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-1">
                  <input
                    id="company-settings-late-tolerance"
                    name="reservation_late_tolerance_minutes"
                    type="number"
                    min={0}
                    max={120}
                    inputMode="numeric"
                    value={reservationLateToleranceMinutes}
                    onChange={(event) => setReservationLateToleranceMinutes(normalizeReservationLateToleranceMinutes(Number(event.target.value)))}
                    placeholder="10"
                    className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground"
                  />
                  <span className="flex items-center border-l border-[rgba(0,0,0,0.08)] bg-muted/40 px-3 text-sm text-muted-foreground">min</span>
                </div>
                <p className="text-xs leading-snug text-muted-foreground">Aparece para o cliente no acompanhamento da reserva. Use 0 para não mostrar.</p>
              </div>

              <PublicReservationChangesSettings
                available={publicReservationChangesAvailable}
                enabled={publicReservationChangesAvailable && publicReservationChangesEnabled}
                minNoticeMinutes={publicReservationChangeMinNoticeMinutes}
                onEnabledChange={(enabled) => {
                  setPublicReservationChangesEnabled(enabled);
                  if (!enabled && parsePublicReservationChangeMinNoticeMinutes(publicReservationChangeMinNoticeMinutes) === null) {
                    setPublicReservationChangeMinNoticeMinutes(buildCompanyFormValues(company!).publicReservationChangeMinNoticeMinutes);
                  }
                }}
                onMinNoticeMinutesChange={setPublicReservationChangeMinNoticeMinutes}
              />
            </div>
          </section>
        </div>
      )}

      {section === 'disponibilidade' && (
        <div className="space-y-4">
          {companyId && (
            <ReservationScheduleRulesCard
              companyId={companyId}
              onlineQuotaEnabled={featureFlags?.features.reservation_online_quota === true}
              globalCapacity={maxGuestsPerSlot}
            />
          )}
        </div>
      )}

      {section === 'empresa' && (
        <div className="space-y-4">
          <Card className={settingsCardClassName}>
            <CardHeader className="space-y-0 pb-2">
              <div className="flex items-start gap-3">
                <div className={settingsBadgeClassName}>
                  <Info className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <CardTitle className="text-lg">Empresa</CardTitle>
                  <CardDescription>Cadastro, identidade visual e canais da empresa.</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-8 pt-2">
              <div className="grid gap-8 md:grid-cols-2">
                <div className="flex flex-col space-y-3">
                  <Label>Logo da empresa</Label>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        disabled={publicCustomizationLocked || uploadingLogo}
                        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        disabled={publicCustomizationLocked || uploadingLogo}
                        className="pointer-events-none gap-2"
                      >
                        {uploadingLogo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                        {uploadingLogo ? 'Enviando...' : 'Enviar logo'}
                      </Button>
                    </div>

                    {logoUrl && (
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={publicCustomizationLocked || uploadingLogo}
                        onClick={() => setLogoUrl('')}
                        className="gap-2 text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                        Remover
                      </Button>
                    )}
                  </div>

                  <p className="text-xs text-muted-foreground">Envie PNG, JPG, WEBP ou SVG com até 2MB.</p>

                  <div className="flex flex-1 min-h-28 items-center justify-center rounded-2xl border border-dashed border-[rgba(0,0,0,0.14)] bg-muted/20 p-4">
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt={companyName ? `Logo de ${companyName}` : 'Logo da empresa'}
                        className="max-h-20 w-auto max-w-full object-contain"
                      />
                    ) : (
                      <p className="text-center text-xs text-muted-foreground">Nenhum logo enviado ainda.</p>
                    )}
                  </div>

                  {publicCustomizationLocked && (
                    <p className="text-xs text-muted-foreground">A logo pública fica bloqueada quando a página pública customizada está desativada.</p>
                  )}
                </div>

                <div className="space-y-4">
                  <div className={settingsFieldGroupClassName}>
                    <Label htmlFor="company-settings-phone" className={settingsLabelClassName}><Phone className="h-4 w-4" /> Telefone</Label>
                    <PhoneInput
                      id="company-settings-phone"
                      name="phone"
                      value={phone}
                      onChange={(value) => setPhone(value)}
                      className={settingsFieldClassName}
                      autoComplete="tel"
                      inputMode="tel"
                    />
                  </div>

                  <div className={settingsFieldGroupClassName}>
                    <Label htmlFor="company-settings-instagram" className={settingsLabelClassName}><Instagram className="h-4 w-4" /> Instagram</Label>
                    <Input
                      id="company-settings-instagram"
                      name="instagram"
                      value={instagram}
                      onChange={(event) => setInstagram(event.target.value)}
                      onBlur={() => setInstagram((current) => normalizeInstagramHandle(current))}
                      placeholder="pluguereservas"
                      className={settingsFieldClassName}
                      autoComplete="off"
                      spellCheck={false}
                    />
                    <p className="text-xs text-muted-foreground">Informe só o usuário. O link do Instagram é montado automaticamente.</p>
                  </div>

                  <div className={settingsFieldGroupClassName}>
                    <Label htmlFor="company-settings-whatsapp" className={settingsLabelClassName}><WhatsAppIcon className="h-4 w-4" /> WhatsApp</Label>
                    <PhoneInput
                      id="company-settings-whatsapp"
                      name="whatsapp"
                      value={whatsapp}
                      onChange={(value) => setWhatsapp(value)}
                      disabled={publicCustomizationLocked}
                      className={settingsFieldClassName}
                      autoComplete="tel"
                      inputMode="tel"
                    />
                    {publicCustomizationLocked && (
                      <p className="text-xs text-muted-foreground">O WhatsApp público fica bloqueado enquanto a feature estiver desativada.</p>
                    )}
                  </div>

                  <div className={settingsFieldGroupClassName}>
                    <Label htmlFor="company-settings-time-zone" className={settingsLabelClassName}><Globe className="h-4 w-4" /> Fuso horário</Label>
                    <Select value={timeZone} onValueChange={setTimeZone}>
                      <SelectTrigger id="company-settings-time-zone" className={settingsFieldClassName}>
                        <SelectValue placeholder="Selecione o fuso horário" />
                      </SelectTrigger>
                      <SelectContent>
                        {buildCompanyTimeZoneOptions(timeZone).map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label} ({option.offsetLabel})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      Define o dia usado nos relatórios. Afeta reservas próximas à meia-noite.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="company-settings-description">Descrição</Label>
                <RichTextEditor
                  id="company-settings-description"
                  value={description}
                  onChange={setDescription}
                  placeholder="Descreva seu restaurante para os clientes..."
                  disabled={publicCustomizationLocked}
                  className={settingsTextAreaClassName}
                />
                {publicCustomizationLocked && (
                  <p className="mt-1 text-xs text-muted-foreground">A descrição pública fica bloqueada quando a página pública customizada está desativada.</p>
                )}
              </div>

              {SHOW_PUBLIC_WAITLIST_DIRECT_LINK_SETTINGS && (
                <div className="border-t border-[rgba(0,0,0,0.08)] pt-4">
                  <div className="space-y-4 rounded-xl border border-[rgba(0,0,0,0.08)] bg-muted/20 p-4">
                    <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                      <div>
                        <Label className="flex items-center gap-1.5 text-base font-semibold">
                          <Users className="h-4 w-4" />
                          Entrada pública na fila de espera
                        </Label>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Este link não aparece na página pública. Só entra quem receber a URL direta.
                        </p>
                      </div>
                      <Switch checked={publicWaitlistEnabled} onCheckedChange={setPublicWaitlistEnabled} />
                    </div>

                    <div className="flex flex-col gap-3 md:flex-row">
                      <Input value={publicWaitlistUrl} readOnly className={cn('font-mono text-sm', settingsFieldClassName)} />
                      <Button
                        type="button"
                        variant="outline"
                        className="h-10 shrink-0 rounded-lg border-[rgba(0,0,0,0.14)] bg-white px-4"
                        onClick={copyPublicWaitlistUrl}
                      >
                        <Copy className="h-4 w-4" />
                        Copiar
                      </Button>
                    </div>

                    {!publicWaitlistEnabled && (
                      <p className="text-xs text-muted-foreground">
                        Quando desabilitado, quem acessar este link verá uma mensagem orientando a se dirigir à unidade para entrar na fila de espera.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {SHOW_PUBLIC_NOTICE_SETTINGS_IN_PUBLIC_TAB && (
                <div className="border-t border-[rgba(0,0,0,0.08)] pt-4">
                  <div className="space-y-5 rounded-xl border border-amber-200/70 bg-amber-50/50 p-4">
                    <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                      <div>
                        <Label className="flex items-center gap-1.5 text-base font-semibold">
                          <Megaphone className="h-4 w-4 text-primary" />
                          Aviso na página pública
                        </Label>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Abre um modal central para visitantes enquanto estiver ativo. Apenas um aviso fica disponível por empresa.
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 rounded-lg bg-white px-3 py-2 shadow-sm">
                        <span className="text-sm font-medium text-muted-foreground">Ativar agora</span>
                        <Switch
                          checked={noticeActive}
                          onCheckedChange={setNoticeActive}
                          disabled={publicCustomizationLocked}
                          aria-label="Ativar aviso público"
                        />
                      </div>
                    </div>

                    <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_16rem]">
                      <div className="space-y-2">
                        <Label htmlFor="company-settings-notice-text">Texto do aviso</Label>
                        <Textarea
                          id="company-settings-notice-text"
                          value={noticeText}
                          onChange={(event) => setNoticeText(event.target.value)}
                          placeholder="Ex.: Hoje teremos menu especial. Reserve sua mesa com antecedência."
                          rows={5}
                          disabled={publicCustomizationLocked}
                          className={cn(settingsTextAreaClassName, 'min-h-[128px] resize-y bg-white')}
                        />
                        <p className="text-xs text-muted-foreground">
                          O aviso pode ter apenas texto, apenas imagem, ou os dois.
                        </p>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="company-settings-notice-active-until">Ativo até</Label>
                        <Input
                          id="company-settings-notice-active-until"
                          type="datetime-local"
                          value={noticeActiveUntil}
                          onChange={(event) => setNoticeActiveUntil(event.target.value)}
                          disabled={publicCustomizationLocked}
                          min={toDateTimeLocalValue(new Date().toISOString())}
                          className={settingsFieldClassName}
                        />
                        <p className="text-xs text-muted-foreground">
                          Depois desse horário o modal para de aparecer automaticamente.
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <Label>Imagem do aviso</Label>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative">
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleNoticeImageUpload}
                            disabled={publicCustomizationLocked || uploadingNoticeImage}
                            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            disabled={publicCustomizationLocked || uploadingNoticeImage}
                            className="pointer-events-none gap-2 bg-white"
                          >
                            {uploadingNoticeImage ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
                            {uploadingNoticeImage ? 'Enviando...' : 'Enviar imagem'}
                          </Button>
                        </div>

                        {noticeImageUrl && (
                          <Button
                            type="button"
                            variant="ghost"
                            disabled={publicCustomizationLocked || uploadingNoticeImage}
                            onClick={() => setNoticeImageUrl('')}
                            className="gap-2 text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                            Remover
                          </Button>
                        )}
                      </div>

                      <div className="flex min-h-36 max-w-md items-center justify-center overflow-hidden rounded-xl border border-dashed border-[rgba(0,0,0,0.14)] bg-white p-3">
                        {noticeImageUrl ? (
                          <img
                            src={noticeImageUrl}
                            alt="Prévia do aviso público"
                            className="max-h-48 w-full rounded-lg object-contain"
                          />
                        ) : (
                          <p className="text-center text-xs text-muted-foreground">Nenhuma imagem enviada para o aviso.</p>
                        )}
                      </div>

                      {publicCustomizationLocked && (
                        <p className="text-xs text-muted-foreground">
                          Avisos da página pública ficam bloqueados quando a página pública customizada está desativada.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className={settingsCardClassName}>
            <CardHeader className="space-y-0 pb-2">
              <div className="flex items-start gap-3">
                <div className={settingsBadgeClassName}>
                  <MapPin className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <CardTitle className="text-lg">Localização</CardTitle>
                  <CardDescription>Endereço e mapa exibidos na página pública.</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6 pt-2">
              <div className="space-y-2">
                <Label htmlFor="company-settings-address">Endereço completo</Label>
                <Textarea
                  id="company-settings-address"
                  name="address"
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                  placeholder={'Rua Exemplo, 123\nBairro, Cidade - UF, 00000-000'}
                  rows={3}
                  className={settingsTextAreaClassName}
                  autoComplete="street-address"
                />
                <p className="text-xs text-muted-foreground">
                  A primeira linha aparece em destaque na página pública. Use uma quebra de linha para separar o restante (bairro, cidade, CEP).
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="company-settings-google-maps">Link do Google Maps (embed)</Label>
                <Input
                  id="company-settings-google-maps"
                  name="google_maps_url"
                  type="url"
                  value={googleMapsUrl}
                  onChange={(event) => setGoogleMapsUrl(event.target.value)}
                  placeholder="https://www.google.com/maps/embed?pb=..."
                  className={settingsFieldClassName}
                  autoComplete="url"
                  inputMode="url"
                  spellCheck={false}
                />
                <p className="text-xs text-muted-foreground">
                  No Google Maps: "Compartilhar" -&gt; "Incorporar mapa" -&gt; copie o valor do atributo{' '}
                  <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground">src</span> do iframe gerado.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="company-settings-google-review">Link de avaliacao no Google</Label>
                <Input
                  id="company-settings-google-review"
                  name="google_review_url"
                  type="url"
                  value={googleReviewUrl}
                  onChange={(event) => setGoogleReviewUrl(event.target.value)}
                  placeholder="https://g.page/r/.../review"
                  className={settingsFieldClassName}
                  autoComplete="url"
                  inputMode="url"
                  spellCheck={false}
                />
                <p className="text-xs text-muted-foreground">
                  Usado na pesquisa de satisfacao para convidar clientes com nota 9 ou 10 a avaliar a empresa no Google.
                </p>
              </div>

              <div className="space-y-2">
                <Label>Prévia do mapa</Label>
                <div className="overflow-hidden rounded-xl border border-dashed border-[rgba(0,0,0,0.14)] bg-muted/15">
                  {getGoogleMapsEmbedUrl(googleMapsUrl, address || 'Brasil') ? (
                    <iframe
                      src={getGoogleMapsEmbedUrl(googleMapsUrl, address || 'Brasil') ?? undefined}
                      width="100%"
                      height="280"
                      style={{ border: 0 }}
                      allowFullScreen
                      loading="lazy"
                      sandbox="allow-scripts allow-same-origin allow-popups"
                      title="Prévia do mapa"
                    />
                  ) : (
                    <div className="flex h-[180px] flex-col items-center justify-center gap-3 px-6 text-center text-sm text-muted-foreground">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/90 text-muted-foreground">
                        <MapPin className="h-5 w-5" />
                      </div>
                      <p>Cole o link acima para visualizar o mapa</p>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className={settingsCardClassName}>
            <CardHeader className="space-y-0 pb-2">
              <div className="flex items-start gap-3">
                <div className={settingsBadgeClassName}>
                  <CreditCard className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <CardTitle className="text-lg">Formas de pagamento</CardTitle>
                  <CardDescription>Selecione quais formas de pagamento são aceitas.</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-2">
              <div>
                {PAYMENT_OPTIONS.map((option, index) => {
                  const Icon = option.icon;

                  return (
                    <div
                      key={option.key}
                      className={cn(
                        'flex items-center justify-between gap-4 py-4',
                        index < PAYMENT_OPTIONS.length - 1 && 'border-b border-[rgba(0,0,0,0.08)]',
                      )}
                    >
                      <Label htmlFor={`pay-${option.key}`} className="flex flex-1 cursor-pointer items-center gap-4">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="space-y-1">
                          <div className="text-sm font-semibold text-foreground">{option.label}</div>
                          <div className="text-sm text-muted-foreground">{option.description}</div>
                        </div>
                      </Label>
                      <Switch
                        id={`pay-${option.key}`}
                        checked={!!payments[option.key]}
                        onCheckedChange={(checked) => setPayments((current) => ({ ...current, [option.key]: checked }))}
                      />
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {section === 'pagina-publica' && (
        <div className="space-y-4 pb-2">
          <div
            role="tablist"
            aria-label="Seções da página pública"
            className="inline-flex w-full gap-1 rounded-xl border border-[rgba(0,0,0,0.08)] bg-muted/30 p-1 sm:w-auto"
          >
            {PUBLIC_PAGE_TABS.map((tab) => {
              const active = publicPageTab === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setPublicPageTab(tab.value)}
                  className={cn(
                    'flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors active:scale-100 sm:flex-none sm:px-4',
                    active
                      ? 'bg-white text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <tab.icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className={cn(
            'grid items-start gap-4',
            // A aba de ações é só uma lista de interruptores: não há o que prever.
            publicPageTab !== 'acoes' && 'lg:grid-cols-[minmax(0,1fr)_15rem] xl:grid-cols-[minmax(0,1fr)_17rem]',
          )}>
            <div className="min-w-0 space-y-4">
              {publicPageTab === 'aparencia' && (
                <>
                  <SettingsPanel
                    icon={ImageIcon}
                    title="Mídia de fundo"
                    description="Foto ou vídeo atrás do topo. Título, logo e botões continuam por cima."
                    action={(
                      <div className="flex items-center gap-2">
                        {heroMediaType === 'image' && heroMediaUrls.length > 0 && (
                          <span className="hidden rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] font-medium text-muted-foreground sm:inline">
                            {heroMediaUrls.length} de {HERO_MEDIA_MAX_IMAGES}
                          </span>
                        )}
                        <InfoTooltip
                          content="Escolha 1 vídeo ou até 4 imagens — os formatos não podem ser misturados. Imagem: 1920×1080px, até 5MB cada. Vídeo: MP4 ou WebM, 6 a 12 segundos em loop, sem áudio, até 15MB."
                          ariaLabel="Requisitos da mídia de fundo"
                          interaction="popover"
                        />
                      </div>
                    )}
                  >
                    <div className="space-y-3 p-4">
                      <div className="relative">
                        <input
                          type="file"
                          accept="image/*,video/mp4,video/webm"
                          multiple
                          onChange={handleHeroMediaUpload}
                          disabled={publicCustomizationLocked || uploadingHeroMedia || saveMutation.isPending}
                          aria-label="Selecionar imagens ou um vídeo para o banner"
                          className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                        />
                        <div
                          className={cn(
                            'flex items-center justify-between gap-3 rounded-xl border border-dashed border-[rgba(0,0,0,0.16)] bg-muted/20 px-4 py-3 transition-colors',
                            !publicCustomizationLocked && 'hover:border-primary/40 hover:bg-primary/5',
                            publicCustomizationLocked && 'opacity-60',
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-primary shadow-sm">
                              {uploadingHeroMedia ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : heroMediaType === 'video' ? (
                                <Video className="h-4 w-4" />
                              ) : (
                                <Upload className="h-4 w-4" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-foreground">
                                {uploadingHeroMedia
                                  ? 'Enviando...'
                                  : heroMediaUrls.length > 0
                                    ? 'Adicionar ou substituir mídia'
                                    : 'Arraste ou clique para enviar'}
                              </p>
                              <p className="truncate text-[11px] text-muted-foreground">
                                {heroMediaUrls.length > 0
                                  ? `${heroMediaUrls.length} ${heroMediaType === 'video' ? 'vídeo' : heroMediaUrls.length === 1 ? 'imagem' : 'imagens'} no banner`
                                  : '1 vídeo ou até 4 imagens'}
                              </p>
                            </div>
                          </div>
                          <span className="hidden shrink-0 rounded-lg border border-[rgba(0,0,0,0.14)] bg-white px-3 py-1.5 text-xs font-semibold text-foreground sm:inline">
                            Selecionar
                          </span>
                        </div>
                      </div>

                      {heroMediaType === 'video' && heroMediaUrls[0] ? (
                        <div className="relative max-w-sm overflow-hidden rounded-xl border border-[rgba(0,0,0,0.1)] bg-[#17130f]">
                          <video src={heroMediaUrls[0]} className="max-h-44 w-full object-contain" muted loop autoPlay playsInline />
                          <Button
                            type="button"
                            size="icon"
                            variant="secondary"
                            disabled={publicCustomizationLocked || uploadingHeroMedia || saveMutation.isPending}
                            onClick={() => removeHeroMedia(0)}
                            aria-label="Remover vídeo do banner"
                            className="absolute right-2 top-2 h-7 w-7 bg-white/95 text-destructive hover:bg-white active:scale-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ) : heroMediaType === 'image' && heroMediaUrls.length > 0 ? (
                        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                          {heroMediaUrls.map((url, index) => (
                            <figure
                              key={`${url}-${index}`}
                              className={cn(
                                'group relative overflow-hidden rounded-lg border bg-muted',
                                index === 0 ? 'border-primary/45 ring-1 ring-primary/15' : 'border-[rgba(0,0,0,0.1)]',
                              )}
                            >
                              <img src={url} alt={`Imagem ${index + 1} do banner`} className="aspect-video w-full object-cover" />
                              {index === 0 && (
                                <figcaption className="absolute left-1.5 top-1.5 rounded-full bg-primary px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-primary-foreground">
                                  Capa
                                </figcaption>
                              )}
                              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-black/75 to-transparent px-1 pb-1 pt-5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                                <div className="flex items-center gap-0.5">
                                  <Button
                                    type="button"
                                    size="icon"
                                    variant="ghost"
                                    disabled={publicCustomizationLocked || uploadingHeroMedia || saveMutation.isPending || index === 0}
                                    onClick={() => moveHeroImage(index, -1)}
                                    aria-label={`Mover imagem ${index + 1} para a esquerda`}
                                    className="h-6 w-6 text-white hover:bg-white/20 hover:text-white active:scale-100"
                                  >
                                    <ChevronLeft className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button
                                    type="button"
                                    size="icon"
                                    variant="ghost"
                                    disabled={publicCustomizationLocked || uploadingHeroMedia || saveMutation.isPending || index === heroMediaUrls.length - 1}
                                    onClick={() => moveHeroImage(index, 1)}
                                    aria-label={`Mover imagem ${index + 1} para a direita`}
                                    className="h-6 w-6 text-white hover:bg-white/20 hover:text-white active:scale-100"
                                  >
                                    <ChevronRight className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="ghost"
                                  disabled={publicCustomizationLocked || uploadingHeroMedia || saveMutation.isPending}
                                  onClick={() => removeHeroMedia(index)}
                                  aria-label={`Remover imagem ${index + 1}`}
                                  className="h-6 w-6 text-white hover:bg-destructive/80 hover:text-white active:scale-100"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </figure>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </SettingsPanel>

                  <SettingsPanel
                    icon={LayoutTemplate}
                    title="Estilo do topo"
                    description="Vale para o celular. No computador o topo é sempre o mesmo."
                  >
                    <div className="grid gap-2 p-4 sm:grid-cols-2">
                      {PUBLIC_HEADER_STYLE_OPTIONS.map((option) => {
                        const selected = publicHeaderStyle === option.value;

                        return (
                          <button
                            key={option.value}
                            type="button"
                            disabled={publicCustomizationLocked}
                            aria-pressed={selected}
                            onClick={() => setPublicHeaderStyle(option.value)}
                            className={cn(
                              'flex items-center gap-3 rounded-xl border p-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60',
                              selected
                                ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                : 'border-[rgba(0,0,0,0.08)] bg-muted/15 hover:bg-muted/30',
                            )}
                          >
                            <span className="w-16 shrink-0">
                              <PublicHeaderStylePreview variant={option.value} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-semibold text-foreground">{option.label}</span>
                              <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{option.description}</span>
                            </span>
                            <span
                              className={cn(
                                'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                                selected ? 'border-primary' : 'border-muted-foreground/40',
                              )}
                            >
                              {selected && <span className="h-2 w-2 rounded-full bg-primary" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </SettingsPanel>
                </>
              )}

              {publicPageTab === 'acoes' && (
                <SettingsPanel
                  icon={MessageCircle}
                  title="Botões e links públicos"
                  description="O que aparece na página e o acesso direto à fila."
                >
                  <SettingRow
                    title="Botão do WhatsApp"
                    description="Flutuante, no canto da página pública."
                    control={(
                      <Switch
                        checked={showPublicWhatsappButton === 'show'}
                        onCheckedChange={(checked) => setShowPublicWhatsappButton(checked ? 'show' : 'hide')}
                        disabled={publicCustomizationLocked}
                        aria-label="Ativar botão do WhatsApp na página pública"
                      />
                    )}
                  />

                  <SettingRow
                    title='Botão "Reservar agora" no topo'
                    description="Aparece no topo da página pública, no celular e no computador."
                    control={(
                      <Switch
                        checked={showPublicHeroReserveButton}
                        onCheckedChange={setShowPublicHeroReserveButton}
                        aria-label="Ativar botão reservar agora no topo"
                      />
                    )}
                  />

                  <SettingRow
                    title='Botão "Reservar agora" fixo'
                    description="Fixo no rodapé da versão mobile."
                    control={(
                      <Switch
                        checked={showPublicStickyReserveButton}
                        onCheckedChange={setShowPublicStickyReserveButton}
                        aria-label="Ativar botão sticky reservar agora"
                      />
                    )}
                  />

                  <SettingRow
                    title="Entrada pública na fila de espera"
                    description="Não aparece na página: só entra quem recebe a URL direta."
                    control={<Switch checked={publicWaitlistEnabled} onCheckedChange={setPublicWaitlistEnabled} />}
                  >
                    <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                      <Input value={publicWaitlistUrl} readOnly className={cn('h-9 font-mono text-xs', settingsFieldClassName)} />
                      <Button
                        type="button"
                        variant="outline"
                        className="h-9 shrink-0 gap-1.5 rounded-lg border-[rgba(0,0,0,0.14)] bg-white px-3 text-xs active:scale-100"
                        onClick={copyPublicWaitlistUrl}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copiar
                      </Button>
                    </div>
                    {!publicWaitlistEnabled && (
                      <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
                        Desligado, quem abrir o link vê um aviso para procurar a unidade.
                      </p>
                    )}
                  </SettingRow>
                </SettingsPanel>
              )}

              {publicPageTab === 'mensagens' && (
                <>
                  {featureFlags?.features.active_communication !== false && (
                    // Ao mexer em um bloco, a prévia salta para ele: a coluna mostra o que está sendo editado.
                    <div onFocusCapture={() => setPublicMessagePreview('aviso')} onPointerDownCapture={() => setPublicMessagePreview('aviso')}>
                    <SettingsPanel
                      icon={Megaphone}
                      title="Aviso na página"
                      description="Modal temporário para quem visita. Um por empresa, some ao expirar."
                      action={(
                        <Switch
                          checked={noticeActive}
                          onCheckedChange={setNoticeActive}
                          disabled={publicCustomizationLocked}
                          aria-label="Ativar aviso público"
                        />
                      )}
                    >
                      <div className="grid gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_13rem]">
                        <div className="space-y-1.5">
                          <Label htmlFor="company-settings-notice-text" className="text-xs font-medium text-muted-foreground">
                            Texto
                          </Label>
                          <Textarea
                            id="company-settings-notice-text"
                            value={noticeText}
                            onChange={(event) => setNoticeText(event.target.value)}
                            placeholder="Ex.: Hoje teremos menu especial. Reserve sua mesa com antecedência."
                            rows={4}
                            disabled={publicCustomizationLocked}
                            className={cn(settingsTextAreaClassName, 'min-h-[104px] resize-y bg-white')}
                          />
                          <p className="text-[11px] text-muted-foreground">Pode ter só texto, só imagem, ou os dois.</p>
                        </div>

                        <div className="space-y-3">
                          <div className="space-y-1.5">
                            <Label htmlFor="company-settings-notice-active-until" className="text-xs font-medium text-muted-foreground">
                              Expira em
                            </Label>
                            <Input
                              id="company-settings-notice-active-until"
                              type="datetime-local"
                              value={noticeActiveUntil}
                              onChange={(event) => setNoticeActiveUntil(event.target.value)}
                              disabled={publicCustomizationLocked}
                              min={toDateTimeLocalValue(new Date().toISOString())}
                              className={cn(settingsFieldClassName, 'h-9 text-xs')}
                            />
                          </div>

                          <div className="space-y-1.5">
                            <Label className="text-xs font-medium text-muted-foreground">Imagem</Label>
                            {noticeImageUrl ? (
                              <div className="group relative overflow-hidden rounded-lg border border-[rgba(0,0,0,0.1)] bg-muted">
                                <img src={noticeImageUrl} alt="Prévia do aviso público" className="max-h-28 w-full object-contain" />
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="secondary"
                                  disabled={publicCustomizationLocked || uploadingNoticeImage}
                                  onClick={() => setNoticeImageUrl('')}
                                  aria-label="Remover imagem do aviso"
                                  className="absolute right-1.5 top-1.5 h-7 w-7 bg-white/95 text-destructive hover:bg-white active:scale-100"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            ) : (
                              <div className="relative">
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={handleNoticeImageUpload}
                                  disabled={publicCustomizationLocked || uploadingNoticeImage}
                                  aria-label="Enviar imagem do aviso"
                                  className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                                />
                                <div className="flex items-center gap-2 rounded-lg border border-dashed border-[rgba(0,0,0,0.16)] bg-muted/20 px-3 py-2.5">
                                  {uploadingNoticeImage ? (
                                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                                  ) : (
                                    <Upload className="h-4 w-4 text-primary" />
                                  )}
                                  <span className="text-xs font-medium text-foreground">
                                    {uploadingNoticeImage ? 'Enviando...' : 'Enviar imagem'}
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </SettingsPanel>
                    </div>
                  )}

                  {featureFlags?.features.flow_protection !== false && (
                    <div onFocusCapture={() => setPublicMessagePreview('recuperacao')} onPointerDownCapture={() => setPublicMessagePreview('recuperacao')}>
                    <SettingsPanel
                      icon={Info}
                      title="Recuperação ao sair"
                      description="Aparece antes de fechar a reserva, quando data e horário já foram escolhidos."
                      action={(
                        <Switch
                          checked={showPublicReservationExitPrompt}
                          onCheckedChange={setShowPublicReservationExitPrompt}
                          aria-label="Ativar confirmação ao sair do modal de reserva"
                        />
                      )}
                    >
                      <div className="space-y-4 p-4">
                        <div className="space-y-1.5">
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <Label htmlFor="public-reservation-exit-primary-text" className="text-xs font-medium text-muted-foreground">
                              Texto de apoio
                            </Label>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Button
                                type="button"
                                variant="outline"
                                className="h-7 rounded-lg border-[rgba(0,0,0,0.14)] bg-white px-2 text-[11px] font-semibold active:scale-100"
                                onClick={() => insertPublicReservationExitPromptToken('primary', '{empresa}')}
                              >
                                Empresa
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                className="h-7 w-7 rounded-lg border-[rgba(0,0,0,0.14)] bg-white p-0 text-[11px] font-bold active:scale-100"
                                onClick={() => wrapPublicReservationExitPromptSelection('primary', 'b')}
                                aria-label="Negrito no texto de apoio"
                              >
                                B
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                className="h-7 w-7 rounded-lg border-[rgba(0,0,0,0.14)] bg-white p-0 text-[11px] font-semibold underline underline-offset-2 active:scale-100"
                                onClick={() => wrapPublicReservationExitPromptSelection('primary', 'u')}
                                aria-label="Sublinhado no texto de apoio"
                              >
                                U
                              </Button>
                              <Select
                                value={publicReservationExitPromptPrimaryTextSize}
                                onValueChange={(value) => setPublicReservationExitPromptPrimaryTextSize(normalizePublicReservationExitPromptTextSize(value))}
                              >
                                <SelectTrigger className="h-7 w-28 rounded-lg border-[rgba(0,0,0,0.14)] bg-white text-[11px] shadow-none" aria-label="Selecionar tamanho do texto de apoio">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {PUBLIC_RESERVATION_EXIT_PROMPT_SIZE_OPTIONS.map((option) => (
                                    <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                          <Textarea
                            id="public-reservation-exit-primary-text"
                            ref={publicReservationExitPromptPrimaryTextRef}
                            value={publicReservationExitPromptPrimaryText}
                            onChange={(event) => setPublicReservationExitPromptPrimaryText(event.target.value)}
                            rows={2}
                            className={cn(settingsTextAreaClassName, 'bg-white')}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <Label htmlFor="public-reservation-exit-secondary-text" className="text-xs font-medium text-muted-foreground">
                              Texto de fechamento
                            </Label>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Button
                                type="button"
                                variant="outline"
                                className="h-7 rounded-lg border-[rgba(0,0,0,0.14)] bg-white px-2 text-[11px] font-semibold active:scale-100"
                                onClick={() => insertPublicReservationExitPromptToken('secondary', '{empresa}')}
                              >
                                Empresa
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                className="h-7 w-7 rounded-lg border-[rgba(0,0,0,0.14)] bg-white p-0 text-[11px] font-bold active:scale-100"
                                onClick={() => wrapPublicReservationExitPromptSelection('secondary', 'b')}
                                aria-label="Negrito no texto de fechamento"
                              >
                                B
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                className="h-7 w-7 rounded-lg border-[rgba(0,0,0,0.14)] bg-white p-0 text-[11px] font-semibold underline underline-offset-2 active:scale-100"
                                onClick={() => wrapPublicReservationExitPromptSelection('secondary', 'u')}
                                aria-label="Sublinhado no texto de fechamento"
                              >
                                U
                              </Button>
                              <Select
                                value={publicReservationExitPromptSecondaryTextSize}
                                onValueChange={(value) => setPublicReservationExitPromptSecondaryTextSize(normalizePublicReservationExitPromptTextSize(value))}
                              >
                                <SelectTrigger className="h-7 w-28 rounded-lg border-[rgba(0,0,0,0.14)] bg-white text-[11px] shadow-none" aria-label="Selecionar tamanho do texto de fechamento">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {PUBLIC_RESERVATION_EXIT_PROMPT_SIZE_OPTIONS.map((option) => (
                                    <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                          <Textarea
                            id="public-reservation-exit-secondary-text"
                            ref={publicReservationExitPromptSecondaryTextRef}
                            value={publicReservationExitPromptSecondaryText}
                            onChange={(event) => setPublicReservationExitPromptSecondaryText(event.target.value)}
                            rows={2}
                            className={cn(settingsTextAreaClassName, 'bg-white')}
                          />
                        </div>

                        <p className="rounded-lg border border-[rgba(0,0,0,0.06)] bg-muted/20 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
                          {PUBLIC_RESERVATION_EXIT_PROMPT_TEXT_HELPER}
                        </p>
                      </div>
                    </SettingsPanel>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Em telas largas a prévia acompanha a edição; abaixo disso ela abre
                sob demanda, para não empurrar os campos para fora da tela. */}
            {publicPageTab !== 'acoes' && (
              <aside className="hidden lg:sticky lg:top-4 lg:block">
                {publicPagePreview}
              </aside>
            )}
          </div>

          <div className="sticky bottom-0 z-10 -mx-4 flex items-center justify-between gap-3 border-t border-[rgba(0,0,0,0.08)] bg-background/92 px-4 py-3 backdrop-blur lg:-mx-5 lg:px-5">
            <div className="flex min-w-0 items-center gap-2">
              {publicPageTab !== 'acoes' && (
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 shrink-0 gap-1.5 rounded-lg border-[rgba(0,0,0,0.14)] bg-white px-3 text-xs active:scale-100 lg:hidden"
                  onClick={() => setPublicPreviewOpen(true)}
                >
                  <Eye className="h-3.5 w-3.5" />
                  Ver prévia
                </Button>
              )}
              <p className="hidden truncate text-xs text-muted-foreground sm:block">
                {hasUnsavedChanges ? 'Alterações ainda não salvas nesta página.' : 'Tudo salvo.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {hasUnsavedChanges && !saveMutation.isPending && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/80 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  Não salvo
                </span>
              )}
              <Button
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending || uploadingHeroMedia}
                className="h-9 gap-2 rounded-lg px-4 active:scale-100"
              >
                <Save className="h-4 w-4" />
                {saveMutation.isPending ? 'Salvando...' : 'Salvar'}
              </Button>
            </div>
          </div>

          <Dialog open={publicPreviewOpen} onOpenChange={setPublicPreviewOpen}>
            <DialogContent className="max-w-sm">
              <DialogHeader>
                <DialogTitle className="text-base">Prévia da página pública</DialogTitle>
              </DialogHeader>
              {publicPagePreview}
            </DialogContent>
          </Dialog>
        </div>
      )}
    </div>
  );
}
