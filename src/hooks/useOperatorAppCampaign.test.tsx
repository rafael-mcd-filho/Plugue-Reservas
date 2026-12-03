import { StrictMode } from 'react';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OPERATOR_APP_CAMPAIGN_START, useOperatorAppCampaign } from './useOperatorAppCampaign';

const DAY_MS = 24 * 60 * 60 * 1000;

function renderCampaign(userId = 'operator-1', eligible = true, visitKey = 'first') {
  return renderHook((props) => useOperatorAppCampaign(props.userId, props.eligible, props.visitKey), {
    initialProps: { userId, eligible, visitKey },
    wrapper: StrictMode,
  });
}

describe('useOperatorAppCampaign', () => {
  beforeEach(() => {
    const items = new Map<string, string>();
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => items.get(key) ?? null,
        setItem: (key: string, value: string) => items.set(key, value),
        get length() { return items.size; },
      },
    });
    vi.spyOn(Date, 'now').mockReturnValue(OPERATOR_APP_CAMPAIGN_START);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('gives priority notices time to clear and restores an already visible banner on the same visit', () => {
    const campaign = renderCampaign('operator-1', false);
    expect(campaign.result.current.visible).toBe(false);
    expect(window.localStorage.length).toBe(0);

    campaign.rerender({ userId: 'operator-1', eligible: true, visitKey: 'first' });
    expect(campaign.result.current.visible).toBe(true);

    campaign.rerender({ userId: 'operator-1', eligible: false, visitKey: 'first' });
    expect(campaign.result.current.visible).toBe(false);

    campaign.rerender({ userId: 'operator-1', eligible: true, visitKey: 'first' });
    expect(campaign.result.current.visible).toBe(true);
  });

  it('shows one reminder after seven days without repeating across navigation or reloads', () => {
    const campaign = renderCampaign();
    expect(campaign.result.current.visible).toBe(true);

    campaign.rerender({ userId: 'operator-1', eligible: true, visitKey: 'second' });
    expect(campaign.result.current.visible).toBe(false);

    campaign.rerender({ userId: 'operator-1', eligible: true, visitKey: 'first' });
    expect(campaign.result.current.visible).toBe(false);
    campaign.unmount();

    vi.mocked(Date.now).mockReturnValue(OPERATOR_APP_CAMPAIGN_START + 7 * DAY_MS - 1);
    const earlyVisit = renderCampaign();
    expect(earlyVisit.result.current.visible).toBe(false);
    earlyVisit.unmount();

    vi.mocked(Date.now).mockReturnValue(OPERATOR_APP_CAMPAIGN_START + 7 * DAY_MS);
    const reminder = renderCampaign();
    expect(reminder.result.current.visible).toBe(true);
    reminder.unmount();

    vi.mocked(Date.now).mockReturnValue(OPERATOR_APP_CAMPAIGN_START + 14 * DAY_MS);
    expect(renderCampaign().result.current.visible).toBe(false);
  });

  it('remembers dismissal for the same account and lets another account see the banner', () => {
    const campaign = renderCampaign();
    act(() => campaign.result.current.dismiss());
    expect(campaign.result.current.visible).toBe(false);
    campaign.unmount();

    vi.mocked(Date.now).mockReturnValue(OPERATOR_APP_CAMPAIGN_START + 8 * DAY_MS);
    expect(renderCampaign().result.current.visible).toBe(false);
    expect(renderCampaign('operator-2').result.current.visible).toBe(true);
  });

  it('opens for new visits only within the 30-day launch window', () => {
    vi.mocked(Date.now).mockReturnValue(OPERATOR_APP_CAMPAIGN_START - 1);
    const beforeLaunch = renderCampaign();
    expect(beforeLaunch.result.current.visible).toBe(false);
    beforeLaunch.unmount();

    vi.mocked(Date.now).mockReturnValue(OPERATOR_APP_CAMPAIGN_START + 30 * DAY_MS - 1);
    const lastVisit = renderCampaign();
    expect(lastVisit.result.current.visible).toBe(true);
    lastVisit.unmount();

    vi.mocked(Date.now).mockReturnValue(OPERATOR_APP_CAMPAIGN_START + 30 * DAY_MS);
    expect(renderCampaign('operator-2').result.current.visible).toBe(false);
  });

  it('keeps dismissal in memory when browser storage is blocked', () => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() { throw new Error('storage blocked'); },
    });

    const campaign = renderCampaign('restricted-operator');
    expect(campaign.result.current.visible).toBe(true);
    act(() => campaign.result.current.dismiss());
    campaign.unmount();

    vi.mocked(Date.now).mockReturnValue(OPERATOR_APP_CAMPAIGN_START + 7 * DAY_MS);
    expect(renderCampaign('restricted-operator').result.current.visible).toBe(false);
  });
});
