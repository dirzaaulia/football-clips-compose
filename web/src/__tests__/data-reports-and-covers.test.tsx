import { describe, it, expect } from 'vitest';
import {
  buildAttackingVsDefending2025,
  buildClubAttackDefense2025,
  buildHomeAdvCleanSheets2025,
  isMonthCompleted,
} from '../../scripts/data-reports-builders.mjs';
import { buildMonthlyReviews2026 } from '../../scripts/data-reports-builders-extra.mjs';
import { isEligibleAdSenseHtml } from '../../scripts/strip-adsense-non-eligible.mjs';

function makeFixtures(count: number, compId: string, ym: string, hs = 2, as = 1) {
  return Array.from({ length: count }, (_, i) => ({
    id: `${compId}-${ym}-${i}`,
    competition_id: compId,
    competition_name: `League ${compId}`,
    season: ym.startsWith('2025') ? 2025 : 2026,
    utc_date: `${ym}-${String((i % 20) + 1).padStart(2, '0')}T15:00:00Z`,
    status: 'FINISHED',
    home_team_name: `Club A${i % 2}`,
    away_team_name: `Club B${i % 2}`,
    home_score: hs,
    away_score: as,
    highlight_video_id: i % 2 === 0 ? `vid_${i}` : null,
  }));
}

describe('original data reports builders', () => {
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

  it('builds deterministic 2025/26 season reports from match records', () => {
    const fin2025 = [
      ...makeFixtures(60, 'PL', '2025-10', 2, 0),
      ...makeFixtures(60, 'BL1', '2025-10', 3, 1),
    ];
    const avd = buildAttackingVsDefending2025(fin2025, '2026-12-27T00:00:00Z');
    expect(avd.heroMetric).toBe('4');
    const club = buildClubAttackDefense2025(fin2025, '2026-12-27T00:00:00Z');
    expect(club.sections[0].chart?.type).toBe('bars');
    const home = buildHomeAdvCleanSheets2025(fin2025, '2026-12-27T00:00:00Z');
    expect(home.heroMetric).toBe('100%');
  });

  it('allows AdSense script on /data-reports hub and detail routes', () => {
    expect(isEligibleAdSenseHtml('data-reports.html')).toBe(true);
    expect(isEligibleAdSenseHtml('data-reports/attacking-vs-defending-leagues-2025-26.html')).toBe(true);
    expect(isEligibleAdSenseHtml('data-reports/monthly-review-november-2026.txt')).toBe(true);
  });
});
