'use client';

import React from 'react';
import Image from 'next/image';
import { Award } from 'lucide-react';
import { LeaguePlayerLeader } from '@/lib/free-stats';
import GlassLogoBadge from '@/components/common/GlassLogoBadge';

export type LeaderBoardCategory = 'goals' | 'assists' | 'contributions';

interface StandingsPlayerPodiumProps {
  leaders: LeaguePlayerLeader[];
  category: LeaderBoardCategory;
  cutouts: Record<string, string>;
}

export default function StandingsPlayerPodium({
  leaders,
  category,
  cutouts,
}: StandingsPlayerPodiumProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {leaders.map((leader, idx) => {
        const primaryValue =
          category === 'goals'
            ? leader.goals
            : category === 'assists'
            ? leader.assists
            : leader.contributions;
        const primaryLabel =
          category === 'goals' ? 'GOALS' : category === 'assists' ? 'ASSISTS' : 'G + A';
        const photo = cutouts[leader.name];

        return (
          <div
            key={leader.playerId}
            className={`relative rounded-xl p-5 bg-[#1B1B1F] border overflow-hidden flex items-center justify-between gap-4 ${
              idx === 0
                ? 'border-[#DFFF00]/50 shadow-[0_0_20px_rgba(223,255,0,0.08)]'
                : 'border-white/10'
            }`}
          >
            <div className="space-y-2 z-10 min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-tech font-extrabold uppercase ${
                    idx === 0 ? 'bg-[#DFFF00] text-[#0A0A0C]' : 'bg-white/10 text-white/80'
                  }`}
                >
                  #{leader.rank} {idx === 0 ? 'LEADER' : 'CONTENDER'}
                </span>
                {leader.jersey && (
                  <span className="text-xs font-mono text-white/45">#{leader.jersey}</span>
                )}
              </div>

              <div>
                <h3 className="font-scoreboard text-2xl text-white tracking-wide truncate">
                  {leader.name}
                </h3>
                <div className="flex items-center gap-1.5 mt-0.5">
                  {leader.teamLogo && (
                    <GlassLogoBadge src={leader.teamLogo} alt={leader.teamName} size={18} />
                  )}
                  <span className="text-xs font-tech text-white/60 truncate">
                    {leader.teamName}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-4 pt-1 text-xs font-tech text-white/60">
                <span>{leader.appearances} Matches</span>
                <span>•</span>
                <span className="text-[#DFFF00] font-bold">{leader.perMatch} / 90</span>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0 z-10">
              {photo ? (
                <div className="relative w-20 h-24 rounded-lg overflow-hidden bg-[#0D0E11] border border-white/10">
                  <Image
                    src={photo}
                    alt={leader.name}
                    fill
                    className="object-contain object-bottom"
                    unoptimized
                  />
                </div>
              ) : (
                <div className="w-14 h-14 rounded-full bg-[#0D0E11] border border-white/10 flex items-center justify-center">
                  <Award className="w-6 h-6 text-[#DFFF00]" />
                </div>
              )}
              <div className="text-right">
                <span className="font-scoreboard text-4xl sm:text-5xl text-[#DFFF00] leading-none block">
                  {primaryValue}
                </span>
                <span className="text-[10px] font-tech font-bold text-white/50 uppercase tracking-widest">
                  {primaryLabel}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
