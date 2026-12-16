'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MatchRecord } from '@/lib/database';
import { PickerPopover } from '@/components/common/PickerPopover';
import AnalysisMatchList, { isLiveStatus, matchTitle } from './AnalysisMatchList';

interface AnalysisMatchBarProps {
  matches: MatchRecord[];
  selectedMatchId: string;
  onSelectMatch: (matchId: string) => void;
}

function StepButton({ dir, disabled, onClick }: { dir: 'prev' | 'next'; disabled: boolean; onClick: () => void }) {
  const Icon = dir === 'prev' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={dir === 'prev' ? 'Previous match' : 'Next match'}
      className="w-12 min-h-12 grid place-items-center rounded-xl bg-[#0A0A0C] border border-white/10 text-white/70 hover:text-white disabled:opacity-30 cursor-pointer shrink-0"
    >
      <Icon className="w-4 h-4" />
    </button>
  );
}

export default function AnalysisMatchBar({ matches, selectedMatchId, onSelectMatch }: AnalysisMatchBarProps) {
  if (!matches || matches.length === 0) return null;
  const idx = Math.max(0, matches.findIndex((m) => m.id === selectedMatchId));
  const current = matches[idx];
  const live = isLiveStatus(current.status);

  return (
    <div className="w-full bg-[#1A1C22] rounded-2xl border border-white/10 p-3 sm:p-4 shadow-xl space-y-3">
      <div className="flex items-center gap-2">
        <StepButton dir="prev" disabled={idx === 0} onClick={() => onSelectMatch(matches[idx - 1].id)} />
        <PickerPopover
          ariaLabel="Select match"
          trigger={
            <span className="flex items-center gap-2 min-w-0">
              {live && <span className="w-2 h-2 rounded-full bg-[#FF2E4D] animate-pulse shrink-0" aria-label="Live" />}
              <span className="text-sm font-bold text-white truncate">{matchTitle(current)}</span>
              <span className="font-scoreboard text-lg text-[#DFFF00] shrink-0">
                {current.home_score ?? 0}-{current.away_score ?? 0}
              </span>
            </span>
          }
        >
          {(close) => (
            <AnalysisMatchList
              matches={matches}
              selectedId={current.id}
              onPick={(id) => {
                onSelectMatch(id);
                close();
              }}
            />
          )}
        </PickerPopover>
        <StepButton dir="next" disabled={idx === matches.length - 1} onClick={() => onSelectMatch(matches[idx + 1].id)} />
      </div>
      <p className="px-1 text-xs text-white/55 truncate">
        {[current.competition_name, current.stage || current.round_name].filter(Boolean).join(' · ')}
      </p>
    </div>
  );
}
