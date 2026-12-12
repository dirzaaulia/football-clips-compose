import { MatchRecord } from './database';
import { getVerifiedFootballNews, FeedArticle } from './articles';

/**
 * Searches real journalism feeds for authentic match reports mentioning both teams.
 */
export async function findVerifiedMatchReport(
  homeTeam: string,
  awayTeam: string,
): Promise<FeedArticle | null> {
  try {
    const articles = await getVerifiedFootballNews(25);
    const h = homeTeam.toLowerCase().trim();
    const a = awayTeam.toLowerCase().trim();

    const cleanTeam = (name: string) =>
      name
        .toLowerCase()
        .replace(/\b(fc|afc|cf|bc|sc|united|city|hotspur)\b/gi, '')
        .trim();

    const hClean = cleanTeam(h);
    const aClean = cleanTeam(a);

    for (const art of articles) {
      const text = `${art.title} ${art.description}`.toLowerCase();
      const hasHome = (hClean.length >= 3 && text.includes(hClean)) || text.includes(h);
      const hasAway = (aClean.length >= 3 && text.includes(aClean)) || text.includes(a);

      if (hasHome && hasAway) {
        return art;
      }
    }
  } catch (err) {
    console.warn('Failed to match verified RSS report:', err);
  }
  return null;
}

/** Rejects short or syndicated external snippets (e.g. "Continue reading...") */
export function isCleanEditorialStory(story?: string | null): boolean {
  if (!story) return false;
  const trimmed = story.trim();
  if (trimmed.length < 600) return false;
  const lower = trimmed.toLowerCase();
  if (lower.includes('continue reading') || lower.includes('sign up now')) {
    return false;
  }
  const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
  return wordCount >= 120;
}

/** True only when a match has real, non-boilerplate editorial or tactical data. */
export function isSubstantiveMatchContent(match: MatchRecord): boolean {
  if (match.recap_analysis && match.recap_analysis.trim().length >= 250) {
    return true;
  }
  if (isCleanEditorialStory(match.editorial_story)) {
    return true;
  }
  const hasFormations = Boolean(match.formations?.home?.formation || match.formations?.away?.formation);
  const hasStats = Boolean(
    match.statistics?.home &&
      Object.keys(match.statistics.home).length > 0 &&
      match.statistics?.away &&
      Object.keys(match.statistics.away).length > 0,
  );
  const hasEvents = Boolean(match.events && match.events.length >= 2);
  return hasFormations && hasStats && hasEvents;
}

function buildMatchContext(match: MatchRecord, home: string, away: string): string {
  const comp = match.competition_name || 'League Competition';
  const stage = match.round_name || match.stage || (match.matchday ? `Matchday ${match.matchday}` : 'Official Fixture');
  const finished = match.status === 'FINISHED' || match.status === 'AWARDED';
  const scoreLine = match.home_score != null && match.away_score != null
    ? `${home} ${match.home_score} - ${match.away_score} ${away}`
    : 'Scoreline pending confirmation';

  return `### 1. Match Overview
The ${comp} (${stage}) fixture between **${home}** and **${away}** kicked off on ${new Date(match.utc_date).toUTCString()}.

${finished ? `The match concluded with a final scoreline of **${scoreLine}**.` : `Fixture status is currently listed as **${match.status || 'SCHEDULED'}**.`}`;
}

function buildTacticalSetups(match: MatchRecord, home: string, away: string): string | null {
  const homeFormation = match.formations?.home?.formation;
  const awayFormation = match.formations?.away?.formation;
  if (!homeFormation && !awayFormation) return null;

  const homeStarters = match.formations?.home?.starters?.slice(0, 4).map((p) => p.name).join(', ');
  const awayStarters = match.formations?.away?.starters?.slice(0, 4).map((p) => p.name).join(', ');

  const parts: string[] = ['### 2. Confirmed Lineups & Formations'];
  if (homeFormation) {
    parts.push(`${home} started in a **${homeFormation}** setup${homeStarters ? `, anchored by ${homeStarters}` : ''}.`);
  }
  if (awayFormation) {
    parts.push(`${away} lined up in a **${awayFormation}** shape${awayStarters ? `, featuring ${awayStarters}` : ''}.`);
  }
  return parts.join('\n\n');
}

function buildMatchFlowAndStats(match: MatchRecord, home: string, away: string): string | null {
  const stats = match.statistics;
  const homePoss = stats?.home?.['possession'] || stats?.home?.['possessionPct'];
  const awayPoss = stats?.away?.['possession'] || stats?.away?.['possessionPct'];
  const homeShots = stats?.home?.['shots'] || stats?.home?.['totalShots'];
  const awayShots = stats?.away?.['shots'] || stats?.away?.['totalShots'];

  if (!homePoss && !homeShots) return null;

  const lines: string[] = ['### 3. Official Match Statistics'];
  if (homePoss && awayPoss) {
    lines.push(`**Possession**: ${home} held **${homePoss}** compared to ${away}'s **${awayPoss}**.`);
  }
  if (homeShots && awayShots) {
    lines.push(`**Total Shots**: ${home} recorded **${homeShots}** attempts while ${away} registered **${awayShots}**.`);
  }
  return lines.join('\n\n');
}

function buildDecisiveMoments(match: MatchRecord): string | null {
  const goals = match.events?.filter((e) => e.scoring_play || e.type.toLowerCase().includes('goal')) || [];
  if (goals.length === 0) return null;

  const goalDescriptions = goals
    .map((g) => `- **${g.clock}**: Goal scored by **${g.player}**${g.assist ? ` (assisted by ${g.assist})` : ''}.`)
    .join('\n');

  return `### 4. Key Match Events
${goalDescriptions}`;
}

/** Build a strictly factual match summary from verified match fields (zero fabricated metrics). */
export function generateAlgorithmicTacticalRecap(match: MatchRecord): string {
  const home = match.home_team_name || match.home_team || 'Home Club';
  const away = match.away_team_name || match.away_team || 'Away Club';

  const sections = [
    buildMatchContext(match, home, away),
    buildTacticalSetups(match, home, away),
    buildMatchFlowAndStats(match, home, away),
    buildDecisiveMoments(match),
  ].filter((s): s is string => Boolean(s));

  return sections.join('\n\n');
}
