'use client';

import React, { useMemo, useState } from 'react';
import { ChevronsUpDown } from 'lucide-react';
import { WeekCompetitionGroup } from '../types';
import { ChannelLookupMap } from '../mapperHelper';
import { WeekPicker } from './WeekPicker';
import { WeekSummaryRow } from './WeekSummaryRow';
import { CompetitionAccordion } from './CompetitionAccordion';
import { coverageTone, summarizeWeekCoverage } from './weekCoverage';

interface GroupedWaterfallsViewProps {
  groups: WeekCompetitionGroup[];
  channelLookup?: ChannelLookupMap;
  onOverrideSuccess?: () => void;
}

type WeekBodyProps = Omit<GroupedWaterfallsViewProps, 'groups'> & {
  group: WeekCompetitionGroup;
  expandedComps: Set<string>;
  onToggleComp: (key: string) => void;
};

function WeekBody({ group, expandedComps, onToggleComp, channelLookup, onOverrideSuccess }: WeekBodyProps) {
  return (
    <div className="space-y-2.5">
      {group.competitions.map((comp) => {
        const key = `${group.monthWeekKey}-${comp.competitionId}`;
        return (
          <CompetitionAccordion
            key={comp.competitionId}
            comp={comp}
            compKey={key}
            expanded={expandedComps.has(key)}
            onToggle={onToggleComp}
            channelLookup={channelLookup}
            onOverrideSuccess={onOverrideSuccess}
          />
        );
      })}
    </div>
  );
}

function SelectedWeekHeader({ group, allOpen, onToggleAll }: { group: WeekCompetitionGroup; allOpen: boolean; onToggleAll: () => void }) {
  const { total, linked, pct, excludedFriCount } = summarizeWeekCoverage(group);
  return (
    <div className="flex items-center justify-between gap-3 px-1">
      <div className="flex items-center gap-2 min-w-0">
        <span className={`w-2 h-2 rounded-full ${coverageTone(pct)}`} />
        <span className="text-sm font-bold text-white">{linked}/{total}</span>
        <span className="text-xs text-white/60">{pct}%{excludedFriCount > 0 ? ` · ${excludedFriCount} friendlies excluded` : ''}</span>
      </div>
      <button
        type="button"
        onClick={onToggleAll}
        aria-label={allOpen ? 'Collapse all competitions' : 'Expand all competitions'}
        title={allOpen ? 'Collapse all' : 'Expand all'}
        className="w-12 min-h-12 grid place-items-center rounded-xl bg-[#121316] border border-white/10 text-[#DFFF00] hover:bg-white/5 cursor-pointer"
      >
        <ChevronsUpDown className="w-4 h-4" />
      </button>
    </div>
  );
}

function useExpandedComps() {
  const [expandedComps, setExpanded] = useState<Set<string>>(() => new Set());
  const toggleComp = (key: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const toggleAll = (group: WeekCompetitionGroup, allOpen: boolean) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      group.competitions.forEach((c) => {
        const key = `${group.monthWeekKey}-${c.competitionId}`;
        if (allOpen) next.delete(key);
        else next.add(key);
      });
      return next;
    });
  return { expandedComps, toggleComp, toggleAll };
}

type BodyProps = Omit<WeekBodyProps, 'group'>;

interface AllWeeksListProps {
  groups: WeekCompetitionGroup[];
  openWeek: string | null;
  setOpenWeek: React.Dispatch<React.SetStateAction<string | null>>;
  bodyProps: BodyProps;
}

function AllWeeksList({ groups, openWeek, setOpenWeek, bodyProps }: AllWeeksListProps) {
  return (
    <>
      {groups.map((group) => (
        <div key={group.monthWeekKey} className="space-y-2.5">
          <WeekSummaryRow
            group={group}
            open={openWeek === group.monthWeekKey}
            onToggle={() => setOpenWeek((cur) => (cur === group.monthWeekKey ? null : group.monthWeekKey))}
          />
          {openWeek === group.monthWeekKey && <WeekBody group={group} {...bodyProps} />}
        </div>
      ))}
    </>
  );
}

export function GroupedWaterfallsView({ groups, channelLookup, onOverrideSuccess }: GroupedWaterfallsViewProps) {
  const [selectedWeekKey, setSelectedWeekKey] = useState<string>(() => groups[0]?.monthWeekKey ?? 'ALL');
  const [openWeek, setOpenWeek] = useState<string | null>(null);
  const { expandedComps, toggleComp, toggleAll } = useExpandedComps();

  const activeKey = useMemo(() => {
    if (selectedWeekKey === 'ALL' || groups.some((g) => g.monthWeekKey === selectedWeekKey)) return selectedWeekKey;
    return groups[0]?.monthWeekKey ?? 'ALL';
  }, [groups, selectedWeekKey]);

  if (groups.length === 0) {
    return (
      <div className="p-12 text-center text-white/55 font-tech text-xs bg-[#121316] rounded-2xl border border-white/10">
        No finished match waterfalls found for current search or filter.
      </div>
    );
  }

  const bodyProps = { expandedComps, onToggleComp: toggleComp, channelLookup, onOverrideSuccess };
  const selected = groups.find((g) => g.monthWeekKey === activeKey);

  const allOpen = selected ? selected.competitions.every((c) => expandedComps.has(`${selected.monthWeekKey}-${c.competitionId}`)) : false;

  return (
    <div className="space-y-3">
      <WeekPicker groups={groups} activeKey={activeKey} onSelect={setSelectedWeekKey} />
      {selected ? (
        <>
          <SelectedWeekHeader group={selected} allOpen={allOpen} onToggleAll={() => toggleAll(selected, allOpen)} />
          <WeekBody group={selected} {...bodyProps} />
        </>
      ) : (
        <AllWeeksList groups={groups} openWeek={openWeek} setOpenWeek={setOpenWeek} bodyProps={bodyProps} />
      )}
    </div>
  );
}
