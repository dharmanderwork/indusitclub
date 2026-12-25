'use client';

import { useCallback, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  Play,
  Search,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import type {
  AssessmentRecord,
  AttendanceRecordItem,
  BranchRecord,
  InvoiceRecord,
  LeadRecord,
  MemberRecord,
  PortalSection,
  PtPurchaseRecord,
  PtSessionRecord,
  StaffShiftRecord,
  TenantRecord,
  UserRole,
} from '@/lib/types';
import {
  buildStaffQrToken,
  computeBreakMinutes,
  evaluateCheckInEligibility,
  evaluateCrossBranchCheckIn,
  formatInr,
  getMembersExpiringWithinDays,
  isPtMember,
  parseShiftBreaks,
  toIstDateKey,
} from '@/lib/gym-rules';
import { QrPass } from './QrPass';

function formatIstClock(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
}

function MembershipsAttentionCard({
  members,
  todayIst,
  ctaLabel,
  onCtaClick,
}: {
  members: MemberRecord[];
  todayIst: string;
  ctaLabel: string;
  onCtaClick: () => void;
}) {
  const [tab, setTab] = useState<'expiring' | 'expired' | 'frozen'>('expiring');
  const expiringMembers = useMemo(
    () => getMembersExpiringWithinDays(members, todayIst, 5),
    [members, todayIst],
  );
  const expiredMembers = useMemo(
    () => members.filter((m) => m.status === 'Expired'),
    [members],
  );
  const frozenMembers = useMemo(
    () => members.filter((m) => m.status === 'Frozen'),
    [members],
  );

  const visibleList =
    tab === 'expiring' ? expiringMembers : tab === 'expired' ? expiredMembers : frozenMembers;

  return (
    <section className="lg:col-span-6 mainline-surface rounded-[16px] p-5 sm:p-6 flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h2 className="font-display text-[18px] font-semibold tracking-[-0.025em] text-black">
          Memberships needing attention
        </h2>
        <button
          type="button"
          onClick={onCtaClick}
          className="text-[13px] font-medium text-[#0550AE] hover:underline whitespace-nowrap"
        >
          {ctaLabel}
        </button>
      </div>

      <div className="inline-flex flex-wrap items-center gap-1 rounded-[10px] bg-[#F4F4F5] p-1 mb-3 self-start">
        <button
          type="button"
          onClick={() => setTab('expiring')}
          className={`rounded-[7px] px-2.5 py-1 text-[12px] font-medium tabular-nums transition-colors ${
            tab === 'expiring' ? 'bg-white text-black shadow-xs' : 'text-[#737373] hover:text-black'
          }`}
        >
          Expiring (5d) ({expiringMembers.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('expired')}
          className={`rounded-[7px] px-2.5 py-1 text-[12px] font-medium tabular-nums transition-colors ${
            tab === 'expired' ? 'bg-white text-black shadow-xs' : 'text-[#737373] hover:text-black'
          }`}
        >
          Expired ({expiredMembers.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('frozen')}
          className={`rounded-[7px] px-2.5 py-1 text-[12px] font-medium tabular-nums transition-colors ${
            tab === 'frozen' ? 'bg-white text-black shadow-xs' : 'text-[#737373] hover:text-black'
          }`}
        >
          Frozen ({frozenMembers.length})
        </button>
      </div>

      {visibleList.length === 0 ? (
        <p className="text-[13px] text-[#737373] py-6">
          {tab === 'expiring'
            ? 'No active memberships expiring in the next 5 days.'
            : tab === 'expired'
              ? 'No expired memberships in this branch.'
              : 'No frozen memberships in this branch.'}
        </p>
      ) : (
        <div className="divide-y divide-black/[0.06] max-h-[280px] overflow-y-auto pr-1">
          {visibleList.map((m) => {
            const daysLeft = 'daysLeft' in m && typeof m.daysLeft === 'number' ? m.daysLeft : null;
            return (
              <div key={m.id} className="flex items-center justify-between py-3 gap-3">
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-black truncate">{m.fullName}</p>
                  <p className="text-[12px] text-[#737373] tabular-nums">
                    {m.memberCode} · {m.planName} · {tab === 'expiring' ? `Ends ${m.endDate}` : `Ended ${m.endDate}`}
                  </p>
                </div>
                <span
                  className={`text-[12px] font-medium whitespace-nowrap shrink-0 tabular-nums ${
                    tab === 'expired'
                      ? 'text-[#DC2626]'
                      : tab === 'frozen'
                        ? 'text-[#D97706]'
                        : daysLeft === 0
                          ? 'text-[#DC2626]'
                          : 'text-[#D97706]'
                  }`}
                >
                  {tab === 'expiring'
                    ? daysLeft === 0
                      ? 'Ends today'
                      : `${daysLeft}d left`
                    : m.status}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

interface OverviewProps {
  role: UserRole;
  tenant: TenantRecord;
  branches: BranchRecord[];
  activeBranchId: number | 'all';
  members: MemberRecord[];
  allMembers: MemberRecord[];
  invoices: InvoiceRecord[];
  attendance: AttendanceRecordItem[];
  ptPurchases?: PtPurchaseRecord[];
  ptSessions: PtSessionRecord[];
  assessments?: AssessmentRecord[];
  leads?: LeadRecord[];
  consultationsEnabled?: boolean;
  onNavigate: (section: PortalSection) => void;
  onOpenMemberAssessment?: (memberId: number) => void;
}

export function PortalOverviewView({
  role,
  tenant,
  branches,
  activeBranchId,
  members,
  allMembers,
  invoices,
  attendance,
  ptPurchases = [],
  ptSessions,
  assessments = [],
  leads = [],
  consultationsEnabled = true,
  onNavigate,
  onOpenMemberAssessment,
}: OverviewProps) {
  const activeMembers = members.filter((m) => m.status === 'Active');
  const ptMembersCount = activeMembers.filter((m) => isPtMember(m.id, ptPurchases)).length;
  const regularMembersCount = Math.max(0, activeMembers.length - ptMembersCount);
  const attentionMembers = members.filter(
    (m) => m.status === 'Expired' || m.status === 'Frozen',
  );
  const liveInside = attendance.filter((a) => !a.checkOutAt);
  const totalCollected = invoices.reduce((sum, i) => sum + i.paidInr, 0);
  const totalDue = invoices.reduce((sum, i) => sum + i.balanceDueInr, 0);
  const dueInvoicesCount = invoices.filter((i) => i.balanceDueInr > 0).length;
  const [recentPtPage, setRecentPtPage] = useState(1);
  const RECENT_PT_PAGE_SIZE = 5;
  const upcomingSessions = ptSessions.filter((s) => s.status === 'Scheduled');
  const activeBranchObj =
    activeBranchId !== 'all' ? branches.find((b) => b.id === activeBranchId) : undefined;
  const visibleBranches = activeBranchObj ? [activeBranchObj] : branches;
  const [todayIst] = useState(() => toIstDateKey(new Date().toISOString()));
  const checkInsToday = attendance.filter((a) => toIstDateKey(a.checkInAt) === todayIst).length;

  const branchNameById = useMemo(
    () => new Map(branches.map((b) => [b.id, b.name])),
    [branches],
  );
  const memberById = useMemo(
    () => new Map(allMembers.map((m) => [m.id, m])),
    [allMembers],
  );

  // Real 7-day check-in trend derived from actual database attendance rows (zero hardcoded numbers).
  const weeklyFootfall = useMemo(() => {
    const counts = new Map<string, number>();
    for (const rec of attendance) {
      const key = toIstDateKey(rec.checkInAt);
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const result: { day: string; dateKey: string; visits: number }[] = [];
    const baseMs = Date.parse(`${todayIst}T00:00:00.000Z`);
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date(baseMs - offset * 86400000);
      const dateKey = d.toISOString().slice(0, 10);
      result.push({
        day: dayLabels[d.getUTCDay()],
        dateKey,
        visits: counts.get(dateKey) ?? 0,
      });
    }
    return result;
  }, [attendance, todayIst]);
  const maxVisits = Math.max(...weeklyFootfall.map((d) => d.visits), 1);

  const branchOccupancy = visibleBranches.map((b) => {
    const inside = liveInside.filter((a) => a.branchId === b.id).length;
    const pct = Math.min(100, Math.round((inside / Math.max(1, b.capacity)) * 100));
    return { branch: b, inside, pct };
  });

  // 1) TRAINER / COACH WORKBENCH (Strictly NO billing, revenue, dues, or leads)
  if (role === 'trainer') {
    const ptQueue = ptSessions.filter((s) => s.sessionType === 'PT' && s.status === 'Scheduled');
    const completedPt = ptSessions.filter((s) => s.sessionType === 'PT' && s.status === 'Completed');
    const trainerPtSessions = [...ptSessions]
      .filter((s) => s.sessionType === 'PT')
      .sort((a, b) => {
        const byDate = String(b.scheduledDate ?? '').localeCompare(String(a.scheduledDate ?? ''));
        return byDate !== 0 ? byDate : b.id - a.id;
      });
    const totalRecentPtPages = Math.max(1, Math.ceil(trainerPtSessions.length / RECENT_PT_PAGE_SIZE));
    const safeRecentPtPage = Math.min(Math.max(1, recentPtPage), totalRecentPtPages);
    const recentPtSlice = trainerPtSessions.slice(
      (safeRecentPtPage - 1) * RECENT_PT_PAGE_SIZE,
      safeRecentPtPage * RECENT_PT_PAGE_SIZE,
    );
    const pendingReviews = assessments.filter(
      (a) =>
        members.some((m) => m.id === a.memberId) &&
        (a.status === 'Requires Medical Clearance' || a.status === 'Under Review' || a.flaggedForReview),
    );
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-[12px] text-[#737373]">
              Trainer workbench · {activeBranchObj?.name ?? 'Assigned studio'} · Coaching &amp; assessments only
            </p>
            <h1 className="font-display text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-black">
              My coaching desk
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('assessments')}
              className="mainline-btn-primary inline-flex h-10 items-center gap-2 rounded-[12px] px-4 text-[14px] font-medium whitespace-nowrap"
            >
              Open assessments
            </button>
            <button
              type="button"
              onClick={() => onNavigate('pt')}
              className="mainline-btn-outline inline-flex h-10 items-center gap-2 rounded-[12px] px-4 text-[14px] font-medium whitespace-nowrap"
            >
              PT log
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="liquid-glass-card rounded-[16px] p-4 sm:p-5">
            <p className="text-[12px] font-medium text-[#737373]">Assigned trainees</p>
            <p className="font-display mt-2 text-[26px] font-semibold text-black tabular-nums">
              {activeMembers.length}
            </p>
            <p className="mt-1 text-[12px] text-[#24292F] tabular-nums">
              {ptMembersCount} PT · {regularMembersCount} regular
            </p>
          </div>
          <div className="mainline-surface rounded-[16px] p-4 sm:p-5">
            <p className="text-[12px] font-medium text-[#737373]">Checked in now</p>
            <p className="font-display mt-2 text-[26px] font-semibold text-[#2667FF] tabular-nums">
              {liveInside.length}
            </p>
            <p className="mt-1 text-[12px] text-[#24292F]">{checkInsToday} visits today</p>
          </div>
          <div className="mainline-surface rounded-[16px] p-4 sm:p-5">
            <p className="text-[12px] font-medium text-[#737373]">PT completed</p>
            <p className="font-display mt-2 text-[26px] font-semibold text-black tabular-nums">
              {completedPt.length}
            </p>
            <p className="mt-1 text-[12px] text-[#16A34A] tabular-nums">
              {ptQueue.length > 0 ? `${ptQueue.length} open` : 'Walk-in logging active'}
            </p>
          </div>
          <div className="mainline-surface rounded-[16px] p-4 sm:p-5">
            <p className="text-[12px] font-medium text-[#737373]">PAR-Q / reviews</p>
            <p className="font-display mt-2 text-[26px] font-semibold text-[#D97706] tabular-nums">
              {pendingReviews.length}
            </p>
            <p className="mt-1 text-[12px] text-[#24292F]">Need coach attention</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <section className="lg:col-span-6 mainline-surface rounded-[16px] p-5 sm:p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-[18px] font-semibold text-black">
                Recent PT sessions
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('pt')}
                className="text-[13px] font-medium text-[#0550AE] hover:underline"
              >
                Log session
              </button>
            </div>
            {trainerPtSessions.length === 0 ? (
              <p className="text-[13px] text-[#737373] py-4">No PT sessions logged yet.</p>
            ) : (
              <>
                <div className="max-h-[300px] overflow-y-auto pr-1 divide-y divide-black/[0.06]">
                  {recentPtSlice.map((s) => (
                    <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[14px] font-medium text-black truncate">{s.memberName}</p>
                        <p className="text-[12px] text-[#737373] tabular-nums">
                          {s.scheduledDate} · {s.workoutSummary || 'PT'} · {s.trainerName}
                        </p>
                      </div>
                      <span
                        className={`text-[12px] font-medium shrink-0 ${
                          s.status === 'Completed'
                            ? 'text-[#16A34A]'
                            : s.status === 'Missed'
                              ? 'text-[#DC2626]'
                              : 'text-[#2667FF]'
                        }`}
                      >
                        {s.status}
                      </span>
                    </div>
                  ))}
                </div>
                {trainerPtSessions.length > RECENT_PT_PAGE_SIZE && (
                  <div className="mt-3 pt-3 border-t border-black/[0.06] flex items-center justify-between gap-2 text-[12px] tabular-nums">
                    <span className="text-[#737373]">
                      Showing {(safeRecentPtPage - 1) * RECENT_PT_PAGE_SIZE + 1}–
                      {Math.min(safeRecentPtPage * RECENT_PT_PAGE_SIZE, trainerPtSessions.length)} of{' '}
                      {trainerPtSessions.length}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={safeRecentPtPage <= 1}
                        onClick={() => setRecentPtPage((p) => Math.max(1, p - 1))}
                        aria-label="Previous recent PT sessions page"
                        className="mainline-btn-outline inline-flex h-7 items-center gap-1 rounded-[8px] px-2 text-[12px] font-medium disabled:opacity-45"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                        Prev
                      </button>
                      <span className="px-1.5 text-[#24292F] font-medium">
                        {safeRecentPtPage}/{totalRecentPtPages}
                      </span>
                      <button
                        type="button"
                        disabled={safeRecentPtPage >= totalRecentPtPages}
                        onClick={() =>
                          setRecentPtPage((p) => Math.min(totalRecentPtPages, p + 1))
                        }
                        aria-label="Next recent PT sessions page"
                        className="mainline-btn-outline inline-flex h-7 items-center gap-1 rounded-[8px] px-2 text-[12px] font-medium disabled:opacity-45"
                      >
                        Next
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          <section className="lg:col-span-6 mainline-surface rounded-[16px] p-5 sm:p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-[18px] font-semibold text-black">
                Assessments &amp; PAR-Q flags
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('assessments')}
                className="text-[13px] font-medium text-[#0550AE] hover:underline"
              >
                View all
              </button>
            </div>
            {pendingReviews.length === 0 ? (
              <p className="text-[13px] text-[#737373] py-4">All submitted screenings are cleared.</p>
            ) : (
              <div className="divide-y divide-black/[0.06]">
                {pendingReviews.slice(0, 6).map((a) => {
                  const m = memberById.get(a.memberId);
                  return (
                    <div key={a.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[14px] font-medium text-black truncate">
                          {m?.fullName ?? `Member #${a.memberId}`}
                        </p>
                        <p className="text-[12px] text-[#737373]">
                          {a.assessmentType} v{a.version} · {a.medicalClearanceStatus}
                        </p>
                      </div>
                      {onOpenMemberAssessment && (
                        <button
                          type="button"
                          onClick={() => onOpenMemberAssessment(a.memberId)}
                          className="mainline-btn-outline h-8 rounded-[8px] px-3 text-[12px] font-medium shrink-0"
                        >
                          Review
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  // 2) CONSULTANT WORKBENCH (Strictly NO billing, revenue, dues, or leads)
  if (role === 'consultant') {
    const consultQueue = ptSessions.filter(
      (s) => s.sessionType === 'Consultation' && s.status === 'Scheduled',
    );
    const completedConsults = ptSessions.filter(
      (s) => s.sessionType === 'Consultation' && s.status === 'Completed',
    );
    const flaggedScreenings = assessments.filter(
      (a) =>
        members.some((m) => m.id === a.memberId) &&
        (a.flaggedForReview || a.status === 'Under Review' || a.status === 'Requires Medical Clearance'),
    );
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-[12px] text-[#737373]">
              Consultant workbench · {activeBranchObj?.name ?? 'Assigned studio'} · Nutrition &amp; screening care
            </p>
            <h1 className="font-display text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-black">
              Consultations desk
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {consultationsEnabled && (
              <button
                type="button"
                onClick={() => onNavigate('consultations')}
                className="mainline-btn-primary inline-flex h-10 items-center gap-2 rounded-[12px] px-4 text-[14px] font-medium whitespace-nowrap"
              >
                Manage bookings
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('assessments')}
              className="mainline-btn-outline inline-flex h-10 items-center gap-2 rounded-[12px] px-4 text-[14px] font-medium whitespace-nowrap"
            >
              Health screenings
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="mainline-surface rounded-[16px] p-4 sm:p-5">
            <p className="text-[12px] font-medium text-[#737373]">Branch clients</p>
            <p className="font-display mt-2 text-[26px] font-semibold text-black tabular-nums">
              {activeMembers.length}
            </p>
            <p className="mt-1 text-[12px] text-[#24292F]">Eligible for care reviews</p>
          </div>
          <div className="mainline-surface rounded-[16px] p-4 sm:p-5">
            <p className="text-[12px] font-medium text-[#737373]">Upcoming slots</p>
            <p className="font-display mt-2 text-[26px] font-semibold text-[#2667FF] tabular-nums">
              {consultQueue.length}
            </p>
            <p className="mt-1 text-[12px] text-[#24292F]">Nutrition &amp; physio</p>
          </div>
          <div className="mainline-surface rounded-[16px] p-4 sm:p-5">
            <p className="text-[12px] font-medium text-[#737373]">Completed reviews</p>
            <p className="font-display mt-2 text-[26px] font-semibold text-[#16A34A] tabular-nums">
              {completedConsults.length}
            </p>
            <p className="mt-1 text-[12px] text-[#24292F]">Logged consultations</p>
          </div>
          <div className="mainline-surface rounded-[16px] p-4 sm:p-5">
            <p className="text-[12px] font-medium text-[#737373]">Flagged screenings</p>
            <p className="font-display mt-2 text-[26px] font-semibold text-[#D97706] tabular-nums">
              {flaggedScreenings.length}
            </p>
            <p className="mt-1 text-[12px] text-[#24292F]">PAR-Q / Lifestyle follow-up</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <section className="lg:col-span-6 mainline-surface rounded-[16px] p-5 sm:p-6">
            <h2 className="font-display text-[18px] font-semibold text-black mb-3">
              Consultation calendar queue
            </h2>
            {consultQueue.length === 0 ? (
              <p className="text-[13px] text-[#737373] py-4">No pending consultations scheduled.</p>
            ) : (
              <div className="divide-y divide-black/[0.06]">
                {consultQueue.slice(0, 6).map((s) => (
                  <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium text-black truncate">{s.memberName}</p>
                      <p className="text-[12px] text-[#737373] tabular-nums">
                        {s.scheduledDate} · {s.startTime}–{s.endTime} · {s.mode}
                      </p>
                    </div>
                    <span className="text-[12px] font-medium text-[#0550AE] shrink-0">Booked</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="lg:col-span-6 mainline-surface rounded-[16px] p-5 sm:p-6">
            <h2 className="font-display text-[18px] font-semibold text-black mb-3">
              Screenings awaiting review
            </h2>
            {flaggedScreenings.length === 0 ? (
              <p className="text-[13px] text-[#737373] py-4">No pending medical clearance reviews.</p>
            ) : (
              <div className="divide-y divide-black/[0.06]">
                {flaggedScreenings.slice(0, 6).map((a) => {
                  const m = memberById.get(a.memberId);
                  return (
                    <div key={a.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[14px] font-medium text-black truncate">
                          {m?.fullName ?? `Member #${a.memberId}`}
                        </p>
                        <p className="text-[12px] text-[#737373]">
                          {a.assessmentType} v{a.version} · {a.medicalClearanceStatus}
                        </p>
                      </div>
                      {onOpenMemberAssessment && (
                        <button
                          type="button"
                          onClick={() => onOpenMemberAssessment(a.memberId)}
                          className="mainline-btn-outline h-8 rounded-[8px] px-3 text-[12px] font-medium shrink-0"
                        >
                          Open
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  // 3) FRONT DESK OPERATIONS CONSOLE (NO executive revenue totals or multi-branch P&L)
  if (role === 'front_desk') {
    const newLeadsCount = leads.filter((l) => l.status === 'New').length;
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-[12px] text-[#737373]">
              Front desk operations · {activeBranchObj?.name ?? 'Studio desk'} · Sensitive medical details hidden
            </p>
            <h1 className="font-display text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-black">
              Reception desk
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('members')}
              className="mainline-btn-primary inline-flex h-10 items-center gap-2 rounded-[12px] px-4 text-[14px] font-medium whitespace-nowrap"
            >
              Register member
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="mainline-surface rounded-[16px] p-4 sm:p-5">
            <p className="text-[12px] font-medium text-[#737373]">On floor now</p>
            <p className="font-display mt-2 text-[26px] font-semibold text-[#2667FF] tabular-nums">
              {liveInside.length}
            </p>
            <p className="mt-1 text-[12px] text-[#24292F]">{checkInsToday} check-ins today</p>
          </div>
          <div className="mainline-surface rounded-[16px] p-4 sm:p-5">
            <p className="text-[12px] font-medium text-[#737373]">Expiring / frozen</p>
            <p className="font-display mt-2 text-[26px] font-semibold text-[#DC2626] tabular-nums">
              {attentionMembers.length}
            </p>
            <p className="mt-1 text-[12px] text-[#24292F]">Follow up on arrival</p>
          </div>
          <div className="liquid-glass-card rounded-[16px] p-4 sm:p-5">
            <p className="text-[12px] font-medium text-[#737373]">Pending approvals</p>
            <p className="font-display mt-2 text-[26px] font-semibold text-[#D97706] tabular-nums">
              {members.filter((m) => m.status === 'Pending Approval').length}
            </p>
            <p className="mt-1 text-[12px] text-[#24292F]">Website &amp; new signups</p>
          </div>
          <div className="liquid-glass-card rounded-[16px] p-4 sm:p-5">
            <p className="text-[12px] font-medium text-[#737373]">Clients with dues</p>
            <p className="font-display mt-2 text-[26px] font-semibold text-black tabular-nums">
              {dueInvoicesCount}
            </p>
            <p className="mt-1 text-[12px] text-[#24292F]">{newLeadsCount} new leads</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <MembershipsAttentionCard
            members={members}
            todayIst={todayIst}
            ctaLabel="Collect dues"
            onCtaClick={() => onNavigate('billing')}
          />

          <section className="lg:col-span-6 mainline-surface rounded-[16px] p-5 sm:p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-[18px] font-semibold text-black">
                Recent check-ins
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('checkin')}
                className="text-[13px] font-medium text-[#0550AE] hover:underline"
              >
                Open check-in log
              </button>
            </div>
            <div className="divide-y divide-black/[0.06] max-h-[280px] overflow-y-auto pr-1">
              {attendance.length === 0 ? (
                <p className="text-[13px] text-[#737373] py-6">No check-in logs yet.</p>
              ) : (
                attendance.map((rec) => (
                  <div key={rec.id} className="flex items-center justify-between py-3 gap-3">
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium text-black truncate">{rec.memberName}</p>
                      <p className="text-[12px] text-[#737373] tabular-nums">
                        {rec.memberCode} · {branchNameById.get(rec.branchId) ?? 'Studio'} · {rec.method}
                      </p>
                    </div>
                    <span className="text-[12px] font-medium text-[#16A34A] shrink-0">
                      {rec.checkOutAt ? 'Checked out' : 'On floor'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    );
  }

  // 4) EXECUTIVE OVERVIEW (Super Admin, Gym Owner, Branch Manager)
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-[12px] text-[#737373]">
            {tenant.name}
            {activeBranchObj ? ` · ${activeBranchObj.name}` : ` · ${branches.length} branches`} · GST{' '}
            {tenant.gstRate}% ({tenant.gstNumber})
          </p>
          <h1 className="font-display text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-black">
            {role === 'branch_manager' ? 'Branch operations overview' : 'Executive operations overview'}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('members')}
            className="mainline-btn-primary inline-flex h-10 items-center gap-2 rounded-[12px] px-4 text-[14px] font-medium whitespace-nowrap shrink-0"
          >
            Register member
          </button>
        </div>
      </div>

      {/* 4-KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="mainline-surface rounded-[16px] p-4 sm:p-5">
          <p className="text-[12px] font-medium text-[#737373]">Active members</p>
          <p className="font-display mt-2 text-[26px] font-semibold tracking-[-0.025em] text-black tabular-nums">
            {activeMembers.length}
          </p>
          <p className="mt-1 text-[12px] text-[#24292F] tabular-nums">
            {ptMembersCount} PT · {regularMembersCount} regular
          </p>
        </div>

        <div className="mainline-surface rounded-[16px] p-4 sm:p-5">
          <p className="text-[12px] font-medium text-[#737373]">Live floor occupancy</p>
          <p className="font-display mt-2 text-[26px] font-semibold tracking-[-0.025em] text-[#2667FF] tabular-nums">
            {liveInside.length}
          </p>
          <p className="mt-1 text-[12px] text-[#24292F] tabular-nums">
            {checkInsToday} check-ins today
          </p>
        </div>

        <div className="mainline-surface rounded-[16px] p-4 sm:p-5">
          <p className="text-[12px] font-medium text-[#737373]">Collected revenue</p>
          <p className="font-display mt-2 text-[26px] font-semibold tracking-[-0.025em] text-black tabular-nums">
            {formatInr(totalCollected)}
          </p>
          <p className="mt-1 text-[12px] text-[#16A34A] tabular-nums">
            {invoices.length} GST invoices issued
          </p>
        </div>

        <div className="mainline-surface rounded-[16px] p-4 sm:p-5">
          <p className="text-[12px] font-medium text-[#737373]">Pending dues</p>
          <p className="font-display mt-2 text-[26px] font-semibold tracking-[-0.025em] text-black tabular-nums">
            {formatInr(totalDue)}
          </p>
          <p className="mt-1 text-[12px] text-[#D97706] tabular-nums">
            {consultationsEnabled
              ? `${upcomingSessions.length} PT/care sessions logged`
              : `${ptSessions.filter((s) => s.status === 'Completed').length} PT sessions completed`}
          </p>
        </div>
      </div>

      {/* Occupancy + Weekly Footfall */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-6 mainline-surface rounded-[16px] p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-[18px] font-semibold tracking-[-0.025em] text-black">
              Live branch occupancy
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('checkin')}
              className="text-[13px] font-medium text-[#0550AE] hover:underline whitespace-nowrap"
            >
              Open desk
            </button>
          </div>
          <div className="space-y-4">
            {branchOccupancy.map(({ branch, inside, pct }) => (
              <div key={branch.id}>
                <div className="flex items-center justify-between text-[13px] mb-1.5">
                  <span className="font-medium text-black">
                    {branch.name}{' '}
                    <span className="font-mono text-[11px] text-[#737373]">{branch.code}</span>
                  </span>
                  <span className="font-mono text-[12px] text-[#24292F] tabular-nums">
                    {inside} / {branch.capacity} ({pct}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#E5E5E5] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#2667FF] transition-all duration-200"
                    style={{ width: `${Math.max(4, pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-6 mainline-surface rounded-[16px] p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-[18px] font-semibold tracking-[-0.025em] text-black">
              7-day studio footfall
            </h2>
            <span className="text-[12px] text-[#737373]">Last 7 days (IST)</span>
          </div>
          <div className="grid grid-cols-7 gap-2 items-end h-36 pt-4">
            {weeklyFootfall.map((item) => {
              const heightPct = Math.round((item.visits / maxVisits) * 100);
              return (
                <div key={item.dateKey} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="font-mono text-[11px] text-[#737373] tabular-nums">
                    {item.visits}
                  </span>
                  <div className="w-full max-w-[36px] flex-1 flex items-end border-b border-black/[0.08]">
                    <div
                      className="w-full rounded-t-[6px] bg-[#2667FF]/90"
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="text-[12px] text-[#24292F]">{item.day}</span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Attention Required + Recent Check-ins */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <MembershipsAttentionCard
          members={members}
          todayIst={todayIst}
          ctaLabel="View dues"
          onCtaClick={() => onNavigate('billing')}
        />

        <section className="lg:col-span-6 mainline-surface rounded-[16px] p-5 sm:p-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-[18px] font-semibold tracking-[-0.025em] text-black">
              Latest check-ins
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('checkin')}
              className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0550AE] hover:underline whitespace-nowrap"
            >
              Check-in log
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="divide-y divide-black/[0.06] max-h-[280px] overflow-y-auto pr-1">
            {attendance.length === 0 ? (
              <p className="text-[13px] text-[#737373] py-6">No check-in logs yet.</p>
            ) : (
              attendance.map((rec) => {
                const checkInBranchName = branchNameById.get(rec.branchId) ?? 'Studio';
                const homeBranchId = memberById.get(rec.memberId)?.branchId;
                const isVisiting =
                  homeBranchId !== undefined && homeBranchId !== rec.branchId;
                return (
                  <div key={rec.id} className="flex items-center justify-between py-3 gap-3">
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium text-black truncate">{rec.memberName}</p>
                      <p className="text-[12px] text-[#737373] tabular-nums">
                        {rec.memberCode} · Checked in at {checkInBranchName}
                        {isVisiting ? ' (Visiting)' : ''} · {rec.method}
                      </p>
                    </div>
                    <span className="text-[12px] font-medium text-[#16A34A] whitespace-nowrap shrink-0">
                      {rec.checkOutAt ? 'Checked out' : 'On floor'}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

interface CheckInProps {
  branches: BranchRecord[];
  activeBranchFilter: number | 'all';
  allMembers: MemberRecord[];
  allInvoices: InvoiceRecord[];
  attendance: AttendanceRecordItem[];
  canOverride: boolean;
  canViewDues?: boolean;
  actorRole?: UserRole;
  actorEmail?: string;
  actorName?: string;
  staffShifts?: StaffShiftRecord[];
  onStaffShiftAction?: (params: {
    shiftAction: 'check_in' | 'break_start' | 'break_end' | 'check_out';
    branchId: number;
    staffName: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onCheckIn: (params: {
    memberId: number;
    branchId: number;
    method: 'QR' | 'Manual';
    overrideReason?: string;
  }) => Promise<{ ok: boolean; error?: string; warning?: string }>;
  onCheckOut: (attendanceId: number) => Promise<void>;
}

export function PortalCheckInView({
  branches,
  activeBranchFilter,
  allMembers,
  allInvoices,
  attendance,
  canOverride,
  canViewDues = true,
  actorRole,
  actorEmail = 'staff@indusfitclub.com',
  actorName = 'Staff Member',
  staffShifts = [],
  onStaffShiftAction,
  onCheckIn,
  onCheckOut,
}: CheckInProps) {
  const [scanQuery, setScanQuery] = useState('');
  const [blockedMember, setBlockedMember] = useState<MemberRecord | null>(null);
  const [overrideReason, setOverrideReason] = useState('');
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'warning' | 'error';
    message: string;
  } | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [shiftBusy, setShiftBusy] = useState<string | null>(null);
  const [shiftFeedback, setShiftFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  const showStaffShift = actorRole === 'front_desk' || actorRole === 'trainer';
  const [todayIst] = useState(() => toIstDateKey(new Date().toISOString()));

  const branchById = useMemo(
    () => new Map(branches.map((b) => [b.id, b])),
    [branches],
  );
  const memberHomeBranchById = useMemo(
    () => new Map(allMembers.map((m) => [m.id, m.branchId])),
    [allMembers],
  );

  // Desk terminal automatically matches the active branch selected in the top bar
  // (or defaults to Flagship branch when Super Admin views "All branches").
  const activeDeskBranch = useMemo(() => {
    if (activeBranchFilter !== 'all') {
      return branchById.get(activeBranchFilter) ?? branches[0];
    }
    return branches[0];
  }, [activeBranchFilter, branchById, branches]);

  const deskBranchId = activeDeskBranch?.id ?? 1;
  const deskBranchName = activeDeskBranch?.name ?? 'Main Studio';
  const deskBranchCode = activeDeskBranch?.code ?? 'MAIN';

  const myShifts = useMemo(
    () =>
      staffShifts.filter(
        (s) => s.staffEmail.toLowerCase() === actorEmail.toLowerCase(),
      ),
    [staffShifts, actorEmail],
  );
  const activeShift = useMemo(
    () => myShifts.find((s) => !s.checkOutAt) ?? null,
    [myShifts],
  );
  const todayShifts = useMemo(
    () => myShifts.filter((s) => s.shiftDate === todayIst),
    [myShifts, todayIst],
  );
  const staffQrToken = useMemo(
    () =>
      activeShift?.qrToken ||
      buildStaffQrToken(actorRole || 'staff', actorEmail, deskBranchCode),
    [activeShift, actorRole, actorEmail, deskBranchCode],
  );

  async function triggerShiftAction(
    shiftAction: 'check_in' | 'break_start' | 'break_end' | 'check_out',
  ) {
    if (!onStaffShiftAction || shiftBusy) return;
    setShiftBusy(shiftAction);
    setShiftFeedback(null);
    const res = await onStaffShiftAction({
      shiftAction,
      branchId: deskBranchId,
      staffName: actorName,
    });
    setShiftBusy(null);
    if (!res.ok) {
      setShiftFeedback({ tone: 'error', message: res.error ?? 'Could not update shift status.' });
    } else {
      const msg =
        shiftAction === 'check_in'
          ? 'Shift started — you are now checked in.'
          : shiftAction === 'break_start'
            ? 'Break started.'
            : shiftAction === 'break_end'
              ? 'Break ended — back on shift.'
              : 'Shift ended — checked out successfully.';
      setShiftFeedback({ tone: 'success', message: msg });
    }
  }

  const duesByMember = useMemo(() => {
    const map = new Map<number, number>();
    for (const inv of allInvoices) {
      map.set(inv.memberId, (map.get(inv.memberId) ?? 0) + inv.balanceDueInr);
    }
    return map;
  }, [allInvoices]);

  // Front desk can look up ANY club member across all branches (cross-branch manual check-in)
  const filteredMembers = useMemo(() => {
    const q = scanQuery.trim().toLowerCase();
    if (!q) return allMembers;
    return allMembers.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        m.memberCode.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q),
    );
  }, [allMembers, scanQuery]);

  const liveInside = useMemo(
    () => attendance.filter((a) => !a.checkOutAt),
    [attendance],
  );

  const attemptCheckIn = useCallback(
    async (member: MemberRecord, method: 'QR' | 'Manual', reason = '') => {
      setFeedback(null);
      const alreadyInside = liveInside.some((a) => a.memberId === member.id);
      if (alreadyInside) {
        const existingRec = liveInside.find((a) => a.memberId === member.id);
        const existingBranch = existingRec
          ? branchById.get(existingRec.branchId)?.name ?? deskBranchName
          : deskBranchName;
        setFeedback({
          tone: 'warning',
          message: `${member.fullName} (${member.memberCode}) is already checked in at ${existingBranch}.`,
        });
        return;
      }

      const dues = duesByMember.get(member.id) ?? 0;
      const precheck = evaluateCheckInEligibility({
        memberStatus: member.status,
        balanceDueInr: dues,
        overrideReason: reason,
        canOverride,
      });

      if (!precheck.allowed) {
        setBlockedMember(member);
        setFeedback({
          tone: 'error',
          message: precheck.reason ?? 'Check-in blocked for this membership.',
        });
        return;
      }

      const homeBranchName = branchById.get(member.branchId)?.name ?? 'Home branch';
      const crossBranch = evaluateCrossBranchCheckIn({
        memberHomeBranchId: member.branchId,
        memberHomeBranchName: homeBranchName,
        checkInBranchId: deskBranchId,
        checkInBranchName: deskBranchName,
      });

      setBusyId(member.id);
      try {
        const res = await onCheckIn({
          memberId: member.id,
          branchId: deskBranchId,
          method,
          overrideReason: reason,
        });
        if (!res.ok) {
          setBlockedMember(member);
          setFeedback({ tone: 'error', message: res.error ?? 'Check-in rejected.' });
        } else {
          setBlockedMember(null);
          setOverrideReason('');
          if (crossBranch.isVisitingBranch) {
            setFeedback({
              tone: 'success',
              message: `${member.fullName} checked in at ${deskBranchName} (Visiting from ${homeBranchName}) · Same-day PT program access unlocked under membership.${canViewDues && dues > 0 ? ` · Due ${formatInr(dues)}` : ''}`,
            });
          } else {
            const safeWarning = !canViewDues && res.warning?.startsWith('Balance due:') ? '' : res.warning;
            setFeedback({
              tone: safeWarning ? 'warning' : 'success',
              message: safeWarning
                ? `${member.fullName} checked in at ${deskBranchName} — ${safeWarning}`
                : `${member.fullName} (${member.memberCode}) checked in at ${deskBranchName}.`,
            });
          }
        }
      } finally {
        setBusyId(null);
      }
    },
    [branchById, canOverride, canViewDues, deskBranchId, deskBranchName, duesByMember, liveInside, onCheckIn],
  );

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (filteredMembers.length === 1) {
      void attemptCheckIn(filteredMembers[0], 'Manual');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-[12px] text-[#737373] flex flex-wrap items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#2667FF]" />
            <span>
              Active branch: <strong className="font-medium text-black">{deskBranchName}</strong>
              {activeDeskBranch ? ` (${activeDeskBranch.code})` : ''} · Turnstile &amp; floor occupancy log
            </span>
          </p>
          <h1 className="font-display mt-1 text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-black">
            Check-in desk
          </h1>
        </div>
      </div>

      {/* Staff Shift Attendance & Own Turnstile QR Pass (Front Desk & Trainer) */}
      {showStaffShift && onStaffShiftAction && (
        <section className="mainline-surface rounded-[16px] p-5 sm:p-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-8 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-[18px] font-semibold tracking-[-0.025em] text-black flex items-center gap-2">
                    <Clock className="h-4 w-4 text-[#2667FF]" />
                    My shift attendance
                  </h2>
                  <p className="text-[12px] text-[#737373] mt-0.5">
                    {actorName} · {actorRole === 'front_desk' ? 'Front Desk' : 'Trainer'} · {deskBranchName}
                  </p>
                </div>
                <span
                  className={`text-[12px] font-semibold ${
                    activeShift?.status === 'Working'
                      ? 'text-[#16A34A]'
                      : activeShift?.status === 'On Break'
                        ? 'text-[#D97706]'
                        : 'text-[#737373]'
                  }`}
                >
                  {activeShift?.status === 'Working'
                    ? 'On shift'
                    : activeShift?.status === 'On Break'
                      ? 'On break'
                      : 'Clocked out'}
                </span>
              </div>

              {shiftFeedback && (
                <div
                  role={shiftFeedback.tone === 'error' ? 'alert' : 'status'}
                  className={`rounded-[10px] px-3.5 py-2.5 text-[13px] font-medium ${
                    shiftFeedback.tone === 'error'
                      ? 'bg-red-50 text-[#DC2626]'
                      : 'bg-emerald-50 text-[#16A34A]'
                  }`}
                >
                  {shiftFeedback.message}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                {!activeShift && (
                  <button
                    type="button"
                    disabled={shiftBusy !== null}
                    onClick={() => void triggerShiftAction('check_in')}
                    className="mainline-btn-primary inline-flex h-10 items-center gap-1.5 rounded-[12px] px-4 text-[13px] font-medium disabled:opacity-60"
                  >
                    {shiftBusy === 'check_in' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <LogIn className="h-4 w-4" />
                    )}
                    {shiftBusy === 'check_in' ? 'Checking in...' : 'Check In'}
                  </button>
                )}

                {activeShift?.status === 'Working' && (
                  <>
                    <button
                      type="button"
                      disabled={shiftBusy !== null}
                      onClick={() => void triggerShiftAction('break_start')}
                      className="mainline-btn-outline inline-flex h-10 items-center gap-1.5 rounded-[12px] px-4 text-[13px] font-medium disabled:opacity-60"
                    >
                      {shiftBusy === 'break_start' ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Coffee className="h-4 w-4 text-[#D97706]" />
                      )}
                      {shiftBusy === 'break_start' ? 'Starting break...' : 'Take Break'}
                    </button>
                    <button
                      type="button"
                      disabled={shiftBusy !== null}
                      onClick={() => void triggerShiftAction('check_out')}
                      className="h-10 inline-flex items-center gap-1.5 rounded-[12px] bg-[#18181B] px-4 text-[13px] font-medium text-white hover:bg-black disabled:opacity-60"
                    >
                      {shiftBusy === 'check_out' ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <LogOut className="h-4 w-4" />
                      )}
                      {shiftBusy === 'check_out' ? 'Checking out...' : 'Check Out'}
                    </button>
                  </>
                )}

                {activeShift?.status === 'On Break' && (
                  <>
                    <button
                      type="button"
                      disabled={shiftBusy !== null}
                      onClick={() => void triggerShiftAction('break_end')}
                      className="mainline-btn-primary inline-flex h-10 items-center gap-1.5 rounded-[12px] px-4 text-[13px] font-medium disabled:opacity-60"
                    >
                      {shiftBusy === 'break_end' ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Play className="h-4 w-4" />
                      )}
                      {shiftBusy === 'break_end' ? 'Resuming...' : 'Break Out'}
                    </button>
                    <button
                      type="button"
                      disabled={shiftBusy !== null}
                      onClick={() => void triggerShiftAction('check_out')}
                      className="h-10 inline-flex items-center gap-1.5 rounded-[12px] bg-[#18181B] px-4 text-[13px] font-medium text-white hover:bg-black disabled:opacity-60"
                    >
                      {shiftBusy === 'check_out' ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <LogOut className="h-4 w-4" />
                      )}
                      {shiftBusy === 'check_out' ? 'Checking out...' : 'Check Out'}
                    </button>
                  </>
                )}
              </div>

              {todayShifts.length > 0 && (
                <div className="rounded-[12px] border border-black/[0.08] bg-[#FAFAFA] p-3 space-y-2 max-h-[160px] overflow-y-auto">
                  <p className="text-[11px] font-semibold text-[#737373] uppercase tracking-wider">
                    Today&apos;s shift log ({todayIst})
                  </p>
                  <div className="divide-y divide-black/[0.06] text-[12px] tabular-nums">
                    {todayShifts.map((s) => {
                      const breaks = parseShiftBreaks(s.breaksJson);
                      const breakMins = computeBreakMinutes(breaks, s.checkOutAt ?? undefined);
                      return (
                        <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                          <span className="text-[#24292F]">
                            In <strong className="text-black">{formatIstClock(s.checkInAt)}</strong>
                            {' · '}Out{' '}
                            <strong className="text-black">
                              {s.checkOutAt ? formatIstClock(s.checkOutAt) : 'Active'}
                            </strong>
                          </span>
                          <span className="text-[#737373]">
                            {breaks.length} break{breaks.length === 1 ? '' : 's'}
                            {breakMins > 0 ? ` (${breakMins} min)` : ''} · {s.status}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="md:col-span-4 flex flex-col items-center justify-center rounded-[14px] border border-black/[0.08] bg-[#FAFAFA] p-4 text-center">
              <QrPass value={staffQrToken} size={136} label={`${actorName} entry pass`} />
              <p className="text-[12px] font-semibold text-black mt-2">Staff entry QR pass</p>
              <p className="text-[11px] text-[#737373] mt-0.5">
                Scan at turnstile for gym entry
              </p>
            </div>
          </div>
        </section>
      )}

      {feedback && (
        <div
          role={feedback.tone === 'error' ? 'alert' : 'status'}
          className={`flex items-start gap-2.5 rounded-[12px] px-4 py-3 text-[13px] font-medium ${
            feedback.tone === 'error'
              ? 'bg-red-50 text-[#DC2626]'
              : feedback.tone === 'warning'
                ? 'bg-amber-50 text-[#D97706]'
                : 'bg-emerald-50 text-[#16A34A]'
          }`}
        >
          {feedback.tone === 'error' ? (
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
          ) : feedback.tone === 'warning' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {blockedMember && canOverride && (
        <div className="mainline-surface rounded-[16px] p-5 border border-[#DC2626]/30 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[14px] font-semibold text-black">
                Staff override required for {blockedMember.fullName} ({blockedMember.status})
              </p>
              <p className="text-[12px] text-[#737373]">
                Expired or frozen check-ins require a logged override reason.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBlockedMember(null)}
              className="text-[12px] text-[#737373] hover:text-black"
            >
              Dismiss
            </button>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              aria-label="Override reason"
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              placeholder="Enter reason (e.g. Renewal UPI transfer pending verification)"
              className="flex-1 h-11 rounded-[12px] border border-black/15 bg-white px-3.5 text-[14px] text-black focus:border-[#2667FF] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void attemptCheckIn(blockedMember, 'Manual', overrideReason)}
              className="mainline-btn-primary h-11 rounded-[12px] px-4 text-[14px] font-medium whitespace-nowrap shrink-0"
            >
              Approve override
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Manual Member Lookup */}
        <section className="lg:col-span-7 mainline-surface rounded-[16px] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="font-display text-[18px] font-semibold tracking-[-0.025em] text-black">
              Member floor lookup
            </h2>
            <span className="text-[12px] text-[#737373] tabular-nums">
              {filteredMembers.length} club members
            </span>
          </div>

          <form onSubmit={handleSearchSubmit} className="mb-4">
            <div className="flex h-11 w-full items-center gap-2 rounded-[12px] border border-black/15 bg-white px-3.5 focus-within:border-[#2667FF]">
              <Search className="h-4 w-4 text-[#737373] shrink-0" />
              <input
                type="search"
                aria-label="Search member"
                value={scanQuery}
                onChange={(e) => setScanQuery(e.target.value)}
                placeholder="Search by member name, code (IFC-1001), or phone..."
                className="w-full h-full bg-transparent text-[14px] text-black placeholder:text-[#737373] focus:outline-none"
              />
            </div>
          </form>

          <div className="divide-y divide-black/[0.06] max-h-[420px] overflow-y-auto pr-1">
            {filteredMembers.map((member) => {
              const dues = duesByMember.get(member.id) ?? 0;
              const isInside = liveInside.some((a) => a.memberId === member.id);
              const homeBranchName = branchById.get(member.branchId)?.name ?? 'Home branch';
              const isVisiting = member.branchId !== deskBranchId;
              return (
                <div
                  key={member.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[14px] font-medium text-black truncate">
                        {member.fullName}
                      </p>
                      <span className="font-mono text-[11px] text-[#737373] tabular-nums">
                        {member.memberCode}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#737373] tabular-nums">
                      <span
                        className={
                          member.status === 'Active'
                            ? 'text-[#16A34A] font-medium'
                            : member.status === 'Frozen'
                              ? 'text-[#D97706] font-medium'
                              : 'text-[#DC2626] font-medium'
                        }
                      >
                        {member.status}
                      </span>{' '}
                      · Home: {homeBranchName}
                      {isVisiting ? (
                        <span className="font-medium text-[#0550AE]">
                          {' '}
                          · Visiting {deskBranchName}
                        </span>
                      ) : null}
                      {' '}· {member.planName}
                      {canViewDues && dues > 0 ? ` · Due ${formatInr(dues)}` : ''}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={busyId === member.id || isInside}
                    onClick={() => void attemptCheckIn(member, 'Manual')}
                    className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] px-3.5 text-[13px] font-medium whitespace-nowrap shrink-0 ${
                      isInside
                        ? 'bg-[#F4F4F5] text-[#737373] cursor-default'
                        : member.status === 'Active'
                          ? 'mainline-btn-primary'
                          : 'mainline-btn-outline'
                    }`}
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    {isInside
                      ? 'Already on floor'
                      : busyId === member.id
                        ? 'Checking in...'
                        : 'Check in'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Live Floor Occupancy & History */}
        <section className="lg:col-span-5 space-y-4">
          <div className="mainline-surface rounded-[16px] p-5 sm:p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-[18px] font-semibold tracking-[-0.025em] text-black">
                Currently in gym
              </h2>
              <span className="font-mono text-[14px] font-semibold text-[#2667FF] tabular-nums">
                {liveInside.length} active
              </span>
            </div>

            {liveInside.length === 0 ? (
              <p className="text-[13px] text-[#737373] py-4">
                No members currently checked in.
              </p>
            ) : (
              <div className="divide-y divide-black/[0.06] max-h-[380px] overflow-y-auto pr-1">
                {liveInside.map((rec) => {
                  const checkedInAt = branchById.get(rec.branchId)?.name ?? 'Studio';
                  const homeBranchId = memberHomeBranchById.get(rec.memberId);
                  const homeBranchName =
                    homeBranchId !== undefined ? branchById.get(homeBranchId)?.name : undefined;
                  const isVisiting =
                    homeBranchId !== undefined && homeBranchId !== rec.branchId;
                  return (
                    <div key={rec.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="text-[14px] font-medium text-black truncate">
                          {rec.memberName}
                        </p>
                        <p className="text-[12px] text-[#737373] tabular-nums">
                          {rec.memberCode} · Checked in at{' '}
                          <span className="font-medium text-black">{checkedInAt}</span>
                          {isVisiting && homeBranchName ? (
                            <span className="text-[#0550AE]">
                              {' '}
                              · Visiting from {homeBranchName}
                            </span>
                          ) : null}
                          {' '}· {rec.method}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onCheckOut(rec.id)}
                        className="mainline-btn-outline inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-[12px] font-medium whitespace-nowrap shrink-0"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Check out
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mainline-surface rounded-[16px] p-5 sm:p-6">
            <h3 className="font-display text-[16px] font-semibold tracking-[-0.025em] text-black mb-3">
              Recent attendance log
            </h3>
            <div className="divide-y divide-black/[0.06]">
              {attendance.slice(0, 8).map((rec) => {
                const checkedInAt = branchById.get(rec.branchId)?.name ?? 'Studio';
                const homeBranchId = memberHomeBranchById.get(rec.memberId);
                const isVisiting =
                  homeBranchId !== undefined && homeBranchId !== rec.branchId;
                return (
                  <div
                    key={rec.id}
                    className="py-2.5 text-[13px] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-black truncate">{rec.memberName}</p>
                      <p className="text-[12px] text-[#737373]">
                        Checked in at {checkedInAt}
                        {isVisiting ? ' (Visiting)' : ''} · {rec.method}
                        {rec.overrideReason ? ` · Override: ${rec.overrideReason}` : ''}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-[#24292F] tabular-nums shrink-0">
                      {rec.checkOutAt ? 'Completed' : 'In studio'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

