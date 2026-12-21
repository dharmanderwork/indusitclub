import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, Calculator, Check, Dumbbell, Flame, Scale } from 'lucide-react';
import { getPublicSiteData } from '@/src/db/queries.ts';
import { resolveSiteBaseUrl, safeJsonLd } from '@/src/lib/client-config.ts';
import { calculateGstInvoice, formatInr } from '@/lib/gym-rules';
import { SiteShell } from '@/components/SiteShell';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { tenant, branches } = await getPublicSiteData();
  const city = branches[0]?.city ?? 'Bengaluru';
  const baseUrl = resolveSiteBaseUrl(tenant.domain);
  const title = `${tenant.name} — Strength, Personal Training & Fitness Studios`;
  const description = `Train at ${tenant.name} across ${branches.length} ${city} studios. Barbell strength, conditioning, certified PT coaches, BMI & macro calculators, and free trial passes.`;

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
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

const MEMBER_STORIES = [
  {
    name: 'Aarav Sharma',
    role: 'Product Manager · Koramangala Member',
    outcome: '+32 kg back squat & -4.8% body fat in 16 weeks',
    quote:
      'Having calibrated racks, an InBody baseline, and my coach logging every session removed all guesswork from my 6 AM workouts.',
  },
  {
    name: 'Priya Krishnan',
    role: 'Architect · Indiranagar Member',
    outcome: 'Pain-free shoulders & 4x/week consistency for 10 months',
    quote:
      'Pairing kettlebell coaching with Dr. Karthik’s mobility protocol fixed my desk posture and made strength training something I genuinely look forward to.',
  },
  {
    name: 'Siddharth Verma',
    role: 'Founder · HSR Performance Lab Member',
    outcome: '-8.5 kg fat loss while keeping lean mass in 5 months',
    quote:
      'Being able to train at whichever studio is closest to my meetings — with one QR pass and a practical Indian nutrition plan — changed everything.',
  },
];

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
  const branchCitiesSummary = branches.map((b) => b.name.replace(/\s+(Flagship|Studio|Performance Lab)$/, '')).join(', ');
  const featuredPlans = plans.slice(0, 3);

  const gymJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ExerciseGym',
    name: tenant.name,
    url: baseUrl,
    description: tenant.websiteHeroSubtitle,
    priceRange: plans[0] ? `${formatInr(plans[0].priceInr)}–${formatInr(plans[plans.length - 1]?.priceInr ?? plans[0].priceInr)}` : '₹₹',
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

      {/* Hero Section */}
      <section className="mx-auto max-w-[1146px] px-4 sm:px-6 pt-12 md:pt-20 pb-14 md:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-[13px] font-medium text-[#0550AE] mb-3">
              {city} · {tenant.websiteOfferBanner}
            </p>
            <h1 className="font-display text-[30px] sm:text-[40px] font-semibold leading-[1.24] tracking-[-0.028em] text-black [text-wrap:balance]">
              {tenant.websiteHeroTitle}
            </h1>
            <p className="font-display mt-4 text-[17px] sm:text-[18px] font-medium leading-[1.56] text-[#262626] max-w-[58ch]">
              {tenant.websiteHeroSubtitle}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/locations#trial"
                className="mainline-btn-primary inline-flex h-11 items-center justify-center gap-2 rounded-[12px] px-5 text-[15px] font-medium whitespace-nowrap shrink-0"
              >
                Book free trial
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/plans"
                className="mainline-btn-outline inline-flex h-11 items-center justify-center gap-2 rounded-[12px] px-5 text-[15px] font-medium whitespace-nowrap shrink-0"
              >
                Explore memberships
              </Link>
            </div>
          </div>

          {/* Vivid Blue Studio Locations & Hours Card */}
          <div className="lg:col-span-5 flex">
            <div className="mainline-featured-card w-full rounded-[16px] p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-[12px] text-white/80">
                  <span>All-access club pass</span>
                  <span className="font-mono tabular-nums">{tenant.domain}</span>
                </div>
                <h2 className="font-display mt-3 text-[22px] font-semibold leading-[1.33] tracking-[-0.025em] text-white">
                  Train across all {stats.branchCount} {city} studios with one QR pass.
                </h2>
                <p className="mt-2 text-[14px] leading-[1.5] text-white/85">
                  Competition barbell floors, metabolic turf, recovery steam &amp; sauna, and
                  in-house personal trainers open 7 days a week.
                </p>
              </div>

              <div className="mt-6 space-y-2.5 border-t border-white/25 pt-5">
                {branches.map((branch) => (
                  <Link
                    key={branch.id}
                    href={`/locations?branch=${encodeURIComponent(branch.name)}#trial`}
                    className="flex items-center justify-between rounded-[12px] bg-white/10 hover:bg-white/16 transition-colors px-3.5 py-2.5 border border-white/20"
                  >
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium text-white truncate">{branch.name}</p>
                      <p className="text-[12px] text-white/75 truncate">{branch.timings}</p>
                    </div>
                    <span className="font-mono text-[12px] text-white/90 tabular-nums shrink-0 ml-3">
                      {branch.code}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 4-Column Gym Proof Strip (100% Gym-Consumer Focused) */}
        <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-5 border-t border-black/[0.08] pt-8">
          <div>
            <p className="font-display text-[24px] font-semibold tracking-[-0.025em] text-black tabular-nums">
              {stats.branchCount} Studios
            </p>
            <p className="mt-1 text-[13px] text-[#737373]">{branchCitiesSummary}</p>
          </div>
          <div>
            <p className="font-display text-[24px] font-semibold tracking-[-0.025em] text-black tabular-nums">
              {plans[0] ? formatInr(plans[0].priceInr) : '₹3,499'}
            </p>
            <p className="mt-1 text-[13px] text-[#737373]">
              Starting monthly flex + 18% GST invoice
            </p>
          </div>
          <div>
            <p className="font-display text-[24px] font-semibold tracking-[-0.025em] text-black tabular-nums">
              {stats.trainerCount} Coaches
            </p>
            <p className="mt-1 text-[13px] text-[#737373]">
              Certified strength coaches, dietitians &amp; physios
            </p>
          </div>
          <div>
            <p className="font-display text-[24px] font-semibold tracking-[-0.025em] text-black tabular-nums">
              05:30 – 22:30
            </p>
            <p className="mt-1 text-[13px] text-[#737373]">
              Open 7 days · InBody 570 &amp; Steam included
            </p>
          </div>
        </div>
      </section>

      {/* 01. Training Programs Preview */}
      <section className="border-t border-black/[0.08] py-16 md:py-24 bg-[#FAFAFA]">
        <div className="mx-auto max-w-[1146px] px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-[13px] font-medium text-[#0550AE]">01. Training Programs</p>
              <h2 className="mt-1.5 text-[26px] sm:text-[30px] font-bold leading-[1.2] tracking-[-0.02em] text-black">
                Structured strength, conditioning, and recovery under one roof.
              </h2>
            </div>
            <Link
              href="/programs"
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#2667FF] hover:underline whitespace-nowrap shrink-0"
            >
              View all programs &amp; schedule
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-12 gap-4">
            <article className="md:col-span-7 mainline-surface rounded-[16px] p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <p className="text-[12px] font-medium text-[#737373]">Strength &amp; Hypertrophy</p>
                <h3 className="font-display mt-2 text-[22px] font-semibold tracking-[-0.025em] text-black">
                  Calibrated barbell bays, progressive programming, and zero floor clutter.
                </h3>
                <p className="mt-2.5 text-[14px] leading-[1.58] text-[#262626]">
                  Every studio is designed around dedicated squat racks, Olympic lifting platforms,
                  and biomechanical isolation machines so you never wait on key lifts.
                </p>
              </div>
              <Link
                href="/programs"
                className="mt-6 inline-flex items-center gap-1.5 text-[14px] font-medium text-[#2667FF] hover:underline"
              >
                Explore strength tracks
                <ArrowRight className="h-4 w-4" />
              </Link>
            </article>

            <div className="md:col-span-5 grid grid-cols-1 gap-4">
              <article className="mainline-surface rounded-[16px] p-6">
                <p className="text-[12px] font-medium text-[#737373]">Personal Training</p>
                <h3 className="font-display mt-1.5 text-[19px] font-semibold tracking-[-0.025em] text-black">
                  1-on-1 Coaching &amp; InBody Tracking
                </h3>
                <p className="mt-1.5 text-[13px] leading-[1.5] text-[#262626]">
                  Work directly with CSCS and ACE-certified coaches across {trainers.length}{' '}
                  in-house specialists.
                </p>
              </article>
              <article className="mainline-surface rounded-[16px] p-6">
                <p className="text-[12px] font-medium text-[#737373]">Sports Care</p>
                <h3 className="font-display mt-1.5 text-[19px] font-semibold tracking-[-0.025em] text-black">
                  Nutrition &amp; Orthopedic Physio
                </h3>
                <p className="mt-1.5 text-[13px] leading-[1.5] text-[#262626]">
                  Sustainable Indian macro plans and joint-rehab consultations integrated into your
                  membership.
                </p>
              </article>
            </div>
          </div>
        </div>
      </section>

      {/* 02. Membership Plans Preview */}
      <section className="border-t border-black/[0.08] py-16 md:py-24 bg-white">
        <div className="mx-auto max-w-[1146px] px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-[13px] font-medium text-[#0550AE]">02. Membership Plans</p>
              <h2 className="mt-1.5 text-[26px] sm:text-[30px] font-bold leading-[1.2] tracking-[-0.02em] text-black">
                Clear INR memberships with zero hidden fees.
              </h2>
            </div>
            <Link
              href="/plans"
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#2667FF] hover:underline whitespace-nowrap shrink-0"
            >
              Compare all plans &amp; PT packs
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
                  className={`rounded-[16px] p-6 flex flex-col justify-between ${
                    featured ? 'mainline-surface ring-2 ring-[#2667FF]' : 'mainline-surface'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between text-[12px] text-[#737373]">
                      <span>{plan.planType}</span>
                      <span>{plan.branchScope}</span>
                    </div>
                    <h3 className="font-display mt-2 text-[20px] font-semibold tracking-[-0.025em] text-black">
                      {plan.name}
                    </h3>
                    <div className="mt-3 flex items-baseline gap-1.5">
                      <span className="font-display text-[28px] font-semibold text-black tabular-nums">
                        {formatInr(plan.priceInr)}
                      </span>
                      <span className="text-[12px] text-[#737373]">/ {plan.durationDays} days</span>
                    </div>
                    <p className="mt-1 text-[12px] text-[#24292F] tabular-nums">
                      {formatInr(gst.totalInr)} incl. {plan.taxRate}% GST
                    </p>
                    <div className="mt-4 space-y-2 border-t border-black/[0.08] pt-4 text-[13px] text-[#262626]">
                      <p className="flex items-start gap-2">
                        <Check className="h-4 w-4 text-[#2667FF] shrink-0 mt-0.5" />
                        <span>{plan.accessRules}</span>
                      </p>
                      <p className="flex items-start gap-2">
                        <Check className="h-4 w-4 text-[#2667FF] shrink-0 mt-0.5" />
                        <span>{plan.addons}</span>
                      </p>
                    </div>
                  </div>
                  <Link
                    href={`/locations?plan=${encodeURIComponent(plan.name)}#trial`}
                    className={`mt-6 inline-flex h-10 w-full items-center justify-center rounded-[12px] text-[14px] font-medium ${
                      featured ? 'mainline-btn-primary' : 'mainline-btn-outline'
                    }`}
                  >
                    Select {plan.planType.toLowerCase()} plan
                  </Link>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 03. Free Fitness Calculators Spotlight */}
      <section className="border-t border-black/[0.08] py-16 md:py-24 bg-[#FAFAFA]">
        <div className="mx-auto max-w-[1146px] px-4 sm:px-6">
          <div className="mainline-surface rounded-[16px] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6">
              <p className="text-[13px] font-medium text-[#0550AE]">03. Free Training Tools</p>
              <h2 className="mt-1.5 text-[26px] sm:text-[30px] font-bold leading-[1.2] tracking-[-0.02em] text-black">
                Calculate your BMI, daily calories, macros, and 1-rep max.
              </h2>
              <p className="mt-3 text-[14px] leading-[1.6] text-[#262626]">
                Dial in your nutrition and training loads before stepping onto the floor. Built with
                South Asian BMI cutoffs, Mifflin-St Jeor calorie equations, and Epley strength zones.
              </p>
              <Link
                href="/calculators"
                className="mt-6 mainline-btn-primary inline-flex h-11 items-center justify-center gap-2 rounded-[12px] px-5 text-[15px] font-medium"
              >
                <Calculator className="h-4 w-4" />
                Open fitness calculators
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <Link
                href="/calculators"
                className="rounded-[14px] border border-black/[0.08] bg-[#FAFAFA] hover:border-[#2667FF] transition-colors p-4"
              >
                <Scale className="h-5 w-5 text-[#2667FF]" />
                <p className="font-display mt-3 text-[16px] font-semibold text-black">
                  BMI &amp; Ideal Weight
                </p>
                <p className="mt-1 text-[12px] text-[#737373]">
                  Metric &amp; Imperial with ICMR healthy bands.
                </p>
              </Link>
              <Link
                href="/calculators"
                className="rounded-[14px] border border-black/[0.08] bg-[#FAFAFA] hover:border-[#2667FF] transition-colors p-4"
              >
                <Flame className="h-5 w-5 text-[#2667FF]" />
                <p className="font-display mt-3 text-[16px] font-semibold text-black">
                  Calories &amp; Macros
                </p>
                <p className="mt-1 text-[12px] text-[#737373]">
                  Fat loss, maintain, or lean bulk protein targets.
                </p>
              </Link>
              <Link
                href="/calculators"
                className="rounded-[14px] border border-black/[0.08] bg-[#FAFAFA] hover:border-[#2667FF] transition-colors p-4"
              >
                <Dumbbell className="h-5 w-5 text-[#2667FF]" />
                <p className="font-display mt-3 text-[16px] font-semibold text-black">
                  1RM Strength Zones
                </p>
                <p className="mt-1 text-[12px] text-[#737373]">
                  Plate-rounded working weights for every rep range.
                </p>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 04. Member Stories & Final Trial CTA */}
      <section className="border-t border-black/[0.08] py-16 md:py-24 bg-white">
        <div className="mx-auto max-w-[1146px] px-4 sm:px-6">
          <p className="text-[13px] font-medium text-[#0550AE]">04. Member Results</p>
          <h2 className="mt-1.5 text-[26px] sm:text-[30px] font-bold leading-[1.2] tracking-[-0.02em] text-black">
            Measured progress from {tenant.name} members.
          </h2>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
            {MEMBER_STORIES.map((story) => (
              <article
                key={story.name}
                className="mainline-surface rounded-[16px] p-6 flex flex-col justify-between"
              >
                <div>
                  <p className="text-[13px] font-semibold text-[#0550AE]">{story.outcome}</p>
                  <p className="mt-3 text-[14px] leading-[1.6] text-[#262626]">
                    &ldquo;{story.quote}&rdquo;
                  </p>
                </div>
                <div className="mt-5 border-t border-black/[0.08] pt-3">
                  <p className="text-[14px] font-semibold text-black">{story.name}</p>
                  <p className="text-[12px] text-[#737373]">{story.role}</p>
                </div>
              </article>
            ))}
          </div>

          <div className="mt-12 mainline-featured-card rounded-[16px] p-8 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <h2 className="font-display text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-white">
                Experience {tenant.name} with a complimentary studio trial.
              </h2>
              <p className="mt-2 text-[14px] text-white/85 max-w-[56ch]">
                Includes full floor access, a guided walkthrough of your nearest studio, and a
                baseline InBody 570 scan.
              </p>
            </div>
            <Link
              href="/locations#trial"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-[12px] bg-white px-5 text-[15px] font-medium text-[#0550AE] hover:bg-white/95 transition-colors whitespace-nowrap shrink-0"
            >
              Book free trial
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
