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
  const title = `Contact & Book Free Trial`;
  const description = `Contact ${tenant.name} across ${branches.length} ${city} studios. Check addresses, timings, phone numbers, and reserve a complimentary gym trial pass.`;

  return {
    title,
    description,
    alternates: { canonical: `${baseUrl}/contact` },
    openGraph: {
      type: 'website',
      title: `${title} | ${tenant.name}`,
      description,
      url: `${baseUrl}/contact`,
    },
  };
}

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ branch?: string; plan?: string }>;
}) {
  const [params, { tenant, branches, plans }] = await Promise.all([
    searchParams,
    getPublicSiteData(),
  ]);
  const baseUrl = resolveSiteBaseUrl(tenant.domain);

  const contactJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ContactPage',
    name: `Contact ${tenant.name}`,
    url: `${baseUrl}/contact`,
    mainEntity: branches.map((b) => ({
      '@type': 'ExerciseGym',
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
        dangerouslySetInnerHTML={{ __html: safeJsonLd(contactJsonLd) }}
      />

      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 pt-12 md:pt-16 pb-14">
        <div className="max-w-2xl mb-10">
          <p className="text-[13px] font-medium text-[#F5B800]">Contact &amp; Studios</p>
          <h1 className="site-display mt-1.5 text-[44px] sm:text-[56px] font-bold leading-[0.98] text-[#F5F5F4] [text-wrap:balance]">
            Visit {tenant.name}.
          </h1>
          <p className="mt-3 text-[16px] leading-[1.58] text-[#B3B3B8]">
            Walk in during operating hours or book your complimentary trial session online.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {branches.map((branch) => (
            <article
              key={branch.id}
              className="site-card site-card-hover rounded-[14px] p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-[12px] text-[#8C8C94]">
                  <span className="font-mono text-[#F5B800] tabular-nums">{branch.code}</span>
                  <span>{branch.status}</span>
                </div>
                <h2 className="site-display mt-2 text-[26px] font-bold text-[#F5F5F4]">
                  {branch.name}
                </h2>
                <div className="mt-4 space-y-2.5 text-[13px] text-[#C4C4C9]">
                  <p className="flex items-start gap-2.5">
                    <MapPin className="h-4 w-4 text-[#F5B800] shrink-0 mt-0.5" />
                    <span>
                      {branch.address}, {branch.city}
                    </span>
                  </p>
                  <p className="flex items-center gap-2.5">
                    <Clock className="h-4 w-4 text-[#F5B800] shrink-0" />
                    <span>{branch.timings}</span>
                  </p>
                  <p className="flex items-center gap-2.5">
                    <Phone className="h-4 w-4 text-[#F5B800] shrink-0" />
                    <span className="tabular-nums">{branch.phone}</span>
                  </p>
                </div>
              </div>
              <p className="mt-5 border-t border-white/[0.08] pt-3 text-[12px] text-[#8C8C94]">
                Holidays: {branch.holidays}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Trial & Enquiry Form (wired directly to /api/public/enquiries) */}
      <section id="trial" className="border-t border-white/[0.08] bg-[#0D0D10] py-16 md:py-22">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5">
            <p className="text-[13px] font-medium text-[#F5B800]">Free Trial Pass</p>
            <h2 className="site-display mt-1.5 text-[38px] sm:text-[46px] font-bold leading-[1.02] text-[#F5F5F4]">
              Book Your Session
            </h2>
            <p className="mt-3 text-[15px] leading-[1.6] text-[#B3B3B8]">
              Submit your details and our desk will confirm your preferred studio slot quickly.
            </p>

            <ul className="mt-6 space-y-2.5 text-[14px] text-[#E4E4E7]">
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-[#F5B800] shrink-0" />
                <span>Weight lifting floor &amp; CrossFit turf access</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-[#F5B800] shrink-0" />
                <span>Guided tour of our open-roof terrace</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-[#F5B800] shrink-0" />
                <span>Quick goal chat with a certified coach</span>
              </li>
            </ul>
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
      </section>
    </SiteShell>
  );
}
