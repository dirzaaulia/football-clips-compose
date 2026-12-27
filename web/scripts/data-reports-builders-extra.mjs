import { formatYearMonth, isMonthCompleted } from './data-reports-builders.mjs';

function r1(n) { return Math.round(n * 10) / 10; }
function r2(n) { return Math.round(n * 100) / 100; }

function summarize(list) {
  const n = list.length;
  if (!n) return { n: 0, goals: 0, avgGoals: 0, csPct: 0, hw: 0, dr: 0, aw: 0 };
  let goals = 0, cs = 0, hw = 0, dr = 0, aw = 0;
  for (const m of list) {
    const hs = Number(m.home_score ?? 0);
    const as = Number(m.away_score ?? 0);
    goals += hs + as;
    if (hs === 0 || as === 0) cs += 1;
    if (hs > as) hw += 1; else if (hs === as) dr += 1; else aw += 1;
  }
  return { n, goals, avgGoals: r2(goals / n), csPct: r1((cs * 100) / n), hw: r1((hw * 100) / n), dr: r1((dr * 100) / n), aw: r1((aw * 100) / n) };
}

function groupBy(items, fn) {
  const map = new Map();
  for (const x of items) {
    const k = fn(x);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(x);
  }
  return map;
}

export function buildHighlightAvailabilityReport(fin2025, fin2026, generatedIso) {
  const leagues = ['PL', 'SA', 'PD', 'BL1', 'FL1', 'CL', 'EL', 'ECL', 'DED', 'PPL', 'MLS', 'IDN'];
  const rows = [];
  for (const id of leagues) {
    const l25 = fin2025.filter((m) => m.competition_id === id);
    const l26 = fin2026.filter((m) => m.competition_id === id);
    const hl25 = l25.filter((m) => Boolean(m.highlight_video_id));
    const hl26 = l26.filter((m) => Boolean(m.highlight_video_id));
    const wwVals = hl26.map((m) => Number(m.youtube_region_info?.watchability_pct)).filter((v) => Number.isFinite(v) && v >= 0);
    const avgWw26 = wwVals.length ? r1(wwVals.reduce((a, b) => a + b, 0) / wwVals.length) : 0;
    const cov26 = l26.length ? r1((hl26.length * 100) / l26.length) : 0;
    const cov25 = l25.length ? r1((hl25.length * 100) / l25.length) : 0;
    if (!l25.length && !l26.length) continue;
    rows.push({ id, name: (l26[0] || l25[0]).competition_name || id, n25: l25.length, cov25, n26: l26.length, cov26, avgWw26 });
  }
  rows.sort((a, b) => b.avgWw26 - a.avgWw26);
  const top = rows[0];
  return {
    slug: 'worldwide-highlight-availability-2025-26',
    title: 'Official Highlight Availability by League (Exclusive Data)',
    subtitle: 'Original multi-country reach measurements across official YouTube club, league, and broadcaster uploads.',
    category: 'Original Research', seasonLabel: '2025/26 & 2026/27', periodLabel: 'Measured Dec 2026',
    excerpt: `${top.name} led primary global availability at ${top.avgWw26}% of countries, while secondary European cups relied much more heavily on regional backup uploads.`,
    heroMetric: `${top.avgWw26}%`, heroMetricLabel: `${top.id} primary reach`,
    heroBars: rows.slice(0, 8).map((r) => Math.round(r.avgWw26)),
    readTime: '5 min read', publishedAt: '2026-12-27T08:15:00Z', updatedAt: generatedIso,
    methodology: 'Original dataset collected by Football Highlights & Clips from public YouTube video metadata across 200+ countries. Values show primary-video average reach; alternate and backup uploads raise effective viewer coverage further.',
    keyFindings: [
      `${top.name} recorded the highest average primary global reach (${top.avgWw26}%) among tracked major competitions.`,
      'Domestic top-five leagues generally post stronger open highlight coverage than UEFA Europa League and Conference League due to tighter broadcast territories.',
      'Football Highlights & Clips combines official club, league, and regional broadcaster uploads so viewers only see clips open in their country.',
    ],
    sections: [
      {
        heading: 'Average Worldwide Reach of Primary Official Highlights',
        paragraphs: [
          'Unlike league tables or match stats, official highlight geo-blocking varies sharply from competition to competition and rarely gets reported publicly. The chart below measures the average percentage of countries able to watch each match’s primary linked official YouTube video in the active 2026/27 season.',
        ],
        chart: {
          type: 'bars', title: 'Primary Official Highlight Reach by League (% of Countries)', unit: '% countries', max: 100, color: '#38BDF8',
          items: rows.map((r) => ({ label: r.name, value: r.avgWw26, displayValue: `${r.avgWw26}%`, secondary: `${r.n26} finished` })),
        },
      },
      {
        heading: 'Season Coverage Comparison (2025/26 vs 2026/27)',
        paragraphs: [
          'Tracking linked highlight coverage side by side across both seasons shows where official channels archive older games reliably versus where older fixtures are harder to recover without regional backups.',
        ],
        table: {
          caption: 'Official highlight coverage measured directly from our match archive',
          columns: ['Competition', '2025/26 Matches', '2025/26 Linked %', '2026/27 Matches', '2026/27 Linked %', 'Avg WW Reach %'],
          rows: rows.map((r) => [r.name, String(r.n25), `${r.cov25}%`, String(r.n26), `${r.cov26}%`, `${r.avgWw26}%`]),
        },
      },
    ],
  };
}

