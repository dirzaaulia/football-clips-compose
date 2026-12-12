'use client';

import React from 'react';
import { Crosshair, X } from 'lucide-react';

export function WebPitchRadarHeader({
  homeTeam,
  awayTeam,
}: {
  homeTeam: string;
  awayTeam: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/70 font-tech">
      <div className="flex items-center gap-2">
        <Crosshair className="w-4 h-4 text-[#DFFF00]" />
        <span className="font-extrabold text-white tracking-wide uppercase">Match Pitch View</span>
        <span className="hidden sm:inline text-xs text-white/60">({homeTeam} vs {awayTeam})</span>
      </div>
    </div>
  );
}

export function ActivePassNodeStrip({
  activePassNode,
  onClear,
}: {
  activePassNode: {
    node: { jersey?: string | number; name: string; touches: number; avg_xg_chain: number };
    rating?: number;
  };
  onClear: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0A0A0C] border border-[#DFFF00]/30 px-3.5 py-2 text-xs font-tech">
      <div className="flex items-center gap-2">
        <span className="px-2 py-0.5 rounded bg-[#DFFF00] text-[#0A0A0C] font-mono font-black">
          #{activePassNode.node.jersey || '-'}
        </span>
        <span className="font-bold text-white">{activePassNode.node.name}</span>
      </div>
      <div className="flex items-center gap-3 font-mono text-[11px] text-white/80">
        <span>{activePassNode.node.touches} touches</span>
        <span>xG Chain {activePassNode.node.avg_xg_chain.toFixed(2)}</span>
        {activePassNode.rating != null && (
          <span className="px-2 py-0.5 rounded bg-[#38BDF8] text-[#0A0A0C] font-black">
            {activePassNode.rating.toFixed(1)}
          </span>
        )}
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear player"
          className="text-white/50 hover:text-white cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export function BoxscoreTacticalNotice() {
  return (
    <div className="rounded-xl bg-[#0A0A0C] border border-white/10 p-4 text-xs text-white/75 space-y-1.5">
      <p className="font-bold text-white">Match Overview</p>
      <p className="text-white/65">
        Detailed pitch coordinates and starting lineups are not available for this match. Live Attack Momentum, Match Stats, and xG Summary remain active below.
      </p>
    </div>
  );
}

export function ZeroMinuteShotsNotice({ onJumpFullTime }: { onJumpFullTime: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0A0A0C] border border-[#DFFF00]/25 px-3.5 py-2.5 text-xs font-tech">
      <span className="text-white/80">
        0&apos; Kickoff — Press <strong className="text-white">Play</strong> or drag the timeline to replay shots by minute.
      </span>
      <button
        type="button"
        onClick={onJumpFullTime}
        className="px-3 py-1.5 rounded-lg bg-[#DFFF00] text-[#0A0A0C] font-mono font-black uppercase text-xs cursor-pointer"
      >
        Show All (FT)
      </button>
    </div>
  );
}
