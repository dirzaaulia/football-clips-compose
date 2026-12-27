const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const BIG_FIVE_IDS = new Set(['PL', 'PD', 'SA', 'BL1', 'FL1']);
const EURO_TOP_CLUB_IDS = new Set(['PL', 'PD', 'SA', 'BL1', 'FL1', 'DED', 'PPL']);

function r1(n) { return Math.round(n * 10) / 10; }
function r2(n) { return Math.round(n * 100) / 100; }

export function isMonthCompleted(ym, nowDate = new Date()) {
  const [y, m] = ym.split('-').map(Number);
  const monthEnd = new Date(Date.UTC(y, m, 0, 23, 59, 59));
  return monthEnd.getTime() < nowDate.getTime();
}

export function formatYearMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

function summarizeMatches(list) {
  const n = list.length;
  if (n === 0) return { n: 0, goals: 0, avgGoals: 0, csPct: 0, nilNilPct: 0, homeWinPct: 0, drawPct: 0, awayWinPct: 0, highPct: 0, avgHome: 0, avgAway: 0 };
  let goals = 0, homeG = 0, awayG = 0, cs = 0, nilNil = 0, hw = 0, dr = 0, aw = 0, high = 0;
  for (const m of list) {
    const hs = Number(m.home_score ?? 0);
    const as = Number(m.away_score ?? 0);
    goals += hs + as;
    homeG += hs;
    awayG += as;
    if (hs === 0 || as === 0) cs += 1;
    if (hs === 0 && as === 0) nilNil += 1;
    if (hs > as) hw += 1;
    else if (hs === as) dr += 1;
    else aw += 1;
    if (hs + as >= 4) high += 1;
  }
  return {
    n, goals, avgGoals: r2(goals / n), avgHome: r2(homeG / n), avgAway: r2(awayG / n),
    csPct: r1((cs * 100) / n), nilNilPct: r1((nilNil * 100) / n),
    homeWinPct: r1((hw * 100) / n), drawPct: r1((dr * 100) / n), awayWinPct: r1((aw * 100) / n),
    highPct: r1((high * 100) / n),
  };
}

function groupBy(items, keyFn) {
  const map = new Map();
  for (const item of items) {
    const k = keyFn(item);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(item);
  }
  return map;
}

function topThrillers(list, limit = 8) {
  return [...list]
    .sort((a, b) => (b.home_score + b.away_score) - (a.home_score + a.away_score) || String(b.utc_date).localeCompare(String(a.utc_date)))
    .slice(0, limit);
}

function formatReadableDate(iso) {
  const d = new Date(iso);
  return `${d.getUTCDate()} ${MONTH_NAMES[d.getUTCMonth()].slice(0, 3)} ${d.getUTCFullYear()}`;
}

export function buildAttackingVsDefending2025(fin2025, generatedIso) {
  const byComp = [...groupBy(fin2025, (m) => m.competition_id).entries()]
    .filter(([, list]) => list.length >= 25)
    .map(([id, list]) => ({ id, name: list[0].competition_name || id, ...summarizeMatches(list) }))
    .sort((a, b) => b.avgGoals - a.avgGoals);
  const top = byComp[0];
  const low = byComp[byComp.length - 1];
  const overall = summarizeMatches(fin2025);
  return {
    slug: 'attacking-vs-defending-leagues-2025-26',
    title: 'Attacking vs Defending Across Supported Leagues (2025/26)',
    subtitle: `Full-season scoring rates, clean-sheet matches, and goalless draws across ${byComp.length} completed competitions.`,
    category: 'Season Review', seasonLabel: '2025/26 Season', periodLabel: 'Full Season 2025/26',
    excerpt: `${top.name} topped the 2025/26 scoring chart at ${top.avgGoals} goals per game, while ${low.name} stayed the tightest at ${low.avgGoals} across ${overall.n.toLocaleString('en-US')} matches.`,
    heroMetric: `${top.avgGoals}`, heroMetricLabel: `${top.id} goals/game`,
    heroBars: byComp.slice(0, 8).map((c) => Math.round((c.avgGoals / top.avgGoals) * 100)),
    readTime: '5 min read', publishedAt: '2026-12-27T08:00:00Z', updatedAt: generatedIso,
    methodology: `Calculated directly from ${overall.n.toLocaleString('en-US')} finished 2025/26 matches in our football archive across competitions with at least 25 completed games.`,
    keyFindings: [
      `${top.name} led all tracked leagues and cups at ${top.avgGoals} goals per match (${top.goals} total goals).`,
      `${low.name} produced the lowest scoring rate at ${low.avgGoals} goals per match with ${low.csPct}% of games featuring a clean sheet.`,
      `Overall across ${overall.n.toLocaleString('en-US')} completed matches, games averaged ${overall.avgGoals} goals with ${overall.nilNilPct}% ending 0-0.`,
    ],
    sections: [
      {
        heading: 'Scoring Output by Competition',
        paragraphs: [
          `Across the full 2025/26 campaign, Football Highlights & Clips recorded ${overall.n.toLocaleString('en-US')} finished fixtures with at least 25 matches per competition. The spread between open, end-to-end leagues and cagey defensive divisions remained wide from start to finish.`,
          `At the top end, ${top.name} averaged ${top.avgGoals} goals per game (${top.highPct}% of matches reached four or more goals). At the tighter end, ${low.name} averaged just ${low.avgGoals} goals per game, proving that low-scoring contests still define major parts of the calendar.`,
        ],
        chart: {
          type: 'bars', title: 'Average Goals per Match (Top 14 Competitions, 2025/26)', unit: 'goals/match', max: Math.ceil(top.avgGoals * 1.05), color: '#DFFF00',
          items: byComp.slice(0, 14).map((c) => ({ label: c.name, value: c.avgGoals, displayValue: c.avgGoals.toFixed(2), secondary: `${c.n} matches` })),
        },
      },
      {
        heading: 'Clean Sheets & Goalless Draws',
        paragraphs: [
          `Average goals alone do not capture how often matches stay shut down. A match is counted as a clean-sheet game when at least one side fails to score. Comparing goalless draws alongside clean-sheet rates highlights where defending dominated week after week.`,
        ],
        table: {
          caption: 'Full 2025/26 attacking and defensive summary (competitions with >= 25 finished matches)',
          columns: ['Competition', 'Matches', 'Goals/Match', 'Clean Sheet %', '0-0 %', '4+ Goals %'],
          rows: byComp.map((c) => [c.name, String(c.n), c.avgGoals.toFixed(2), `${c.csPct}%`, `${c.nilNilPct}%`, `${c.highPct}%`]),
        },
      },
    ],
  };
}

