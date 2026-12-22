'use client';

import { useState, useEffect, useCallback } from 'react';
import { MatchRecord, isRegionSupported, getMatchById } from '@/lib/database';
import { fetchEspnMatchSummary } from '@/lib/espn';
import { PlayerErrorType } from './PlayerErrorOverlay';

interface StreamOverride {
  key: string;
  videoId?: string | null;
  switched?: boolean;
  error?: PlayerErrorType;
  loading?: boolean;
  retryNonce?: number;
}

function mergeMatchData(
  prev: MatchRecord | null,
  freshMatch: MatchRecord | null,
  data: Awaited<ReturnType<typeof fetchEspnMatchSummary>> | null,
): MatchRecord | null {
  if (!prev) return null;
  const base = freshMatch || prev;
  return {
    ...base,
    status: data?.status || base.status || prev.status,
    home_score: data?.home_score != null ? data.home_score : (base.home_score ?? prev.home_score),
    away_score: data?.away_score != null ? data.away_score : (base.away_score ?? prev.away_score),
    display_clock: data?.display_clock || base.display_clock || prev.display_clock,
    statistics: data?.statistics || base.statistics || prev.statistics,
    formations: data?.formations || base.formations || prev.formations,
    editorial_headline: data?.editorial_headline || base.editorial_headline || prev.editorial_headline,
    editorial_story: data?.editorial_story || base.editorial_story || prev.editorial_story,
    editorial_source: data?.editorial_source || base.editorial_source || prev.editorial_source,
    events: data?.events || base.events || prev.events,
  };
}

