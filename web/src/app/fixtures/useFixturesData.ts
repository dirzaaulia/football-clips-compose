'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  getFixturesByDate,
  getLiveMatches,
  getMatchesBySeason,
  type MatchRecord,
} from '@/lib/database';
import { isLeagueMatch } from '@/hooks/useCompetitions';
import { isMatchForFavoriteClubs, type SupportedClub } from '@/hooks/useSupportedClubs';
import type { CompetitionFixtureGroup } from '@/components/fixtures/FixturesGroupList';
import type { FixtureTab } from '@/components/fixtures/FixturesFilterBar';

const INTL_IDS = new Set([
  'UNL', 'CNL', 'WCQ_CONMEBOL', 'WCQ_AFC', 'WCQ_UEFA', 'WCQ_CONCACAF', 'WCQ_CAF', 'FRI',
]);

export function groupMatchesByCompetition(
  matches: MatchRecord[],
  competitions: Array<{ competitionId?: string | null; name: string; logo?: string }>,
): CompetitionFixtureGroup[] {
  const map = new Map<string, CompetitionFixtureGroup>();
  matches.forEach((m) => {
    const compId = (m.competition_id || '').trim();
    const matchedById = compId
      ? competitions.find(
          (b) => b.competitionId !== 'ALL' && b.competitionId?.toUpperCase() === compId.toUpperCase(),
        )
      : undefined;
    const matchedLeague = matchedById || (
      !compId
        ? competitions.find(
            (b) => b.competitionId !== 'ALL' && (b.name === m.competition_name || isLeagueMatch(b.name, m.competition_name)),
          )
        : undefined
    );
    if (!matchedLeague && !compId) return;
    const normName = matchedLeague?.name || m.competition_name || compId;
    const groupKey = matchedLeague?.competitionId || compId || normName;
    if (!map.has(groupKey)) {
      map.set(groupKey, {
        competitionId: matchedLeague?.competitionId || compId,
        competitionName: normName,
        logo: matchedLeague?.logo,
        matches: [],
      });
    }
    map.get(groupKey)!.matches.push(m);
  });
  return Array.from(map.values());
}

export function useFixturesData(opts: {
  selectedSeason: number;
  selectedDate: string;
  selectedComp: string;
  activeTab: FixtureTab;
  isMyClubsActive: boolean;
  favoriteClubs: Set<string>;
  searchQuery: string;
  competitions: Array<{ competitionId?: string | null; name: string; logo?: string }>;
  supportedClubs: SupportedClub[];
}) {
  const {
    selectedSeason,
    selectedDate,
    selectedComp,
    activeTab,
    isMyClubsActive,
    favoriteClubs,
    searchQuery,
    competitions,
    supportedClubs,
  } = opts;
  const [fixtures, setFixtures] = useState<MatchRecord[]>([]);
  const [liveMatches, setLiveMatches] = useState<MatchRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const competition = useMemo(
    () => competitions.find((b) => b.competitionId === selectedComp),
    [competitions, selectedComp],
  );

  useEffect(() => {
    let isCancelled = false;
    async function load(isSilent = false) {
      if (selectedSeason === 2026) {
        const [fixData, liveData] = await Promise.all([
          getFixturesByDate(selectedDate),
          getLiveMatches(),
        ]);
        if (!isCancelled) {
          setFixtures(fixData);
          setLiveMatches(liveData);
          if (!isSilent) setIsLoading(false);
        }
      } else {
        const archiveData = await getMatchesBySeason(
          selectedSeason,
          selectedComp !== 'ALL' ? selectedComp : undefined,
          undefined,
          100,
        );
        if (!isCancelled) {
          setFixtures(archiveData);
          setLiveMatches([]);
          if (!isSilent) setIsLoading(false);
        }
      }
    }
    void load(false);
    if (selectedSeason === 2026) {
      const interval = setInterval(() => void load(true), 10_000);
      return () => {
        isCancelled = true;
        clearInterval(interval);
      };
    }
    return () => {
      isCancelled = true;
    };
  }, [selectedDate, selectedSeason, selectedComp]);

  const filteredFixtures = useMemo(() => {
    const seen = new Set<string>();
    const list: MatchRecord[] = [];
    if (activeTab === 'ALL') {
      liveMatches.forEach((m) => {
        seen.add(m.id);
        list.push(m);
      });
    }
    fixtures.forEach((m) => {
      if (!seen.has(m.id)) {
        seen.add(m.id);
        list.push(m);
      }
    });
    const q = searchQuery.trim().toLowerCase();
    return list.filter((m) => {
      if (q) {
        const home = (m.home_team_name || m.home_team || '').toLowerCase();
        const away = (m.away_team_name || m.away_team || '').toLowerCase();
        const comp = (m.competition_name || '').toLowerCase();
        if (!home.includes(q) && !away.includes(q) && !comp.includes(q)) return false;
      }
      if (selectedSeason === 2026) {
        const isFinished = m.status === 'FINISHED';
        const isLive = m.status === 'IN_PLAY' || m.status === 'PAUSED' || m.status === 'LIVE';
        if (activeTab === 'LIVE' && !isLive) return false;
        if (activeTab === 'RESULTS' && !isFinished) return false;
        if (activeTab === 'UPCOMING' && (isFinished || isLive)) return false;
      }
      if (isMyClubsActive && favoriteClubs.size > 0) {
        if (!isMatchForFavoriteClubs(m.home_team, m.away_team, favoriteClubs, supportedClubs)) return false;
      } else if (selectedComp !== 'ALL') {
        if (selectedComp === 'INTL') {
          if (!m.competition_id || !INTL_IDS.has(m.competition_id.toUpperCase())) return false;
        } else if (m.competition_id) {
          if (m.competition_id.toUpperCase() !== selectedComp.toUpperCase()) return false;
        } else if (!competition || !isLeagueMatch(competition.name, m.competition_name)) {
          return false;
        }
      }
      return true;
    });
  }, [
    fixtures,
    liveMatches,
    activeTab,
    selectedSeason,
    isMyClubsActive,
    favoriteClubs,
    selectedComp,
    competition,
    supportedClubs,
    searchQuery,
  ]);

  const groupedFixtures = useMemo(
    () => groupMatchesByCompetition(filteredFixtures, competitions),
    [filteredFixtures, competitions],
  );

  const tabCounts = useMemo(() => {
    const all = fixtures.length + liveMatches.filter((m) => !fixtures.some((f) => f.id === m.id)).length;
    const live = liveMatches.length;
    const results = fixtures.filter((m) => m.status === 'FINISHED').length;
    const upcoming = fixtures.filter((m) => !['FINISHED', 'IN_PLAY', 'PAUSED', 'LIVE'].includes(m.status)).length;
    return { ALL: all, LIVE: live, RESULTS: results, UPCOMING: upcoming };
  }, [fixtures, liveMatches]);

  return { liveMatches, isLoading, filteredFixtures, groupedFixtures, tabCounts };
}
