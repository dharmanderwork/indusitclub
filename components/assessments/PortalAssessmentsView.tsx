'use client';

import { useState } from 'react';
import {
  ClipboardCheck,
  Printer,
  ShieldAlert,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  ASSESSMENT_TYPE_LABELS,
  CLINICAL_DISCLAIMER,
  type AssessmentType,
} from '@/lib/assessment-config';
import { calculateAgeFromDob, calculateDelta } from '@/lib/assessment-calc';
import { ROLE_META } from '@/lib/gym-rules';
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

export default function PortalAssessmentsView({
  role,
  actorName,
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
      <div className="rounded-xl border border-[#E5E5E5] bg-white p-8 text-center text-sm text-[#737373]">
        No members available in this branch scope yet.
      </div>
    );
  }

  if (!caps.canAccessSensitiveAssessments) {
    return (
      <div className="rounded-xl border border-[#E5E5E5] bg-white p-8">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 text-amber-600" />
          <div>
            <h3 className="text-base font-semibold text-black">
              Restricted Medical &amp; Assessment Privacy
            </h3>
            <p className="mt-1 text-sm text-[#737373]">
              Front Desk staff can view PAR-Q clearance status inside Member Profiles, while
              detailed medical responses and fitness test records are restricted to Trainers,
              Consultants, Branch Managers, and Admins.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const branchName =
    branches.find((b) => b.id === selectedMember.branchId)?.name ?? 'Home Branch';
  const assignedTrainer = trainers.find((t) => t.id === selectedMember.assignedTrainerId);
  const memberPurchases = ptPurchases.filter((p) => p.memberId === selectedMember.id);
  const isPtClient = memberPurchases.length > 0;
  const age = calculateAgeFromDob(selectedMember.dob);

  const memberAssessments = assessments.filter((a) => a.memberId === selectedMember.id);
  const parqRecords = memberAssessments.filter((a) => a.assessmentType === 'PARQ');
  const ptFormRecords = memberAssessments.filter((a) =>
    ['LIFESTYLE_HEALTH', 'EXERCISE_ATTITUDE', 'MUSCULOSKELETAL'].includes(a.assessmentType),
  );
  const fitnessRecords = memberAssessments.filter((a) => a.assessmentType === 'FITNESS_TEST');
  const memberSnapshots = fitnessSnapshots.filter((s) => s.memberId === selectedMember.id);
  const currentSnap = memberSnapshots[0];
  const prevSnap = memberSnapshots[1];

  const statusSummary = (type: AssessmentType) => {
    const rec = memberAssessments.find((a) => a.assessmentType === type);
    return rec ? `${rec.status} (v${rec.version})` : 'Not Started';
  };

  const latestParq = parqRecords[0];
  const clearanceText = latestParq?.medicalClearanceStatus ?? 'Pending';

  const comparisonRows = [
    { label: 'Weight (kg)', curr: currentSnap?.weightKg, prev: prevSnap?.weightKg, unit: 'kg', lowerBetter: true },
    { label: 'BMI', curr: currentSnap?.bmi, prev: prevSnap?.bmi, unit: '', lowerBetter: true },
    { label: 'Body Fat %', curr: currentSnap?.bodyFatPct, prev: prevSnap?.bodyFatPct, unit: '%', lowerBetter: true },
    { label: 'BMR (kcal)', curr: currentSnap?.bmrKcal, prev: prevSnap?.bmrKcal, unit: 'kcal', lowerBetter: false },
    { label: 'Waist (cm)', curr: currentSnap?.waistCm, prev: prevSnap?.waistCm, unit: 'cm', lowerBetter: true },
    { label: 'Resting HR (bpm)', curr: currentSnap?.restingHrBpm, prev: prevSnap?.restingHrBpm, unit: 'bpm', lowerBetter: true },
    { label: 'Rockport VO2 max', curr: currentSnap?.rockportVo2Max, prev: prevSnap?.rockportVo2Max, unit: 'mL/kg/min', lowerBetter: false },
    { label: 'Balke VO2 max', curr: currentSnap?.balkeVo2Max, prev: prevSnap?.balkeVo2Max, unit: 'mL/kg/min', lowerBetter: false },
    { label: 'Front Plank (sec)', curr: currentSnap?.plankSec, prev: prevSnap?.plankSec, unit: 's', lowerBetter: false },
    { label: 'Modified Squat (reps)', curr: currentSnap?.squatReps, prev: prevSnap?.squatReps, unit: 'reps', lowerBetter: false },
    { label: 'Stork Balance (sec)', curr: currentSnap?.storkStandSec, prev: prevSnap?.storkStandSec, unit: 's', lowerBetter: false },
  ];

  const chartBars = [
    { label: 'VO2 Max (Rockport)', prev: prevSnap?.rockportVo2Max ?? 0, curr: currentSnap?.rockportVo2Max ?? 0, max: 60, unit: '' },
    { label: 'Front Plank', prev: prevSnap?.plankSec ?? 0, curr: currentSnap?.plankSec ?? 0, max: 180, unit: 's' },
    { label: 'Trunk Extensor', prev: prevSnap?.extensorSec ?? 0, curr: currentSnap?.extensorSec ?? 0, max: 180, unit: 's' },
    { label: 'Stork Stand Balance', prev: prevSnap?.storkStandSec ?? 0, curr: currentSnap?.storkStandSec ?? 0, max: 60, unit: 's' },
  ];

  return (
    <div className="space-y-6">
      {/* Auto-linked Client Onboarding Header */}
      <div className="rounded-xl border border-[#E5E5E5] bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 border-b border-[#E5E5E5] pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[#737373]">
              Assessment Management · Client Onboarding Linked Automatically
            </p>
            <h2 className="mt-1 flex items-center gap-2 text-2xl font-semibold tracking-tight text-black">
              <ClipboardCheck className="h-5 w-5 text-[#2667FF]" />
              {selectedMember.fullName}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {role !== 'member' && (
              <select
                aria-label="Select member for assessment"
                value={selectedMember.id}
                onChange={(e) => onSelectMemberId(Number(e.target.value))}
                className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-2 text-sm text-black focus:border-[#2667FF] focus:outline-none"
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
              className="inline-flex items-center gap-2 rounded-lg border border-[#D4D4D4] bg-white px-3.5 py-2 text-sm font-medium text-black hover:bg-[#FAFAFA]"
            >
              <Printer className="h-4 w-4" />
              Print / PDF Report
            </button>
          </div>
        </div>

        <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-3 lg:grid-cols-5">
          <div>
            <dt className="text-[#737373]">Member ID</dt>
            <dd className="mt-0.5 font-mono font-semibold text-black">{selectedMember.memberCode}</dd>
          </div>
          <div>
            <dt className="text-[#737373]">DOB / Age · Gender</dt>
            <dd className="mt-0.5 font-medium text-black">
              {selectedMember.dob} ({age} yrs) · {selectedMember.gender}
            </dd>
          </div>
          <div>
            <dt className="text-[#737373]">Phone · Email</dt>
            <dd className="mt-0.5 truncate font-medium text-black">
              {selectedMember.phone} · {selectedMember.email}
            </dd>
          </div>
          <div>
            <dt className="text-[#737373]">Emergency Contact</dt>
            <dd className="mt-0.5 font-medium text-black">
              {selectedMember.emergencyContact || 'Not on file'}
            </dd>
          </div>
          <div>
            <dt className="text-[#737373]">Plan · PT Client</dt>
            <dd className="mt-0.5 font-medium text-black">
              {selectedMember.planName} ·{' '}
              <span className={isPtClient ? 'text-[#2667FF] font-semibold' : 'text-[#737373]'}>
                {isPtClient ? 'PT: Yes' : 'PT: No'}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-[#737373]">Home Branch</dt>
            <dd className="mt-0.5 font-medium text-black">{branchName}</dd>
          </div>
          <div>
            <dt className="text-[#737373]">Assigned Trainer</dt>
            <dd className="mt-0.5 font-medium text-black">
              {assignedTrainer?.fullName ?? 'Unassigned'}
            </dd>
          </div>
          <div>
            <dt className="text-[#737373]">PAR-Q Clearance</dt>
            <dd
              className={`mt-0.5 font-semibold ${
                clearanceText === 'Requires Medical Clearance'
                  ? 'text-amber-700'
                  : clearanceText === 'Cleared'
                    ? 'text-emerald-700'
                    : 'text-black'
              }`}
            >
              {clearanceText}
            </dd>
          </div>
          <div>
            <dt className="text-[#737373]">Latest Assessment</dt>
            <dd className="mt-0.5 font-mono text-black">
              {memberAssessments[0]?.assessmentDate ?? 'Not Started'}
            </dd>
          </div>
          <div>
            <dt className="text-[#737373]">Next Reassessment</dt>
            <dd className="mt-0.5 font-mono text-black">
              {currentSnap?.assessmentDate ? memberAssessments.find((a) => a.assessmentType === 'FITNESS_TEST')?.nextReassessmentDate || '—' : '—'}
            </dd>
          </div>
        </dl>
      </div>

      {/* Module Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#E5E5E5] pb-3">
        {(
          [
            { id: 'dashboard', label: 'Dashboard & Progress' },
            { id: 'parq', label: 'PAR-Q & You' },
            { id: 'pt_forms', label: 'PT Questionnaires (PT Only)' },
            { id: 'fitness', label: 'Physical Fitness Assessment (A–M)' },
          ] as Array<{ id: AssessmentTab; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              tab === item.id
                ? 'bg-black text-white'
                : 'bg-[#FAFAFA] text-[#262626] hover:bg-[#E5E5E5]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Dashboard & History */}
      {tab === 'dashboard' && (
        <div className="space-y-6">
          {/* Status Overview */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {(
              [
                'PARQ',
                'LIFESTYLE_HEALTH',
                'EXERCISE_ATTITUDE',
                'MUSCULOSKELETAL',
                'FITNESS_TEST',
              ] as AssessmentType[]
            ).map((type) => (
              <div key={type} className="rounded-xl border border-[#E5E5E5] bg-white p-4">
                <p className="text-xs font-medium text-[#737373]">{ASSESSMENT_TYPE_LABELS[type]}</p>
                <p className="mt-1.5 text-sm font-semibold text-black">{statusSummary(type)}</p>
              </div>
            ))}
          </div>

          {/* Progress Comparison */}
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-xl border border-[#E5E5E5] bg-white p-5 lg:col-span-2">
              <div className="flex items-center justify-between gap-2 border-b border-[#E5E5E5] pb-3">
                <h3 className="flex items-center gap-2 text-base font-semibold text-black">
                  <TrendingUp className="h-4 w-4 text-[#2667FF]" />
                  Previous vs Current Progress Comparison
                </h3>
                <span className="font-mono text-xs text-[#737373]">
                  {prevSnap ? `${prevSnap.assessmentDate} → ` : ''}
                  {currentSnap?.assessmentDate ?? 'No snapshots'}
                </span>
              </div>
              {!currentSnap ? (
                <p className="mt-4 text-sm text-[#737373]">
                  No physical fitness assessments recorded yet. Trainers can record the baseline
                  evaluation in the Physical Fitness Assessment tab.
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[440px] text-left text-sm">
                    <thead className="border-b border-[#E5E5E5] text-xs text-[#737373]">
                      <tr>
                        <th className="py-2 pr-3">Metric</th>
                        <th className="py-2 pr-3 font-mono">Previous</th>
                        <th className="py-2 pr-3 font-mono">Current</th>
                        <th className="py-2 font-mono">Change</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F0F0]">
                      {comparisonRows.map((row) => {
                        const delta = calculateDelta(row.curr, row.prev);
                        const improved =
                          delta !== null &&
                          delta !== 0 &&
                          (row.lowerBetter ? delta < 0 : delta > 0);
                        return (
                          <tr key={row.label}>
                            <td className="py-2 pr-3 text-[#262626]">{row.label}</td>
                            <td className="py-2 pr-3 font-mono text-xs text-[#737373]">
                              {row.prev !== null && row.prev !== undefined ? `${row.prev}` : '—'}
                            </td>
                            <td className="py-2 pr-3 font-mono text-xs font-semibold text-black">
                              {row.curr !== null && row.curr !== undefined ? `${row.curr}` : '—'}
                            </td>
                            <td
                              className={`py-2 font-mono text-xs font-medium ${
                                delta === null || delta === 0
                                  ? 'text-[#737373]'
                                  : improved
                                    ? 'text-emerald-700'
                                    : 'text-amber-700'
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

            {/* Clean Progress Bar Visualization */}
            <div className="rounded-xl border border-[#E5E5E5] bg-white p-5">
              <h3 className="border-b border-[#E5E5E5] pb-3 text-base font-semibold text-black">
                Performance Trend Bars
              </h3>
              <div className="mt-4 space-y-5">
                {chartBars.map((bar) => {
                  const prevPct = Math.min(100, Math.round((bar.prev / bar.max) * 100));
                  const currPct = Math.min(100, Math.round((bar.curr / bar.max) * 100));
                  return (
                    <div key={bar.label} className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-[#262626]">{bar.label}</span>
                        <span className="font-mono text-[#737373]">
                          {bar.prev ? `${bar.prev}${bar.unit} → ` : ''}
                          <strong className="text-black">{bar.curr || '—'}{bar.curr ? bar.unit : ''}</strong>
                        </span>
                      </div>
                      <div className="space-y-1">
                        {bar.prev > 0 && (
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[#F0F0F0]">
                            <div
                              className="h-full rounded-full bg-[#A1A1A1]"
                              style={{ width: `${prevPct}%` }}
                            />
                          </div>
                        )}
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#F0F0F0]">
                          <div
                            className="h-full rounded-full bg-[#2667FF]"
                            style={{ width: `${currPct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div className="flex items-center gap-4 border-t border-[#E5E5E5] pt-3 text-xs text-[#737373]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#A1A1A1]" /> Previous
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#2667FF]" /> Current
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Assessment Version History Table */}
          <div className="rounded-xl border border-[#E5E5E5] bg-white p-5">
            <h3 className="text-base font-semibold text-black">
              Assessment Version History ({memberAssessments.length})
            </h3>
            <p className="mt-1 text-xs text-[#737373]">
              Previously submitted evaluations are preserved permanently as versioned records.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-b border-[#E5E5E5] text-[#737373]">
                  <tr>
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Form</th>
                    <th className="py-2 pr-3">Version</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Clearance</th>
                    <th className="py-2">Reviewed By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F0F0]">
                  {memberAssessments.map((rec) => (
                    <tr key={rec.id}>
                      <td className="py-2.5 pr-3 font-mono text-black">{rec.assessmentDate}</td>
                      <td className="py-2.5 pr-3 font-medium text-black">
                        {ASSESSMENT_TYPE_LABELS[rec.assessmentType as AssessmentType] ??
                          rec.assessmentType}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[#737373]">v{rec.version}</td>
                      <td className="py-2.5 pr-3 text-[#262626]">{rec.status}</td>
                      <td
                        className={`py-2.5 pr-3 font-medium ${
                          rec.medicalClearanceStatus === 'Requires Medical Clearance'
                            ? 'text-amber-700'
                            : rec.medicalClearanceStatus === 'Cleared'
                              ? 'text-emerald-700'
                              : 'text-[#525252]'
                        }`}
                      >
                        {rec.medicalClearanceStatus}
                      </td>
                      <td className="py-2.5 text-[#737373]">{rec.reviewedBy || 'Pending'}</td>
                    </tr>
                  ))}
                  {memberAssessments.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-[#737373]">
                        No assessment submissions recorded yet for {selectedMember.fullName}.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'parq' && (
        <ParqFormPanel
          key={`parq-${selectedMember.id}-${parqRecords[0]?.id ?? 0}`}
          member={selectedMember}
          role={role}
          actorName={actorName}
          canReviewParq={caps.canReviewParq}
          records={parqRecords}
          parqResponses={parqResponses.filter((r) => r.memberId === selectedMember.id)}
          parqReviews={parqReviews.filter((r) => r.memberId === selectedMember.id)}
          busy={busy}
          onAction={onAction}
        />
      )}

      {tab === 'pt_forms' && (
        <PtQuestionnairesPanel
          key={`pt-${selectedMember.id}-${ptFormRecords[0]?.id ?? 0}`}
          member={selectedMember}
          isPtClient={isPtClient}
          role={role}
          actorName={actorName}
          canReview={caps.canReviewParq}
          records={ptFormRecords}
          busy={busy}
          onAction={onAction}
        />
      )}

      {tab === 'fitness' && (
        <FitnessAssessmentPanel
          key={`fit-${selectedMember.id}-${fitnessRecords[0]?.id ?? 0}`}
          member={selectedMember}
          actorName={actorName}
          canEdit={caps.canEditFitnessTests}
          latestRecord={fitnessRecords[0]}
          busy={busy}
          onAction={onAction}
        />
      )}

      {/* Printable PDF Report Modal */}
      {printOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:static print:bg-white print:p-0">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#E5E5E5] bg-white p-6 sm:p-8 print:max-h-none print:rounded-none print:border-0">
            <div className="flex items-start justify-between border-b border-[#E5E5E5] pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#2667FF]">
                  {gymName} · Assessment Summary Report
                </p>
                <h3 className="mt-1 text-xl font-semibold text-black">
                  {selectedMember.fullName} ({selectedMember.memberCode})
                </h3>
                <p className="mt-0.5 text-xs text-[#737373]">
                  {branchName} · Age {age} · {selectedMember.gender} · Plan: {selectedMember.planName}
                </p>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2667FF] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0550AE]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  aria-label="Close printable report"
                  onClick={() => setPrintOpen(false)}
                  className="rounded-lg border border-[#D4D4D4] p-1.5 text-black hover:bg-[#FAFAFA]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-3 text-xs">
              <div className="rounded-lg border border-[#E5E5E5] p-3">
                <p className="text-[#737373]">PAR-Q Clearance</p>
                <p className="mt-1 text-sm font-semibold text-black">{clearanceText}</p>
              </div>
              <div className="rounded-lg border border-[#E5E5E5] p-3">
                <p className="text-[#737373]">PT Client</p>
                <p className="mt-1 text-sm font-semibold text-black">
                  {isPtClient ? 'Yes' : 'No'}
                </p>
              </div>
              <div className="rounded-lg border border-[#E5E5E5] p-3">
                <p className="text-[#737373]">Latest Fitness Test</p>
                <p className="mt-1 font-mono text-sm font-semibold text-black">
                  {currentSnap?.assessmentDate ?? 'Not Recorded'}
                </p>
              </div>
            </div>

            {currentSnap && (
              <div className="mt-5">
                <h4 className="text-sm font-semibold text-black">Fitness Metrics Comparison</h4>
                <table className="mt-2 w-full text-left text-xs">
                  <thead className="border-b border-[#E5E5E5] text-[#737373]">
                    <tr>
                      <th className="py-1.5">Metric</th>
                      <th className="py-1.5 font-mono">Previous</th>
                      <th className="py-1.5 font-mono">Current</th>
                      <th className="py-1.5 font-mono">Delta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F0F0]">
                    {comparisonRows.map((r) => {
                      const d = calculateDelta(r.curr, r.prev);
                      return (
                        <tr key={r.label}>
                          <td className="py-1.5 text-[#262626]">{r.label}</td>
                          <td className="py-1.5 font-mono text-[#737373]">{r.prev ?? '—'}</td>
                          <td className="py-1.5 font-mono font-semibold text-black">{r.curr ?? '—'}</td>
                          <td className="py-1.5 font-mono text-black">
                            {d === null ? '—' : `${d > 0 ? '+' : ''}${d}`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <p className="mt-6 border-t border-[#E5E5E5] pt-3 text-[11px] leading-relaxed text-[#737373]">
              {CLINICAL_DISCLAIMER}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
