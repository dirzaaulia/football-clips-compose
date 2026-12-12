'use client';

import React from 'react';
import { Sparkles, ArrowRight, ShieldCheck } from 'lucide-react';
import { useProStatus } from '@/hooks/useProStatus';
import { trackPaywallView } from '@/lib/analytics';
import { SITE_PRO_NAME } from '@/lib/site-config';

interface FixturesPartnerBannerProps {
  onExplore?: () => void;
}

export default function FixturesPartnerBanner({ onExplore }: FixturesPartnerBannerProps) {
  const hasPro = useProStatus();

  if (hasPro) return null;

  const handleOpen = () => {
    if (onExplore) {
      onExplore();
      return;
    }
    trackPaywallView('Fixtures Banner');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('fc-open-paywall'));
    }
  };

  return (
    <div className="relative w-full rounded-2xl overflow-hidden bg-gradient-to-r from-[#121316] via-[#1A1C22] to-[#121316] border border-white/10 p-4 sm:p-6 shadow-xl">
      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-[10px] font-tech uppercase tracking-wider text-white/50">
            <ShieldCheck className="w-3.5 h-3.5 text-[#DFFF00]" />
            <span>{SITE_PRO_NAME} • Cross-Platform Ad-Free Membership</span>
          </div>

          <h3 className="font-scoreboard text-2xl sm:text-3xl text-white tracking-wide uppercase leading-none">
            Enjoy Every Matchday 100% Ad-Free
          </h3>

          <p className="text-xs sm:text-sm text-white/70 line-clamp-2">
            Remove all banner and feed advertisements, customize merchandise shelves, and sync your Pro membership across Web and Android.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleOpen}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#DFFF00] hover:bg-[#c8e600] text-[#0A0A0C] font-tech text-xs font-bold uppercase tracking-wider transition-all shadow-[0_0_16px_rgba(223,255,0,0.25)] cursor-pointer"
          >
            <Sparkles className="w-4 h-4 fill-[#0A0A0C]" />
            <span>Upgrade to Pro</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
