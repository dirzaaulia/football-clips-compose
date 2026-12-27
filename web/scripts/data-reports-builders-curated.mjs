import { formatYearMonth } from './data-reports-builders.mjs';

const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;

const BIG_FIVE_META = [
  { id: 'PL', name: 'Premier League', slug: 'premier-league-2026-27-mid-season-review' },
  { id: 'PD', name: 'LaLiga', slug: 'laliga-2026-27-mid-season-review' },
  { id: 'SA', name: 'Serie A', slug: 'serie-a-2026-27-mid-season-review' },
  { id: 'BL1', name: 'Bundesliga', slug: 'bundesliga-2026-27-mid-season-review' },
  { id: 'FL1', name: 'Ligue 1', slug: 'ligue-1-2026-27-mid-season-review' },
];

const CURATED_RIVALRIES = [
  { slug: 'el-clasico-real-madrid-vs-barcelona-stats', title: 'Real Madrid vs Barcelona: Recent Results & Goal Trends', a: ['Real Madrid'], b: ['Barcelona'], league: 'LaLiga' },
  { slug: 'madrid-derby-atletico-vs-real-madrid-stats', title: 'Atlético Madrid vs Real Madrid: Recent Head-to-Head Numbers', a: ['Atlético Madrid', 'Atletico Madrid'], b: ['Real Madrid'], league: 'LaLiga' },
  { slug: 'north-london-derby-arsenal-vs-tottenham-stats', title: 'Arsenal vs Tottenham: Recent Derby Results & Scoring', a: ['Arsenal'], b: ['Tottenham Hotspur', 'Tottenham'], league: 'Premier League' },
  { slug: 'london-rivalry-arsenal-vs-chelsea-stats', title: 'Arsenal vs Chelsea: Recent Head-to-Head Breakdown', a: ['Arsenal'], b: ['Chelsea'], league: 'Premier League' },
  { slug: 'manchester-city-vs-liverpool-recent-results', title: 'Manchester City vs Liverpool: Recent Meetings & Trends', a: ['Manchester City'], b: ['Liverpool'], league: 'Premier League' },
  { slug: 'manchester-derby-city-vs-united-stats', title: 'Manchester City vs Manchester United: Recent Derby Record', a: ['Manchester City'], b: ['Manchester United'], league: 'Premier League' },
  { slug: 'liverpool-vs-manchester-united-recent-stats', title: 'Liverpool vs Manchester United: Recent Results & Goals', a: ['Liverpool'], b: ['Manchester United'], league: 'Premier League' },
  { slug: 'merseyside-derby-liverpool-vs-everton-stats', title: 'Liverpool vs Everton: Recent Merseyside Derby Record', a: ['Liverpool'], b: ['Everton'], league: 'Premier League' },
  { slug: 'milan-derby-inter-vs-ac-milan-stats', title: 'Inter vs AC Milan: Recent Derby della Madonnina Record', a: ['Internazionale', 'Inter'], b: ['AC Milan'], league: 'Serie A' },
  { slug: 'derby-ditalia-juventus-vs-inter-stats', title: 'Juventus vs Inter: Recent Meetings & Clean Sheets', a: ['Juventus'], b: ['Internazionale', 'Inter'], league: 'Serie A' },
  { slug: 'rome-derby-roma-vs-lazio-stats', title: 'AS Roma vs Lazio: Recent Rome Derby Results', a: ['AS Roma', 'Roma'], b: ['Lazio'], league: 'Serie A' },
  { slug: 'der-klassiker-bayern-vs-dortmund-stats', title: 'Bayern Munich vs Borussia Dortmund: Recent Klassiker Stats', a: ['Bayern Munich'], b: ['Borussia Dortmund'], league: 'Bundesliga' },
  { slug: 'le-classique-psg-vs-marseille-stats', title: 'PSG vs Marseille: Recent Le Classique Record & Goals', a: ['Paris Saint-Germain', 'Paris Saint-Germain FC'], b: ['Marseille'], league: 'Ligue 1' },
  { slug: 'de-topper-ajax-vs-psv-stats', title: 'Ajax vs PSV: Recent Head-to-Head Results & Scoring', a: ['Ajax Amsterdam', 'Ajax'], b: ['PSV Eindhoven', 'PSV'], league: 'Eredivisie' },
  { slug: 'o-classico-benfica-vs-porto-stats', title: 'Benfica vs FC Porto: Recent Meetings & Defensive Record', a: ['Benfica'], b: ['FC Porto', 'Porto'], league: 'Liga Portugal' },
];

