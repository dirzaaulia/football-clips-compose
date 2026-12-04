'use client';

import React from 'react';
import { Compass, Crosshair } from 'lucide-react';
import type { ClubSpatialAggregate } from '@/lib/tools-tactics-aggregator';

export type CorridorType = 'zone14' | 'leftHalf' | 'rightHalf' | 'leftWing' | 'rightWing' | 'box';

export interface DynamicClubTactics {
  id: string;
  name: string;
  shortName: string;
  league: string;
  played: number;
  goalsForPerMatch: number;
  goalsAgainstPerMatch: number;
  ppg: number;
  goalDiff: number;
}

function getCorridorStyle(activeCorridor: CorridorType): string {
  switch (activeCorridor) {
    case 'zone14':
      return 'right-16 top-1/2 -translate-y-1/2 w-16 h-20 bg-[#DFFF00]/15 border-dashed border-[#DFFF00]/70';
    case 'leftHalf':
      return 'right-16 top-2 h-14 w-24 bg-sky-400/15 border-dashed border-sky-400/60';
    case 'rightHalf':
      return 'right-16 bottom-2 h-14 w-24 bg-emerald-500/15 border-dashed border-emerald-500/60';
    case 'leftWing':
      return 'right-4 top-1 h-10 w-36 bg-amber-500/15 border-amber-500/50';
    case 'rightWing':
      return 'right-4 bottom-1 h-10 w-36 bg-amber-500/15 border-amber-500/50';
    default:
      return 'right-2 top-1/2 -translate-y-1/2 w-20 h-28 bg-rose-500/15 border-rose-500/70';
  }
}

function getCorridorLabel(activeCorridor: CorridorType): string {
  switch (activeCorridor) {
    case 'zone14':
      return 'ZONE 14 CENTRAL';
    case 'leftHalf':
      return 'LEFT HALF-SPACE';
    case 'rightHalf':
      return 'RIGHT HALF-SPACE';
    case 'leftWing':
      return 'LEFT WING';
    case 'rightWing':
      return 'RIGHT WING';
    default:
      return 'PENALTY BOX';
  }
}

function PitchHeaderStrip({
  currentClub,
  spatial,
}: {
  currentClub: DynamicClubTactics;
  spatial: ClubSpatialAggregate | null;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 font-tech text-xs bg-[#121316] px-3 py-2 rounded-xl border border-white/10">
      <div className="flex items-center gap-1.5 text-white/80">
        <Compass className="w-3.5 h-3.5 text-[#DFFF00]" />
        <span className="font-bold text-white">{currentClub.name}</span>
        <span className="text-white/50">
          {spatial?.hasSpatialData ? `(${spatial.matchesAnalyzed} recent matches)` : '(Standings Rate)'}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        {spatial?.avgPossession != null && (
          <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-white">
            {spatial.avgPossession}% Avg Poss
          </span>
        )}
        <span className="px-2 py-0.5 rounded bg-[#DFFF00]/15 border border-[#DFFF00]/30 text-[#DFFF00] font-bold">
          {spatial?.hasSpatialData ? `${spatial.totalXg.toFixed(2)} Real xG` : `${currentClub.goalsForPerMatch.toFixed(2)} GF/90`}
        </span>
      </div>
    </div>
  );
}

function PitchFooterStrip({
  currentClub,
  spatial,
}: {
  currentClub: DynamicClubTactics;
  spatial: ClubSpatialAggregate | null;
}) {
  if (!spatial?.hasSpatialData) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-tech text-white/65 bg-[#121316] px-3 py-2 rounded-xl border border-white/10">
        <span>Attack: <strong className="text-[#DFFF00]">{currentClub.goalsForPerMatch.toFixed(2)} GF/90</strong></span>
        <span>Defense: <strong className="text-sky-400">{currentClub.goalsAgainstPerMatch.toFixed(2)} GA/90</strong></span>
        <span>Pace: <strong className="text-white">{currentClub.ppg.toFixed(2)} PPG</strong></span>
        <span>Goal Diff: <strong className="text-white">{currentClub.goalDiff >= 0 ? `+${currentClub.goalDiff}` : currentClub.goalDiff}</strong></span>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-tech text-white/65 bg-[#121316] px-3 py-2 rounded-xl border border-white/10">
      <div className="flex items-center gap-1.5">
        <Crosshair className="w-3.5 h-3.5 text-[#DFFF00]" />
        <span><strong className="text-white">{spatial.totalShots}</strong> Shots (<strong className="text-[#DFFF00]">{spatial.totalGoals}</strong> Goals)</span>
      </div>
      <div className="flex items-center gap-3">
        <span>Left: <strong className="text-white">{spatial.leftWingPct}%</strong></span>
        <span>Zone 14: <strong className="text-[#DFFF00]">{spatial.zone14Pct}%</strong></span>
        <span>Right: <strong className="text-white">{spatial.rightWingPct}%</strong></span>
      </div>
    </div>
  );
}

export default function Zone14TacticalCanvas({
  currentClub,
  activeCorridor,
  spatial,
}: {
  currentClub: DynamicClubTactics;
  activeCorridor: CorridorType;
  spatial: ClubSpatialAggregate | null;
}) {
  const shots = spatial?.shots || [];
  return (
    <div className="space-y-2.5">
      <PitchHeaderStrip currentClub={currentClub} spatial={spatial} />
      <div className="relative aspect-[16/9] w-full rounded-xl bg-[#0B0C10] border border-white/10 overflow-hidden shadow-2xl">
        <div className="absolute inset-0 opacity-20 pointer-events-none flex">
          {[...Array(6)].map((_, i) => (
            <div key={i} className={`flex-1 h-full ${i % 2 === 0 ? 'bg-white/5' : 'bg-transparent'}`} />
          ))}
        </div>
        <div className="absolute inset-3 border border-white/20 rounded-lg pointer-events-none">
          <div className="absolute left-1/2 top-0 bottom-0 w-px bg-white/20" />
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full border border-white/20" />
          <div className="absolute right-0 top-1/2 -translate-y-1/2 w-16 h-28 border-l border-t border-b border-white/20" />
          <div className="absolute right-0 top-1/2 -translate-y-1/2 w-6 h-14 border-l border-t border-b border-white/20" />
          <div className={`absolute border rounded-lg transition-all duration-300 flex items-center justify-center ${getCorridorStyle(activeCorridor)}`}>
            <span className="text-[9px] font-tech font-extrabold uppercase text-[#DFFF00] tracking-wider px-2 py-0.5 rounded bg-black/80">
              {getCorridorLabel(activeCorridor)}
            </span>
          </div>
          {shots.map((s) => (
            <span
              key={s.id}
              title={`${s.player} (${s.clock}) • ${s.outcome}`}
              style={{ left: `${Math.min(98, Math.max(2, s.x))}%`, top: `${Math.min(95, Math.max(5, s.y))}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-auto ${
                s.is_goal ? 'w-3 h-3 bg-[#DFFF00] ring-2 ring-white' : 'w-2 h-2 bg-sky-400/80 border border-white/60'
              }`}
            />
          ))}
        </div>
      </div>
      <PitchFooterStrip currentClub={currentClub} spatial={spatial} />
    </div>
  );
}
