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
      {/* Membership Plans Section */}
      <section>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-[13px] font-medium text-[#0550AE]">01. Club Memberships</p>
            <h2 className="mt-1 text-[26px] sm:text-[30px] font-bold leading-[1.2] tracking-[-0.02em] text-black">
              Simple INR pricing with complete 18% GST transparency.
            </h2>
          </div>

          <div
            role="group"
            aria-label="Filter plans by studio access"
            className="inline-flex items-center gap-1 rounded-[12px] bg-[#F4F4F5] p-1 self-start md:self-auto"
          >
            {(['all', 'All Branches', 'Home Branch'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setBranchFilter(option)}
                className={`rounded-[8px] px-3 py-1.5 text-[13px] font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                  branchFilter === option
                    ? 'bg-white text-black shadow-xs'
                    : 'text-[#737373] hover:text-black'
                }`}
              >
                {option === 'all' ? 'All plans' : option}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {visiblePlans.map((plan) => {
            const gst = calculateGstInvoice({
              subtotalInr: plan.priceInr + plan.joiningFeeInr,
              gstRate: plan.taxRate,
            });
            const featured = plan.planType === 'Quarterly';
            return (
              <article
                key={plan.id}
                className={`flex flex-col justify-between rounded-[16px] p-6 ${
                  featured ? 'mainline-surface ring-2 ring-[#2667FF]' : 'mainline-surface'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-[12px] text-[#737373]">
                    <span>{plan.planType}</span>
                    <span>{plan.branchScope}</span>
                  </div>
                  <h3 className="font-display mt-2 text-[20px] font-semibold tracking-[-0.025em] text-black">
                    {plan.name}
                  </h3>
                  <div className="mt-4 flex items-baseline gap-1.5">
                    <span className="font-display text-[28px] font-semibold tracking-[-0.025em] text-black tabular-nums">
                      {formatInr(plan.priceInr)}
                    </span>
                    <span className="text-[12px] text-[#737373]">/ {plan.durationDays} days</span>
                  </div>
                  <p className="mt-1 text-[12px] text-[#24292F] tabular-nums">
                    {plan.joiningFeeInr > 0
                      ? `+ ${formatInr(plan.joiningFeeInr)} joining · `
                      : 'Zero joining fee · '}
                    {formatInr(gst.totalInr)} incl. {plan.taxRate}% GST
                  </p>

                  <div className="mt-5 space-y-2.5 border-t border-black/[0.08] pt-4 text-[13px] text-[#262626]">
                    <p className="flex items-start gap-2">
                      <Check className="h-4 w-4 text-[#2667FF] shrink-0 mt-0.5" />
                      <span>{plan.accessRules}</span>
                    </p>
                    {plan.addons.split(',').map((addon) => (
                      <p key={addon.trim()} className="flex items-start gap-2">
                        <Check className="h-4 w-4 text-[#2667FF] shrink-0 mt-0.5" />
                        <span>{addon.trim()}</span>
                      </p>
                    ))}
                  </div>
                </div>

                <Link
                  href={`/locations?plan=${encodeURIComponent(plan.name)}#trial`}
                  className={`mt-6 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-[12px] text-[14px] font-medium whitespace-nowrap ${
                    featured ? 'mainline-btn-primary' : 'mainline-btn-outline'
                  }`}
                >
                  Start {plan.planType.toLowerCase()} plan
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </article>
            );
          })}
        </div>
      </section>

      {/* Personal Training Packs */}
      {ptPackages.length > 0 && (
        <section className="border-t border-black/[0.08] pt-14">
          <p className="text-[13px] font-medium text-[#0550AE]">02. Personal Training Add-Ons</p>
          <h2 className="mt-1 text-[26px] sm:text-[30px] font-bold leading-[1.2] tracking-[-0.02em] text-black">
            1-on-1 coaching packs with dedicated progress tracking.
          </h2>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
            {ptPackages.map((pack) => {
              const perSession = Math.round(pack.priceInr / Math.max(1, pack.sessionsCount));
              return (
                <article
                  key={pack.id}
                  className="mainline-surface rounded-[16px] p-6 flex flex-col justify-between"
                >
                  <div>
                    <p className="text-[12px] text-[#737373]">
                      {pack.sessionsCount} sessions · Valid {pack.validityDays} days
                    </p>
                    <h3 className="font-display mt-2 text-[20px] font-semibold tracking-[-0.025em] text-black">
                      {pack.name}
                    </h3>
                    <p className="font-display mt-3 text-[26px] font-semibold text-black tabular-nums">
                      {formatInr(pack.priceInr)}
                    </p>
                    <p className="mt-1 text-[13px] text-[#24292F] tabular-nums">
                      {formatInr(perSession)} per session · Coach: {pack.trainerName}
                    </p>
                  </div>
                  <Link
                    href="/locations?plan=Personal+Training+Assessment#trial"
                    className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-[12px] mainline-btn-outline text-[14px] font-medium"
                  >
                    Book PT assessment
                  </Link>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Membership FAQs */}
      <section className="border-t border-black/[0.08] pt-14">
        <p className="text-[13px] font-medium text-[#0550AE]">03. Membership FAQs</p>
        <h2 className="mt-1 text-[26px] sm:text-[30px] font-bold leading-[1.2] tracking-[-0.02em] text-black">
          Common questions about joining {tenantName}.
        </h2>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4">
          {faqs.map((item) => (
            <article key={item.q} className="mainline-surface rounded-[16px] p-6">
              <h3 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-black">
                {item.q}
              </h3>
              <p className="mt-2 text-[14px] leading-[1.55] text-[#262626]">{item.a}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
