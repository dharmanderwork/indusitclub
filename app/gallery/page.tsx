import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { getPublicSiteData } from '@/src/db/queries.ts';
import { resolveSiteBaseUrl, safeJsonLd } from '@/src/lib/client-config.ts';
import { GALLERY_ITEMS } from '@/lib/site-content';
import { SiteShell } from '@/components/SiteShell';
import { GalleryShowcase } from '@/components/GalleryShowcase';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { tenant } = await getPublicSiteData();
  const baseUrl = resolveSiteBaseUrl(tenant.domain);
  const title = `Gallery — Weight Lifting, CrossFit & Rooftop Yoga`;
  const description = `Tour ${tenant.name}'s three signature spaces: Weight lifting floor, Cardio and cross fit zone, and Yoga and zumba on open roof terrace.`;

  return {
    title,
    description,
    alternates: { canonical: `${baseUrl}/gallery` },
    openGraph: {
      type: 'website',
      title: `${title} | ${tenant.name}`,
      description,
      url: `${baseUrl}/gallery`,
      images: [{ url: '/images/weight-lifting.jpg', width: 1200, height: 900, alt: title }],
    },
  };
}

export default async function GalleryPage() {
  const { tenant } = await getPublicSiteData();
  const baseUrl = resolveSiteBaseUrl(tenant.domain);

  const galleryJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ImageGallery',
    name: `${tenant.name} Gym Gallery`,
    url: `${baseUrl}/gallery`,
    associatedMedia: GALLERY_ITEMS.map((item) => ({
      '@type': 'ImageObject',
      name: item.title,
      caption: `${item.categoryLabel} — ${item.caption}`,
      contentUrl: `${baseUrl}${item.src}`,
    })),
  };

  return (
    <SiteShell tenant={tenant}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(galleryJsonLd) }}
      />

      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 pt-12 md:pt-16 pb-16 md:pb-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div className="max-w-2xl">
            <p className="text-[13px] font-medium text-[#F5B800]">Studio Gallery</p>
            <h1 className="site-display mt-1.5 text-[44px] sm:text-[56px] font-bold leading-[0.98] text-[#F5F5F4] [text-wrap:balance]">
              Three Zones. Zero Compromise.
            </h1>
            <p className="mt-3 text-[16px] leading-[1.58] text-[#B3B3B8]">
              Explore our Weight lifting floor, Cardio and cross fit area, and open-roof Yoga and
              Zumba terrace.
            </p>
          </div>
          <Link
            href="/contact#trial"
            className="site-gold-btn inline-flex h-11 items-center justify-center gap-2 rounded-[10px] px-5 text-[14px] whitespace-nowrap shrink-0 self-start md:self-auto"
          >
            Book Studio Tour
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <GalleryShowcase />
      </section>
    </SiteShell>
  );
}
