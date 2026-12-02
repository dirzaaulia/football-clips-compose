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
