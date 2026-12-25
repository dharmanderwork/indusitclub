'use client';

import { useState } from 'react';
import { Lock, Printer, ShieldAlert, TrendingUp, X } from 'lucide-react';
import {
  ASSESSMENT_TYPE_LABELS,
  CLINICAL_DISCLAIMER,
  type AssessmentType,
} from '@/lib/assessment-config';
import { calculateAgeFromDob, calculateDelta } from '@/lib/assessment-calc';
import { canFillAssessmentForm, isPtMember, ROLE_META } from '@/lib/gym-rules';
import type {
  AssessmentRecord,
  BranchRecord,
  FitnessTestSnapshotRecord,
  MemberRecord,
  ParqResponseRecord,
  ParqReviewRecord,
  PtPurchaseRecord,
  TrainerRecord,
  UserRole,
} from '@/lib/types';
import ParqFormPanel from './ParqFormPanel';
import PtQuestionnairesPanel from './PtQuestionnairesPanel';
import FitnessAssessmentPanel from './FitnessAssessmentPanel';

interface PortalAssessmentsViewProps {
  role: UserRole;
  actorName: string;
  actorTrainerId?: number | null;
  gymName: string;
  members: MemberRecord[];
  branches: BranchRecord[];
  trainers: TrainerRecord[];
  ptPurchases: PtPurchaseRecord[];
  assessments: AssessmentRecord[];
  parqResponses: ParqResponseRecord[];
  parqReviews: ParqReviewRecord[];
  fitnessSnapshots: FitnessTestSnapshotRecord[];
  focusedMemberId: number | null;
  onSelectMemberId: (id: number) => void;
  busy: boolean;
  onAction: (action: string, payload: Record<string, unknown>, message: string) => Promise<boolean>;
}

type AssessmentTab = 'dashboard' | 'parq' | 'pt_forms' | 'fitness';

const SHORT_LABELS: Record<AssessmentType, string> = {
  PARQ: 'PAR-Q',
  LIFESTYLE_HEALTH: 'Lifestyle',
  EXERCISE_ATTITUDE: 'Exercise History',
  MUSCULOSKELETAL: 'Musculoskeletal',
  FITNESS_TEST: 'Fitness A–M',
};

