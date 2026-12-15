'use client';

import React from 'react';
import { useProStatus } from '@/hooks/useProStatus';
import { ADSENSE_CLIENT_ID, ADSENSE_DEFAULT_SLOT, MANUAL_AD_SLOTS_ENABLED, useManualAdSlot } from '@/lib/adsense';

interface TopAdSenseLeaderboardProps {
  slotId?: string;
  club?: string;
  className?: string;
}

export default function TopAdSenseLeaderboard({
  slotId = ADSENSE_DEFAULT_SLOT,
  className = '',
}: TopAdSenseLeaderboardProps) {
  const hasPro = useProStatus();
  const insRef = useManualAdSlot(hasPro, slotId);
  if (hasPro || !MANUAL_AD_SLOTS_ENABLED) return null;

  return (
    <div
      className={`w-full bg-[#121316]/70 backdrop-blur-md border border-white/5 rounded-2xl p-3 sm:p-4 transition-all shadow-lg ${className}`}
    >
      <div className="flex items-center mb-2">
        <span className="text-xs font-tech uppercase tracking-widest text-white/55 border border-white/10 px-2 py-0.5 rounded">
          Advertisement
        </span>
      </div>
      <div className="w-full flex items-center justify-center min-h-[60px] sm:min-h-[90px] overflow-hidden rounded-xl bg-black/20 border border-white/5">
        <ins
          ref={insRef}
          className="adsbygoogle"
          style={{ display: 'block', width: '100%', minHeight: '90px' }}
          data-ad-client={ADSENSE_CLIENT_ID}
          data-ad-slot={slotId}
          data-ad-format="horizontal"
          data-full-width-responsive="true"
        />
      </div>
    </div>
  );
}
