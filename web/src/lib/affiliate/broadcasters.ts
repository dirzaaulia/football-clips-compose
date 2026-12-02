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
  const code = (countryCode || 'US').toUpperCase();
  const comp = (competitionId || '').toUpperCase();
  const matchedRegion =
    TOP_BROADCASTER_REGIONS.find((r) => r.countryCode === code) || TOP_BROADCASTER_REGIONS[0];

  const compMatches = matchedRegion.competitions.filter(
    (c) => c.competitionCode.toUpperCase() === comp,
  );
  const pool = compMatches.length > 0 ? compMatches : matchedRegion.competitions.slice(0, 2);

  return pool.map((item) => ({
    countryCode: matchedRegion.countryCode,
    countryName: matchedRegion.countryName,
    broadcasterName: item.broadcasterName,
    platformType: item.platformType,
    officialWebsite: item.officialWebsite,
  }));
}
