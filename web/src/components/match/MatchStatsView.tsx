'use client';

import React, { useMemo } from 'react';
import { MatchRecord } from '@/lib/database';
import { MatchTacticsResponse } from '@/lib/tactics-client';
import { ensureLegibleHex } from '@/lib/colors';
import WidgetErrorBoundary from '@/components/common/WidgetErrorBoundary';
import MatchMomentumChart from './MatchMomentumChart';
import { MiniGoalPitchMap } from './MiniGoalPitchMap';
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
  const homeColor = ensureLegibleHex(match.home_color, '#DFFF00');
  const awayColor = ensureLegibleHex(match.away_color, '#38BDF8');

  const resolvedStats = useMemo(() => {
    const rawH = { ...(match.statistics?.home || {}) };
    const rawA = { ...(match.statistics?.away || {}) };
    if (Object.keys(rawH).length === 0 && Object.keys(rawA).length === 0 && tactics?.team_stats?.length) {
      for (const row of tactics.team_stats) {
        rawH[row.key] = row.home_value;
        rawA[row.key] = row.away_value;
      }
    }
    return { home: rawH, away: rawA };
  }, [match.statistics, tactics]);

  const goalEvents = useMemo(
    () =>
      (match.events || []).filter((e) => {
        const t = (e.type || e.type_text || '').toLowerCase();
        return e.scoring_play || (t.includes('goal') && !t.includes('kick') && !t.includes('attempt'));
      }),
    [match.events],
  );

  const hasPoss = resolvedStats.home.possessionPct !== undefined && resolvedStats.away.possessionPct !== undefined;
  const possHome = Math.round(parseFloat(resolvedStats.home.possessionPct || '50') || 50);
  const possAway = Math.round(parseFloat(resolvedStats.away.possessionPct || '50') || 50);
  const hasAnyStats = Object.keys(resolvedStats.home).length > 0 || Object.keys(resolvedStats.away).length > 0;

  return (
    <div className="space-y-5 bg-[#121316] p-4 sm:p-5 select-none">
      {tactics?.xg_summary && (
        <HeroXgBanner
          homeName={homeName}
          awayName={awayName}
          homeColor={homeColor}
          awayColor={awayColor}
          xgSummary={tactics.xg_summary}
          zoneControl={tactics.zone_control}
        />
      )}

      <WidgetErrorBoundary title="Match momentum telemetry unavailable">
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
            <span className="text-[#DFFF00] font-mono text-xs font-black">{isLive ? 'LIVE MATCH' : 'FULL TIME'}</span>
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
          <p className="text-sm font-bold text-white/80">Boxscore statistics unavailable for this competition feed.</p>
          <p className="text-xs text-white/45">Official broadcaster feeds for this fixture do not publish detailed split statistics.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          <div className="md:col-span-7">
            <GroupedStatCards
              homeStats={resolvedStats.home}
              awayStats={resolvedStats.away}
              homeColor={homeColor}
              awayColor={awayColor}
            />
          </div>
          <MiniGoalPitchMap
            goalEvents={goalEvents}
            homeName={homeName}
            awayName={awayName}
            homeColor={homeColor}
            awayColor={awayColor}
            onOpenRadar={() => onOpenRadar?.()}
          />
        </div>
      )}
    </div>
  );
}
