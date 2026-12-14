import React from 'react';
import { Search, Filter, Layers, List } from 'lucide-react';
import { CoverageFilterType } from '../types';

interface TelemetryFilterBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  viewMode: 'grouped' | 'flat';
  onViewModeChange: (m: 'grouped' | 'flat') => void;
  statusFilter: CoverageFilterType;
  onStatusFilterChange: (st: CoverageFilterType) => void;
}

const FILTER_OPTIONS: { key: CoverageFilterType; label: string }[] = [
  { key: 'ALL', label: 'ALL' },
  { key: 'LINKED', label: 'LINKED' },
  { key: 'COOLDOWN', label: 'COOLDOWN' },
  { key: 'UNLINKED', label: 'UNLINKED' },
  { key: 'BELOW_TARGET', label: 'BELOW TARGET' },
  { key: 'WORLDWIDE_99', label: '99%+ WW' },
];

export function TelemetryFilterBar({
  searchQuery,
  onSearchChange,
  viewMode,
  onViewModeChange,
  statusFilter,
  onStatusFilterChange,
}: TelemetryFilterBarProps) {
  return (
    <div className="bg-[#121316] border border-white/10 rounded-xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
      <div className="relative flex-1">
        <Search className="w-4 h-4 text-white/60 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Search match or team (e.g. Arsenal, Real Madrid, 401912257)..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full bg-[#0A0A0C] border border-white/10 rounded-lg pl-9 pr-3 py-2 text-xs font-mono text-white placeholder:text-white/40 focus:outline-none focus:border-[#DFFF00]/35 transition"
        />
      </div>

      <div className="flex items-center gap-2 overflow-x-auto">
        <div className="flex items-center bg-[#0A0A0C] border border-white/10 rounded-lg p-0.5 mr-1">
          <button
            onClick={() => onViewModeChange('grouped')}
            className={`p-1.5 rounded text-xs font-mono flex items-center gap-1 transition ${
              viewMode === 'grouped' ? 'bg-[#DFFF00] text-[#0A0A0C]' : 'text-white/60 hover:text-white'
            }`}
            title="Grouped by Week & Priority"
          >
            <Layers className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Grouped</span>
          </button>
          <button
            onClick={() => onViewModeChange('flat')}
            className={`p-1.5 rounded text-xs font-mono flex items-center gap-1 transition ${
              viewMode === 'flat' ? 'bg-[#DFFF00] text-[#0A0A0C]' : 'text-white/60 hover:text-white'
            }`}
            title="Flat List View"
          >
            <List className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Flat</span>
          </button>
        </div>

        <Filter className="w-3.5 h-3.5 text-white/60 shrink-0 ml-1" />
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.key}
            onClick={() => onStatusFilterChange(opt.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition shrink-0 ${
              statusFilter === opt.key
                ? 'bg-[#DFFF00] text-[#0A0A0C] shadow-sm'
                : 'bg-[#1A1C22] text-white/60 hover:text-white hover:bg-white/15'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
