import { ESPN_COMPETITION_SLUGS } from '@/lib/espn';

export {
  type ClubAnalyticsSummary,
  computeClubAnalyticsFromStandings,
  fetchHistoricalH2HFromDatabase,
} from './free-stats-analytics';

export interface LeaguePlayerLeader {
  rank: number;
  playerId: string;
  name: string;
  shortName: string;
  jersey: string;
  teamId: string;
  teamName: string;
  teamAbbr: string;
  teamLogo: string;
  teamColor: string;
  appearances: number;
  goals: number;
  assists: number;
  contributions: number;
  perMatch: number;
}

export interface LeagueStatsPayload {
  competitionCode: string;
  seasonDisplay: string;
  scorers: LeaguePlayerLeader[];
  assists: LeaguePlayerLeader[];
  contributions: LeaguePlayerLeader[];
}

export interface AthleteSeasonStats {
  playerId: string;
  starts: number;
  goals: number;
  assists: number;
  shots: number;
  shotsOnTarget: number;
  shotAccuracyPct: number;
  foulsCommitted: number;
  foulsDrawn: number;
  yellowCards: number;
  redCards: number;
  offsides: number;
}

interface RawStatEntry {
  name?: string;
  value?: number;
}

interface RawLeaderItem {
  value?: number;
  displayValue?: string;
  team?: RawTeamRef;
  athlete?: {
    id?: string | number;
    displayName?: string;
    shortName?: string;
    jersey?: string | number;
    team?: RawTeamRef;
    statistics?: RawStatEntry[];
  };
}

interface RawTeamRef {
  id?: string | number;
  displayName?: string;
  name?: string;
  abbreviation?: string;
  color?: string;
  logos?: { href?: string }[];
}

const STATS_CACHE = new Map<string, LeagueStatsPayload>();
const PHOTO_CACHE = new Map<string, string | null>();

function boundedSet<K, V>(cache: Map<K, V>, key: K, val: V, max = 200) {
  if (cache.size >= max) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, val);
}

function parseLeaderRow(item: RawLeaderItem, idx: number, mode: 'goals' | 'assists'): LeaguePlayerLeader {
  const ath = item.athlete || {};
  const team = ath.team || item.team || {};
  const statsArr = ath.statistics || [];
  const getStat = (key: string) => Number(statsArr.find((s) => s.name === key)?.value ?? 0);
  const dispMatches = item.displayValue?.match(/Matches:\s*(\d+)/i)?.[1];
  const appearances = Math.max(1, getStat('appearances') || (dispMatches ? Number(dispMatches) : 1));
  const goals = mode === 'goals' ? Number(item.value ?? getStat('totalGoals')) : getStat('totalGoals');
  const assists = mode === 'assists' ? Number(item.value ?? getStat('goalAssists')) : getStat('goalAssists');
  const contributions = goals + assists;
  const primaryVal = mode === 'goals' ? goals : assists;

  return {
    rank: idx + 1,
    playerId: String(ath.id || idx),
    name: ath.displayName || ath.shortName || 'Player',
    shortName: ath.shortName || ath.displayName || 'Player',
    jersey: String(ath.jersey || ''),
    teamId: String(team.id || ''),
    teamName: team.displayName || team.name || 'Club',
    teamAbbr: team.abbreviation || (team.name || 'CLB').slice(0, 3).toUpperCase(),
    teamLogo: team.logos?.[0]?.href || '',
    teamColor: team.color ? `#${team.color.replace('#', '')}` : '#DFFF00',
    appearances,
    goals,
    assists,
    contributions,
    perMatch: Number((primaryVal / appearances).toFixed(2)),
  };
}

