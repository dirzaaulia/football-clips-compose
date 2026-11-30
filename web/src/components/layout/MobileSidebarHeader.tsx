'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Menu, Gem, CheckCircle2 } from 'lucide-react';
import SeasonSelector from '../filter/SeasonSelector';

export function MobileSidebarHeader({
  hasPro,
  onOpenPaywall,
  onOpenMenu,
}: {
  hasPro: boolean;
  onOpenPaywall: () => void;
  onOpenMenu: () => void;
}) {
  return (
    <header className="md:hidden sticky top-0 z-50 bg-[#101418]/90 backdrop-blur-xl border-b border-[#334155]/60 px-3 sm:px-4 h-14 flex items-center justify-between">
      <Link href="/" className="flex items-center gap-2 min-w-0">
        <div className="relative w-8 h-8 rounded-xl overflow-hidden border border-[#7098F8]/40 shadow-sm bg-[#181C20] shrink-0">
          <Image src="/app_icon.png" alt="Football Highlights & Clips" width={32} height={32} className="object-cover" priority />
        </div>
        <div className="flex items-center gap-1 font-extrabold text-sm truncate">
          <span className="text-white">Football</span>
          <span className="text-[#7098F8] hidden xs:inline sm:inline">Highlights &amp;</span>
          <span className="text-[#7098F8]">Clips</span>
        </div>
      </Link>

      <div className="flex items-center gap-1.5 shrink-0">
        <SeasonSelector variant="compact" />
        <button
          onClick={onOpenPaywall}
          className={`p-1.5 rounded-xl transition-all cursor-pointer ${
            hasPro
              ? 'bg-[#4CAF50] text-white shadow-[0_0_10px_rgba(76,175,80,0.4)]'
              : 'bg-[#D4AF37] text-black shadow-[0_0_10px_rgba(212,175,55,0.4)]'
          }`}
          title={hasPro ? 'PREMIUM Active' : 'GO PREMIUM'}
          aria-label={hasPro ? 'PREMIUM Active' : 'GO PREMIUM'}
        >
          {hasPro ? <CheckCircle2 className="w-4 h-4 text-white" /> : <Gem className="w-4 h-4 fill-current text-black" />}
        </button>
        <button
          onClick={onOpenMenu}
          className="p-1.5 rounded-xl bg-[#181C20] text-[#94A3B8] hover:text-white border border-[#334155] cursor-pointer"
          aria-label="Open Navigation Menu"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>
    </header>
  );
}
