import { useState, useEffect } from 'react';
import { isRegionSupported, MatchRecord, RegionRestriction } from '@/lib/database';
import { API_GATEWAY_URL } from '@/lib/site-config';
import { EspnSummaryResult } from '@/lib/espn';
import { WebPitchPlay } from './WebPitchRadar';
import { extractScorerDisplayName } from './MatchScrubberStrip';

export interface ServerPlaybackResolution {
  video_id: string;
  playback_mode: 'embed' | 'external' | 'region_blocked' | 'unavailable';
  blocked_country?: string;
  reason?: string;
}

export async function fetchServerMatchPlayback(
  matchId: string | number,
  country?: string | null,
): Promise<ServerPlaybackResolution | null> {
  const qs = country ? `?country=${encodeURIComponent(country)}` : '';
  try {
    const res = await fetch(`${API_GATEWAY_URL}/v1/matches/${matchId}/playback${qs}`, {
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) return null;
    return (await res.json()) as ServerPlaybackResolution;
  } catch {
    return null;
  }
}

export function useServerMatchPlayback(
  matchId: string | number | undefined,
  country?: string | null,
): ServerPlaybackResolution | null {
  const key = matchId ? `${matchId}:${country ?? ''}` : '';
  const [state, setState] = useState<{ key: string; data: ServerPlaybackResolution | null }>({ key: '', data: null });
  useEffect(() => {
    if (!matchId) return;
    let cancelled = false;
    fetchServerMatchPlayback(matchId, country).then((res) => {
      if (!cancelled) setState({ key, data: res && res.video_id ? res : null });
    });
    return () => {
      cancelled = true;
    };
  }, [matchId, country, key]);
  return state.key === key ? state.data : null;
}

export function resolveMatchPlaybackProps(
  match: MatchRecord,
  country: string | null,
  serverPlayback: ServerPlaybackResolution | null,
): { playerVideoId: string | null; activeVideoId: string | null; isRegionBlocked: boolean; effectivePlaybackMode: 'embed' | 'external' } {
  const activeVideoId =
    serverPlayback?.playback_mode === 'region_blocked'
      ? null
      : (serverPlayback?.video_id || resolveRegionVideoId(match, country) || null);
  const fallbackVideoId = match.highlight_video_id || match.backup_highlight_video_id || null;
  const isRegionBlocked =
    serverPlayback?.playback_mode === 'region_blocked' || Boolean(fallbackVideoId && !activeVideoId);
  const playerVideoId = isRegionBlocked ? null : (activeVideoId || fallbackVideoId);
  const activeReg =
    playbackCandidates(match).find((c) => c.id === activeVideoId)?.region ?? match.youtube_region_info;
  const effectivePlaybackMode =
    serverPlayback?.playback_mode === 'external' ||
    isRegionBlocked ||
    match.playback_mode === 'external' ||
    activeReg?.embeddable === false
      ? 'external'
      : 'embed';
  return { playerVideoId, activeVideoId, isRegionBlocked, effectivePlaybackMode };
}

interface PlaybackCandidate {
  id: string;
  region: RegionRestriction | null | undefined;
}

/** Every linked video in order: primary, backup, then the alternates that open more countries. */
export function playbackCandidates(match: MatchRecord): PlaybackCandidate[] {
  const out: PlaybackCandidate[] = [];
  if (match.highlight_video_id) out.push({ id: match.highlight_video_id, region: match.youtube_region_info });
  if (match.backup_highlight_video_id) {
    out.push({ id: match.backup_highlight_video_id, region: match.backup_youtube_region_info });
  }
  for (const alt of match.alt_videos ?? []) {
    if (alt.video_id) out.push({ id: alt.video_id, region: alt });
  }
  return out;
}

/** The video this viewer's country can watch: embeddable first, then any, in link order. Null when all are blocked. */
export function resolveRegionVideoId(
  match: MatchRecord,
  country: string | null,
): string | null | undefined {
  const open = playbackCandidates(match).filter((c) => isRegionSupported(c.region, country));
  const chosen = open.find((c) => c.region?.embeddable !== false) ?? open[0];
  return chosen?.id ?? null;
}

export function derivePitchPlays(
  match: MatchRecord,
  espnSummary?: EspnSummaryResult | null,
): WebPitchPlay[] {
  const rawEvents =
    espnSummary?.events && espnSummary.events.length > 0
      ? espnSummary.events
      : match.events || [];
  const homeLabel = match.home_team_name || match.home_team;
  const awayLabel = match.away_team_name || match.away_team;
  if (rawEvents.length === 0) return [];

  return rawEvents.map((e, idx) => {
    const isHome = e.side !== 'away';
    const t = (e.type || e.type_text || 'Play').toLowerCase();
    const isGoal = Boolean(
      e.scoring_play || (t.includes('goal') && !t.includes('kick') && !t.includes('attempt')),
    );
    const isShot = t.includes('shot') || t.includes('attempt') || t.includes('saved');
    const hasCoords = e.x_coord != null && e.y_coord != null;
    const xPct = hasCoords ? Math.round(e.x_coord! > 1 ? e.x_coord! : e.x_coord! * 100) : undefined;
    const yPct = hasCoords ? Math.round(e.y_coord! > 1 ? e.y_coord! : e.y_coord! * 100) : undefined;
    const txPct =
      e.target_x != null ? Math.round(e.target_x > 1 ? e.target_x : e.target_x * 100) : null;
    const tyPct =
      e.target_y != null ? Math.round(e.target_y > 1 ? e.target_y : e.target_y * 100) : null;
    const cleanPlayer = extractScorerDisplayName(e);

    return {
      id: e.id || `evt-${idx}`,
      clock: e.clock || '',
      type: isGoal ? 'Goal' : isShot ? 'Shot' : e.type || 'Play',
      type_text: isGoal ? 'Goal' : isShot ? 'Shot' : e.type_text || e.type || 'Play',
      text: e.text || e.type_text || 'Match Event',
      player: cleanPlayer !== 'Scorer' ? cleanPlayer : isHome ? homeLabel : awayLabel,
      assist: e.assist || undefined,
      team_name: isHome ? homeLabel : awayLabel,
      side: isHome ? 'home' : 'away',
      x_percent: xPct != null ? Math.max(2, Math.min(98, xPct)) : undefined,
      y_percent: yPct != null ? Math.max(4, Math.min(96, yPct)) : undefined,
      target_x: txPct,
      target_y: tyPct,
      goal_position_y: e.goal_position_y,
      period: e.period,
      seconds: e.seconds,
    };
  });
}
