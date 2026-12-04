import { database, escapePostgrestFilter, normalizeMatch } from '@/lib/database';
import { fetchMatchTactics, type ShotEventDto } from '@/lib/tactics-client';

export interface ClubSpatialAggregate {
  teamName: string;
  matchesAnalyzed: number;
  hasSpatialData: boolean;
  totalShots: number;
  totalGoals: number;
  totalXg: number;
  leftWingPct: number;
  zone14Pct: number;
  rightWingPct: number;
  zone14Entries: number;
  avgPossession: number | null;
  shots: ShotEventDto[];
}

function flipSide(side: 'home' | 'away', isClubAway: boolean): 'home' | 'away' {
  if (!isClubAway) return side;
  return side === 'home' ? 'away' : 'home';
}

function buildEmptyAggregate(teamName: string): ClubSpatialAggregate {
  return {
    teamName,
    matchesAnalyzed: 0,
    hasSpatialData: false,
    totalShots: 0,
    totalGoals: 0,
    totalXg: 0,
    leftWingPct: 0,
    zone14Pct: 0,
    rightWingPct: 0,
    zone14Entries: 0,
    avgPossession: null,
    shots: [],
  };
}

function summarizeZoneCorridors(shots: ShotEventDto[]): {
  leftWingPct: number;
  zone14Pct: number;
  rightWingPct: number;
  zone14Entries: number;
} {
  if (shots.length === 0) {
    return { leftWingPct: 0, zone14Pct: 0, rightWingPct: 0, zone14Entries: 0 };
  }
  let left = 0;
  let center = 0;
  let right = 0;
  for (const s of shots) {
    if (s.y < 34) left += 1;
    else if (s.y > 66) right += 1;
    else center += 1;
  }
  const n = shots.length;
  return {
    leftWingPct: Math.round((left / n) * 100),
    zone14Pct: Math.round((center / n) * 100),
    rightWingPct: Math.round((right / n) * 100),
    zone14Entries: center,
  };
}

export async function fetchClubRealSpatialAggregate(
  teamName: string,
  competitionId?: string,
): Promise<ClubSpatialAggregate> {
  const token = escapePostgrestFilter(teamName.trim());
  if (!token) return buildEmptyAggregate(teamName);
  try {
    let query = database
      .from('matches')
      .select<Record<string, unknown>[]>('id,competition_id,home_team_name,away_team_name,status')
      .eq('status', 'FINISHED')
      .or(`home_team_name.ilike.%${token}%,away_team_name.ilike.%${token}%`)
      .order('utc_date', { ascending: false })
      .limit(4);
    if (competitionId) query = query.eq('competition_id', competitionId);
    const { data } = await query;
    const matches = (data || []).map(normalizeMatch);
    if (matches.length === 0) return buildEmptyAggregate(teamName);

    const tacticsList = await Promise.all(
      matches.map((m) => fetchMatchTactics(m.id, m.competition_id)),
    );
    return reduceClubTactics(teamName, matches, tacticsList);
  } catch {
    return buildEmptyAggregate(teamName);
  }
}

function extractMatchClubTelemetry(
  match: ReturnType<typeof normalizeMatch>,
  tactics: NonNullable<Awaited<ReturnType<typeof fetchMatchTactics>>>,
  clubKey: string,
) {
  const isAway = (match.away_team_name || '').toLowerCase().includes(clubKey);
  const sideKey = isAway ? 'away' : 'home';
  const xg = isAway ? tactics.xg_summary?.away || 0 : tactics.xg_summary?.home || 0;
  const posStat = tactics.team_stats?.find((s) => /possession/i.test(s.label));
  const rawPos = posStat ? (isAway ? (posStat.away_numeric ?? parseFloat(posStat.away_value)) : (posStat.home_numeric ?? parseFloat(posStat.home_value))) : NaN;
  const possession = Number.isFinite(rawPos) ? rawPos : null;
  const shots = (tactics.shot_map || [])
    .filter((s) => s.side === sideKey)
    .map((s) => ({
      ...s,
      side: flipSide(s.side, isAway),
      x: isAway ? Math.round((100 - s.x) * 10) / 10 : s.x,
      y: isAway ? Math.round((100 - s.y) * 10) / 10 : s.y,
    }));
  return { xg, possession, shots };
}

function reduceClubTactics(
  teamName: string,
  matches: ReturnType<typeof normalizeMatch>[],
  tacticsList: Awaited<ReturnType<typeof fetchMatchTactics>>[],
): ClubSpatialAggregate {
  const clubKey = teamName.toLowerCase();
  const clubShots: ShotEventDto[] = [];
  const possessions: number[] = [];
  let matchesAnalyzed = 0;
  let totalXg = 0;

  matches.forEach((m, i) => {
    const t = tacticsList[i];
    if (!t) return;
    matchesAnalyzed += 1;
    const item = extractMatchClubTelemetry(m, t, clubKey);
    totalXg += item.xg;
    if (item.possession != null) possessions.push(item.possession);
    clubShots.push(...item.shots);
  });

  const avgPossession = possessions.length > 0
    ? Math.round((possessions.reduce((a, b) => a + b, 0) / possessions.length) * 10) / 10
    : null;

  return {
    teamName,
    matchesAnalyzed,
    hasSpatialData: clubShots.length > 0,
    totalShots: clubShots.length,
    totalGoals: clubShots.filter((s) => s.is_goal).length,
    totalXg: Math.round(totalXg * 100) / 100,
    ...summarizeZoneCorridors(clubShots),
    avgPossession,
    shots: clubShots,
  };
}
