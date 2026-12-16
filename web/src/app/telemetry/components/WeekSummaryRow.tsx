'use client';

import React from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { WeekCompetitionGroup } from '../types';
import { coverageTone, shortWeekLabel, summarizeWeekCoverage } from './weekCoverage';

interface WeekSummaryRowProps {
  group: WeekCompetitionGroup;
  open: boolean;
  onToggle: () => void;
}

/** One compact line per week for the "All weeks" view; the competitions open underneath on demand. */
export function WeekSummaryRow({ group, open, onToggle }: WeekSummaryRowProps) {
  const { total, linked, pct } = summarizeWeekCoverage(group);
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className={`relative w-full min-h-12 overflow-hidden flex items-center gap-3 px-4 rounded-xl border text-left transition-colors cursor-pointer ${
        open ? 'bg-[#1A1C22] border-[#DFFF00]/40' : 'bg-[#121316] border-white/10 hover:border-white/25'
      }`}
    >
      {open ? <ChevronDown className="w-4 h-4 text-[#DFFF00] shrink-0" /> : <ChevronRight className="w-4 h-4 text-white/45 shrink-0" />}
      <span className="font-scoreboard text-base text-white tracking-wider uppercase">{shortWeekLabel(group.monthWeekKey)}</span>
      <span className="text-xs text-white/50 hidden sm:inline truncate">{group.weekStart} – {group.weekEnd}</span>
      <span className="ml-auto text-xs font-tech text-white/70 shrink-0">{linked}/{total}</span>
      <span className="text-xs font-tech font-bold text-white w-10 text-right shrink-0">{pct}%</span>
      <span className="absolute inset-x-0 bottom-0 h-0.5 bg-white/5" aria-hidden="true">
        <span className={`block h-full ${coverageTone(pct)}`} style={{ width: `${pct}%` }} />
      </span>
    </button>
  );
}
