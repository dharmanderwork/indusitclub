import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, Check } from 'lucide-react';
import { getPublicSiteData } from '@/src/db/queries.ts';
import { resolveSiteBaseUrl, safeJsonLd } from '@/src/lib/client-config.ts';
import { calculateGstInvoice, formatInr } from '@/lib/gym-rules';
import { FOUNDER_PROFILE, SITE_TRAINING_ZONES } from '@/lib/site-content';
import { SiteShell } from '@/components/SiteShell';
import { FitnessCalculators } from '@/components/FitnessCalculators';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { tenant, branches } = await getPublicSiteData();
  const city = branches[0]?.city ?? 'Bengaluru';
  const baseUrl = resolveSiteBaseUrl(tenant.domain);
  const title = `${tenant.name} — Strength, CrossFit & Rooftop Yoga Gym`;
  const description = `Join ${tenant.name} in ${city}: weight lifting floor, cardio & CrossFit turf, open-roof Yoga & Zumba, transparent memberships, and coaches led by ACE-certified founder Vipin Chauhan.`;

  return {
    title,
    description,
    alternates: { canonical: baseUrl },
    openGraph: {
      type: 'website',
      siteName: tenant.name,
      title,
      description,
      url: baseUrl,
      images: [{ url: '/images/hero-gym.jpg', width: 1200, height: 675, alt: tenant.name }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: ['/images/hero-gym.jpg'],
    },
  };
}

