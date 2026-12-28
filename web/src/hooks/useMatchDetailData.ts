'use client';

import { useState, useEffect, useRef } from 'react';
import { MatchRecord, getMatchById, getRelatedMatches } from '@/lib/database';
import { fetchEspnMatchSummary, EspnSummaryResult } from '@/lib/espn';
import {
  generateAlgorithmicTacticalRecap,
  isCleanEditorialStory,
  isSubstantiveMatchContent,
} from '@/lib/match-analysis';
import { MatchTacticsResponse, fetchMatchTactics, buildClientFallbackTactics } from '@/lib/tactics-client';
import { buildUrlFallbackRecord, mergeEspnIntoMatch } from '@/lib/match-detail-merge';

interface LoadedMatchBundle {
  match: MatchRecord;
  espnSummary: EspnSummaryResult | null;
  tactics: MatchTacticsResponse;
  recap: string;
  related?: { highlights: MatchRecord[]; fixtures: MatchRecord[] };
}

async function fetchDbMatchBundle(fetched: MatchRecord, initialRecap?: string | null): Promise<LoadedMatchBundle> {
  const isMatchLive = ['IN_PLAY', 'PAUSED', 'LIVE'].includes(fetched.status);
  const [espnData, relatedData, remoteTactics] = await Promise.all([
    fetchEspnMatchSummary(fetched.id, fetched.competition_id).catch(() => null),
    getRelatedMatches(fetched.competition_id, fetched.id, 8).catch(() => ({ highlights: [], fixtures: [] })),
    fetchMatchTactics(fetched.id, fetched.competition_id, isMatchLive).catch(() => null),
  ]);
  const merged = mergeEspnIntoMatch(fetched, espnData);
  const recap = isCleanEditorialStory(merged.editorial_story)
    ? merged.editorial_story!
    : initialRecap || remoteTactics?.ai_tactical_brief?.summary || generateAlgorithmicTacticalRecap(merged);
  return {
    match: merged,
    espnSummary: espnData,
    tactics: remoteTactics || buildClientFallbackTactics(merged, espnData),
    recap,
    related: relatedData,
  };
}

async function fetchUrlFallbackBundle(targetId: string): Promise<LoadedMatchBundle | null> {
  const fallbackRecord = buildUrlFallbackRecord(targetId, window.location.search);
  if (!fallbackRecord) return null;
  const [espnData, remoteTactics] = await Promise.all([
    fetchEspnMatchSummary(targetId).catch(() => null),
    fetchMatchTactics(targetId).catch(() => null),
  ]);
  if (espnData) {
    Object.assign(fallbackRecord, {
      home_color: espnData.home_color, away_color: espnData.away_color, statistics: espnData.statistics,
      formations: espnData.formations, editorial_headline: espnData.editorial_headline,
      editorial_story: espnData.editorial_story, editorial_source: espnData.editorial_source, events: espnData.events,
    });
  }
  const recap = isCleanEditorialStory(fallbackRecord.editorial_story)
    ? fallbackRecord.editorial_story!
    : generateAlgorithmicTacticalRecap(fallbackRecord);
  return {
    match: fallbackRecord,
    espnSummary: espnData,
    tactics: remoteTactics || buildClientFallbackTactics(fallbackRecord, espnData),
    recap,
  };
}

function mergeLiveMatchState(prev: MatchRecord, fresh: MatchRecord | null, espnData: EspnSummaryResult | null): MatchRecord {
  const base = fresh || prev;
  return {
    ...base,
    status: espnData?.status || base.status || prev.status,
    display_clock: espnData?.display_clock || base.display_clock || prev.display_clock,
    home_score: espnData?.home_score != null ? espnData.home_score : (base.home_score ?? prev.home_score),
    away_score: espnData?.away_score != null ? espnData.away_score : (base.away_score ?? prev.away_score),
    statistics: espnData?.statistics || base.statistics || prev.statistics,
    formations: espnData?.formations || base.formations || prev.formations,
    events: espnData?.events || base.events || prev.events,
    editorial_headline: espnData?.editorial_headline || base.editorial_headline || prev.editorial_headline,
    editorial_story: espnData?.editorial_story || base.editorial_story || prev.editorial_story,
  };
}

