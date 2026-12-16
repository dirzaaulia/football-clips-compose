'use client';

import React from 'react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { PickerPopover } from '@/components/common/PickerPopover';
import { WeekCompetitionGroup } from '../types';
import { coverageTone, shortWeekLabel, summarizeWeekCoverage } from './weekCoverage';

interface WeekPickerProps {
  groups: WeekCompetitionGroup[];
  activeKey: string;
  onSelect: (key: string) => void;
}

function NavButton({ dir, disabled, onClick }: { dir: 'newer' | 'older'; disabled: boolean; onClick: () => void }) {
  const Icon = dir === 'newer' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={dir === 'newer' ? 'Newer week' : 'Older week'}
      className="w-12 min-h-12 grid place-items-center rounded-xl bg-[#0A0A0C] border border-white/10 text-white/70 hover:text-white disabled:opacity-30 cursor-pointer shrink-0"
    >
      <Icon className="w-4 h-4" />
    </button>
  );
}

function Row({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={active}
      onClick={onClick}
      className={`w-full min-h-12 flex items-center gap-3 px-3 rounded-xl text-left text-sm transition-colors cursor-pointer ${
        active ? 'bg-[#DFFF00]/10 text-white' : 'text-white/80 hover:bg-white/5'
      }`}
    >
      {children}
      {active && <Check className="w-4 h-4 text-[#DFFF00] ml-auto shrink-0" />}
    </button>
  );
}

function WeekRow({ group, active, onPick }: { group: WeekCompetitionGroup; active: boolean; onPick: () => void }) {
  const { pct } = summarizeWeekCoverage(group);
  return (
    <Row active={active} onClick={onPick}>
      <span className={`w-2 h-2 rounded-full shrink-0 ${coverageTone(pct)}`} />
      <span className="font-bold">{shortWeekLabel(group.monthWeekKey)}</span>
      <span className="text-xs text-white/50">{group.weekStart} – {group.weekEnd}</span>
      <span className="text-xs text-white/60 ml-auto mr-2">{pct}%</span>
    </Row>
  );
}

export function WeekPicker({ groups, activeKey, onSelect }: WeekPickerProps) {
  const idx = groups.findIndex((g) => g.monthWeekKey === activeKey);
  const active = idx >= 0 ? groups[idx] : null;
  const canNewer = idx > 0;
  const canOlder = idx >= 0 && idx < groups.length - 1;
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-[#121316] p-2">
      <NavButton dir="newer" disabled={!canNewer} onClick={() => onSelect(groups[idx - 1].monthWeekKey)} />
      <PickerPopover
        ariaLabel="Select week"
        trigger={
          <span className="flex items-center gap-2 text-sm font-bold text-white truncate">
            {active ? (
              <>
                <span className={`w-2 h-2 rounded-full ${coverageTone(summarizeWeekCoverage(active).pct)}`} />
                {shortWeekLabel(active.monthWeekKey)}
                <span className="text-xs font-normal text-white/60">{summarizeWeekCoverage(active).pct}%</span>
              </>
            ) : (
              <>All weeks <span className="text-xs font-normal text-white/60">{groups.length}</span></>
            )}
          </span>
        }
      >
        {(close) => (
          <div className="space-y-0.5">
            <Row active={activeKey === 'ALL'} onClick={() => { onSelect('ALL'); close(); }}>
              <span className="font-bold">All weeks</span>
              <span className="text-xs text-white/50">{groups.length}</span>
            </Row>
            {groups.map((g) => (
              <WeekRow key={g.monthWeekKey} group={g} active={g.monthWeekKey === activeKey} onPick={() => { onSelect(g.monthWeekKey); close(); }} />
            ))}
          </div>
        )}
      </PickerPopover>
      <NavButton dir="older" disabled={!canOlder} onClick={() => onSelect(groups[idx + 1].monthWeekKey)} />
    </div>
  );
}
