import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getPublicSiteData } from '@/src/db/queries.ts';
import { isDemoPreviewEnabled } from '@/src/lib/client-config.ts';
import { GymPortalApp } from '@/components/GymPortalApp';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  try {
    const { tenant } = await getPublicSiteData();
    return {
      title: 'Member Portal & Login',
      description: `Sign in to your ${tenant.name} member account to view your studio QR pass, book personal training, and download GST receipts.`,
      robots: { index: false, follow: false },
    };
  } catch {
    return {
      title: 'Member Portal & Login',
      robots: { index: false, follow: false },
    };
  }
}

export default async function PortalPage() {
  const { tenant } = await getPublicSiteData();

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-white flex items-center justify-center text-[14px] text-[#737373]">
          Loading {tenant.name} portal...
        </div>
      }
    >
      <GymPortalApp
        demoPreviewEnabled={isDemoPreviewEnabled()}
        configuredClient={{
          id: tenant.id,
          slug: tenant.slug,
          name: tenant.name,
          domain: tenant.domain,
        }}
      />
    </Suspense>
  );
}
