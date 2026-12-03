import { isRegionSupported, MatchRecord } from '@/lib/database';
import { EspnSummaryResult } from '@/lib/espn';
import { WebPitchPlay } from './WebPitchRadar';
import { extractScorerDisplayName } from './MatchScrubberStrip';

export function resolveRegionVideoId(
  match: MatchRecord,
  country: string | null,
): string | null | undefined {
  const primary = match.highlight_video_id;
  const backup = match.backup_highlight_video_id;
  if (!country) return primary || backup;
  if (primary && isRegionSupported(match.youtube_region_info, country)) {
    return primary;
  }
  if (backup && isRegionSupported(match.backup_youtube_region_info, country)) {
    return backup;
  }
  return null;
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
