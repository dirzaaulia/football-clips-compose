/* eslint-disable @typescript-eslint/no-explicit-any */
import type { EspnSummaryResult, EspnH2HMatch, EspnTeamFormMatch, EspnLeaderEntry, EspnGameInfo } from './espn';
import { parseEspnEvents } from './espn-event-parser';

function stripHtml(html: string): string {
  return html
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function mapRoster(r: any) {
  if (!r) return undefined;
  const allRoster: any[] = r.roster || [];
  const toPlayer = (p: any) => {
    const statsMap: Record<string, number> = {};
    for (const s of p.stats || []) {
      if (s.name && typeof s.value === 'number') statsMap[s.name] = s.value;
    }
    const jImg = p.athlete?.jerseyImages?.[1]?.href || p.athlete?.jerseyImages?.[0]?.href;
    return {
      name: p.athlete?.displayName || p.athlete?.shortName || 'Player',
      jersey: p.jersey || p.athlete?.jersey || '',
      position: p.position?.abbreviation || p.position?.displayName || '',
      formationPlace: p.formationPlace != null ? String(p.formationPlace) : undefined,
      jerseyImage: jImg,
      stats: Object.keys(statsMap).length > 0 ? statsMap : undefined,
    };
  };
  return {
    formation: r.formation || '4-3-3',
    color: r.team?.color || 'DFFF00',
    starters: allRoster.filter((p) => p.starter).map(toPlayer),
    substitutes: allRoster.filter((p) => !p.starter).map(toPlayer),
  };
}

function mapLastFive(entry: any): EspnTeamFormMatch[] {
  return (entry?.events || []).slice(0, 5).map((ev: any, i: number) => ({
    id: String(ev.id || i),
    date: ev.gameDate || '',
    opponentName: ev.opponent?.displayName || ev.opponent?.abbreviation || 'Opponent',
    opponentLogo: ev.opponent?.logo || ev.opponent?.logos?.[0]?.href,
    atVs: ev.atVs || 'vs',
    score: ev.score || '0-0',
    result: (ev.gameResult === 'W' || ev.gameResult === 'L' ? ev.gameResult : 'D') as 'W' | 'D' | 'L',
  }));
}

function mapLeaders(teamLeaders: any): EspnLeaderEntry[] {
  return (teamLeaders?.leaders || []).map((cat: any) => {
    const top = cat.leaders?.[0];
    return {
      category: cat.name || 'stat',
      displayName: cat.displayName || cat.name || 'Leader',
      playerName: top?.athlete?.displayName || 'Player',
      shortName: top?.athlete?.shortName,
      jersey: top?.athlete?.jersey,
      position: top?.athlete?.position?.abbreviation,
      headshot: top?.athlete?.headshot?.href,
      displayValue: top?.displayValue || String(top?.value ?? 0),
      value: Number(top?.value ?? 0),
    };
  });
}

function extractTeamStats(teamBox: any): Record<string, string> {
  const out: Record<string, string> = {};
  if (!teamBox) return out;
  for (const s of teamBox.statistics || []) {
    if (s.name && s.displayValue !== undefined) out[s.name] = String(s.displayValue);
  }
  return out;
}

function normalizeColor(raw: unknown): string | null {
  if (!raw) return null;
  const s = String(raw);
  return s.startsWith('#') ? s : `#${s}`;
}

function findBySide(items: any[], side: 'home' | 'away', teamId: string, fallbackIdx: number) {
  if (!Array.isArray(items) || items.length === 0) return undefined;
  return (
    items.find(
      (item) =>
        item?.homeAway === side ||
        (teamId && String(item?.team?.id || item?.id || '') === teamId),
    ) ?? items[fallbackIdx]
  );
}

function normalizeEspnStatus(state?: string, detail?: string): string {
  const s = String(state || '').toUpperCase();
  const d = String(detail || '').toUpperCase();
  if (s === 'POST') return 'FINISHED';
  if (s === 'IN') return d.includes('HT') || d.includes('HALF') ? 'PAUSED' : 'IN_PLAY';
  if (s === 'PRE') return 'TIMED';
  return 'SCHEDULED';
}

function parseOptionalScore(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseGameInfo(data: any): EspnGameInfo {
  return {
    venueName: data.gameInfo?.venue?.fullName,
    city: data.gameInfo?.venue?.address?.city,
    country: data.gameInfo?.venue?.address?.country,
    attendance: data.gameInfo?.attendance,
    referee: data.gameInfo?.officials?.[0]?.displayName || data.gameInfo?.officials?.[0]?.fullName,
  };
}

function parseH2HMatches(series: any): EspnH2HMatch[] {
  return (series?.events || []).map((ev: any, idx: number): EspnH2HMatch => {
    const evComps: any[] = ev.competitors || [];
    const evHome = evComps.find((c) => c.homeAway === 'home') || evComps[0];
    const evAway = evComps.find((c) => c.homeAway === 'away') || evComps[1];
    return {
      id: String(ev.id || idx),
      date: ev.date || ev.gameDate || '',
      homeTeamId: String(ev.homeTeamId || evHome?.id || ''),
      awayTeamId: String(ev.awayTeamId || evAway?.id || ''),
      homeTeamName: evHome?.team?.displayName || ev.homeTeam?.displayName || 'Home',
      awayTeamName: evAway?.team?.displayName || ev.awayTeam?.displayName || 'Away',
      homeScore: String(ev.homeTeamScore ?? evHome?.score ?? '0'),
      awayScore: String(ev.awayTeamScore ?? evAway?.score ?? '0'),
      scoreText: ev.score || `${ev.homeTeamScore ?? evHome?.score ?? 0}-${ev.awayTeamScore ?? evAway?.score ?? 0}`,
      competitionName:
        ev.leagueName ||
        (series?.title && !series.title.toLowerCase().includes(' vs ') ? series.title : 'H2H Archive'),
    };
  });
}

export function parseEspnSummaryPayload(data: any): EspnSummaryResult {
  const comp = data.header?.competitions?.[0];
  const competitors: any[] = comp?.competitors || [];
  const homeComp = competitors.find((c) => c.homeAway === 'home') || competitors[0];
  const awayComp = competitors.find((c) => c.homeAway === 'away') || competitors[1];

  const homeId = String(homeComp?.id || homeComp?.team?.id || data.boxscore?.teams?.[0]?.team?.id || '');
  const awayId = String(awayComp?.id || awayComp?.team?.id || data.boxscore?.teams?.[1]?.team?.id || '');
  const homeName = String(homeComp?.team?.displayName || data.boxscore?.teams?.[0]?.team?.displayName || '');
  const awayName = String(awayComp?.team?.displayName || data.boxscore?.teams?.[1]?.team?.displayName || '');

  const teams = data.boxscore?.teams || [];
  const homeTeamBox = findBySide(teams, 'home', homeId, 0);
  const awayTeamBox = findBySide(teams, 'away', awayId, 1);

  const statsHome = extractTeamStats(homeTeamBox);
  const statsAway = extractTeamStats(awayTeamBox);
  const rosters = data.rosters || [];
  const homeRoster = findBySide(rosters, 'home', homeId, 0);
  const awayRoster = findBySide(rosters, 'away', awayId, 1);
  const lastFiveGames = data.lastFiveGames || [];
  const homeLastFive = findBySide(lastFiveGames, 'home', homeId, 0);
  const awayLastFive = findBySide(lastFiveGames, 'away', awayId, 1);
  const rawLeaders = data.leaders || [];
  const homeLeaders = findBySide(rawLeaders, 'home', homeId, 0);
  const awayLeaders = findBySide(rawLeaders, 'away', awayId, 1);

  const statusObj = comp?.status;
  const gameInfo = parseGameInfo(data);

  const series = data.seasonseries?.[0];
  const h2hMatches = parseH2HMatches(series);

  const rawEvents =
    data.commentary && data.commentary.length > 0
      ? data.commentary
      : data.keyEvents || comp?.details || [];
  const events = parseEspnEvents(rawEvents, homeId, awayId, homeName, awayName);

  return {
    status: normalizeEspnStatus(statusObj?.type?.state, statusObj?.type?.detail),
    home_score: parseOptionalScore(homeComp?.score),
    away_score: parseOptionalScore(awayComp?.score),
    display_clock: statusObj?.displayClock || statusObj?.type?.shortDetail || null,
    home_color: normalizeColor(homeComp?.team?.color || homeTeamBox?.team?.color),
    away_color: normalizeColor(awayComp?.team?.color || awayTeamBox?.team?.color),
    home_alternate_color: normalizeColor(homeComp?.team?.alternateColor || homeTeamBox?.team?.alternateColor),
    away_alternate_color: normalizeColor(awayComp?.team?.alternateColor || awayTeamBox?.team?.alternateColor),
    statistics:
      Object.keys(statsHome).length > 0 || Object.keys(statsAway).length > 0
        ? { home: statsHome, away: statsAway }
        : null,
    formations: rosters.length >= 2 ? { home: mapRoster(homeRoster), away: mapRoster(awayRoster) } : null,
    editorial_headline: data.article?.headline || null,
    editorial_story: data.article?.story ? stripHtml(data.article.story) : null,
    editorial_source: data.article?.source || 'ESPN Match Report',
    events: events.length > 0 ? events : null,
    gameInfo,
    headToHead:
      h2hMatches.length > 0 || series
        ? { summary: series?.summary, seriesScore: series?.seriesScore, matches: h2hMatches }
        : null,
    lastFive:
      lastFiveGames.length >= 2
        ? { home: mapLastFive(homeLastFive), away: mapLastFive(awayLastFive) }
        : null,
    leaders:
      rawLeaders.length >= 2 ? { home: mapLeaders(homeLeaders), away: mapLeaders(awayLeaders) } : null,
  };
}
