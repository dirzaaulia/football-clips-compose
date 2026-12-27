'use client';

import React, { useMemo } from 'react';
import type { PitchViewMode, WebPitchPlay } from './WebPitchRadar';
import { calculateShotXg } from './WebPitchXgHelper';
import { calculateShotDistanceMeters } from './WebPitchShotMapOverlay';
import { Activity } from 'lucide-react';

interface WebPitchCanvasHUDProps {
  plays: WebPitchPlay[];
  homeTeam: string;
  awayTeam: string;
  homeColor: string;
  awayColor: string;
  viewMode: PitchViewMode;
}

export default function WebPitchCanvasHUD({
  plays,
  homeTeam,
  awayTeam,
  homeColor,
  awayColor,
  viewMode,
}: WebPitchCanvasHUDProps) {
  const stats = useMemo(() => computeShotHudStats(plays, homeTeam), [plays, homeTeam]);

  if (viewMode !== 'SHOTS') return null;

  return (
    <>
      {/* Top HUD Ribbon */}
      <div className="absolute top-1.5 sm:top-2.5 left-1.5 sm:left-2.5 right-1.5 sm:right-2.5 z-20 flex items-center justify-between px-2.5 sm:px-3.5 py-1 sm:py-2 rounded-xl bg-[#0B0C10]/88 backdrop-blur-md border border-white/10 font-tech text-xs pointer-events-none shadow-lg">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full" style={{ backgroundColor: homeColor }} />
          <span className="font-extrabold text-white uppercase hidden xs:inline">{homeTeam.split(' ')[0]}</span>
          <span className="px-1.5 sm:px-2 py-0.5 rounded bg-white/10 font-black" style={{ color: homeColor }}>
            {stats.hXg} Est. xG
          </span>
          <span className="text-white/80 hidden md:inline font-medium">
            ({stats.hShots} shots | avg {stats.hAvgDist})
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-1.5 text-white/70 uppercase font-black tracking-widest text-xs">
          <Activity className="w-3.5 h-3.5 text-[#DFFF00]" />
          <span>Shot Map</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="text-white/80 hidden md:inline font-medium">
            (avg {stats.aAvgDist} | {stats.aShots} shots)
          </span>
          <span className="px-1.5 sm:px-2 py-0.5 rounded bg-white/10 font-black" style={{ color: awayColor }}>
            {stats.aXg} Est. xG
          </span>
          <span className="font-extrabold text-white uppercase hidden xs:inline">{awayTeam.split(' ')[0]}</span>
          <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full" style={{ backgroundColor: awayColor }} />
        </div>
      </div>

      <ShotOutcomeLegend />
    </>
  );
}

function resolveIsHomeShot(p: WebPitchPlay, homeTeam: string): boolean {
  if (p.side === 'home') return true;
  if (p.side === 'away') return false;
  return Boolean(p.team_name?.toLowerCase().includes(homeTeam.toLowerCase()));
}

function isShotPlay(p: WebPitchPlay): boolean {
  const t = (p.type_text || p.type || '').toLowerCase();
  if (t.includes('goal kick') || t.includes('goalkeeper')) return false;
  return t.includes('shot') || t.includes('attempt') || (t.includes('goal') && !t.includes('kick'));
}

function computeShotHudStats(plays: WebPitchPlay[], homeTeam: string) {
  const acc = { home: { xg: 0, shots: 0, dist: 0 }, away: { xg: 0, shots: 0, dist: 0 } };
  for (const p of plays.filter(isShotPlay)) {
    const isHome = resolveIsHomeShot(p, homeTeam);
    const side = isHome ? acc.home : acc.away;
    side.xg += p.xg ?? calculateShotXg(p, isHome);
    side.shots += 1;
    side.dist += calculateShotDistanceMeters(p.x_percent ?? 50, p.y_percent ?? 50, isHome);
  }
  const avgDist = (s: { shots: number; dist: number }) => (s.shots > 0 ? `${(s.dist / s.shots).toFixed(1)}m` : '--');
  return {
    hXg: acc.home.xg.toFixed(2),
    aXg: acc.away.xg.toFixed(2),
    hShots: acc.home.shots,
    aShots: acc.away.shots,
    hAvgDist: avgDist(acc.home),
    aAvgDist: avgDist(acc.away),
  };
}

/** Legend labels and colours mirror resolveShotOutcome so the HUD, markers and inspector agree. */
const SHOT_OUTCOME_LEGEND = [
  { label: 'Goal', color: '#DFFF00' },
  { label: 'Saved', color: '#38BDF8' },
  { label: 'Blocked', color: '#F59E0B' },
  { label: 'Woodwork', color: '#A855F7' },
  { label: 'Off-Target', color: '#FF2E4D' },
];

function ShotOutcomeLegend() {
  return (
    <div className="absolute bottom-2.5 left-2.5 z-20 flex flex-wrap items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#0B0C10]/90 backdrop-blur-md border border-white/10 font-tech text-xs pointer-events-none text-white/85 shadow-lg font-bold">
      {SHOT_OUTCOME_LEGEND.map((item) => (
        <span key={item.label} className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} /> {item.label}
        </span>
      ))}
      <span className="text-white/70 ml-1 hidden sm:inline font-medium">• Size = Chance xG • Vector = Trajectory</span>
    </div>
  );
}
