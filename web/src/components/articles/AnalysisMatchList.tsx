'use client';

import React from 'react';
import { Check } from 'lucide-react';
import { MatchRecord } from '@/lib/database';

export function isLiveStatus(status: string | undefined): boolean {
  return status === 'IN_PLAY' || status === 'PAUSED' || status === 'LIVE';
}

export function matchTitle(m: MatchRecord): string {
  return `${m.home_team_name || m.home_team} vs ${m.away_team_name || m.away_team}`;
}

function formatKickoff(iso: string | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

interface AnalysisMatchListProps {
  matches: MatchRecord[];
  selectedId: string;
  onPick: (id: string) => void;
}

function groupByCompetition(matches: MatchRecord[]): [string, MatchRecord[]][] {
  const groups = new Map<string, MatchRecord[]>();
  for (const m of matches) {
    const key = m.competition_name || 'Matches';
    groups.set(key, [...(groups.get(key) || []), m]);
  }
  return Array.from(groups.entries());
}

function MatchRow({ m, active, onPick }: { m: MatchRecord; active: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={active}
      onClick={onPick}
      className={`w-full min-h-12 flex items-center gap-3 px-3 rounded-xl text-left transition-colors cursor-pointer ${
        active ? 'bg-[#DFFF00]/10' : 'hover:bg-white/5'
      }`}
    >
      {isLiveStatus(m.status) && <span className="w-2 h-2 rounded-full bg-[#FF2E4D] animate-pulse shrink-0" aria-label="Live" />}
      <span className="min-w-0 flex-1 text-sm text-white truncate">{matchTitle(m)}</span>
      <span className="font-scoreboard text-base text-white shrink-0">{m.home_score ?? 0}-{m.away_score ?? 0}</span>
      <span className="text-xs text-white/50 w-14 text-right shrink-0">{formatKickoff(m.utc_date)}</span>
      {active && <Check className="w-4 h-4 text-[#DFFF00] shrink-0" />}
    </button>
  );
}

export default function AnalysisMatchList({ matches, selectedId, onPick }: AnalysisMatchListProps) {
  return (
    <div className="space-y-2">
      {groupByCompetition(matches).map(([competition, list]) => (
        <div key={competition}>
          <p className="px-3 py-1 text-xs font-bold uppercase tracking-wider text-white/50">{competition}</p>
          {list.map((m) => (
            <MatchRow key={m.id} m={m} active={m.id === selectedId} onPick={() => onPick(m.id)} />
          ))}
        </div>
      ))}
    </div>
  );
}
