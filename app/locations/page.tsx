import type { Metadata } from 'next';
import { Check, Clock, MapPin, Phone } from 'lucide-react';
import { getPublicSiteData } from '@/src/db/queries.ts';
import { resolveSiteBaseUrl, safeJsonLd } from '@/src/lib/client-config.ts';
import { SiteShell } from '@/components/SiteShell';
import { FreeTrialForm } from '@/components/FreeTrialForm';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { tenant, branches } = await getPublicSiteData();
  const city = branches[0]?.city ?? 'Bengaluru';
  const baseUrl = resolveSiteBaseUrl(tenant.domain);
  const title = `Studio Locations & Free Trial Booking`;
  const description = `Visit ${tenant.name} across ${branches.length} ${city} locations. View studio addresses, opening hours, phone numbers, and book a complimentary day pass.`;
  return {
    title,
    description,
    alternates: { canonical: `${baseUrl}/locations` },
    openGraph: { title: `${title} | ${tenant.name}`, description, url: `${baseUrl}/locations` },
  };
}

export default async function LocationsPage({
  searchParams,
}: {
  searchParams: Promise<{ branch?: string; plan?: string }>;
}) {
  const [params, { tenant, branches, plans }] = await Promise.all([
    searchParams,
    getPublicSiteData(),
  ]);
  const baseUrl = resolveSiteBaseUrl(tenant.domain);

  const locationsJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `${tenant.name} Studio Locations`,
    itemListElement: branches.map((b, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      item: {
        '@type': 'ExerciseGym',
        name: `${tenant.name} — ${b.name}`,
        url: `${baseUrl}/locations`,
        telephone: b.phone,
        openingHours: b.timings,
        address: {
          '@type': 'PostalAddress',
          streetAddress: b.address,
          addressLocality: b.city,
          addressCountry: 'IN',
        },
      },
    })),
  };

  return (
    <SiteShell tenant={tenant}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(locationsJsonLd) }}
      />
      <section className="mx-auto max-w-[1146px] px-4 sm:px-6 pt-12 md:pt-16 pb-16">
        <div className="max-w-2xl mb-10">
          <p className="text-[13px] font-medium text-[#0550AE]">Studios &amp; Contact</p>
          <h1 className="font-display mt-2 text-[30px] sm:text-[38px] font-semibold leading-[1.24] tracking-[-0.028em] text-black [text-wrap:balance]">
            Visit a {tenant.name} studio near you.
          </h1>
          <p className="mt-3 text-[16px] leading-[1.58] text-[#262626]">
            All studios are equipped with calibrated racks, conditioning turf, lockers, steam &amp;
            sauna, and touchless QR check-in.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {branches.map((branch) => (
            <article key={branch.id} className="mainline-surface rounded-[16px] p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-[12px] text-[#737373]">
                  <span className="font-mono tabular-nums">{branch.code}</span>
                  <span>{branch.status} · Capacity {branch.capacity}</span>
                </div>
                <h2 className="font-display mt-2 text-[20px] font-semibold tracking-[-0.025em] text-black">
                  {branch.name}
                </h2>
                <div className="mt-4 space-y-2.5 text-[13px] text-[#262626]">
                  <p className="flex items-start gap-2">
                    <MapPin className="h-4 w-4 text-[#2667FF] shrink-0 mt-0.5" />
                    <span>
                      {branch.address}, {branch.city}
                    </span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-[#2667FF] shrink-0" />
                    <span>{branch.timings}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-[#2667FF] shrink-0" />
                    <span className="tabular-nums">{branch.phone}</span>
                  </p>
                </div>
              </div>
              <p className="mt-5 border-t border-black/[0.08] pt-3 text-[12px] text-[#737373]">
                Public holidays: {branch.holidays}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Free Trial Booking Form */}
      <section
        id="trial"
        className="border-t border-black/[0.08] py-16 md:py-24 bg-[#FAFAFA]"
      >
        <div className="mx-auto max-w-[1146px] px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5">
              <p className="text-[13px] font-medium text-[#0550AE]">Complimentary Trial Pass</p>
              <h2 className="mt-1.5 text-[26px] sm:text-[30px] font-bold leading-[1.2] tracking-[-0.02em] text-black">
                Book a free day pass or coach walkthrough.
              </h2>
              <p className="mt-3 text-[14px] leading-[1.58] text-[#262626]">
                Reserve your studio visit online and our front-desk team will confirm your session
                slot at your preferred {tenant.name} location.
              </p>

              <div className="mt-6 space-y-2.5 text-[13px] text-[#24292F]">
                <p className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#2667FF]" />
                  <span>Full strength &amp; conditioning floor access</span>
                </p>
                <p className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#2667FF]" />
                  <span>Baseline InBody 570 body-composition scan</span>
                </p>
                <p className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#2667FF]" />
                  <span>15-minute goal assessment with a certified coach</span>
                </p>
              </div>
            </div>

            <div className="lg:col-span-7">
              <FreeTrialForm
                tenantName={tenant.name}
                branches={branches}
                plans={plans}
                defaultBranch={params.branch}
                defaultPlan={params.plan}
              />
            </div>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
