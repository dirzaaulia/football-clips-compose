import { describe, it, expect } from 'vitest';
import {
  generateAlgorithmicTacticalRecap,
  isCleanEditorialStory,
  isSubstantiveMatchContent,
} from '@/lib/match-analysis';
import { buildClubEditorialSummary, buildLeagueEditorialSummary } from '@/lib/hub-editorial';
import { isAdSenseEligiblePath } from '@/components/common/AdSenseScript';
import { isWebAffiliateEnabled } from '@/lib/affiliate/amazon';
import type { MatchRecord } from '@/lib/database';

function makeStubMatch(overrides: Partial<MatchRecord> = {}): MatchRecord {
  return {
    id: '401999999',
    competition_id: 'PL',
    competition_name: 'Premier League',
    season: 2026,
    utc_date: '2026-11-28T15:00:00Z',
    status: 'FINISHED',
    home_team: 'Arsenal',
    home_team_name: 'Arsenal',
    away_team: 'Chelsea',
    away_team_name: 'Chelsea',
    home_score: 2,
    away_score: 1,
    ...overrides,
  };
}

describe('AdSense Content Quality & Match Integrity', () => {
  it('never emits fake fallback formations or possession/shot stats', () => {
    const recap = generateAlgorithmicTacticalRecap(makeStubMatch());
    expect(recap).not.toContain('Structured 4-3-3');
    expect(recap).not.toContain('Adaptive 4-2-3-1');
    expect(recap).not.toContain('52%');
    expect(recap).not.toContain('48%');
    expect(recap).toContain('Arsenal 2 - 1 Chelsea');
  });

  it('rejects syndicated external snippets with Continue reading or short length', () => {
    expect(
      isCleanEditorialStory(
        'Short summary. Continue reading... ' + 'word '.repeat(130),
      ),
    ).toBe(false);
    expect(isCleanEditorialStory('Short 1-sentence stub.')).toBe(false);
    const validEssay = Array.from({ length: 140 }, (_, i) => `tacticalword${i}`).join(' ');
    expect(isCleanEditorialStory(validEssay)).toBe(true);
  });

  it('flags thin match records or formations-only stubs as non-substantive', () => {
    expect(isSubstantiveMatchContent(makeStubMatch())).toBe(false);
    expect(
      isSubstantiveMatchContent(
        makeStubMatch({
          formations: {
            home: { formation: '4-3-3', starters: [] },
            away: { formation: '4-2-3-1', starters: [] },
          },
        }),
      ),
    ).toBe(false);
    expect(
      isSubstantiveMatchContent(
        makeStubMatch({
          formations: {
            home: { formation: '4-3-3', starters: [] },
            away: { formation: '4-2-3-1', starters: [] },
          },
          statistics: {
            home: { possessionPct: '55%' },
            away: { possessionPct: '45%' },
          },
          events: [
            {
              id: 'evt-1',
              clock: '12\'',
              type: 'Goal',
              type_text: 'Goal',
              side: 'home',
              player: 'Saka',
              text: 'Goal by Saka',
              scoring_play: true,
            },
            {
              id: 'evt-2',
              clock: '64\'',
              type: 'Goal',
              type_text: 'Goal',
              side: 'home',
              player: 'Havertz',
              text: 'Goal by Havertz',
              scoring_play: true,
            },
          ],
        }),
      ),
    ).toBe(true);
  });

  it('generates substantive data-backed editorial summaries for club & league hubs', () => {
    const matches = [makeStubMatch({ id: '1' }), makeStubMatch({ id: '2' }), makeStubMatch({ id: '3' })];
    const clubSummary = buildClubEditorialSummary(
      {
        id: 1,
        slug: 'arsenal',
        name: 'Arsenal',
        leagueCode: 'PL',
        leagueName: 'Premier League',
        crest: '',
      },
      matches,
    );
    const clubWords = clubSummary.paragraphs.join(' ').split(/\s+/).length;
    expect(clubWords).toBeGreaterThan(140);
    expect(clubSummary.stats.wins).toBe(3);

    const leagueSummary = buildLeagueEditorialSummary(
      { code: 'PL', name: 'Premier League', category: 'Domestic Leagues' },
      matches,
      [],
    );
    const leagueWords = leagueSummary.paragraphs.join(' ').split(/\s+/).length;
    expect(leagueWords).toBeGreaterThan(100);
    expect(leagueSummary.avgGoalsPerMatch).toBe('3.00');
  });

  it('restricts AdSense script loading strictly to editorial routes and gates affiliate flag', () => {
    expect(isAdSenseEligiblePath('/')).toBe(true);
    expect(isAdSenseEligiblePath('/articles')).toBe(true);
    expect(isAdSenseEligiblePath('/articles/some-essay')).toBe(true);
    expect(isAdSenseEligiblePath('/match/401885371')).toBe(false);
    expect(isAdSenseEligiblePath('/fixtures')).toBe(false);
    expect(isAdSenseEligiblePath('/standings')).toBe(false);
    expect(isAdSenseEligiblePath('/tools')).toBe(false);
    expect(isAdSenseEligiblePath('/shorts')).toBe(false);
    expect(isAdSenseEligiblePath('/privacy')).toBe(false);
    expect(isAdSenseEligiblePath('/telemetry')).toBe(false);
    expect(isWebAffiliateEnabled()).toBe(false);
  });
});
