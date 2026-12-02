'use client';

import React, { useSyncExternalStore } from 'react';
import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { hasAnalyticsConsent } from '@/lib/analytics';
import { useProStatus } from '@/hooks/useProStatus';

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

export default function AdSenseScript() {
  const pathname = usePathname();
  const isTelemetry = pathname?.startsWith('/telemetry') ?? false;
  const isPro = useProStatus();
  const hasConsent = useSyncExternalStore(
    subscribeConsent,
    getConsentSnapshot,
    getServerConsentSnapshot,
  );

  if (isTelemetry || isPro || !hasConsent) {
    return null;
  }

  const adsenseClientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID || 'ca-pub-6717632447198427';

  return (
    <Script
      id="google-adsense"
      strategy="afterInteractive"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClientId}`}
      crossOrigin="anonymous"
    />
  );
}