export default function PortalAssessmentsView({
  role,
  actorName,
  actorTrainerId = null,
  gymName,
  members,
  branches,
  trainers,
  ptPurchases,
  assessments,
  parqResponses,
  parqReviews,
  fitnessSnapshots,
  focusedMemberId,
  onSelectMemberId,
  busy,
  onAction,
}: PortalAssessmentsViewProps) {
  const [tab, setTab] = useState<AssessmentTab>('dashboard');
  const [printOpen, setPrintOpen] = useState(false);

  const caps = ROLE_META[role];
  const selectedMember =
    members.find((m) => m.id === focusedMemberId) ?? members[0] ?? null;

  if (!selectedMember) {
    return (
      <div className="rounded-[20px] border border-black/[0.08] bg-white p-10 text-center text-[14px] text-[#737373]">
        No trainees found in this branch.
      </div>
    );
  }

  if (!caps.canAccessSensitiveAssessments) {
    return (
      <div className="rounded-[20px] border border-black/[0.08] bg-white p-8 flex items-start gap-3">
        <ShieldAlert className="mt-0.5 h-5 w-5 text-[#D97706] shrink-0" />
        <div>
          <h3 className="text-[15px] font-semibold text-black">Restricted access</h3>
          <p className="mt-1 text-[13px] text-[#737373]">
            Detailed assessments are accessible to trainers, consultants, managers, and admins.
          </p>
        </div>
      </div>
    );
  }

  const branchName =
    branches.find((b) => b.id === selectedMember.branchId)?.name ?? 'Studio';
  const assignedTrainer = trainers.find((t) => t.id === selectedMember.assignedTrainerId);
  const memberPurchases = ptPurchases.filter((p) => p.memberId === selectedMember.id);
  const isPtClient = isPtMember(selectedMember.id, ptPurchases);
  const age = calculateAgeFromDob(selectedMember.dob);

  const parqAccess = canFillAssessmentForm({
    actorRole: role,
    actorTrainerId,
    assessmentType: 'PARQ',
    member: selectedMember,
    memberPurchases,
  });
  const ptFormAccess = canFillAssessmentForm({
    actorRole: role,
    actorTrainerId,
    assessmentType: 'LIFESTYLE_HEALTH',
    member: selectedMember,
    memberPurchases,
  });
  const fitnessAccess = canFillAssessmentForm({
    actorRole: role,
    actorTrainerId,
    assessmentType: 'FITNESS_TEST',
    member: selectedMember,
    memberPurchases,
  });

  const memberAssessments = assessments.filter((a) => a.memberId === selectedMember.id);
  const visibleMemberAssessments = isPtClient
    ? memberAssessments
    : memberAssessments.filter(
        (a) => !['LIFESTYLE_HEALTH', 'EXERCISE_ATTITUDE', 'MUSCULOSKELETAL'].includes(a.assessmentType),
      );
  const parqRecords = memberAssessments.filter((a) => a.assessmentType === 'PARQ');
  const ptFormRecords = memberAssessments.filter((a) =>
    ['LIFESTYLE_HEALTH', 'EXERCISE_ATTITUDE', 'MUSCULOSKELETAL'].includes(a.assessmentType),
  );
  const fitnessRecords = memberAssessments.filter((a) => a.assessmentType === 'FITNESS_TEST');
  const memberSnapshots = fitnessSnapshots.filter((s) => s.memberId === selectedMember.id);
  const currentSnap = memberSnapshots[0];
  const prevSnap = memberSnapshots[1];

  const latestParq = parqRecords[0];
  const clearanceText = latestParq?.medicalClearanceStatus ?? 'Pending';

  const statusMeta = (type: AssessmentType) => {
    const rec = memberAssessments.find((a) => a.assessmentType === type);
    return rec ? { label: rec.status, version: `v${rec.version}`, done: true } : { label: 'Pending', version: '', done: false };
  };

  const comparisonRows = [
    { label: 'Weight', curr: currentSnap?.weightKg, prev: prevSnap?.weightKg, unit: 'kg', lowerBetter: true },
    { label: 'BMI', curr: currentSnap?.bmi, prev: prevSnap?.bmi, unit: '', lowerBetter: true },
    { label: 'Body fat', curr: currentSnap?.bodyFatPct, prev: prevSnap?.bodyFatPct, unit: '%', lowerBetter: true },
    { label: 'Waist', curr: currentSnap?.waistCm, prev: prevSnap?.waistCm, unit: 'cm', lowerBetter: true },
    { label: 'Resting HR', curr: currentSnap?.restingHrBpm, prev: prevSnap?.restingHrBpm, unit: 'bpm', lowerBetter: true },
    { label: 'VO2 max', curr: currentSnap?.rockportVo2Max ?? currentSnap?.balkeVo2Max, prev: prevSnap?.rockportVo2Max ?? prevSnap?.balkeVo2Max, unit: '', lowerBetter: false },
    { label: 'Plank', curr: currentSnap?.plankSec, prev: prevSnap?.plankSec, unit: 's', lowerBetter: false },
    { label: 'Squats', curr: currentSnap?.squatReps, prev: prevSnap?.squatReps, unit: 'reps', lowerBetter: false },
  ];

  const chartBars = [
    { label: 'VO2 max', prev: prevSnap?.rockportVo2Max ?? 0, curr: currentSnap?.rockportVo2Max ?? 0, max: 60, unit: '' },
    { label: 'Plank', prev: prevSnap?.plankSec ?? 0, curr: currentSnap?.plankSec ?? 0, max: 180, unit: 's' },
    { label: 'Trunk extensor', prev: prevSnap?.extensorSec ?? 0, curr: currentSnap?.extensorSec ?? 0, max: 180, unit: 's' },
    { label: 'Stork stand', prev: prevSnap?.storkStandSec ?? 0, curr: currentSnap?.storkStandSec ?? 0, max: 60, unit: 's' },
  ];

  const tabItems: Array<{ id: AssessmentTab; label: string; locked?: boolean }> = [
    { id: 'dashboard', label: 'Summary' },
    { id: 'parq', label: 'PAR-Q', locked: !parqAccess.ok },
    ...(isPtClient
      ? [{ id: 'pt_forms' as AssessmentTab, label: 'PT Forms', locked: !ptFormAccess.ok }]
      : []),
    { id: 'fitness', label: 'Fitness A–M', locked: !fitnessAccess.ok },
  ];
  const activeTab: AssessmentTab = !isPtClient && tab === 'pt_forms' ? 'dashboard' : tab;

  return (
    <div className="space-y-6">
      {/* Minimal Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] text-[#737373]">
            <span>Assessments</span>
            <span>·</span>
            <span className={isPtClient ? 'text-[#2667FF] font-medium' : ''}>
              {isPtClient ? 'PT Member' : 'Regular'}
            </span>
            <span>·</span>
            <span
              className={
                clearanceText === 'Requires Medical Clearance'
                  ? 'text-[#D97706] font-medium'
                  : clearanceText === 'Cleared'
                    ? 'text-[#16A34A] font-medium'
                    : ''
              }
            >
              {clearanceText}
            </span>
          </div>
          <h1 className="font-display mt-0.5 text-[26px] sm:text-[28px] font-semibold tracking-[-0.03em] text-black truncate">
            {selectedMember.fullName}
          </h1>
          <p className="mt-0.5 text-[13px] text-[#737373] tabular-nums">
            {selectedMember.memberCode} · {age} yrs · {selectedMember.gender} · {branchName}
            {isPtClient && assignedTrainer ? ` · Coach: ${assignedTrainer.fullName}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {role !== 'member' && (
            <select
              aria-label="Select member"
              value={selectedMember.id}
              onChange={(e) => onSelectMemberId(Number(e.target.value))}
              className="h-10 rounded-[10px] border border-black/15 bg-white px-3 text-[13px] text-black focus:border-[#2667FF] focus:outline-none"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName} ({m.memberCode})
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => setPrintOpen(true)}
            className="mainline-btn-outline inline-flex h-10 items-center gap-1.5 rounded-[10px] px-3.5 text-[13px] font-medium whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            Report
          </button>
        </div>
      </div>

      {/* Role Notice (Single Clean Line) */}
      {role === 'member' && (
        <div className="flex items-center gap-2 text-[12px] text-[#737373]">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>View only — your trainer completes these assessments on your behalf.</span>
        </div>
      )}

      {/* Segmented Navigation */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-[12px] bg-[#F4F4F5] p-1 border border-black/[0.06]">
        {tabItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex items-center gap-1.5 h-8 rounded-[9px] px-3.5 text-[13px] font-medium transition-colors whitespace-nowrap ${
              activeTab === item.id
                ? 'bg-white text-black shadow-xs'
                : 'text-[#737373] hover:text-black'
            }`}
          >
            {item.locked && <Lock className="h-3 w-3 opacity-60" />}
            {item.label}
          </button>
        ))}
      </div>

      {/* Summary Tab */}
      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          {/* Status Strip */}
          <div
            className={`grid grid-cols-2 ${
              isPtClient ? 'sm:grid-cols-3 lg:grid-cols-5' : 'sm:grid-cols-2'
            } divide-y sm:divide-y-0 sm:divide-x divide-black/[0.06] rounded-[18px] border border-black/[0.08] bg-white overflow-hidden`}
          >
            {(
              (isPtClient
                ? [
                    'PARQ',
                    'LIFESTYLE_HEALTH',
                    'EXERCISE_ATTITUDE',
                    'MUSCULOSKELETAL',
                    'FITNESS_TEST',
                  ]
                : ['PARQ', 'FITNESS_TEST']) as AssessmentType[]
            ).map((type) => {
              const info = statusMeta(type);
              return (
                <div key={type} className="p-4">
                  <p className="text-[11px] font-medium text-[#737373]">{SHORT_LABELS[type]}</p>
                  <div className="mt-1.5 flex items-baseline justify-between gap-2">
                    <span
                      className={`text-[14px] font-semibold ${
                        info.done ? 'text-black' : 'text-[#A1A1A1]'
                      }`}
                    >
                      {info.label}
                    </span>
                    {info.version && (
                      <span className="font-mono text-[11px] text-[#737373]">{info.version}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            {/* Progress Comparison */}
            <div className="lg:col-span-7 rounded-[18px] border border-black/[0.08] bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-black/[0.06]">
                <h2 className="flex items-center gap-2 text-[15px] font-semibold text-black">
                  <TrendingUp className="h-4 w-4 text-[#2667FF]" />
                  Progress
                </h2>
                <span className="font-mono text-[11px] text-[#737373] tabular-nums">
                  {prevSnap ? `${prevSnap.assessmentDate} → ` : ''}
                  {currentSnap?.assessmentDate ?? 'No data yet'}
                </span>
              </div>

              {!currentSnap ? (
                <p className="py-10 text-center text-[13px] text-[#737373]">
                  No fitness assessment recorded yet.
                </p>
              ) : (
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full min-w-[380px] text-left text-[13px] tabular-nums">
                    <thead className="text-[11px] text-[#737373]">
                      <tr>
                        <th className="py-2 font-medium">Metric</th>
                        <th className="py-2 font-medium text-right">Previous</th>
                        <th className="py-2 font-medium text-right">Current</th>
                        <th className="py-2 font-medium text-right">Change</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.05]">
                      {comparisonRows.map((row) => {
                        const delta = calculateDelta(row.curr, row.prev);
                        const improved =
                          delta !== null &&
                          delta !== 0 &&
                          (row.lowerBetter ? delta < 0 : delta > 0);
                        return (
                          <tr key={row.label}>
                            <td className="py-2.5 text-[#24292F]">{row.label}</td>
                            <td className="py-2.5 text-right text-[#737373]">
                              {row.prev !== null && row.prev !== undefined ? `${row.prev}${row.unit}` : '—'}
                            </td>
                            <td className="py-2.5 text-right font-semibold text-black">
                              {row.curr !== null && row.curr !== undefined ? `${row.curr}${row.unit}` : '—'}
                            </td>
                            <td
                              className={`py-2.5 text-right font-medium ${
                                delta === null || delta === 0
                                  ? 'text-[#A1A1A1]'
                                  : improved
                                    ? 'text-[#16A34A]'
                                    : 'text-[#D97706]'
                              }`}
                            >
                              {delta === null ? '—' : `${delta > 0 ? '+' : ''}${delta}`}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Trend Bars */}
            <div className="lg:col-span-5 rounded-[18px] border border-black/[0.08] bg-white p-5 sm:p-6">
              <h2 className="pb-3 border-b border-black/[0.06] text-[15px] font-semibold text-black">
                Benchmarks
              </h2>
              <div className="mt-4 space-y-4">
                {chartBars.map((bar) => {
                  const currPct = Math.min(100, Math.round((bar.curr / bar.max) * 100));
                  return (
                    <div key={bar.label} className="space-y-1.5">
                      <div className="flex justify-between text-[12px] tabular-nums">
                        <span className="text-[#24292F]">{bar.label}</span>
                        <span className="font-semibold text-black">
                          {bar.curr ? `${bar.curr}${bar.unit}` : '—'}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06]">
                        <div
                          className="h-full rounded-full bg-[#2667FF]"
                          style={{ width: `${currPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* History Table */}
          <div className="rounded-[18px] border border-black/[0.08] bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between pb-3 border-b border-black/[0.06]">
              <h2 className="text-[15px] font-semibold text-black">History</h2>
              <span className="text-[12px] text-[#737373] tabular-nums">
                {visibleMemberAssessments.length} records
              </span>
            </div>
            {visibleMemberAssessments.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-[#737373]">No submissions yet.</p>
            ) : (
              <div className="mt-1 overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-[13px]">
                  <thead className="text-[11px] text-[#737373]">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Date</th>
                      <th className="py-2 pr-3 font-medium">Form</th>
                      <th className="py-2 pr-3 font-medium">Status</th>
                      <th className="py-2 pr-3 font-medium">Clearance</th>
                      <th className="py-2 font-medium">Reviewed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.05]">
                    {visibleMemberAssessments.map((rec) => (
                      <tr key={rec.id}>
                        <td className="py-2.5 pr-3 font-mono text-[12px] text-black tabular-nums">
                          {rec.assessmentDate}
                        </td>
                        <td className="py-2.5 pr-3 font-medium text-black">
                          {ASSESSMENT_TYPE_LABELS[rec.assessmentType as AssessmentType] ?? rec.assessmentType}
                          <span className="ml-1.5 font-mono text-[11px] text-[#737373]">
                            v{rec.version}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 text-[#24292F]">{rec.status}</td>
                        <td
                          className={`py-2.5 pr-3 font-medium ${
                            rec.medicalClearanceStatus === 'Requires Medical Clearance'
                              ? 'text-[#D97706]'
                              : rec.medicalClearanceStatus === 'Cleared'
                                ? 'text-[#16A34A]'
                                : 'text-[#737373]'
                          }`}
                        >
                          {rec.medicalClearanceStatus}
                        </td>
                        <td className="py-2.5 text-[#737373]">{rec.reviewedBy || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'parq' && (
        <ParqFormPanel
          key={`parq-${selectedMember.id}-${parqRecords[0]?.id ?? 0}`}
          member={selectedMember}
          role={role}
          actorName={actorName}
          canEdit={parqAccess.ok}
          canReviewParq={caps.canReviewParq && parqAccess.ok}
          records={parqRecords}
          parqResponses={parqResponses.filter((r) => r.memberId === selectedMember.id)}
          parqReviews={parqReviews.filter((r) => r.memberId === selectedMember.id)}
          busy={busy}
          onAction={onAction}
        />
      )}

      {isPtClient && activeTab === 'pt_forms' && (
        <PtQuestionnairesPanel
          key={`pt-${selectedMember.id}-${ptFormRecords[0]?.id ?? 0}`}
          member={selectedMember}
          isPtClient={isPtClient}
          role={role}
          actorName={actorName}
          canEdit={ptFormAccess.ok}
          lockReason={ptFormAccess.error}
          canReview={ptFormAccess.ok}
          records={ptFormRecords}
          busy={busy}
          onAction={onAction}
        />
      )}

      {activeTab === 'fitness' && (
        <FitnessAssessmentPanel
          key={`fit-${selectedMember.id}-${fitnessRecords[0]?.id ?? 0}`}
          member={selectedMember}
          actorName={actorName}
          canEdit={fitnessAccess.ok}
          latestRecord={fitnessRecords[0]}
          busy={busy}
          onAction={onAction}
        />
      )}

      {/* Printable Report Modal */}
      {printOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:static print:bg-white print:p-0">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-[20px] border border-black/[0.08] bg-white p-6 sm:p-8 print:max-h-none print:rounded-none print:border-0">
            <div className="flex items-start justify-between border-b border-black/[0.08] pb-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#2667FF]">
                  {gymName}
                </p>
                <h3 className="mt-0.5 text-[20px] font-semibold text-black">
                  {selectedMember.fullName}
                </h3>
                <p className="text-[12px] text-[#737373] tabular-nums">
                  {selectedMember.memberCode} · {branchName} · {age} yrs · {selectedMember.gender}
                </p>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="mainline-btn-primary inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3.5 text-[12px] font-medium"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print
                </button>
                <button
                  type="button"
                  aria-label="Close report"
                  onClick={() => setPrintOpen(false)}
                  className="mainline-btn-outline flex h-9 w-9 items-center justify-center rounded-[10px]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {currentSnap ? (
              <table className="mt-5 w-full text-left text-[13px] tabular-nums">
                <thead className="border-b border-black/[0.08] text-[11px] text-[#737373]">
                  <tr>
                    <th className="py-2 font-medium">Metric</th>
                    <th className="py-2 text-right font-medium">Previous</th>
                    <th className="py-2 text-right font-medium">Current</th>
                    <th className="py-2 text-right font-medium">Delta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05]">
                  {comparisonRows.map((r) => {
                    const d = calculateDelta(r.curr, r.prev);
                    return (
                      <tr key={r.label}>
                        <td className="py-2 text-[#24292F]">{r.label}</td>
                        <td className="py-2 text-right text-[#737373]">{r.prev ?? '—'}</td>
                        <td className="py-2 text-right font-semibold text-black">{r.curr ?? '—'}</td>
                        <td className="py-2 text-right text-black">
                          {d === null ? '—' : `${d > 0 ? '+' : ''}${d}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <p className="py-8 text-center text-[13px] text-[#737373]">No fitness metrics recorded yet.</p>
            )}

            <p className="mt-6 border-t border-black/[0.08] pt-3 text-[11px] text-[#737373]">
              {CLINICAL_DISCLAIMER}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
