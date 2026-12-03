import { AlertTriangle, ArrowRight, X } from 'lucide-react';
import { Link } from 'react-router-dom';

interface OverdueBillingBannerProps {
  show: boolean;
  invoicesPath?: string;
  onDismiss?: () => void;
}

export default function OverdueBillingBanner({
  show,
  invoicesPath,
  onDismiss,
}: OverdueBillingBannerProps) {
  if (!show) return null;

  return (
    <section
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="shrink-0 min-w-0 border-b border-destructive/20 bg-destructive/[0.07] px-4 py-1.5 text-[hsl(0_55%_32%)]"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
        <AlertTriangle
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-destructive"
        />
        <p className="min-w-0 flex-1 basis-64 text-sm leading-snug">
          <span className="font-semibold">Há faturas vencidas há 3 dias ou mais.</span>{' '}
          Regularize o pagamento para evitar a suspensão da conta.
        </p>

        {invoicesPath && (
          <Link
            to={invoicesPath}
            className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-md px-1 text-sm font-semibold text-destructive underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive"
          >
            Ver faturas
            <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
          </Link>
        )}

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dispensar o aviso até fechar o navegador"
            title="Dispensar até fechar o navegador"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-destructive/80 transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        )}
      </div>
    </section>
  );
}