function useLiveDetailPolling(
  matchId: MatchRecord['id'] | undefined,
  matchStatus: string | undefined,
  matchCompId: string | undefined,
  setMatch: React.Dispatch<React.SetStateAction<MatchRecord | null>>,
  setEspnSummary: React.Dispatch<React.SetStateAction<EspnSummaryResult | null>>,
  setTactics: React.Dispatch<React.SetStateAction<MatchTacticsResponse | null>>,
) {
  useEffect(() => {
    if (!matchId || !matchStatus || !['IN_PLAY', 'PAUSED', 'LIVE'].includes(matchStatus)) return;
    let isCancelled = false;
    const pollLiveUpdate = async () => {
      try {
        const [freshMatch, espnData, remoteTactics] = await Promise.all([
          getMatchById(String(matchId)).catch(() => null),
          fetchEspnMatchSummary(matchId, matchCompId, true).catch(() => null),
          fetchMatchTactics(String(matchId), matchCompId, true, false).catch(() => null),
        ]);
        if (isCancelled || (!freshMatch && !espnData && !remoteTactics)) return;
        if (espnData) setEspnSummary(espnData);
        let fallbackTactics: MatchTacticsResponse | null = null;
        setMatch((prev) => {
          if (!prev) return null;
          const next = mergeLiveMatchState(prev, freshMatch, espnData);
          if (!remoteTactics && espnData) fallbackTactics = buildClientFallbackTactics(next, espnData);
          return next;
        });
        if (remoteTactics) setTactics(remoteTactics);
        else if (fallbackTactics) setTactics(fallbackTactics);
      } catch (err) {
        console.warn('[useMatchDetailData] Live poll error:', err);
      }
    };
    const interval = setInterval(pollLiveUpdate, 20_000);
    return () => { isCancelled = true; clearInterval(interval); };
  }, [matchId, matchStatus, matchCompId, setMatch, setEspnSummary, setTactics]);
}

export function useMatchDetailData(
  initialMatch: MatchRecord | null,
  initialRecap?: string | null,
  initialRelated?: { highlights: MatchRecord[]; fixtures: MatchRecord[] },
  activeUrlId?: string | null,
) {
  const [match, setMatch] = useState<MatchRecord | null>(initialMatch);
  const [espnSummary, setEspnSummary] = useState<EspnSummaryResult | null>(null);
  const [tactics, setTactics] = useState<MatchTacticsResponse | null>(null);
  const [recapAnalysis, setRecapAnalysis] = useState<string | null>(initialRecap || null);
  const [related, setRelated] = useState(initialRelated || { highlights: [], fixtures: [] });
  const [isLoading, setIsLoading] = useState(!initialMatch);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const initialMatchId = initialMatch?.id ? String(initialMatch.id) : null;
  const loadedMatchIdRef = useRef<string | null>(initialMatchId);

  useEffect(() => {
    let isCancelled = false;
    async function syncMatchData() {
      const targetId = activeUrlId || initialMatchId;
      if (!targetId) return;
      if (loadedMatchIdRef.current !== String(targetId)) setIsLoading(true);
      try {
        const fetched = await getMatchById(targetId);
        if (isCancelled) return;
        const bundle = fetched
          ? await fetchDbMatchBundle(fetched, initialRecap)
          : (typeof window !== 'undefined' ? await fetchUrlFallbackBundle(targetId) : null);
        if (isCancelled || !bundle) return;
        loadedMatchIdRef.current = String(bundle.match.id);
        setMatch(bundle.match);
        setEspnSummary(bundle.espnSummary);
        setTactics(bundle.tactics);
        setRecapAnalysis(bundle.recap);
        if (bundle.related) setRelated(bundle.related);
      } catch (err) {
        console.error('[useMatchDetailData] Failed to load match for URL:', targetId, err);
      } finally {
        if (!isCancelled) setIsLoading(false);
      }
    }
    syncMatchData();
    return () => { isCancelled = true; };
  }, [activeUrlId, initialMatchId, initialRecap, refreshTrigger]);

  useLiveDetailPolling(match?.id, match?.status, match?.competition_id, setMatch, setEspnSummary, setTactics);
  return {
    match, espnSummary, tactics, recapAnalysis, related, isLoading,
    refetch: () => setRefreshTrigger((t) => t + 1),
    showMatchAds: match ? isSubstantiveMatchContent(match) : false,
  };
}
