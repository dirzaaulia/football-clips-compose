import { describe, expect, it } from 'vitest';
import { buildClientFallbackTactics } from '@/lib/tactics-client';
import type { MatchRecord } from '@/lib/database';

describe('Tactics Client Fallback', () => {
  it('honestly marks TIER_2_BOXSCORE when stats exist without spatial coordinates', () => {
    const match: MatchRecord = {
      id: '401888111',
      competition_id: 'IDN',
      competition_name: 'Liga 1 Indonesia',
      utc_date: '2026-11-30T12:00:00Z',
      status: 'FINISHED',
      home_team: 'Persib',
      away_team: 'Persija',
      home_team_name: 'Persib',
      away_team_name: 'Persija',
      home_score: 2,
      away_score: 1,
      statistics: {
        home: { totalShots: '10', possessionPct: '54%' },
        away: { totalShots: '6', possessionPct: '46%' },
      },
      events: [],
    };
    const res = buildClientFallbackTactics(match);
    expect(res.data_tier).toBe('TIER_2_BOXSCORE');
    expect(res.xg_summary.is_estimated).toBe(true);
    expect(res.shot_map).toHaveLength(0);
    expect(res.zone_control.available).toBe(false);
    expect(res.pass_network.home.available).toBe(false);
  });
});
