import { useEffect, useRef, useState } from 'react';

const DAY_MS = 24 * 60 * 60 * 1000;
export const OPERATOR_APP_CAMPAIGN_START = Date.parse('2026-12-03T00:00:00-03:00');
const CAMPAIGN_END = OPERATOR_APP_CAMPAIGN_START + 30 * DAY_MS;
const REMINDER_INTERVAL = 7 * DAY_MS;
const STORAGE_KEY = 'operator-app-launch-2026-12';

interface CampaignState {
  firstShownAt: number | null;
  reminderShown: boolean;
  dismissed: boolean;
}

interface Exposure {
  storageKey: string;
  visitKey: string;
}

const initialCampaign: CampaignState = {
  firstShownAt: null,
  reminderShown: false,
  dismissed: false,
};
const memoryFallback = new Map<string, CampaignState>();

function readCampaign(storageKey: string): CampaignState {
  const fallback = memoryFallback.get(storageKey);
  if (fallback) return fallback;

  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return initialCampaign;

    const stored = JSON.parse(raw) as Partial<CampaignState> | null;
    return {
      firstShownAt: typeof stored?.firstShownAt === 'number' ? stored.firstShownAt : null,
      reminderShown: stored?.reminderShown === true,
      dismissed: stored?.dismissed === true,
    };
  } catch {
    return initialCampaign;
  }
}

function writeCampaign(storageKey: string, campaign: CampaignState) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(campaign));
    memoryFallback.delete(storageKey);
  } catch {
    memoryFallback.set(storageKey, campaign);
  }
}

export function useOperatorAppCampaign(accountKey: string, eligible: boolean, visitKey: string) {
  const storageKey = `${STORAGE_KEY}:${accountKey}`;
  const lastExposure = useRef<Exposure | null>(null);
  const [exposure, setExposure] = useState<Exposure | null>(null);

  useEffect(() => {
    const previous = lastExposure.current;
    if (previous?.storageKey === storageKey && previous.visitKey === visitKey) return;
    lastExposure.current = null;
    setExposure(null);

    const now = Date.now();
    if (!accountKey || !eligible || now < OPERATOR_APP_CAMPAIGN_START || now >= CAMPAIGN_END) return;

    const campaign = readCampaign(storageKey);
    if (campaign.dismissed || campaign.reminderShown) return;
    if (campaign.firstShownAt !== null && now - campaign.firstShownAt < REMINDER_INTERVAL) return;

    writeCampaign(storageKey, {
      firstShownAt: campaign.firstShownAt ?? now,
      reminderShown: campaign.firstShownAt !== null,
      dismissed: false,
    });

    const nextExposure = { storageKey, visitKey };
    lastExposure.current = nextExposure;
    setExposure(nextExposure);
  }, [accountKey, eligible, storageKey, visitKey]);

  useEffect(() => {
    if (!exposure) return;

    function handleStorage(event: StorageEvent) {
      if (event.key === storageKey && readCampaign(storageKey).dismissed) {
        lastExposure.current = null;
        setExposure(null);
      }
    }

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [exposure, storageKey]);

  function dismiss() {
    if (!accountKey) return;
    writeCampaign(storageKey, { ...readCampaign(storageKey), dismissed: true });
    lastExposure.current = null;
    setExposure(null);
  }

  const visible = eligible && exposure?.storageKey === storageKey && exposure.visitKey === visitKey;
  return { visible, dismiss };
}
