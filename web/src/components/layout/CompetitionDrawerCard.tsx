'use client';

import React from 'react';
import { Check } from 'lucide-react';
import { Competition } from '@/hooks/useCompetitions';
import CompetitionLogo from '@/components/common/CompetitionLogo';

export function CompetitionCard({
  competition,
  isSelected,
  onSelect,
}: {
  competition: Competition;
  isSelected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      onClick={onSelect}
      className={`min-h-[48px] p-2.5 rounded-xl border flex items-center justify-between text-left transition-all cursor-pointer ${
        isSelected
          ? 'bg-[#DFFF00] text-[#0A0A0C] border-[#DFFF00] shadow-[0_0_12px_rgba(223,255,0,0.25)]'
          : 'bg-[#1A1C22] text-white/85 hover:text-white border-white/10 hover:border-white/20'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-6 h-6 relative shrink-0">
          <CompetitionLogo src={competition.logo} name={competition.name} />
        </div>
        <div className="flex flex-col min-w-0">
          <span className="font-tech font-bold text-xs uppercase tracking-wider truncate">
            {competition.shortName || competition.name}
          </span>
          {competition.countryCode && (
            <span className={`text-[10px] font-mono ${isSelected ? 'text-[#0A0A0C]/70' : 'text-white/40'}`}>
              {competition.countryCode}
            </span>
          )}
        </div>
      </div>
      {isSelected && <Check className="w-4 h-4 text-[#0A0A0C] shrink-0 ml-1 stroke-[3]" />}
    </button>
  );
}

export function CompetitionCategoryGrid({
  title,
  colorClass,
  icon,
  items,
  selectedComp,
  onSelect,
}: {
  title: string;
  colorClass: string;
  icon: React.ReactNode;
  items: Competition[];
  selectedComp: string;
  onSelect: (compId: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-2">
      <div className={`flex items-center gap-1.5 text-xs font-tech font-black uppercase tracking-wider ${colorClass}`}>
        {icon}
        <span>{title}</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {items.map((c) => (
          <CompetitionCard
            key={c.competitionId || c.name}
            competition={c}
            isSelected={selectedComp === c.competitionId}
            onSelect={() => onSelect(c.competitionId || '')}
          />
        ))}
      </div>
    </div>
  );
}
