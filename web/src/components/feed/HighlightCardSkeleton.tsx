'use client';

import React from 'react';

export default function HighlightCardSkeleton({ className = '' }: { className?: string }) {
  return (
    <div
      className={`group relative rounded-2xl bg-[#121316] border border-white/10 flex flex-col overflow-hidden select-none animate-pulse ${className}`}
    >
      {/* 16:9 Cinema Thumbnail Container (1:1 Twin of HighlightGridCard) */}
      <div className="relative w-full pt-[56.25%] bg-[#0A0A0C] overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-white/5 via-white/10 to-white/5 animate-pulse" />

        {/* Bottom-Right: Score Pill Placeholder */}
        <div className="absolute bottom-2.5 right-2.5 h-7 w-16 rounded-full bg-black/85 border border-white/15" />
      </div>

      {/* Card Body: Competition Meta Row + 2 Stacked Teams + Footer */}
      <div className="p-4 flex flex-col justify-between flex-1 gap-3">
        <div className="space-y-2.5">
          {/* Competition Emblem + Full Name | Kickoff Date */}
          <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-white/10">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-[#DFFF00]/25 shrink-0" />
              <div className="h-3.5 w-28 rounded bg-[#DFFF00]/20" />
            </div>
            <div className="h-3.5 w-20 rounded bg-white/15 shrink-0" />
          </div>

          {/* Home Team */}
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-full bg-white/15 shrink-0" />
            <div className="h-4 w-36 rounded bg-white/20" />
          </div>

          {/* Away Team */}
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-full bg-white/15 shrink-0" />
            <div className="h-4 w-32 rounded bg-white/20" />
          </div>
        </div>

        {/* Footer: Match Centre & Actions */}
        <div className="flex items-center justify-between pt-2.5 border-t border-white/10">
          <div className="h-3.5 w-24 rounded bg-[#DFFF00]/25" />
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-white/15" />
            <div className="w-4 h-4 rounded bg-white/15" />
          </div>
        </div>
      </div>
    </div>
  );
}
