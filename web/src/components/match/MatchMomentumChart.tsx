'use client';

import React, { useMemo, useState } from 'react';
import { MatchEvent } from '@/lib/database';
import { MomentumBinDto } from '@/lib/tactics-client';

interface MatchMomentumChartProps {
  homeTeam: string;
  awayTeam: string;
  homeScore?: number | null;
  awayScore?: number | null;
  homeColor?: string;
  awayColor?: string;
  events?: MatchEvent[] | null;
  possHome?: number;
  momentumBins?: MomentumBinDto[];
  activeMinute?: number;
  onSelectMinute?: (minute: number) => void;
}

function parseMinuteNumber(clock?: string): number {
  if (!clock) return 45;
  const clean = clock.replace(/'/g, '').trim();
  if (clean.includes('+')) {
    const [base, extra] = clean.split('+');
    return Math.min(120, (parseInt(base, 10) || 45) + (parseInt(extra, 10) || 1));
  }
  return Math.min(Math.max(parseInt(clean, 10) || 45, 1), 120);
}

function computeMomentumBars(
  momentumBins: MomentumBinDto[],
  events: MatchEvent[] | null | undefined,
): Array<{ minute: number; value: number }> {
  if (momentumBins.length > 0) {
    return momentumBins.map((b) => ({
      minute: b.minute,
      value: Math.round(Math.max(-95, Math.min(95, b.net * 100))),
    }));
  }
  const impulses = new Array<number>(95).fill(0);
  for (const ev of events || []) {
    const t = (ev.type || ev.type_text || '').toLowerCase();
    if (t.includes('goal kick') || t.includes('goalkeeper')) continue;
    const idx = Math.min(94, Math.max(0, parseMinuteNumber(ev.clock) - 1));
    const dir = ev.side === 'away' ? -1 : 1;
    const w = ev.scoring_play || (t.includes('goal') && !t.includes('kick')) ? 45 : t.includes('shot') ? 26 : t.includes('corner') ? 16 : 8;
    for (let o = -2; o <= 2; o++) {
      if (idx + o >= 0 && idx + o < 95) impulses[idx + o] += dir * w * (1 - Math.abs(o) / 3);
    }
  }
  return impulses.map((imp, i) => ({
    minute: i + 1,
    value: Math.round(Math.max(-95, Math.min(95, imp))),
  }));
}

export default function MatchMomentumChart({
  homeTeam,
  awayTeam,
  homeColor = '#DFFF00',
  awayColor = '#38BDF8',
  events,
  momentumBins = [],
  activeMinute,
  onSelectMinute,
}: MatchMomentumChartProps) {
  const [hoveredMin, setHoveredMin] = useState<number | null>(null);
  const hasData = momentumBins.length > 0 || (events?.length ?? 0) > 0;

  const bars = useMemo(() => computeMomentumBars(momentumBins, events), [momentumBins, events]);

  const keyMarkers = useMemo(
    () =>
      (events || [])
        .map((ev) => {
          const t = (ev.type || ev.type_text || '').toLowerCase();
          if (t.includes('goal kick') || t.includes('goalkeeper')) return null;
          const isGoal = Boolean(ev.scoring_play || (t.includes('goal') && !t.includes('kick')));
          const isRed = t.includes('red-card') || t.includes('red card');
          const isYellow = !isRed && (t.includes('yellow-card') || t.includes('yellow card'));
          if (!isGoal && !isRed && !isYellow) return null;
          return { id: ev.id, minute: parseMinuteNumber(ev.clock), isGoal, isRed, isHome: ev.side !== 'away' };
        })
        .filter((x): x is { id: string; minute: number; isGoal: boolean; isRed: boolean; isHome: boolean } => Boolean(x)),
    [events],
  );

  if (!hasData) {
    return (
      <div className="rounded-xl bg-[#0A0A0C] border border-white/10 p-4 text-center space-y-1 font-tech select-none">
        <span className="text-xs font-extrabold uppercase tracking-wider text-white/75 block">Attack Momentum</span>
        <span className="text-xs text-white/60 block">Not enough match events to plot attack momentum yet.</span>
      </div>
    );
  }

  const maxMin = Math.max(90, bars[bars.length - 1]?.minute ?? 90);
  const inspected = hoveredMin != null ? bars.find((b) => b.minute === hoveredMin) : null;

  return (
    <div className="rounded-xl bg-[#0A0A0C] border border-white/10 p-3.5 sm:p-4 space-y-2.5 select-none font-tech">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-3.5 rounded-full bg-[#DFFF00]" />
          <span className="font-extrabold uppercase tracking-wider text-white">Attack Momentum Flow</span>
          {inspected && (
            <span className="px-2 py-0.5 rounded bg-white/10 font-mono text-xs font-bold text-[#DFFF00]">
              {inspected.minute}&apos; • {inspected.value === 0 ? 'Even' : inspected.value > 0 ? homeTeam.split(' ')[0] : awayTeam.split(' ')[0]} ({Math.abs(inspected.value)} pts)
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs text-white/65">
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: homeColor }} />{homeTeam}</span>
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: awayColor }} />{awayTeam}</span>
        </div>
      </div>

      <svg viewBox="0 0 100 36" className="w-full h-24 sm:h-28 overflow-visible" role="img" aria-label="Bipolar attack momentum graph">
        <line x1="0" y1="18" x2="100" y2="18" stroke="rgba(255,255,255,0.18)" strokeWidth="0.35" />
        <line x1={(45 / maxMin) * 100} y1="2" x2={(45 / maxMin) * 100} y2="34" stroke="rgba(255,255,255,0.12)" strokeDasharray="1,1" strokeWidth="0.3" />
        <text x={(45 / maxMin) * 100 + 0.8} y="5.2" fontSize="3.1" fill="#A1A1AA" fontWeight="700">HT</text>
        {bars.map((b, i) => {
          const x = (i / Math.max(1, bars.length)) * 100;
          const w = Math.max(0.55, 100 / Math.max(1, bars.length) - 0.18);
          const mag = b.value === 0 ? 0.8 : Math.max(1.2, (Math.abs(b.value) / 100) * 14);
          const isHome = b.value > 0;
          const fill = b.value === 0 ? '#334155' : isHome ? homeColor : awayColor;
          return (
            <rect
              key={b.minute}
              x={x}
              y={b.value === 0 ? 17.6 : isHome ? 18 - mag : 18}
              width={w}
              height={mag}
              rx="0.2"
              fill={fill}
              fillOpacity={hoveredMin === b.minute ? 1 : 0.78}
              className="cursor-pointer transition-opacity"
              onMouseEnter={() => setHoveredMin(b.minute)}
              onMouseLeave={() => setHoveredMin(null)}
              onClick={() => onSelectMinute?.(b.minute)}
            />
          );
        })}
        {keyMarkers.map((m) => (
          <circle
            key={m.id}
            cx={(Math.min(maxMin, m.minute) / maxMin) * 100}
            cy={m.isHome ? 4 : 32}
            r={m.isGoal ? 1.4 : 0.95}
            fill={m.isGoal ? (m.isHome ? homeColor : awayColor) : m.isRed ? '#FF2E4D' : '#F59E0B'}
            stroke="#0A0A0C"
            strokeWidth="0.35"
          />
        ))}
        {activeMinute != null && (
          <line
            x1={(Math.min(maxMin, activeMinute) / maxMin) * 100}
            y1="0"
            x2={(Math.min(maxMin, activeMinute) / maxMin) * 100}
            y2="36"
            stroke="#FFFFFF"
            strokeWidth="0.45"
          />
        )}
      </svg>
    </div>
  );
}
