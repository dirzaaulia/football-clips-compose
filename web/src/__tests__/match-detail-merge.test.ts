import { describe, expect, it } from 'vitest';
import { buildUrlFallbackRecord, mergeEspnIntoMatch } from '@/lib/match-detail-merge';
import type { MatchRecord } from '@/lib/database';
import type { EspnSummaryResult } from '@/lib/espn';

const stored = {
  id: '1',
  competition_id: 'PL',
  utc_date: '2026-03-01T15:00:00Z',
  status: 'IN_PLAY',
  home_team: 'Arsenal',
  away_team: 'Chelsea',
  home_score: 1,
  away_score: 0,
  display_clock: "55'",
} as MatchRecord;

describe('mergeEspnIntoMatch', () => {
  it('keeps stored values when ESPN is unavailable', () => {
    expect(mergeEspnIntoMatch(stored, null)).toEqual(stored);
  });

  it('prefers ESPN scores, including a real 0, and keeps stored fields ESPN omits', () => {
    const espn = { status: 'FINISHED', home_score: 0, away_score: 2, display_clock: null } as unknown as EspnSummaryResult;
    const merged = mergeEspnIntoMatch(stored, espn);
    expect(merged.status).toBe('FINISHED');
    expect(merged.home_score).toBe(0);
    expect(merged.away_score).toBe(2);
    expect(merged.display_clock).toBe("55'");
  });
});

describe('buildUrlFallbackRecord', () => {
  it('returns null without both team names', () => {
    expect(buildUrlFallbackRecord('9', '?home=Arsenal')).toBeNull();
  });

  it('maps deep-link params onto a minimal record', () => {
    const rec = buildUrlFallbackRecord('9', '?home=Arsenal&away=Chelsea&comp=FA+Cup&vid=abc&date=2026-01-01');
    expect(rec).toMatchObject({ id: '9', home_team_name: 'Arsenal', away_team_name: 'Chelsea', competition_name: 'FA Cup', highlight_video_id: 'abc', utc_date: '2026-01-01' });
  });
});
