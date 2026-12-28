'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Home, ShieldCheck } from 'lucide-react';
import { EspnGameInfo } from '@/lib/espn';

interface MatchCentreHeaderProps {
  title?: string;
  competitionName?: string;
  homeName?: string;
  awayName?: string;
  matchId?: string | number;
  status?: string;
  stage?: string | null;
  season?: number | string | null;
  gameInfo?: EspnGameInfo | null;
}

export default function MatchCentreHeader({
  title, competitionName, homeName, awayName, status = 'FINISHED', stage, season, gameInfo,
}: MatchCentreHeaderProps) {
  const isLive = ['IN_PLAY', 'PAUSED', 'LIVE'].includes(status);
  const isFinished = status === 'FINISHED' || status === 'AWARDED';
  const statusLabel = isLive ? 'LIVE' : isFinished ? 'FULL TIME • FT' : status === 'TIMED' || status === 'SCHEDULED' ? 'SCHEDULED' : status.replace(/_/g, ' ');
  return (
    <div className="flex flex-col gap-2.5 pb-3 border-b border-white/10 select-none">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <MatchBreadcrumb competitionName={competitionName} homeName={homeName} awayName={awayName} title={title} />
        <MatchStatusBadges isLive={isLive} isFinished={isFinished} statusLabel={statusLabel} referee={gameInfo?.referee} stage={stage} season={season} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <Link href="/" className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-tech font-bold text-white/85 hover:text-[#DFFF00] transition-colors">
          <ArrowLeft className="w-4 h-4" /><span>Back to Highlights</span>
        </Link>
      </div>
    </div>
  );
}

function MatchBreadcrumb({ competitionName, homeName, awayName, title }: { competitionName?: string; homeName?: string; awayName?: string; title?: string }) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap text-white/70 font-tech text-xs">
      <Link href="/" className="hover:text-[#DFFF00] transition-colors flex items-center gap-1"><Home className="w-3.5 h-3.5 text-white/70" /><span>HOME</span></Link>
      <span className="text-white/25">/</span>
      <Link href="/fixtures" className="hover:text-[#DFFF00] transition-colors">FIXTURES</Link>
      <span className="text-white/25">/</span>
      <span className="text-white/85 uppercase tracking-wider font-semibold">{competitionName || 'FOOTBALL'}</span>
      <span className="text-white/25">/</span>
      <span className="text-[#DFFF00] font-bold uppercase">{homeName && awayName ? `${homeName} vs ${awayName}` : title || 'MATCH'}</span>
    </div>
  );
}

function MatchStatusBadges({ isLive, isFinished, statusLabel, referee, stage, season }: {
  isLive: boolean; isFinished: boolean; statusLabel: string; referee?: string | null; stage?: string | null; season?: number | string | null;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2.5 shrink-0 text-xs font-tech">
      <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
        <span className={`w-2 h-2 rounded-full ${isLive ? 'bg-red-500 animate-ping' : isFinished ? 'bg-emerald-400' : 'bg-[#38BDF8]'}`} />
        <span className="font-extrabold">{statusLabel}</span>
      </div>
      {referee && <span className="hidden lg:inline-flex items-center gap-1 text-white/80 font-medium"><ShieldCheck className="w-3.5 h-3.5 text-[#DFFF00]" /><span>Ref: {referee}</span></span>}
      {stage && <span className="hidden md:inline text-white/75 font-semibold">{stage}</span>}
      <span className="px-2.5 py-0.5 rounded bg-white/10 text-white/90 border border-white/10 text-xs font-mono font-bold">{season ? `${season}` : '2026/27'}</span>
    </div>
  );
}
