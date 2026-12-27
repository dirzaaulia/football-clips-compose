import { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site-config';

export const dynamic = 'force-static';

const SEARCH_DISALLOWED_PATHS = ['/api/', '/admin/', '/telemetry', '/store'];
const ADS_DISALLOWED_PATHS = ['/api/', '/admin/', '/telemetry'];

export default function robots(): MetadataRoute.Robots {
  const baseUrl = SITE_URL;

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: SEARCH_DISALLOWED_PATHS,
      },
      {
        userAgent: 'Mediapartners-Google',
        allow: '/',
        disallow: ADS_DISALLOWED_PATHS,
      },
      {
        userAgent: 'AdsBot-Google',
        allow: '/',
        disallow: ADS_DISALLOWED_PATHS,
      },
      {
        userAgent: 'AdsBot-Google-Mobile',
        allow: '/',
        disallow: ADS_DISALLOWED_PATHS,
      },
      {
        userAgent: 'Googlebot',
        allow: '/',
        disallow: SEARCH_DISALLOWED_PATHS,
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