export function useVideoPlayerSheetState(
  match: MatchRecord | null,
  isOpen: boolean,
  country: string | null,
) {
  const [enrichedState, setEnrichedState] = useState<{ id: string; record: MatchRecord } | null>(null);
  const [streamOverride, setStreamOverride] = useState<StreamOverride>({ key: '' });

  const enrichedMatch = match && enrichedState?.id === String(match.id) ? enrichedState.record : match;

  const primaryVideoId = match?.highlight_video_id || null;
  const backupVideoId = match?.backup_highlight_video_id || null;
  const isPrimaryAllowed = isRegionSupported(match?.youtube_region_info, country);
  const isBackupAllowed = isRegionSupported(match?.backup_youtube_region_info, country);
  const streamKey = `${match?.id ?? ''}:${country}:${primaryVideoId ?? ''}:${backupVideoId ?? ''}`;

  let defaultVideoId: string | null = primaryVideoId;
  let defaultSwitched = false;
  let defaultError: PlayerErrorType = 'NONE';
  let defaultLoading = Boolean(primaryVideoId);

  if (!primaryVideoId && !backupVideoId) {
    defaultVideoId = null;
    defaultError = 'NONE';
    defaultLoading = false;
  } else if (!isPrimaryAllowed && isBackupAllowed && backupVideoId) {
    defaultVideoId = backupVideoId;
    defaultSwitched = true;
    defaultError = 'NONE';
    defaultLoading = true;
  } else if (!isPrimaryAllowed && !isBackupAllowed) {
    defaultVideoId = null;
    defaultError = 'REGION_BLOCKED';
    defaultLoading = false;
  }

  const activeOverride = streamOverride.key === streamKey ? streamOverride : null;
  const activeVideoId = activeOverride?.videoId !== undefined ? activeOverride.videoId : defaultVideoId;
  const hasSwitchedToBackup = activeOverride?.switched ?? defaultSwitched;
  const errorState = activeOverride?.error ?? defaultError;
  const isLoading = activeOverride?.loading ?? defaultLoading;
  const retryNonce = activeOverride?.retryNonce ?? 0;

  // Enrich match data if opened with partial data
  useEffect(() => {
    if (!match) return;
    let isCancelled = false;
    const matchIdStr = String(match.id);
    const isFinished = match.status === 'FINISHED' || match.status === 'AWARDED';
    const isNotFinished = !isFinished;
    const isMissingData = !match.statistics || !match.events;

    if (isNotFinished || isMissingData) {
      Promise.all([
        getMatchById(matchIdStr).catch(() => null),
        fetchEspnMatchSummary(match.id, match.competition_id, isNotFinished).catch(() => null),
      ]).then(([freshMatch, data]) => {
        if (!isCancelled && (freshMatch || data)) {
          setEnrichedState((prev) => {
            const base = prev?.id === matchIdStr ? prev.record : match;
            const merged = mergeMatchData(base, freshMatch, data);
            return merged ? { id: matchIdStr, record: merged } : prev;
          });
        }
      });
    }

    return () => {
      isCancelled = true;
    };
  }, [match]);

  // Real-time polling while live match SideSheet is open
  useEffect(() => {
    if (!isOpen || !enrichedMatch) return;
    const isLive = ['IN_PLAY', 'PAUSED', 'LIVE'].includes(enrichedMatch.status);
    if (!isLive) return;

    let isCancelled = false;
    const targetId = String(enrichedMatch.id);
    const targetCompetitionId = enrichedMatch.competition_id;
    const pollInterval = setInterval(async () => {
      try {
        const [freshMatch, data] = await Promise.all([
          getMatchById(targetId).catch(() => null),
          fetchEspnMatchSummary(targetId, targetCompetitionId, true).catch(() => null),
        ]);
        if (!isCancelled && (freshMatch || data)) {
          setEnrichedState((prev) => {
            const base = prev?.id === targetId ? prev.record : enrichedMatch;
            const merged = mergeMatchData(base, freshMatch, data);
            return merged ? { id: targetId, record: merged } : prev;
          });
        }
      } catch {
        // Polling failure ignored until next tick
      }
    }, 8000);

    return () => {
      isCancelled = true;
      clearInterval(pollInterval);
    };
  }, [isOpen, enrichedMatch]);

  // 7-Second Watchdog Timer for Stream Stalls
  useEffect(() => {
    if (!activeVideoId || errorState !== 'NONE' || !isLoading) return;
    const timer = setTimeout(() => {
      if (backupVideoId && !hasSwitchedToBackup && backupVideoId !== activeVideoId && isBackupAllowed) {
        setStreamOverride({
          key: streamKey,
          videoId: backupVideoId,
          switched: true,
          error: 'NONE',
          loading: true,
          retryNonce,
        });
      } else {
        setStreamOverride({
          key: streamKey,
          videoId: activeVideoId,
          switched: hasSwitchedToBackup,
          error: 'TIMEOUT_ERROR',
          loading: false,
          retryNonce,
        });
      }
    }, 7000);
    return () => clearTimeout(timer);
  }, [activeVideoId, errorState, isLoading, backupVideoId, hasSwitchedToBackup, isBackupAllowed, retryNonce, streamKey]);

  // YouTube Iframe PostMessage Error and Ready Interceptor
  useEffect(() => {
    function handleMessage(e: MessageEvent) {
      if (e.origin !== 'https://www.youtube.com' && e.origin !== 'https://www.youtube-nocookie.com') {
        return;
      }
      try {
        const data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
        if (data?.event === 'onReady' || data?.info === 1) {
          setStreamOverride((prev) => ({ ...(prev.key === streamKey ? prev : { key: streamKey }), key: streamKey, loading: false }));
        }
        if (data?.event === 'onError' || data?.info === 101 || data?.info === 150 || data?.info === 100) {
          const code = Number(data?.info);
          if (code === 101 || code === 150 || code === 100) {
            if (backupVideoId && !hasSwitchedToBackup && backupVideoId !== activeVideoId && isBackupAllowed) {
              setStreamOverride({ key: streamKey, videoId: backupVideoId, switched: true, error: 'NONE', loading: true, retryNonce });
            } else {
              setStreamOverride({ key: streamKey, videoId: activeVideoId, switched: hasSwitchedToBackup, error: 'NOT_EMBEDDABLE', loading: false, retryNonce });
            }
          } else if (code === 2 || code === 5) {
            setStreamOverride({ key: streamKey, videoId: activeVideoId, switched: hasSwitchedToBackup, error: 'USER_SIDE_ERROR', loading: false, retryNonce });
          }
        }
      } catch {
        // Non-JSON postMessage ignored
      }
    }
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [activeVideoId, backupVideoId, hasSwitchedToBackup, isBackupAllowed, retryNonce, streamKey]);

  const handleRetry = useCallback(() => {
    setStreamOverride({
      key: streamKey,
      videoId: activeVideoId,
      switched: hasSwitchedToBackup,
      error: 'NONE',
      loading: true,
      retryNonce: retryNonce + 1,
    });
  }, [streamKey, activeVideoId, hasSwitchedToBackup, retryNonce]);

  const handleIframeLoad = useCallback(() => {
    setTimeout(() => {
      setStreamOverride((prev) => ({ ...(prev.key === streamKey ? prev : { key: streamKey }), key: streamKey, loading: false }));
    }, 600);
  }, [streamKey]);

  return {
    enrichedMatch,
    activeVideoId,
    hasSwitchedToBackup,
    errorState,
    retryNonce,
    isLoading,
    handleRetry,
    handleIframeLoad,
  };
}
