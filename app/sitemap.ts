import type { MetadataRoute } from 'next';
import { getPublicSiteData } from '@/src/db/queries.ts';
import { resolveSiteBaseUrl } from '@/src/lib/client-config.ts';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let baseUrl = resolveSiteBaseUrl('indusfitclub.com');
  if (process.env.SQL_HOST && process.env.NEXT_PHASE !== 'phase-production-build') {
    try {
      const { tenant } = await getPublicSiteData();
      baseUrl = resolveSiteBaseUrl(tenant.domain);
    } catch {
      baseUrl = resolveSiteBaseUrl('indusfitclub.com');
    }
  }

  const now = new Date();
  return [
    { url: `${baseUrl}/`, lastModified: now, changeFrequency: 'weekly', priority: 1.0 },
    { url: `${baseUrl}/programs`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${baseUrl}/plans`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${baseUrl}/trainers`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/calculators`, lastModified: now, changeFrequency: 'monthly', priority: 0.85 },
    { url: `${baseUrl}/locations`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
  ];
}
