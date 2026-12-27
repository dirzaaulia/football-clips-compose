'use client';

import React from 'react';
import Link from 'next/link';
import { Award, Swords, Play, ArrowRight, Activity } from 'lucide-react';
import type { MatchRecord } from '@/lib/database';
import type { EspnH2HMatch, EspnLeaderEntry, EspnTeamFormMatch } from '@/lib/espn';
import GlassLogoBadge from '@/components/common/GlassLogoBadge';

export function MatchLeadersSection({
  homeName,
  awayName,
  homeCrest,
  awayCrest,
  homeColor = '#DFFF00',
  awayColor = '#38BDF8',
  homeLeaders,
  awayLeaders,
}: {
  homeName: string;
  awayName: string;
  homeCrest?: string | null;
  awayCrest?: string | null;
  homeColor?: string;
  awayColor?: string;
  homeLeaders: EspnLeaderEntry[];
  awayLeaders: EspnLeaderEntry[];
}) {
  if (homeLeaders.length === 0 && awayLeaders.length === 0) return null;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Award className="w-4 h-4 text-[#DFFF00]" />
          <h4 className="font-scoreboard text-lg text-white uppercase tracking-wider">Key Player Match Leaders</h4>
        </div>
        <span className="text-xs font-tech text-white/70">Official Match Stats</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          { title: `${homeName} Leaders`, crest: homeCrest, list: homeLeaders, color: homeColor },
          { title: `${awayName} Leaders`, crest: awayCrest, list: awayLeaders, color: awayColor },
        ].map((col) => (
          <div key={col.title} className="bg-[#16181D] rounded-xl border border-white/10 p-4 space-y-2.5">
            <div className="flex items-center gap-2 pb-2 border-b border-white/5">
              <GlassLogoBadge src={col.crest} alt={col.title} size={24} />
              <span className="font-tech text-xs sm:text-sm font-extrabold uppercase" style={{ color: col.color }}>{col.title}</span>
            </div>
            {col.list.slice(0, 3).map((ldr, idx) => (
              <div key={idx} className="flex items-center justify-between py-1.5 border-b border-white/5 last:border-none font-tech text-xs sm:text-sm">
                <div>
                  <span className="text-xs uppercase text-white/70 font-bold block">{ldr.displayName}</span>
                  <span className="font-extrabold text-white text-xs sm:text-sm">
                    {ldr.playerName} {ldr.jersey ? `#${ldr.jersey}` : ''}
                  </span>
                </div>
                <span className="px-2.5 py-1 rounded bg-[#0D0E11] border border-white/10 font-black" style={{ color: col.color }}>{ldr.displayValue}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function MatchH2HMeetingsSection({
  summary,
  dbH2H,
  espnH2H,
}: {
  summary?: string;
  dbH2H: MatchRecord[];
  espnH2H: EspnH2HMatch[];
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Swords className="w-4 h-4 text-[#DFFF00]" />
          <h4 className="font-scoreboard text-lg text-white uppercase tracking-wider">Previous Head-to-Head Clashes</h4>
        </div>
        {summary && (
          <span className="px-2.5 py-0.5 rounded bg-[#DFFF00]/15 text-[#DFFF00] border border-[#DFFF00]/30 font-tech text-xs font-bold">
            {summary}
          </span>
        )}
      </div>
      {dbH2H.length > 0 ? (
        <div className="space-y-2">
          {dbH2H.map((past) => {
            const pHome = past.home_team_name || past.home_team;
            const pAway = past.away_team_name || past.away_team;
            const dateStr = new Date(past.utc_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
            return (
              <Link
                key={past.id}
                href={`/match/${past.id}`}
                className="grid grid-cols-[84px_1fr_80px] sm:grid-cols-[104px_1fr_110px] items-center gap-2 p-3 rounded-xl bg-[#16181D] hover:bg-[#1F2229] border border-white/10 transition-colors font-tech text-xs sm:text-sm"
              >
                <span className="text-white/75 text-xs font-medium">{dateStr}</span>
                <div className="grid grid-cols-[1fr_64px_1fr] items-center gap-2.5 min-w-0">
                  <span className="font-bold text-white text-right text-xs sm:text-sm">{pHome}</span>
                  <span className="w-16 py-0.5 rounded bg-[#0D0E11] border border-white/10 font-scoreboard text-base text-[#DFFF00] text-center shrink-0">
                    {past.home_score ?? 0} - {past.away_score ?? 0}
                  </span>
                  <span className="font-bold text-white text-left text-xs sm:text-sm">{pAway}</span>
                </div>
                <div className="flex items-center justify-end gap-1.5 shrink-0">
                  {past.highlight_video_id ? (
                    <span className="px-2.5 py-0.5 rounded bg-[#DFFF00] text-[#0A0A0C] text-xs font-black uppercase inline-flex items-center gap-1 shrink-0">
                      <Play className="w-3 h-3 fill-[#0A0A0C]" />
                      <span>VOD</span>
                    </span>
                  ) : (
                    <ArrowRight className="w-4 h-4 text-white/50" />
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      ) : espnH2H.length > 0 ? (
        <div className="space-y-2">
          {espnH2H.map((ev) => (
            <div key={ev.id} className="grid grid-cols-[84px_1fr_80px] sm:grid-cols-[104px_1fr_110px] items-center gap-2 p-3 rounded-xl bg-[#16181D] border border-white/10 font-tech text-xs sm:text-sm">
              <span className="text-white/75 text-xs font-medium">
                {ev.date ? new Date(ev.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Past Meeting'}
              </span>
              <div className="grid grid-cols-[1fr_64px_1fr] items-center gap-2.5 min-w-0">
                <span className="font-bold text-white text-right text-xs sm:text-sm">{ev.homeTeamName}</span>
                <span className="w-16 py-0.5 rounded bg-[#0D0E11] border border-white/10 font-scoreboard text-base text-[#DFFF00] text-center shrink-0">{ev.scoreText}</span>
                <span className="font-bold text-white text-left text-xs sm:text-sm">{ev.awayTeamName}</span>
              </div>
              <div className="flex items-center justify-end shrink-0">
                <ArrowRight className="w-4 h-4 text-white/50" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-[#16181D] border border-white/10 text-xs font-tech text-white/50">
          Click &ldquo;Open H2H Comparator&rdquo; above to inspect full multi-season club metrics and records.
        </div>
      )}
    </div>
  );
}

export function MatchFormGuideSection({
  homeName,
  awayName,
  homeLastFive,
  awayLastFive,
}: {
  homeName: string;
  awayName: string;
  homeLastFive: EspnTeamFormMatch[];
  awayLastFive: EspnTeamFormMatch[];
}) {
  if (homeLastFive.length === 0 && awayLastFive.length === 0) return null;
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {[
        { title: `${homeName} Last 5 Matches`, list: homeLastFive },
        { title: `${awayName} Last 5 Matches`, list: awayLastFive },
      ].map((col) => (
        <div key={col.title} className="bg-[#16181D] rounded-xl border border-white/10 p-4 space-y-2.5">
          <div className="flex items-center gap-2 pb-2 border-b border-white/5">
            <Activity className="w-3.5 h-3.5 text-[#DFFF00]" />
            <span className="font-tech text-xs font-bold text-white uppercase">{col.title}</span>
          </div>
          {col.list.map((gm) => (
            <div key={gm.id} className="flex items-center justify-between text-xs font-tech py-1 border-b border-white/5 last:border-none">
              <div className="flex items-center gap-2">
                <span
                  className={`w-6 h-6 rounded flex items-center justify-center text-xs font-black ${
                    gm.result === 'W' ? 'bg-emerald-500/20 text-emerald-400' : gm.result === 'D' ? 'bg-zinc-500/20 text-zinc-300' : 'bg-red-500/20 text-red-400'
                  }`}
                >
                  {gm.result}
                </span>
                <span className="text-white/70 font-semibold">{gm.atVs}</span>
                <span className="font-bold text-white text-xs sm:text-sm">{gm.opponentName}</span>
              </div>
              <span className="font-mono text-white/90 font-bold">{gm.score}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