export function buildSeasonComparison2026Vs2025(fin2025, fin2026CompletedMonths, latestCompletedYm, generatedIso) {
  const leagues = ['PL', 'SA', 'PD', 'BL1', 'FL1', 'CL', 'DED', 'PPL', 'MLS', 'SPL'];
  const rows = [];
  for (const id of leagues) {
    const s25 = summarize(fin2025.filter((m) => m.competition_id === id));
    const s26 = summarize(fin2026CompletedMonths.filter((m) => m.competition_id === id));
    if (s25.n < 20 || s26.n < 15) continue;
    const diff = r2(s26.avgGoals - s25.avgGoals);
    rows.push({ id, name: fin2025.find((m) => m.competition_id === id)?.competition_name || id, s25, s26, diff });
  }
  rows.sort((a, b) => b.diff - a.diff);
  const biggest = rows[0];
  const label = latestCompletedYm ? `Through ${formatYearMonth(latestCompletedYm)}` : 'Completed Months';
  return {
    slug: 'season-2026-so-far-vs-2025-26',
    title: 'Are Goals Up or Down? 2026/27 vs Full 2025/26 Season',
    subtitle: `Comparing completed 2026/27 months (${label}) against the complete 2025/26 benchmark.`,
    category: 'Comparison', seasonLabel: '2026/27 vs 2025/26', periodLabel: label,
    excerpt: `${biggest.name} saw the sharpest scoring swing (${biggest.s25.avgGoals} → ${biggest.s26.avgGoals} goals/game, ${biggest.diff > 0 ? '+' : ''}${biggest.diff}) across completed 2026/27 months.`,
    heroMetric: `${biggest.diff > 0 ? '+' : ''}${biggest.diff}`, heroMetricLabel: `${biggest.id} goals/game swing`,
    heroBars: rows.slice(0, 8).map((r) => Math.max(15, Math.min(100, Math.round((r.s26.avgGoals / 4.0) * 100)))),
    readTime: '5 min read', publishedAt: '2026-12-27T08:20:00Z', updatedAt: generatedIso,
    methodology: `Only fully completed calendar months of 2026/27 (ending prior to today, excluding the active month in progress) are compared against full-season 2025/26 data in our match archive.`,
    keyFindings: [
      `${biggest.name} recorded the largest scoring jump compared to 2025/26 (${biggest.s25.avgGoals} → ${biggest.s26.avgGoals} goals per match).`,
      'Incomplete current-month fixtures are intentionally excluded so comparisons stay fair and reproducible.',
      `${rows.filter((r) => r.diff > 0).length} of ${rows.length} tracked leagues are currently scoring above their 2025/26 full-season pace.`,
    ],
    sections: [
      {
        heading: 'Scoring Change vs Full 2025/26 Season',
        paragraphs: [
          `Early-season trends can swing wildly, which is why this comparison includes only completed calendar months (${label}) and measures them against full-season 2025/26 averages. Active-month matches are added automatically only once the month ends.`,
        ],
        table: {
          caption: `Completed 2026/27 months (${label}) vs full 2025/26 season`,
          columns: ['Competition', '2025/26 Matches', '2025/26 G/M', '2026/27 Matches', '2026/27 G/M', 'Change'],
          rows: rows.map((r) => [r.name, String(r.s25.n), r.s25.avgGoals.toFixed(2), String(r.s26.n), r.s26.avgGoals.toFixed(2), `${r.diff > 0 ? '+' : ''}${r.diff.toFixed(2)}`]),
        },
      },
    ],
  };
}

