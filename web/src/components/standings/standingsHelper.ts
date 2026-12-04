import type { StandingRecord } from '@/lib/database';

export function dedupeStandingsRows(rows: StandingRecord[]): StandingRecord[] {
  return Array.from(
    rows.reduce((acc, row) => {
      const key = (row.team_name || String(row.team_id)).toLowerCase();
      const existing = acc.get(key);
      if (!existing || (row.played_games || 0) >= (existing.played_games || 0)) {
        acc.set(key, row);
      }
      return acc;
    }, new Map<string, StandingRecord>()).values(),
  ).sort((a, b) => a.position - b.position);
}
