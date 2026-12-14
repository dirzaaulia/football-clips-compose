'use client';

import React, { useMemo, useState } from 'react';
import { Trophy, Calendar, ChevronDown, ChevronRight, ChevronLeft, ChevronsUpDown } from 'lucide-react';
import { WeekCompetitionGroup } from '../types';
import { WaterfallCard } from './WaterfallCard';
import { ChannelLookupMap } from '../mapperHelper';

interface GroupedWaterfallsViewProps {
  groups: WeekCompetitionGroup[];
  channelLookup?: ChannelLookupMap;
  onOverrideSuccess?: () => void;
}

function summarizeWeekCoverage(group: WeekCompetitionGroup) {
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

function WeekSelectorStrip({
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
      <button
        type="button"
        disabled={!canNext}
        onClick={() => canNext && onSelect(groups[currentIdx - 1].monthWeekKey)}
        className="p-2 rounded-xl bg-[#0A0A0C] border border-white/10 text-white/70 hover:text-white disabled:opacity-30 cursor-pointer shrink-0"
        title="Newer week"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <div className="flex items-center gap-1.5 overflow-x-auto flex-1 py-0.5">
        {groups.map((g) => {
          const { pct } = summarizeWeekCoverage(g);
          const isSelected = activeKey === g.monthWeekKey;
          const dotColor = pct >= 99 ? 'bg-emerald-400' : pct >= 80 ? 'bg-[#38BDF8]' : 'bg-amber-400';
          return (
            <button
              key={g.monthWeekKey}
              type="button"
              onClick={() => onSelect(g.monthWeekKey)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-tech font-bold shrink-0 transition cursor-pointer ${
                isSelected
                  ? 'bg-[#DFFF00] text-[#0A0A0C]'
                  : 'bg-[#0A0A0C] text-white/75 border border-white/10 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-[#0A0A0C]' : dotColor}`} />
              <span>{shortWeekLabel(g.monthWeekKey)}</span>
              <span className={isSelected ? 'text-[#0A0A0C]/80' : 'text-white/50'}>{pct}%</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onSelect('ALL')}
          className={`px-3 py-1.5 rounded-xl text-xs font-tech font-bold shrink-0 transition cursor-pointer ${
            activeKey === 'ALL'
              ? 'bg-[#DFFF00] text-[#0A0A0C]'
              : 'bg-[#0A0A0C] text-white/70 border border-white/10 hover:bg-white/10'
          }`}
        >
          All ({groups.length})
        </button>
      </div>
      <button
        type="button"
        disabled={!canPrev}
        onClick={() => canPrev && onSelect(groups[currentIdx + 1].monthWeekKey)}
        className="p-2 rounded-xl bg-[#0A0A0C] border border-white/10 text-white/70 hover:text-white disabled:opacity-30 cursor-pointer shrink-0"
        title="Older week"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}

function CompetitionAccordion({
  comp,
  compKey,
  expanded,
  onToggle,
  channelLookup,
  onOverrideSuccess,
}: {
  comp: WeekCompetitionGroup['competitions'][number];
  compKey: string;
  expanded: boolean;
  onToggle: (key: string) => void;
  channelLookup?: ChannelLookupMap;
  onOverrideSuccess?: () => void;
}) {
  const total = comp.matches.length;
  const linked = comp.matches.filter((m) => m.status === 'LINKED' || Boolean(m.outcomeVideoId)).length;
  return (
    <div className="space-y-2.5">
      <button
        type="button"
        onClick={() => onToggle(compKey)}
        className={`w-full text-left border rounded-xl px-4 py-3 transition cursor-pointer flex items-center justify-between ${
          expanded
            ? 'bg-[#1A1C22] border-[#DFFF00]/40'
            : 'bg-[#121316] border-white/10 hover:border-white/25'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0 pr-2">
          {expanded ? <ChevronDown className="w-4 h-4 text-[#DFFF00] shrink-0" /> : <ChevronRight className="w-4 h-4 text-white/45 shrink-0" />}
          <Trophy className="w-4 h-4 text-[#DFFF00] shrink-0" />
          <span className="text-xs sm:text-sm font-tech font-bold text-white uppercase tracking-wider truncate">{comp.competitionName}</span>
        </div>
        <span className="text-xs font-tech text-emerald-400 font-semibold shrink-0">{linked} / {total} linked</span>
      </button>
      {expanded && (
        <div className="space-y-2.5 pl-1 sm:pl-3">
          {comp.matches.map((wf) => (
            <WaterfallCard key={wf.matchId} waterfall={wf} channelLookup={channelLookup} onOverrideSuccess={onOverrideSuccess} />
          ))}
        </div>
      )}
    </div>
  );
}

export function GroupedWaterfallsView({ groups, channelLookup, onOverrideSuccess }: GroupedWaterfallsViewProps) {
  const [selectedWeekKey, setSelectedWeekKey] = useState<string>(() => groups[0]?.monthWeekKey ?? 'ALL');
  const [expandedComps, setExpandedComps] = useState<Set<string>>(() => new Set());

  const activeKey = useMemo(() => {
    if (selectedWeekKey === 'ALL' || groups.some((g) => g.monthWeekKey === selectedWeekKey)) return selectedWeekKey;
    return groups[0]?.monthWeekKey ?? 'ALL';
  }, [groups, selectedWeekKey]);

  const visibleGroups = useMemo(
    () => (activeKey === 'ALL' ? groups : groups.filter((g) => g.monthWeekKey === activeKey)),
    [groups, activeKey],
  );

  if (groups.length === 0) {
    return (
      <div className="p-12 text-center text-white/55 font-tech text-xs bg-[#121316] rounded-2xl border border-white/10">
        No finished match waterfalls found for current search or filter.
      </div>
    );
  }

  const toggleComp = (compKey: string) => {
    setExpandedComps((prev) => {
      const next = new Set(prev);
      if (next.has(compKey)) next.delete(compKey);
      else next.add(compKey);
      return next;
    });
  };

  const toggleAllCompsInWeek = (group: WeekCompetitionGroup) => {
    const keys = group.competitions.map((c) => `${group.monthWeekKey}-${c.competitionId}`);
    const allOpen = keys.every((k) => expandedComps.has(k));
    setExpandedComps((prev) => {
      const next = new Set(prev);
      keys.forEach((k) => (allOpen ? next.delete(k) : next.add(k)));
      return next;
    });
  };

  return (
    <div className="space-y-4">
      <WeekSelectorStrip groups={groups} activeKey={activeKey} onSelect={setSelectedWeekKey} />
      {visibleGroups.map((group) => {
        const { total, linked, pct, excludedFriCount } = summarizeWeekCoverage(group);
        const allOpen = group.competitions.length > 0 && group.competitions.every((c) => expandedComps.has(`${group.monthWeekKey}-${c.competitionId}`));
        const badgeTone = pct >= 99 ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' : pct >= 80 ? 'bg-[#38BDF8]/10 text-[#38BDF8] border-[#38BDF8]/30' : 'bg-amber-500/10 text-amber-400 border-amber-500/30';
        return (
          <section key={group.monthWeekKey} className="space-y-3">
            <div className="bg-[#121316] border border-white/10 rounded-xl px-4 py-3 flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2.5">
                <Calendar className="w-4 h-4 text-[#DFFF00] shrink-0" />
                <h3 className="font-scoreboard text-lg text-white tracking-wider uppercase leading-none">{group.monthWeekKey}</h3>
                <span className="text-xs font-tech text-white/50 hidden sm:inline">{group.weekStart} – {group.weekEnd}</span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`px-2.5 py-1 rounded-lg text-xs font-tech font-bold border ${badgeTone}`}>
                  {linked} / {total} Linked · {pct}%{excludedFriCount > 0 ? ` (${excludedFriCount} FRI excl.)` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => toggleAllCompsInWeek(group)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-tech font-semibold text-white/80 hover:text-white bg-[#0A0A0C] hover:bg-white/10 border border-white/10 transition cursor-pointer"
                >
                  <ChevronsUpDown className="w-3.5 h-3.5 text-[#DFFF00]" />
                  <span>{allOpen ? 'Collapse All' : 'Expand All'}</span>
                </button>
              </div>
            </div>
            <div className="space-y-2.5">
              {group.competitions.map((comp) => (
                <CompetitionAccordion
                  key={comp.competitionId}
                  comp={comp}
                  compKey={`${group.monthWeekKey}-${comp.competitionId}`}
                  expanded={expandedComps.has(`${group.monthWeekKey}-${comp.competitionId}`)}
                  onToggle={toggleComp}
                  channelLookup={channelLookup}
                  onOverrideSuccess={onOverrideSuccess}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
