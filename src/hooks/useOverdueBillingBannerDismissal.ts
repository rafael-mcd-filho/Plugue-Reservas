import { useState } from 'react';

const dismissStorageKey = (companyId: string) => `platform-billing:overdue-banner-dismissed:${companyId}`;

function readDismissed(companyId: string) {
  try {
    return window.sessionStorage.getItem(dismissStorageKey(companyId)) === '1';
  } catch {
    return false;
  }
}

export function useOverdueBillingBannerDismissal(companyId?: string) {
  const [dismissedCompanyId, setDismissedCompanyId] = useState<string | null>(() => (
    companyId && readDismissed(companyId) ? companyId : null
  ));
  const dismissed = !!companyId && (dismissedCompanyId === companyId || readDismissed(companyId));

  function dismiss() {
    if (!companyId) return;
    try {
      window.sessionStorage.setItem(dismissStorageKey(companyId), '1');
    } catch {
      // Sem armazenamento da sessão, o aviso some só até a próxima montagem.
    }
    setDismissedCompanyId(companyId);
  }

  return { dismissed, dismiss };
}
