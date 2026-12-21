import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { getPublicSiteData } from '@/src/db/queries.ts';
import { resolveSiteBaseUrl } from '@/src/lib/client-config.ts';
import { SiteShell } from '@/components/SiteShell';
import { ProgramsShowcase } from '@/components/ProgramsShowcase';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { tenant } = await getPublicSiteData();
  const baseUrl = resolveSiteBaseUrl(tenant.domain);
  const title = `Training Programs & Studio Schedule`;
  const description = `Explore barbell strength, metabolic turf conditioning, 1-on-1 personal training, sports nutrition, and weekly studio schedules at ${tenant.name}.`;
  return {
    title,
    description,
    alternates: { canonical: `${baseUrl}/programs` },
    openGraph: { title: `${title} | ${tenant.name}`, description, url: `${baseUrl}/programs` },
  };
}

export default async function ProgramsPage() {
  const { tenant, branches } = await getPublicSiteData();

  return (
    <SiteShell tenant={tenant}>
      <section className="mx-auto max-w-[1146px] px-4 sm:px-6 pt-12 md:pt-16 pb-16 md:pb-24">
        <div className="max-w-2xl mb-12">
          <p className="text-[13px] font-medium text-[#0550AE]">Programs &amp; Facilities</p>
          <h1 className="font-display mt-2 text-[30px] sm:text-[38px] font-semibold leading-[1.24] tracking-[-0.028em] text-black [text-wrap:balance]">
            Purpose-built training tracks for every strength and fitness goal.
          </h1>
          <p className="mt-3 text-[16px] leading-[1.58] text-[#262626]">
            Whether you are lifting for the first time or preparing for a personal best, every{' '}
            {tenant.name} studio combines coaching, recovery, and measurable progression.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/locations#trial"
              className="mainline-btn-primary inline-flex h-10 items-center gap-2 rounded-[12px] px-4 text-[14px] font-medium"
            >
              Book a free trial session
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/calculators"
              className="mainline-btn-outline inline-flex h-10 items-center gap-2 rounded-[12px] px-4 text-[14px] font-medium"
            >
              Try strength &amp; calorie calculators
            </Link>
          </div>
        </div>

        <ProgramsShowcase tenantName={tenant.name} branches={branches} />
      </section>
    </SiteShell>
  );
}
