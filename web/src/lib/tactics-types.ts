export type TacticsDataTier = 'TIER_1_SPATIAL' | 'TIER_2_BOXSCORE' | 'TIER_3_BASIC';

export interface TacticsTeamMetaDto {
  id: string;
  name: string;
  short_name?: string;
  crest?: string;
  color: string;
  alternate_color?: string;
  score: number;
  shootout_score?: number | null;
  formation?: string;
}

export interface VenueInfoDto {
  name?: string;
  city?: string;
  country?: string;
  capacity?: number;
  year_built?: number;
  attendance?: number;
  source?: string;
}

export interface OfficialInfoDto {
  name: string;
  role?: string;
}

export interface XGRacePointDto {
  minute: number;
  home_xg: number;
  away_xg: number;
}

export interface XGSummaryDto {
  home: number;
  away: number;
  home_shots: number;
  away_shots: number;
  home_on_target?: number;
  away_on_target?: number;
  home_big_chances?: number;
  away_big_chances?: number;
  is_estimated: boolean;
}

export interface MomentumBinDto {
  minute: number;
  label: string;
  home_pressure: number;
  away_pressure: number;
  net: number;
}

export interface ShotEventDto {
  id: string;
  minute: number;
  clock: string;
  period: number;
  side: 'home' | 'away';
  team_name: string;
  player: string;
  assist?: string | null;
  x: number;
  y: number;
  target_x?: number | null;
  target_y?: number | null;
  goal_y?: number | null;
  xg: number;
  is_goal: boolean;
  is_on_target: boolean;
  is_big_chance: boolean;
  outcome: string;
  body_part: string;
}

export interface PassNodeDto {
  id: string;
  name: string;
  jersey?: string;
  role?: string;
  x: number;
  y: number;
  touches: number;
  avg_xg_chain: number;
}

export interface PassLinkDto {
  from_id: string;
  to_id: string;
  from_name: string;
  to_name: string;
  count: number;
}

export interface PassNetworkSideDto {
  available: boolean;
  total_passes_analyzed: number;
  nodes: PassNodeDto[];
  links: PassLinkDto[];
}

export interface ZoneCellDto {
  col: number;
  row: number;
  label: string;
  home_share: number;
  events_count: number;
  is_zone14: boolean;
}

export interface ZoneControlDto {
  available: boolean;
  zone14_home_pct: number;
  zone14_away_pct: number;
  field_tilt_home_pct: number;
  final_third_entries_home: number;
  final_third_entries_away: number;
  cells: ZoneCellDto[];
}

export interface HeatmapPointDto {
  x: number;
  y: number;
  side: 'home' | 'away';
  weight: number;
  minute: number;
}

export interface TeamStatRowDto {
  key: string;
  label: string;
  home_value: string;
  away_value: string;
  home_numeric?: number | null;
  away_numeric?: number | null;
}

export interface PlayerRatingDto {
  id: string;
  name: string;
  jersey?: string | null;
  position?: string | null;
  formation_place?: number;
  side: 'home' | 'away';
  starter: boolean;
  rating: number;
  is_estimated?: boolean;
  goals: number;
  assists: number;
  shots: number;
  shots_on_target?: number;
  saves?: number;
  xg: number;
  passes: number;
  tackles: number;
  fouls_committed?: number;
  yellow_cards: number;
  red_cards: number;
}

export interface AiTacticalBriefDto {
  source: string;
  headline: string;
  summary: string;
  key_points: string[];
  generated_at: string;
}

export interface MatchTacticsResponse {
  match_id: number;
  competition_code: string;
  status: string;
  home_team: TacticsTeamMetaDto;
  away_team: TacticsTeamMetaDto;
  data_tier: TacticsDataTier;
  xg_model_version: string;
  xg_summary: XGSummaryDto;
  momentum_bins: MomentumBinDto[];
  shot_map: ShotEventDto[];
  pass_network: { home: PassNetworkSideDto; away: PassNetworkSideDto };
  zone_control: ZoneControlDto;
  heatmap_points: HeatmapPointDto[];
  team_stats: TeamStatRowDto[];
  player_ratings: PlayerRatingDto[];
  key_events: Array<Record<string, unknown>>;
  xg_race?: XGRacePointDto[];
  venue?: VenueInfoDto;
  officials?: OfficialInfoDto[];
  ai_tactical_brief: AiTacticalBriefDto;
  generated_at: string;
}
