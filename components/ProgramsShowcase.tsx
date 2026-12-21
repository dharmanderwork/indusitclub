'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Clock } from 'lucide-react';
import type { BranchRecord } from '@/lib/types';

interface ProgramsShowcaseProps {
  tenantName: string;
  branches: BranchRecord[];
}

const PROGRAMS = [
  {
    number: '01',
    track: 'Strength',
    title: 'Barbell Strength & Hypertrophy',
    summary:
      'Structured 12-week progressive overload cycles on calibrated competition racks, Eleiko bars, and plate-loaded biomechanics stations.',
    highlights: [
      'Individualized rep & load progression',
      'Video form checks on squat, bench & deadlift',
      'Ideal for muscle gain & bone density',
    ],
  },
  {
    number: '02',
    track: 'Conditioning',
    title: 'Metabolic Turf & Athletic Conditioning',
    summary:
      'High-output conditioning blocks blending sled pushes, kettlebell complexes, Concept2 rowers, SkiErgs, and Zone 2 aerobic base work.',
    highlights: [
      'Heart-rate paced conditioning intervals',
      'Small-group sessions capped at 14 athletes',
      'Built for fat loss & stamina',
    ],
  },
  {
    number: '03',
    track: 'Strength',
    title: '1-on-1 Personal Coaching',
    summary:
      'Dedicated coach pairing with monthly InBody 570 body-composition scans, customized training logs, and flexible studio slot booking.',
    highlights: [
      'Direct coach accountability & plan updates',
      '12, 24, or 36-session coaching packs',
      'Beginner-friendly technique foundations',
    ],
  },
  {
    number: '04',
    track: 'Mobility',
    title: 'Sports Nutrition & Physio Rehab',
    summary:
      'In-house registered sports dietitians and orthopedic physiotherapists for sustainable Indian meal plans, posture correction, and injury return.',
    highlights: [
      'Indian vegetarian & non-veg macro plans',
      'Joint screening & mobility protocols',
      'Available in-studio or online',
    ],
  },
];

const WEEKLY_SCHEDULE = [
  { day: 'Mon / Wed / Fri', time: '06:30 – 07:30 AM', title: 'Foundational Barbell Strength', track: 'Strength', coach: 'Rohan Deshpande' },
  { day: 'Mon / Wed / Fri', time: '07:45 – 08:30 AM', title: 'Kettlebell & Turf Conditioning', track: 'Conditioning', coach: 'Ananya Nair' },
  { day: 'Tue / Thu / Sat', time: '07:00 – 08:00 AM', title: 'Hypertrophy Upper / Lower Split', track: 'Strength', coach: 'Rohan Deshpande' },
  { day: 'Tue / Thu', time: '06:30 – 07:30 PM', title: 'Engine 45: Erg & Sled Circuit', track: 'Conditioning', coach: 'Ananya Nair' },
  { day: 'Wed / Sat', time: '09:00 – 10:00 AM', title: 'Thoracic Mobility & Joint Prehab', track: 'Mobility', coach: 'Dr. Karthik Rao' },
  { day: 'Sunday', time: '08:30 – 09:30 AM', title: 'Open Lift Clinic & Recovery Steam', track: 'Mobility', coach: 'Studio Coaches' },
];

const AMENITIES = [
  { title: 'Competition Racks & Turf', detail: 'Calibrated bumper plates, 25m sled turf, dumbbells up to 50 kg.' },
  { title: 'InBody 570 Composition', detail: 'Quarterly segmental muscle, visceral fat, and metabolic rate tracking.' },
  { title: 'Steam, Sauna & Showers', detail: 'Clean recovery rooms, fresh towels, and private changing lockers.' },
  { title: 'Digital QR Studio Entry', detail: 'Fast touchless front-desk access via your member portal pass.' },
];

