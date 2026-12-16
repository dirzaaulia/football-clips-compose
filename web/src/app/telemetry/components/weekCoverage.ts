import { WeekCompetitionGroup } from '../types';

export function summarizeWeekCoverage(group: WeekCompetitionGroup) {
  const slaMatches = group.competitions.flatMap((c) =>
    c.matches.filter((m) => (c.competitionId || '').toUpperCase() !== 'FRI' || m.status === 'LINKED' || Boolean(m.outcomeVideoId)),
  );
  const total = slaMatches.length;
  const linked = slaMatches.filter((m) => m.status === 'LINKED' || Boolean(m.outcomeVideoId)).length;
  const allCount = group.competitions.reduce((acc, c) => acc + c.matches.length, 0);
  const pct = total > 0 ? Math.round((linked / total) * 100) : 100;
  return { total, linked, pct, excludedFriCount: allCount - total };
}

export function shortWeekLabel(monthWeekKey: string): string {
  const match = monthWeekKey.match(/^([A-Za-z]{3})[a-z]*\s+\d{4}\s*·\s*Week\s+(\d+)/);
  return match ? `${match[1]} W${match[2]}` : monthWeekKey;
}

export function coverageTone(pct: number): string {
  if (pct >= 99) return 'bg-[#DFFF00]';
  if (pct >= 80) return 'bg-[#38BDF8]';
  return 'bg-[#F59E0B]';
}
