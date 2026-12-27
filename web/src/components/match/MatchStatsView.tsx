'use client';

import React, { useMemo } from 'react';
import { MatchRecord } from '@/lib/database';
import { MatchTacticsResponse } from '@/lib/tactics-client';
import { resolveDistinctTeamColors } from '@/lib/colors';
import WidgetErrorBoundary from '@/components/common/WidgetErrorBoundary';
import MatchMomentumChart from './MatchMomentumChart';
import { GroupedStatCards, HeroXgBanner } from './MatchStatsGroups';

interface MatchStatsViewProps {
  match: MatchRecord;
  tactics?: MatchTacticsResponse | null;
  homeName: string;
  awayName: string;
  isLive: boolean;
  onOpenRadar?: (minute?: number) => void;
  activeMinute?: number;
}

export default function MatchStatsView({
  match,
  tactics,
  homeName,
  awayName,
  isLive,
  onOpenRadar,
  activeMinute,
}: MatchStatsViewProps) {
  const { homeColor, awayColor } = resolveDistinctTeamColors(match.home_color, match.away_color);

  const resolvedStats = useMemo(() => {
    const rawH = { ...(match.statistics?.home || {}) };
    const rawA = { ...(match.statistics?.away || {}) };
    // Normalized rows from Go override raw ESPN values (e.g. passPct 0.87 -> 87%)
    if (tactics?.team_stats?.length) {
      for (const row of tactics.team_stats) {
        if (row.home_value) rawH[row.key] = row.home_value;
        if (row.away_value) rawA[row.key] = row.away_value;
      }
    }
    return { home: rawH, away: rawA };
  }, [match.statistics, tactics]);

  const hasPoss = resolvedStats.home.possessionPct !== undefined && resolvedStats.away.possessionPct !== undefined;
  const possHomeRaw = parseFloat(resolvedStats.home.possessionPct || '50') || 50;
  const possHome = Math.max(0, Math.min(100, Math.round(possHomeRaw)));
  const possAway = 100 - possHome;
  const hasAnyStats = Object.keys(resolvedStats.home).length > 0 || Object.keys(resolvedStats.away).length > 0;
  const hasXg = Boolean(tactics?.xg_summary && (tactics.xg_summary.home > 0 || tactics.xg_summary.away > 0 || tactics.shot_map.length > 0));
  const statusBadge = isLive
    ? 'LIVE MATCH'
    : match.status === 'FINISHED' || match.status === 'AWARDED'
      ? 'FULL TIME'
      : match.status.replace(/_/g, ' ');
  const venue = tactics?.venue;
  const officials = tactics?.officials || [];

  return (
    <div className="space-y-5 bg-[#121316] p-4 sm:p-5 select-none">
      {hasXg && tactics?.xg_summary && (
        <HeroXgBanner
          homeName={homeName}
          awayName={awayName}
          homeColor={homeColor}
          awayColor={awayColor}
          xgSummary={tactics.xg_summary}
          zoneControl={tactics.zone_control}
        />
      )}

      <WidgetErrorBoundary title="Match momentum unavailable">
        <MatchMomentumChart
          homeTeam={homeName}
          awayTeam={awayName}
          homeScore={match.home_score}
          awayScore={match.away_score}
          homeColor={homeColor}
          awayColor={awayColor}
          events={match.events}
          possHome={hasPoss ? possHome : 50}
          momentumBins={tactics?.momentum_bins}
          activeMinute={activeMinute}
          onSelectMinute={(minute) => onOpenRadar?.(minute)}
        />
      </WidgetErrorBoundary>

      {hasPoss && (
        <div className="space-y-2 p-4 rounded-xl bg-[#0A0A0C] border border-white/10">
          <div className="flex items-center justify-between text-xs sm:text-sm font-tech">
            <span className="font-bold uppercase tracking-wider text-white/80">Ball Possession</span>
            <span className="text-[#DFFF00] font-mono text-xs font-black">{statusBadge}</span>
          </div>
          <div className="flex justify-between items-baseline font-scoreboard text-2xl sm:text-3xl text-white">
            <span style={{ color: homeColor }}>{possHome}%</span>
            <span className="font-tech text-xs text-white/70 uppercase font-bold tracking-widest">Possession Share</span>
            <span style={{ color: awayColor }}>{possAway}%</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#1A1C22] overflow-hidden flex">
            <div className="h-full transition-all duration-500" style={{ width: `${possHome}%`, backgroundColor: homeColor }} />
            <div className="h-full transition-all duration-500" style={{ width: `${possAway}%`, backgroundColor: awayColor }} />
          </div>
        </div>
      )}

      {!hasAnyStats ? (
        <div className="rounded-xl bg-[#0A0A0C] border border-white/10 p-6 text-center space-y-2 font-tech">
          <p className="text-sm font-bold text-white/85">Match statistics are not available for this fixture.</p>
          <p className="text-xs text-white/65">Detailed match statistics have not been published for this match.</p>
        </div>
      ) : (
        <div className="w-full">
          <GroupedStatCards
            homeStats={resolvedStats.home}
            awayStats={resolvedStats.away}
            homeColor={homeColor}
            awayColor={awayColor}
          />
        </div>
      )}

      {(venue?.name || venue?.attendance || officials.length > 0) && (
        <div className="rounded-xl bg-[#0A0A0C] border border-white/10 p-3.5 space-y-2 font-tech text-xs">
          <h4 className="font-extrabold uppercase tracking-wider text-white/75 border-b border-white/5 pb-1.5">Match Info</h4>
          {venue?.name && (
            <p className="text-white font-bold">
              {[venue.name, venue.city, venue.country].filter(Boolean).join(', ')}
            </p>
          )}
          <div className="flex flex-wrap gap-2 text-white/80">
            {venue?.attendance ? <span className="px-2 py-1 rounded bg-[#14161B]">Attendance: {venue.attendance.toLocaleString()}</span> : null}
            {venue?.capacity ? <span className="px-2 py-1 rounded bg-[#14161B]">Capacity: {venue.capacity.toLocaleString()}</span> : null}
            {venue?.year_built ? <span className="px-2 py-1 rounded bg-[#14161B]">Opened: {venue.year_built}</span> : null}
            {officials.slice(0, 3).map((off, idx) => (
              <span key={`${off.name}-${idx}`} className="px-2 py-1 rounded bg-[#14161B]">
                {off.role ? `${off.role}: ` : ''}{off.name}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
