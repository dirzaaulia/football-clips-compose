'use client';

import React from 'react';
import { MatchRecord } from '@/lib/database';
import { Play, Calendar } from 'lucide-react';
import GlassLogoBadge from '@/components/common/GlassLogoBadge';

function KnockoutTeamRow({
  name,
  crest,
  score,
  penalties,
  isWinner,
  isFinished,
}: {
  name: string;
  crest?: string | null;
  score?: number | null;
  penalties?: number | null;
  isWinner: boolean;
  isFinished: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between py-1.5 px-2.5 rounded-xl transition-colors ${
        isWinner ? 'bg-[#DFFF00]/10 font-bold border border-[#DFFF00]/25' : ''
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <GlassLogoBadge src={crest} alt={name} size={22} imageClassName="object-contain p-0.5" />
        <span className={`text-xs truncate ${isWinner ? 'text-white font-extrabold' : 'text-white/80'}`}>
          {name}
        </span>
      </div>
      <span
        className={`text-xs font-tech font-bold ml-2 ${
          isWinner ? 'text-[#DFFF00]' : isFinished ? 'text-white' : 'text-white/40'
        }`}
      >
        {score !== null && score !== undefined
          ? penalties != null
            ? `${score} (${penalties})`
            : score
          : '-'}
      </span>
    </div>
  );
}

export function KnockoutMatchCard({
  match,
  isFinal,
  onPlay,
}: {
  match: MatchRecord;
  isFinal: boolean;
  onPlay: (m: MatchRecord) => void;
}) {
  const hasHighlight = Boolean(match.highlight_video_id || match.backup_highlight_video_id);
  const isFinished = match.status === 'FINISHED';
  const isLive = ['IN_PLAY', 'PAUSED', 'LIVE'].includes(match.status);
  const hScore = match.home_score ?? 0;
  const aScore = match.away_score ?? 0;
  const hPen = match.home_penalties ?? 0;
  const aPen = match.away_penalties ?? 0;
  const homeWinner = isFinished && (hScore > aScore || (hScore === aScore && hPen > aPen));
  const awayWinner = isFinished && (aScore > hScore || (hScore === aScore && aPen > hPen));

  return (
    <div
      className={`relative flex flex-col p-3.5 rounded-2xl bg-[#1A1C22] border transition-all duration-200 ${
        isFinal
          ? 'border-[#DFFF00]/50 shadow-[0_0_20px_rgba(223,255,0,0.15)] bg-gradient-to-b from-[#1A1C22] to-[#121316]'
          : isLive
            ? 'border-[#FF2E4D]/50 shadow-[0_0_12px_rgba(255,46,77,0.15)]'
            : 'border-white/10 hover:border-[#DFFF00]/40 shadow-sm'
      }`}
    >
      <div className="flex items-center justify-between text-[10px] text-white/50 font-tech font-bold mb-2">
        <span className="flex items-center gap-1">
          <Calendar className="w-3 h-3 text-[#DFFF00]" />
          {match.utc_date
            ? new Date(match.utc_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
            : 'TBD'}
        </span>
        {isLive && (
          <span className="px-1.5 py-0.5 rounded bg-[#FF2E4D]/20 text-[#FF2E4D] border border-[#FF2E4D]/40 font-bold animate-pulse">
            LIVE {match.display_clock || ''}
          </span>
        )}
        {isFinished && (
          <span className="px-1.5 py-0.5 rounded bg-[#121316] text-white/60 border border-white/10">FT</span>
        )}
        {!isLive && !isFinished && (
          <span className="text-white/40">
            {match.utc_date ? new Date(match.utc_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Upcoming'}
          </span>
        )}
      </div>

      <div className="space-y-1">
        <KnockoutTeamRow
          name={match.home_team_name || match.home_team}
          crest={match.home_team_crest}
          score={match.home_score}
          penalties={match.home_penalties}
          isWinner={homeWinner}
          isFinished={isFinished}
        />
        <KnockoutTeamRow
          name={match.away_team_name || match.away_team}
          crest={match.away_team_crest}
          score={match.away_score}
          penalties={match.away_penalties}
          isWinner={awayWinner}
          isFinished={isFinished}
        />
      </div>

      {hasHighlight && (
        <button
          type="button"
          onClick={() => onPlay(match)}
          className="mt-2.5 w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-[11px] font-tech font-bold uppercase tracking-wider bg-[#DFFF00]/15 hover:bg-[#DFFF00] border border-[#DFFF00]/40 text-[#DFFF00] hover:text-[#0A0A0C] transition-all cursor-pointer shadow-sm"
        >
          <Play className="w-3 h-3 fill-current" />
          <span>Watch Highlights</span>
        </button>
      )}
    </div>
  );
}
