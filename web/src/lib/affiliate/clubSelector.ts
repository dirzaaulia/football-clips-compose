export interface PriorityAffiliateClub {
  name: string;
  crestUrl: string | null;
  accentHex: string;
  isMyClub: boolean;
}

interface ClubLookupItem {
  id: string;
  name: string;
  short_name?: string;
  shortName?: string;
  crest_url?: string | null;
  crestUrl?: string | null;
}

const POPULAR_FALLBACK_CLUBS = [
  'Real Madrid',
  'Barcelona',
  'Liverpool',
  'Manchester City',
  'Chelsea',
  'Arsenal',
  'Bayern Munich',
  'Inter Milan',
  'AC Milan',
  'PSG',
  'Manchester United',
  'Juventus',
];

let slotSessionBase: number | null = null;
let slotCounter = 0;

export function nextAffiliateSlotSeed(): number {
  if (slotSessionBase === null) {
    slotSessionBase = Math.floor(Math.random() * 10_000);
  }
  const seed = slotSessionBase + slotCounter;
  slotCounter += 1;
  return seed;
}

const CLUB_ACCENT_HEX_RULES: Array<[string, string]> = [
  ['arsenal', '#EF0107'],
  ['chelsea', '#034694'],
  ['liverpool', '#C8102E'],
  ['manchester city', '#6CABDD'],
  ['man city', '#6CABDD'],
  ['manchester united', '#DA291C'],
  ['man utd', '#DA291C'],
  ['tottenham', '#94A3B8'],
  ['barcelona', '#A50044'],
  ['real madrid', '#FEBE10'],
  ['atletico', '#CB3524'],
  ['bayern', '#DC052D'],
  ['dortmund', '#FDE100'],
  ['milan', '#FB090B'],
  ['inter', '#1D4ED8'],
  ['juventus', '#E2E8F0'],
  ['psg', '#004170'],
  ['indonesia', '#D5001C'],
];

export function resolveClubAccentHex(clubName: string): string {
  const lower = (clubName || '').toLowerCase().trim();
  const hit = CLUB_ACCENT_HEX_RULES.find(([key]) => lower.includes(key));
  return hit ? hit[1] : '#DFFF00';
}

function findClubByToken(token: string, supportedClubs: ClubLookupItem[]): ClubLookupItem | undefined {
  const lower = token.toLowerCase().trim();
  return supportedClubs.find(
    (c) =>
      c.id.toLowerCase() === lower ||
      c.name.toLowerCase() === lower ||
      (c.short_name || c.shortName || '').toLowerCase() === lower,
  );
}

function pickFollowedClub(
  favoriteClubIds: Set<string>,
  supportedClubs: ClubLookupItem[],
  slotSeed: number,
): PriorityAffiliateClub | null {
  if (favoriteClubIds.size === 0) return null;
  const followed = supportedClubs
    .filter((c) => favoriteClubIds.has(c.id))
    .sort((a, b) => a.name.localeCompare(b.name));
  if (followed.length === 0) return null;
  const pick = followed[Math.abs(slotSeed) % followed.length];
  const name = pick.short_name || pick.shortName || pick.name;
  return {
    name,
    crestUrl: pick.crest_url || pick.crestUrl || null,
    accentHex: resolveClubAccentHex(name),
    isMyClub: true,
  };
}

export function resolvePriorityAffiliateClub(
  explicitClub: string | undefined,
  favoriteClubIds: Set<string>,
  supportedClubs: ClubLookupItem[],
  slotSeed = 0,
): PriorityAffiliateClub {
  const cleanExplicit = (explicitClub || '').trim();
  if (cleanExplicit) {
    const matched = findClubByToken(cleanExplicit, supportedClubs);
    const isMyClub = Boolean(matched && favoriteClubIds.has(matched.id));
    return {
      name: cleanExplicit,
      crestUrl: matched?.crest_url || matched?.crestUrl || null,
      accentHex: resolveClubAccentHex(cleanExplicit),
      isMyClub,
    };
  }
  const fromMyClubs = pickFollowedClub(favoriteClubIds, supportedClubs, slotSeed);
  if (fromMyClubs) return fromMyClubs;

  const fallbackName = POPULAR_FALLBACK_CLUBS[Math.abs(slotSeed) % POPULAR_FALLBACK_CLUBS.length];
  const matchedPopular = findClubByToken(fallbackName, supportedClubs);
  return {
    name: fallbackName,
    crestUrl: matchedPopular?.crest_url || matchedPopular?.crestUrl || null,
    accentHex: resolveClubAccentHex(fallbackName),
    isMyClub: false,
  };
}
