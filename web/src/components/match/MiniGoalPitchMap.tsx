'use client';

import React from 'react';
import type { MatchEvent } from '@/lib/database';
import { GoalBallIcon, extractScorerDisplayName } from './matchScrubberHelpers';

interface MiniGoalPitchMapProps {
  goalEvents: MatchEvent[];
  homeName: string;
  awayName: string;
  homeColor: string;
  awayColor: string;
  onOpenRadar?: () => void;
}

export function MiniGoalPitchMap({
  goalEvents,
  homeName,
  awayName,
  homeColor,
  awayColor,
  onOpenRadar,
}: MiniGoalPitchMapProps) {
  return (
    <div className="md:col-span-5 flex flex-col gap-2.5">
      <div className="flex items-center justify-between text-xs sm:text-sm font-tech">
        <span className="uppercase tracking-wider text-white/80 font-bold">Goal &amp; Shot Locations</span>
        <span className="text-xs text-[#DFFF00] font-black font-mono">PITCH OVERVIEW</span>
      </div>

      <div className="relative w-full aspect-[4/3] rounded-xl bg-[#0A0A0C] border border-white/10 p-3 overflow-hidden shadow-inner flex flex-col justify-between">
        <div className="absolute inset-2 rounded pointer-events-none opacity-20 border border-white">
          <div className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-white -translate-x-1/2" />
          <div className="absolute top-1/2 left-1/2 w-12 h-12 rounded-full border border-white -translate-x-1/2 -translate-y-1/2" />
          <div className="absolute left-0 top-1/4 bottom-1/4 w-7 border-t border-b border-r border-white" />
          <div className="absolute right-0 top-1/4 bottom-1/4 w-7 border-t border-b border-l border-white" />
        </div>

        <div className="relative z-10 w-full h-full">
          {goalEvents.map((g, idx) => {
            const isHome = g.side !== 'away';
            const leftPct = g.x_coord != null ? Math.round(g.x_coord * 100) : isHome ? 84 - ((idx * 6) % 14) : 16 + ((idx * 6) % 14);
            const topPct = g.y_coord != null ? Math.round(g.y_coord * 100) : 32 + ((idx * 17) % 36);
            return (
              <div key={g.id || idx} style={{ top: `${topPct}%`, left: `${leftPct}%` }} className="absolute -translate-x-1/2 -translate-y-1/2 group/marker cursor-pointer">
                <span className="w-6 h-6 rounded-full bg-[#1A1C22] border border-[#DFFF00] flex items-center justify-center shadow-lg">
                  <GoalBallIcon className="w-3.5 h-3.5 text-[#DFFF00]" />
                </span>
                <div className="absolute right-7 top-0 hidden group-hover/marker:flex flex-col bg-[#1A1C22] border border-white/10 px-2.5 py-1.5 rounded-lg shadow-xl whitespace-nowrap z-30">
                  <span className="font-tech text-xs sm:text-sm text-[#DFFF00] font-black">
                    {g.clock} • {extractScorerDisplayName(g)}
                  </span>
                  <span className="text-xs text-white/80 font-bold">{isHome ? homeName : awayName}</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs font-tech text-white/85 bg-[#121316]/95 px-3 py-1.5 rounded-lg border border-white/10">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: homeColor }} />
            <span className="font-bold">{homeName}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: awayColor }} />
            <span className="font-bold">{awayName}</span>
          </div>
        </div>
      </div>

      {onOpenRadar && (
        <button
          type="button"
          onClick={onOpenRadar}
          className="w-full py-2.5 rounded-xl bg-[#1A1C22] hover:bg-[#252830] text-[#DFFF00] font-tech font-black transition-colors cursor-pointer border border-white/10 text-xs sm:text-sm"
        >
          OPEN FULL 2D PITCH VIEW &rarr;
        </button>
      )}
    </div>
  );
}
