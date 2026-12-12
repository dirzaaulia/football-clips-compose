import { MatchRecord, getRecentHighlights } from './database';
import { isLeagueMatch } from '@/hooks/useCompetitions';
import {
  enrichDatabaseMatch,
  extractFilterOptions,
  middlewareHighlightToMatchRecord,
  type FilterOption,
} from './middleware-mappers';
import type {
  MiddlewareFetchResult,
  MiddlewareResponse,
} from './middleware-types';

export * from './middleware-types';
export { enrichDatabaseMatch, extractFilterOptions, middlewareHighlightToMatchRecord, type FilterOption };

const MIDDLEWARE_URL = 'https://football-clips-middleware.dirzaaulia11.workers.dev';

export async function getMiddlewareHighlights(
  limit = 30,
  offset = 0,
): Promise<MiddlewareFetchResult> {
  try {
    const url = new URL(MIDDLEWARE_URL);
    url.searchParams.set('limit', String(limit));
    url.searchParams.set('offset', String(offset));

    const res = await fetch(url.toString(), { next: { revalidate: 60 } });
    if (!res.ok) {
      console.warn('Middleware highlights fetch failed:', res.status);
      return { items: [], hasMore: false, totalCount: 0 };
    }

    const json = (await res.json()) as MiddlewareResponse;
    const data = json.data || [];
    const pagination = json.pagination || { limit, offset, totalCount: 0 };
    const hasMore = pagination.offset + pagination.limit < pagination.totalCount && data.length > 0;

    return {
      items: data,
      hasMore,
      totalCount: pagination.totalCount || 0,
    };
  } catch (error) {
    console.error('Error fetching middleware highlights:', error);
    return { items: [], hasMore: false, totalCount: 0 };
  }
}

export interface MergedHighlightsResult {
  matches: MatchRecord[];
  hasMore: boolean;
  hasMoreDb: boolean;
  hasMoreMw: boolean;
  nextOffsetDb: number;
  nextOffsetMw: number;
}

async function fetchAndProcessMw(
  count: number,
  offset: number,
  selectedComp?: string,
  competition?: { name: string; competitionId: string | null },
): Promise<{ records: MatchRecord[]; hasMore: boolean; nextOffset: number }> {
  let currentOffset = offset;
  const collected: MatchRecord[] = [];
  let hasMore = true;
  const maxAttempts = selectedComp && selectedComp !== 'ALL' ? 3 : 1;
  let attempts = 0;

  while (attempts < maxAttempts && collected.length < count && hasMore) {
    attempts++;
    const result = await getMiddlewareHighlights(count, currentOffset);
    currentOffset += count;
    hasMore = result.hasMore;

    let records = result.items.map(middlewareHighlightToMatchRecord);
    if (selectedComp && selectedComp !== 'ALL' && competition) {
      records = records.filter((m) =>
        m.competition_id
          ? m.competition_id.toUpperCase() === selectedComp.toUpperCase()
          : isLeagueMatch(competition.name, m.competition_name),
      );
    }
    collected.push(...records);
    if (result.items.length === 0 || !hasMore) break;
  }

  collected.sort((a, b) => (new Date(b.utc_date).getTime() || 0) - (new Date(a.utc_date).getTime() || 0));
  return { records: collected, hasMore, nextOffset: currentOffset };
}

export async function fetchMergedHighlightsPage(
  selectedComp: string,
  offsetDb: number,
  offsetMw: number,
  limitDb = 20,
  limitMw = 30,
  season?: number,
  competitions?: { name: string; competitionId: string | null }[],
): Promise<MergedHighlightsResult> {
  const competition = competitions?.find((b) => b.competitionId === selectedComp);

  if (season && season !== 2026) {
    if (offsetDb < 0) {
      return { matches: [], hasMore: false, hasMoreDb: false, hasMoreMw: false, nextOffsetDb: -1, nextOffsetMw: 0 };
    }
    const dbData = await getRecentHighlights(limitDb, offsetDb, selectedComp, season);
    const hasMore = dbData.length >= limitDb;
    const enriched = dbData
      .map(enrichDatabaseMatch)
      .sort((a, b) => (new Date(b.utc_date).getTime() || 0) - (new Date(a.utc_date).getTime() || 0));
    const nextDb = hasMore ? offsetDb + dbData.length : -1;
    return {
      matches: enriched,
      hasMore,
      hasMoreDb: hasMore,
      hasMoreMw: false,
      nextOffsetDb: nextDb,
      nextOffsetMw: 0,
    };
  }

  let enrichedDb: MatchRecord[] = [];
  let mwRecords: MatchRecord[] = [];
  let hasMoreDb = false;
  let hasMoreMw = false;
  let nextOffsetDb = offsetDb;
  let nextOffsetMw = offsetMw;

  if (offsetDb >= 0) {
    const dbData = await getRecentHighlights(limitDb, offsetDb, selectedComp, season);
    hasMoreDb = dbData.length >= limitDb;
    enrichedDb = dbData
      .map(enrichDatabaseMatch)
      .sort((a, b) => (new Date(b.utc_date).getTime() || 0) - (new Date(a.utc_date).getTime() || 0));

    if (hasMoreDb) {
      nextOffsetDb = offsetDb + dbData.length;
      hasMoreMw = true;
    } else {
      nextOffsetDb = -1;
      const deficit = limitDb - enrichedDb.length;
      const mw = await fetchAndProcessMw(Math.max(deficit, limitMw), offsetMw, selectedComp, competition);
      mwRecords = mw.records;
      hasMoreMw = mw.hasMore;
      nextOffsetMw = mw.nextOffset;
    }
  } else {
    const mw = await fetchAndProcessMw(limitMw, offsetMw, selectedComp, competition);
    mwRecords = mw.records;
    hasMoreMw = mw.hasMore;
    nextOffsetMw = mw.nextOffset;
  }

  const seen = new Set<string>();
  const combined: MatchRecord[] = [];
  for (const m of [...enrichedDb, ...mwRecords]) {
    const key = m.highlight_video_id || m.id;
    if (!seen.has(key)) {
      seen.add(key);
      combined.push(m);
    }
  }

  return {
    matches: combined,
    hasMore: nextOffsetDb >= 0 ? (hasMoreDb || hasMoreMw) : hasMoreMw,
    hasMoreDb,
    hasMoreMw,
    nextOffsetDb,
    nextOffsetMw,
  };
}

export async function fetchMergedHighlights(selectedComp: string): Promise<MatchRecord[]> {
  const res = await fetchMergedHighlightsPage(selectedComp, 0, 0, 30, 30);
  return res.matches;
}
