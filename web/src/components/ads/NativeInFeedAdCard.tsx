'use client';

import React from 'react';
import { useProStatus } from '@/hooks/useProStatus';
import { ADSENSE_CLIENT_ID, ADSENSE_DEFAULT_SLOT, MANUAL_AD_SLOTS_ENABLED, useManualAdSlot } from '@/lib/adsense';

interface NativeInFeedAdCardProps {
  slotId?: string;
  variant?: 'feed' | 'carousel';
  club?: string;
  className?: string;
}

export default function NativeInFeedAdCard({
  slotId = ADSENSE_DEFAULT_SLOT,
  variant = 'feed',
  className = '',
}: NativeInFeedAdCardProps) {
  const hasPro = useProStatus();
  const insRef = useManualAdSlot(hasPro, slotId);
  if (hasPro || !MANUAL_AD_SLOTS_ENABLED) return null;

  const isCarousel = variant === 'carousel';
  const defaultSize = isCarousel ? 'w-[310px] sm:w-[360px] h-[310px] sm:h-[330px] shrink-0' : 'min-h-[310px] w-full';
  const sizeClass = className ? className : defaultSize;

  return (
    <div
      className={`relative bg-[#1E2227] border border-[#334155] rounded-3xl overflow-hidden p-4 flex flex-col justify-between transition-all duration-300 select-none ${sizeClass}`}
    >
      <div className="flex items-center justify-between pb-2 border-b border-[#334155]/60 mb-2">
        <span className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">Advertisement</span>
      </div>
      <div className="flex-1 flex flex-col items-center justify-center my-1 overflow-hidden">
        <ins
          ref={insRef}
          className="adsbygoogle"
          style={{ display: 'block', width: '100%', height: '100%', minHeight: isCarousel ? '170px' : '180px', maxHeight: isCarousel ? '190px' : undefined }}
          data-ad-client={ADSENSE_CLIENT_ID}
          data-ad-slot={slotId}
          data-ad-format="rectangle"
          data-full-width-responsive="true"
        />
      </div>
    </div>
  );
}
