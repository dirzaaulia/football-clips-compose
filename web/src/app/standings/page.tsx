'use client';

import React, { useState, useEffect, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { Trophy } from 'lucide-react';
import { dedupeStandingsRows } from '@/components/standings/standingsHelper';
import {
  getStandingsByCompetition,
  getKnockoutMatchesByCompetition,
  StandingRecord,
  MatchRecord,
} from '@/lib/database';
import { fetchLeaguePlayerStats, LeagueStatsPayload } from '@/lib/free-stats';
import TopAdSenseLeaderboard from '@/components/ads/TopAdSenseLeaderboard';
import StandingsTable from '@/components/standings/StandingsTable';
import StandingsTableSkeleton from '@/components/standings/StandingsTableSkeleton';
import StandingsLegend from '@/components/standings/StandingsLegend';
import SeasonSelector from '@/components/filter/SeasonSelector';
import CustomDropdown from '@/components/common/CustomDropdown';
import { useSeason } from '@/hooks/useSeason';
import { useCompetitions } from '@/hooks/useCompetitions';
import CompetitionLogo from '@/components/common/CompetitionLogo';

// Secondary tabs and below-the-fold widgets load on demand to keep the first paint light.
const KnockoutBracketView = dynamic(() => import('@/components/standings/KnockoutBracketView'), { ssr: false });
const StandingsPlayerStatsTab = dynamic(() => import('@/components/standings/StandingsPlayerStatsTab'), { ssr: false });
const StandingsClubAnalyticsTab = dynamic(() => import('@/components/standings/StandingsClubAnalyticsTab'), { ssr: false });
const StandingsBottomWidgets = dynamic(() => import('@/components/standings/StandingsBottomWidgets'), { ssr: false });

type StandingsViewTab = 'TABLE' | 'PLAYER_STATS' | 'CLUB_STATS' | 'BRACKETS';

export default function StandingsPage() {
  const { selectedSeason } = useSeason();
  const competitions = useCompetitions();
  const [activeView, setActiveView] = useState<StandingsViewTab>('TABLE');
  const [selectedCompCode, setSelectedCompCode] = useState('PL');
  const [standings, setStandings] = useState<StandingRecord[]>([]);
  const [knockoutMatches, setKnockoutMatches] = useState<MatchRecord[]>([]);
  const [playerStats, setPlayerStats] = useState<LeagueStatsPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isStatsLoading, setIsStatsLoading] = useState(true);

  const selectableLeagues = useMemo(
    () => competitions.filter((c) => c.competitionId && c.competitionId !== 'ALL' && c.competitionId !== 'INTL'),
    [competitions],
  );

  const selectedComp = useMemo(
    () => selectableLeagues.find((c) => c.competitionId === selectedCompCode) || selectableLeagues[0],
    [selectableLeagues, selectedCompCode],
  );

  const isInternational = useMemo(
    () => selectedComp?.type === 'international' || ['UNL', 'WCQ_CONMEBOL', 'WCQ_AFC', 'WCQ_UEFA', 'CNL', 'WCQ_CONCACAF', 'WCQ_CAF', 'FRI'].includes(selectedCompCode),
    [selectedComp, selectedCompCode],
  );

  const isCup = useMemo(
    () => !isInternational && (selectedComp?.type === 'cup' || ['FAC', 'EFL', 'CDR', 'DFB', 'CIT'].includes(selectedCompCode)),
    [isInternational, selectedComp, selectedCompCode],
  );

  const isHybrid = useMemo(
    () => selectedComp?.type === 'hybrid' || ['CL', 'EL', 'ECL', 'UNL', 'CNL', 'WCQ_CONMEBOL', 'WCQ_AFC', 'WCQ_UEFA'].includes(selectedCompCode),
    [selectedComp, selectedCompCode],
  );

  const hasBrackets = isCup || isHybrid;
  const hasTable = !isCup;

  const effectiveView: StandingsViewTab =
    isCup && activeView === 'TABLE'
      ? 'BRACKETS'
      : !hasBrackets && activeView === 'BRACKETS'
      ? 'TABLE'
      : activeView;

  const availableTabs = useMemo(() => {
    const tabs: { id: StandingsViewTab; label: string }[] = [];
    if (hasTable) {
      tabs.push({
        id: 'TABLE',
        label: isInternational ? 'Standings' : (isHybrid ? 'League Phase' : 'League Table'),
      });
    }
    if (hasBrackets) {
      tabs.push({ id: 'BRACKETS', label: isInternational ? 'Stages' : 'Brackets' });
    }
    tabs.push({ id: 'PLAYER_STATS', label: 'Player Stats' });
    tabs.push({ id: 'CLUB_STATS', label: 'Club Stats' });
    return tabs;
  }, [hasTable, hasBrackets, isHybrid, isInternational]);

  useEffect(() => {
    let isCancelled = false;
    async function loadStandings() {
      setIsLoading(true);
      const [standingsData, bracketData] = await Promise.all([
        getStandingsByCompetition(selectedCompCode, selectedSeason),
        getKnockoutMatchesByCompetition(selectedCompCode, selectedSeason),
      ]);
      if (!isCancelled) {
        setStandings(dedupeStandingsRows(standingsData));
        setKnockoutMatches(bracketData);
        setIsLoading(false);
      }
    }
    loadStandings();
    return () => {
      isCancelled = true;
    };
  }, [selectedCompCode, selectedSeason]);

  useEffect(() => {
    let isCancelled = false;
    async function loadPlayerStats() {
      setIsStatsLoading(true);
      const data = await fetchLeaguePlayerStats(selectedCompCode);
      if (!isCancelled) {
        setPlayerStats(data);
        setIsStatsLoading(false);
      }
    }
    loadPlayerStats();
    return () => {
      isCancelled = true;
    };
  }, [selectedCompCode]);

  return (
    <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 select-none space-y-6">
      <TopAdSenseLeaderboard />

      {/* Stitch Header & View Switcher */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-block w-2 h-2 rounded-full bg-[#DFFF00] animate-pulse" />
            <span className="font-tech text-xs uppercase tracking-widest text-[#DFFF00] font-bold">
              Standings &amp; Stats
            </span>
          </div>
          <h1 className="font-scoreboard text-3xl sm:text-5xl uppercase text-white tracking-wide leading-none">
            LEAGUE STANDINGS &amp; STATS
          </h1>
          <p className="font-tech text-xs sm:text-sm text-white/60 mt-1">
            {selectedSeason}/{String(selectedSeason + 1).slice(-2)} league tables, top scorers, assists, and club stats.
          </p>
        </div>

        {/* Dynamic Segmented View Switcher */}
        <div className="flex items-center gap-1.5 bg-[#121316] p-1 rounded-xl border border-white/10 self-start lg:self-auto overflow-x-auto scrollbar-none max-w-full">
          {availableTabs.map((tab) => {
            const active = effectiveView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveView(tab.id)}
                className={`px-3 py-1.5 rounded-lg font-tech text-xs font-bold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#DFFF00] text-[#0A0A0C] shadow-[0_0_12px_rgba(223,255,0,0.25)]'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Filter Toolbar: Unified League Dropdown + Season Selector + Dynamic Legend */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 flex-nowrap w-full md:w-auto">
          <div className="flex-1 sm:w-64 sm:flex-initial min-w-0">
            <CustomDropdown<string>
              items={selectableLeagues.map((c) => ({
                value: c.competitionId || 'PL',
                label: c.name,
                shortLabel: c.shortName || c.name,
                icon: c.logo ? (
                  <div className="relative w-4 h-4 rounded bg-white/15 p-0.5 flex items-center justify-center shrink-0 border border-white/15">
                    <CompetitionLogo src={c.logo} name={c.name} />
                  </div>
                ) : (
                  <Trophy className="w-3.5 h-3.5 text-[#DFFF00]" />
                ),
              }))}
              value={selectedCompCode}
              onChange={setSelectedCompCode}
              prefix="League"
              variant="compact"
            />
          </div>
          <SeasonSelector variant="compact" className="shrink-0" />
        </div>

        {/* Dynamic Competition Zone Legend Strip (Shown only for league table view) */}
        {effectiveView === 'TABLE' && hasTable && (
          <StandingsLegend competitionCode={selectedCompCode} />
        )}
      </div>

      {/* Main Content Area by Active View */}
      {effectiveView === 'PLAYER_STATS' ? (
        <StandingsPlayerStatsTab stats={playerStats} isLoading={isStatsLoading} />
      ) : effectiveView === 'CLUB_STATS' ? (
        <StandingsClubAnalyticsTab
          standings={standings}
          competitionCode={selectedCompCode}
        />
      ) : effectiveView === 'BRACKETS' ? (
        <KnockoutBracketView
          matches={knockoutMatches}
          competitionName={selectedComp?.name || 'Tournament'}
        />
      ) : isLoading ? (
        <StandingsTableSkeleton />
      ) : standings.length === 0 ? (
        <div className="text-center py-16 bg-[#1B1B1F] rounded-xl border border-white/10">
          <p className="font-tech text-white/50 text-sm">
            No standings data available for this competition season.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          <StandingsTable standings={standings} competitionCode={selectedCompCode} />
          <StandingsBottomWidgets
            standings={standings}
            playerStats={playerStats}
            onSelectUcl={() => setSelectedCompCode('CL')}
            onOpenPlayerStats={() => setActiveView('PLAYER_STATS')}
          />
        </div>
      )}
    </div>
  );
}
