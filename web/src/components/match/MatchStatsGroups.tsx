'use client';

import React from 'react';
import { getContrastTextColor } from '@/lib/colors';
import { XGSummaryDto, ZoneControlDto } from '@/lib/tactics-client';

export interface StatMetricDef {
  key: string;
  label: string;
  isPct?: boolean;
  lowerIsBetter?: boolean;
  fallbackKeys?: string[];
}

export const STAT_GROUPS: ReadonlyArray<{ title: string; metrics: StatMetricDef[] }> = [
  {
    title: 'Attacking Threat',
    metrics: [
      { key: 'totalShots', label: 'Total Shots' },
      { key: 'shotsOnTarget', label: 'Shots on Target' },
      { key: 'blockedShots', label: 'Blocked Shots' },
      { key: 'cornerKicks', label: 'Corners', fallbackKeys: ['wonCorners'] },
      { key: 'offsides', label: 'Offsides', lowerIsBetter: true },
    ],
  },
  {
    title: 'Possession & Distribution',
    metrics: [
      { key: 'totalPasses', label: 'Total Passes', fallbackKeys: ['passes'] },
      { key: 'passPct', label: 'Pass Accuracy', isPct: true },
      { key: 'accurateCrosses', label: 'Accurate Crosses' },
      { key: 'totalLongBalls', label: 'Long Balls' },
    ],
  },
  {
    title: 'Defense & Discipline',
    metrics: [
      { key: 'effectiveTackles', label: 'Tackles Won', fallbackKeys: ['tackles'] },
      { key: 'tacklePct', label: 'Tackle Success', isPct: true },
      { key: 'interceptions', label: 'Interceptions' },
      { key: 'effectiveClearance', label: 'Clearances' },
      { key: 'saves', label: 'Goalkeeper Saves' },
      { key: 'foulsCommitted', label: 'Fouls Committed', lowerIsBetter: true },
      { key: 'yellowCards', label: 'Yellow Cards', lowerIsBetter: true },
      { key: 'redCards', label: 'Red Cards', lowerIsBetter: true },
    ],
  },
];

function formatStatDisplay(val: string, isPct?: boolean, key?: string): string {
  const num = parseFloat(val);
  if (Number.isNaN(num) || !isPct) return val;
  if (key === 'possessionPct') return `${num.toFixed(1)}%`;
  return `${Math.round(num <= 1.0 && num > 0 ? num * 100 : num)}%`;
}

interface XgSplitTileProps {
  label: string;
  home: number | string | null | undefined;
  away: number | string | null | undefined;
  separator?: string;
  colors: { home: string; away: string };
}

/** One home-vs-away split tile; shows N/A when the upstream feed omits the metric for both sides. */
function XgSplitTile({ label, home, away, separator = ':', colors }: XgSplitTileProps) {
  const missing = home == null && away == null;
  return (
    <div className="rounded-lg bg-[#121316] border border-white/5 px-2 py-2">
      <span className="text-white/65 block text-xs uppercase">{label}</span>
      <span className="font-mono font-bold">
        {missing ? (
          <span className="text-white/60">N/A</span>
        ) : (
          <>
            <span style={{ color: colors.home }}>{home ?? '-'}</span>
            <span className="text-white/40 mx-1">{separator}</span>
            <span style={{ color: colors.away }}>{away ?? '-'}</span>
          </>
        )}
      </span>
    </div>
  );
}

