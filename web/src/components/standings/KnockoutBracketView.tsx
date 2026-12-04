'use client';

import React from 'react';
import { MatchRecord } from '@/lib/database';
import { Trophy, Award } from 'lucide-react';
import { useVideoPlayer } from '@/hooks/useVideoPlayer';
import { KnockoutMatchCard } from './KnockoutMatchCard';

interface KnockoutBracketViewProps {
  matches: MatchRecord[];
  competitionName: string;
}

const ROUND_ORDER = [
  'round of 32',
  'fourth round',
  'knockout round playoffs',
  'round of 16',
  'cup round',
  'quarterfinals',
  'quarter-finals',
  'semifinals',
  'semi-finals',
  'final',
];

function getRoundWeight(roundName?: string | null): number {
  if (!roundName) return 50;
  const lower = roundName.toLowerCase().trim();
  for (let i = 0; i < ROUND_ORDER.length; i++) {
    if (lower.includes(ROUND_ORDER[i])) return i + 1;
  }
  return 50;
}

function formatRoundDisplay(roundName?: string | null): string {
  if (!roundName) return 'Knockout Round';
  const lower = roundName.toLowerCase();
  if (lower.includes('final') && !lower.includes('semi') && !lower.includes('quarter')) return 'Final';
  if (lower.includes('semi')) return 'Semi-finals';
  if (lower.includes('quarter')) return 'Quarter-finals';
  if (lower.includes('round of 16') || lower.includes('cup round')) return 'Round of 16';
  if (lower.includes('playoff')) return 'Knockout Play-offs';
  return roundName;
}

function KnockoutRoundColumn({
  roundTitle,
  roundMatches,
  isCompactGrid,
  onPlay,
}: {
  roundTitle: string;
  roundMatches: MatchRecord[];
  isCompactGrid: boolean;
  onPlay: (m: MatchRecord) => void;
}) {
  const isFinal = roundTitle.toLowerCase() === 'final';
  return (
    <div key={roundTitle} className={isCompactGrid ? 'flex flex-col' : 'flex flex-col min-w-[260px] sm:min-w-[300px]'}>
      <div className="flex items-center gap-2 pb-3 mb-4 border-b border-white/10">
        {isFinal ? <Award className="w-4 h-4 text-[#DFFF00] shrink-0" /> : <Trophy className="w-4 h-4 text-[#DFFF00] shrink-0" />}
        <span className={`font-scoreboard text-lg uppercase tracking-wider ${isFinal ? 'text-[#DFFF00]' : 'text-white'}`}>
          {roundTitle}
        </span>
        <span className="text-[10px] font-tech font-bold px-2.5 py-0.5 rounded-full bg-[#121316] text-white/60 border border-white/10 ml-auto">
          {roundMatches.length} {roundMatches.length === 1 ? 'Match' : 'Ties'}
        </span>
      </div>
      <div className={isCompactGrid ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4' : 'flex-1 flex flex-col justify-around gap-4'}>
        {roundMatches.map((m) => (
          <KnockoutMatchCard key={m.id} match={m} isFinal={isFinal} onPlay={onPlay} />
        ))}
      </div>
    </div>
  );
}

export default function KnockoutBracketView({ matches, competitionName }: KnockoutBracketViewProps) {
  const { playVideo } = useVideoPlayer();
  const knockoutMatches = matches.filter((m) => !(m.round_name || '').toLowerCase().includes('league phase'));

  const roundsMap = new Map<string, MatchRecord[]>();
  for (const m of knockoutMatches) {
    const label = formatRoundDisplay(m.round_name);
    if (!roundsMap.has(label)) roundsMap.set(label, []);
    roundsMap.get(label)!.push(m);
  }

  const sortedRounds = Array.from(roundsMap.entries()).sort((a, b) => getRoundWeight(a[0]) - getRoundWeight(b[0]));

  if (knockoutMatches.length === 0) {
    return (
      <div className="py-16 text-center text-white/60 bg-[#1A1C22] border border-white/10 rounded-2xl p-6">
        <Trophy className="w-12 h-12 text-[#DFFF00]/50 mx-auto mb-3" />
        <h3 className="font-scoreboard text-xl uppercase tracking-wider text-white">Knockout Stage Pending</h3>
        <p className="text-xs text-white/50 font-tech mt-1 max-w-md mx-auto">
          Knockout fixtures will populate once qualified clubs are drawn for {competitionName}.
        </p>
      </div>
    );
  }

  const isCompactGrid = sortedRounds.length <= 2;

  return (
    <div className={`w-full pb-6 pt-2 ${isCompactGrid ? '' : 'overflow-x-auto'}`}>
      <div className={isCompactGrid ? 'grid grid-cols-1 gap-6' : 'flex items-stretch gap-6 sm:gap-8 min-w-max px-1'}>
        {sortedRounds.map(([roundTitle, roundMatches]) => (
          <KnockoutRoundColumn
            key={roundTitle}
            roundTitle={roundTitle}
            roundMatches={roundMatches}
            isCompactGrid={isCompactGrid}
            onPlay={playVideo}
          />
        ))}
      </div>
    </div>
  );
}
