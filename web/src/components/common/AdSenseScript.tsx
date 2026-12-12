'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { hasAnalyticsConsent } from '@/lib/analytics';
import { useProStatus } from '@/hooks/useProStatus';

interface WindowWithAds extends Window {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  adsbygoogle?: unknown[] & { requestNonPersonalizedAds?: number };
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

function isAdSenseEligiblePath(pathname: string | null): boolean {
  if (!pathname) return false;
  if (ADSENSE_BLOCKED_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return false;
  }
  return (
    pathname === '/' ||
    pathname.startsWith('/articles') ||
    pathname.startsWith('/match/') ||
    pathname.startsWith('/fixtures') ||
    pathname.startsWith('/standings') ||
    pathname.startsWith('/tools')
  );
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

export default function AdSenseScript() {
  const pathname = usePathname();
  const isPro = useProStatus();
  const hasConsent = useSyncExternalStore(
    subscribeConsent,
    getConsentSnapshot,
    getServerConsentSnapshot,
  );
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

  useEffect(() => {
    syncAdsConsentState(hasConsent);
  }, [hasConsent]);

  if (!isAdSenseEligiblePath(pathname) || isNoIndex || isPro) {
    return null;
  }

  const adsenseClientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID || 'ca-pub-6717632447198427';
  const npaInitScript = `(function(){window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){window.dataLayer.push(arguments);};var accepted=false;try{accepted=localStorage.getItem('fc-cookie-consent-v1')==='accepted';}catch(e){}var st=accepted?'granted':'denied';window.gtag('consent','default',{ad_storage:st,ad_user_data:st,ad_personalization:st,analytics_storage:st,wait_for_update:500});window.adsbygoogle=window.adsbygoogle||[];window.adsbygoogle.requestNonPersonalizedAds=accepted?0:1;})();`;

  return (
    <>
      <Script
        id="google-adsense-consent-init"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{ __html: npaInitScript }}
      />
      <Script
        id="google-adsense"
        strategy="afterInteractive"
        src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClientId}`}
        crossOrigin="anonymous"
      />
    </>
  );
}
