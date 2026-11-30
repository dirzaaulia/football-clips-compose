import {
  database,
  escapePostgrestFilter,
  normalizeMatch,
  type MatchRecord,
  type StandingRecord,
} from './database';

export async function getFixturesByDate(dateStr: string): Promise<MatchRecord[]> {
  const startUtc = `${dateStr}T00:00:00Z`;
  const endUtc = `${dateStr}T23:59:59Z`;

  const { data, error } = await database
    .from('matches')
    .select<Record<string, unknown>[]>('*')
    .gte('utc_date', startUtc)
    .lte('utc_date', endUtc)
    .order('utc_date', { ascending: true });

  if (error) {
    console.error('Error fetching fixtures:', error);
    return [];
  }
  return (data || []).map(normalizeMatch);
}

export async function getStandingsByCompetition(compCode: string, season = 2026): Promise<StandingRecord[]> {
  const { data, error } = await database
    .from('standings')
    .select<StandingRecord[]>('*')
    .ilike('competition_code', escapePostgrestFilter(compCode))
    .eq('season', season)
    .order('position', { ascending: true });

  if (error) {
    console.error('Error fetching standings:', error);
    return [];
  }
  return data || [];
}

export async function getRelatedMatches(
  competitionId: string,
  currentMatchId: string,
  limit = 8,
): Promise<{ highlights: MatchRecord[]; fixtures: MatchRecord[] }> {
  try {
    const [hRes, fRes] = await Promise.all([
      database
        .from('matches')
        .select<Record<string, unknown>[]>('*')
        .eq('competition_id', competitionId)
        .neq('id', currentMatchId)
        .not('highlight_video_id', 'is', null)
        .order('utc_date', { ascending: false })
        .limit(limit),
      database
        .from('matches')
        .select<Record<string, unknown>[]>('*')
        .eq('competition_id', competitionId)
        .neq('id', currentMatchId)
        .in('status', ['IN_PLAY', 'PAUSED', 'LIVE', 'TIMED', 'SCHEDULED'])
        .order('utc_date', { ascending: true })
        .limit(limit),
    ]);

    const fixturesData = (fRes.data || []).map(normalizeMatch);
    if (fixturesData.length < 4) {
      const fb = await database
        .from('matches')
        .select<Record<string, unknown>[]>('*')
        .eq('competition_id', competitionId)
        .neq('id', currentMatchId)
        .order('utc_date', { ascending: false })
        .limit(limit);
      if (fb.data) {
        const existingIds = new Set(fixturesData.map((f) => f.id));
        for (const item of fb.data.map(normalizeMatch)) {
          if (!existingIds.has(item.id)) fixturesData.push(item);
        }
      }
    }

    return {
      highlights: (hRes.data || []).map(normalizeMatch),
      fixtures: fixturesData.slice(0, limit),
    };
  } catch (error) {
    console.error('Error fetching related matches for match centre:', error);
    return { highlights: [], fixtures: [] };
  }
}

export async function getKnockoutMatchesByCompetition(
  competitionId: string,
  season = 2026,
): Promise<MatchRecord[]> {
  try {
    const { data, error } = await database
      .from('matches')
      .select<Record<string, unknown>[]>('*')
      .eq('competition_id', competitionId)
      .eq('season', season)
      .order('utc_date', { ascending: true });

    if (error) {
      console.warn('Error fetching knockout matches:', error);
      return [];
    }
    return (data || []).map(normalizeMatch);
  } catch (err) {
    console.error('Exception in getKnockoutMatchesByCompetition:', err);
    return [];
  }
}

export async function getRecentAnalysisMatches(limit = 8): Promise<MatchRecord[]> {
  try {
    const { data, error } = await database
      .from('matches')
      .select<Record<string, unknown>[]>('*')
      .in('status', ['FINISHED', 'IN_PLAY', 'PAUSED', 'LIVE'])
      .order('utc_date', { ascending: false })
      .limit(limit);

    if (error || !data) return [];
    return data.map(normalizeMatch);
  } catch (err) {
    console.error('Error in getRecentAnalysisMatches:', err);
    return [];
  }
}
