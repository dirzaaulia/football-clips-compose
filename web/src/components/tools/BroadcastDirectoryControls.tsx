'use client';

import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import type { TierKind } from './BroadcastCard';

export interface CountryOption {
  code: string;
  name: string;
  tierKind: TierKind;
}

export interface TierCounts {
  local: number;
  regional: number;
  global: number;
  total: number;
}

const COUNTRY_ALIASES: Record<string, string[]> = {
  GB: ['uk', 'united kingdom', 'england', 'britain', 'scotland', 'wales'],
  US: ['usa', 'america', 'united states'],
  AE: ['uae', 'dubai', 'abu dhabi'],
  KR: ['korea', 'south korea'],
  ID: ['indo', 'indonesia'],
};

function matchesCountryQuery(c: CountryOption, rawQuery: string): boolean {
  const q = rawQuery.toLowerCase().trim();
  if (!q) return true;
  if (c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)) return true;
  return (COUNTRY_ALIASES[c.code] || []).some((alias) => alias.includes(q));
}

function CountryOptionRow({ c, isSelected, onPick }: { c: CountryOption; isSelected: boolean; onPick: (code: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onPick(c.code)}
      className={`w-full px-3 py-2 flex items-center justify-between text-left font-tech text-xs hover:bg-white/10 transition-colors cursor-pointer ${
        isSelected ? 'bg-[#DFFF00]/15 text-[#DFFF00]' : 'text-white/85'
      }`}
    >
      <span className="flex items-center gap-2 truncate">
        <span className="font-mono text-[10px] opacity-70 w-6">{c.code}</span>
        <span className="truncate">{c.name}</span>
      </span>
      <span className="text-[10px] uppercase tracking-wider opacity-60 shrink-0">
        {c.tierKind === 'local' ? 'Local' : c.tierKind === 'regional' ? 'Regional' : 'Portal'}
      </span>
    </button>
  );
}

function CountryDropdownMenu(p: {
  filtered: CountryOption[];
  selectedCode: string;
  query: string;
  onQueryChange: (v: string) => void;
  onPick: (code: string) => void;
}) {
  return (
    <div className="absolute z-40 mt-1.5 w-full min-w-[260px] rounded-xl bg-[#121316] border border-white/15 shadow-2xl overflow-hidden">
      <div className="p-2 border-b border-white/10 flex items-center gap-2">
        <Search className="w-3.5 h-3.5 text-white/40 shrink-0" />
        <input
          type="text"
          autoFocus
          value={p.query}
          onChange={(e) => p.onQueryChange(e.target.value)}
          placeholder="Search country or code (e.g. UK, ID, JP)..."
          className="w-full bg-transparent text-xs text-white placeholder:text-white/40 focus:outline-none"
        />
        {p.query && (
          <button type="button" onClick={() => p.onQueryChange('')} aria-label="Clear country search" className="text-white/40 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
      <div className="max-h-60 overflow-y-auto divide-y divide-white/5">
        {p.filtered.length === 0 ? (
          <div className="p-3 text-center font-tech text-xs text-white/50">No matching territory found.</div>
        ) : (
          p.filtered.map((c) => <CountryOptionRow key={c.code} c={c} isSelected={c.code === p.selectedCode} onPick={p.onPick} />)
        )}
      </div>
    </div>
  );
}

function CountryCombobox(p: { countries: CountryOption[]; selectedCode: string; activeName: string; onSelect: (code: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const ref = useRef<HTMLDivElement | null>(null);
  const filtered = p.countries.filter((c) => matchesCountryQuery(c, query));

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  return (
    <div ref={ref} className="relative min-w-[220px] flex-1">
      <button
        type="button"
        data-testid="country-combobox-trigger"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#18191E] border border-white/15 hover:border-[#DFFF00]/50 text-left font-tech text-xs text-white transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2 truncate">
          <span className="px-1.5 py-0.5 rounded bg-white/10 font-mono text-[10px] font-bold text-[#DFFF00]">{p.selectedCode}</span>
          <span className="font-bold truncate">{p.activeName}</span>
        </span>
        <ChevronDown className="w-4 h-4 text-white/50 shrink-0" />
      </button>
      {open && (
        <CountryDropdownMenu
          filtered={filtered}
          selectedCode={p.selectedCode}
          query={query}
          onQueryChange={setQuery}
          onPick={(code) => { p.onSelect(code); setOpen(false); setQuery(''); }}
        />
      )}
    </div>
  );
}

function TierSummaryBanner({ counts }: { counts: TierCounts }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-tech text-white/70 bg-[#18191E] px-3 py-2 rounded-xl border border-white/10">
      <span>
        <strong className="text-emerald-400">{counts.local}</strong> Verified Local •{' '}
        <strong className="text-sky-300">{counts.regional}</strong> Regional Partner •{' '}
        <strong className="text-white/80">{counts.global}</strong> Global Portal
      </span>
      <span className="text-white/50">{counts.total} Territories Indexed</span>
    </div>
  );
}

export default function BroadcastDirectoryControls(props: {
  countries: CountryOption[];
  selectedCode: string;
  activeName: string;
  onSelectCountry: (code: string) => void;
  compFilter: string;
  onCompFilterChange: (val: string) => void;
  tierFilter: 'all' | 'local' | 'regional' | 'global';
  onTierFilterChange: (val: 'all' | 'local' | 'regional' | 'global') => void;
  carrierQuery: string;
  onCarrierQueryChange: (val: string) => void;
  competitions: Array<{ id: string; name: string }>;
  counts: TierCounts;
}) {
  return (
    <div className="space-y-3">
      <TierSummaryBanner counts={props.counts} />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <CountryCombobox countries={props.countries} selectedCode={props.selectedCode} activeName={props.activeName} onSelect={props.onSelectCountry} />
        <select aria-label="Filter by competition" value={props.compFilter} onChange={(e) => props.onCompFilterChange(e.target.value)} className="px-3 py-2 rounded-xl bg-[#18191E] border border-white/15 font-tech text-xs text-white focus:outline-none focus:border-[#DFFF00]">
          <option value="ALL">All Competitions ({props.competitions.length})</option>
          {props.competitions.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.id})</option>)}
        </select>
        <select aria-label="Filter by rights tier" value={props.tierFilter} onChange={(e) => props.onTierFilterChange(e.target.value as 'all' | 'local' | 'regional' | 'global')} className="px-3 py-2 rounded-xl bg-[#18191E] border border-white/15 font-tech text-xs text-white focus:outline-none focus:border-[#DFFF00]">
          <option value="all">All Rights Tiers</option>
          <option value="local">Verified Local Only</option>
          <option value="regional">Regional Partners</option>
          <option value="global">Global Portals / D2C</option>
        </select>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
          <input type="text" value={props.carrierQuery} onChange={(e) => props.onCarrierQueryChange(e.target.value)} placeholder="Filter carrier (e.g. Vidio, DAZN)..." className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#18191E] border border-white/15 font-tech text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-[#DFFF00]" />
        </div>
      </div>
    </div>
  );
}
