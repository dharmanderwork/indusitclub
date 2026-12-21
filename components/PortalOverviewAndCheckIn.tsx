'use client';

import { useCallback, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  LogOut,
  MapPin,
  QrCode,
  Search,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import type {
  AttendanceRecordItem,
  BranchRecord,
  InvoiceRecord,
  MemberRecord,
  PortalSection,
  PtSessionRecord,
  TenantRecord,
} from '@/lib/types';
import {
  evaluateCheckInEligibility,
  evaluateCrossBranchCheckIn,
  formatInr,
  resolveMemberByQrOrQuery,
} from '@/lib/gym-rules';
import { QrScannerPanel } from './QrScannerPanel';

interface OverviewProps {
  tenant: TenantRecord;
  branches: BranchRecord[];
  members: MemberRecord[];
  allMembers: MemberRecord[];
  invoices: InvoiceRecord[];
  attendance: AttendanceRecordItem[];
  ptSessions: PtSessionRecord[];
  onNavigate: (section: PortalSection) => void;
}

export function PortalOverviewView({
  tenant,
  branches,
  members,
  allMembers,
  invoices,
  attendance,
  ptSessions,
  onNavigate,
}: OverviewProps) {
  const activeMembers = members.filter((m) => m.status === 'Active');
  const attentionMembers = members.filter(
    (m) => m.status === 'Expired' || m.status === 'Frozen',
  );
  const liveInside = attendance.filter((a) => !a.checkOutAt);
  const totalCollected = invoices.reduce((sum, i) => sum + i.paidInr, 0);
  const totalDue = invoices.reduce((sum, i) => sum + i.balanceDueInr, 0);
  const upcomingSessions = ptSessions.filter((s) => s.status === 'Scheduled');

  const branchNameById = useMemo(
    () => new Map(branches.map((b) => [b.id, b.name])),
    [branches],
  );
  const memberHomeBranchById = useMemo(
    () => new Map(allMembers.map((m) => [m.id, m.branchId])),
    [allMembers],
  );

  const branchOccupancy = branches.map((b) => {
    const inside = liveInside.filter((a) => a.branchId === b.id).length;
    const pct = Math.min(100, Math.round((inside / Math.max(1, b.capacity)) * 100));
    return { branch: b, inside, pct };
  });

  const weeklyFootfall = [
    { day: 'Mon', visits: 64 },
    { day: 'Tue', visits: 72 },
    { day: 'Wed', visits: 68 },
    { day: 'Thu', visits: 81 },
    { day: 'Fri', visits: 77 },
    { day: 'Sat', visits: 94 },
    { day: 'Sun', visits: Math.max(42, liveInside.length * 14) },
  ];
  const maxVisits = Math.max(...weeklyFootfall.map((d) => d.visits), 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-[12px] text-[#737373]">
            {tenant.name} · {tenant.domain} · GST {tenant.gstRate}% ({tenant.gstNumber})
          </p>
          <h1 className="font-display text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-black">
            Operations overview
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('checkin')}
            className="mainline-btn-primary inline-flex h-10 items-center gap-2 rounded-[12px] px-4 text-[14px] font-medium whitespace-nowrap shrink-0"
          >
            <QrCode className="h-4 w-4" />
            Quick check-in
          </button>
          <button
            type="button"
            onClick={() => onNavigate('members')}
            className="mainline-btn-outline inline-flex h-10 items-center gap-2 rounded-[12px] px-4 text-[14px] font-medium whitespace-nowrap shrink-0"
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
            {members.length} total · {attentionMembers.length} frozen/expired
          </p>
        </div>

        <div className="mainline-surface rounded-[16px] p-4 sm:p-5">
          <p className="text-[12px] font-medium text-[#737373]">Live floor occupancy</p>
          <p className="font-display mt-2 text-[26px] font-semibold tracking-[-0.025em] text-[#2667FF] tabular-nums">
            {liveInside.length}
          </p>
          <p className="mt-1 text-[12px] text-[#24292F] tabular-nums">
            Across {branches.length} open branches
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
            {upcomingSessions.length} PT/care sessions scheduled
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
            <span className="text-[12px] text-[#737373]">Peak window: 06:30–09:00 IST</span>
          </div>
          <div className="grid grid-cols-7 gap-2 items-end h-36 pt-4">
            {weeklyFootfall.map((item) => {
              const heightPct = Math.round((item.visits / maxVisits) * 100);
              return (
                <div key={item.day} className="flex flex-col items-center gap-1.5 h-full justify-end">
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
        <section className="lg:col-span-6 mainline-surface rounded-[16px] p-5 sm:p-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-[18px] font-semibold tracking-[-0.025em] text-black">
              Memberships needing attention
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('billing')}
              className="text-[13px] font-medium text-[#0550AE] hover:underline whitespace-nowrap"
            >
              View dues
            </button>
          </div>
          {attentionMembers.length === 0 ? (
            <p className="text-[13px] text-[#737373] py-4">
              All memberships in this branch are currently active.
            </p>
          ) : (
            <div className="divide-y divide-black/[0.06]">
              {attentionMembers.map((m) => (
                <div key={m.id} className="flex items-center justify-between py-3 gap-3">
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium text-black truncate">{m.fullName}</p>
                    <p className="text-[12px] text-[#737373] tabular-nums">
                      {m.memberCode} · {m.planName} · Ended {m.endDate}
                    </p>
                  </div>
                  <span
                    className={`text-[12px] font-medium whitespace-nowrap shrink-0 ${
                      m.status === 'Expired' ? 'text-[#DC2626]' : 'text-[#D97706]'
                    }`}
                  >
                    {m.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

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
          <div className="divide-y divide-black/[0.06]">
            {attendance.slice(0, 5).map((rec) => {
              const checkInBranchName = branchNameById.get(rec.branchId) ?? 'Studio';
              const homeBranchId = memberHomeBranchById.get(rec.memberId);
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
            })}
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
  onCheckIn,
  onCheckOut,
}: CheckInProps) {
  const [scanQuery, setScanQuery] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [blockedMember, setBlockedMember] = useState<MemberRecord | null>(null);
  const [overrideReason, setOverrideReason] = useState('');
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'warning' | 'error';
    message: string;
  } | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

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

  const duesByMember = useMemo(() => {
    const map = new Map<number, number>();
    for (const inv of allInvoices) {
      map.set(inv.memberId, (map.get(inv.memberId) ?? 0) + inv.balanceDueInr);
    }
    return map;
  }, [allInvoices]);

  // Front desk can look up & scan ANY club member across all branches (cross-branch check-in)
  const filteredMembers = useMemo(() => {
    const q = scanQuery.trim().toLowerCase();
    if (!q) return allMembers;
    return allMembers.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        m.memberCode.toLowerCase().includes(q) ||
        m.qrToken.toLowerCase().includes(q) ||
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
              message: `${member.fullName} checked in at ${deskBranchName} (Visiting from ${homeBranchName}) · Same-day PT program access unlocked under membership.${dues > 0 ? ` · Due ${formatInr(dues)}` : ''}`,
            });
          } else {
            setFeedback({
              tone: res.warning ? 'warning' : 'success',
              message: res.warning
                ? `${member.fullName} checked in at ${deskBranchName} — ${res.warning}`
                : `${member.fullName} (${member.memberCode}) checked in at ${deskBranchName} via ${method}.`,
            });
          }
        }
      } finally {
        setBusyId(null);
      }
    },
    [branchById, canOverride, deskBranchId, deskBranchName, duesByMember, liveInside, onCheckIn],
  );

  const handleDecodedQr = useCallback(
    (rawToken: string) => {
      setScanQuery(rawToken);
      const matched = resolveMemberByQrOrQuery(allMembers, rawToken);
      if (!matched) {
        setFeedback({
          tone: 'error',
          message: `QR code "${rawToken}" did not match any active club member pass.`,
        });
        return;
      }
      void attemptCheckIn(matched, 'QR');
    },
    [allMembers, attemptCheckIn],
  );

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const matched = resolveMemberByQrOrQuery(allMembers, scanQuery);
    if (matched) {
      void attemptCheckIn(matched, 'QR');
    } else if (filteredMembers.length === 1) {
      void attemptCheckIn(filteredMembers[0], 'Manual');
    } else if (scanQuery.trim()) {
      setFeedback({
        tone: 'error',
        message: 'No exact QR pass or member code matched. Select a member below or scan their QR.',
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-[12px] text-[#737373] flex flex-wrap items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#2667FF]" />
            <span>
              Active desk: <strong className="font-medium text-black">{deskBranchName}</strong>
              {activeDeskBranch ? ` (${activeDeskBranch.code})` : ''} · Members from any branch can check in here
            </span>
          </p>
          <h1 className="font-display mt-1 text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-black">
            Member check-in desk
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setScannerOpen((prev) => !prev)}
          className="mainline-btn-primary inline-flex h-10 items-center justify-center gap-2 rounded-[12px] px-4 text-[14px] font-medium whitespace-nowrap shrink-0"
        >
          <Camera className="h-4 w-4" />
          {scannerOpen ? 'Close QR scanner' : 'Scan customer QR'}
        </button>
      </div>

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
                SRS Rule 2: Expired or frozen check-ins require a logged override reason.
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
        {/* Scanner & Member Lookup */}
        <section className="lg:col-span-7 mainline-surface rounded-[16px] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="font-display text-[18px] font-semibold tracking-[-0.025em] text-black">
              Scan QR pass or search member
            </h2>
            <span className="text-[12px] text-[#737373] tabular-nums">
              {filteredMembers.length} club members
            </span>
          </div>

          {scannerOpen && (
            <QrScannerPanel
              deskBranchName={deskBranchName}
              onScan={handleDecodedQr}
              onClose={() => setScannerOpen(false)}
            />
          )}

          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2 mb-4">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#737373]" />
              <input
                type="search"
                aria-label="Scan QR token or search member"
                value={scanQuery}
                onChange={(e) => setScanQuery(e.target.value)}
                placeholder="Scan QR token (INDUSFIT:IFC-1001:BLR-KOR) & press Enter, or search name..."
                className="w-full h-11 rounded-[12px] border border-black/15 bg-white pl-10 pr-3.5 text-[14px] text-black placeholder:text-[#737373] focus:border-[#2667FF] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="mainline-btn-outline inline-flex h-11 items-center justify-center gap-1.5 rounded-[12px] px-4 text-[13px] font-medium whitespace-nowrap shrink-0"
            >
              <QrCode className="h-4 w-4 text-[#2667FF]" />
              Verify &amp; check in
            </button>
          </form>

          <div className="divide-y divide-black/[0.06]">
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
                          · Visiting {deskBranchName} (same-day PT enabled)
                        </span>
                      ) : null}
                      {' '}· {member.planName}
                      {dues > 0 ? ` · Due ${formatInr(dues)}` : ''}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={busyId === member.id || isInside}
                    onClick={() => void attemptCheckIn(member, 'QR')}
                    className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-[12px] px-3.5 text-[13px] font-medium whitespace-nowrap shrink-0 ${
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
                        : 'QR Check-in'}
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
                No members currently checked in. Scan a QR pass to record entry.
              </p>
            ) : (
              <div className="divide-y divide-black/[0.06]">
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