export function buildClubAttackDefense2025(fin2025, generatedIso) {
  const clubMap = new Map();
  for (const m of fin2025) {
    if (!EURO_TOP_CLUB_IDS.has(m.competition_id)) continue;
    for (const side of ['home', 'away']) {
      const name = side === 'home' ? m.home_team_name : m.away_team_name;
      if (!name) continue;
      const key = `${m.competition_id}::${name}`;
      if (!clubMap.has(key)) clubMap.set(key, { name, comp: m.competition_name || m.competition_id, gp: 0, gf: 0, ga: 0, cs: 0 });
      const row = clubMap.get(key);
      const gf = side === 'home' ? Number(m.home_score ?? 0) : Number(m.away_score ?? 0);
      const ga = side === 'home' ? Number(m.away_score ?? 0) : Number(m.home_score ?? 0);
      row.gp += 1; row.gf += gf; row.ga += ga; if (ga === 0) row.cs += 1;
    }
  }
  const clubs = [...clubMap.values()].filter((c) => c.gp >= 28).map((c) => ({ ...c, gfPg: r2(c.gf / c.gp), gaPg: r2(c.ga / c.gp) }));
  const bestAttack = [...clubs].sort((a, b) => b.gfPg - a.gfPg).slice(0, 12);
  const bestDefense = [...clubs].sort((a, b) => a.gaPg - b.gaPg).slice(0, 12);
  return {
    slug: 'best-attacks-vs-tightest-defenses-2025-26',
    title: 'Strongest Attacks vs Tightest Defenses in Europe (2025/26)',
    subtitle: 'Full-season club rankings across Europe’s Big Five, Eredivisie, and Liga Portugal.',
    category: 'Club Data', seasonLabel: '2025/26 Season', periodLabel: 'Full Season 2025/26',
    excerpt: `${bestAttack[0].name} led European league scoring at ${bestAttack[0].gfPg} goals per game, while ${bestDefense[0].name} conceded just ${bestDefense[0].gaPg} per game.`,
    heroMetric: `${bestAttack[0].gfPg}`, heroMetricLabel: `${bestAttack[0].name} GF/match`,
    heroBars: bestAttack.slice(0, 8).map((c) => Math.round((c.gfPg / bestAttack[0].gfPg) * 100)),
    readTime: '5 min read', publishedAt: '2026-12-27T08:05:00Z', updatedAt: generatedIso,
    methodology: `Aggregated from all finished 2025/26 league matches (minimum 28 league games played) in Premier League, LaLiga, Serie A, Bundesliga, Ligue 1, Eredivisie, and Liga Portugal in our football archive.`,
    keyFindings: [
      `${bestAttack[0].name} (${bestAttack[0].comp}) averaged ${bestAttack[0].gfPg} goals scored per match (${bestAttack[0].gf} in ${bestAttack[0].gp} games).`,
      `${bestDefense[0].name} (${bestDefense[0].comp}) recorded the tightest defense at ${bestDefense[0].gaPg} goals conceded per match (${bestDefense[0].cs} clean sheets).`,
      `Attacking dominance often crossed borders: multiple leagues placed clubs inside the top 12 for both scoring and defending.`,
    ],
    sections: [
      {
        heading: 'Most Productive League Attacks',
        paragraphs: [
          `Looking only at completed domestic league fixtures avoids skewed samples from early cup rounds. ${bestAttack[0].name} set the pace across the seven tracked leagues with ${bestAttack[0].gf} goals in ${bestAttack[0].gp} matches (${bestAttack[0].gfPg} per game).`,
        ],
        chart: {
          type: 'bars', title: 'Top 12 Attacks — Goals Scored per League Match (2025/26)', unit: 'GF/match', max: Math.ceil(bestAttack[0].gfPg * 1.1), color: '#DFFF00',
          items: bestAttack.map((c) => ({ label: c.name, value: c.gfPg, displayValue: c.gfPg.toFixed(2), secondary: `${c.comp} • ${c.gf} GF` })),
        },
      },
      {
        heading: 'Tightest Defenses Over a Full Season',
        paragraphs: [
          `Keeping goals out across 30+ league matches demands consistency week after week. ${bestDefense[0].name} conceded only ${bestDefense[0].ga} goals in ${bestDefense[0].gp} games while posting ${bestDefense[0].cs} clean sheets.`,
        ],
        table: {
          caption: 'Top 12 defenses by goals conceded per league match (2025/26)',
          columns: ['Club', 'League', 'Matches', 'Conceded', 'GA/Match', 'Clean Sheets'],
          rows: bestDefense.map((c) => [c.name, c.comp, String(c.gp), String(c.ga), c.gaPg.toFixed(2), String(c.cs)]),
        },
      },
    ],
  };
}

