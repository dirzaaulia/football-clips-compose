import { describe, expect, it } from 'vitest';
import { isLeagueMatch } from '@/hooks/useCompetitions';
import { getCompetitionMeta } from '@/lib/competitions';
import { groupMatchesByCompetition } from '@/app/fixtures/useFixturesData';
import type { MatchRecord } from '@/lib/database';

function makeMatch(
  id: string,
  competitionId: string,
  competitionName: string,
): MatchRecord {
  return {
    id,
    competition_id: competitionId,
    competition_name: competitionName,
    home_team: 'Home FC',
    away_team: 'Away FC',
    home_score: null,
    away_score: null,
    status: 'SCHEDULED',
    utc_date: '2026-12-09T19:45:00Z',
    season: 2026,
  } as MatchRecord;
}

describe('Competition matching isolation', () => {
  it('never merges ACL, ACL2, or EFL Championship with UEFA Champions League', () => {
    expect(isLeagueMatch('Champions League', 'AFC Champions League Elite')).toBe(false);
    expect(isLeagueMatch('Champions League', 'AFC Champions League Two')).toBe(false);
    expect(isLeagueMatch('Champions League', 'EFL Championship')).toBe(false);
    expect(isLeagueMatch('UEFA Champions League', 'Champions League')).toBe(true);
  });

  it('never merges Brasileirao Serie A with Italian Serie A or Conference with Europa League', () => {
    expect(isLeagueMatch('Serie A', 'Brasileirao Serie A')).toBe(false);
    expect(isLeagueMatch('Europa League', 'UEFA Europa Conference League')).toBe(false);
    expect(isLeagueMatch('Premier League', 'EPL')).toBe(true);
    expect(isLeagueMatch('Championship', 'EFL Championship')).toBe(true);
  });

  it('resolves distinct competition metadata without false substring matches', () => {
    expect(getCompetitionMeta('ACL', 'AFC Champions League Elite').id).toBe('ACL');
    expect(getCompetitionMeta(null, 'AFC Champions League Elite').id).toBe('ACL');
    expect(getCompetitionMeta(null, 'AFC Champions League Two').id).toBe('ACL2');
    expect(getCompetitionMeta(null, 'EFL Championship').id).toBe('ENG2');
    expect(getCompetitionMeta(null, 'Brasileirao Serie A').id).toBe('BRA');
    expect(getCompetitionMeta(null, 'UEFA Champions League').id).toBe('CL');
  });

  it('groups CL, ACL, ACL2, ENG2, SA, and BRA separately even when CL is first', () => {
    const competitions = [
      { competitionId: 'CL', name: 'Champions League', logo: 'cl.png' },
      { competitionId: 'ACL', name: 'AFC Champions League Elite', logo: 'acl.png' },
      { competitionId: 'ACL2', name: 'AFC Champions League Two', logo: 'acl2.png' },
      { competitionId: 'ENG2', name: 'EFL Championship', logo: 'eng2.png' },
      { competitionId: 'SA', name: 'Serie A', logo: 'sa.png' },
      { competitionId: 'BRA', name: 'Brasileirao Serie A', logo: 'bra.png' },
    ];
    const matches = [
      makeMatch('1', 'CL', 'UEFA Champions League'),
      makeMatch('2', 'ACL', 'AFC Champions League Elite'),
      makeMatch('3', 'ACL2', 'AFC Champions League Two'),
      makeMatch('4', 'ENG2', 'EFL Championship'),
      makeMatch('5', 'SA', 'Serie A'),
      makeMatch('6', 'BRA', 'Brasileirao Serie A'),
    ];
    const groups = groupMatchesByCompetition(matches, competitions);
    expect(groups.map((g) => g.competitionId)).toEqual(['CL', 'ACL', 'ACL2', 'ENG2', 'SA', 'BRA']);
    groups.forEach((g) => expect(g.matches).toHaveLength(1));
  });
});
