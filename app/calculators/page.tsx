import type { Metadata } from 'next';
import { getPublicSiteData } from '@/src/db/queries.ts';
import { resolveSiteBaseUrl, safeJsonLd } from '@/src/lib/client-config.ts';
import { SiteShell } from '@/components/SiteShell';
import { FitnessCalculators } from '@/components/FitnessCalculators';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { tenant } = await getPublicSiteData();
  const baseUrl = resolveSiteBaseUrl(tenant.domain);
  const title = `Free BMI, Calorie, Macro & 1RM Strength Calculators`;
  const description = `Use ${tenant.name}'s free fitness calculators to estimate BMI with South Asian cutoffs, daily BMR/TDEE calories & macros, and 1-rep max lifting zones.`;
  return {
    title,
    description,
    alternates: { canonical: `${baseUrl}/calculators` },
    openGraph: { title: `${title} | ${tenant.name}`, description, url: `${baseUrl}/calculators` },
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
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'INR',
    },
  };

  return (
    <SiteShell tenant={tenant}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(appJsonLd) }}
      />
      <section className="mx-auto max-w-[1146px] px-4 sm:px-6 pt-12 md:pt-16 pb-16 md:pb-24">
        <div className="max-w-2xl mb-10">
          <p className="text-[13px] font-medium text-[#0550AE]">Free Fitness Tools</p>
          <h1 className="font-display mt-2 text-[30px] sm:text-[38px] font-semibold leading-[1.24] tracking-[-0.028em] text-black [text-wrap:balance]">
            Fitness, Nutrition &amp; Strength Calculators.
          </h1>
          <p className="mt-3 text-[16px] leading-[1.58] text-[#262626]">
            Calculate your BMI, daily calorie and protein targets, and plate-rounded 1RM training
            loads in seconds.
          </p>
        </div>

        <FitnessCalculators tenantName={tenant.name} />
      </section>
    </SiteShell>
  );
}
