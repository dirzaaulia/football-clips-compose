import React from 'react';
import { Activity, Bug, DollarSign, MapPin, Route } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export type AnalyticsSection = 'overview' | 'sessions' | 'revenue' | 'health' | 'devices';

const SECTIONS: { id: AnalyticsSection; label: string; icon: LucideIcon }[] = [
  { id: 'overview', label: 'Overview', icon: Activity },
  { id: 'sessions', label: 'Sessions', icon: Route },
  { id: 'revenue', label: 'Revenue', icon: DollarSign },
  { id: 'health', label: 'Health', icon: Bug },
  { id: 'devices', label: 'Devices', icon: MapPin },
];

export function AnalyticsSectionNav({ value, onChange }: { value: AnalyticsSection; onChange: (s: AnalyticsSection) => void }) {
  return (
    <nav role="tablist" aria-label="Analytics sections" className="grid grid-cols-5 gap-1 p-1 rounded-2xl bg-[#121316] border border-white/10">
      {SECTIONS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={value === id}
          onClick={() => onChange(id)}
          className={`min-h-12 rounded-xl flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 text-xs font-semibold transition-colors cursor-pointer ${
            value === id ? 'bg-[#DFFF00]/10 text-[#DFFF00] border border-[#DFFF00]/30' : 'text-white/60 hover:text-white border border-transparent'
          }`}
        >
          <Icon className="w-4 h-4" aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
