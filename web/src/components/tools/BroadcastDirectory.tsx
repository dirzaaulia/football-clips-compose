'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Tv } from 'lucide-react';
import { detectUserCountryCode } from '@/lib/broadcast';
import BroadcastCard, { resolveTierKind, type BroadcasterRight } from './BroadcastCard';
import BroadcastDirectoryControls, { type CountryOption, type TierCounts } from './BroadcastDirectoryControls';

interface CountryDirectory {
  name: string;
  rights: Record<string, BroadcasterRight>;
}

const COMP_NAMES: Record<string, string> = {
  PL: 'Premier League',
  PD: 'La Liga EA Sports',
  SA: 'Serie A Enilive',
  BL1: 'Bundesliga',
  FL1: 'Ligue 1 McDonald’s',
  CL: 'UEFA Champions League',
  EL: 'UEFA Europa League',
  ECL: 'UEFA Conference League',
  FAC: 'Emirates FA Cup',
  EFL: 'Carabao Cup',
  CDR: 'Copa del Rey',
  DFB: 'DFB-Pokal',
  CIT: 'Coppa Italia',
  SPL: 'Saudi Pro League',
  MLS: 'Major League Soccer',
  DED: 'Eredivisie',
  PPL: 'Liga Portugal',
};

function summarizeCountryTier(rights: Record<string, BroadcasterRight>) {
  const kinds = Object.values(rights || {}).map((r) => resolveTierKind(r.tier));
  if (kinds.includes('local')) return 'local' as const;
  if (kinds.includes('regional')) return 'regional' as const;
  return 'global' as const;
}

function summarizeDirectory(directory: Record<string, CountryDirectory>) {
  const countries: CountryOption[] = [];
  const counts: TierCounts = { local: 0, regional: 0, global: 0, total: 0 };
  for (const [code, data] of Object.entries(directory)) {
    const tierKind = summarizeCountryTier(data.rights || {});
    countries.push({ code, name: data.name || code, tierKind });
    counts.total += 1;
    counts[tierKind] += 1;
  }
  countries.sort((a, b) => a.name.localeCompare(b.name));
  return { countries, counts };
}

function BroadcastDirectoryGrid({
  isLoading,
  activeName,
  items,
}: {
  isLoading: boolean;
  activeName: string;
  items: Array<{ compId: string; compName: string; right: BroadcasterRight }>;
}) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-28 rounded-xl bg-white/5 animate-pulse" />
        ))}
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <div className="py-10 text-center rounded-xl bg-[#18191E] border border-white/5 font-tech text-xs text-white/60">
        No broadcasters match the active filters in {activeName}.
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
      {items.map(({ compId, compName, right }) => (
        <BroadcastCard key={compId} compId={compId} compName={compName} right={right} />
      ))}
    </div>
  );
}

export default function BroadcastDirectory() {
  const [directory, setDirectory] = useState<Record<string, CountryDirectory>>({});
  const [selectedCode, setSelectedCode] = useState('ID');
  const [compFilter, setCompFilter] = useState('ALL');
  const [tierFilter, setTierFilter] = useState<'all' | 'local' | 'regional' | 'global'>('all');
  const [carrierQuery, setCarrierQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetch('/broadcast_directory.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        setSelectedCode(detectUserCountryCode());
        if (json) setDirectory(json.countries || json);
      })
      .catch((err) => console.warn('Failed to load broadcast directory:', err))
      .finally(() => setIsLoading(false));
  }, []);

  const { countries, counts } = useMemo(() => summarizeDirectory(directory), [directory]);
  const activeCountry = useMemo(
    () => directory[selectedCode] || directory.US || { name: 'Global', rights: {} },
    [directory, selectedCode],
  );
  const visibleRights = useMemo(() => {
    const q = carrierQuery.trim().toLowerCase();
    return Object.entries(activeCountry.rights || {})
      .map(([compId, right]) => ({ compId, compName: COMP_NAMES[compId] || compId, right }))
      .filter(({ compId, compName, right }) => {
        if (compFilter !== 'ALL' && compId !== compFilter) return false;
        const kind = resolveTierKind(right.tier);
        if (tierFilter === 'local' && kind !== 'local') return false;
        if (tierFilter === 'regional' && kind !== 'regional') return false;
        if (tierFilter === 'global' && kind !== 'global' && kind !== 'official_d2c') return false;
        return !q || right.broadcaster_name.toLowerCase().includes(q) || compName.toLowerCase().includes(q);
      });
  }, [activeCountry, compFilter, tierFilter, carrierQuery]);

  const compOptions = useMemo(() => Object.entries(COMP_NAMES).map(([id, name]) => ({ id, name })), []);

  return (
    <div className="rounded-2xl bg-[#121316] border border-white/10 p-4 sm:p-5 space-y-4 shadow-xl">
      <div className="flex items-center gap-2.5">
        <div className="p-2 rounded-xl bg-[#DFFF00]/10 border border-[#DFFF00]/30 text-[#DFFF00]">
          <Tv className="w-4 h-4" />
        </div>
        <div>
          <h2 className="font-scoreboard text-lg sm:text-xl text-white tracking-wide uppercase">
            Global Broadcast Directory
          </h2>
          <p className="font-tech text-[11px] text-white/55">
            Honest 3-tier rights classification for {activeCountry.name} ({selectedCode}) across 17 competitions
          </p>
        </div>
      </div>
      <BroadcastDirectoryControls
        countries={countries}
        selectedCode={selectedCode}
        activeName={activeCountry.name}
        onSelectCountry={setSelectedCode}
        compFilter={compFilter}
        onCompFilterChange={setCompFilter}
        tierFilter={tierFilter}
        onTierFilterChange={setTierFilter}
        carrierQuery={carrierQuery}
        onCarrierQueryChange={setCarrierQuery}
        competitions={compOptions}
        counts={counts}
      />
      <BroadcastDirectoryGrid isLoading={isLoading} activeName={activeCountry.name} items={visibleRights} />
    </div>
  );
}
