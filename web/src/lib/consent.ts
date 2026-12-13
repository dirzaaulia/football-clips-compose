export const CONSENT_STORAGE_KEY = 'fc-cookie-consent-v1';

interface WindowWithGtag extends Window {
  gtag?: (cmd: string, event: string, params: Record<string, unknown>) => void;
  adsbygoogle?: unknown[] & { requestNonPersonalizedAds?: number };
}

export function updateGoogleConsentMode(granted: boolean): void {
  if (typeof window === 'undefined') return;
  const state = granted ? 'granted' : 'denied';
  const w = window as WindowWithGtag;
  if (typeof w.gtag === 'function') {
    try {
      w.gtag('consent', 'update', {
        ad_storage: state,
        ad_user_data: state,
        ad_personalization: state,
        analytics_storage: state,
      });
    } catch {
      // Ignore gtag errors
    }
  }
  w.adsbygoogle = w.adsbygoogle || ([] as unknown as WindowWithGtag['adsbygoogle']);
  if (w.adsbygoogle) {
    w.adsbygoogle.requestNonPersonalizedAds = granted ? 0 : 1;
  }
  window.dispatchEvent(new Event('fc-consent-changed'));
}

export function hasStoredConsent(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(CONSENT_STORAGE_KEY) === 'accepted';
  } catch {
    return false;
  }
}

export function hasConsentDecision(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(localStorage.getItem(CONSENT_STORAGE_KEY));
  } catch {
    return false;
  }
}

export function openCookieSettings(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event('fc-open-cookie-settings'));
}
