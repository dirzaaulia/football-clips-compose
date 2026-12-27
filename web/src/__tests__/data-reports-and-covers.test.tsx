import { describe, it, expect } from 'vitest';
import {
  buildAttackingVsDefending2025,
  buildClubAttackDefense2025,
  buildHomeAdvCleanSheets2025,
  isMonthCompleted,
} from '../../scripts/data-reports-builders.mjs';
import { buildMonthlyReviews2026 } from '../../scripts/data-reports-builders-extra.mjs';
import {
  buildBigFiveMidSeasonReviews,
  buildRivalryHeadToHeadArticles,
} from '../../scripts/data-reports-builders-curated.mjs';
import { isEligibleAdSenseHtml } from '../../scripts/strip-adsense-non-eligible.mjs';

function makeFixtures(count: number, compId: string, ym: string, hs = 2, as = 1, home = 'Club A', away = 'Club B') {
  return Array.from({ length: count }, (_, i) => ({
    id: `${compId}-${ym}-${home}-${i}`,
    competition_id: compId,
    competition_name: `League ${compId}`,
    season: ym.startsWith('2025') ? 2025 : 2026,
    utc_date: `${ym}-${String((i % 20) + 1).padStart(2, '0')}T15:00:00Z`,
    status: 'FINISHED',
    home_team_name: `${home}${home.includes('Real') || home.includes('Arsenal') ? '' : i % 2}`,
    away_team_name: `${away}${away.includes('Barce') || away.includes('Chelsea') ? '' : i % 2}`,
    home_score: hs,
    away_score: as,
    highlight_video_id: i % 2 === 0 ? `vid_${i}` : null,
  }));
}

describe('curated stats and rivalry builders', () => {
  it('excludes active incomplete months and generates completed monthly reviews', () => {
    const now = new Date('2026-12-27T07:00:00Z');
    expect(isMonthCompleted('2026-11', now)).toBe(true);
    expect(isMonthCompleted('2026-12', now)).toBe(false);
    const rows2026 = [
      ...['PL', 'SA', 'PD', 'BL1', 'FL1'].flatMap((c) => makeFixtures(22, c, '2026-11', 3, 1)),
      ...['PL', 'SA', 'PD', 'BL1', 'FL1'].flatMap((c) => makeFixtures(22, c, '2026-12', 1, 0)),
    ];
    const monthly = buildMonthlyReviews2026(rows2026, now, now.toISOString());
    expect(monthly.map((r) => r.slug)).toEqual(['monthly-review-november-2026']);
    expect(monthly[0].heroMetric).toBe('4');
  });

  it('builds deterministic 2025/26 season and Big-5 mid-season reviews', () => {
    const fin2025 = [...makeFixtures(60, 'PL', '2025-10', 2, 0), ...makeFixtures(60, 'BL1', '2025-10', 3, 1)];
    const comp2026 = [...makeFixtures(40, 'PL', '2026-10', 3, 0)];
    expect(buildAttackingVsDefending2025(fin2025, '2026-12-28T00:00:00Z').heroMetric).toBe('4');
    expect(buildClubAttackDefense2025(fin2025, '2026-12-28T00:00:00Z').sections[0].chart?.type).toBe('bars');
    expect(buildHomeAdvCleanSheets2025(fin2025, '2026-12-28T00:00:00Z').heroMetric).toBe('100%');
    const big5 = buildBigFiveMidSeasonReviews(fin2025, comp2026, '2026-11', '2026-12-28T00:00:00Z');
    expect(big5.map((r) => r?.slug)).toEqual(['premier-league-2026-27-mid-season-review']);
  });

  it('skips rivalries with fewer than 2 finished meetings and keeps valid ones', () => {
    const rows = [
      ...makeFixtures(3, 'PD', '2025-10', 2, 1, 'Real Madrid', 'Barcelona'),
      ...makeFixtures(1, 'PL', '2026-09', 1, 0, 'Arsenal', 'Chelsea'),
    ];
    const rivalries = buildRivalryHeadToHeadArticles(rows, '2026-12-28T00:00:00Z');
    expect(rivalries.map((r) => r?.slug)).toEqual(['el-clasico-real-madrid-vs-barcelona-stats']);
    expect(rivalries[0]?.category).toBe('Head-to-Head');
  });

  it('keeps AdSense strictly under /articles for unified data articles', () => {
    expect(isEligibleAdSenseHtml('articles.html')).toBe(true);
    expect(isEligibleAdSenseHtml('articles/attacking-vs-defending-leagues-2025-26.html')).toBe(true);
    expect(isEligibleAdSenseHtml('data-reports.html')).toBe(false);
    expect(isEligibleAdSenseHtml('data-reports/attacking-vs-defending-leagues-2025-26.html')).toBe(false);
  });
});
