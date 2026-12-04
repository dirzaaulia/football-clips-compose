import { database, escapePostgrestFilter, normalizeMatch, type MatchRecord, type StandingRecord } from '@/lib/database';

export interface ClubAnalyticsSummary {
  teamName: string;
  crestUrl?: string | null;
  position: number;
  played: number;
  won: number;
  draw: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  ppg: number;
  goalsPerMatch: number;
  concededPerMatch: number;
  estimatedXg: number;
  expectedPoints: number;
  pointsDelta: number;
  cleanSheetEst: number;
  form: string[];
  formPointsLast5: number;
}

export function computeClubAnalyticsFromStandings(
  standings: StandingRecord[],
): ClubAnalyticsSummary[] {
  return standings.map((s) => {
    const played = Math.max(1, s.played_games || 1);
    const gf = s.goals_for ?? 0;
    const ga = s.goals_against ?? 0;
    const pts = s.points ?? 0;
    const ppg = Number((pts / played).toFixed(2));
    const goalsPerMatch = Number((gf / played).toFixed(2));
    const concededPerMatch = Number((ga / played).toFixed(2));

    const gfPow = Math.pow(Math.max(0.5, gf), 1.35);
    const gaPow = Math.pow(Math.max(0.5, ga), 1.35);
    const winRatio = gfPow / (gfPow + gaPow);
    const expectedPoints = Number((played * (winRatio * 2.65)).toFixed(1));
    const pointsDelta = Number((pts - expectedPoints).toFixed(1));
    const estimatedXg = Number((gf * 0.92 + s.won * 0.25).toFixed(1));
    const cleanSheetEst = Math.max(
      0,
      Math.min(played, Math.round(played * Math.exp(-concededPerMatch * 0.85))),
    );

    const form = (s.form || '')
      .replace(/[^WDL]/gi, '')
      .toUpperCase()
      .split('')
      .slice(-5);
    const formPointsLast5 = form.reduce((acc, r) => acc + (r === 'W' ? 3 : r === 'D' ? 1 : 0), 0);

    return {
      teamName: s.team_name,
      crestUrl: s.crest_url,
      position: s.position,
      played: s.played_games,
      won: s.won,
      draw: s.draw,
      lost: s.lost,
      goalsFor: gf,
      goalsAgainst: ga,
      goalDiff: s.goal_difference,
      points: pts,
      ppg,
      goalsPerMatch,
      concededPerMatch,
      estimatedXg,
      expectedPoints,
      pointsDelta,
      cleanSheetEst,
      form,
      formPointsLast5,
    };
  });
}

export async function fetchHistoricalH2HFromDatabase(
  teamAName: string,
  teamBName: string,
): Promise<MatchRecord[]> {
  try {
    const cleanA = escapePostgrestFilter(teamAName.split(' ')[0].trim());
    const cleanB = teamBName.split(' ')[0].trim().toLowerCase();
    if (!cleanA) return [];
    const { data, error } = await database
      .from('matches')
      .select<Record<string, unknown>[]>('*')
      .or(`home_team_name.ilike.%${cleanA}%,away_team_name.ilike.%${cleanA}%`)
      .order('utc_date', { ascending: false })
      .limit(80);

    if (error || !data) return [];
    return data.map(normalizeMatch).filter((m) => {
      const h = (m.home_team_name || m.home_team || '').toLowerCase();
      const a = (m.away_team_name || m.away_team || '').toLowerCase();
      return h.includes(cleanB) || a.includes(cleanB);
    });
  } catch {
    return [];
  }
}
