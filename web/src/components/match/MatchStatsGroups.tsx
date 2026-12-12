'use client';

import React from 'react';
import { XGSummaryDto, ZoneControlDto } from '@/lib/tactics-client';

export interface StatMetricDef {
  key: string;
  label: string;
  isPct?: boolean;
  lowerIsBetter?: boolean;
}

export const STAT_GROUPS: ReadonlyArray<{ title: string; metrics: StatMetricDef[] }> = [
  {
    title: 'Attacking Threat',
    metrics: [
      { key: 'totalShots', label: 'Total Shots' },
      { key: 'shotsOnTarget', label: 'Shots on Target' },
      { key: 'cornerKicks', label: 'Corners' },
      { key: 'offsides', label: 'Offsides', lowerIsBetter: true },
    ],
  },
  {
    title: 'Possession & Distribution',
    metrics: [
      { key: 'passes', label: 'Total Passes' },
      { key: 'passPct', label: 'Pass Accuracy', isPct: true },
      { key: 'accurateCrosses', label: 'Crosses' },
    ],
  },
  {
    title: 'Defense & Discipline',
    metrics: [
      { key: 'tackles', label: 'Tackles' },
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
        <div className="rounded-lg bg-[#121316] border border-white/5 px-2 py-2">
          <span className="text-white/65 block text-xs uppercase">Shots On Target</span>
          <span className="font-mono font-bold">
            <span style={{ color: homeColor }}>{xgSummary.home_on_target ?? '-'}</span>
            <span className="text-white/40 mx-1">:</span>
            <span style={{ color: awayColor }}>{xgSummary.away_on_target ?? '-'}</span>
          </span>
        </div>
        <div className="rounded-lg bg-[#121316] border border-white/5 px-2 py-2">
          <span className="text-white/65 block text-xs uppercase">Big Chances</span>
          <span className="font-mono font-bold">
            <span style={{ color: homeColor }}>{xgSummary.home_big_chances ?? '-'}</span>
            <span className="text-white/40 mx-1">:</span>
            <span style={{ color: awayColor }}>{xgSummary.away_big_chances ?? '-'}</span>
          </span>
        </div>
        <div className="rounded-lg bg-[#121316] border border-white/5 px-2 py-2">
          <span className="text-white/65 block text-xs uppercase">Field Tilt</span>
          <span className="font-mono font-bold">
            {zoneControl?.available ? (
              <>
                <span style={{ color: homeColor }}>{Math.round(zoneControl.field_tilt_home_pct)}%</span>
                <span className="text-white/40 mx-1">/</span>
                <span style={{ color: awayColor }}>{Math.round(100 - zoneControl.field_tilt_home_pct)}%</span>
              </>
            ) : (
              <span className="text-white/60">N/A</span>
            )}
          </span>
        </div>
      </div>
    </div>
  );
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
  return (
    <div className="space-y-4">
      {STAT_GROUPS.map((group) => {
        const rows = group.metrics.filter((m) => homeStats[m.key] !== undefined || awayStats[m.key] !== undefined);
        if (rows.length === 0) return null;
        return (
          <div key={group.title} className="rounded-xl bg-[#0A0A0C] border border-white/10 p-3.5 space-y-3">
            <h4 className="text-xs font-tech font-extrabold uppercase tracking-wider text-white/75 border-b border-white/5 pb-1.5">
              {group.title}
            </h4>
            {rows.map(({ key, label, isPct, lowerIsBetter }) => {
              const rawH = homeStats[key] || '0';
              const rawA = awayStats[key] || '0';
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
                      className={`font-mono font-black px-2 py-0.5 rounded-md ${homeLeads ? 'text-[#0A0A0C]' : 'text-white/80'}`}
                      style={{ backgroundColor: homeLeads ? homeColor : 'transparent' }}
                    >
                      {formatStatDisplay(rawH, isPct, key)}
                    </span>
                    <span className="text-xs font-semibold text-white/75">{label}</span>
                    <span
                      className={`font-mono font-black px-2 py-0.5 rounded-md ${awayLeads ? 'text-[#0A0A0C]' : 'text-white/80'}`}
                      style={{ backgroundColor: awayLeads ? awayColor : 'transparent' }}
                    >
                      {formatStatDisplay(rawA, isPct, key)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#16181D] rounded-full overflow-hidden flex gap-0.5">
                    <div className="h-full rounded-l-full transition-all duration-500" style={{ width: `${hPct}%`, backgroundColor: homeColor }} />
                    <div className="h-full rounded-r-full transition-all duration-500" style={{ width: `${100 - hPct}%`, backgroundColor: awayColor }} />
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
