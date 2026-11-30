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
  const homeTeamBox =
    teams.find((t: any) => t.homeAway === 'home' || (homeId && String(t.team?.id) === homeId)) || teams[0];
  const awayTeamBox =
    teams.find((t: any) => t.homeAway === 'away' || (awayId && String(t.team?.id) === awayId)) || teams[1];

  const statsHome = extractTeamStats(homeTeamBox);
  const statsAway = extractTeamStats(awayTeamBox);
  const rosters = data.rosters || [];
  const gameInfo: EspnGameInfo = {
    venueName: data.gameInfo?.venue?.fullName,
    city: data.gameInfo?.venue?.address?.city,
    country: data.gameInfo?.venue?.address?.country,
    attendance: data.gameInfo?.attendance,
    referee: data.gameInfo?.officials?.[0]?.displayName || data.gameInfo?.officials?.[0]?.fullName,
  };

  const series = data.seasonseries?.[0];
  const h2hMatches: EspnH2HMatch[] = (series?.events || []).map((ev: any, idx: number) => ({
    id: String(ev.id || idx),
    date: ev.date || ev.gameDate || '',
    homeTeamId: String(ev.homeTeamId || ev.competitors?.[0]?.id || ''),
    awayTeamId: String(ev.awayTeamId || ev.competitors?.[1]?.id || ''),
    homeTeamName: ev.competitors?.[0]?.team?.displayName || ev.homeTeam?.displayName || 'Home',
    awayTeamName: ev.competitors?.[1]?.team?.displayName || ev.awayTeam?.displayName || 'Away',
    homeScore: String(ev.homeTeamScore ?? ev.competitors?.[0]?.score ?? '0'),
    awayScore: String(ev.awayTeamScore ?? ev.competitors?.[1]?.score ?? '0'),
    scoreText: ev.score || `${ev.homeTeamScore ?? 0}-${ev.awayTeamScore ?? 0}`,
    competitionName:
      ev.leagueName ||
      (series?.title && !series.title.toLowerCase().includes(' vs ') ? series.title : 'H2H Archive'),
  }));

  const rawEvents =
    data.commentary && data.commentary.length > 0
      ? data.commentary
      : data.keyEvents || comp?.details || [];
  const events = parseEspnEvents(rawEvents, homeId, awayId, homeName, awayName);

  return {
    home_color: normalizeColor(homeComp?.team?.color || homeTeamBox?.team?.color),
    away_color: normalizeColor(awayComp?.team?.color || awayTeamBox?.team?.color),
    home_alternate_color: normalizeColor(homeComp?.team?.alternateColor || homeTeamBox?.team?.alternateColor),
    away_alternate_color: normalizeColor(awayComp?.team?.alternateColor || awayTeamBox?.team?.alternateColor),
    statistics:
      Object.keys(statsHome).length > 0 || Object.keys(statsAway).length > 0
        ? { home: statsHome, away: statsAway }
        : null,
    formations: rosters.length >= 2 ? { home: mapRoster(rosters[0]), away: mapRoster(rosters[1]) } : null,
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
      data.lastFiveGames?.length >= 2
        ? { home: mapLastFive(data.lastFiveGames[0]), away: mapLastFive(data.lastFiveGames[1]) }
        : null,
    leaders:
      data.leaders?.length >= 2 ? { home: mapLeaders(data.leaders[0]), away: mapLeaders(data.leaders[1]) } : null,
  };
}
