import type { Metadata } from 'next';
import { getPublicSiteData } from '@/src/db/queries.ts';
import { resolveSiteBaseUrl, safeJsonLd } from '@/src/lib/client-config.ts';
import { SiteShell } from '@/components/SiteShell';
import { PlansDirectory } from '@/components/PlansDirectory';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { tenant } = await getPublicSiteData();
  const baseUrl = resolveSiteBaseUrl(tenant.domain);
  const title = `Membership Plans & PT Pricing`;
  const description = `Compare transparent gym memberships, all-branch access, 18% GST tax invoices, and 1-on-1 personal training packs at ${tenant.name}.`;

  return {
    title,
    description,
    alternates: { canonical: `${baseUrl}/membership` },
    openGraph: {
      type: 'website',
      title: `${title} | ${tenant.name}`,
      description,
      url: `${baseUrl}/membership`,
    },
  };
}

export default async function MembershipPage() {
  const { tenant, plans, ptPackages } = await getPublicSiteData();

  const faqs = [
    {
      q: 'Can I train at multiple branches?',
      a: `Yes. Quarterly, Half-Yearly, and Annual All-Branch memberships include access across every ${tenant.name} studio with one QR pass.`,
    },
    {
      q: 'Can I freeze my membership while travelling?',
      a: 'Yes. Members on quarterly or longer plans can freeze for travel or medical breaks, extending the expiry date by the exact frozen days.',
    },
    {
      q: 'Do you provide GST tax invoices?',
      a: `Every membership and PT payment includes a sequential GST invoice (GSTIN ${tenant.gstNumber}) inside your Member Portal.`,
    },
    {
      q: 'Are rooftop Yoga & Zumba sessions included?',
      a: 'Yes. Active gym members can join scheduled open-roof Yoga and Zumba sessions and access both strength and cardio floors.',
    },
  ];

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  };

  return (
    <SiteShell tenant={tenant}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(faqJsonLd) }}
      />
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 pt-12 md:pt-16 pb-16 md:pb-24">
        <div className="max-w-2xl mb-12">
          <p className="text-[13px] font-medium text-[#F5B800]">
            Memberships · {tenant.websiteOfferBanner}
          </p>
          <h1 className="site-display mt-1.5 text-[44px] sm:text-[56px] font-bold leading-[0.98] text-[#F5F5F4] [text-wrap:balance]">
            Simple Pricing. Full Floor Access.
          </h1>
          <p className="mt-3 text-[16px] leading-[1.58] text-[#B3B3B8]">
            Live membership plans and personal training packages synced directly from our studio
            system.
          </p>
        </div>

        <PlansDirectory
          tenantName={tenant.name}
          plans={plans}
          ptPackages={ptPackages}
          faqs={faqs}
        />
      </section>
    </SiteShell>
  );
}
