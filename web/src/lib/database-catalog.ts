import {
  database,
  escapePostgrestFilter,
  normalizeMatch,
  type HighlightCursor,
  type MatchRecord,
} from './database';

export const INTL_COMPETITIONS = [
  'UNL', 'WCQ_CONMEBOL', 'WCQ_AFC', 'WCQ_UEFA', 'CNL', 'WCQ_CONCACAF', 'WCQ_CAF', 'FRI',
];

export async function getRecentHighlights(
  limit = 24,
  offsetOrCursor: number | HighlightCursor = 0,
  competitionId?: string,
  season?: number,
  queryStr?: string,
): Promise<MatchRecord[]> {
  let query = database
    .from('matches')
    .select<Record<string, unknown>[]>('*')
    .not('highlight_video_id', 'is', null)
    .order('utc_date', { ascending: false })
    .order('id', { ascending: false });

  if (typeof offsetOrCursor === 'object' && offsetOrCursor !== null && offsetOrCursor.date) {
    const safeDate = escapePostgrestFilter(offsetOrCursor.date);
    const safeId = escapePostgrestFilter(offsetOrCursor.id);
    query = query
      .or(`utc_date.lt.${safeDate},and(utc_date.eq.${safeDate},id.lt.${safeId})`)
      .limit(limit);
  } else {
    const offset = typeof offsetOrCursor === 'number' ? offsetOrCursor : 0;
    query = query.range(offset, offset + limit - 1);
  }

  if (competitionId === 'INTL') {
    query = query.in('competition_id', INTL_COMPETITIONS);
  } else if (competitionId && competitionId !== 'ALL') {
    query = query.ilike('competition_id', escapePostgrestFilter(competitionId));
  }

  if (season) {
    query = query.eq('season', season);
  }

  if (queryStr && queryStr.trim()) {
    const safeQ = escapePostgrestFilter(queryStr);
    if (safeQ) {
      query = query.or(
        `home_team_name.ilike.%${safeQ}%,away_team_name.ilike.%${safeQ}%,competition_name.ilike.%${safeQ}%`,
      );
    }
  }

  const { data, error } = await query;
  if (error) {
    console.error('Error fetching highlights:', error);
    return [];
  }
  return (data || []).map(normalizeMatch);
}

export async function getTopHighlightsGroupedByCompetition(
  competitionIds: string[],
  season = 2026,
  limitPerComp = 20,
): Promise<Record<string, MatchRecord[]>> {
  const { data, error } = await database.rpc<Record<string, unknown>[]>(
    'get_catalog_highlights_grouped',
    { p_season: season, p_per_comp: limitPerComp },
  );

  if (!error && Array.isArray(data)) {
    const grouped: Record<string, MatchRecord[]> = {};
    for (const compId of competitionIds) grouped[compId] = [];
    for (const row of data) {
      const m = normalizeMatch(row);
      const comp = (m.competition_id || '').toUpperCase();
      if (grouped[m.competition_id]) grouped[m.competition_id].push(m);
      else if (grouped[comp]) grouped[comp].push(m);
      if (grouped.INTL && INTL_COMPETITIONS.includes(comp)) {
        grouped.INTL.push(m);
      }
    }
    return grouped;
  }

  const entries = await Promise.all(
    competitionIds.map(async (compId) => {
      const records = await getRecentHighlights(limitPerComp, 0, compId, season);
      return [compId, records] as const;
    }),
  );
  return Object.fromEntries(entries);
}

export async function getMatchesBySeason(
  season: number,
  competitionId?: string,
  matchday?: number,
  limit = 50,
  offset = 0,
): Promise<MatchRecord[]> {
  let query = database
    .from('matches')
    .select<Record<string, unknown>[]>('*')
    .eq('season', season)
    .order('utc_date', { ascending: false })
    .order('id', { ascending: false })
    .range(offset, offset + limit - 1);

  if (competitionId === 'INTL') {
    query = query.in('competition_id', INTL_COMPETITIONS);
  } else if (competitionId && competitionId !== 'ALL') {
    query = query.ilike('competition_id', escapePostgrestFilter(competitionId));
  }

  if (matchday && matchday > 0) {
    query = query.eq('matchday', matchday);
  }

  const { data, error } = await query;
  if (error) {
    console.error('Error fetching matches by season:', error);
    return [];
  }
  return (data || []).map(normalizeMatch);
}

export async function getMatchById(id: string): Promise<MatchRecord | null> {
  try {
    const { data, error } = await database
      .from('matches')
      .select('*')
      .eq('id', id)
      .single<Record<string, unknown>>();
    if (error || !data) return null;
    return normalizeMatch(data);
  } catch (e) {
    console.error('Error fetching match by id:', e);
    return null;
  }
}

export async function getLiveMatches(): Promise<MatchRecord[]> {
  const { data, error } = await database
    .from('matches')
    .select<Record<string, unknown>[]>('*')
    .in('status', ['IN_PLAY', 'PAUSED', 'LIVE'])
    .order('utc_date', { ascending: true });

  if (error) {
    console.error('Error fetching live matches:', error);
    return [];
  }
  const now = Date.now();
  return (data || [])
    .map(normalizeMatch)
    .filter((m) => now - new Date(m.utc_date).getTime() < 135 * 60 * 1000);
}
