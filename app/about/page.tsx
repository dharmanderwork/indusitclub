import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { getPublicSiteData } from '@/src/db/queries.ts';
import { resolveSiteBaseUrl, safeJsonLd } from '@/src/lib/client-config.ts';
import { FOUNDER_PROFILE, SITE_TRAINING_ZONES } from '@/lib/site-content';
import { SiteShell } from '@/components/SiteShell';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { tenant } = await getPublicSiteData();
  const baseUrl = resolveSiteBaseUrl(tenant.domain);
  const title = `About Us — Founded by Vipin Chauhan`;
  const description = `Learn about ${tenant.name}, founded by ACE & Gold's Gym certified trainer Vipin Chauhan (8+ years experience). Strength floor, CrossFit turf, and rooftop Yoga & Zumba.`;

  return {
    title,
    description,
    alternates: { canonical: `${baseUrl}/about` },
    openGraph: {
      type: 'website',
      title: `${title} | ${tenant.name}`,
      description,
      url: `${baseUrl}/about`,
      images: [{ url: '/images/founder-vipin.jpg', width: 900, height: 1200, alt: 'Vipin Chauhan' }],
    },
  };
}

export default async function AboutPage() {
  const { tenant, branches, stats } = await getPublicSiteData();
  const baseUrl = resolveSiteBaseUrl(tenant.domain);
  const city = branches[0]?.city ?? 'Bengaluru';

  const aboutJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    name: `About ${tenant.name}`,
    url: `${baseUrl}/about`,
    mainEntity: {
      '@type': 'Person',
      name: FOUNDER_PROFILE.name,
      jobTitle: FOUNDER_PROFILE.role,
      worksFor: { '@type': 'ExerciseGym', name: tenant.name, url: baseUrl },
      hasCredential: FOUNDER_PROFILE.credentials.map((cred) => ({
        '@type': 'EducationalOccupationalCredential',
        name: cred,
      })),
    },
  };

  return (
    <SiteShell tenant={tenant}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(aboutJsonLd) }}
      />

      {/* Page Hero */}
      <section className="border-b border-white/[0.08] py-14 md:py-20 bg-[#09090B]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6">
            <p className="text-[13px] font-medium text-[#F5B800]">About {tenant.name}</p>
            <h1 className="site-display mt-2 text-[44px] sm:text-[58px] font-bold leading-[0.98] text-[#F5F5F4] [text-wrap:balance]">
              Built for Real Results, Not Noise.
            </h1>
            <p className="mt-4 text-[16px] leading-[1.65] text-[#B3B3B8] max-w-[48ch]">
              {tenant.name} pairs competition-grade lifting floors, functional CrossFit space, and
              an open-roof Yoga &amp; Zumba terrace with hands-on certified coaching across{' '}
              {stats.branchCount} {city} {stats.branchCount === 1 ? 'studio' : 'studios'}.
            </p>

            <div className="mt-8 grid grid-cols-3 gap-5 border-t border-white/[0.08] pt-6">
              <div>
                <p className="site-display text-[32px] font-bold text-[#F5B800] tabular-nums">
                  8+ Yrs
                </p>
                <p className="text-[12px] text-[#8C8C94] mt-0.5">Coaching experience</p>
              </div>
              <div>
                <p className="site-display text-[32px] font-bold text-[#F5F5F4] tabular-nums">
                  {stats.trainerCount}
                </p>
                <p className="text-[12px] text-[#8C8C94] mt-0.5">Active trainers</p>
              </div>
              <div>
                <p className="site-display text-[32px] font-bold text-[#F5F5F4] tabular-nums">
                  3
                </p>
                <p className="text-[12px] text-[#8C8C94] mt-0.5">Dedicated zones</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative aspect-[4/3] rounded-[16px] overflow-hidden border border-white/[0.1] bg-gradient-to-br from-[#1C1910] to-[#09090B]">
              <Image
                src="/images/strength-detail.jpg"
                alt="Competition matte-black barbell and Olympic plates under warm golden light"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                referrerPolicy="no-referrer"
                className="object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Founder Section */}
      <section className="py-16 md:py-22 bg-[#0D0D10] border-b border-white/[0.08]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-5">
            <div className="relative aspect-[3/4] max-w-[420px] mx-auto lg:mx-0 rounded-[16px] overflow-hidden border border-white/[0.1] bg-gradient-to-br from-[#1C1910] to-[#09090B]">
              <Image
                src={FOUNDER_PROFILE.image}
                alt={`${FOUNDER_PROFILE.name}, Founder of ${tenant.name}`}
                fill
                sizes="(max-width: 1024px) 100vw, 420px"
                referrerPolicy="no-referrer"
                className="object-cover object-top"
              />
            </div>
          </div>

          <div className="lg:col-span-7">
            <p className="text-[13px] font-medium text-[#F5B800]">Meet the Founder</p>
            <h2 className="site-display mt-1.5 text-[42px] sm:text-[52px] font-bold leading-[1.0] text-[#F5F5F4]">
              {FOUNDER_PROFILE.name}
            </h2>
            <p className="mt-2 text-[14px] font-medium text-[#D4D4D8]">
              {FOUNDER_PROFILE.role} · {FOUNDER_PROFILE.experience}
            </p>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {FOUNDER_PROFILE.credentials.map((cred) => (
                <div key={cred} className="site-card rounded-[12px] p-4">
                  <p className="text-[12px] text-[#F5B800] font-medium">Certification</p>
                  <p className="mt-1 text-[15px] font-semibold text-[#F5F5F4]">{cred}</p>
                </div>
              ))}
            </div>

            <p className="mt-6 text-[15px] leading-[1.65] text-[#B3B3B8] max-w-[56ch]">
              {FOUNDER_PROFILE.summary}
            </p>

            <ul className="mt-5 space-y-2.5 text-[14px] text-[#E4E4E7]">
              {FOUNDER_PROFILE.philosophy.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="h-4 w-4 text-[#F5B800] shrink-0 mt-1" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 3 Training Floors */}
      <section className="py-16 md:py-22 bg-[#09090B]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-[13px] font-medium text-[#F5B800]">Our Spaces</p>
              <h2 className="site-display mt-1 text-[38px] sm:text-[46px] font-bold leading-[1.02] text-[#F5F5F4]">
                What Makes {tenant.name} Different
              </h2>
            </div>
            <Link
              href="/gallery"
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#F5B800] hover:text-[#FFD447]"
            >
              View Gallery
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-5">
            {SITE_TRAINING_ZONES.map((zone) => (
              <div key={zone.key} className="site-card rounded-[14px] p-6">
                <p className="font-mono text-[12px] text-[#F5B800] tabular-nums">{zone.index}</p>
                <h3 className="site-display mt-2 text-[26px] font-bold text-[#F5F5F4]">
                  {zone.label}
                </h3>
                <p className="mt-1.5 text-[14px] leading-[1.55] text-[#A3A3AA]">{zone.tagline}</p>
              </div>
            ))}
          </div>

          <div className="mt-12 site-featured-gold rounded-[16px] p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div>
              <h2 className="site-display text-[32px] font-bold text-[#F5F5F4]">
                Walk the Floor With Us
              </h2>
              <p className="mt-1 text-[14px] text-[#C4C4C9]">
                Book a free trial session and meet our coaching team in person.
              </p>
            </div>
            <Link
              href="/contact#trial"
              className="site-gold-btn inline-flex h-11 items-center justify-center gap-2 rounded-[10px] px-6 text-[14px] whitespace-nowrap shrink-0"
            >
              Book Free Trial
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