function summarizeLeague(list) {
  const n = list.length;
  if (!n) return { n: 0, goals: 0, avgGoals: 0, csPct: 0, hw: 0, dr: 0, aw: 0 };
  let goals = 0, cs = 0, hw = 0, dr = 0, aw = 0;
  for (const m of list) {
    const hs = Number(m.home_score ?? 0), as = Number(m.away_score ?? 0);
    goals += hs + as;
    if (hs === 0 || as === 0) cs += 1;
    if (hs > as) hw += 1; else if (hs === as) dr += 1; else aw += 1;
  }
  return { n, goals, avgGoals: r2(goals / n), csPct: r1((cs * 100) / n), hw: r1((hw * 100) / n), dr: r1((dr * 100) / n), aw: r1((aw * 100) / n) };
}

function aggregateClubs(list) {
  const map = new Map();
  for (const m of list) {
    for (const side of ['home', 'away']) {
      const name = side === 'home' ? m.home_team_name : m.away_team_name;
      if (!name) continue;
      if (!map.has(name)) map.set(name, { name, gp: 0, gf: 0, ga: 0, cs: 0 });
      const row = map.get(name);
      const gf = Number(side === 'home' ? m.home_score : m.away_score);
      const ga = Number(side === 'home' ? m.away_score : m.home_score);
      row.gp += 1; row.gf += gf; row.ga += ga; if (ga === 0) row.cs += 1;
    }
  }
  return [...map.values()].filter((c) => c.gp >= 6).map((c) => ({ ...c, gfPg: r2(c.gf / c.gp), gaPg: r2(c.ga / c.gp) }));
}

