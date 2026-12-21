import type { Metadata } from 'next';
import { getPublicSiteData } from '@/src/db/queries.ts';
import { resolveSiteBaseUrl } from '@/src/lib/client-config.ts';
import { SiteShell } from '@/components/SiteShell';
import { TrainersDirectory } from '@/components/TrainersDirectory';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { tenant } = await getPublicSiteData();
  const baseUrl = resolveSiteBaseUrl(tenant.domain);
  const title = `Personal Trainers, Dietitians & Sports Physiotherapists`;
  const description = `Meet certified strength coaches, registered sports nutritionists, and orthopedic physiotherapists at ${tenant.name}. Book a 1-on-1 assessment today.`;
  return {
    title,
    description,
    alternates: { canonical: `${baseUrl}/trainers` },
    openGraph: { title: `${title} | ${tenant.name}`, description, url: `${baseUrl}/trainers` },
  };
}

export default async function TrainersPage() {
  const { tenant, branches, trainers } = await getPublicSiteData();

  return (
    <SiteShell tenant={tenant}>
      <section className="mx-auto max-w-[1146px] px-4 sm:px-6 pt-12 md:pt-16 pb-16 md:pb-24">
        <div className="max-w-2xl mb-10">
          <p className="text-[13px] font-medium text-[#0550AE]">Coaching &amp; Sports Care</p>
          <h1 className="font-display mt-2 text-[30px] sm:text-[38px] font-semibold leading-[1.24] tracking-[-0.028em] text-black [text-wrap:balance]">
            Certified personal trainers, dietitians, and physiotherapists.
          </h1>
          <p className="mt-3 text-[16px] leading-[1.58] text-[#262626]">
            Every specialist at {tenant.name} holds accredited coaching or clinical credentials and
            collaborates across strength, nutrition, and injury prevention.
          </p>
        </div>

        <TrainersDirectory branches={branches} trainers={trainers} />
      </section>
    </SiteShell>
  );
}
