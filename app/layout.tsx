import type { Metadata } from 'next';
import { Barlow_Condensed, DM_Sans, Geist, Geist_Mono, Inter } from 'next/font/google';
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

const barlowCondensed = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-athletic',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-site-sans',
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
      const title = `${tenant.name} — Strength, CrossFit & Rooftop Yoga Gym`;
      const description = `Train at ${tenant.name} across ${branches.length} ${city} studios: weight lifting floor, cardio & CrossFit turf, rooftop Yoga & Zumba, and certified trainers led by Vipin Chauhan.`;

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
          images: [{ url: '/images/hero-gym.jpg', width: 1200, height: 675, alt: tenant.name }],
        },
        twitter: {
          card: 'summary_large_image',
          title,
          description,
          images: ['/images/hero-gym.jpg'],
        },
      };
    } catch {
      // Fall through to clean default metadata
    }
  }

  const fallbackUrl = resolveSiteBaseUrl('indusfitclub.com');
  const fallbackTitle = 'indusfitclub — Strength, CrossFit & Rooftop Yoga Gym';
  const fallbackDesc =
    'Premium gym led by ACE & Gold’s Gym certified founder Vipin Chauhan. Weight lifting floor, Cardio & CrossFit zone, rooftop Yoga & Zumba, and transparent memberships.';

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
      images: [{ url: '/images/hero-gym.jpg', width: 1200, height: 675, alt: 'indusfitclub gym floor' }],
    },
    twitter: {
      card: 'summary_large_image',
      title: fallbackTitle,
      description: fallbackDesc,
      images: ['/images/hero-gym.jpg'],
    },
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geist.variable} ${inter.variable} ${geistMono.variable} ${barlowCondensed.variable} ${dmSans.variable}`}
    >
      <body
        suppressHydrationWarning
        className="bg-white text-black font-sans antialiased selection:bg-[#F5B800]/25 selection:text-[#09090B]"
      >
        {children}
      </body>
    </html>
  );
}
