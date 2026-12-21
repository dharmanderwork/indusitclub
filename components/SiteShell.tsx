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

const NAV_LINKS = [
  { href: '/programs', label: 'Programs' },
  { href: '/plans', label: 'Plans' },
  { href: '/trainers', label: 'Trainers' },
  { href: '/calculators', label: 'Calculators' },
  { href: '/locations', label: 'Locations' },
];

export function SiteShell({ tenant, children }: SiteShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-white text-black flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/92 backdrop-blur-md border-b border-black/[0.08]">
        <div className="mx-auto flex h-[60px] md:h-16 max-w-[1146px] items-center justify-between gap-8 px-4 sm:px-6">
          <Link
            href="/"
            className="font-display text-[20px] font-semibold tracking-[-0.025em] text-black whitespace-nowrap shrink-0"
          >
            {tenant.name}
          </Link>

          <nav
            aria-label="Primary website navigation"
            className="hidden md:flex items-center gap-7 text-[14px] font-medium text-[#24292F]"
          >
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`transition-colors duration-150 whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-[#2667FF] font-semibold'
                      : 'text-[#24292F] hover:text-black hover:underline underline-offset-4'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/portal"
              className="mainline-btn-primary inline-flex h-10 items-center justify-center gap-1.5 rounded-[12px] px-4 text-[14px] font-medium whitespace-nowrap shrink-0"
            >
              Member Login
              <ArrowRight className="h-4 w-4" />
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-[12px] mainline-btn-outline"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile website navigation"
            className="md:hidden border-t border-black/[0.08] bg-white px-4 py-3 space-y-1"
          >
            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className={`block rounded-[10px] px-3 py-2.5 text-[15px] font-medium ${
                pathname === '/' ? 'bg-[#2667FF]/10 text-[#2667FF]' : 'text-[#24292F]'
              }`}
            >
              Home
            </Link>
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`block rounded-[10px] px-3 py-2.5 text-[15px] font-medium ${
                    active ? 'bg-[#2667FF]/10 text-[#2667FF]' : 'text-[#24292F]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/locations#trial"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-2 flex h-11 w-full items-center justify-center rounded-[12px] mainline-btn-outline text-[14px] font-medium"
            >
              Book free trial
            </Link>
          </nav>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Clean Editorial Gym Footer */}
      <footer className="border-t border-black/[0.08] bg-[#FAFAFA] py-12">
        <div className="mx-auto max-w-[1146px] px-4 sm:px-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-black/[0.08]">
            <div className="md:col-span-5">
              <Link
                href="/"
                className="font-display text-[20px] font-semibold tracking-[-0.025em] text-black"
              >
                {tenant.name}
              </Link>
              <p className="mt-2.5 text-[14px] leading-[1.55] text-[#262626] max-w-[42ch]">
                {tenant.websiteHeroSubtitle}
              </p>
              <p className="mt-3 text-[12px] text-[#737373]">
                {tenant.domain} · GSTIN{' '}
                <span className="font-mono text-[#24292F]">{tenant.gstNumber}</span>
              </p>
            </div>

            <div className="md:col-span-4">
              <p className="text-[13px] font-semibold text-black">Explore {tenant.name}</p>
              <ul className="mt-3 grid grid-cols-2 gap-y-2 gap-x-4 text-[13px] text-[#24292F]">
                <li>
                  <Link href="/" className="hover:text-black hover:underline underline-offset-4">
                    Home
                  </Link>
                </li>
                <li>
                  <Link
                    href="/programs"
                    className="hover:text-black hover:underline underline-offset-4"
                  >
                    Programs &amp; Schedule
                  </Link>
                </li>
                <li>
                  <Link
                    href="/plans"
                    className="hover:text-black hover:underline underline-offset-4"
                  >
                    Membership Plans
                  </Link>
                </li>
                <li>
                  <Link
                    href="/trainers"
                    className="hover:text-black hover:underline underline-offset-4"
                  >
                    Trainers &amp; Care
                  </Link>
                </li>
                <li>
                  <Link
                    href="/calculators"
                    className="hover:text-black hover:underline underline-offset-4"
                  >
                    Fitness Calculators
                  </Link>
                </li>
                <li>
                  <Link
                    href="/locations"
                    className="hover:text-black hover:underline underline-offset-4"
                  >
                    Studios &amp; Trial
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3">
              <p className="text-[13px] font-semibold text-black">Members</p>
              <ul className="mt-3 space-y-2 text-[13px] text-[#24292F]">
                <li>
                  <Link
                    href="/portal"
                    className="font-medium text-[#0550AE] hover:underline underline-offset-4"
                  >
                    Member Portal &amp; QR Pass
                  </Link>
                </li>
                <li>
                  <Link
                    href="/locations#trial"
                    className="hover:text-black hover:underline underline-offset-4"
                  >
                    Book a Free Studio Trial
                  </Link>
                </li>
                <li>
                  <Link
                    href="/calculators"
                    className="hover:text-black hover:underline underline-offset-4"
                  >
                    BMI, Calorie &amp; 1RM Tools
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[12px] text-[#737373]">
            <p>
              © {new Date().getFullYear()} {tenant.name}. All rights reserved.
            </p>
            <div className="flex items-center gap-4">
              <Link href="/locations#trial" className="hover:text-black">
                Contact &amp; Support
              </Link>
              <span aria-hidden="true">·</span>
              <Link href="/portal?mode=admin" className="hover:text-black">
                Staff &amp; Super Admin
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
