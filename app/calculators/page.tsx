import type { Metadata } from 'next';
import { getPublicSiteData } from '@/src/db/queries.ts';
import { resolveSiteBaseUrl, safeJsonLd } from '@/src/lib/client-config.ts';
import { SiteShell } from '@/components/SiteShell';
import { FitnessCalculators } from '@/components/FitnessCalculators';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { tenant } = await getPublicSiteData();
  const baseUrl = resolveSiteBaseUrl(tenant.domain);
  const title = `BMI, Calorie, Macro & 1RM Strength Calculators`;
  const description = `Use ${tenant.name}'s free dark-mode fitness calculators for South Asian BMI, daily BMR/TDEE calories & macros, and 1-rep max strength load zones.`;

  return {
    title,
    description,
    alternates: { canonical: `${baseUrl}/calculators` },
    openGraph: {
      type: 'website',
      title: `${title} | ${tenant.name}`,
      description,
      url: `${baseUrl}/calculators`,
    },
  };
}

export default async function CalculatorsPage() {
  const { tenant } = await getPublicSiteData();
  const baseUrl = resolveSiteBaseUrl(tenant.domain);

  const appJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: `${tenant.name} Fitness Calculators`,
    url: `${baseUrl}/calculators`,
    applicationCategory: 'HealthApplication',
    operatingSystem: 'All',
    description:
      'Interactive BMI & Ideal Weight, Daily Calorie (BMR/TDEE) & Macro Split, and 1-Rep Max (1RM) Strength Zone calculators.',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
  };

  return (
    <SiteShell tenant={tenant}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(appJsonLd) }}
      />
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 pt-12 md:pt-16 pb-16 md:pb-24">
        <div className="max-w-2xl mb-10">
          <p className="text-[13px] font-medium text-[#F5B800]">Free Training Tools</p>
          <h1 className="site-display mt-1.5 text-[44px] sm:text-[56px] font-bold leading-[0.98] text-[#F5F5F4] [text-wrap:balance]">
            Fitness &amp; Strength Calculators.
          </h1>
          <p className="mt-3 text-[16px] leading-[1.58] text-[#B3B3B8]">
            Calculate BMI, daily calories &amp; protein macros, and plate-rounded 1RM loads in
            seconds.
          </p>
        </div>

        <FitnessCalculators tenantName={tenant.name} />
      </section>
    </SiteShell>
  );
}
