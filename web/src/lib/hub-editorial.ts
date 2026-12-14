import { MatchRecord, StandingRecord } from './database';
import { SeoClubEntry } from './seo-catalog';
import { SupportedCompetition } from './tools-data';

export interface ClubEditorialSummary {
  paragraphs: string[];
  stats: {
    sampleSize: number;
    finishedCount: number;
    wins: number;
    draws: number;
    losses: number;
    goalsFor: number;
    goalsAgainst: number;
    cleanSheets: number;
    formSequence: string;
  };
}

export interface LeagueEditorialSummary {
  paragraphs: string[];
  highlightsCount: number;
  finishedCount: number;
  avgGoalsPerMatch: string;
}

function isMatchFinished(m: MatchRecord): boolean {
  return m.status === 'FINISHED' || m.status === 'AWARDED';
}

type ClubFormStats = Omit<ClubEditorialSummary['stats'], 'sampleSize' | 'finishedCount' | 'formSequence'> & {
  formChars: string[];
};

function tallyClubForm(target: string, finished: MatchRecord[]): ClubFormStats {
  const stats: ClubFormStats = { wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, cleanSheets: 0, formChars: [] };
  for (const m of finished) {
    const isHome = (m.home_team_name || m.home_team || '').toLowerCase().includes(target);
    const gf = isHome ? (m.home_score ?? 0) : (m.away_score ?? 0);
    const ga = isHome ? (m.away_score ?? 0) : (m.home_score ?? 0);
    stats.goalsFor += gf;
    stats.goalsAgainst += ga;
    if (ga === 0) stats.cleanSheets += 1;
    if (gf > ga) {
      stats.wins += 1;
      stats.formChars.push('W');
    } else if (gf === ga) {
      stats.draws += 1;
      stats.formChars.push('D');
    } else {
      stats.losses += 1;
      stats.formChars.push('L');
    }
  }
  return stats;
}

function clubFixtureClauses(club: SeoClubEntry, matches: MatchRecord[], finished: MatchRecord[]) {
  const upcoming = matches.filter((m) => !isMatchFinished(m));
  const nextFixture = upcoming[upcoming.length - 1];
  const latestFinished = finished[0];
  const latestClause = latestFinished
    ? `Their most recent completed fixture ended ${latestFinished.home_team_name} ${latestFinished.home_score}-${latestFinished.away_score} ${latestFinished.away_team_name} in the ${latestFinished.competition_name || club.leagueName}.`
    : `Completed match results from the current campaign are indexed as soon as official full-time whistles are confirmed.`;
  const nextClause = nextFixture
    ? `Looking ahead on the schedule, ${club.name} faces ${nextFixture.home_team_name} vs ${nextFixture.away_team_name} on ${new Date(nextFixture.utc_date).toUTCString()}.`
    : `Upcoming ${club.leagueName} fixtures and knockout commitments will appear in the match feed below once confirmed by competition organizers.`;
  return { latestClause, nextClause };
}

function clubFormParagraph(club: SeoClubEntry, finishedCount: number, form: ClubFormStats, formSequence: string, latestClause: string): string {
  if (finishedCount === 0) {
    return `${club.name}'s current fixture tracker monitors kickoff times, competition rounds, and verified broadcaster highlight availability across league and cup appearances. ${latestClause}`;
  }
  const avgScored = (form.goalsFor / finishedCount).toFixed(2);
  const avgConceded = (form.goalsAgainst / finishedCount).toFixed(2);
  return `Across the last ${finishedCount} completed matches tracked in our match archive, ${club.name} has recorded ${form.wins} wins, ${form.draws} draws, and ${form.losses} defeats (recent sequence: ${formSequence}). Over that span, the squad has scored ${form.goalsFor} goals (${avgScored} per match) while conceding ${form.goalsAgainst} (${avgConceded} per match), keeping ${form.cleanSheets} clean sheet${form.cleanSheets === 1 ? '' : 's'}. ${latestClause}`;
}

export function buildClubEditorialSummary(
  club: SeoClubEntry,
  matches: MatchRecord[],
): ClubEditorialSummary {
  const finished = matches.filter(
    (m) => isMatchFinished(m) && m.home_score != null && m.away_score != null,
  );
  const { formChars, ...form } = tallyClubForm(club.name.toLowerCase(), finished);
  const formSequence = formChars.slice(0, 5).join('-') || 'Pending';
  const { latestClause, nextClause } = clubFixtureClauses(club, matches, finished);

  const paragraphs = [
    `${club.name} competes in ${club.leagueName} (${club.leagueCode}), one of football's most demanding domestic and continental calendars. On Football Highlights & Clips, supporters can follow verified full-time match highlights, live score timelines, confirmed starting formations, and upcoming fixture dates without spoiler risk or misleading external links.`,
    clubFormParagraph(club, finished.length, { ...form, formChars }, formSequence, latestClause),
    `Supporters who prefer watching full match recaps before checking final scorelines can enable Spoiler-Free Mode from the navigation bar, hiding scores and thumbnails until revealed. ${nextClause}`,
    `Every video linked on ${club.name}'s club hub originates exclusively from official league rights holders, club media channels, and verified broadcast partners so fans get reliable playback and accurate tactical context across every matchday.`,
  ];

  return {
    paragraphs,
    stats: { sampleSize: matches.length, finishedCount: finished.length, ...form, formSequence },
  };
}

export function buildLeagueEditorialSummary(
  league: SupportedCompetition,
  matches: MatchRecord[],
  standings: StandingRecord[],
): LeagueEditorialSummary {
  const finished = matches.filter(
    (m) => isMatchFinished(m) && m.home_score != null && m.away_score != null,
  );
  const highlightsCount = matches.filter((m) => Boolean(m.highlight_video_id)).length;
  const totalGoals = finished.reduce(
    (acc, m) => acc + (m.home_score ?? 0) + (m.away_score ?? 0),
    0,
  );
  const avgGoalsPerMatch = finished.length > 0 ? (totalGoals / finished.length).toFixed(2) : '0.00';

  const leader = standings[0];
  const runnerUp = standings[1];
  const standingsClause = leader
    ? `${leader.team_name} currently leads the ${league.name} table with ${leader.points} points from ${leader.played_games} matches${
        runnerUp ? `, followed by ${runnerUp.team_name} on ${runnerUp.points} points` : ''
      }.`
    : `League standings update automatically after each completed matchday across the ${league.name} campaign.`;

  const paragraphs = [
    `${league.name} (${league.code}) brings together clubs competing across ${league.category} action. This competition hub centralizes verified match highlights, up-to-date standings, upcoming fixture schedules, and official broadcaster directories in one distraction-free view.`,
    finished.length > 0
      ? `In the most recent ${finished.length} completed ${league.name} fixtures tracked on Football Highlights & Clips, teams have combined for ${totalGoals} goals—an average of ${avgGoalsPerMatch} goals per match—with ${highlightsCount} official highlight packages currently available for replay. ${standingsClause}`
      : `Matchday fixtures and official highlight clips for ${league.name} are updated continuously throughout the season. ${standingsClause}`,
    `Every ${league.code} match page provides verified timeline events, confirmed starting lineups, shot-map visualizations when match data is available, and Spoiler-Free Mode support so supporters can catch up on late kickoffs without seeing final scores prematurely.`,
  ];

  return {
    paragraphs,
    highlightsCount,
    finishedCount: finished.length,
    avgGoalsPerMatch,
  };
}
