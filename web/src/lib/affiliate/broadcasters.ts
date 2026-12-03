import { TOP_BROADCASTER_REGIONS } from '@/lib/tools-broadcasters';

export interface RegionalBroadcasterLink {
  countryCode: string;
  countryName: string;
  broadcasterName: string;
  platformType: string;
  officialWebsite: string;
}

export function resolveMatchBroadcasters(
  competitionId: string,
  countryCode?: string | null,
): RegionalBroadcasterLink[] {
  const code = (countryCode || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return [];

  const matchedRegion = TOP_BROADCASTER_REGIONS.find((r) => r.countryCode === code);
  if (!matchedRegion) return [];

  const comp = (competitionId || '').trim().toUpperCase();
  const compMatches = matchedRegion.competitions.filter(
    (c) => c.competitionCode.toUpperCase() === comp,
  );
  if (compMatches.length === 0) return [];

  return compMatches.map((item) => ({
    countryCode: matchedRegion.countryCode,
    countryName: matchedRegion.countryName,
    broadcasterName: item.broadcasterName,
    platformType: item.platformType,
    officialWebsite: item.officialWebsite,
  }));
}
