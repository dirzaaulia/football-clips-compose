import React from 'react';
import Image from 'next/image';
import GooglePlayBadge from '@/components/common/GooglePlayBadge';

export function AnalyticalMissionSection() {
  return (
    <section className="rounded-3xl bg-[#121316] border border-white/10 p-5 sm:p-7 shadow-xl space-y-4">
      <div className="flex items-center gap-2.5">
        <span className="w-1 h-5 rounded-full bg-[#DFFF00] shadow-[0_0_8px_rgba(223,255,0,0.4)]" />
        <h2 className="font-scoreboard text-xl sm:text-2xl text-white tracking-wider uppercase">
          Analytical Mission &amp; Editorial Standards
        </h2>
      </div>
      <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed font-tech">
        Football Highlights &amp; Tactical Analysis delivers rigorous, data-driven football journalism. Every fixture breakdown integrates official match telemetry, Expected Goals (xG), Zone 14 spatial models, and tactical formation tracking. Our editorial team pairs verified club highlights with in-depth tactical deconstructions, providing supporters and analysts with professional analytical depth across Europe&apos;s elite competitions.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
        <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/5 space-y-1">
          <span className="text-[11px] font-bold text-[#DFFF00] font-tech uppercase tracking-wide">
            Official Broadcast Feeds
          </span>
          <p className="text-[11px] text-[#A1A1AA] leading-normal font-tech">
            Direct integration with official club and broadcaster channels with zero pirated feeds.
          </p>
        </div>
        <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/5 space-y-1">
          <span className="text-[11px] font-bold text-[#DFFF00] font-tech uppercase tracking-wide">
            Algorithmic Debriefs
          </span>
          <p className="text-[11px] text-[#A1A1AA] leading-normal font-tech">
            Multi-vector match recaps detailing tactical formations, xG variance, and decisive substitutions.
          </p>
        </div>
        <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/5 space-y-1">
          <span className="text-[11px] font-bold text-[#DFFF00] font-tech uppercase tracking-wide">
            Independent Research
          </span>
          <p className="text-[11px] text-[#A1A1AA] leading-normal font-tech">
            Original long-form tactical dossiers covering spatial geometry, rest-defense, and European strategy.
          </p>
        </div>
      </div>
    </section>
  );
}

export function OfficialAppPromoSection() {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#121316] via-[#1A1C22] to-[#121316] border border-white/10 p-5 sm:p-6 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-5">
      <div className="absolute -top-12 -left-12 w-48 h-48 bg-[#DFFF00]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="flex items-center gap-4 relative z-10">
        <div className="relative w-14 h-14 rounded-2xl overflow-hidden border border-[#DFFF00]/40 bg-[#0A0A0C] shadow-lg shadow-[#DFFF00]/10 shrink-0">
          <Image
            src="/app_icon.png"
            alt="Football Highlights &amp; Clips"
            width={56}
            height={56}
            className="object-cover"
          />
        </div>
        <div>
          <span className="text-[10px] font-tech font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#DFFF00]/15 text-[#DFFF00] border border-[#DFFF00]/30">
            Official Android App
          </span>
          <h3 className="font-scoreboard text-xl sm:text-2xl text-white tracking-wider uppercase mt-1">
            Stream Match Highlights Anywhere on Mobile
          </h3>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            Live score alerts, zero-buffering player, and spoiler-free mode on your Android
            device.
          </p>
        </div>
      </div>
      <div className="flex items-center gap-3 relative z-10 shrink-0">
        <GooglePlayBadge height={42} />
      </div>
    </section>
  );
}
