import { X } from 'lucide-react';
import { OPERATOR_APP_PLAY_URL } from '@/lib/operator-app';

interface OperatorAppInstallBannerProps {
  onDismiss: () => void;
}

export default function OperatorAppInstallBanner({ onDismiss }: OperatorAppInstallBannerProps) {
  return (
    <section
      aria-label="Plug Guest Operador"
      className="mb-4 grid grid-cols-[2.25rem_minmax(0,1fr)_2.75rem] items-center gap-x-2.5 rounded-xl border border-border bg-card px-3 py-2 min-[480px]:grid-cols-[2.25rem_minmax(0,1fr)_auto_2.75rem]"
    >
      <img
        src="/images/operator-app-icon.png"
        alt=""
        width={36}
        height={36}
        className="col-start-1 row-start-1 rounded-lg"
      />
      <div className="col-start-2 row-start-1 min-w-0">
        <p className="text-sm font-semibold leading-tight text-card-foreground">Plug Guest Operador</p>
        <p className="mt-0.5 text-xs leading-snug text-muted-foreground">Acompanhe o serviço da sua unidade pelo app.</p>
      </div>
      <a
        href={OPERATOR_APP_PLAY_URL}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onDismiss}
        className="col-span-2 col-start-2 row-start-2 inline-flex w-fit touch-manipulation rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring min-[480px]:col-span-1 min-[480px]:col-start-3 min-[480px]:row-start-1"
      >
        <img
          src="/images/google-play-badge-pt-br.png"
          alt="Disponível no Google Play"
          width={646}
          height={250}
          className="h-12 w-auto max-w-none"
        />
      </a>
      <button
        type="button"
        aria-label="Fechar aviso do app de operador"
        onClick={onDismiss}
        className="col-start-3 row-start-1 inline-flex size-11 touch-manipulation items-center justify-center rounded-md text-muted-foreground active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring min-[480px]:col-start-4"
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    </section>
  );
}
