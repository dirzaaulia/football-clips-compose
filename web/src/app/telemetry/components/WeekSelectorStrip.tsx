'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { WeekCompetitionGroup } from '../types';

export function summarizeWeekCoverage(group: WeekCompetitionGroup) {
  const slaMatches = group.competitions.flatMap((c) =>
    c.matches.filter((m) => (c.competitionId || '').toUpperCase() !== 'FRI' || m.status === 'LINKED' || Boolean(m.outcomeVideoId)),
  );
  const total = slaMatches.length;
  const linked = slaMatches.filter((m) => m.status === 'LINKED' || Boolean(m.outcomeVideoId)).length;
  const allCount = group.competitions.reduce((acc, c) => acc + c.matches.length, 0);
  const pct = total > 0 ? Math.round((linked / total) * 100) : 100;
  return { total, linked, pct, excludedFriCount: allCount - total };
}

function shortWeekLabel(monthWeekKey: string): string {
  const match = monthWeekKey.match(/^([A-Za-z]{3})[a-z]*\s+\d{4}\s*·\s*Week\s+(\d+)/);
  return match ? `${match[1]} W${match[2]}` : monthWeekKey;
}

interface ChipProps {
  isSelected: boolean;
  onSelect: (key: string) => void;
}

function WeekChip({ group, isSelected, onSelect }: ChipProps & { group: WeekCompetitionGroup }) {
  const { pct } = summarizeWeekCoverage(group);
  const dotColor = pct >= 99 ? 'bg-emerald-400' : pct >= 80 ? 'bg-[#38BDF8]' : 'bg-amber-400';
  return (
    <button
      type="button"
      onClick={() => onSelect(group.monthWeekKey)}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-tech font-bold shrink-0 transition cursor-pointer ${
        isSelected
          ? 'bg-[#DFFF00] text-[#0A0A0C]'
          : 'bg-[#0A0A0C] text-white/75 border border-white/10 hover:bg-white/10 hover:text-white'
      }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-[#0A0A0C]' : dotColor}`} />
      <span>{shortWeekLabel(group.monthWeekKey)}</span>
      <span className={isSelected ? 'text-[#0A0A0C]/80' : 'text-white/50'}>{pct}%</span>
    </button>
  );
}

function AllWeeksChip({ count, isSelected, onSelect }: ChipProps & { count: number }) {
  return (
    <button
      type="button"
      onClick={() => onSelect('ALL')}
      className={`px-3 py-1.5 rounded-xl text-xs font-tech font-bold shrink-0 transition cursor-pointer ${
        isSelected
          ? 'bg-[#DFFF00] text-[#0A0A0C]'
          : 'bg-[#0A0A0C] text-white/70 border border-white/10 hover:bg-white/10'
      }`}
    >
      All ({count})
    </button>
  );
}

export function WeekSelectorStrip({
  groups,
  activeKey,
  onSelect,
}: {
  groups: WeekCompetitionGroup[];
  activeKey: string;
  onSelect: (key: string) => void;
}) {
  const currentIdx = groups.findIndex((g) => g.monthWeekKey === activeKey);
  const canPrev = activeKey !== 'ALL' && currentIdx < groups.length - 1;
  const canNext = activeKey !== 'ALL' && currentIdx > 0;
  return (
    <div className="bg-[#121316] border border-white/10 rounded-2xl p-2.5 flex items-center gap-2">
      <WeekNavButton
        direction="newer"
        disabled={!canNext}
        onClick={() => canNext && onSelect(groups[currentIdx - 1].monthWeekKey)}
      />
      <div className="flex items-center gap-1.5 overflow-x-auto flex-1 py-0.5">
        {groups.map((g) => (
          <WeekChip key={g.monthWeekKey} group={g} isSelected={activeKey === g.monthWeekKey} onSelect={onSelect} />
        ))}
        <AllWeeksChip count={groups.length} isSelected={activeKey === 'ALL'} onSelect={onSelect} />
      </div>
      <WeekNavButton
        direction="older"
        disabled={!canPrev}
        onClick={() => canPrev && onSelect(groups[currentIdx + 1].monthWeekKey)}
      />
    </div>
  );
}

function WeekNavButton({ direction, disabled, onClick }: { direction: 'newer' | 'older'; disabled: boolean; onClick: () => void }) {
  const Icon = direction === 'newer' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="p-2 rounded-xl bg-[#0A0A0C] border border-white/10 text-white/70 hover:text-white disabled:opacity-30 cursor-pointer shrink-0"
      title={direction === 'newer' ? 'Newer week' : 'Older week'}
      aria-label={direction === 'newer' ? 'Newer week' : 'Older week'}
    >
      <Icon className="w-4 h-4" />
    </button>
  );
}