function buildOneLeagueReview(meta, fin2025, completed2026, latestYm, generatedIso) {
  const l25 = fin2025.filter((m) => m.competition_id === meta.id);
  const l26 = completed2026.filter((m) => m.competition_id === meta.id);
  if (l25.length < 25 || l26.length < 30) return null;
  const s25 = summarizeLeague(l25), s26 = summarizeLeague(l26), diff = r2(s26.avgGoals - s25.avgGoals);
  const clubs = aggregateClubs(l26);
  const attacks = [...clubs].sort((a, b) => b.gfPg - a.gfPg).slice(0, 6);
  const defenses = [...clubs].sort((a, b) => a.gaPg - b.gaPg).slice(0, 6);
  const periodLabel = latestYm ? `Aug – ${formatYearMonth(latestYm)}` : 'Completed 2026/27 Months';
  const trendWord = diff > 0.05 ? 'higher' : diff < -0.05 ? 'tighter' : 'virtually level';
  const top = attacks[0], def = defenses[0];
  return {
    slug: meta.slug, title: `${meta.name} 2026/27 So Far: Goals, Clean Sheets & Club Form`,
    subtitle: `How ${meta.name} matches through ${periodLabel} compare with the full 2025/26 campaign.`,
    category: 'Stats & Reviews', seasonLabel: '2026/27 Season', periodLabel,
    excerpt: `Through ${periodLabel}, ${meta.name} averaged ${s26.avgGoals} goals per match (${diff >= 0 ? '+' : ''}${diff} vs 2025/26), with ${top.name} leading the attack at ${top.gfPg} per game.`,
    heroMetric: `${s26.avgGoals}`, heroMetricLabel: 'goals/match',
    heroBars: attacks.map((c) => Math.max(20, Math.round((c.gfPg / top.gfPg) * 100))),
    readTime: '4 min read', publishedAt: '2026-12-27T10:00:00Z', updatedAt: generatedIso,
    methodology: `Covers ${s26.n} finished ${meta.name} matches from completed 2026/27 calendar months (${periodLabel}) compared against ${s25.n} full-season 2025/26 matches. Incomplete current-month fixtures are excluded.`,
    keyFindings: [
      `${meta.name} is scoring ${trendWord} so far: ${s26.avgGoals} goals per match vs ${s25.avgGoals} across full 2025/26.`,
      `${top.name} leads the league in scoring at ${top.gfPg} goals per game (${top.gf} in ${top.gp} completed matches).`,
      `${def.name} owns the tightest back line, conceding ${def.gaPg} per game with ${def.cs} clean sheets.`,
    ],
    sections: [
      {
        heading: 'Scoring Pace vs Last Season',
        paragraphs: [
          `Across ${s26.n} completed matches in ${periodLabel}, ${meta.name} recorded ${s26.goals} total goals (${s26.avgGoals} per game), compared with ${s25.avgGoals} across ${s25.n} matches last season. Clean-sheet games stand at ${s26.csPct}% versus ${s25.csPct}% in 2025/26.`,
        ],
        chart: {
          type: 'split', title: `${meta.name} Result Split (${periodLabel})`,
          items: [
            { label: '2026/27 So Far', segments: [{ label: 'Home Win', value: s26.hw, color: '#DFFF00' }, { label: 'Draw', value: s26.dr, color: '#7098F8' }, { label: 'Away Win', value: s26.aw, color: '#38BDF8' }] },
            { label: 'Full 2025/26', segments: [{ label: 'Home Win', value: s25.hw, color: '#DFFF00' }, { label: 'Draw', value: s25.dr, color: '#7098F8' }, { label: 'Away Win', value: s25.aw, color: '#38BDF8' }] },
          ],
        },
      },
      {
        heading: 'Top Attacks & Tightest Defenses',
        paragraphs: [`${top.name} sets the attacking benchmark early in the season, while ${def.name} has kept games tightest at the other end.`],
        chart: {
          type: 'bars', title: `${meta.name} Top 6 Attacks (Goals Scored/Match)`, unit: 'GF/match', max: Math.ceil(top.gfPg * 1.1), color: '#DFFF00',
          items: attacks.map((c) => ({ label: c.name, value: c.gfPg, displayValue: c.gfPg.toFixed(2), secondary: `${c.gf} GF in ${c.gp}` })),
        },
        table: {
          caption: `Tightest 6 defenses in ${meta.name} (${periodLabel})`,
          columns: ['Club', 'Matches', 'Conceded', 'GA/Match', 'Clean Sheets'],
          rows: defenses.map((c) => [c.name, String(c.gp), String(c.ga), c.gaPg.toFixed(2), String(c.cs)]),
        },
      },
    ],
  };
}

export function buildBigFiveMidSeasonReviews(fin2025, completed2026, latestCompletedYm, generatedIso) {
  return BIG_FIVE_META.map((meta) => buildOneLeagueReview(meta, fin2025, completed2026, latestCompletedYm, generatedIso)).filter(Boolean);
}

function matchesSide(name, aliases) {
  return aliases.includes(String(name || '').trim());
}

