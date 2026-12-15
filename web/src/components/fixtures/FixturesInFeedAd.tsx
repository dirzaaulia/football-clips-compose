'use client';

import React from 'react';
import { useProStatus } from '@/hooks/useProStatus';
import { ADSENSE_CLIENT_ID, ADSENSE_DEFAULT_SLOT, MANUAL_AD_SLOTS_ENABLED, useManualAdSlot } from '@/lib/adsense';

export default function FixturesInFeedAd() {
  const hasPro = useProStatus();
  const insRef = useManualAdSlot(hasPro, ADSENSE_DEFAULT_SLOT);
  if (hasPro || !MANUAL_AD_SLOTS_ENABLED) return null;

  return (
    <div className="w-full rounded-2xl bg-[#121316]/70 border border-white/5 p-4 flex flex-col justify-between shadow-lg my-3">
      <div className="flex items-center pb-2 mb-2 border-b border-white/5">
        <span className="text-xs font-tech uppercase tracking-widest text-white/55 border border-white/10 px-2 py-0.5 rounded">
          Advertisement
        </span>
      </div>
      <div className="min-h-[90px] flex items-center justify-center overflow-hidden rounded-xl bg-black/20">
        <ins
          ref={insRef}
          className="adsbygoogle"
          style={{ display: 'block', width: '100%', minHeight: '90px' }}
          data-ad-client={ADSENSE_CLIENT_ID}
          data-ad-slot={ADSENSE_DEFAULT_SLOT}
          data-ad-format="horizontal"
          data-full-width-responsive="true"
        />
      </div>
    </div>
  );
}
