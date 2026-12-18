/**
 * FootballClips PostgreSQL 16 Read-Only Public Catalog Client.
 * Target: Self-hosted PostgreSQL 16 on Oracle VM via PostgREST.
 * All write operations MUST use `@/lib/api-gateway` -> Go API Gateway.
 */
import { createReadOnlyPostgrestClient } from './database-client';
import { POSTGREST_URL } from './site-config';

export const database = createReadOnlyPostgrestClient(POSTGREST_URL);

export interface StarterPlayer {
  name: string;
  jersey?: string;
  position?: string;
  formationPlace?: string;
  jerseyImage?: string;
  stats?: Record<string, number>;
}

export interface TeamFormation {
  formation?: string;
  color?: string | null;
  starters?: StarterPlayer[];
}

export interface MatchFormations {
  home?: TeamFormation;
  away?: TeamFormation;
}

export interface MatchRecord {
  id: string;
  competition_id: string;
  competition_name: string;
  utc_date: string;
  status: string;
  home_team: string;
  away_team: string;
  home_team_name?: string;
  away_team_name?: string;
  home_team_crest?: string | null;
  away_team_crest?: string | null;
  home_score?: number | null;
  away_score?: number | null;
  home_penalties?: number | null;
  away_penalties?: number | null;
  highlight_video_id?: string | null;
  external_video_id?: string | null;
  viewer_availability?: 'available' | 'country_blocked' | 'not_found' | 'unavailable' | 'unknown' | null;
  playback_mode?: 'embed' | 'external' | 'unknown' | null;
  availability_verified?: boolean | null;
  backup_highlight_video_id?: string | null;
  recap_analysis?: string | null;
  slug?: string;
  matchday?: number;
  stage?: string;
  country_name?: string | null;
  country_logo?: string | null;
  season?: number;
  formations?: MatchFormations | null;
  statistics?: { home?: Record<string, string>; away?: Record<string, string> } | null;
  editorial_headline?: string | null;
  editorial_story?: string | null;
  editorial_source?: string | null;
  events?: MatchEvent[] | null;
  home_color?: string | null;
  away_color?: string | null;
  display_clock?: string | null;
  round_name?: string | null;
  youtube_region_info?: RegionRestriction | null;
  backup_youtube_region_info?: RegionRestriction | null;
  alt_videos?: AltVideo[] | null;
  updated_at?: string | null;
}

export interface MatchEvent {
  id: string;
  type: string;
  type_text: string;
  clock: string;
  period?: number;
  side: 'home' | 'away' | null;
  scoring_play?: boolean;
  player: string;
  assist?: string | null;
  text: string;
  x_coord?: number | null;
  y_coord?: number | null;
  target_x?: number | null;
  target_y?: number | null;
  goal_position_y?: number | null;
  seconds?: number | null;
}

/** An alternate highlight that opens countries the primary and backup miss. */
export interface AltVideo extends RegionRestriction {
  video_id: string;
}

export interface RegionRestriction {
  allowed?: string[];
  blocked?: string[];
  embeddable?: boolean;
}

export function isRegionSupported(region?: RegionRestriction | null, countryCode?: string | null): boolean {
  if (!region || !countryCode) return true;
  const upper = countryCode.toUpperCase().trim();
  if (region.allowed && region.allowed.length > 0) {
    return region.allowed.some((c) => c.toUpperCase() === upper);
  }
  if (region.blocked && region.blocked.length > 0) {
    return !region.blocked.some((c) => c.toUpperCase() === upper);
  }
  return true;
}

export interface StandingRecord {
  id: string;
  competition_code: string;
  competition_name: string;
  season: number;
  position: number;
  team_id: number;
  team_name: string;
  team_short_name?: string;
  crest_url?: string;
  played_games: number;
  won: number;
  draw: number;
  lost: number;
  points: number;
  goals_for: number;
  goals_against: number;
  goal_difference: number;
  form?: string;
}

export interface SupportedClubRecord {
  club_id: string;
  name: string;
  short_name: string;
  competition_code: string;
  crest_url: string;
}

export interface HighlightCursor {
  date: string;
  id: string;
}

export function normalizeMatch(row: Record<string, unknown>): MatchRecord {
  const home = String(row.home_team_name || row.home_team || 'Home');
  const away = String(row.away_team_name || row.away_team || 'Away');
  return {
    ...(row as unknown as MatchRecord),
    id: String(row.id ?? ''),
    home_team: home,
    away_team: away,
    home_team_name: home,
    away_team_name: away,
  };
}

export function escapePostgrestFilter(raw: string): string {
  return raw.replace(/[,().*%\\]/g, '').trim();
}

export {
  getRecentHighlights,
  getTopHighlightsGroupedByCompetition,
  getMatchesBySeason,
  getMatchById,
  getLiveMatches,
} from './database-catalog';
export {
  getFixturesByDate,
  getStandingsByCompetition,
  getRelatedMatches,
  getKnockoutMatchesByCompetition,
  getRecentAnalysisMatches,
} from './database-queries';
