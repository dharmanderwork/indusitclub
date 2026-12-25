import type { Metadata } from 'next';
import { getPublicSiteData } from '@/src/db/queries.ts';
import { resolveSiteBaseUrl } from '@/src/lib/client-config.ts';
import { SiteShell } from '@/components/SiteShell';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { tenant } = await getPublicSiteData();
  const baseUrl = resolveSiteBaseUrl(tenant.domain);
  const title = `Terms & Conditions`;
  const description = `Membership terms, studio etiquette, freeze policies, personal training validity, and billing guidelines for ${tenant.name}.`;

  return {
    title,
    description,
    alternates: { canonical: `${baseUrl}/terms-and-conditions` },
  };
}

export default async function TermsPage() {
  const { tenant } = await getPublicSiteData();

  return (
    <SiteShell tenant={tenant}>
      <section className="mx-auto max-w-[820px] px-4 sm:px-6 pt-12 md:pt-16 pb-20">
        <p className="text-[13px] font-medium text-[#F5B800]">Legal</p>
        <h1 className="site-display mt-1.5 text-[42px] sm:text-[52px] font-bold leading-none text-[#F5F5F4]">
          Terms &amp; Conditions
        </h1>
        <p className="mt-3 text-[13px] text-[#8C8C94]">Last updated: December 2026</p>

        <div className="mt-10 space-y-8 text-[15px] leading-[1.68] text-[#B3B3B8]">
          <div>
            <h2 className="text-[18px] font-semibold text-[#F5F5F4]">1. Membership &amp; Access</h2>
            <p className="mt-2">
              Memberships at {tenant.name} are personal, non-transferable, and activated against
              valid photo identification. Floor entry requires scanning your digital QR pass at the
              desk or turnstile.
            </p>
          </div>
          <div>
            <h2 className="text-[18px] font-semibold text-[#F5F5F4]">2. Payments, GST &amp; Refunds</h2>
            <p className="mt-2">
              All membership and personal training fees are billed in INR with applicable GST
              (GSTIN <span className="font-mono text-[#F5F5F4] tabular-nums">{tenant.gstNumber}</span>).
              Approved refunds or waivers are recorded permanently in the studio billing ledger.
            </p>
          </div>
          <div>
            <h2 className="text-[18px] font-semibold text-[#F5F5F4]">3. Personal Training &amp; Rooftop Sessions</h2>
            <p className="mt-2">
              Personal training packages remain valid for the duration stated on your invoice.
              Open-roof Yoga and Zumba sessions operate weather permitting.
            </p>
          </div>
          <div>
            <h2 className="text-[18px] font-semibold text-[#F5F5F4]">4. Safety &amp; Studio Conduct</h2>
            <p className="mt-2">
              Please re-rack weights after use, wear clean indoor training shoes, and disclose any
              prior injuries or medical conditions to your coach before beginning high-intensity
              training.
            </p>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
