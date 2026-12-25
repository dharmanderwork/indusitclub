import type { Metadata } from 'next';
import { getPublicSiteData } from '@/src/db/queries.ts';
import { resolveSiteBaseUrl } from '@/src/lib/client-config.ts';
import { SiteShell } from '@/components/SiteShell';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { tenant } = await getPublicSiteData();
  const baseUrl = resolveSiteBaseUrl(tenant.domain);
  const title = `Privacy Policy`;
  const description = `How ${tenant.name} collects, uses, and protects your personal contact details, membership records, and portal data.`;

  return {
    title,
    description,
    alternates: { canonical: `${baseUrl}/privacy-policy` },
  };
}

export default async function PrivacyPolicyPage() {
  const { tenant, branches } = await getPublicSiteData();
  const primaryPhone = branches[0]?.phone ?? '+91 80 4128 9001';

  return (
    <SiteShell tenant={tenant}>
      <section className="mx-auto max-w-[820px] px-4 sm:px-6 pt-12 md:pt-16 pb-20">
        <p className="text-[13px] font-medium text-[#F5B800]">Legal</p>
        <h1 className="site-display mt-1.5 text-[42px] sm:text-[52px] font-bold leading-none text-[#F5F5F4]">
          Privacy Policy
        </h1>
        <p className="mt-3 text-[13px] text-[#8C8C94]">Last updated: December 2026</p>

        <div className="mt-10 space-y-8 text-[15px] leading-[1.68] text-[#B3B3B8]">
          <div>
            <h2 className="text-[18px] font-semibold text-[#F5F5F4]">1. Information We Collect</h2>
            <p className="mt-2">
              When you book a trial pass, purchase a membership, or sign in to the {tenant.name}{' '}
              Member Portal, we collect your name, phone number, email address, preferred branch,
              attendance timestamps, and GST billing details.
            </p>
          </div>
          <div>
            <h2 className="text-[18px] font-semibold text-[#F5F5F4]">2. How We Use Your Data</h2>
            <p className="mt-2">
              We use your information to confirm studio trials, manage active memberships and PT
              sessions, generate sequential GST invoices, enable QR check-in, and share important
              schedule updates.
            </p>
          </div>
          <div>
            <h2 className="text-[18px] font-semibold text-[#F5F5F4]">3. Data Protection &amp; Sharing</h2>
            <p className="mt-2">
              We never sell member data to third parties. Access inside our studio system is
              strictly role-based so sensitive billing or assessment records are visible only to
              authorized staff.
            </p>
          </div>
          <div>
            <h2 className="text-[18px] font-semibold text-[#F5F5F4]">4. Your Rights &amp; Contact</h2>
            <p className="mt-2">
              You may request updates or deletion of your account information by visiting your home
              studio front desk or calling{' '}
              <span className="text-[#F5F5F4] tabular-nums">{primaryPhone}</span>.
            </p>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
