import fs from 'node:fs';
import path from 'node:path';
import {
  buildAttackingVsDefending2025,
  buildClubAttackDefense2025,
  buildHomeAdvCleanSheets2025,
  isMonthCompleted,
} from './data-reports-builders.mjs';
import {
  buildHighlightAvailabilityReport,
  buildMonthlyReviews2026,
  buildSeasonComparison2026Vs2025,
} from './data-reports-builders-extra.mjs';
import {
  buildBigFiveMidSeasonReviews,
  buildRivalryHeadToHeadArticles,
} from './data-reports-builders-curated.mjs';

const BASE_URL = (process.env.NEXT_PUBLIC_DATABASE_URL || 'https://edge.fc.dirzaaulia.com')
  .replace(/\/rest\/v1\/?$/, '')
  .replace(/\/+$/, '');
const SNAPSHOT_PATH = path.resolve(
  fs.existsSync('src') ? 'src/data/data-reports-snapshot.json' : 'web/src/data/data-reports-snapshot.json',
);

const COLS = 'id,competition_id,competition_name,season,utc_date,status,home_team_name,away_team_name,home_score,away_score,highlight_video_id,youtube_region_info';

async function fetchPagedMatches(season) {
  const all = [];
  const pageSize = 1000;
  for (let offset = 0; offset < 20000; offset += pageSize) {
    const url = `${BASE_URL}/rest/v1/matches?select=${COLS}&season=eq.${season}&status=eq.FINISHED&order=utc_date.asc&limit=${pageSize}&offset=${offset}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(25000) });
    if (!res.ok) throw new Error(`PostgREST ${season} offset=${offset} failed: HTTP ${res.status}`);
    const page = await res.json();
    if (!Array.isArray(page) || page.length === 0) break;
    all.push(...page);
    if (page.length < pageSize) break;
  }
  return all.filter((m) => m.home_score !== null && m.away_score !== null);
}

async function main() {
  try {
    const [fin2025, fin2026] = await Promise.all([fetchPagedMatches(2025), fetchPagedMatches(2026)]);
    if (fin2025.length < 1000) {
      throw new Error(`Unexpectedly small 2025 dataset (${fin2025.length} rows)`);
    }
    const nowDate = new Date();
    const generatedIso = nowDate.toISOString();
    const completed2026 = fin2026.filter((m) => isMonthCompleted(String(m.utc_date).slice(0, 7), nowDate));
    const latestCompletedYm = completed2026.length
      ? [...new Set(completed2026.map((m) => String(m.utc_date).slice(0, 7)))].sort().at(-1)
      : '';

    const monthly = buildMonthlyReviews2026(fin2026, nowDate, generatedIso);
    const big5 = buildBigFiveMidSeasonReviews(fin2025, completed2026, latestCompletedYm, generatedIso);
    const rivalries = buildRivalryHeadToHeadArticles([...fin2025, ...fin2026], generatedIso);
    const reports = [
      buildAttackingVsDefending2025(fin2025, generatedIso),
      buildClubAttackDefense2025(fin2025, generatedIso),
      buildHomeAdvCleanSheets2025(fin2025, generatedIso),
      buildHighlightAvailabilityReport(fin2025, fin2026, generatedIso),
      buildSeasonComparison2026Vs2025(fin2025, completed2026, latestCompletedYm, generatedIso),
      ...big5,
      ...monthly,
      ...rivalries,
    ];

    fs.mkdirSync(path.dirname(SNAPSHOT_PATH), { recursive: true });
    fs.writeFileSync(
      SNAPSHOT_PATH,
      JSON.stringify({ generatedAt: generatedIso, sourceLabel: 'Football Highlights & Clips match archive', reports }, null, 2) + '\n',
      'utf8',
    );
    console.log(`[data-reports] generated ${reports.length} reports (2025=${fin2025.length}, 2026=${fin2026.length}, big5=${big5.length}, monthly=${monthly.length}, h2h=${rivalries.length})`);
  } catch (err) {
    if (fs.existsSync(SNAPSHOT_PATH)) {
      console.warn(`[data-reports] fetch skipped, keeping existing snapshot: ${err.message}`);
      return;
    }
    throw err;
  }
}

main();