export function ProgramsShowcase({ tenantName, branches }: ProgramsShowcaseProps) {
  const [trackFilter, setTrackFilter] = useState<'All' | 'Strength' | 'Conditioning' | 'Mobility'>('All');

  const filteredSchedule = WEEKLY_SCHEDULE.filter(
    (s) => trackFilter === 'All' || s.track === trackFilter,
  );

  return (
    <div className="space-y-16">
      {/* Core Programs Grid */}
      <section>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {PROGRAMS.map((program) => (
            <article
              key={program.title}
              className="mainline-surface rounded-[16px] p-6 sm:p-8 flex flex-col justify-between"
            >
              <div>
                <p className="text-[12px] font-medium text-[#0550AE]">
                  {program.number}. {program.track}
                </p>
                <h2 className="font-display mt-2 text-[22px] font-semibold tracking-[-0.025em] text-black">
                  {program.title}
                </h2>
                <p className="mt-2.5 text-[14px] leading-[1.58] text-[#262626]">
                  {program.summary}
                </p>
                <ul className="mt-5 space-y-2 border-t border-black/[0.08] pt-4 text-[13px] text-[#24292F]">
                  {program.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2">
                      <Check className="h-4 w-4 text-[#2667FF] shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href="/locations#trial"
                className="mt-6 inline-flex items-center gap-1.5 text-[14px] font-medium text-[#2667FF] hover:underline"
              >
                Try this program with a free day pass
                <ArrowRight className="h-4 w-4" />
              </Link>
            </article>
          ))}
        </div>
      </section>

      {/* Weekly Group & Coached Schedule */}
      <section className="border-t border-black/[0.08] pt-14">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-[13px] font-medium text-[#0550AE]">Weekly Studio Schedule</p>
            <h2 className="mt-1 text-[26px] sm:text-[30px] font-bold leading-[1.2] tracking-[-0.02em] text-black">
              Coached floor sessions across {branches.length} {tenantName} studios.
            </h2>
          </div>

          <div
            role="group"
            aria-label="Filter weekly schedule by track"
            className="inline-flex items-center gap-1 rounded-[12px] bg-[#F4F4F5] p-1 self-start md:self-auto"
          >
            {(['All', 'Strength', 'Conditioning', 'Mobility'] as const).map((track) => (
              <button
                key={track}
                type="button"
                onClick={() => setTrackFilter(track)}
                className={`rounded-[8px] px-3 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  trackFilter === track
                    ? 'bg-white text-black shadow-xs'
                    : 'text-[#737373] hover:text-black'
                }`}
              >
                {track}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 mainline-surface rounded-[16px] overflow-hidden">
          <div className="divide-y divide-black/[0.08]">
            {filteredSchedule.map((slot) => (
              <div
                key={`${slot.day}-${slot.time}-${slot.title}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-6 py-4"
              >
                <div>
                  <p className="font-display text-[16px] font-semibold text-black">{slot.title}</p>
                  <p className="text-[13px] text-[#737373]">
                    {slot.track} · Coach: {slot.coach}
                  </p>
                </div>
                <div className="flex items-center gap-4 text-[13px] text-[#24292F] sm:text-right">
                  <span className="font-medium">{slot.day}</span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[12px] text-[#0550AE] tabular-nums">
                    <Clock className="h-3.5 w-3.5" />
                    {slot.time}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Studio Amenities */}
      <section className="border-t border-black/[0.08] pt-14">
        <p className="text-[13px] font-medium text-[#0550AE]">Studio Facilities</p>
        <h2 className="mt-1 text-[26px] sm:text-[30px] font-bold leading-[1.2] tracking-[-0.02em] text-black">
          Built for distraction-free training and recovery.
        </h2>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {AMENITIES.map((item) => (
            <div key={item.title} className="mainline-surface rounded-[16px] p-6">
              <h3 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-black">
                {item.title}
              </h3>
              <p className="mt-2 text-[13px] leading-[1.55] text-[#262626]">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
