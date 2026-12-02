import { ALL_SUPPORTED_COMPETITIONS, SupportedCompetition } from './tools-data';

export interface SeoClubEntry {
  id: number;
  slug: string;
  name: string;
  leagueCode: string;
  leagueName: string;
  crest: string;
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
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const CURATED_SEO_CLUBS: SeoClubEntry[] = [
  { id: 359, slug: 'arsenal', name: 'Arsenal', leagueCode: 'PL', leagueName: 'Premier League', crest: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png' },
  { id: 364, slug: 'liverpool', name: 'Liverpool', leagueCode: 'PL', leagueName: 'Premier League', crest: 'https://a.espncdn.com/i/teamlogos/soccer/500/364.png' },
  { id: 382, slug: 'manchester-city', name: 'Manchester City', leagueCode: 'PL', leagueName: 'Premier League', crest: 'https://a.espncdn.com/i/teamlogos/soccer/500/382.png' },
  { id: 363, slug: 'chelsea', name: 'Chelsea', leagueCode: 'PL', leagueName: 'Premier League', crest: 'https://a.espncdn.com/i/teamlogos/soccer/500/363.png' },
  { id: 360, slug: 'manchester-united', name: 'Manchester United', leagueCode: 'PL', leagueName: 'Premier League', crest: 'https://a.espncdn.com/i/teamlogos/soccer/500/360.png' },
  { id: 367, slug: 'tottenham-hotspur', name: 'Tottenham Hotspur', leagueCode: 'PL', leagueName: 'Premier League', crest: 'https://a.espncdn.com/i/teamlogos/soccer/500/367.png' },
  { id: 86, slug: 'real-madrid', name: 'Real Madrid', leagueCode: 'PD', leagueName: 'La Liga', crest: 'https://a.espncdn.com/i/teamlogos/soccer/500/86.png' },
  { id: 83, slug: 'barcelona', name: 'FC Barcelona', leagueCode: 'PD', leagueName: 'La Liga', crest: 'https://a.espncdn.com/i/teamlogos/soccer/500/83.png' },
  { id: 1068, slug: 'atletico-madrid', name: 'Atletico Madrid', leagueCode: 'PD', leagueName: 'La Liga', crest: 'https://a.espncdn.com/i/teamlogos/soccer/500/1068.png' },
  { id: 110, slug: 'inter-milan', name: 'Inter Milan', leagueCode: 'SA', leagueName: 'Serie A', crest: 'https://a.espncdn.com/i/teamlogos/soccer/500/110.png' },
  { id: 103, slug: 'ac-milan', name: 'AC Milan', leagueCode: 'SA', leagueName: 'Serie A', crest: 'https://a.espncdn.com/i/teamlogos/soccer/500/103.png' },
  { id: 111, slug: 'juventus', name: 'Juventus', leagueCode: 'SA', leagueName: 'Serie A', crest: 'https://a.espncdn.com/i/teamlogos/soccer/500/111.png' },
  { id: 132, slug: 'bayern-munich', name: 'Bayern Munich', leagueCode: 'BL1', leagueName: 'Bundesliga', crest: 'https://a.espncdn.com/i/teamlogos/soccer/500/132.png' },
  { id: 124, slug: 'borussia-dortmund', name: 'Borussia Dortmund', leagueCode: 'BL1', leagueName: 'Bundesliga', crest: 'https://a.espncdn.com/i/teamlogos/soccer/500/124.png' },
  { id: 131, slug: 'bayer-leverkusen', name: 'Bayer Leverkusen', leagueCode: 'BL1', leagueName: 'Bundesliga', crest: 'https://a.espncdn.com/i/teamlogos/soccer/500/131.png' },
  { id: 160, slug: 'paris-saint-germain', name: 'Paris Saint-Germain', leagueCode: 'FL1', leagueName: 'Ligue 1', crest: 'https://a.espncdn.com/i/teamlogos/soccer/500/160.png' },
  { id: 7075, slug: 'persib-bandung', name: 'Persib Bandung', leagueCode: 'IDN', leagueName: 'Liga Indonesia', crest: 'https://a.espncdn.com/i/teamlogos/soccer/500/7075.png' },
  { id: 9249, slug: 'al-hilal', name: 'Al-Hilal', leagueCode: 'SPL', leagueName: 'Saudi Pro League', crest: 'https://a.espncdn.com/i/teamlogos/soccer/500/9249.png' },
  { id: 9176, slug: 'al-nassr', name: 'Al-Nassr', leagueCode: 'SPL', leagueName: 'Saudi Pro League', crest: 'https://a.espncdn.com/i/teamlogos/soccer/500/9176.png' },
  { id: 19956, slug: 'inter-miami', name: 'Inter Miami CF', leagueCode: 'MLS', leagueName: 'Major League Soccer', crest: 'https://a.espncdn.com/i/teamlogos/soccer/500/19956.png' },
];

export function resolveSeoClub(slug: string): SeoClubEntry | undefined {
  const clean = decodeURIComponent(slug).trim().toLowerCase();
  return CURATED_SEO_CLUBS.find((c) => c.slug === clean);
}
