'use client';

import React from 'react';
import { ChevronDown, ChevronRight, Trophy } from 'lucide-react';
import { WeekCompetitionGroup } from '../types';
import { WaterfallCard } from './WaterfallCard';
import { ChannelLookupMap } from '../mapperHelper';

interface CompetitionAccordionProps {
  comp: WeekCompetitionGroup['competitions'][number];
  compKey: string;
  expanded: boolean;
  onToggle: (key: string) => void;
  channelLookup?: ChannelLookupMap;
  onOverrideSuccess?: () => void;
}

export function CompetitionAccordion({
  comp,
  compKey,
  expanded,
  onToggle,
  channelLookup,
  onOverrideSuccess,
}: CompetitionAccordionProps) {
  const total = comp.matches.length;
  const linked = comp.matches.filter((m) => m.status === 'LINKED' || Boolean(m.outcomeVideoId)).length;
  return (
    <div className="space-y-2.5">
      <button
        type="button"
        onClick={() => onToggle(compKey)}
        aria-expanded={expanded}
        className={`w-full min-h-12 text-left border rounded-xl px-4 py-2.5 transition cursor-pointer flex items-center justify-between ${
          expanded ? 'bg-[#1A1C22] border-[#DFFF00]/40' : 'bg-[#121316] border-white/10 hover:border-white/25'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0 pr-2">
          {expanded ? <ChevronDown className="w-4 h-4 text-[#DFFF00] shrink-0" /> : <ChevronRight className="w-4 h-4 text-white/45 shrink-0" />}
          <Trophy className="w-4 h-4 text-[#DFFF00] shrink-0" />
          <span className="text-xs sm:text-sm font-tech font-bold text-white uppercase tracking-wider truncate">{comp.competitionName}</span>
        </div>
        <span className="text-xs font-tech text-[#DFFF00] font-semibold shrink-0">{linked}/{total}</span>
      </button>
      {expanded && (
        <div className="space-y-2.5 pl-1 sm:pl-3">
          {comp.matches.map((wf) => (
            <WaterfallCard key={wf.matchId} waterfall={wf} channelLookup={channelLookup} onOverrideSuccess={onOverrideSuccess} />
          ))}
        </div>
      )}
    </div>
  );
}