export function HeroXgBanner({
  homeName,
  awayName,
  homeColor,
  awayColor,
  xgSummary,
  zoneControl,
}: {
  homeName: string;
  awayName: string;
  homeColor: string;
  awayColor: string;
  xgSummary: XGSummaryDto;
  zoneControl?: ZoneControlDto | null;
}) {
  const sum = xgSummary.home + xgSummary.away;
  const hPct = sum > 0 ? (xgSummary.home / sum) * 100 : 50;
  const colors = { home: homeColor, away: awayColor };
  return (
    <div className="rounded-xl bg-[#0A0A0C] border border-white/10 p-4 space-y-3 font-tech">
      <div className="flex items-center justify-between text-xs uppercase tracking-wider text-white/75 font-bold">
        <span style={{ color: homeColor }}>{homeName}</span>
        <span className="text-[#DFFF00]">{xgSummary.is_estimated ? 'Est. Expected Goals (xG)' : 'Expected Goals (xG)'}</span>
        <span style={{ color: awayColor }}>{awayName}</span>
      </div>
      <div className="flex items-baseline justify-between font-scoreboard text-3xl sm:text-4xl">
        <span style={{ color: homeColor }}>{xgSummary.home.toFixed(2)}</span>
        <span className="text-xs font-tech uppercase tracking-widest text-white/65">xG Comparison</span>
        <span style={{ color: awayColor }}>{xgSummary.away.toFixed(2)}</span>
      </div>
      <div className="h-2.5 w-full rounded-full bg-[#1A1C22] overflow-hidden flex gap-0.5">
        <div className="h-full transition-all duration-500" style={{ width: `${hPct}%`, backgroundColor: homeColor }} />
        <div className="h-full transition-all duration-500" style={{ width: `${100 - hPct}%`, backgroundColor: awayColor }} />
      </div>
      <div className="grid grid-cols-3 gap-2 pt-1 text-center text-xs">
        <XgSplitTile label="Shots On Target" home={xgSummary.home_on_target} away={xgSummary.away_on_target} colors={colors} />
        <XgSplitTile label="Big Chances" home={xgSummary.home_big_chances} away={xgSummary.away_big_chances} colors={colors} />
        <XgSplitTile
          label="Field Tilt"
          home={zoneControl?.available ? `${Math.round(zoneControl.field_tilt_home_pct)}%` : null}
          away={zoneControl?.available ? `${Math.round(100 - zoneControl.field_tilt_home_pct)}%` : null}
          separator="/"
          colors={colors}
        />
      </div>
    </div>
  );
}

function resolveStatValue(stats: Record<string, string>, def: StatMetricDef): string | undefined {
  if (stats[def.key] !== undefined) return stats[def.key];
  for (const fb of def.fallbackKeys || []) {
    if (stats[fb] !== undefined) return stats[fb];
  }
  return undefined;
}

export function GroupedStatCards({
  homeStats,
  awayStats,
  homeColor,
  awayColor,
}: {
  homeStats: Record<string, string>;
  awayStats: Record<string, string>;
  homeColor: string;
  awayColor: string;
}) {
  const homeFg = getContrastTextColor(homeColor);
  const awayFg = getContrastTextColor(awayColor);
  return (
    <div className="space-y-4">
      {STAT_GROUPS.map((group) => {
        const rows = group.metrics.filter(
          (m) => resolveStatValue(homeStats, m) !== undefined || resolveStatValue(awayStats, m) !== undefined,
        );
        if (rows.length === 0) return null;
        return (
          <div key={group.title} className="rounded-xl bg-[#0A0A0C] border border-white/10 p-3.5 space-y-3">
            <h4 className="text-xs font-tech font-extrabold uppercase tracking-wider text-white/75 border-b border-white/5 pb-1.5">
              {group.title}
            </h4>
            {rows.map((def) => {
              const { key, label, isPct, lowerIsBetter } = def;
              const rawH = resolveStatValue(homeStats, def) ?? '0';
              const rawA = resolveStatValue(awayStats, def) ?? '0';
              const numH = parseFloat(rawH) || 0;
              const numA = parseFloat(rawA) || 0;
              const sum = numH + numA;
              const hPct = sum > 0 ? (numH / sum) * 100 : 50;
              const homeLeads = lowerIsBetter ? numH < numA : numH > numA;
              const awayLeads = lowerIsBetter ? numA < numH : numA > numH;
              return (
                <div key={key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-tech">
                    <span
                      className="font-mono font-black px-2 py-0.5 rounded-md"
                      style={{
                        backgroundColor: homeLeads ? homeColor : 'transparent',
                        color: homeLeads ? homeFg : 'rgba(255,255,255,0.85)',
                      }}
                    >
                      {formatStatDisplay(rawH, isPct, key)}
                    </span>
                    <span className="text-xs font-semibold text-white/75">{label}</span>
                    <span
                      className="font-mono font-black px-2 py-0.5 rounded-md"
                      style={{
                        backgroundColor: awayLeads ? awayColor : 'transparent',
                        color: awayLeads ? awayFg : 'rgba(255,255,255,0.85)',
                      }}
                    >
                      {formatStatDisplay(rawA, isPct, key)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#16181D] rounded-full overflow-hidden flex gap-0.5">
                    <div className="h-full rounded-l-full transition-all duration-500" style={{ width: `${hPct}%`, backgroundColor: sum > 0 ? homeColor : '#334155' }} />
                    <div className="h-full rounded-r-full transition-all duration-500" style={{ width: `${100 - hPct}%`, backgroundColor: sum > 0 ? awayColor : '#334155' }} />
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
