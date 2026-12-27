'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { hasAnalyticsConsent } from '@/lib/analytics';
import { useProStatus } from '@/hooks/useProStatus';

interface WindowWithAds extends Window {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  adsbygoogle?: unknown[] & {
    requestNonPersonalizedAds?: number;
    pauseAdRequests?: number;
  };
}

function subscribeConsent(callback: () => void) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('fc-consent-changed', callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener('fc-consent-changed', callback);
    window.removeEventListener('storage', callback);
  };
}

function getConsentSnapshot(): boolean {
  return hasAnalyticsConsent();
}

function getServerConsentSnapshot(): boolean {
  return false;
}

const ADSENSE_BLOCKED_PREFIXES = [
  '/telemetry',
  '/admin',
  '/settings',
  '/store',
  '/shorts',
  '/privacy',
  '/terms',
  '/dmca',
  '/about',
  '/contact',
  '/editorial-standards',
];

export function isAdSenseEligiblePath(pathname: string | null): boolean {
  if (!pathname) return false;
  if (ADSENSE_BLOCKED_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return false;
  }
  return pathname === '/' || pathname === '/articles' || pathname.startsWith('/articles/') || pathname === '/data-reports' || pathname.startsWith('/data-reports/') || pathname.startsWith('/author/');
}

function checkDomNoIndex(): boolean {
  if (typeof document === 'undefined') return false;
  if (document.querySelector('[data-fc-noindex="true"]')) {
    return true;
  }
  const robotsMeta = document.querySelector('meta[name="robots"]');
  const content = robotsMeta?.getAttribute('content')?.toLowerCase() || '';
  return content.includes('noindex');
}

function syncAdsConsentState(granted: boolean): void {
  if (typeof window === 'undefined') return;
  const w = window as WindowWithAds;
  w.dataLayer = w.dataLayer || [];
  if (typeof w.gtag !== 'function') {
    w.gtag = (...args: unknown[]) => {
      w.dataLayer?.push(args);
    };
  }
  const state = granted ? 'granted' : 'denied';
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
  w.adsbygoogle = w.adsbygoogle || ([] as unknown as WindowWithAds['adsbygoogle']);
  if (w.adsbygoogle) {
    w.adsbygoogle.requestNonPersonalizedAds = granted ? 0 : 1;
  }
}

/** Tracks whether the current DOM marks the page noindex (robots meta or data-fc-noindex). */
function useDomNoIndex(pathname: string | null): boolean {
  const [isNoIndex, setIsNoIndex] = useState(false);

  useEffect(() => {
    const updateNoIndex = () => setIsNoIndex(checkDomNoIndex());
    updateNoIndex();

    const observer = new MutationObserver(updateNoIndex);
    observer.observe(document.head, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['content'],
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-fc-noindex'],
    });
    window.addEventListener('fc-noindex-changed', updateNoIndex);

    return () => {
      observer.disconnect();
      window.removeEventListener('fc-noindex-changed', updateNoIndex);
    };
  }, [pathname]);
  return isNoIndex;
}

function syncPauseAdRequests(paused: boolean): void {
  if (typeof window === 'undefined') return;
  const w = window as WindowWithAds;
  w.adsbygoogle = w.adsbygoogle || ([] as unknown as WindowWithAds['adsbygoogle']);
  if (w.adsbygoogle) {
    w.adsbygoogle.pauseAdRequests = paused ? 1 : 0;
  }
}

export default function AdSenseScript() {
  const pathname = usePathname();
  const isPro = useProStatus();
  const hasConsent = useSyncExternalStore(
    subscribeConsent,
    getConsentSnapshot,
    getServerConsentSnapshot,
  );
  const isNoIndex = useDomNoIndex(pathname);
  const eligible = isAdSenseEligiblePath(pathname) && !isPro && !isNoIndex;

  useEffect(() => {
    syncAdsConsentState(hasConsent);
  }, [hasConsent]);

  useEffect(() => {
    syncPauseAdRequests(!eligible);
  }, [eligible]);

  return null;
}
