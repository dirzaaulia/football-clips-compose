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
  const [related, setRelated] = useState(
    initialRelated || { highlights: [], fixtures: [] },
  );
  const [isLoading, setIsLoading] = useState(!initialMatch);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const refetch = () => setRefreshTrigger((t) => t + 1);

  const initialMatchId = initialMatch?.id ? String(initialMatch.id) : null;
  const loadedMatchIdRef = useRef<string | null>(initialMatchId);

  useEffect(() => {
    let isCancelled = false;

    async function syncMatchData() {
      const targetId = activeUrlId || initialMatchId;
      if (!targetId) return;

      if (loadedMatchIdRef.current !== String(targetId)) {
        setIsLoading(true);
      }
      try {
        const fetched = await getMatchById(targetId);
        if (isCancelled) return;

        if (fetched) {
          const isMatchLive = ['IN_PLAY', 'PAUSED', 'LIVE'].includes(fetched.status);
          const [espnData, relatedData, remoteTactics] = await Promise.all([
            fetchEspnMatchSummary(fetched.id, fetched.competition_id).catch(() => null),
            getRelatedMatches(fetched.competition_id, fetched.id, 8).catch(() => ({
              highlights: [],
              fixtures: [],
            })),
            fetchMatchTactics(fetched.id, fetched.competition_id, isMatchLive).catch(() => null),
          ]);

          if (isCancelled) return;

          const mergedMatch: MatchRecord = {
            ...fetched,
            home_color: espnData?.home_color || fetched.home_color,
            away_color: espnData?.away_color || fetched.away_color,
            status: espnData?.status || fetched.status,
            home_score: espnData?.home_score != null ? espnData.home_score : fetched.home_score,
            away_score: espnData?.away_score != null ? espnData.away_score : fetched.away_score,
            display_clock: espnData?.display_clock || fetched.display_clock,
            statistics: espnData?.statistics || fetched.statistics,
            formations: espnData?.formations || fetched.formations,
            editorial_headline: espnData?.editorial_headline || fetched.editorial_headline,
            editorial_story: espnData?.editorial_story || fetched.editorial_story,
            editorial_source: espnData?.editorial_source || fetched.editorial_source,
            events: espnData?.events || fetched.events,
          };

          const recap = isCleanEditorialStory(mergedMatch.editorial_story)
            ? mergedMatch.editorial_story!
            : remoteTactics?.ai_tactical_brief?.summary ||
              generateAlgorithmicTacticalRecap(mergedMatch);

          loadedMatchIdRef.current = String(mergedMatch.id);
          setMatch(mergedMatch);
          setEspnSummary(espnData);
          setTactics(remoteTactics || buildClientFallbackTactics(mergedMatch, espnData));
          setRecapAnalysis(recap);
          setRelated(relatedData);
        } else if (typeof window !== 'undefined') {
          const urlParams = new URLSearchParams(window.location.search);
          const home = urlParams.get('home');
          const away = urlParams.get('away');
          const comp = urlParams.get('comp') || 'Match Centre';
          const vid = urlParams.get('vid');
          const date = urlParams.get('date') || new Date().toISOString();
          const homeCrest = urlParams.get('homeCrest');
          const awayCrest = urlParams.get('awayCrest');

          if (home && away) {
            const fallbackRecord: MatchRecord = {
              id: targetId,
              competition_id: 'CUP',
              competition_name: comp,
              utc_date: date,
              status: 'FINISHED',
              home_team: home,
              away_team: away,
              home_team_name: home,
              away_team_name: away,
              home_team_crest: homeCrest,
              away_team_crest: awayCrest,
              highlight_video_id: vid,
            };

            const [espnData, remoteTactics] = await Promise.all([
              fetchEspnMatchSummary(targetId).catch(() => null),
              fetchMatchTactics(targetId).catch(() => null),
            ]);
            if (espnData) {
              fallbackRecord.home_color = espnData.home_color;
              fallbackRecord.away_color = espnData.away_color;
              fallbackRecord.statistics = espnData.statistics;
              fallbackRecord.formations = espnData.formations;
              fallbackRecord.editorial_headline = espnData.editorial_headline;
              fallbackRecord.editorial_story = espnData.editorial_story;
              fallbackRecord.editorial_source = espnData.editorial_source;
              fallbackRecord.events = espnData.events;
              setEspnSummary(espnData);
            }

            const recap = isCleanEditorialStory(fallbackRecord.editorial_story)
              ? fallbackRecord.editorial_story!
              : generateAlgorithmicTacticalRecap(fallbackRecord);

            setMatch(fallbackRecord);
            setTactics(remoteTactics || buildClientFallbackTactics(fallbackRecord, espnData));
            setRecapAnalysis(recap);
          }
        }
      } catch (err) {
        console.error('[useMatchDetailData] Failed to load match for URL:', targetId, err);
      } finally {
        if (!isCancelled) setIsLoading(false);
      }
    }

    syncMatchData();
    return () => {
      isCancelled = true;
    };
  }, [activeUrlId, initialMatchId, refreshTrigger]);

  const matchId = match?.id;
  const matchStatus = match?.status;
  const matchCompId = match?.competition_id;

  useEffect(() => {
    if (!matchId || !matchStatus) return;
    const isLive = ['IN_PLAY', 'PAUSED', 'LIVE'].includes(matchStatus);
    if (!isLive) return;

    let isCancelled = false;
    async function pollLiveUpdate() {
      if (!matchId) return;
      try {
        const [freshMatch, espnData, remoteTactics] = await Promise.all([
          getMatchById(String(matchId)).catch(() => null),
          fetchEspnMatchSummary(matchId, matchCompId, true).catch(() => null),
          fetchMatchTactics(String(matchId), matchCompId, true, true).catch(() => null),
        ]);
        if (isCancelled || (!freshMatch && !espnData && !remoteTactics)) return;
        if (espnData) setEspnSummary(espnData);

        let fallbackTactics: MatchTacticsResponse | null = null;
        setMatch((prev) => {
          if (!prev) return null;
          const base = freshMatch || prev;
          const next = {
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
          if (!remoteTactics && espnData) {
            fallbackTactics = buildClientFallbackTactics(next, espnData);
          }
          return next;
        });
        if (remoteTactics) setTactics(remoteTactics);
        else if (fallbackTactics) setTactics(fallbackTactics);
      } catch (err) {
        console.warn('[useMatchDetailData] Live poll error:', err);
      }
    }

    const interval = setInterval(pollLiveUpdate, 8_000);
    return () => {
      isCancelled = true;
      clearInterval(interval);
    };
  }, [matchId, matchStatus, matchCompId]);

  const showMatchAds = match ? isSubstantiveMatchContent(match) : false;
  return { match, espnSummary, tactics, recapAnalysis, related, isLoading, refetch, showMatchAds };
}
