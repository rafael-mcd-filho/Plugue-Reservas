export const OPERATOR_APP_PLAY_URL = 'https://play.google.com/store/apps/details?id=com.plugguest.operador';

export function isAndroidBrowser() {
  if (typeof navigator === 'undefined') return false;

  const { userAgent, userAgentData } = navigator as Navigator & {
    userAgentData?: { platform?: string };
  };
  return userAgentData?.platform === 'Android' || /\bAndroid\b/i.test(userAgent);
}
