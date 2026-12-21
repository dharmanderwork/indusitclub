import type { Metadata } from 'next';
import { Geist, Geist_Mono, Inter } from 'next/font/google';
import { getPublicSiteData } from '@/src/db/queries.ts';
import { resolveSiteBaseUrl } from '@/src/lib/client-config.ts';
import './globals.css';

const geist = Geist({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-geist',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

const geistMono = Geist_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-geist-mono',
  display: 'swap',
});

export async function generateMetadata(): Promise<Metadata> {
  const isBuildOrNoDb =
    !process.env.SQL_HOST || process.env.NEXT_PHASE === 'phase-production-build';

  if (!isBuildOrNoDb) {
    try {
      const { tenant, branches } = await getPublicSiteData();
      const city = branches[0]?.city ?? 'Bengaluru';
      const baseUrl = resolveSiteBaseUrl(tenant.domain);
      const title = `${tenant.name} — Strength, Personal Training & Fitness Studios`;
      const description = `Join ${tenant.name} (${tenant.domain}) across ${branches.length} ${city} studios for barbell strength, 1-on-1 personal training, sports nutrition, and recovery.`;

      return {
        metadataBase: new URL(baseUrl),
        title: {
          default: title,
          template: `%s | ${tenant.name}`,
        },
        description,
        alternates: {
          canonical: baseUrl,
        },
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
    } catch {
      // Fall through to clean default metadata
    }
  }

  const fallbackUrl = resolveSiteBaseUrl('indusfitclub.com');
  const fallbackTitle = 'indusfitclub — Strength, Personal Training & Fitness Studios';
  const fallbackDesc =
    'Train across indusfitclub studios in Bengaluru with barbell strength floors, certified personal trainers, sports nutrition, and transparent INR memberships.';

  return {
    metadataBase: new URL(fallbackUrl),
    title: {
      default: fallbackTitle,
      template: '%s | indusfitclub',
    },
    description: fallbackDesc,
    openGraph: {
      type: 'website',
      siteName: 'indusfitclub',
      title: fallbackTitle,
      description: fallbackDesc,
      url: fallbackUrl,
    },
    twitter: {
      card: 'summary_large_image',
      title: fallbackTitle,
      description: fallbackDesc,
    },
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geist.variable} ${inter.variable} ${geistMono.variable}`}
    >
      <body
        suppressHydrationWarning
        className="bg-white text-black font-sans antialiased selection:bg-[#2667FF]/15 selection:text-[#0550AE]"
      >
        {children}
      </body>
    </html>
  );
}
