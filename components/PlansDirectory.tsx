'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import type { MembershipPlanRecord, PtPackageRecord } from '@/lib/types';
import { calculateGstInvoice, formatInr } from '@/lib/gym-rules';

interface PlansDirectoryProps {
  tenantName: string;
  plans: MembershipPlanRecord[];
  ptPackages: PtPackageRecord[];
  faqs: { q: string; a: string }[];
}

export function PlansDirectory({
  tenantName,
  plans,
  ptPackages,
  faqs,
}: PlansDirectoryProps) {
  const [branchFilter, setBranchFilter] = useState<'all' | 'All Branches' | 'Home Branch'>('all');

  const visiblePlans = plans.filter((p) => {
    if (branchFilter === 'all') return true;
    return p.branchScope === branchFilter;
  });

  return (
    <div className="space-y-16">
      {/* Membership Plans (live from PostgreSQL DB) */}
      <section>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-[13px] font-medium text-[#F5B800]">01. Gym Memberships</p>
            <h2 className="site-display mt-1 text-[34px] sm:text-[42px] font-bold leading-[1.04] text-[#F5F5F4]">
              Choose Your Access Plan
            </h2>
          </div>

          <div
            role="group"
            aria-label="Filter plans by studio access"
            className="inline-flex items-center gap-1 rounded-[10px] bg-[#141418] border border-white/[0.09] p-1 self-start md:self-auto"
          >
            {(['all', 'All Branches', 'Home Branch'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setBranchFilter(option)}
                className={`rounded-[8px] px-3.5 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  branchFilter === option
                    ? 'bg-[#F5B800] text-[#09090B]'
                    : 'text-[#A3A3AA] hover:text-white'
                }`}
              >
                {option === 'all' ? 'All plans' : option}
              </button>
            ))}
          </div>
        </div>

        {visiblePlans.length === 0 ? (
          <div className="mt-8 site-card rounded-[14px] p-8 text-center">
            <p className="text-[15px] text-[#C4C4C9]">No plans match the selected filter.</p>
            <button
              type="button"
              onClick={() => setBranchFilter('all')}
              className="mt-4 site-outline-btn h-10 rounded-[10px] px-4 text-[13px]"
            >
              Show all plans
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {visiblePlans.map((plan) => {
              const gst = calculateGstInvoice({
                subtotalInr: plan.priceInr + plan.joiningFeeInr,
                gstRate: plan.taxRate,
              });
              const featured = plan.planType === 'Quarterly';
              return (
                <article
                  key={plan.id}
                  className={`flex flex-col justify-between rounded-[14px] p-6 ${
                    featured ? 'site-featured-gold' : 'site-card site-card-hover'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between text-[12px] text-[#A3A3AA]">
                      <span className={featured ? 'text-[#F5B800] font-medium' : ''}>
                        {plan.planType}
                      </span>
                      <span>{plan.branchScope}</span>
                    </div>
                    <h3 className="site-display mt-2 text-[26px] font-bold leading-[1.06] text-[#F5F5F4]">
                      {plan.name}
                    </h3>
                    <div className="mt-4 flex items-baseline gap-1.5">
                      <span className="site-display text-[38px] font-bold leading-none text-[#F5F5F4] tabular-nums">
                        {formatInr(plan.priceInr)}
                      </span>
                      <span className="text-[12px] text-[#8C8C94]">/ {plan.durationDays} days</span>
                    </div>
                    <p className="mt-1.5 text-[12px] text-[#A3A3AA] tabular-nums">
                      {plan.joiningFeeInr > 0
                        ? `+ ${formatInr(plan.joiningFeeInr)} joining · `
                        : 'Zero joining fee · '}
                      {formatInr(gst.totalInr)} incl. {plan.taxRate}% GST
                    </p>

                    <div className="mt-5 space-y-2.5 border-t border-white/[0.08] pt-4 text-[13px] text-[#C4C4C9]">
                      <p className="flex items-start gap-2">
                        <Check className="h-4 w-4 text-[#F5B800] shrink-0 mt-0.5" />
                        <span>{plan.accessRules}</span>
                      </p>
                      {plan.addons
                        .split(',')
                        .map((a) => a.trim())
                        .filter(Boolean)
                        .map((addon) => (
                          <p key={addon} className="flex items-start gap-2">
                            <Check className="h-4 w-4 text-[#F5B800] shrink-0 mt-0.5" />
                            <span>{addon}</span>
                          </p>
                        ))}
                    </div>
                  </div>

                  <Link
                    href={`/contact?plan=${encodeURIComponent(plan.name)}#trial`}
                    className={`mt-6 inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-[10px] text-[14px] whitespace-nowrap ${
                      featured ? 'site-gold-btn' : 'site-outline-btn'
                    }`}
                  >
                    Start {plan.planType}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Personal Training Packs (live from DB) */}
      {ptPackages.length > 0 && (
        <section className="border-t border-white/[0.08] pt-14">
          <p className="text-[13px] font-medium text-[#F5B800]">02. Personal Training</p>
          <h2 className="site-display mt-1 text-[34px] sm:text-[42px] font-bold leading-[1.04] text-[#F5F5F4]">
            1-on-1 Coaching Packs
          </h2>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-5">
            {ptPackages.map((pack) => {
              const perSession = Math.round(pack.priceInr / Math.max(1, pack.sessionsCount));
              return (
                <article
                  key={pack.id}
                  className="site-card site-card-hover rounded-[14px] p-6 flex flex-col justify-between"
                >
                  <div>
                    <p className="text-[12px] text-[#8C8C94] tabular-nums">
                      {pack.sessionsCount} sessions · Valid {pack.validityDays} days
                    </p>
                    <h3 className="site-display mt-2 text-[26px] font-bold text-[#F5F5F4]">
                      {pack.name}
                    </h3>
                    <p className="site-display mt-3 text-[36px] font-bold leading-none text-[#F5B800] tabular-nums">
                      {formatInr(pack.priceInr)}
                    </p>
                    <p className="mt-1.5 text-[13px] text-[#A3A3AA] tabular-nums">
                      {formatInr(perSession)} / session · {pack.trainerName}
                    </p>
                  </div>
                  <Link
                    href="/contact?plan=Personal+Training+Assessment#trial"
                    className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-[10px] site-outline-btn text-[14px]"
                  >
                    Book PT Assessment
                  </Link>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* FAQs */}
      <section className="border-t border-white/[0.08] pt-14">
        <p className="text-[13px] font-medium text-[#F5B800]">03. FAQs</p>
        <h2 className="site-display mt-1 text-[34px] sm:text-[42px] font-bold leading-[1.04] text-[#F5F5F4]">
          Membership Questions
        </h2>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4">
          {faqs.map((item) => (
            <article key={item.q} className="site-card rounded-[14px] p-6">
              <h3 className="text-[16px] font-semibold text-[#F5F5F4]">{item.q}</h3>
              <p className="mt-2 text-[14px] leading-[1.58] text-[#A3A3AA]">{item.a}</p>
            </article>
          ))}
        </div>
      </section>

      <div className="site-featured-gold rounded-[16px] p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div>
          <h2 className="site-display text-[30px] font-bold text-[#F5F5F4]">
            Try {tenantName} First
          </h2>
          <p className="mt-1 text-[14px] text-[#C4C4C9]">
            Not sure which plan fits? Experience a complimentary session before deciding.
          </p>
        </div>
        <Link
          href="/contact#trial"
          className="site-gold-btn inline-flex h-11 items-center justify-center gap-2 rounded-[10px] px-6 text-[14px] whitespace-nowrap shrink-0"
        >
          Book Free Trial
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
