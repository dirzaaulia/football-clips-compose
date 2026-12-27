'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Wrench, ArrowRight } from 'lucide-react';
import { MatchRecord } from '@/lib/database';
import { EspnSummaryResult } from '@/lib/espn';
import { fetchHistoricalH2HFromDatabase } from '@/lib/free-stats';
import { resolveDistinctTeamColors } from '@/lib/colors';
import {
  MatchFormGuideSection,
  MatchH2HMeetingsSection,
  MatchLeadersSection,
} from './MatchH2HAndLeadersSections';

interface MatchH2HAndLeadersViewProps {
  match: MatchRecord;
  espnSummary?: EspnSummaryResult | null;
}

export default function MatchH2HAndLeadersView({ match, espnSummary }: MatchH2HAndLeadersViewProps) {
  const homeName = match.home_team_name || match.home_team;
  const awayName = match.away_team_name || match.away_team;
  const { homeColor, awayColor } = resolveDistinctTeamColors(match.home_color, match.away_color);
  const [dbH2H, setDbH2H] = useState<MatchRecord[]>([]);

  useEffect(() => {
    let isCancelled = false;
    fetchHistoricalH2HFromDatabase(homeName, awayName).then((rows) => {
      if (!isCancelled) {
        setDbH2H(rows.filter((r) => String(r.id) !== String(match.id)).slice(0, 5));
      }
    });
    return () => {
      isCancelled = true;
    };
  }, [homeName, awayName, match.id]);

  const toolsUrl = `/tools?tab=h2h&matchId=${encodeURIComponent(String(match.id))}&home=${encodeURIComponent(homeName)}&away=${encodeURIComponent(awayName)}&comp=${encodeURIComponent(match.competition_id || 'PL')}`;

  return (
    <div className="p-4 sm:p-6 space-y-6 select-none">
      <div className="rounded-xl bg-gradient-to-r from-[#1B1B1F] via-[#23252C] to-[#1B1B1F] border border-[#DFFF00]/30 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-lg">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded bg-[#DFFF00] text-[#0A0A0C] font-tech text-xs font-black uppercase tracking-wider">
              Head-to-Head Hub
            </span>
            <span className="text-xs font-tech text-white/80">
              Multi-Season H2H • Season Form • Club Comparison
            </span>
          </div>
          <h4 className="font-scoreboard text-xl sm:text-2xl text-white uppercase tracking-wide">
            Compare {homeName} vs {awayName} Full Season Stats
          </h4>
        </div>
        <Link
          href={toolsUrl}
          className="px-4 py-2.5 rounded-xl bg-[#DFFF00] hover:bg-[#cbe800] text-[#0A0A0C] font-tech text-xs font-black uppercase tracking-wider flex items-center gap-2 shrink-0 self-start md:self-auto shadow-[0_0_15px_rgba(223,255,0,0.25)] transition-all"
        >
          <Wrench className="w-4 h-4" />
          <span>Open H2H Comparator</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <MatchLeadersSection
        homeName={homeName}
        awayName={awayName}
        homeCrest={match.home_team_crest}
        awayCrest={match.away_team_crest}
        homeColor={homeColor}
        awayColor={awayColor}
        homeLeaders={espnSummary?.leaders?.home || []}
        awayLeaders={espnSummary?.leaders?.away || []}
      />

      <MatchH2HMeetingsSection
        summary={espnSummary?.headToHead?.summary}
        dbH2H={dbH2H}
        espnH2H={espnSummary?.headToHead?.matches || []}
      />

      <MatchFormGuideSection
        homeName={homeName}
        awayName={awayName}
        homeLastFive={espnSummary?.lastFive?.home || []}
        awayLastFive={espnSummary?.lastFive?.away || []}
      />
    </div>
  );
}
