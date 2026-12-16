import React from 'react';
import type { ReactNode } from 'react';
import { Search, Layers, List } from 'lucide-react';
import { CoverageFilterType } from '../types';

interface TelemetryFilterBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  viewMode: 'grouped' | 'flat';
  onViewModeChange: (m: 'grouped' | 'flat') => void;
  statusFilter: CoverageFilterType;
  onStatusFilterChange: (st: CoverageFilterType) => void;
  /** Week picker, shown only in grouped mode. */
  weekSlot?: ReactNode;
}

const FILTER_OPTIONS: { key: CoverageFilterType; label: string }[] = [
  { key: 'ALL', label: 'ALL' },
  { key: 'LINKED', label: 'LINKED' },
  { key: 'COOLDOWN', label: 'COOLDOWN' },
  { key: 'UNLINKED', label: 'UNLINKED' },
  { key: 'BELOW_TARGET', label: 'BELOW TARGET' },
  { key: 'WORLDWIDE_99', label: '99%+ WW' },
];

function ViewToggle({ value, onChange }: { value: 'grouped' | 'flat'; onChange: (m: 'grouped' | 'flat') => void }) {
  const item = (mode: 'grouped' | 'flat', label: string, Icon: typeof Layers) => (
    <button
      type="button"
      onClick={() => onChange(mode)}
      aria-pressed={value === mode}
      className={`min-h-10 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
        value === mode ? 'bg-[#DFFF00] text-[#0A0A0C]' : 'text-white/60 hover:text-white'
      }`}
    >
      <Icon className="w-3.5 h-3.5" />
      <span>{label}</span>
    </button>
  );
  return (
    <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0A0A0C] border border-white/10 shrink-0">
      {item('grouped', 'Grouped', Layers)}
      {item('flat', 'Flat', List)}
    </div>
  );
}

function StatusChips({ value, onChange }: { value: CoverageFilterType; onChange: (st: CoverageFilterType) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {FILTER_OPTIONS.map((opt) => (
        <button
          key={opt.key}
          type="button"
          onClick={() => onChange(opt.key)}
          className={`min-h-10 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
            value === opt.key ? 'bg-[#DFFF00] text-[#0A0A0C]' : 'bg-[#1A1C22] text-white/60 hover:text-white hover:bg-white/10'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function TelemetryFilterBar(props: TelemetryFilterBarProps) {
  const { searchQuery, onSearchChange, viewMode, onViewModeChange, statusFilter, onStatusFilterChange, weekSlot } = props;
  return (
    <div className="bg-[#121316] border border-white/10 rounded-xl p-3 sm:p-4 space-y-3">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-white/60 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search match, team or match id"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full min-h-12 bg-[#0A0A0C] border border-white/10 rounded-xl pl-9 pr-3 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#DFFF00]/35 transition"
          />
        </div>
        <ViewToggle value={viewMode} onChange={onViewModeChange} />
      </div>
      {weekSlot}
      <StatusChips value={statusFilter} onChange={onStatusFilterChange} />
    </div>
  );
}
