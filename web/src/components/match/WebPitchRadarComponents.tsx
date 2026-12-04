'use client';

import React from 'react';
import { Crosshair, Maximize2, Minimize2, X } from 'lucide-react';

export function WebPitchRadarHeader({
  homeTeam,
  awayTeam,
  viewMode,
  isHalfPitch,
  onToggleHalfPitch,
  tierLabel,
}: {
  homeTeam: string;
  awayTeam: string;
  viewMode: string;
  isHalfPitch: boolean;
  onToggleHalfPitch: () => void;
  tierLabel: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/50 font-tech">
      <div className="flex items-center gap-2">
        <Crosshair className="w-4 h-4 text-[#DFFF00]" />
        <span className="font-extrabold text-white tracking-wide uppercase">Tactical Match Centre</span>
        <span className="hidden sm:inline text-xs text-white/40">({homeTeam} vs {awayTeam})</span>
      </div>
      <div className="flex items-center gap-2">
        {viewMode === 'SHOTS' && (
          <button
            type="button"
            onClick={onToggleHalfPitch}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/80 hover:text-white border border-white/10 text-xs font-bold font-mono transition cursor-pointer"
          >
            {isHalfPitch ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{isHalfPitch ? 'Full Pitch' : 'Attacking Half'}</span>
          </button>
        )}
        <span className="px-2.5 py-1 rounded-lg bg-[#DFFF00]/10 border border-[#DFFF00]/30 text-[11px] font-mono text-[#DFFF00] font-black uppercase tracking-wider">
          {tierLabel}
        </span>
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
    <div className="rounded-xl bg-[#0A0A0C] border border-white/10 p-4 text-xs text-white/70 space-y-1.5">
      <p className="font-bold text-white">Boxscore Tactical Mode</p>
      <p className="text-white/55">
        ESPN does not publish spatial pitch coordinates or starting lineups for this match. Live Attack Momentum, Match Stats, and Boxscore xG Efficiency remain active below.
      </p>
    </div>
  );
}

export function ZeroMinuteShotsNotice({ onJumpFullTime }: { onJumpFullTime: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0A0A0C] border border-[#DFFF00]/25 px-3.5 py-2.5 text-xs font-tech">
      <span className="text-white/75">
        0&apos; Kickoff — Press <strong className="text-white">Play</strong> or drag the timeline to replay shots by minute.
      </span>
      <button
        type="button"
        onClick={onJumpFullTime}
        className="px-2.5 py-1 rounded-lg bg-[#DFFF00] text-[#0A0A0C] font-mono font-black uppercase text-[11px] cursor-pointer"
      >
        Show All (FT)
      </button>
    </div>
  );
}
