'use client';

import React, { useEffect, useRef } from 'react';
import { useProStatus } from '@/hooks/useProStatus';
import { useAdBlockDetector } from '@/hooks/useAdBlockDetector';
import { hasAnalyticsConsent } from '@/lib/analytics';
import AffiliateFallbackBanner from './AffiliateFallbackBanner';

interface TopAdSenseLeaderboardProps {
  slotId?: string;
  className?: string;
}

export default function TopAdSenseLeaderboard({
  slotId = '5616816386',
  className = '',
}: TopAdSenseLeaderboardProps) {
  const hasPro = useProStatus();
  const isAdBlocked = useAdBlockDetector();
  const clientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID || 'ca-pub-6717632447198427';
  const insRef = useRef<HTMLModElement>(null);
  const isPushed = useRef(false);

  useEffect(() => {
    if (hasPro || isAdBlocked || !hasAnalyticsConsent() || typeof window === 'undefined' || isPushed.current) return;
    if (process.env.NEXT_PUBLIC_ADSENSE_ENABLED !== 'true') return;

    const isDev =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (isDev) return;

    try {
      const ins = insRef.current;
      if (ins && !ins.getAttribute('data-adsbygoogle-status')) {
        ((window as unknown as { adsbygoogle?: unknown[] }).adsbygoogle =
          (window as unknown as { adsbygoogle?: unknown[] }).adsbygoogle || []).push({});
        isPushed.current = true;
      }
    } catch {
      // Ignored
    }
  }, [hasPro]);

  if (hasPro) return null;
  if (isAdBlocked) {
    return <AffiliateFallbackBanner compact className={className} />;
  }

  // Temporarily suppressed during AdSense site review to prevent "Valuable inventory: No content" rejection
  // Auto Ads via head script handles evaluation; manual slots re-enable post-approval.
  return null;

  return (
    <div
      className={`w-full bg-[#121316]/70 backdrop-blur-md border border-white/5 rounded-2xl p-3 sm:p-4 transition-all shadow-lg ${className}`}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="text-[9px] font-tech uppercase tracking-widest text-white/40 border border-white/10 px-2 py-0.5 rounded">
            Advertisement
          </span>
          <span className="text-[10px] text-white/30 hidden sm:inline">
            Official AdSense Display Slot
          </span>
        </div>
        <span className="text-[9px] font-mono text-white/20">
          ca-pub-6717632447198427
        </span>
      </div>

      <div className="w-full flex items-center justify-center min-h-[60px] sm:min-h-[90px] overflow-hidden rounded-xl bg-black/20 border border-white/5">
        <ins
          ref={insRef}
          className="adsbygoogle"
          style={{ display: 'block', width: '100%', minHeight: '90px' }}
          data-ad-client={clientId}
          data-ad-slot={slotId}
          data-ad-format="horizontal"
          data-full-width-responsive="true"
        />
      </div>
    </div>
  );
}
