import { AFFILIATE_SUPPORT_DISCLOSURE, API_GATEWAY_URL } from '../site-config';

export const AMAZON_ASSOCIATE_TAG = 'drzfc-20';
export const SHOPEE_ID_AFFILIATE_ID = (process.env.NEXT_PUBLIC_SHOPEE_AFFILIATE_ID || '11348382254').trim();

export function isWebAffiliateEnabled(): boolean {
  return process.env.NEXT_PUBLIC_WEB_AFFILIATE_ENABLED === 'true';
}
export const DEFAULT_MARKETPLACE = 'amazon.com';
export const AMAZON_AFFILIATE_DISCLOSURE =
  'As an Amazon Associate, Football Highlights & Clips earns from qualifying purchases. We only recommend authentic gear and licensed club merchandise.';

export const AMAZON_MARKETPLACES: Record<string, string> = {
  US: 'amazon.com', CA: 'amazon.ca', MX: 'amazon.com.mx', BR: 'amazon.com.br',
  GB: 'amazon.co.uk', DE: 'amazon.de', FR: 'amazon.fr', ES: 'amazon.es',
  IT: 'amazon.it', NL: 'amazon.nl', PL: 'amazon.pl', SE: 'amazon.se',
  BE: 'amazon.com.be', TR: 'amazon.com.tr', JP: 'amazon.co.jp', IN: 'amazon.in',
  AU: 'amazon.com.au', SG: 'amazon.sg', AE: 'amazon.ae', SA: 'amazon.sa', EG: 'amazon.eg',
};

const REGIONAL_FALLBACK_MAP: Record<string, string> = {
  IE: 'amazon.co.uk', AT: 'amazon.de', CH: 'amazon.de', CZ: 'amazon.de',
  HU: 'amazon.de', SK: 'amazon.de', SI: 'amazon.de', HR: 'amazon.de',
  RO: 'amazon.de', BG: 'amazon.de', GR: 'amazon.de', CY: 'amazon.de',
  NO: 'amazon.se', DK: 'amazon.de', FI: 'amazon.de', EE: 'amazon.de',
  LV: 'amazon.de', LT: 'amazon.pl', PT: 'amazon.es', LU: 'amazon.fr',
  MC: 'amazon.fr', NZ: 'amazon.com.au', MY: 'amazon.sg', ID: 'amazon.com',
  PH: 'amazon.com', TH: 'amazon.com', VN: 'amazon.com', KR: 'amazon.co.jp',
  TW: 'amazon.co.jp', HK: 'amazon.com', QA: 'amazon.ae', KW: 'amazon.ae',
  BH: 'amazon.ae', OM: 'amazon.ae', JO: 'amazon.ae', LB: 'amazon.ae',
  AR: 'amazon.com.br', CL: 'amazon.com', CO: 'amazon.com', PE: 'amazon.com', UY: 'amazon.com.br',
};

const REGIONAL_TAG_ENV: Record<string, string | undefined> = {
  GB: process.env.NEXT_PUBLIC_AMAZON_TAG_UK,
  DE: process.env.NEXT_PUBLIC_AMAZON_TAG_DE,
  JP: process.env.NEXT_PUBLIC_AMAZON_TAG_JP,
  SG: process.env.NEXT_PUBLIC_AMAZON_TAG_SG,
};

export interface GatewayAffiliateOffer {
  network: string;
  title: string;
  subtitle: string;
  cta: string;
  destination_url: string;
  image_url?: string;
  disclosure: string;
  is_sponsored: boolean;
  country_code: string;
}

const SEA_SHOPEE_DOMAINS: Record<string, string> = {
  ID: 'shopee.co.id',
  MY: 'shopee.com.my',
  PH: 'shopee.ph',
  TH: 'shopee.co.th',
  VN: 'shopee.vn',
};

export { resolveClubKitPhoto } from './clubKits';

export function inferBrowserCountry(): string {
  if (typeof navigator === 'undefined') return 'US';
  const lang = navigator.language || '';
  const parts = lang.split('-');
  if (parts.length >= 2 && parts[1].length === 2) return parts[1].toUpperCase();
  if (lang.toLowerCase().startsWith('id')) return 'ID';
  return 'US';
}

export function resolveAmazonMarketplace(country?: string | null): string {
  if (!country) return DEFAULT_MARKETPLACE;
  const upper = country.toUpperCase();
  return AMAZON_MARKETPLACES[upper] || REGIONAL_FALLBACK_MAP[upper] || DEFAULT_MARKETPLACE;
}

export function resolveMarketplaceLabel(country?: string | null): string {
  const upper = (country || inferBrowserCountry()).toUpperCase();
  if (upper === 'ID') return 'shopee.co.id';
  return SEA_SHOPEE_DOMAINS[upper] || resolveAmazonMarketplace(upper);
}

