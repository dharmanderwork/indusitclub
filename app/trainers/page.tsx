import type { Metadata } from 'next';
import Image from 'next/image';
import { getPublicSiteData } from '@/src/db/queries.ts';
import { resolveSiteBaseUrl, safeJsonLd } from '@/src/lib/client-config.ts';
import { FOUNDER_PROFILE } from '@/lib/site-content';
import { SiteShell } from '@/components/SiteShell';
import { TrainersDirectory } from '@/components/TrainersDirectory';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { tenant } = await getPublicSiteData();
  const baseUrl = resolveSiteBaseUrl(tenant.domain);
  const title = `Certified Trainers & Head Coach Vipin Chauhan`;
  const description = `Meet ${tenant.name}'s certified personal trainers led by ACE & Gold's Gym certified founder Vipin Chauhan (8+ years experience). Book a 1-on-1 assessment.`;

  return {
    title,
    description,
    alternates: { canonical: `${baseUrl}/trainers` },
    openGraph: {
      type: 'website',
      title: `${title} | ${tenant.name}`,
      description,
      url: `${baseUrl}/trainers`,
      images: [{ url: '/images/founder-vipin.jpg', width: 900, height: 1200, alt: 'Vipin Chauhan' }],
    },
  };
}

export default async function TrainersPage() {
  const { tenant, branches, trainers } = await getPublicSiteData();
  const baseUrl = resolveSiteBaseUrl(tenant.domain);

  const teamJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `${tenant.name} Trainers`,
    url: `${baseUrl}/trainers`,
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        item: {
          '@type': 'Person',
          name: FOUNDER_PROFILE.name,
          jobTitle: FOUNDER_PROFILE.role,
          worksFor: { '@type': 'ExerciseGym', name: tenant.name },
        },
      },
      ...trainers.map((t, idx) => ({
        '@type': 'ListItem',
        position: idx + 2,
        item: {
          '@type': 'Person',
          name: t.fullName,
          jobTitle: t.speciality || t.roleType,
          worksFor: { '@type': 'ExerciseGym', name: tenant.name },
        },
      })),
    ],
  };

  return (
    <SiteShell tenant={tenant}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(teamJsonLd) }}
      />

      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 pt-12 md:pt-16 pb-16 md:pb-24">
        <div className="max-w-2xl mb-10">
          <p className="text-[13px] font-medium text-[#F5B800]">Coaching Team</p>
          <h1 className="site-display mt-1.5 text-[44px] sm:text-[56px] font-bold leading-[0.98] text-[#F5F5F4] [text-wrap:balance]">
            Certified Trainers Who Coach Every Rep.
          </h1>
          <p className="mt-3 text-[16px] leading-[1.58] text-[#B3B3B8]">
            Synced directly with our studio roster—book personal training or a floor assessment
            with your preferred coach.
          </p>
        </div>

        {/* Founder Spotlight Banner */}
        <article className="mb-10 site-featured-gold rounded-[16px] overflow-hidden grid grid-cols-1 md:grid-cols-12 items-center">
          <div className="md:col-span-4 relative aspect-[4/3] md:aspect-auto md:h-full min-h-[240px] bg-gradient-to-br from-[#1C1910] to-[#09090B]">
            <Image
              src={FOUNDER_PROFILE.image}
              alt={`${FOUNDER_PROFILE.name}, ${FOUNDER_PROFILE.role}`}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 33vw"
              referrerPolicy="no-referrer"
              className="object-cover object-top"
            />
          </div>
          <div className="md:col-span-8 p-6 sm:p-8">
            <p className="text-[12px] font-medium text-[#F5B800]">
              {FOUNDER_PROFILE.role} · {FOUNDER_PROFILE.experience}
            </p>
            <h2 className="site-display mt-1 text-[36px] sm:text-[42px] font-bold leading-none text-[#F5F5F4]">
              {FOUNDER_PROFILE.name}
            </h2>
            <p className="mt-2.5 text-[14px] font-medium text-[#D4D4D8]">
              {FOUNDER_PROFILE.credentials.join(' · ')}
            </p>
            <p className="mt-3 text-[14px] leading-[1.6] text-[#B3B3B8] max-w-[56ch]">
              {FOUNDER_PROFILE.summary}
            </p>
          </div>
        </article>

        <TrainersDirectory branches={branches} trainers={trainers} />
      </section>
    </SiteShell>
  );
}
