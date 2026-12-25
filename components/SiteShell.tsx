'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, Menu, X } from 'lucide-react';
import type { TenantRecord } from '@/lib/types';

interface SiteShellProps {
  tenant: TenantRecord;
  children: React.ReactNode;
}

const HEADER_NAV_LINKS = [
  { href: '/about', label: 'About' },
  { href: '/membership', label: 'Membership' },
  { href: '/gallery', label: 'Gallery' },
  { href: '/trainers', label: 'Trainers' },
  { href: '/contact', label: 'Contact' },
];

export function SiteShell({ tenant, children }: SiteShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === '/membership' && (pathname === '/membership' || pathname === '/plans')) {
      return true;
    }
    if (href === '/contact' && (pathname === '/contact' || pathname === '/locations')) {
      return true;
    }
    return pathname === href;
  };

  return (
    <div className="site-theme min-h-screen flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#09090B]/92 backdrop-blur-md border-b border-white/[0.08]">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-4 sm:px-6">
          <Link
            href="/"
            className="site-display text-[26px] font-bold tracking-[0.02em] text-[#F5F5F4] hover:text-[#F5B800] transition-colors whitespace-nowrap shrink-0"
          >
            {tenant.name}
          </Link>

          <nav
            aria-label="Primary website navigation"
            className="hidden md:flex items-center gap-7 text-[14px] font-medium text-[#B3B3B8]"
          >
            {HEADER_NAV_LINKS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`py-1 transition-colors duration-150 whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-[#F5B800] border-b border-[#F5B800]'
                      : 'text-[#C4C4C9] hover:text-[#F5F5F4] hover:underline underline-offset-8 decoration-[#F5B800]/70'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/portal"
              className="site-gold-btn inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] px-4 text-[13px] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B800] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090B]"
            >
              Member Login
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-[10px] site-outline-btn"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile website navigation"
            className="md:hidden border-t border-white/[0.08] bg-[#0C0C0F] px-4 py-3 space-y-1"
          >
            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className={`block rounded-[10px] px-3 py-2.5 text-[15px] font-medium ${
                pathname === '/'
                  ? 'bg-[#F5B800]/12 text-[#F5B800]'
                  : 'text-[#D4D4D8] hover:text-white'
              }`}
            >
              Home
            </Link>
            {HEADER_NAV_LINKS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`block rounded-[10px] px-3 py-2.5 text-[15px] font-medium ${
                    active
                      ? 'bg-[#F5B800]/12 text-[#F5B800]'
                      : 'text-[#D4D4D8] hover:text-white'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/calculators"
              onClick={() => setMobileMenuOpen(false)}
              className={`block rounded-[10px] px-3 py-2.5 text-[15px] font-medium ${
                pathname === '/calculators'
                  ? 'bg-[#F5B800]/12 text-[#F5B800]'
                  : 'text-[#D4D4D8] hover:text-white'
              }`}
            >
              Calculators
            </Link>
            <Link
              href="/contact#trial"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-2 flex h-11 w-full items-center justify-center rounded-[10px] site-outline-btn text-[14px]"
            >
              Book Free Trial
            </Link>
          </nav>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Quiet Dark Editorial Footer (Privacy Policy & Terms strictly here only) */}
      <footer className="border-t border-white/[0.08] bg-[#0B0B0E] py-14">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-white/[0.08]">
            <div className="md:col-span-5">
              <Link
                href="/"
                className="site-display text-[28px] font-bold tracking-[0.02em] text-[#F5F5F4]"
              >
                {tenant.name}
              </Link>
              <p className="mt-3 text-[14px] leading-[1.6] text-[#A3A3AA] max-w-[40ch]">
                Strength floor, Cardio &amp; CrossFit turf, and open-roof Yoga &amp; Zumba led by
                certified coaches.
              </p>
              <p className="mt-3 text-[12px] text-[#8C8C94]">
                {tenant.domain} · GSTIN{' '}
                <span className="font-mono text-[#D4D4D8] tabular-nums">{tenant.gstNumber}</span>
              </p>
            </div>

            <div className="md:col-span-4">
              <p className="text-[13px] font-semibold text-[#F5F5F4]">Pages</p>
              <ul className="mt-3.5 grid grid-cols-2 gap-y-2.5 gap-x-4 text-[13px] text-[#A3A3AA]">
                <li>
                  <Link href="/" className="hover:text-[#F5B800] transition-colors">
                    Home
                  </Link>
                </li>
                <li>
                  <Link href="/about" className="hover:text-[#F5B800] transition-colors">
                    About
                  </Link>
                </li>
                <li>
                  <Link href="/membership" className="hover:text-[#F5B800] transition-colors">
                    Membership
                  </Link>
                </li>
                <li>
                  <Link href="/gallery" className="hover:text-[#F5B800] transition-colors">
                    Gallery
                  </Link>
                </li>
                <li>
                  <Link href="/trainers" className="hover:text-[#F5B800] transition-colors">
                    Trainers
                  </Link>
                </li>
                <li>
                  <Link href="/contact" className="hover:text-[#F5B800] transition-colors">
                    Contact
                  </Link>
                </li>
                <li>
                  <Link href="/calculators" className="hover:text-[#F5B800] transition-colors">
                    Calculators
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3">
              <p className="text-[13px] font-semibold text-[#F5F5F4]">Member Access</p>
              <ul className="mt-3.5 space-y-2.5 text-[13px] text-[#A3A3AA]">
                <li>
                  <Link
                    href="/portal"
                    className="font-medium text-[#F5B800] hover:text-[#FFD447] transition-colors"
                  >
                    Member Portal &amp; QR Pass
                  </Link>
                </li>
                <li>
                  <Link href="/contact#trial" className="hover:text-[#F5B800] transition-colors">
                    Book a Free Trial
                  </Link>
                </li>
                <li>
                  <Link href="/portal?mode=admin" className="hover:text-[#F5B800] transition-colors">
                    Staff Login
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[12px] text-[#8C8C94]">
            <p>
              © {new Date().getFullYear()} {tenant.name}. All rights reserved.
            </p>
            <div className="flex items-center gap-4">
              <Link href="/privacy-policy" className="hover:text-[#F5B800] transition-colors">
                Privacy Policy
              </Link>
              <span aria-hidden="true">·</span>
              <Link
                href="/terms-and-conditions"
                className="hover:text-[#F5B800] transition-colors"
              >
                Terms &amp; Conditions
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