export function resolveAssociateTag(country?: string | null): string {
  if (!country) return AMAZON_ASSOCIATE_TAG;
  const upper = country.toUpperCase();
  const specific = REGIONAL_TAG_ENV[upper];
  if (specific && specific.trim()) return specific.trim();
  const marketplace = resolveAmazonMarketplace(upper);
  if (marketplace === 'amazon.co.jp' || marketplace === 'amazon.in' || marketplace === 'amazon.com.au') {
    return AMAZON_ASSOCIATE_TAG;
  }
  return AMAZON_ASSOCIATE_TAG;
}

function slugifyClubSubId(raw: string): string {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32);
  return `fc_${cleaned || 'matchday'}`;
}

export function buildShopeeIndonesiaLink(keyword: string, clubLabel: string): string {
  const originUrl = `https://shopee.co.id/search?keyword=${encodeURIComponent(keyword)}`;
  return (
    `https://s.shopee.co.id/an_redir?origin_link=${encodeURIComponent(originUrl)}` +
    `&affiliate_id=${encodeURIComponent(SHOPEE_ID_AFFILIATE_ID)}` +
    `&sub_id=${encodeURIComponent(slugifyClubSubId(clubLabel))}`
  );
}

export function buildClubGearUrl(
  clubName: string,
  gearType: 'jersey' | 'scarf' | 'hat' | 'gear' = 'jersey',
  country?: string | null,
): string {
  const upper = (country || inferBrowserCountry()).toUpperCase();
  const cleanClub = (clubName || 'Football Club').replace(/\b(FC|CF|AFC|SC|SV|FK|SSC)\b/gi, '').trim() || 'Football Club';
  if (upper === 'ID') {
    return buildShopeeIndonesiaLink(`jersey ${cleanClub} original`, cleanClub);
  }
  const shopeeHost = SEA_SHOPEE_DOMAINS[upper];
  if (shopeeHost) {
    const q = encodeURIComponent(`${cleanClub} official ${gearType}`);
    return `https://${shopeeHost}/search?keyword=${q}`;
  }
  const marketplace = resolveAmazonMarketplace(upper);
  const tag = resolveAssociateTag(upper);
  const query = encodeURIComponent(`${cleanClub} official ${gearType}`);
  return `https://${marketplace}/s?k=${query}&tag=${tag}`;
}

export function buildRegionalFallbackOffer(club?: string | null, country?: string | null): GatewayAffiliateOffer {
  const cc = (country || inferBrowserCountry()).toUpperCase().slice(0, 2);
  const label = (club || '').trim() || 'Football Club';
  const url = buildClubGearUrl(label, 'jersey', cc);
  if (cc === 'ID') {
    return {
      network: 'shopee_id',
      title: `${label} Official Gear`,
      subtitle: 'Shopee Official Store • Indonesia',
      cta: 'Shop Shopee',
      destination_url: url,
      disclosure: AFFILIATE_SUPPORT_DISCLOSURE,
      is_sponsored: true,
      country_code: cc,
    };
  }
  if (SEA_SHOPEE_DOMAINS[cc]) {
    return {
      network: `shopee_${cc.toLowerCase()}`,
      title: `${label} Official Gear`,
      subtitle: `Shopee ${cc} Official Store`,
      cta: 'Shop Shopee',
      destination_url: url,
      disclosure: AFFILIATE_SUPPORT_DISCLOSURE,
      is_sponsored: true,
      country_code: cc,
    };
  }
  return {
    network: 'amazon',
    title: `${label} Matchday Gear`,
    subtitle: 'Authentic kits, scarves & gear via regional partner',
    cta: 'Shop Gear',
    destination_url: url,
    disclosure: AMAZON_AFFILIATE_DISCLOSURE,
    is_sponsored: true,
    country_code: cc,
  };
}

export function buildAmazonSearchUrl(searchTerms: string, country?: string | null): string {
  const marketplace = resolveAmazonMarketplace(country);
  const tag = resolveAssociateTag(country);
  const query = encodeURIComponent(searchTerms.trim());
  return `https://${marketplace}/s?k=${query}&tag=${tag}`;
}

export async function fetchGatewayAffiliateOffer(
  club: string,
  country?: string | null,
  optOut = false,
): Promise<GatewayAffiliateOffer | null> {
  try {
    const params = new URLSearchParams({
      club: club.trim(),
      country: (country || 'US').toUpperCase().slice(0, 2),
      opt_out: optOut ? 'true' : 'false',
    });
    const res = await fetch(`${API_GATEWAY_URL}/v1/affiliate/offer?${params.toString()}`, {
      signal: AbortSignal.timeout(4_500),
    });
    if (!res.ok) return null;
    return (await res.json()) as GatewayAffiliateOffer;
  } catch {
    return null;
  }
}
