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

export function buildClubEditorialSummary(
  club: SeoClubEntry,
  matches: MatchRecord[],
): ClubEditorialSummary {
  const target = club.name.toLowerCase();
  const finished = matches.filter(
    (m) => isMatchFinished(m) && m.home_score != null && m.away_score != null,
  );

  let wins = 0;
  let draws = 0;
  let losses = 0;
  let goalsFor = 0;
  let goalsAgainst = 0;
  let cleanSheets = 0;
  const formChars: string[] = [];

  for (const m of finished) {
    const isHome = (m.home_team_name || m.home_team || '').toLowerCase().includes(target);
    const gf = isHome ? (m.home_score ?? 0) : (m.away_score ?? 0);
    const ga = isHome ? (m.away_score ?? 0) : (m.home_score ?? 0);
    goalsFor += gf;
    goalsAgainst += ga;
    if (ga === 0) cleanSheets += 1;
    if (gf > ga) {
      wins += 1;
      formChars.push('W');
    } else if (gf === ga) {
      draws += 1;
      formChars.push('D');
    } else {
      losses += 1;
      formChars.push('L');
    }
  }

  const formSequence = formChars.slice(0, 5).join('-') || 'Pending';
  const upcoming = matches.filter((m) => !isMatchFinished(m));
  const nextFixture = upcoming[upcoming.length - 1];
  const latestFinished = finished[0];

  const avgScored = finished.length > 0 ? (goalsFor / finished.length).toFixed(2) : '0.00';
  const avgConceded = finished.length > 0 ? (goalsAgainst / finished.length).toFixed(2) : '0.00';

  const latestClause = latestFinished
    ? `Their most recent completed fixture ended ${latestFinished.home_team_name} ${latestFinished.home_score}-${latestFinished.away_score} ${latestFinished.away_team_name} in the ${latestFinished.competition_name || club.leagueName}.`
    : `Completed match results from the current campaign are indexed as soon as official full-time whistles are confirmed.`;

  const nextClause = nextFixture
    ? `Looking ahead on the schedule, ${club.name} faces ${nextFixture.home_team_name} vs ${nextFixture.away_team_name} on ${new Date(nextFixture.utc_date).toUTCString()}.`
    : `Upcoming ${club.leagueName} fixtures and knockout commitments will appear in the match feed below once confirmed by competition organizers.`;

  const paragraphs = [
    `${club.name} competes in ${club.leagueName} (${club.leagueCode}), one of football's most demanding domestic and continental calendars. On Football Highlights & Clips, supporters can follow verified full-time match highlights, live score timelines, confirmed starting formations, and upcoming fixture dates without spoiler risk or misleading external links.`,
    finished.length > 0
      ? `Across the last ${finished.length} completed matches tracked in our match archive, ${club.name} has recorded ${wins} wins, ${draws} draws, and ${losses} defeats (recent sequence: ${formSequence}). Over that span, the squad has scored ${goalsFor} goals (${avgScored} per match) while conceding ${goalsAgainst} (${avgConceded} per match), keeping ${cleanSheets} clean sheet${cleanSheets === 1 ? '' : 's'}. ${latestClause}`
      : `${club.name}'s current fixture tracker monitors kickoff times, competition rounds, and verified broadcaster highlight availability across league and cup appearances. ${latestClause}`,
    `Supporters who prefer watching full match recaps before checking final scorelines can enable Spoiler-Free Mode from the navigation bar, hiding scores and thumbnails until revealed. ${nextClause}`,
    `Every video linked on ${club.name}'s club hub originates exclusively from official league rights holders, club media channels, and verified broadcast partners so fans get reliable playback and accurate tactical context across every matchday.`,
  ];

  return {
    paragraphs,
    stats: {
      sampleSize: matches.length,
      finishedCount: finished.length,
      wins,
      draws,
      losses,
      goalsFor,
      goalsAgainst,
      cleanSheets,
      formSequence,
    },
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
