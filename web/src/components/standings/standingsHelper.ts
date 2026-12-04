import type { StandingRecord } from '@/lib/database';

type StandingWithTimestamp = StandingRecord & { updated_at?: string };

function filterToLatestSyncBatch(rows: StandingWithTimestamp[]): StandingWithTimestamp[] {
  const times = rows.map((r) => Date.parse(r.updated_at || '')).filter((t) => Number.isFinite(t));
  if (times.length === 0) return rows;
  const maxTime = Math.max(...times);
  const cutoffMs = maxTime - 7 * 24 * 60 * 60 * 1000;
  const fresh = rows.filter((r) => {
    const ts = Date.parse(r.updated_at || '');
    return !Number.isFinite(ts) || ts >= cutoffMs;
  });
  return fresh.length >= Math.min(8, rows.length) ? fresh : rows;
}

export function dedupeStandingsRows(rows: StandingRecord[]): StandingRecord[] {
  const fresh = filterToLatestSyncBatch(rows as StandingWithTimestamp[]);
  return Array.from(
    fresh.reduce((acc, row) => {
      const key = (row.team_name || String(row.team_id)).toLowerCase();
      const existing = acc.get(key);
      if (!existing || (row.played_games || 0) >= (existing.played_games || 0)) {
        acc.set(key, row);
      }
      return acc;
    }, new Map<string, StandingRecord>()).values(),
  ).sort((a, b) => a.position - b.position);
}
