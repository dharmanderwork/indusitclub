'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { BranchRecord, TrainerRecord } from '@/lib/types';
import { formatInr } from '@/lib/gym-rules';

interface TrainersDirectoryProps {
  branches: BranchRecord[];
  trainers: TrainerRecord[];
}

function getInitials(name: string): string {
  const parts = name.replace(/^Dr\.\s*/i, '').trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase();
}

export function TrainersDirectory({ branches, trainers }: TrainersDirectoryProps) {
  const [roleFilter, setRoleFilter] = useState<'all' | 'Trainer' | 'Consultant'>('all');
  const [branchFilter, setBranchFilter] = useState<string>('all');

  const branchNameById = new Map(branches.map((b) => [b.id, b.name]));

  const visibleTrainers = trainers.filter((t) => {
    if (roleFilter !== 'all' && t.roleType !== roleFilter) return false;
    if (branchFilter !== 'all' && String(t.branchId) !== branchFilter) return false;
    return true;
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Filter specialists by discipline"
          className="inline-flex items-center gap-1 rounded-[12px] bg-[#F4F4F5] p-1 self-start"
        >
          {(
            [
              ['all', 'All specialists'],
              ['Trainer', 'PT Coaches'],
              ['Consultant', 'Nutrition & Physio'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setRoleFilter(val)}
              className={`rounded-[8px] px-3 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                roleFilter === val ? 'bg-white text-black shadow-xs' : 'text-[#737373] hover:text-black'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="trainer-branch-filter" className="text-[13px] text-[#737373] whitespace-nowrap">
            Studio:
          </label>
          <select
            id="trainer-branch-filter"
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="h-10 rounded-[12px] border border-black/15 bg-white px-3 text-[13px] text-black focus:border-[#2667FF] focus:outline-none"
          >
            <option value="all">All studios ({branches.length})</option>
            {branches.map((b) => (
              <option key={b.id} value={String(b.id)}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {visibleTrainers.length === 0 ? (
        <div className="mainline-surface rounded-[16px] p-8 text-center">
          <p className="text-[15px] font-medium text-black">
            No specialists match the selected studio and filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setRoleFilter('all');
              setBranchFilter('all');
            }}
            className="mt-3 mainline-btn-outline h-10 rounded-[12px] px-4 text-[13px] font-medium"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleTrainers.map((person) => {
            const branchName = branchNameById.get(person.branchId) ?? branches[0]?.name ?? 'Bengaluru';
            return (
              <article
                key={person.id}
                className="mainline-surface rounded-[16px] p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[12px] bg-[#2667FF]/10 font-display text-[15px] font-semibold text-[#0550AE]">
                      {getInitials(person.fullName)}
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-display text-[18px] font-semibold tracking-[-0.025em] text-black">
                        {person.fullName}
                      </h2>
                      <p className="text-[12px] text-[#737373]">
                        {person.roleType} · {branchName}
                      </p>
                    </div>
                  </div>

                  <p className="mt-4 text-[14px] font-semibold text-black">{person.speciality}</p>
                  <p className="mt-1.5 text-[13px] leading-[1.55] text-[#262626]">{person.bio}</p>
                </div>

                <div className="mt-5 border-t border-black/[0.08] pt-4 space-y-2 text-[12px] text-[#24292F]">
                  <p>{person.certifications}</p>
                  <p className="text-[#737373]">{person.availability}</p>
                  <div className="pt-2 flex items-center justify-between gap-2">
                    <span className="font-semibold text-black tabular-nums">
                      From {formatInr(person.consultationFeeInr)}
                    </span>
                    <Link
                      href={`/locations?branch=${encodeURIComponent(branchName)}&plan=${encodeURIComponent(
                        person.roleType === 'Consultant'
                          ? 'Nutrition / Physio Consultation'
                          : 'Personal Training Assessment',
                      )}#trial`}
                      className="inline-flex items-center gap-1 text-[13px] font-medium text-[#2667FF] hover:underline"
                    >
                      Book session
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
