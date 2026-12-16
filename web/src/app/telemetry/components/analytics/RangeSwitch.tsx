import React from 'react';

export type AnalyticsRange = '24h' | '7d' | '30d' | 'all';

const OPTIONS: { id: AnalyticsRange; label: string }[] = [
  { id: '24h', label: '24h' },
  { id: '7d', label: '7d' },
  { id: '30d', label: '30d' },
  { id: 'all', label: 'All' },
];

export const RANGE_MS: Record<AnalyticsRange, number> = {
  '24h': 86_400_000,
  '7d': 7 * 86_400_000,
  '30d': 30 * 86_400_000,
  all: Infinity,
};

export function RangeSwitch({ value, onChange }: { value: AnalyticsRange; onChange: (r: AnalyticsRange) => void }) {
  return (
    <div role="tablist" aria-label="Time range" className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#0A0A0C] border border-white/10">
      {OPTIONS.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={value === o.id}
          onClick={() => onChange(o.id)}
          className={`min-h-10 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            value === o.id ? 'bg-[#DFFF00] text-black' : 'text-white/65 hover:text-white hover:bg-white/5'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