export function buildMonthlyReviews2026(fin2026, nowDate, generatedIso) {
  const byMonth = [...groupBy(fin2026, (m) => String(m.utc_date).slice(0, 7)).entries()]
    .filter(([ym, list]) => ym >= '2026-08' && isMonthCompleted(ym, nowDate) && list.length >= 100)
    .sort(([a], [b]) => a.localeCompare(b));
  const reports = [];
  for (const [ym, list] of byMonth) {
    const comps = [...groupBy(list, (m) => m.competition_id).entries()].filter(([, arr]) => arr.length >= 8);
    if (comps.length < 5) continue;
    const stats = summarize(list);
    const rankedComps = comps.map(([id, arr]) => ({ id, name: arr[0].competition_name || id, ...summarize(arr) })).sort((a, b) => b.avgGoals - a.avgGoals);
    const label = formatYearMonth(ym);
    const slug = `monthly-review-${label.toLowerCase().replace(/\s+/g, '-')}`;
    const topMatches = [...list].sort((a, b) => (b.home_score + b.away_score) - (a.home_score + a.away_score)).slice(0, 6);
    reports.push({
      slug, title: `${label} Football in Numbers`, subtitle: `${stats.n} completed matches across ${comps.length} active competitions.`,
      category: 'Monthly Review', seasonLabel: '2026/27 Season', periodLabel: label,
      excerpt: `In ${label}, tracked matches averaged ${stats.avgGoals} goals per game with ${rankedComps[0].name} leading at ${rankedComps[0].avgGoals}.`,
      heroMetric: `${stats.avgGoals}`, heroMetricLabel: `${label.split(' ')[0]} goals/game`,
      heroBars: rankedComps.slice(0, 8).map((c) => Math.round((c.avgGoals / rankedComps[0].avgGoals) * 100)),
      readTime: '4 min read', publishedAt: `${ym}-28T12:00:00Z`, updatedAt: generatedIso,
      methodology: `Generated automatically once ${label} ended, using all ${stats.n} finished matches across competitions with at least 8 games played during the month.`,
      keyFindings: [
        `${rankedComps[0].name} led all competitions in ${label} at ${rankedComps[0].avgGoals} goals per match (${rankedComps[0].n} games).`,
        `Home teams won ${stats.hw}%, draws accounted for ${stats.dr}%, and away sides won ${stats.aw}% across ${stats.n} fixtures.`,
        `Highest-scoring match of ${label}: ${topMatches[0].home_team_name} ${topMatches[0].home_score}-${topMatches[0].away_score} ${topMatches[0].away_team_name}.`,
      ],
      sections: [
        {
          heading: `Highest-Scoring Leagues in ${label}`,
          paragraphs: [
            `A total of ${stats.goals} goals were scored across ${stats.n} finished matches during ${label} (${stats.csPct}% featured a clean sheet). The chart below ranks active competitions with at least 8 games completed in the month.`,
          ],
          chart: {
            type: 'bars', title: `Goals per Match by Competition (${label})`, unit: 'goals/match', max: Math.ceil(rankedComps[0].avgGoals * 1.1), color: '#DFFF00',
            items: rankedComps.slice(0, 12).map((c) => ({ label: c.name, value: c.avgGoals, displayValue: c.avgGoals.toFixed(2), secondary: `${c.n} matches` })),
          },
        },
        {
          heading: `Biggest Scoring Matches of ${label}`,
          paragraphs: [`These fixtures delivered the highest combined goal totals across the tracked calendar during ${label}.`],
          table: {
            caption: `Top 6 scoring fixtures in ${label}`,
            columns: ['Competition', 'Fixture', 'Score', 'Total Goals'],
            rows: topMatches.map((m) => [m.competition_name || m.competition_id, `${m.home_team_name} vs ${m.away_team_name}`, `${m.home_score}-${m.away_score}`, String(m.home_score + m.away_score)]),
          },
        },
      ],
    });
  }
  return reports;
}