function getInitials(name: string): string {
  const parts = name.replace(/^Dr\.\s*/i, '').trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase();
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ autostart?: string }>;
}) {
  const params = await searchParams;
  if (params.autostart === '1') {
    redirect('/portal?autostart=1');
  }

  const { tenant, branches, plans, trainers, stats } = await getPublicSiteData();
  const baseUrl = resolveSiteBaseUrl(tenant.domain);
  const city = branches[0]?.city ?? 'Bengaluru';
  const featuredPlans = plans.slice(0, 3);
  const featuredTrainers = trainers.slice(0, 3);
  const branchNameById = new Map(branches.map((b) => [b.id, b.name]));

  const gymJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ExerciseGym',
    name: tenant.name,
    url: baseUrl,
    image: `${baseUrl}/images/hero-gym.jpg`,
    description:
      'Weight lifting floor, Cardio & CrossFit zone, and open-roof Yoga & Zumba studio led by certified trainers.',
    founder: {
      '@type': 'Person',
      name: FOUNDER_PROFILE.name,
      jobTitle: FOUNDER_PROFILE.role,
    },
    priceRange: plans[0]
      ? `${formatInr(plans[0].priceInr)}–${formatInr(plans[plans.length - 1]?.priceInr ?? plans[0].priceInr)}`
      : '₹₹',
    telephone: branches[0]?.phone ?? '+91 80 4128 9001',
    address: {
      '@type': 'PostalAddress',
      streetAddress: branches[0]?.address ?? '80 Feet Road, Koramangala',
      addressLocality: city,
      addressCountry: 'IN',
    },
    department: branches.map((b) => ({
      '@type': 'HealthClub',
      name: `${tenant.name} — ${b.name}`,
      telephone: b.phone,
      openingHours: b.timings,
      address: {
        '@type': 'PostalAddress',
        streetAddress: b.address,
        addressLocality: b.city,
        addressCountry: 'IN',
      },
    })),
  };

  return (
    <SiteShell tenant={tenant}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(gymJsonLd) }}
      />

      {/* Cinematic Dark & Gold Hero */}
      <section className="relative overflow-hidden border-b border-white/[0.08]">
        <div className="relative min-h-[540px] lg:min-h-[620px] flex items-end bg-gradient-to-br from-[#1B170E] via-[#0E0E10] to-[#09090B]">
          <Image
            src="/images/hero-gym.jpg"
            alt={`${tenant.name} weight lifting floor with golden lighting`}
            fill
            priority
            sizes="100vw"
            referrerPolicy="no-referrer"
            className="object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/68 to-[#09090B]/30" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#09090B]/92 via-[#09090B]/48 to-transparent" />

          <div className="relative z-10 mx-auto w-full max-w-[1200px] px-4 sm:px-6 pt-20 pb-14 lg:pb-18">
            <p className="text-[13px] font-medium text-[#F5B800] mb-3">
              {city} · Strength, CrossFit &amp; Open-Roof Studio
            </p>
            <h1 className="site-display text-[46px] sm:text-[64px] lg:text-[76px] font-bold leading-[0.98] text-[#F5F5F4] max-w-[15ch] [text-wrap:balance]">
              Built for Serious Strength.
            </h1>
            <p className="mt-4 text-[16px] sm:text-[18px] leading-[1.58] text-[#D4D4D8] max-w-[46ch]">
              Weight lifting floor, Cardio &amp; CrossFit turf, and open-roof Yoga &amp; Zumba—led
              by certified coaches under one roof.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/contact#trial"
                className="site-gold-btn inline-flex h-12 items-center justify-center gap-2 rounded-[10px] px-6 text-[15px] whitespace-nowrap shrink-0"
              >
                Book Free Trial
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/membership"
                className="site-outline-btn inline-flex h-12 items-center justify-center gap-2 rounded-[10px] px-6 text-[15px] whitespace-nowrap shrink-0"
              >
                View Memberships
              </Link>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Proof Strip */}
        <div className="bg-[#0C0C0F]">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-7 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="site-display text-[32px] font-bold leading-none text-[#F5B800] tabular-nums">
                {stats.branchCount} {stats.branchCount === 1 ? 'Studio' : 'Studios'}
              </p>
              <p className="mt-1.5 text-[13px] text-[#A3A3AA]">Open 7 days · {city}</p>
            </div>
            <div>
              <p className="site-display text-[32px] font-bold leading-none text-[#F5F5F4] tabular-nums">
                {stats.trainerCount} Trainers
              </p>
              <p className="mt-1.5 text-[13px] text-[#A3A3AA]">Certified floor &amp; PT coaches</p>
            </div>
            <div>
              <p className="site-display text-[32px] font-bold leading-none text-[#F5F5F4] tabular-nums">
                {plans[0] ? formatInr(plans[0].priceInr) : '₹3,499'}
              </p>
              <p className="mt-1.5 text-[13px] text-[#A3A3AA]">Starting membership + GST</p>
            </div>
            <div>
              <p className="site-display text-[32px] font-bold leading-none text-[#F5F5F4] tabular-nums">
                8+ Years
              </p>
              <p className="mt-1.5 text-[13px] text-[#A3A3AA]">Founded by Vipin Chauhan</p>
            </div>
          </div>
        </div>
      </section>

      {/* 01. Three Signature Training Zones */}
      <section className="py-16 md:py-22 bg-[#09090B]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-[13px] font-medium text-[#F5B800]">01. Training Spaces</p>
              <h2 className="site-display mt-1 text-[38px] sm:text-[46px] font-bold leading-[1.02] text-[#F5F5F4]">
                Three Dedicated Floors
              </h2>
            </div>
            <Link
              href="/gallery"
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#F5B800] hover:text-[#FFD447] whitespace-nowrap shrink-0"
            >
              Explore Gallery
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-5">
            {SITE_TRAINING_ZONES.map((zone) => (
              <Link
                key={zone.key}
                href="/gallery"
                className="group site-card site-card-hover rounded-[14px] overflow-hidden flex flex-col"
              >
                <div className="relative aspect-[4/3] w-full bg-gradient-to-br from-[#1C1910] to-[#09090B] overflow-hidden">
                  <Image
                    src={zone.coverSrc}
                    alt={zone.coverAlt}
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                    referrerPolicy="no-referrer"
                    className="object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <span className="absolute top-3.5 left-3.5 font-mono text-[12px] font-medium text-[#F5B800] tabular-nums">
                    {zone.index}
                  </span>
                </div>
                <div className="p-5">
                  <h3 className="site-display text-[26px] font-bold leading-[1.08] text-[#F5F5F4] group-hover:text-[#F5B800] transition-colors">
                    {zone.label}
                  </h3>
                  <p className="mt-1.5 text-[14px] leading-[1.5] text-[#A3A3AA]">{zone.tagline}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 02. Founder Spotlight — Vipin Chauhan */}
      <section className="py-16 md:py-22 bg-[#0D0D10] border-y border-white/[0.08]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-5">
              <div className="relative aspect-[3/4] max-w-[420px] mx-auto lg:mx-0 rounded-[16px] overflow-hidden border border-white/[0.1] bg-gradient-to-br from-[#1C1910] to-[#09090B]">
                <Image
                  src={FOUNDER_PROFILE.image}
                  alt={`${FOUNDER_PROFILE.name}, ${FOUNDER_PROFILE.role}`}
                  fill
                  sizes="(max-width: 1024px) 100vw, 420px"
                  referrerPolicy="no-referrer"
                  className="object-cover object-top"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
              </div>
            </div>

            <div className="lg:col-span-7">
              <p className="text-[13px] font-medium text-[#F5B800]">02. Founder &amp; Coaching</p>
              <h2 className="site-display mt-1 text-[42px] sm:text-[52px] font-bold leading-[1.0] text-[#F5F5F4]">
                {FOUNDER_PROFILE.name}
              </h2>
              <p className="mt-2.5 text-[14px] font-medium text-[#D4D4D8]">
                {FOUNDER_PROFILE.credentialsLine}
              </p>
              <p className="mt-5 text-[16px] leading-[1.65] text-[#B3B3B8] max-w-[54ch]">
                {FOUNDER_PROFILE.summary}
              </p>

              <ul className="mt-6 space-y-2.5 text-[14px] text-[#E4E4E7]">
                {FOUNDER_PROFILE.philosophy.map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-[#F5B800] shrink-0 mt-1" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/about"
                  className="site-outline-btn inline-flex h-11 items-center gap-2 rounded-[10px] px-5 text-[14px]"
                >
                  Read Our Story
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/trainers"
                  className="text-[14px] font-medium text-[#F5B800] hover:text-[#FFD447] px-2 py-2"
                >
                  Meet All Trainers
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 03. Live DB Memberships Preview */}
      <section className="py-16 md:py-22 bg-[#09090B]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-[13px] font-medium text-[#F5B800]">03. Memberships</p>
              <h2 className="site-display mt-1 text-[38px] sm:text-[46px] font-bold leading-[1.02] text-[#F5F5F4]">
                Transparent INR Plans
              </h2>
            </div>
            <Link
              href="/membership"
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#F5B800] hover:text-[#FFD447] whitespace-nowrap shrink-0"
            >
              Compare All Plans
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-5">
            {featuredPlans.map((plan) => {
              const gst = calculateGstInvoice({
                subtotalInr: plan.priceInr + plan.joiningFeeInr,
                gstRate: plan.taxRate,
              });
              const featured = plan.planType === 'Quarterly';
              return (
                <article
                  key={plan.id}
                  className={`rounded-[14px] p-6 flex flex-col justify-between ${
                    featured ? 'site-featured-gold' : 'site-card'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between text-[12px] text-[#A3A3AA]">
                      <span className={featured ? 'text-[#F5B800] font-medium' : ''}>
                        {plan.planType}
                      </span>
                      <span>{plan.branchScope}</span>
                    </div>
                    <h3 className="site-display mt-2 text-[28px] font-bold leading-[1.05] text-[#F5F5F4]">
                      {plan.name}
                    </h3>
                    <div className="mt-4 flex items-baseline gap-1.5">
                      <span className="site-display text-[40px] font-bold leading-none text-[#F5F5F4] tabular-nums">
                        {formatInr(plan.priceInr)}
                      </span>
                      <span className="text-[13px] text-[#8C8C94]">/ {plan.durationDays} days</span>
                    </div>
                    <p className="mt-1.5 text-[12px] text-[#A3A3AA] tabular-nums">
                      {plan.joiningFeeInr > 0 ? `+ ${formatInr(plan.joiningFeeInr)} joining · ` : ''}
                      {formatInr(gst.totalInr)} incl. {plan.taxRate}% GST
                    </p>
                    <p className="mt-4 pt-4 border-t border-white/[0.08] text-[13px] leading-[1.55] text-[#C4C4C9]">
                      {plan.accessRules}
                    </p>
                  </div>

                  <Link
                    href={`/contact?plan=${encodeURIComponent(plan.name)}#trial`}
                    className={`mt-6 inline-flex h-11 w-full items-center justify-center rounded-[10px] text-[14px] ${
                      featured ? 'site-gold-btn' : 'site-outline-btn'
                    }`}
                  >
                    Join {plan.planType}
                  </Link>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 04. Live DB Trainers Preview */}
      {featuredTrainers.length > 0 && (
        <section className="py-16 md:py-22 bg-[#0D0D10] border-t border-white/[0.08]">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-[13px] font-medium text-[#F5B800]">04. Coaching Team</p>
                <h2 className="site-display mt-1 text-[38px] sm:text-[46px] font-bold leading-[1.02] text-[#F5F5F4]">
                  Certified Floor Trainers
                </h2>
              </div>
              <Link
                href="/trainers"
                className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#F5B800] hover:text-[#FFD447] whitespace-nowrap shrink-0"
              >
                All {trainers.length} Trainers
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-5">
              {featuredTrainers.map((person) => (
                <article
                  key={person.id}
                  className="site-card site-card-hover rounded-[14px] p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] bg-[#F5B800]/14 border border-[#F5B800]/30 site-display text-[20px] font-bold text-[#F5B800]">
                        {getInitials(person.fullName)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="site-display text-[24px] font-bold leading-none text-[#F5F5F4] truncate">
                          {person.fullName}
                        </h3>
                        <p className="mt-1 text-[12px] text-[#A3A3AA] truncate">
                          {person.roleType} · {branchNameById.get(person.branchId) ?? city}
                        </p>
                      </div>
                    </div>
                    <p className="mt-4 text-[14px] font-medium text-[#F5F5F4]">
                      {person.speciality}
                    </p>
                    <p className="mt-1.5 text-[13px] text-[#8C8C94] line-clamp-2">
                      {person.certifications}
                    </p>
                  </div>
                  <p className="mt-4 pt-3 border-t border-white/[0.08] text-[12px] text-[#A3A3AA]">
                    {person.availability}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 05. Interactive Fitness Calculator Right on Home */}
      <section className="py-16 md:py-22 bg-[#09090B] border-t border-white/[0.08]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-[13px] font-medium text-[#F5B800]">05. Fitness Calculator</p>
              <h2 className="site-display mt-1 text-[38px] sm:text-[46px] font-bold leading-[1.02] text-[#F5F5F4]">
                BMI, Calories &amp; 1RM Strength
              </h2>
            </div>
            <Link
              href="/calculators"
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#F5B800] hover:text-[#FFD447] whitespace-nowrap shrink-0"
            >
              Full Calculator Page
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <FitnessCalculators tenantName={tenant.name} />
        </div>
      </section>

      {/* Final Conversion CTA */}
      <section className="py-16 bg-[#0D0D10] border-t border-white/[0.08]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="site-featured-gold rounded-[16px] p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <h2 className="site-display text-[36px] sm:text-[44px] font-bold leading-[1.02] text-[#F5F5F4]">
                Ready for Your First Session?
              </h2>
              <p className="mt-2 text-[15px] text-[#C4C4C9] max-w-[46ch]">
                Claim a complimentary trial pass across our Weight Lifting, CrossFit, and open-roof
                Yoga &amp; Zumba spaces.
              </p>
            </div>
            <Link
              href="/contact#trial"
              className="site-gold-btn inline-flex h-12 items-center justify-center gap-2 rounded-[10px] px-6 text-[15px] whitespace-nowrap shrink-0"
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
