import { ALL_SUPPORTED_COMPETITIONS, SupportedCompetition } from './tools-data';

export interface SeoClubEntry {
  id: number;
  slug: string;
  name: string;
  leagueCode: string;
  leagueName: string;
  crest: string;
  aliases?: string[];
}

const EXTRA_MARKET_COMPETITIONS: SupportedCompetition[] = [
  { code: 'ACL', name: 'AFC Champions League Elite', category: 'International Tournaments' },
  { code: 'ACL2', name: 'AFC Champions League Two', category: 'International Tournaments' },
  { code: 'ENG2', name: 'EFL Championship', category: 'Domestic Leagues' },
  { code: 'JPN1', name: 'J1 League', category: 'Domestic Leagues' },
  { code: 'TUR1', name: 'Turkish Super Lig', category: 'Domestic Leagues' },
  { code: 'MEX1', name: 'Liga MX', category: 'Domestic Leagues' },
  { code: 'BEL1', name: 'Belgian Pro League', category: 'Domestic Leagues' },
];

export const ALL_SEO_COMPETITIONS: SupportedCompetition[] = [
  ...ALL_SUPPORTED_COMPETITIONS,
  ...EXTRA_MARKET_COMPETITIONS,
];

export function resolveSeoLeague(code: string): SupportedCompetition | undefined {
  const normalized = decodeURIComponent(code).trim().toUpperCase();
  return ALL_SEO_COMPETITIONS.find((c) => c.code.toUpperCase() === normalized);
}

export function toClubSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

const c = (id: number, slug: string, name: string, leagueCode: string, leagueName: string, aliases?: string[]): SeoClubEntry => ({
  id, slug, name, leagueCode, leagueName, aliases,
  crest: `https://a.espncdn.com/i/teamlogos/soccer/500/${id}.png`,
});

export const CURATED_SEO_CLUBS: SeoClubEntry[] = [
  c(359, 'arsenal', 'Arsenal', 'PL', 'Premier League', ['arsenal-fc']),
  c(364, 'liverpool', 'Liverpool', 'PL', 'Premier League', ['liverpool-fc']),
  c(382, 'manchester-city', 'Manchester City', 'PL', 'Premier League', ['man-city']),
  c(363, 'chelsea', 'Chelsea', 'PL', 'Premier League', ['chelsea-fc']),
  c(360, 'manchester-united', 'Manchester United', 'PL', 'Premier League', ['man-united', 'man-utd']),
  c(367, 'tottenham-hotspur', 'Tottenham Hotspur', 'PL', 'Premier League', ['tottenham', 'spurs']),
  c(361, 'newcastle-united', 'Newcastle United', 'PL', 'Premier League', ['newcastle']),
  c(362, 'aston-villa', 'Aston Villa', 'PL', 'Premier League'),
  c(393, 'nottingham-forest', 'Nottingham Forest', 'PL', 'Premier League', ['nottm-forest']),
  c(331, 'brighton-hove-albion', 'Brighton & Hove Albion', 'PL', 'Premier League', ['brighton', 'brighton-and-hove-albion']),
  c(370, 'fulham', 'Fulham', 'PL', 'Premier League', ['fulham-fc']),
  c(349, 'afc-bournemouth', 'AFC Bournemouth', 'PL', 'Premier League', ['bournemouth']),
  c(337, 'brentford', 'Brentford', 'PL', 'Premier League'),
  c(384, 'crystal-palace', 'Crystal Palace', 'PL', 'Premier League'),
  c(368, 'everton', 'Everton', 'PL', 'Premier League'),
  c(371, 'west-ham-united', 'West Ham United', 'PL', 'Premier League', ['west-ham']),
  c(380, 'wolverhampton-wanderers', 'Wolverhampton Wanderers', 'PL', 'Premier League', ['wolves']),
  c(357, 'leeds-united', 'Leeds United', 'PL', 'Premier League', ['leeds']),
  c(379, 'burnley', 'Burnley', 'PL', 'Premier League'),
  c(366, 'sunderland', 'Sunderland', 'PL', 'Premier League'),
  c(86, 'real-madrid', 'Real Madrid', 'PD', 'La Liga'),
  c(83, 'barcelona', 'FC Barcelona', 'PD', 'La Liga', ['fc-barcelona']),
  c(1068, 'atletico-madrid', 'Atletico Madrid', 'PD', 'La Liga'),
  c(110, 'inter-milan', 'Inter Milan', 'SA', 'Serie A', ['internazionale', 'inter']),
  c(103, 'ac-milan', 'AC Milan', 'SA', 'Serie A', ['milan']),
  c(111, 'juventus', 'Juventus', 'SA', 'Serie A'),
  c(132, 'bayern-munich', 'Bayern Munich', 'BL1', 'Bundesliga', ['fc-bayern-munchen']),
  c(124, 'borussia-dortmund', 'Borussia Dortmund', 'BL1', 'Bundesliga', ['dortmund']),
  c(131, 'bayer-leverkusen', 'Bayer Leverkusen', 'BL1', 'Bundesliga', ['leverkusen']),
  c(160, 'paris-saint-germain', 'Paris Saint-Germain', 'FL1', 'Ligue 1', ['psg']),
  c(7075, 'persib-bandung', 'Persib Bandung', 'IDN', 'Liga Indonesia'),
  c(9249, 'al-hilal', 'Al-Hilal', 'SPL', 'Saudi Pro League'),
  c(9176, 'al-nassr', 'Al-Nassr', 'SPL', 'Saudi Pro League'),
  c(19956, 'inter-miami', 'Inter Miami CF', 'MLS', 'Major League Soccer', ['inter-miami-cf']),
];

export function resolveSeoClub(slug: string): SeoClubEntry | undefined {
  const clean = decodeURIComponent(slug).trim().toLowerCase();
  return CURATED_SEO_CLUBS.find((club) => club.slug === clean || club.aliases?.includes(clean));
}

export function resolveSeoClubByName(name: string): SeoClubEntry | undefined {
  return resolveSeoClub(toClubSlug(name));
}
