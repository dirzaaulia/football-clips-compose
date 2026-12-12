import { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site-config';

export const dynamic = 'force-static';

const DISALLOWED_PATHS = ['/api/', '/_next/', '/admin/', '/telemetry', '/store'];

export default function robots(): MetadataRoute.Robots {
  const baseUrl = SITE_URL;

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: DISALLOWED_PATHS,
      },
      {
        userAgent: 'Mediapartners-Google',
        allow: '/',
        disallow: DISALLOWED_PATHS,
      },
      {
        userAgent: 'AdsBot-Google',
        allow: '/',
        disallow: DISALLOWED_PATHS,
      },
      {
        userAgent: 'AdsBot-Google-Mobile',
        allow: '/',
        disallow: DISALLOWED_PATHS,
      },
      {
        userAgent: 'Googlebot',
        allow: '/',
        disallow: DISALLOWED_PATHS,
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
