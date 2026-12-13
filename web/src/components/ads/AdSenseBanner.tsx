'use client';

import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { hasAnalyticsConsent } from '@/lib/analytics';
import { useProStatus } from '@/hooks/useProStatus';
import { useAdBlockDetector } from '@/hooks/useAdBlockDetector';
import { isWebAffiliateEnabled } from '@/lib/affiliate/amazon';
import AffiliateFallbackBanner from './AffiliateFallbackBanner';

interface AdSenseBannerProps {
  slotId?: string;
  format?: 'auto' | 'rectangle' | 'horizontal';
  className?: string;
  club?: string;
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

export default function AdSenseBanner({
  slotId,
  format = 'auto',
  className = '',
  club,
}: AdSenseBannerProps) {
  const isPro = useProStatus();
  const isAdBlocked = useAdBlockDetector();
  const hasConsent = useSyncExternalStore(
    subscribeConsent,
    () => hasAnalyticsConsent(),
    () => false,
  );
  const pushedRef = useRef(false);
  const isEnabled = process.env.NEXT_PUBLIC_ADSENSE_ENABLED === 'true';
  const clientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID || 'ca-pub-6717632447198427';

  useEffect(() => {
    if (!isEnabled || isPro || isAdBlocked || !hasConsent || !slotId || pushedRef.current) return;
    pushedRef.current = true;
    try {
      const win = window as unknown as { adsbygoogle?: unknown[] };
      win.adsbygoogle = win.adsbygoogle || [];
      win.adsbygoogle.push({});
    } catch {
      // Fallback handled via useAdBlockDetector
    }
  }, [isEnabled, isPro, isAdBlocked, hasConsent, slotId]);

  if (isPro) {
    return null;
  }
  if (isAdBlocked) {
    return isEnabled && isWebAffiliateEnabled() ? (
      <AffiliateFallbackBanner club={club} className={className} />
    ) : null;
  }
  if (!isEnabled || !hasConsent || !slotId) {
    return null;
  }

  const minHeightClass = format === 'rectangle' ? 'min-h-[250px]' : 'min-h-[90px]';

  return (
    <aside
      aria-label="Sponsored advertisement"
      className={`w-full ${minHeightClass} rounded-2xl bg-[#121316] border border-white/5 overflow-hidden flex items-center justify-center ${className}`}
    >
      <ins
        className="adsbygoogle block w-full"
        data-ad-client={clientId}
        data-ad-slot={slotId}
        data-ad-format={format}
        data-full-width-responsive="true"
      />
    </aside>
  );
}