export function buildHomeAdvCleanSheets2025(fin2025, generatedIso) {
  const overall = summarizeMatches(fin2025);
  const big5Splits = [...BIG_FIVE_IDS].map((id) => {
    const list = fin2025.filter((m) => m.competition_id === id);
    return { id, name: list[0]?.competition_name || id, ...summarizeMatches(list) };
  }).filter((x) => x.n > 0);
  const months = [...groupBy(fin2025, (m) => String(m.utc_date).slice(0, 7)).entries()]
    .filter(([ym, list]) => ym >= '2025-08' && ym <= '2026-05' && list.length >= 100)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([ym, list]) => ({ ym, label: formatYearMonth(ym).replace(' 20', " '"), ...summarizeMatches(list) }));
  const thrillers = topThrillers(fin2025, 8);
  return {
    slug: 'home-advantage-and-clean-sheets-2025-26',
    title: 'Home Advantage & Monthly Goal Trends (2025/26)',
    subtitle: `How often home sides won, drew, or lost across ${overall.n.toLocaleString('en-US')} full-season games, plus 10-month scoring shifts.`,
    category: 'Trends', seasonLabel: '2025/26 Season', periodLabel: 'August 2025 – May 2026',
    excerpt: `Home teams won ${overall.homeWinPct}% of completed 2025/26 matches while away teams took ${overall.awayWinPct}%. Scoring peaked at ${Math.max(...months.map((m) => m.avgGoals)).toFixed(2)} goals per game.`,
    heroMetric: `${overall.homeWinPct}%`, heroMetricLabel: 'home win rate',
    heroBars: months.slice(-8).map((m) => Math.round((m.avgGoals / 3.2) * 100)),
    readTime: '5 min read', publishedAt: '2026-12-27T08:10:00Z', updatedAt: generatedIso,
    methodology: `Computed from all ${overall.n.toLocaleString('en-US')} finished 2025/26 fixtures in our football archive (monthly trend includes months from August 2025 through May 2026 with >= 100 completed matches).`,
    keyFindings: [
      `Across all tracked competitions, home teams won ${overall.homeWinPct}%, draws accounted for ${overall.drawPct}%, and away teams won ${overall.awayWinPct}%.`,
      `Home sides scored ${overall.avgHome} goals per game on average versus ${overall.avgAway} for visiting teams.`,
      `The highest-scoring match of the dataset finished ${thrillers[0].home_team_name} ${thrillers[0].home_score}-${thrillers[0].away_score} ${thrillers[0].away_team_name}.`,
    ],
    sections: [
      {
        heading: 'Home vs Draw vs Away Across the Big Five',
        paragraphs: [
          `Playing at home still delivers a clear statistical edge across Europe’s top five divisions, though strong away teams continue to pick up roughly three wins in every ten fixtures.`,
        ],
        chart: {
          type: 'split', title: 'Result Breakdown in Europe’s Big Five (2025/26)',
          items: big5Splits.map((l) => ({
            label: l.name,
            segments: [
              { label: 'Home Win', value: l.homeWinPct, color: '#DFFF00' },
              { label: 'Draw', value: l.drawPct, color: '#7098F8' },
              { label: 'Away Win', value: l.awayWinPct, color: '#38BDF8' },
            ],
          })),
        },
      },
      {
        heading: 'Month-by-Month Goal Pace & Biggest Thrillers',
        paragraphs: [
          `Tracking goals per match from August through May shows how scoring shifts as weather cools, cups intensify, and spring title/relegation races tighten.`,
        ],
        table: {
          caption: 'Highest-scoring completed matches of 2025/26',
          columns: ['Date', 'Competition', 'Fixture', 'Score', 'Total Goals'],
          rows: thrillers.map((m) => [
            formatReadableDate(m.utc_date), m.competition_name || m.competition_id,
            `${m.home_team_name} vs ${m.away_team_name}`, `${m.home_score}-${m.away_score}`, String(m.home_score + m.away_score),
          ]),
        },
      },
    ],
  };
}
