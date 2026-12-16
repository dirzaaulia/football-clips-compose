'use client';

import React, { useState } from 'react';
import { Globe } from 'lucide-react';
import { CumulativeAvailability } from '../types';

export interface MarketItem {
  code: string;
  name: string;
  region: 'Europe' | 'Americas' | 'Asia & ME' | 'Africa & Oceania';
}

export const REGIONAL_MARKET_ITEMS: MarketItem[] = [
  { code: 'GB', name: 'UK', region: 'Europe' },
  { code: 'ES', name: 'Spain', region: 'Europe' },
  { code: 'DE', name: 'Germany', region: 'Europe' },
  { code: 'IT', name: 'Italy', region: 'Europe' },
  { code: 'FR', name: 'France', region: 'Europe' },
  { code: 'PT', name: 'Portugal', region: 'Europe' },
  { code: 'NL', name: 'Netherlands', region: 'Europe' },
  { code: 'TR', name: 'Turkey', region: 'Europe' },
  { code: 'BE', name: 'Belgium', region: 'Europe' },
  { code: 'AT', name: 'Austria', region: 'Europe' },
  { code: 'CH', name: 'Switzerland', region: 'Europe' },
  { code: 'PL', name: 'Poland', region: 'Europe' },
  { code: 'SE', name: 'Sweden', region: 'Europe' },
  { code: 'NO', name: 'Norway', region: 'Europe' },
  { code: 'DK', name: 'Denmark', region: 'Europe' },
  { code: 'GR', name: 'Greece', region: 'Europe' },
  { code: 'CZ', name: 'Czechia', region: 'Europe' },
  { code: 'RO', name: 'Romania', region: 'Europe' },
  { code: 'HR', name: 'Croatia', region: 'Europe' },
  { code: 'RS', name: 'Serbia', region: 'Europe' },
  { code: 'UA', name: 'Ukraine', region: 'Europe' },
  { code: 'BG', name: 'Bulgaria', region: 'Europe' },
  { code: 'US', name: 'USA', region: 'Americas' },
  { code: 'BR', name: 'Brazil', region: 'Americas' },
  { code: 'AR', name: 'Argentina', region: 'Americas' },
  { code: 'MX', name: 'Mexico', region: 'Americas' },
  { code: 'CO', name: 'Colombia', region: 'Americas' },
  { code: 'CA', name: 'Canada', region: 'Americas' },
  { code: 'CL', name: 'Chile', region: 'Americas' },
  { code: 'ID', name: 'Indonesia', region: 'Asia & ME' },
  { code: 'SA', name: 'Saudi Arabia', region: 'Asia & ME' },
  { code: 'JP', name: 'Japan', region: 'Asia & ME' },
  { code: 'KR', name: 'South Korea', region: 'Asia & ME' },
  { code: 'IN', name: 'India', region: 'Asia & ME' },
  { code: 'KZ', name: 'Kazakhstan', region: 'Asia & ME' },
  { code: 'AU', name: 'Australia', region: 'Africa & Oceania' },
  { code: 'NG', name: 'Nigeria', region: 'Africa & Oceania' },
  { code: 'EG', name: 'Egypt', region: 'Africa & Oceania' },
  { code: 'MA', name: 'Morocco', region: 'Africa & Oceania' },
  { code: 'ZA', name: 'South Africa', region: 'Africa & Oceania' },
];

type MarketStatus = 'PRIMARY' | 'BACKUP' | 'BLOCKED';
type RegionFilter = 'ISSUES' | 'ALL' | 'Europe' | 'Americas' | 'Asia & ME' | 'Africa & Oceania';

interface RegionalDeckProps {
  coveredMarkets: string[];
  availability?: CumulativeAvailability;
}

function resolveMarketStatus(
  code: string,
  coveredSet: Set<string>,
  availability?: CumulativeAvailability,
): MarketStatus {
  const primary = availability?.videoBreakdowns.find((v) => v.role === 'PRIMARY');
  if (!primary) return coveredSet.has(code) ? 'PRIMARY' : 'BLOCKED';
  const primaryCovered = primary.targetMarketsCovered.includes(code);
  if (primaryCovered) return 'PRIMARY';
  if (coveredSet.has(code)) return 'BACKUP';
  return 'BLOCKED';
}

