import type { MetadataRoute } from 'next';
import { getPublicSiteData } from '@/src/db/queries.ts';
import { resolveSiteBaseUrl } from '@/src/lib/client-config.ts';

export const dynamic = 'force-dynamic';

export default async function robots(): Promise<MetadataRoute.Robots> {
  let baseUrl = resolveSiteBaseUrl('indusfitclub.com');
  if (process.env.SQL_HOST && process.env.NEXT_PHASE !== 'phase-production-build') {
    try {
      const { tenant } = await getPublicSiteData();
      baseUrl = resolveSiteBaseUrl(tenant.domain);
    } catch {
      baseUrl = resolveSiteBaseUrl('indusfitclub.com');
    }
  }

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/portal'],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
