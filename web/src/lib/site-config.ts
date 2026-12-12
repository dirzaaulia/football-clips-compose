export const SITE_NAME = 'Football Highlights & Clips';
export const SITE_SHORT_NAME = 'FC';
export const SITE_PRO_NAME = 'FC Pro';
export const AFFILIATE_SUPPORT_DISCLOSURE =
  'Affiliate partner link supporting Football Highlights & Clips.';

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://fc.dirzaaulia.com'
).replace(/\/+$/, '');

export const POSTGREST_URL = (
  process.env.NEXT_PUBLIC_DATABASE_URL || 'https://edge.fc.dirzaaulia.com'
)
  .replace(/\/rest\/v1\/?$/, '')
  .replace(/\/+$/, '');

export const API_GATEWAY_URL = (
  process.env.NEXT_PUBLIC_API_GATEWAY_URL || 'https://api.fc.dirzaaulia.com'
).replace(/\/+$/, '');

export const TAILSCALE_GATEWAY_URL = (
  process.env.NEXT_PUBLIC_TAILSCALE_GATEWAY_URL || 'https://footballclips-oracle.tail797bf8.ts.net:8094'
).replace(/\/+$/, '');