function buildOneRivalry(spec, allFinished, generatedIso) {
  const games = allFinished
    .filter((m) => (matchesSide(m.home_team_name, spec.a) && matchesSide(m.away_team_name, spec.b)) || (matchesSide(m.home_team_name, spec.b) && matchesSide(m.away_team_name, spec.a)))
    .sort((x, y) => String(y.utc_date).localeCompare(String(x.utc_date)));
  if (games.length < 2) return null;
  let aWins = 0, draws = 0, bWins = 0, aGoals = 0, bGoals = 0, aCs = 0, bCs = 0;
  for (const m of games) {
    const aHome = matchesSide(m.home_team_name, spec.a);
    const ag = Number(aHome ? m.home_score : m.away_score), bg = Number(aHome ? m.away_score : m.home_score);
    aGoals += ag; bGoals += bg;
    if (bg === 0) aCs += 1; if (ag === 0) bCs += 1;
    if (ag > bg) aWins += 1; else if (ag === bg) draws += 1; else bWins += 1;
  }
  const n = games.length, aName = spec.a[0], bName = spec.b[0], totalG = aGoals + bGoals, avgG = r2(totalG / n);
  const aPct = r1((aWins * 100) / n), dPct = r1((draws * 100) / n), bPct = r1((bWins * 100) / n);
  const leader = aWins > bWins ? `${aName} hold the edge` : bWins > aWins ? `${bName} hold the edge` : 'Both sides are level';
  const rows = games.map((m) => [String(m.utc_date).slice(0, 10).replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1'), m.competition_name || m.competition_id, `${m.home_team_name} vs ${m.away_team_name}`, `${m.home_score}-${m.away_score}`]);
  return {
    slug: spec.slug, title: spec.title, subtitle: `${aName} vs ${bName} across ${n} recent meetings in 2025/26 and 2026/27.`,
    category: 'Head-to-Head', seasonLabel: `${spec.league}`, periodLabel: `${n} Recent Meetings`,
    excerpt: `${leader} across the last ${n} finished meetings (${aWins}W-${draws}D-${bWins}L), averaging ${avgG} goals per game.`,
    heroMetric: `${avgG}`, heroMetricLabel: 'goals/meeting',
    heroBars: [Math.max(15, Math.round(aPct)), Math.max(15, Math.round(dPct)), Math.max(15, Math.round(bPct)), ...games.slice(0, 5).map((m) => Math.max(15, Math.min(100, (m.home_score + m.away_score) * 18)))],
    readTime: '3 min read', publishedAt: games[0].utc_date || '2026-12-20T12:00:00Z', updatedAt: generatedIso,
    methodology: `Compiled strictly from ${n} completed official fixtures between ${aName} and ${bName} across the 2025/26 and 2026/27 seasons in our match archive (including domestic league and cup ties where played).`,
    keyFindings: [
      `${aName} record: ${aWins} wins, ${draws} draws, ${bWins} losses (${aGoals} scored, ${bGoals} conceded).`,
      `Average total goals across these ${n} meetings: ${avgG} per match (${totalG} total goals).`,
      `Clean sheets: ${aName} kept ${aCs}, while ${bName} kept ${bCs}.`,
    ],
    sections: [
      {
        heading: 'Recent Result Balance',
        paragraphs: [`Across their ${n} most recent completed meetings in our archive, ${leader.toLowerCase()} with ${aName} claiming ${aWins} win${aWins === 1 ? '' : 's'}, ${bName} taking ${bWins}, and ${draws} finishing level.`],
        chart: {
          type: 'split', title: `${aName} vs ${bName} (${n} Meetings)`,
          items: [{ label: 'Head-to-Head', segments: [{ label: `${aName} Win`, value: aPct, color: '#DFFF00' }, { label: 'Draw', value: dPct, color: '#7098F8' }, { label: `${bName} Win`, value: bPct, color: '#38BDF8' }] }],
        },
      },
      {
        heading: 'All Recent Results',
        paragraphs: [`Every completed fixture between ${aName} and ${bName} recorded during the 2025/26 and 2026/27 seasons is listed below, ordered from most recent.`],
        table: { caption: `${aName} vs ${bName} match log (2025/26 – 2026/27)`, columns: ['Date', 'Competition', 'Fixture', 'Score'], rows },
      },
    ],
  };
}

export function buildRivalryHeadToHeadArticles(allFinished, generatedIso) {
  return CURATED_RIVALRIES.map((spec) => buildOneRivalry(spec, allFinished, generatedIso)).filter(Boolean);
}
