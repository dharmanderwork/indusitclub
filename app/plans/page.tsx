import type { Metadata } from 'next';
import { getPublicSiteData } from '@/src/db/queries.ts';
import { resolveSiteBaseUrl, safeJsonLd } from '@/src/lib/client-config.ts';
import { SiteShell } from '@/components/SiteShell';
import { PlansDirectory } from '@/components/PlansDirectory';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { tenant } = await getPublicSiteData();
  const baseUrl = resolveSiteBaseUrl(tenant.domain);
  const title = `Membership Plans & Personal Training Pricing`;
  const description = `Compare transparent INR gym memberships, all-branch access passes, 18% GST tax invoices, and 1-on-1 personal training packs at ${tenant.name}.`;
  return {
    title,
    description,
    alternates: { canonical: `${baseUrl}/plans` },
    openGraph: { title: `${title} | ${tenant.name}`, description, url: `${baseUrl}/plans` },
  };
}

export default async function PlansPage() {
  const { tenant, plans, ptPackages } = await getPublicSiteData();

  const faqs = [
    {
      q: 'Can I access multiple studios with my membership?',
      a: `Yes. All Quarterly, Half-Yearly, and Annual memberships include All-Branch Access across every ${tenant.name} studio with a single digital QR pass.`,
    },
    {
      q: 'Can I freeze my membership when travelling?',
      a: 'Yes. Members on quarterly or longer plans can freeze their membership for travel or medical breaks, and your end date automatically extends by the exact frozen days.',
    },
    {
      q: 'Do you issue GST tax invoices for corporate wellness reimbursement?',
      a: `Every membership and personal training payment generates a sequential GST tax invoice (with CGST 9% + SGST 9% breakup and GSTIN ${tenant.gstNumber}) downloadable from your Member Portal.`,
    },
    {
      q: 'Is an InBody body-composition scan included?',
      a: 'Yes. Complimentary studio trials include a baseline InBody scan, and active members receive quarterly follow-up scans to track muscle gain and fat loss.',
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
      <section className="mx-auto max-w-[1146px] px-4 sm:px-6 pt-12 md:pt-16 pb-16 md:pb-24">
        <div className="max-w-2xl mb-12">
          <p className="text-[13px] font-medium text-[#0550AE]">
            Memberships · {tenant.websiteOfferBanner}
          </p>
          <h1 className="font-display mt-2 text-[30px] sm:text-[38px] font-semibold leading-[1.24] tracking-[-0.028em] text-black [text-wrap:balance]">
            Transparent memberships built around how you train.
          </h1>
          <p className="mt-3 text-[16px] leading-[1.58] text-[#262626]">
            Flexible monthly passes, multi-studio all-access memberships, and dedicated personal
            training packs with instant GST receipts in your Member Portal.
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