export function RegionalTargetMarketsDeck({ coveredMarkets, availability }: RegionalDeckProps) {
  const coveredSet = new Set(coveredMarkets.map((m) => m.toUpperCase()));
  const enriched = REGIONAL_MARKET_ITEMS.map((m) => ({
    ...m,
    status: resolveMarketStatus(m.code, coveredSet, availability),
  }));

  const blockedCount = enriched.filter((m) => m.status === 'BLOCKED').length;
  const backupCount = enriched.filter((m) => m.status === 'BACKUP').length;
  const isCleanUniversal = blockedCount === 0 && backupCount === 0;

  const [showUniversalGrid, setShowUniversalGrid] = useState(false);
  const [activeFilter, setActiveFilter] = useState<RegionFilter>(
    blockedCount > 0 || backupCount > 0 ? 'ISSUES' : 'ALL',
  );

  if (isCleanUniversal && !showUniversalGrid) {
    return (
      <div className="p-3 rounded-xl bg-[#DFFF00]/10 border border-[#DFFF00]/25 flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-[#DFFF00] font-medium">
          <Globe className="w-3.5 h-3.5 shrink-0" />
          <span>All 40 Priority Markets &amp; 249/249 Global Regions Unrestricted (0 blocked)</span>
        </div>
        <button
          type="button"
          onClick={() => setShowUniversalGrid(true)}
          className="px-2.5 py-1 rounded-md border border-white/10 bg-[#121316] text-white font-mono text-xs hover:bg-white/10 transition shrink-0"
        >
          Inspect 40 Markets
        </button>
      </div>
    );
  }

  const tabs: { key: RegionFilter; label: string }[] = [
    ...(blockedCount > 0 || backupCount > 0
      ? [{ key: 'ISSUES' as RegionFilter, label: `Attention (${blockedCount + backupCount})` }]
      : []),
    { key: 'ALL', label: `All (${enriched.length})` },
    { key: 'Europe', label: 'Europe' },
    { key: 'Americas', label: 'Americas' },
    { key: 'Asia & ME', label: 'Asia & ME' },
    { key: 'Africa & Oceania', label: 'Africa & Oceania' },
  ];

  const visible = enriched.filter((m) => {
    if (activeFilter === 'ISSUES') return m.status === 'BLOCKED' || m.status === 'BACKUP';
    if (activeFilter === 'ALL') return true;
    return m.region === activeFilter;
  });

  return (
    <div className="p-3.5 rounded-xl bg-[#0A0A0C]/70 border border-white/10 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-mono font-bold text-white">
          <Globe className="w-3.5 h-3.5 text-[#DFFF00]" />
          <span>REGIONAL RIGHTS MATRIX</span>
          <span className="text-white/60 font-normal">
            ({enriched.length - blockedCount}/{enriched.length} priority covered)
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono text-white/60">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#DFFF00]" />Primary
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#38BDF8]" />Backup
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#FF2E4D]" />Blocked
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveFilter(t.key)}
            className={`px-2.5 py-1 rounded-md text-xs font-mono transition border ${
              activeFilter === t.key
                ? 'bg-[#DFFF00]/12 text-[#DFFF00] border-[#DFFF00]/35 font-bold'
                : 'bg-[#121316] text-white/60 border-white/10 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
        {isCleanUniversal && (
          <button
            type="button"
            onClick={() => setShowUniversalGrid(false)}
            className="ml-auto px-2 py-1 rounded-md text-xs font-mono text-white/60 hover:text-white"
          >
            Collapse
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-1.5">
        {visible.map((m) => {
          const cardCls = m.status === 'PRIMARY'
            ? 'border-white/10 bg-[#121316]/70 text-white'
            : m.status === 'BACKUP'
            ? 'border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]'
            : 'border-[#FF2E4D]/40 bg-[#FF2E4D]/30 text-[#FF2E4D]';
          const dotCls = m.status === 'PRIMARY'
            ? 'bg-[#DFFF00]'
            : m.status === 'BACKUP'
            ? 'bg-[#38BDF8]'
            : 'bg-[#FF2E4D]';
          const badge = m.status === 'BACKUP' ? 'BKP' : m.status === 'BLOCKED' ? 'BLK' : '';

          return (
            <div
              key={m.code}
              title={`${m.name} (${m.code}) — ${m.status}`}
              className={`px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-1.5 text-xs ${cardCls}`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span className={`w-2 h-2 rounded-full shrink-0 ${dotCls}`} />
                <span className="font-mono font-bold">{m.code}</span>
                <span className="truncate text-white/60 text-xs">{m.name}</span>
              </div>
              {badge && <span className="font-mono text-xs font-bold shrink-0">{badge}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