export async function fetchLeaguePlayerStats(competitionCode: string): Promise<LeagueStatsPayload> {
  const code = competitionCode || 'PL';
  if (STATS_CACHE.has(code)) return STATS_CACHE.get(code)!;

  const slug = ESPN_COMPETITION_SLUGS[code] || 'eng.1';
  try {
    const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/statistics`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as {
      season?: { displayName?: string };
      stats?: Array<{ name?: string; leaders?: RawLeaderItem[] }>;
    };

    const goalsCat = (data.stats || []).find((s) => s.name === 'goalsLeaders');
    const assistsCat = (data.stats || []).find((s) => s.name === 'assistsLeaders');

    const scorers = (goalsCat?.leaders || []).slice(0, 50).map((row, i) => parseLeaderRow(row, i, 'goals'));
    const assists = (assistsCat?.leaders || []).slice(0, 50).map((row, i) => parseLeaderRow(row, i, 'assists'));

    const combinedMap = new Map<string, LeaguePlayerLeader>();
    for (const s of scorers) combinedMap.set(s.playerId, { ...s });
    for (const a of assists) {
      const existing = combinedMap.get(a.playerId);
      if (existing) {
        existing.assists = Math.max(existing.assists, a.assists);
        existing.contributions = existing.goals + existing.assists;
        existing.perMatch = Number((existing.contributions / existing.appearances).toFixed(2));
      } else {
        combinedMap.set(a.playerId, {
          ...a,
          contributions: a.goals + a.assists,
          perMatch: Number(((a.goals + a.assists) / a.appearances).toFixed(2)),
        });
      }
    }

    const contributions = Array.from(combinedMap.values())
      .sort((a, b) => b.contributions - a.contributions || b.goals - a.goals)
      .slice(0, 25)
      .map((item, idx) => ({ ...item, rank: idx + 1 }));

    const payload: LeagueStatsPayload = {
      competitionCode: code,
      seasonDisplay: data.season?.displayName || '2026/27 Season',
      scorers,
      assists,
      contributions,
    };
    boundedSet(STATS_CACHE, code, payload, 100);
    return payload;
  } catch {
    return { competitionCode: code, seasonDisplay: '2026/27 Season', scorers: [], assists: [], contributions: [] };
  }
}

export async function fetchPlayerCutoutPhoto(playerName: string): Promise<string | null> {
  const key = playerName.trim().toLowerCase();
  if (!key) return null;
  if (PHOTO_CACHE.has(key)) return PHOTO_CACHE.get(key) ?? null;

  try {
    const query = encodeURIComponent(playerName.trim().replace(/\s+/g, '_'));
    const res = await fetch(`https://www.thesportsdb.com/api/v1/json/123/searchplayers.php?p=${query}`);
    if (!res.ok) {
      boundedSet(PHOTO_CACHE, key, null);
      return null;
    }
    const data = (await res.json()) as {
      player?: Array<{ strCutout?: string; strThumb?: string; strRender?: string }>;
    };
    const player = data?.player?.[0];
    const photo = player?.strCutout || player?.strThumb || player?.strRender || null;
    boundedSet(PHOTO_CACHE, key, photo);
    return photo;
  } catch {
    boundedSet(PHOTO_CACHE, key, null);
    return null;
  }
}

const ATHLETE_STATS_CACHE = new Map<string, AthleteSeasonStats | null>();

export async function fetchAthleteSeasonStats(
  playerId: string,
  competitionCode?: string,
): Promise<AthleteSeasonStats | null> {
  const key = `${playerId}_${competitionCode || ''}`;
  if (ATHLETE_STATS_CACHE.has(key)) return ATHLETE_STATS_CACHE.get(key) ?? null;
  try {
    const res = await fetch(`https://site.web.api.espn.com/apis/common/v3/sports/soccer/athletes/${playerId}/stats`);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      categories?: Array<{ names?: string[]; statistics?: Array<{ leagueSlug?: string; stats?: string[] }> }>;
    };
    const cat = json.categories?.[0];
    const names = cat?.names || [];
    const slug = competitionCode ? ESPN_COMPETITION_SLUGS[competitionCode] : undefined;
    const row = (slug ? cat?.statistics?.find((s) => s.leagueSlug === slug) : null) || cat?.statistics?.[0];
    if (!row?.stats) return null;
    const val = (code: string) => Number(row.stats?.[names.indexOf(code)] ?? 0) || 0;
    const shots = val('SHOT');
    const sog = val('SOG');
    const parsed: AthleteSeasonStats = {
      playerId,
      starts: val('STRT'),
      goals: val('G'),
      assists: val('A'),
      shots,
      shotsOnTarget: sog,
      shotAccuracyPct: shots > 0 ? Math.round((sog / shots) * 100) : 0,
      foulsCommitted: val('FC'),
      foulsDrawn: val('FA'),
      yellowCards: val('YC'),
      redCards: val('RC'),
      offsides: val('OFF'),
    };
    boundedSet(ATHLETE_STATS_CACHE, key, parsed);
    return parsed;
  } catch {
    return null;
  }
}
