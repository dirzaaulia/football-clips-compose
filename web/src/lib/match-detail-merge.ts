import { MatchRecord } from '@/lib/database';
import { EspnSummaryResult } from '@/lib/espn';

/** Overlays live ESPN summary fields onto the stored match record, keeping stored values where ESPN is silent. */
export function mergeEspnIntoMatch(fetched: MatchRecord, espnData: EspnSummaryResult | null): MatchRecord {
  return {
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
}

/**
 * Builds a minimal record from deep-link query params (home, away, comp, vid, date, crests)
 * when the match is not in the database yet; null unless both team names are present.
 */
export function buildUrlFallbackRecord(targetId: string, search: string): MatchRecord | null {
  const urlParams = new URLSearchParams(search);
  const home = urlParams.get('home');
  const away = urlParams.get('away');
  if (!home || !away) return null;
  return {
    id: targetId,
    competition_id: 'CUP',
    competition_name: urlParams.get('comp') || 'Match Centre',
    utc_date: urlParams.get('date') || new Date().toISOString(),
    status: 'FINISHED',
    home_team: home,
    away_team: away,
    home_team_name: home,
    away_team_name: away,
    home_team_crest: urlParams.get('homeCrest'),
    away_team_crest: urlParams.get('awayCrest'),
    highlight_video_id: urlParams.get('vid'),
  };
}
