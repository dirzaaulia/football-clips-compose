import React from 'react';
import { SectionCard } from './SectionCard';

interface BarRow {
  label: string;
  count: number;
}

function Bars({ rows, tone }: { rows: BarRow[]; tone: string }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  if (rows.length === 0) return <p className="text-xs text-white/50">No data in this range.</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="space-y-1">
          <div className="flex justify-between text-xs">
            <span className="text-white/85 truncate">{r.label}</span>
            <span className="text-white/60 shrink-0">{r.count.toLocaleString()}</span>
          </div>
          <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
            <div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.max(4, (r.count / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function OverviewBreakdown({ markets, versions }: { markets: BarRow[]; versions: BarRow[] }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <SectionCard title="Top markets" subtitle="Sessions by country">
        <Bars rows={markets} tone="bg-[#DFFF00]" />
      </SectionCard>
      <SectionCard title="App versions" subtitle="Sessions by version">
        <Bars rows={versions} tone="bg-[#38BDF8]" />
      </SectionCard>
    </div>
  );
}
