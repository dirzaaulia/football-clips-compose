'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Award, Vote } from 'lucide-react';
import {
  emptyPollSummary,
  fetchMatchPoll,
  MatchPollSummaryDto,
  submitMatchMotmVote,
  submitMatchPollVote,
} from '@/lib/poll-client';
import { PlayerRatingDto } from '@/lib/tactics-client';

interface MatchFanPollCardProps {
  matchId: string;
  homeName: string;
  awayName: string;
  playerRatings?: PlayerRatingDto[];
}

function applyOptimisticOutcome(prev: MatchPollSummaryDto, choice: 'home' | 'draw' | 'away'): MatchPollSummaryDto {
  const h = prev.home_votes + (choice === 'home' ? 1 : 0);
  const d = prev.draw_votes + (choice === 'draw' ? 1 : 0);
  const a = prev.away_votes + (choice === 'away' ? 1 : 0);
  const t = Math.max(1, h + d + a);
  return {
    ...prev,
    home_votes: h,
    draw_votes: d,
    away_votes: a,
    total_votes: h + d + a,
    home_pct: Math.round((h * 1000) / t) / 10,
    draw_pct: Math.round((d * 1000) / t) / 10,
    away_pct: Math.round((a * 1000) / t) / 10,
    user_vote: choice,
  };
}

export default function MatchFanPollCard({
  matchId,
  homeName,
  awayName,
  playerRatings = [],
}: MatchFanPollCardProps) {
  const numericId = Number(matchId) || 0;
  const [poll, setPoll] = useState<MatchPollSummaryDto>(() => emptyPollSummary(numericId));
  const [localVote, setLocalVote] = useState<string | null>(null);
  const [localMotm, setLocalMotm] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pollError, setPollError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchMatchPoll(matchId).then((res) => {
      if (!active) return;
      const storedVote = localStorage.getItem(`fc_poll_vote_${matchId}`);
      const storedMotm = localStorage.getItem(`fc_motm_vote_${matchId}`);
      if (res) {
        setPoll(res);
        setLocalVote(res.user_vote || storedVote);
        setLocalMotm(res.user_motm_player_id || storedMotm);
      } else {
        if (storedVote) setLocalVote(storedVote);
        if (storedMotm) setLocalMotm(storedMotm);
      }
    });
    return () => { active = false; };
  }, [matchId]);

  const motmOptions = useMemo(() => {
    const byId = new Map<string, { player_id: string; player_name: string; votes: number; pct: number }>();
    for (const c of poll.motm_candidates) byId.set(c.player_id, { ...c });
    for (const p of playerRatings.slice(0, 6)) {
      if (!byId.has(p.id)) byId.set(p.id, { player_id: p.id, player_name: p.name, votes: 0, pct: 0 });
    }
    return Array.from(byId.values()).slice(0, 6);
  }, [poll.motm_candidates, playerRatings]);

  const activeVote = poll.user_vote || localVote;
  const activeMotm = poll.user_motm_player_id || localMotm;

  const handleVoteOutcome = async (choice: 'home' | 'draw' | 'away') => {
    if (activeVote || isSubmitting) return;
    const prevPoll = poll;
    const prevVote = localVote;
    setPollError(null);
    setIsSubmitting(true);
    setLocalVote(choice);
    setPoll(applyOptimisticOutcome(prevPoll, choice));

    const remote = await submitMatchPollVote(matchId, choice);
    if (remote) {
      localStorage.setItem(`fc_poll_vote_${matchId}`, choice);
      setPoll(remote);
    } else {
      localStorage.removeItem(`fc_poll_vote_${matchId}`);
      setLocalVote(prevVote);
      setPoll(prevPoll);
      setPollError('Could not submit your match vote right now. Please try again.');
    }
    setIsSubmitting(false);
  };

  const handleVoteMotm = async (playerId: string, playerName: string) => {
    if (activeMotm || isSubmitting) return;
    const prevPoll = poll;
    const prevMotm = localMotm;
    setPollError(null);
    setIsSubmitting(true);
    setLocalMotm(playerId);

    const remote = await submitMatchMotmVote(matchId, playerId, playerName);
    if (remote) {
      localStorage.setItem(`fc_motm_vote_${matchId}`, playerId);
      setPoll(remote);
    } else {
      localStorage.removeItem(`fc_motm_vote_${matchId}`);
      setLocalMotm(prevMotm);
      setPoll(prevPoll);
      setPollError('Could not save your MOTM selection right now. Please try again.');
    }
    setIsSubmitting(false);
  };

  const options: ReadonlyArray<{ key: 'home' | 'draw' | 'away'; label: string; pct: number }> = [
    { key: 'home', label: homeName.split(' ')[0], pct: poll.home_pct },
    { key: 'draw', label: 'Draw', pct: poll.draw_pct },
    { key: 'away', label: awayName.split(' ')[0], pct: poll.away_pct },
  ];

  return (
    <section className="rounded-2xl bg-[#121316] border border-white/10 p-4 sm:p-5 space-y-4 font-tech shadow-xl">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Vote className="w-4 h-4 text-[#DFFF00]" />
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">Fan Match Poll</h3>
        </div>
        <span className="text-[11px] font-mono text-white/50">{poll.total_votes} votes</span>
      </div>

      {pollError && (
        <div role="alert" className="flex items-center gap-2 rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{pollError}</span>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        {options.map((opt) => {
          const picked = activeVote === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              disabled={Boolean(activeVote) || isSubmitting}
              onClick={() => handleVoteOutcome(opt.key)}
              className={`relative overflow-hidden rounded-xl border px-3 py-2.5 text-left transition cursor-pointer disabled:cursor-default ${
                picked ? 'border-[#DFFF00] bg-[#DFFF00]/10' : 'border-white/10 bg-[#0A0A0C] hover:border-white/25'
              }`}
            >
              <span className="text-xs font-bold text-white block truncate">{opt.label}</span>
              <span className="text-[11px] font-mono font-black text-[#DFFF00]">
                {activeVote || poll.total_votes > 0 ? `${opt.pct.toFixed(0)}%` : 'Vote'}
              </span>
            </button>
          );
        })}
      </div>

      {motmOptions.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-white/10">
          <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-white/75">
            <Award className="w-3.5 h-3.5 text-[#DFFF00]" />
            <span>Man of the Match Vote</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {motmOptions.map((c) => {
              const chosen = activeMotm === c.player_id;
              return (
                <button
                  key={c.player_id}
                  type="button"
                  disabled={Boolean(activeMotm) || isSubmitting}
                  onClick={() => handleVoteMotm(c.player_id, c.player_name)}
                  className={`rounded-lg border px-2.5 py-2 text-left text-xs transition cursor-pointer disabled:cursor-default ${
                    chosen ? 'border-[#DFFF00] bg-[#DFFF00]/10 text-white' : 'border-white/10 bg-[#0A0A0C] text-white/80 hover:border-white/25'
                  }`}
                >
                  <span className="font-bold block truncate">{c.player_name}</span>
                  <span className="text-[10px] font-mono text-[#38BDF8]">{c.votes} votes ({c.pct.toFixed(0)}%)</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
