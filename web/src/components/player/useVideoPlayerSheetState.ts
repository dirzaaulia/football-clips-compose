'use client';

import { useState, useEffect, useCallback } from 'react';
import { MatchRecord, isRegionSupported, getMatchById } from '@/lib/database';
import { fetchEspnMatchSummary } from '@/lib/espn';
import { PlayerErrorType } from './PlayerErrorOverlay';

interface StreamOverride {
  key: string; videoId?: string | null; switched?: boolean; error?: PlayerErrorType; loading?: boolean; retryNonce?: number;
}

function mergeMatchData(
  prev: MatchRecord | null, freshMatch: MatchRecord | null, data: Awaited<ReturnType<typeof fetchEspnMatchSummary>> | null,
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

function resolveDefaultStream(primaryVideoId: string | null, backupVideoId: string | null, isPrimaryAllowed: boolean, isBackupAllowed: boolean) {
  if (!primaryVideoId && !backupVideoId) return { videoId: null, switched: false, error: 'NONE' as PlayerErrorType, loading: false };
  if (!isPrimaryAllowed && isBackupAllowed && backupVideoId) return { videoId: backupVideoId, switched: true, error: 'NONE' as PlayerErrorType, loading: true };
  if (!isPrimaryAllowed && !isBackupAllowed) return { videoId: null, switched: false, error: 'REGION_BLOCKED' as PlayerErrorType, loading: false };
  return { videoId: primaryVideoId, switched: false, error: 'NONE' as PlayerErrorType, loading: Boolean(primaryVideoId) };
}

function useMatchEnrichment(match: MatchRecord | null, enrichedMatch: MatchRecord | null, isOpen: boolean, setEnrichedState: React.Dispatch<React.SetStateAction<{ id: string; record: MatchRecord } | null>>) {
  useEffect(() => {
    if (!match) return;
    let cancelled = false;
    const id = String(match.id);
    const isNotFinished = match.status !== 'FINISHED' && match.status !== 'AWARDED';
    if (!isNotFinished && match.statistics && match.events) return;
    Promise.all([getMatchById(id).catch(() => null), fetchEspnMatchSummary(match.id, match.competition_id, isNotFinished).catch(() => null)])
      .then(([fresh, data]) => {
        if (!cancelled && (fresh || data)) {
          setEnrichedState((prev) => {
            const merged = mergeMatchData(prev?.id === id ? prev.record : match, fresh, data);
            return merged ? { id, record: merged } : prev;
          });
        }
      });
    return () => { cancelled = true; };
  }, [match, setEnrichedState]);

  useEffect(() => {
    if (!isOpen || !enrichedMatch || !['IN_PLAY', 'PAUSED', 'LIVE'].includes(enrichedMatch.status)) return;
    let cancelled = false;
    const id = String(enrichedMatch.id);
    const poll = setInterval(async () => {
      try {
        const [fresh, data] = await Promise.all([getMatchById(id).catch(() => null), fetchEspnMatchSummary(id, enrichedMatch.competition_id, true).catch(() => null)]);
        if (!cancelled && (fresh || data)) {
          setEnrichedState((prev) => {
            const merged = mergeMatchData(prev?.id === id ? prev.record : enrichedMatch, fresh, data);
            return merged ? { id, record: merged } : prev;
          });
        }
      } catch { /* ignore transient poll failure */ }
    }, 8000);
    return () => { cancelled = true; clearInterval(poll); };
  }, [isOpen, enrichedMatch, setEnrichedState]);
}

function useStreamWatchdogAndMessages(
  streamKey: string, activeVideoId: string | null, backupVideoId: string | null,
  hasSwitchedToBackup: boolean, isBackupAllowed: boolean, errorState: PlayerErrorType,
  isLoading: boolean, retryNonce: number, setStreamOverride: React.Dispatch<React.SetStateAction<StreamOverride>>,
) {
  useEffect(() => {
    if (!activeVideoId || errorState !== 'NONE' || !isLoading) return;
    const timer = setTimeout(() => {
      const canFallback = backupVideoId && !hasSwitchedToBackup && backupVideoId !== activeVideoId && isBackupAllowed;
      setStreamOverride(canFallback
        ? { key: streamKey, videoId: backupVideoId, switched: true, error: 'NONE', loading: true, retryNonce }
        : { key: streamKey, videoId: activeVideoId, switched: hasSwitchedToBackup, error: 'TIMEOUT_ERROR', loading: false, retryNonce });
    }, 7000);
    return () => clearTimeout(timer);
  }, [activeVideoId, errorState, isLoading, backupVideoId, hasSwitchedToBackup, isBackupAllowed, retryNonce, streamKey, setStreamOverride]);

  useEffect(() => {
    function handleMessage(e: MessageEvent) {
      if (e.origin !== 'https://www.youtube.com' && e.origin !== 'https://www.youtube-nocookie.com') return;
      try {
        const data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
        if (data?.event === 'onReady' || data?.info === 1) {
          setStreamOverride((prev) => ({ ...(prev.key === streamKey ? prev : { key: streamKey }), key: streamKey, loading: false }));
        }
        const code = Number(data?.info);
        if (data?.event === 'onError' || code === 101 || code === 150 || code === 100) {
          const canFallback = (code === 101 || code === 150 || code === 100) && backupVideoId && !hasSwitchedToBackup && backupVideoId !== activeVideoId && isBackupAllowed;
          if (canFallback) setStreamOverride({ key: streamKey, videoId: backupVideoId, switched: true, error: 'NONE', loading: true, retryNonce });
          else if (code === 101 || code === 150 || code === 100) setStreamOverride({ key: streamKey, videoId: activeVideoId, switched: hasSwitchedToBackup, error: 'NOT_EMBEDDABLE', loading: false, retryNonce });
          else if (code === 2 || code === 5) setStreamOverride({ key: streamKey, videoId: activeVideoId, switched: hasSwitchedToBackup, error: 'USER_SIDE_ERROR', loading: false, retryNonce });
        }
      } catch { /* ignore non-JSON postMessage */ }
    }
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [activeVideoId, backupVideoId, hasSwitchedToBackup, isBackupAllowed, retryNonce, streamKey, setStreamOverride]);
}

export function useVideoPlayerSheetState(match: MatchRecord | null, isOpen: boolean, country: string | null) {
  const [enrichedState, setEnrichedState] = useState<{ id: string; record: MatchRecord } | null>(null);
  const [streamOverride, setStreamOverride] = useState<StreamOverride>({ key: '' });
  const enrichedMatch = match && enrichedState?.id === String(match.id) ? enrichedState.record : match;
  const primaryVideoId = match?.highlight_video_id || null;
  const backupVideoId = match?.backup_highlight_video_id || null;
  const isPrimaryAllowed = isRegionSupported(match?.youtube_region_info, country);
  const isBackupAllowed = isRegionSupported(match?.backup_youtube_region_info, country);
  const streamKey = `${match?.id ?? ''}:${country}:${primaryVideoId ?? ''}:${backupVideoId ?? ''}`;
  const defaults = resolveDefaultStream(primaryVideoId, backupVideoId, isPrimaryAllowed, isBackupAllowed);
  const active = streamOverride.key === streamKey ? streamOverride : null;
  const activeVideoId = active?.videoId !== undefined ? active.videoId : defaults.videoId;
  const hasSwitchedToBackup = active?.switched ?? defaults.switched;
  const errorState = active?.error ?? defaults.error;
  const isLoading = active?.loading ?? defaults.loading;
  const retryNonce = active?.retryNonce ?? 0;
  useMatchEnrichment(match, enrichedMatch, isOpen, setEnrichedState);
  useStreamWatchdogAndMessages(streamKey, activeVideoId, backupVideoId, hasSwitchedToBackup, isBackupAllowed, errorState, isLoading, retryNonce, setStreamOverride);
  const handleRetry = useCallback(() => {
    setStreamOverride({ key: streamKey, videoId: activeVideoId, switched: hasSwitchedToBackup, error: 'NONE', loading: true, retryNonce: retryNonce + 1 });
  }, [streamKey, activeVideoId, hasSwitchedToBackup, retryNonce]);
  const handleIframeLoad = useCallback(() => {
    setTimeout(() => setStreamOverride((prev) => ({ ...(prev.key === streamKey ? prev : { key: streamKey }), key: streamKey, loading: false })), 600);
  }, [streamKey]);
  return { enrichedMatch, activeVideoId, hasSwitchedToBackup, errorState, retryNonce, isLoading, handleRetry, handleIframeLoad };
}
