import { parseEspnSummaryPayload } from './espn-parser';

export const ESPN_COMPETITION_SLUGS: Record<string, string> = {
  PL: 'eng.1',
  PD: 'esp.1',
  SA: 'ita.1',
  BL1: 'ger.1',
  FL1: 'fra.1',
  CL: 'uefa.champions',
  EL: 'uefa.europa',
  ECL: 'uefa.europa.conf',
  FAC: 'eng.fa',
  EFL: 'eng.league_cup',
  CDR: 'esp.copa_del_rey',
  DFB: 'ger.dfb_pokal',
  CIT: 'ita.coppa_italia',
  CI: 'ita.coppa_italia',
  CDF: 'fra.coupe_de_france',
  SPL: 'ksa.1',
  MLS: 'usa.1',
  DED: 'ned.1',
  PPL: 'por.1',
  IDN: 'idn.1',
  ACL: 'afc.champions',
  ACL2: 'afc.cup',
  ENG2: 'eng.2',
  JPN1: 'jpn.1',
  TUR1: 'tur.1',
  MEX1: 'mex.1',
  BEL1: 'bel.1',
  BRA: 'bra.1',
  ARG: 'arg.1',
  LIB: 'conmebol.libertadores',
  SUD: 'conmebol.sudamericana',
  REC: 'conmebol.recopa',
  UNL: 'uefa.nations',
  CNL: 'concacaf.nations.league',
  WCQ_CONMEBOL: 'fifa.worldq.conmebol',
  WCQ_AFC: 'fifa.worldq.afc',
  WCQ_UEFA: 'fifa.worldq.uefa',
  WCQ_CONCACAF: 'fifa.worldq.concacaf',
  WCQ_CAF: 'fifa.worldq.caf',
  FRI: 'fifa.friendly',
};

export interface MatchEvent {
  id: string;
  type: string;
  type_text: string;
  clock: string;
  period?: number;
  side: 'home' | 'away' | null;
  scoring_play?: boolean;
  player: string;
  assist?: string | null;
  text: string;
  x_coord?: number | null;
  y_coord?: number | null;
  target_x?: number | null;
  target_y?: number | null;
  goal_position_y?: number | null;
  seconds?: number | null;
}

export interface EspnH2HMatch {
  id: string;
  date: string;
  homeTeamId?: string;
  awayTeamId?: string;
  homeTeamName: string;
  awayTeamName: string;
  homeScore: string;
  awayScore: string;
  scoreText: string;
  competitionName?: string;
}

export interface EspnTeamFormMatch {
  id: string;
  date: string;
  opponentName: string;
  opponentLogo?: string;
  atVs: string;
  score: string;
  result: 'W' | 'D' | 'L';
}

export interface EspnLeaderEntry {
  category: string;
  displayName: string;
  playerName: string;
  shortName?: string;
  jersey?: string;
  position?: string;
  headshot?: string;
  displayValue: string;
  value: number;
}

export interface EspnGameInfo {
  venueName?: string;
  city?: string;
  country?: string;
  attendance?: number;
  referee?: string;
}

export interface EspnSummaryResult {
  status?: string;
  home_score?: number | null;
  away_score?: number | null;
  display_clock?: string | null;
  statistics?: {
    home?: Record<string, string>;
    away?: Record<string, string>;
  } | null;
  formations?: {
    home?: {
      formation?: string;
      color?: string;
      starters?: Array<{
        name: string;
        jersey?: string;
        position?: string;
        formationPlace?: string;
        jerseyImage?: string;
        stats?: Record<string, number>;
      }>;
      substitutes?: Array<{ name: string; jersey?: string; position?: string }>;
    };
    away?: {
      formation?: string;
      color?: string;
      starters?: Array<{
        name: string;
        jersey?: string;
        position?: string;
        formationPlace?: string;
        jerseyImage?: string;
        stats?: Record<string, number>;
      }>;
      substitutes?: Array<{ name: string; jersey?: string; position?: string }>;
    };
  } | null;
  home_color?: string | null;
  away_color?: string | null;
  home_alternate_color?: string | null;
  away_alternate_color?: string | null;
  editorial_headline?: string | null;
  editorial_story?: string | null;
  editorial_source?: string | null;
  events?: MatchEvent[] | null;
  gameInfo?: EspnGameInfo | null;
  headToHead?: {
    summary?: string;
    seriesScore?: string;
    matches: EspnH2HMatch[];
  } | null;
  lastFive?: {
    home: EspnTeamFormMatch[];
    away: EspnTeamFormMatch[];
  } | null;
  leaders?: {
    home: EspnLeaderEntry[];
    away: EspnLeaderEntry[];
  } | null;
}

const SUMMARY_CACHE_TTL_MS = 60_000;
const SUMMARY_CACHE = new Map<string, { data: EspnSummaryResult; expiresAt: number }>();

function rememberSummary(idStr: string, data: EspnSummaryResult): void {
  if (SUMMARY_CACHE.size >= 200) {
    const oldestKey = SUMMARY_CACHE.keys().next().value;
    if (oldestKey !== undefined) SUMMARY_CACHE.delete(oldestKey);
  }
  SUMMARY_CACHE.set(idStr, { data, expiresAt: Date.now() + SUMMARY_CACHE_TTL_MS });
}

/** Fetches one ESPN league summary endpoint; null on HTTP error, timeout, or an empty payload. */
async function fetchSummaryFromSlug(slug: string, idStr: string): Promise<EspnSummaryResult | null> {
  try {
    const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/summary?event=${idStr}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || (!data.boxscore && !data.header)) return null;
    return parseEspnSummaryPayload(data);
  } catch {
    return null;
  }
}

export async function fetchEspnMatchSummary(
  matchId: string | number,
  competitionId?: string | null,
  skipCache = false,
): Promise<EspnSummaryResult | null> {
  const idStr = String(matchId).replace(/^espn_/, '');
  if (!/^\d+$/.test(idStr)) return null;

  if (!skipCache) {
    const cached = SUMMARY_CACHE.get(idStr);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.data;
    }
  }

  const primarySlug = competitionId ? ESPN_COMPETITION_SLUGS[competitionId] : 'eng.1';
  const candidateSlugs = Array.from(
    new Set([primarySlug || 'eng.1', 'uefa.champions', 'eng.1', 'esp.1', 'ita.1', 'ger.1', 'fra.1']),
  );

  for (const slug of candidateSlugs) {
    const parsed = await fetchSummaryFromSlug(slug, idStr);
    if (parsed) {
      rememberSummary(idStr, parsed);
      return parsed;
    }
  }
  return null;
}
