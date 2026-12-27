'use client';

import React, { useMemo } from 'react';
import type { ShotEventDto, XGRacePointDto } from '@/lib/tactics-client';

interface WebPitchXgRaceChartProps {
  xgRace?: XGRacePointDto[];
  shotMap?: ShotEventDto[];
  homeColor: string;
  awayColor: string;
  isEstimated?: boolean;
}

function buildStepPoints(points: XGRacePointDto[], maxMin: number, maxXg: number, side: 'home' | 'away'): string {
  const parts: string[] = [];
  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    const val = side === 'home' ? pt.home_xg : pt.away_xg;
    const x = Math.max(0, Math.min(100, (pt.minute / maxMin) * 100));
    const y = Math.max(2, Math.min(34, 34 - (val / maxXg) * 30));
    if (i === 0) {
      parts.push(`M ${x.toFixed(2)} ${y.toFixed(2)}`);
    } else {
      const prevVal = side === 'home' ? points[i - 1].home_xg : points[i - 1].away_xg;
      const prevY = Math.max(2, Math.min(34, 34 - (prevVal / maxXg) * 30));
      parts.push(`L ${x.toFixed(2)} ${prevY.toFixed(2)} L ${x.toFixed(2)} ${y.toFixed(2)}`);
    }
  }
  return parts.join(' ');
}

function deriveSeries(xgRace: XGRacePointDto[], shotMap: ShotEventDto[]): XGRacePointDto[] {
  if (xgRace.length >= 2) return [...xgRace].sort((a, b) => a.minute - b.minute);
  if (shotMap.length === 0) return [];
  let h = 0;
  let a = 0;
  const out: XGRacePointDto[] = [{ minute: 0, home_xg: 0, away_xg: 0 }];
  for (const s of [...shotMap].sort((x, y) => x.minute - y.minute)) {
    if (s.side === 'away') a += s.xg;
    else h += s.xg;
    out.push({ minute: s.minute, home_xg: Number(h.toFixed(3)), away_xg: Number(a.toFixed(3)) });
  }
  const endMin = Math.max(90, out[out.length - 1].minute);
  if (out[out.length - 1].minute < endMin) out.push({ minute: endMin, home_xg: h, away_xg: a });
  return out;
}

export default function WebPitchXgRaceChart({
  xgRace = [],
  shotMap = [],
  homeColor,
  awayColor,
  isEstimated = true,
}: WebPitchXgRaceChartProps) {
  const series = useMemo(() => deriveSeries(xgRace, shotMap), [xgRace, shotMap]);
  if (series.length < 2) return null;
  const maxMin = Math.max(90, series[series.length - 1].minute);
  const maxXg = Math.max(0.5, ...series.map((p) => Math.max(p.home_xg, p.away_xg))) * 1.12;
  const last = series[series.length - 1];
  return (
    <div className="rounded-xl bg-[#0A0A0C] border border-white/10 p-3.5 space-y-2 font-tech">
      <div className="flex items-center justify-between text-xs">
        <span className="font-extrabold uppercase tracking-wider text-white/75">
          {isEstimated ? 'Cumulative Est. xG Race' : 'Cumulative xG Race'}
        </span>
        <span className="font-mono font-black">
          <span style={{ color: homeColor }}>{last.home_xg.toFixed(2)}</span>
          <span className="text-white/40 mx-1.5">-</span>
          <span style={{ color: awayColor }}>{last.away_xg.toFixed(2)}</span>
        </span>
      </div>
      <XgRaceSvg series={series} goals={shotMap.filter((s) => s.is_goal)} maxMin={maxMin} maxXg={maxXg} homeColor={homeColor} awayColor={awayColor} />
      <div className="flex justify-between text-xs font-mono text-white/60">
        <span>0&apos;</span>
        <span>HT</span>
        <span>{maxMin}&apos;</span>
      </div>
    </div>
  );
}

function XgRaceSvg({
  series, goals, maxMin, maxXg, homeColor, awayColor,
}: {
  series: XGRacePointDto[]; goals: ShotEventDto[]; maxMin: number; maxXg: number; homeColor: string; awayColor: string;
}) {
  const last = series[series.length - 1];
  return (
    <svg
      viewBox="0 0 100 36"
      className="w-full h-24 overflow-visible"
      role="img"
      aria-label={`Cumulative estimated xG race: ${last.home_xg.toFixed(2)} to ${last.away_xg.toFixed(2)}`}
    >
      {[8, 16, 24, 34].map((y) => (
        <line key={y} x1="0" y1={y} x2="100" y2={y} stroke="rgba(255,255,255,0.08)" strokeWidth="0.3" />
      ))}
      <line x1={(45 / maxMin) * 100} y1="2" x2={(45 / maxMin) * 100} y2="34" stroke="rgba(255,255,255,0.14)" strokeDasharray="1,1" strokeWidth="0.3" />
      <path d={buildStepPoints(series, maxMin, maxXg, 'home')} fill="none" stroke={homeColor} strokeWidth="1.0" strokeLinejoin="round" />
      <path d={buildStepPoints(series, maxMin, maxXg, 'away')} fill="none" stroke={awayColor} strokeWidth="1.0" strokeLinejoin="round" />
      {goals.map((g) => {
        const matchPt = [...series].reverse().find((p) => p.minute <= g.minute);
        if (!matchPt) return null;
        const val = g.side === 'away' ? matchPt.away_xg : matchPt.home_xg;
        return (
          <circle
            key={g.id}
            cx={Math.max(0, Math.min(100, (g.minute / maxMin) * 100))}
            cy={Math.max(2, Math.min(34, 34 - (val / maxXg) * 30))}
            r="1.5"
            fill={g.side === 'away' ? awayColor : homeColor}
            stroke="#0A0A0C"
            strokeWidth="0.4"
          />
        );
      })}
    </svg>
  );
}
