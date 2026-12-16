import React from 'react';
import { Eye, EyeOff } from 'lucide-react';

export type PlatformTab = 'all' | 'android' | 'web';

interface PlatformSwitchProps {
  value: PlatformTab;
  onChange: (tab: PlatformTab) => void;
  counts: Record<PlatformTab, number>;
  excludeMine: boolean;
  onToggleExclude: () => void;
}

const TABS: { id: PlatformTab; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'android', label: 'Android' },
  { id: 'web', label: 'Web' },
];

export function PlatformSwitch({ value, onChange, counts, excludeMine, onToggleExclude }: PlatformSwitchProps) {
  return (
    <div className="flex items-center gap-2">
      <div role="tablist" className="grid grid-cols-3 flex-1 gap-1 p-1 rounded-xl bg-[#0A0A0C] border border-white/10">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={value === tab.id}
            onClick={() => onChange(tab.id)}
            className={`min-h-10 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              value === tab.id ? 'bg-[#DFFF00] text-black' : 'text-white/65 hover:text-white hover:bg-white/5'
            }`}
          >
            {tab.label} <span className="font-normal opacity-70">{counts[tab.id].toLocaleString()}</span>
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onToggleExclude}
        aria-pressed={excludeMine}
        aria-label={excludeMine ? 'Include my device' : 'Exclude my device'}
        title={excludeMine ? 'My device excluded' : 'Exclude my device'}
        className={`w-12 min-h-12 grid place-items-center rounded-xl border cursor-pointer transition-colors ${
          excludeMine ? 'bg-[#F59E0B]/15 border-[#F59E0B]/40 text-[#F59E0B]' : 'bg-[#0A0A0C] border-white/10 text-white/60 hover:text-white'
        }`}
      >
        {excludeMine ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}
