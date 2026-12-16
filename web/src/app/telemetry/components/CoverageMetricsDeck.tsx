'use client';

import React from 'react';
import {
  Activity,
  CheckCircle2,
  AlertTriangle,
  Target,
  Globe,
  Calendar,
  X,
} from 'lucide-react';
import { CoverageFilterType, SeasonFilterType } from '../types';
import { CoverageMetricsSummary } from '../coverageMetricsHelper';

interface CoverageMetricsDeckProps {
  metrics: CoverageMetricsSummary;
  activeFilter: CoverageFilterType;
  onSelectFilter: (filter: CoverageFilterType) => void;
  seasonFilter: SeasonFilterType;
  onSeasonChange: (season: SeasonFilterType) => void;
  isLoadingSeason?: boolean;
}

function pctText(part: number, whole: number): string {
  if (whole <= 0) return '0.0%';
  return `${((part / whole) * 100).toFixed(1)}%`;
}

export function CoverageMetricsDeck({
  metrics,
  activeFilter,
  onSelectFilter,
  seasonFilter,
  onSeasonChange,
  isLoadingSeason = false,
}: CoverageMetricsDeckProps) {
  const cards: {
    key: CoverageFilterType;
    label: string;
    count: number;
    sub: string;
    icon: React.ReactNode;
    accent: string;
    ring: string;
    badgeBg: string;
  }[] = [
    {
      key: 'ALL',
      label: 'Total Finished',
      count: metrics.totalFinished,
      sub: seasonFilter === '2026' ? '2026+ Season' : seasonFilter === '2025' ? '2025 Archive' : 'All Seasons',
      icon: <Activity className="w-4 h-4 text-[#DFFF00]" />,
      accent: 'border-[#DFFF00]/35 hover:border-[#DFFF00]/35',
      ring: 'ring-2 ring-[#DFFF00]/35 border-[#DFFF00]/35 bg-[#DFFF00]/10',
      badgeBg: 'bg-[#DFFF00]/12 text-[#DFFF00]',
    },
    {
      key: 'LINKED',
      label: 'Linked Highlights',
      count: metrics.linkedCount,
      sub: `${pctText(metrics.linkedCount, metrics.totalFinished)} covered`,
      icon: <CheckCircle2 className="w-4 h-4 text-[#DFFF00]" />,
      accent: 'border-[#DFFF00]/30 hover:border-[#DFFF00]/60',
      ring: 'ring-2 ring-[#DFFF00] border-[#DFFF00]/40 bg-[#DFFF00]/30',
      badgeBg: 'bg-[#DFFF00]/15 text-[#DFFF00]',
    },
    {
      key: 'UNLINKED',
      label: 'Unlinked / Missing',
      count: metrics.unlinkedCount,
      sub: `${pctText(metrics.unlinkedCount, metrics.totalFinished)} unlinked`,
      icon: <AlertTriangle className="w-4 h-4 text-[#FF2E4D]" />,
      accent: 'border-[#FF2E4D]/30 hover:border-[#FF2E4D]/60',
      ring: 'ring-2 ring-[#FF2E4D] border-[#FF2E4D]/40 bg-[#FF2E4D]/30',
      badgeBg: 'bg-[#FF2E4D]/15 text-[#FF2E4D]',
    },
    {
      key: 'BELOW_TARGET',
      label: 'Below Target Market',
      count: metrics.belowTargetCount,
      sub: `${pctText(metrics.belowTargetCount, metrics.linkedCount)} missing targets`,
      icon: <Target className="w-4 h-4 text-[#F59E0B]" />,
      accent: 'border-[#F59E0B]/30 hover:border-[#F59E0B]/60',
      ring: 'ring-2 ring-[#F59E0B] border-[#F59E0B]/40 bg-[#F59E0B]/30',
      badgeBg: 'bg-[#F59E0B]/15 text-[#F59E0B]',
    },
    {
      key: 'WORLDWIDE_99',
      label: 'Worldwide 99%+',
      count: metrics.worldwide99Count,
      sub: `${pctText(metrics.worldwide99Count, metrics.linkedCount)} global reach`,
      icon: <Globe className="w-4 h-4 text-[#38BDF8]" />,
      accent: 'border-[#38BDF8]/30 hover:border-[#38BDF8]/60',
      ring: 'ring-2 ring-[#38BDF8] border-[#38BDF8]/40 bg-[#38BDF8]/30',
      badgeBg: 'bg-[#38BDF8]/15 text-[#38BDF8]',
    },
  ];

  const seasons: { key: SeasonFilterType; label: string }[] = [
    { key: '2026', label: '2026+ Current' },
    { key: '2025', label: '2025 Archive' },
    { key: 'ALL', label: 'All Seasons' },
  ];

  return (
    <div className="bg-[#121316]/70 border border-white/10 rounded-2xl p-4 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-mono text-white/80">
          <Calendar className="w-3.5 h-3.5 text-[#DFFF00]" />
          <span className="font-bold uppercase tracking-wider">Season Coverage & Reach</span>
          {activeFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => onSelectFilter('ALL')}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DFFF00]/12 text-[#DFFF00] border border-[#DFFF00]/35 hover:bg-[#cbe600]/30 transition text-xs"
            >
              <span>Filter: {activeFilter}</span>
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 bg-[#0A0A0C] border border-white/10 rounded-lg p-0.5 self-start sm:self-auto">
          {seasons.map((s) => (
            <button
              key={s.key}
              type="button"
              disabled={isLoadingSeason}
              onClick={() => onSeasonChange(s.key)}
              className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold transition ${
                seasonFilter === s.key
                  ? 'bg-[#DFFF00] text-[#0A0A0C] shadow-sm'
                  : 'text-white/60 hover:text-white'
              } disabled:opacity-50`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {isLoadingSeason ? (
          [1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="p-3 rounded-xl border border-white/10 bg-[#0A0A0C]/70 space-y-2.5 animate-pulse">
              <div className="flex items-center justify-between gap-1.5">
                <div className="w-24 h-3 bg-[#1A1C22] rounded" />
                <div className="w-4 h-4 bg-[#1A1C22] rounded-full" />
              </div>
              <div className="w-16 h-7 bg-white/5 rounded" />
              <div className="flex items-center justify-between gap-1">
                <div className="w-20 h-4 bg-white/5 rounded" />
                <div className="w-10 h-3 bg-white/5 rounded" />
              </div>
            </div>
          ))
        ) : (
          cards.map((c) => {
          const isActive = activeFilter === c.key;
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => onSelectFilter(isActive && c.key !== 'ALL' ? 'ALL' : c.key)}
              className={`text-left p-3 rounded-xl border transition-all duration-150 bg-[#0A0A0C]/70 ${
                isActive ? c.ring : c.accent
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-mono text-white/60 font-semibold truncate">
                  {c.label}
                </span>
                {c.icon}
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-1">
                <span className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-white">
                  {c.count.toLocaleString()}
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-1">
                <span className={`px-1.5 py-0.5 rounded text-xs font-mono font-semibold ${c.badgeBg}`}>
                  {c.sub}
                </span>
                <span className="text-xs font-mono text-white/45">
                  {isActive ? 'Active' : 'Click →'}
                </span>
              </div>
            </button>
          );
        })
        )}
      </div>
    </div>
  );
}
