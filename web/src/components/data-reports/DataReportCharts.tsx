import React from 'react';
import type { DataReportBarItem, DataReportSplitItem } from '@/lib/data-reports';

function BarRow({ item, safeMax, color }: { item: DataReportBarItem; safeMax: number; color: string }) {
  const pct = Math.max(2, Math.min(100, (item.value / safeMax) * 100));
  return (
    <div className="space-y-1" role="listitem">
      <div className="flex items-center justify-between gap-3 text-xs font-tech">
        <span className="text-white font-semibold truncate">{item.label}</span>
        <span className="text-[#DFFF00] font-bold shrink-0">
          {item.displayValue}
          {item.secondary ? <span className="text-[#A1A1AA] font-normal ml-1.5">({item.secondary})</span> : null}
        </span>
      </div>
      <div className="w-full h-2.5 rounded-full bg-white/5 overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

export function HorizontalBarChart({
  title, unit, max, color = '#DFFF00', items,
}: { title: string; unit: string; max?: number; color?: string; items: DataReportBarItem[] }) {
  const safeMax = max && max > 0 ? max : Math.max(...items.map((i) => i.value), 1);
  return (
    <figure className="rounded-2xl bg-[#121316] border border-white/10 p-5 sm:p-6 space-y-4">
      <figcaption className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-bold text-white font-tech">{title}</span>
        <span className="text-xs text-[#A1A1AA] font-tech uppercase tracking-wider">{unit}</span>
      </figcaption>
      <div className="space-y-3" role="list" aria-label={title}>
        {items.map((item) => <BarRow key={item.label} item={item} safeMax={safeMax} color={color} />)}
      </div>
    </figure>
  );
}

function SplitBarRow({ row }: { row: DataReportSplitItem }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs font-tech">
        <span className="text-white font-semibold">{row.label}</span>
        <span className="text-[#A1A1AA]">{row.segments.map((s) => `${s.value}%`).join(' / ')}</span>
      </div>
      <div className="w-full h-4 rounded-lg overflow-hidden flex bg-white/5">
        {row.segments.map((seg) => (
          <div key={seg.label} className="h-full" style={{ width: `${seg.value}%`, backgroundColor: seg.color }} title={`${seg.label}: ${seg.value}%`} />
        ))}
      </div>
    </div>
  );
}

export function StackedSplitBarChart({ title, items }: { title: string; items: DataReportSplitItem[] }) {
  const legend = items[0]?.segments ?? [];
  return (
    <figure className="rounded-2xl bg-[#121316] border border-white/10 p-5 sm:p-6 space-y-4">
      <figcaption className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-bold text-white font-tech">{title}</span>
        <div className="flex flex-wrap items-center gap-3 text-xs font-tech text-[#A1A1AA]">
          {legend.map((seg) => (
            <span key={seg.label} className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: seg.color }} />
              {seg.label}
            </span>
          ))}
        </div>
      </figcaption>
      <div className="space-y-3.5">
        {items.map((row) => <SplitBarRow key={row.label} row={row} />)}
      </div>
    </figure>
  );
}
