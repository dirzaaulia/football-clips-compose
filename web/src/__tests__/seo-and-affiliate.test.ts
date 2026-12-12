import { describe, expect, it } from 'vitest';
import { CURATED_SEO_CLUBS, resolveSeoClub, resolveSeoClubByName, toClubSlug } from '@/lib/seo-catalog';
import { buildClubGearUrl, resolveAmazonMarketplace } from '@/lib/affiliate/amazon';
import { nextAffiliateSlotSeed, resolvePriorityAffiliateClub } from '@/lib/affiliate/clubSelector';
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

  it('routes affiliate kit URLs across marketplaces cleanly with Associate tag and Shopee ID', () => {
    expect(resolveAmazonMarketplace('GB')).toBe('amazon.co.uk');
    expect(resolveAmazonMarketplace('IE')).toBe('amazon.co.uk');
    const url = buildClubGearUrl('Arsenal FC', 'jersey', 'GB');
    expect(url).toContain('https://amazon.co.uk/s?');
    expect(url).toContain('tag=drzfc-20');

    const shopeeIdUrl = buildClubGearUrl('Arsenal FC', 'jersey', 'ID');
    expect(shopeeIdUrl).toContain('https://s.shopee.co.id/an_redir?');
    expect(shopeeIdUrl).toContain('affiliate_id=11348382254');
    expect(shopeeIdUrl).toContain('sub_id=fc_arsenal');
  });

  it('returns official broadcaster records per competition & country', () => {
    const uk = resolveMatchBroadcasters('PL', 'GB');
    expect(uk.length).toBeGreaterThan(0);
    expect(uk[0].officialWebsite).toMatch(/^https:\/\//);
  });

  it('prioritizes 100% of followed My Clubs and avoids generic Football Club fallback', () => {
    const clubs = [
      { id: '359', name: 'Arsenal', short_name: 'Arsenal', crest_url: 'arsenal.png' },
      { id: '363', name: 'Chelsea', short_name: 'Chelsea', crest_url: 'chelsea.png' },
    ];
    const favorites = new Set(['359', '363']);
    const first = resolvePriorityAffiliateClub(undefined, favorites, clubs, 0);
    const second = resolvePriorityAffiliateClub(undefined, favorites, clubs, 1);
    expect(first.isMyClub).toBe(true);
    expect(second.isMyClub).toBe(true);
    expect([first.name, second.name]).toEqual(['Arsenal', 'Chelsea']);

    const noFavFirst = resolvePriorityAffiliateClub(undefined, new Set(), clubs, 0);
    const noFavSecond = resolvePriorityAffiliateClub(undefined, new Set(), clubs, 1);
    expect(noFavFirst.isMyClub).toBe(false);
    expect(noFavSecond.isMyClub).toBe(false);
    expect(noFavFirst.name).not.toBe(noFavSecond.name);

    const seedA = nextAffiliateSlotSeed();
    const seedB = nextAffiliateSlotSeed();
    expect(seedB).toBe(seedA + 1);
  });
});
