import { describe, expect, it } from 'vitest';
import { CURATED_SEO_CLUBS, resolveSeoClub, resolveSeoClubByName, toClubSlug } from '@/lib/seo-catalog';
import { buildClubGearUrl, resolveAmazonMarketplace } from '@/lib/affiliate/amazon';
import { resolveMatchBroadcasters } from '@/lib/affiliate/broadcasters';

describe('pSEO club resolution & multi-region affiliate/broadcaster routing', () => {
  it('resolves canonical slugs and Premier League club name aliases without dead links', () => {
    expect(resolveSeoClub('arsenal')?.id).toBe(359);
    expect(resolveSeoClubByName('Man City')?.slug).toBe('manchester-city');
    expect(resolveSeoClubByName('Man Utd')?.slug).toBe('manchester-united');
    expect(resolveSeoClubByName('Wolves')?.slug).toBe('wolverhampton-wanderers');
    expect(resolveSeoClubByName('Brighton & Hove Albion')?.slug).toBe('brighton-hove-albion');

    const plClubs = CURATED_SEO_CLUBS.filter((c) => c.leagueCode === 'PL');
    expect(plClubs.length).toBeGreaterThanOrEqual(20);
    expect(toClubSlug('FC Barcelona')).toBe('fc-barcelona');
    expect(resolveSeoClub('fc-barcelona')?.id).toBe(83);
  });

  it('routes affiliate kit URLs across marketplaces cleanly with Associate tag', () => {
    expect(resolveAmazonMarketplace('GB')).toBe('amazon.co.uk');
    expect(resolveAmazonMarketplace('IE')).toBe('amazon.co.uk');
    const url = buildClubGearUrl('Arsenal FC', 'jersey', 'GB');
    expect(url).toContain('https://amazon.co.uk/s?');
    expect(url).toContain('tag=drzfc-20');
  });

  it('returns official broadcaster records per competition & country', () => {
    const uk = resolveMatchBroadcasters('PL', 'GB');
    expect(uk.length).toBeGreaterThan(0);
    expect(uk[0].officialWebsite).toMatch(/^https:\/\//);
  });
});
