import { MatchRecord } from './database';
import { EspnSummaryResult } from './espn';
import { API_GATEWAY_URL } from './site-config';
import type {
  MatchTacticsResponse,
  ShotEventDto,
  TacticsDataTier,
} from './tactics-types';

export * from './tactics-types';

const tacticsMemoryCache = new Map<string, { data: MatchTacticsResponse; exp: number }>();

export async function fetchMatchTactics(
  matchId: string | number,
  compCode?: string,
  isLive = false,
  skipCache = false,
): Promise<MatchTacticsResponse | null> {
  const key = `${matchId}_${compCode || ''}`;
  const now = Date.now();
  const cached = tacticsMemoryCache.get(key);
  if (!skipCache && cached && now < cached.exp) return cached.data;

  const qs = compCode ? `?code=${encodeURIComponent(compCode)}` : '';
  try {
    const res = await fetch(`${API_GATEWAY_URL}/v1/matches/${matchId}/tactics${qs}`, {
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return cached?.data || null;
    const data = (await res.json()) as MatchTacticsResponse;
    tacticsMemoryCache.set(key, { data, exp: now + (isLive ? 25_000 : 300_000) });
    return data;
  } catch {
    return cached?.data || null;
  }
}

export function buildClientFallbackTactics(
  match: MatchRecord,
  summary?: EspnSummaryResult | null,
): MatchTacticsResponse {
  const events = summary?.events || match.events || [];
  const stats = summary?.statistics || match.statistics;
  const shotEvents: ShotEventDto[] = events
    .filter((ev) => ev.x_coord != null && ev.y_coord != null && (ev.side === 'home' || ev.side === 'away'))
    .filter((ev) => {
      const t = (ev.type_text || ev.type || '').toLowerCase();
      return ev.scoring_play || t.includes('shot') || t.includes('goal') || t.includes('attempt');
    })
    .map((ev) => mapFallbackShotEvent(ev, match));

  const hShots = Number(stats?.home?.totalShots || shotEvents.filter((s) => s.side === 'home').length || 0);
  const aShots = Number(stats?.away?.totalShots || shotEvents.filter((s) => s.side === 'away').length || 0);
  const hasStats = Boolean(stats?.home && Object.keys(stats.home).length >= 2);
  const tier: TacticsDataTier =
    shotEvents.length >= 3 ? 'TIER_1_SPATIAL' : hasStats ? 'TIER_2_BOXSCORE' : 'TIER_3_BASIC';

  const homeLabel = match.home_team_name || match.home_team || 'Home';
  const awayLabel = match.away_team_name || match.away_team || 'Away';

  return {
    match_id: Number(match.id) || 0,
    competition_code: match.competition_id || 'PL',
    status: match.status,
    data_tier: tier,
    xg_model_version: 'client-fallback-v1',
    home_team: {
      id: `home_${match.id}`,
      name: homeLabel,
      color: match.home_color || '#DFFF00',
      score: match.home_score ?? 0,
    },
    away_team: {
      id: `away_${match.id}`,
      name: awayLabel,
      color: match.away_color || '#38BDF8',
      score: match.away_score ?? 0,
    },
    xg_summary: {
      home: Number((hShots * 0.11).toFixed(2)),
      away: Number((aShots * 0.11).toFixed(2)),
      home_shots: hShots,
      away_shots: aShots,
      is_estimated: tier !== 'TIER_1_SPATIAL',
    },
    momentum_bins: [],
    shot_map: shotEvents,
    pass_network: {
      home: { available: false, total_passes_analyzed: 0, nodes: [], links: [] },
      away: { available: false, total_passes_analyzed: 0, nodes: [], links: [] },
    },
    zone_control: {
      available: false,
      zone14_home_pct: 50,
      zone14_away_pct: 50,
      field_tilt_home_pct: 50,
      final_third_entries_home: 0,
      final_third_entries_away: 0,
      cells: [],
    },
    heatmap_points: shotEvents.map((s) => ({
      x: s.x,
      y: s.y,
      side: s.side,
      weight: s.is_goal ? 1 : 0.8,
      minute: s.minute,
    })),
    team_stats: [],
    player_ratings: [],
    key_events: [],
    ai_tactical_brief: {
      source: 'deterministic_grounded',
      headline: `${match.home_team_name} ${match.home_score ?? 0}-${match.away_score ?? 0} ${match.away_team_name}`,
      summary:
        tier === 'TIER_1_SPATIAL'
          ? 'Built from available spatial match events.'
          : 'Boxscore telemetry summary; granular spatial coordinates are unavailable for this competition.',
      key_points: [],
      generated_at: new Date().toISOString(),
    },
    generated_at: new Date().toISOString(),
  };
}

function mapFallbackShotEvent(
  ev: NonNullable<EspnSummaryResult['events']>[number],
  match: MatchRecord,
): ShotEventDto {
  const isGoal = Boolean(ev.scoring_play || ev.type === 'goal');
  const side: 'home' | 'away' = ev.side === 'away' ? 'away' : 'home';
  const minute = parseInt(ev.clock, 10) || 45;
  const scale = (v: number) => (v <= 1.001 ? Math.round(v * 1000) / 10 : v);
  return {
    id: ev.id,
    minute,
    clock: ev.clock || `${minute}'`,
    period: ev.period || (minute > 45 ? 2 : 1),
    side,
    team_name: side === 'away' ? (match.away_team_name || match.away_team) : (match.home_team_name || match.home_team),
    player: ev.player,
    assist: ev.assist ?? null,
    x: scale(Number(ev.x_coord)),
    y: scale(Number(ev.y_coord)),
    xg: isGoal ? 0.38 : 0.11,
    is_goal: isGoal,
    is_on_target: isGoal || ev.type === 'shot_saved' || Boolean(ev.type_text?.toLowerCase().includes('save')),
    is_big_chance: isGoal,
    outcome: isGoal ? 'Goal' : ev.type_text || ev.text || ev.type,
    body_part: 'Right Foot',
  };
}
