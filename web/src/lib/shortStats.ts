import type { FootballShortRecord } from './shorts';

const MAX_STATS_AGE_MS = 24 * 60 * 60 * 1000;

/** Likes are shown only when YouTube reported them and the count was refreshed within the last 24 hours. */
export function hasFreshLikes(
  short: Pick<FootballShortRecord, 'like_count' | 'stats_updated_at'>,
  now: number = Date.now(),
): boolean {
  if (short.like_count == null || short.like_count <= 0 || !short.stats_updated_at) return false;
  const updated = Date.parse(short.stats_updated_at);
  return Number.isFinite(updated) && now - updated <= MAX_STATS_AGE_MS;
}
