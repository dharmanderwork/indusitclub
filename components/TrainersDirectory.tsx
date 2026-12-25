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
  const hasConsultants = trainers.some((t) => t.roleType === 'Consultant');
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
        {hasConsultants ? (
          <div
            role="group"
            aria-label="Filter specialists by discipline"
            className="inline-flex items-center gap-1 rounded-[10px] bg-[#141418] border border-white/[0.09] p-1 self-start"
          >
            {(
              [
                ['all', 'All Team'],
                ['Trainer', 'Trainers'],
                ['Consultant', 'Consultants'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setRoleFilter(val)}
                className={`rounded-[8px] px-3.5 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  roleFilter === val
                    ? 'bg-[#F5B800] text-[#09090B]'
                    : 'text-[#A3A3AA] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        ) : (
          <p className="text-[14px] text-[#A3A3AA] tabular-nums">
            {visibleTrainers.length} certified {visibleTrainers.length === 1 ? 'trainer' : 'trainers'}
          </p>
        )}

        <div className="flex items-center gap-2.5">
          <label htmlFor="trainer-branch-filter" className="text-[13px] text-[#8C8C94] whitespace-nowrap">
            Studio
          </label>
          <select
            id="trainer-branch-filter"
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="site-input !w-auto min-w-[200px] !h-10 !min-h-[40px]"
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
        <div className="site-card rounded-[14px] p-10 text-center">
          <p className="text-[15px] font-medium text-[#F5F5F4]">
            No trainers match the selected studio and filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setRoleFilter('all');
              setBranchFilter('all');
            }}
            className="mt-4 site-outline-btn h-10 rounded-[10px] px-4 text-[13px]"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleTrainers.map((person) => {
            const branchName = branchNameById.get(person.branchId) ?? branches[0]?.name ?? 'Studio';
            return (
              <article
                key={person.id}
                className="site-card site-card-hover rounded-[14px] p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] bg-[#F5B800]/14 border border-[#F5B800]/30 site-display text-[20px] font-bold text-[#F5B800]">
                      {getInitials(person.fullName)}
                    </div>
                    <div className="min-w-0">
                      <h2 className="site-display text-[25px] font-bold leading-none text-[#F5F5F4] truncate">
                        {person.fullName}
                      </h2>
                      <p className="mt-1 text-[12px] text-[#A3A3AA]">
                        {person.roleType} · {branchName}
                      </p>
                    </div>
                  </div>

                  <p className="mt-4 text-[14px] font-semibold text-[#F5F5F4]">
                    {person.speciality}
                  </p>
                  {person.bio && (
                    <p className="mt-1.5 text-[13px] leading-[1.55] text-[#A3A3AA]">{person.bio}</p>
                  )}
                </div>

                <div className="mt-5 border-t border-white/[0.08] pt-4 space-y-1.5 text-[12px]">
                  <p className="text-[#D4D4D8]">{person.certifications}</p>
                  <p className="text-[#8C8C94]">{person.availability}</p>
                  <div className="pt-2.5 flex items-center justify-between gap-2">
                    <span className="font-mono text-[13px] font-semibold text-[#F5B800] tabular-nums">
                      {person.consultationFeeInr > 0
                        ? `From ${formatInr(person.consultationFeeInr)}`
                        : 'Floor Coaching'}
                    </span>
                    <Link
                      href={`/contact?branch=${encodeURIComponent(branchName)}&plan=${encodeURIComponent(
                        person.roleType === 'Consultant'
                          ? 'Nutrition / Physio Consultation'
                          : 'Personal Training Assessment',
                      )}#trial`}
                      className="inline-flex items-center gap-1 text-[13px] font-medium text-[#F5B800] hover:text-[#FFD447]"
                    >
                      Book Session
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
