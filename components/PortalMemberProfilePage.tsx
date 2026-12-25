'use client';

import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Dumbbell,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  QrCode,
  Snowflake,
  UserCheck,
} from 'lucide-react';
import type {
  AssessmentRecord,
  AttendanceRecordItem,
  BranchRecord,
  FitnessTestSnapshotRecord,
  InvoiceRecord,
  MemberRecord,
  PaymentRecord,
  PtPackageRecord,
  PtPurchaseRecord,
  PtSessionRecord,
  TrainerRecord,
  UserRole,
} from '@/lib/types';
import {
  formatInr,
  getMemberTypeLabel,
  getOngoingPtPurchase,
  resolveBodyStatsDisplay,
  ROLE_META,
} from '@/lib/gym-rules';
import { QrPass } from './QrPass';
import { AttendanceCalendarView } from './AttendanceCalendarView';

interface PortalMemberProfilePageProps {
  actorRole: UserRole;
  member: MemberRecord;
  branches: BranchRecord[];
  trainers: TrainerRecord[];
  ptPackages?: PtPackageRecord[];
  attendance: AttendanceRecordItem[];
  invoices: InvoiceRecord[];
  payments: PaymentRecord[];
  ptPurchases: PtPurchaseRecord[];
  ptSessions: PtSessionRecord[];
  assessments: AssessmentRecord[];
  fitnessSnapshots?: FitnessTestSnapshotRecord[];
  canAccessSensitiveAssessments: boolean;
  canFreezeOrRenew: boolean;
  canViewBillingSummary: boolean;
  canEditMember: boolean;
  canResetMemberPassword: boolean;
  showPricing?: boolean;
  isBranchLocked?: boolean;
  onBack: () => void;
  onOpenAssessments?: (memberId: number) => void;
  onFreezeOrRenew: (payload: {
    memberId: number;
    mode: 'freeze' | 'renew';
    days: number;
    reason: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onUpdateMember?: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
  onAssignPtPackage?: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
  onUpdateOngoingPtPackage?: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
  onResetMemberPassword?: (payload: {
    memberId: number;
    newPassword: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

type ProfileTab = 'pass' | 'calendar' | 'pt' | 'payments' | 'edit' | 'password';

export function PortalMemberProfilePage({
  actorRole,
  member,
  branches,
  trainers,
  ptPackages = [],
  attendance,
  invoices,
  payments,
  ptPurchases,
  ptSessions,
  assessments,
  fitnessSnapshots = [],
  canAccessSensitiveAssessments,
  canFreezeOrRenew,
  canViewBillingSummary,
  canEditMember,
  canResetMemberPassword,
  showPricing = false,
  isBranchLocked = false,
  onBack,
  onOpenAssessments,
  onFreezeOrRenew,
  onUpdateMember,
  onAssignPtPackage,
  onUpdateOngoingPtPackage,
  onResetMemberPassword,
}: PortalMemberProfilePageProps) {
  const [activeTab, setActiveTab] = useState<ProfileTab>('pass');
  const [freezeDays, setFreezeDays] = useState(14);
  const [freezeReason, setFreezeReason] = useState('');
  const [freezeMsg, setFreezeMsg] = useState('');
  const [freezeErr, setFreezeErr] = useState('');

  // Edit form state
  const [editName, setEditName] = useState(member.fullName);
  const [editPhone, setEditPhone] = useState(member.phone);
  const [editEmail, setEditEmail] = useState(member.email);
  const [editGender, setEditGender] = useState(member.gender || 'Prefer not to say');
  const [editDob, setEditDob] = useState(member.dob || '1995-01-01');
  const [editEmergency, setEditEmergency] = useState(member.emergencyContact || '');
  const [editAddress, setEditAddress] = useState(member.address || '');
  const [editBranchId, setEditBranchId] = useState<number>(member.branchId);
  const [editTrainerId, setEditTrainerId] = useState<string>(
    member.assignedTrainerId ? String(member.assignedTrainerId) : '',
  );
  const [editWeightKg, setEditWeightKg] = useState<string>(
    member.weightKg > 0 ? String(member.weightKg) : '',
  );
  const [editBodyFatPct, setEditBodyFatPct] = useState<string>(
    member.bodyFatPct > 0 ? String(member.bodyFatPct) : '',
  );
  const [editGoals, setEditGoals] = useState(member.goals || '');
  const [editHealth, setEditHealth] = useState(member.healthNotes || '');
  const [editBusy, setEditBusy] = useState(false);
  const [editMsg, setEditMsg] = useState('');
  const [editErr, setEditErr] = useState('');

  // Assign PT package form state
  const [ptPkgId, setPtPkgId] = useState<string>(ptPackages[0] ? String(ptPackages[0].id) : '');
  const [ptTrainerId, setPtTrainerId] = useState<string>(
    member.assignedTrainerId ? String(member.assignedTrainerId) : '',
  );
  const [ptPaidNow, setPtPaidNow] = useState<string>('');
  const [ptPaymentMode, setPtPaymentMode] = useState<string>('UPI');
  const [ptBusy, setPtBusy] = useState(false);
  const [ptMsg, setPtMsg] = useState('');
  const [ptErr, setPtErr] = useState('');

  // Reset password state
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [passBusy, setPassBusy] = useState(false);
  const [passMsg, setPassMsg] = useState('');
  const [passErr, setPassErr] = useState('');

  const branchMap = useMemo(() => new Map(branches.map((b) => [b.id, b.name])), [branches]);
  const activeTrainers = useMemo(
    () => trainers.filter((t) => t.isActive && t.roleType === 'Trainer'),
    [trainers],
  );
  const assignedTrainer = trainers.find((t) => t.id === member.assignedTrainerId);
  const memberAttendance = useMemo(
    () => attendance.filter((a) => a.memberId === member.id),
    [attendance, member.id],
  );
  const memberPurchases = useMemo(
    () => ptPurchases.filter((p) => p.memberId === member.id),
    [ptPurchases, member.id],
  );
  const ongoingPtPurchase = useMemo(
    () => getOngoingPtPurchase(member.id, ptPurchases),
    [member.id, ptPurchases],
  );
  const isPtClient = Boolean(ongoingPtPurchase);
  const memberSessions = useMemo(
    () => ptSessions.filter((s) => s.memberId === member.id),
    [ptSessions, member.id],
  );
  const memberInvoices = useMemo(
    () => invoices.filter((i) => i.memberId === member.id),
    [invoices, member.id],
  );
  const memberPayments = useMemo(
    () => payments.filter((p) => p.memberId === member.id),
    [payments, member.id],
  );
  const parqRecord = assessments.find(
    (a) => a.memberId === member.id && a.assessmentType === 'PARQ',
  );
  const latestSnapshot = useMemo(
    () =>
      fitnessSnapshots
        .filter((s) => s.memberId === member.id)
        .sort((a, b) => b.assessmentDate.localeCompare(a.assessmentDate))[0] ?? null,
    [fitnessSnapshots, member.id],
  );
  const bodyStats = resolveBodyStatsDisplay({
    memberWeightKg: member.weightKg,
    memberBodyFatPct: member.bodyFatPct,
    latestSnapshot,
  });
  const memberTypeLabel = getMemberTypeLabel(member.id, ptPurchases);
  const isPendingApproval = member.status === 'Pending Approval';
  const totalDue = memberInvoices.reduce((s, i) => s + i.balanceDueInr, 0);
  const totalPaid = memberInvoices.reduce((s, i) => s + i.paidInr, 0);
  const selectedPtPackage = ptPackages.find((p) => String(p.id) === ptPkgId);

  // Ongoing PT package update form state
  const [updPkgId, setUpdPkgId] = useState<string>(
    ongoingPtPurchase ? String(ongoingPtPurchase.packageId) : '',
  );
  const [updTrainerId, setUpdTrainerId] = useState<string>(
    ongoingPtPurchase ? String(ongoingPtPurchase.trainerId) : '',
  );
  const [updTotal, setUpdTotal] = useState<string>(
    ongoingPtPurchase ? String(ongoingPtPurchase.totalSessions) : '',
  );
  const [updRemaining, setUpdRemaining] = useState<string>(
    ongoingPtPurchase ? String(ongoingPtPurchase.remainingSessions) : '',
  );
  const [updValidUntil, setUpdValidUntil] = useState<string>(
    ongoingPtPurchase ? ongoingPtPurchase.validUntil : '',
  );
  const [confirmEndPt, setConfirmEndPt] = useState(false);

  async function handleUpdateOngoingPt(e: React.FormEvent) {
    e.preventDefault();
    if (!onUpdateOngoingPtPackage || !ongoingPtPurchase) return;
    setPtBusy(true);
    setPtErr('');
    setPtMsg('');
    const res = await onUpdateOngoingPtPackage({
      memberId: member.id,
      purchaseId: ongoingPtPurchase.id,
      packageId: updPkgId ? Number(updPkgId) : ongoingPtPurchase.packageId,
      trainerId: updTrainerId ? Number(updTrainerId) : ongoingPtPurchase.trainerId,
      totalSessions: updTotal === '' ? ongoingPtPurchase.totalSessions : Number(updTotal),
      remainingSessions:
        updRemaining === '' ? ongoingPtPurchase.remainingSessions : Number(updRemaining),
      validUntil: updValidUntil || ongoingPtPurchase.validUntil,
    });
    setPtBusy(false);
    if (!res.ok) {
      setPtErr(res.error ?? 'Could not update ongoing PT package.');
    } else {
      setPtMsg('Ongoing PT package updated successfully.');
    }
  }

  async function handleEndOngoingPt() {
    if (!onUpdateOngoingPtPackage || !ongoingPtPurchase) return;
    setPtBusy(true);
    setPtErr('');
    setPtMsg('');
    const res = await onUpdateOngoingPtPackage({
      memberId: member.id,
      purchaseId: ongoingPtPurchase.id,
      cancel: true,
    });
    setPtBusy(false);
    setConfirmEndPt(false);
    if (!res.ok) {
      setPtErr(res.error ?? 'Could not end ongoing PT package.');
    } else {
      setPtMsg('PT package ended and trainer unassigned.');
    }
  }

  async function handleAssignPt(e: React.FormEvent) {
    e.preventDefault();
    if (!onAssignPtPackage || !ptPkgId || !ptTrainerId) {
      setPtErr('Select a PT package and trainer.');
      return;
    }
    setPtBusy(true);
    setPtErr('');
    setPtMsg('');
    const res = await onAssignPtPackage({
      memberId: member.id,
      packageId: Number(ptPkgId),
      trainerId: Number(ptTrainerId),
      paymentMode: ptPaymentMode,
      paidNowInr: ptPaidNow.trim() === '' ? -1 : Math.max(0, Number(ptPaidNow)),
    });
    setPtBusy(false);
    if (!res.ok) {
      setPtErr(res.error ?? 'Could not assign PT package.');
    } else {
      setPtMsg('PT package assigned and separate PT invoice generated.');
      setPtPaidNow('');
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!onUpdateMember) return;
    setEditBusy(true);
    setEditMsg('');
    setEditErr('');
    const res = await onUpdateMember({
      memberId: member.id,
      fullName: editName.trim(),
      phone: editPhone.trim(),
      email: editEmail.trim(),
      gender: editGender,
      dob: editDob,
      emergencyContact: editEmergency.trim(),
      address: editAddress.trim(),
      branchId: editBranchId,
      ...(isPtClient ? { assignedTrainerId: editTrainerId ? Number(editTrainerId) : null } : {}),
      weightKg: editWeightKg.trim() === '' ? 0 : Math.max(0, Number(editWeightKg)),
      bodyFatPct: editBodyFatPct.trim() === '' ? 0 : Math.max(0, Number(editBodyFatPct)),
      goals: editGoals.trim(),
      ...(canAccessSensitiveAssessments ? { healthNotes: editHealth.trim() } : {}),
    });
    setEditBusy(false);
    if (!res.ok) {
      setEditErr(res.error ?? 'Could not update member profile.');
    } else {
      setEditMsg('Member profile and body stats saved.');
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!onResetMemberPassword) return;
    setPassErr('');
    setPassMsg('');
    if (newPass.length < 8) {
      setPassErr('Password must be at least 8 characters.');
      return;
    }
    if (newPass !== confirmPass) {
      setPassErr('Passwords do not match.');
      return;
    }
    setPassBusy(true);
    const res = await onResetMemberPassword({ memberId: member.id, newPassword: newPass });
    setPassBusy(false);
    if (!res.ok) {
      setPassErr(res.error ?? 'Could not reset member password.');
    } else {
      setPassMsg(`Login password updated for ${member.fullName}.`);
      setNewPass('');
      setConfirmPass('');
    }
  }

  const tabs: Array<{ id: ProfileTab; label: string; icon: typeof QrCode }> = [
    { id: 'pass', label: 'Pass & Details', icon: QrCode },
    { id: 'calendar', label: 'Attendance Calendar', icon: CalendarDays },
  ];
  if (isPtClient || canEditMember) {
    tabs.push({
      id: 'pt',
      label: isPtClient ? `PT Package (${memberSessions.length})` : 'Assign PT',
      icon: Dumbbell,
    });
  }
  if (canViewBillingSummary) {
    tabs.push({ id: 'payments', label: `Payments (${memberInvoices.length})`, icon: CreditCard });
  }
  if (canEditMember && onUpdateMember) {
    tabs.push({ id: 'edit', label: isPtClient ? 'Edit & Trainer' : 'Edit Profile', icon: Edit3 });
  }
  if (canResetMemberPassword && onResetMemberPassword) {
    tabs.push({ id: 'password', label: 'Reset Password', icon: KeyRound });
  }

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="mainline-btn-outline inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-medium"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to members
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {canAccessSensitiveAssessments && onOpenAssessments && (
            <button
              type="button"
              onClick={() => onOpenAssessments(member.id)}
              className="mainline-btn-primary inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3.5 text-[13px] font-medium"
            >
              <ClipboardCheck className="h-4 w-4" />
              Assessments &amp; PAR-Q
            </button>
          )}
        </div>
      </div>

      {/* Hero Profile Header */}
      <section className="liquid-glass-featured rounded-[20px] p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-white/80">
              <span className="font-mono">{member.memberCode}</span>
              <span>·</span>
              <span>{branchMap.get(member.branchId) ?? 'Studio'}</span>
              <span>·</span>
              <span className="font-semibold text-white">{member.status}</span>
              <span>·</span>
              <span>{memberTypeLabel}</span>
            </div>
            <h1 className="font-display mt-1 text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-white truncate">
              {member.fullName}
            </h1>
            <p className="text-[13px] text-white/85 mt-0.5">
              {member.planName} · Valid through {member.endDate}
              {isPtClient && assignedTrainer ? (
                <>
                  {' '}· Coach: <strong className="font-semibold text-white">{assignedTrainer.fullName}</strong>
                </>
              ) : null}
            </p>
          </div>
          <div
            className={`grid ${
              isPtClient ? 'grid-cols-3' : 'grid-cols-2'
            } gap-4 border-t md:border-t-0 border-white/20 pt-3 md:pt-0 tabular-nums shrink-0`}
          >
            <div>
              <p className="text-[11px] text-white/75">Check-ins</p>
              <p className="font-display text-[20px] font-semibold text-white">
                {memberAttendance.length}
              </p>
            </div>
            {isPtClient && ongoingPtPurchase && (
              <div>
                <p className="text-[11px] text-white/75">PT Left</p>
                <p className="font-display text-[20px] font-semibold text-white">
                  {ongoingPtPurchase.remainingSessions}/{ongoingPtPurchase.totalSessions}
                </p>
              </div>
            )}
            <div>
              <p className="text-[11px] text-white/75">PAR-Q</p>
              <p className="font-display text-[15px] font-semibold text-white mt-0.5">
                {parqRecord?.medicalClearanceStatus === 'Requires Medical Clearance'
                  ? 'Review'
                  : parqRecord?.medicalClearanceStatus ?? 'Pending'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-[12px] bg-[#F4F4F5] p-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[12px] sm:text-[13px] font-medium transition-colors ${
                active ? 'bg-white text-black shadow-xs' : 'text-[#737373] hover:text-black'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Pass & Member Details */}
      {activeTab === 'pass' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-5 liquid-glass-card rounded-[18px] p-6 flex flex-col items-center justify-center text-center space-y-3">
            <p className="text-[12px] font-medium text-[#737373]">Digital Membership Pass</p>
            <div className={isPendingApproval ? 'opacity-45 pointer-events-none select-none' : ''}>
              <QrPass value={member.qrToken} label={member.fullName} />
            </div>
            <div className="space-y-0.5">
              <p className="font-mono text-[12px] text-[#24292F]">{member.qrToken}</p>
              <p className="text-[12px] text-[#737373]">
                {isPendingApproval
                  ? 'QR pass activates after onboarding approval'
                  : 'Scan at any club branch desk for check-in'}
              </p>
            </div>
          </section>

          <div className="lg:col-span-7 space-y-4">
            <section className="liquid-glass-card rounded-[18px] p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-[17px] font-semibold text-black">
                Pass &amp; profile details
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-[13px] tabular-nums">
                <div>
                  <p className="text-[11px] text-[#737373]">Full name</p>
                  <p className="font-medium text-black">{member.fullName}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#737373]">Member ID</p>
                  <p className="font-mono font-medium text-black">{member.memberCode}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#737373]">Status</p>
                  <p
                    className={`font-semibold ${
                      member.status === 'Active'
                        ? 'text-[#16A34A]'
                        : member.status === 'Pending Approval'
                          ? 'text-[#D97706]'
                          : 'text-[#DC2626]'
                    }`}
                  >
                    {member.status}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#737373]">Phone</p>
                  <p className="font-medium text-black">{member.phone}</p>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <p className="text-[11px] text-[#737373]">Email</p>
                  <p className="font-medium text-black break-all">{member.email}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#737373]">Gender / DOB</p>
                  <p className="font-medium text-black">
                    {member.gender} · {member.dob}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#737373]">Home branch</p>
                  <p className="font-medium text-black">
                    {branchMap.get(member.branchId) ?? 'Studio'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#737373]">Plan</p>
                  <p className="font-medium text-black">{member.planName}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#737373]">Pass validity</p>
                  <p className="font-medium text-black">
                    {isPendingApproval ? 'Pending approval' : `${member.startDate} → ${member.endDate}`}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#737373]">Frozen days</p>
                  <p className="font-medium text-black">{member.frozenDays} days</p>
                </div>
                {isPtClient && (
                  <div>
                    <p className="text-[11px] text-[#737373]">Assigned trainer</p>
                    <p className="font-medium text-[#2667FF]">
                      {assignedTrainer?.fullName ?? ongoingPtPurchase?.trainerName ?? '—'}
                    </p>
                  </div>
                )}
                <div>
                  <p className="text-[11px] text-[#737373]">Emergency contact</p>
                  <p className="font-medium text-black">{member.emergencyContact || 'Not added'}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#737373]">Body metrics</p>
                  <p className="font-medium text-black">
                    {bodyStats.hasStats ? bodyStats.label : 'Not recorded'}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-[11px] text-[#737373]">Fitness goals</p>
                  <p className="font-medium text-black">{member.goals || '—'}</p>
                </div>
              </div>

              {canAccessSensitiveAssessments && member.healthNotes && (
                <div className="rounded-[12px] border border-amber-200 bg-amber-50/70 p-3 text-[12px] text-[#92400E]">
                  <p className="font-semibold mb-0.5">Restricted Health Notes</p>
                  <p>{member.healthNotes}</p>
                </div>
              )}
              {!canAccessSensitiveAssessments && (
                <p className="text-[11px] text-[#737373]">
                  Viewing as {ROLE_META[actorRole].label}: sensitive PAR-Q medical answers and health notes remain hidden.
                </p>
              )}
            </section>

            {/* Freeze / Renew (hidden when Pending Approval) */}
            {canFreezeOrRenew && !isPendingApproval && (
              <section className="liquid-glass-card rounded-[18px] p-5 space-y-3">
                <div className="flex items-center gap-2 text-[14px] font-semibold text-black">
                  <Snowflake className="h-4 w-4 text-[#2667FF]" />
                  <span>Freeze or extend membership</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="number"
                    min={1}
                    max={180}
                    aria-label="Days to freeze or extend"
                    value={freezeDays}
                    onChange={(e) => setFreezeDays(Number(e.target.value))}
                    className="mainline-input tabular-nums"
                  />
                  <input
                    type="text"
                    aria-label="Reason"
                    value={freezeReason}
                    onChange={(e) => setFreezeReason(e.target.value)}
                    placeholder="Reason (travel, injury...)"
                    className="sm:col-span-2 mainline-input"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      setFreezeErr('');
                      setFreezeMsg('');
                      const res = await onFreezeOrRenew({
                        memberId: member.id,
                        mode: 'freeze',
                        days: freezeDays,
                        reason: freezeReason || 'Member travel hold',
                      });
                      if (res.ok) setFreezeMsg(`Membership frozen and extended by ${freezeDays} days.`);
                      else setFreezeErr(res.error ?? 'Could not freeze membership.');
                    }}
                    className="mainline-btn-outline h-10 rounded-[10px] px-4 text-[13px] font-medium"
                  >
                    Freeze (+{freezeDays}d)
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setFreezeErr('');
                      setFreezeMsg('');
                      const res = await onFreezeOrRenew({
                        memberId: member.id,
                        mode: 'renew',
                        days: 30,
                        reason: freezeReason || '30-day renewal',
                      });
                      if (res.ok) setFreezeMsg('Membership extended by 30 days.');
                      else setFreezeErr(res.error ?? 'Could not renew membership.');
                    }}
                    className="mainline-btn-primary h-10 rounded-[10px] px-4 text-[13px] font-medium"
                  >
                    Renew (+30d)
                  </button>
                </div>
                {freezeMsg && <p className="text-[12px] font-medium text-[#16A34A]">{freezeMsg}</p>}
                {freezeErr && <p className="text-[12px] font-medium text-[#DC2626]">{freezeErr}</p>}
              </section>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Attendance & Calendar */}
      {activeTab === 'calendar' && (
        <AttendanceCalendarView
          attendance={memberAttendance}
          branches={branches}
          homeBranchId={member.branchId}
          title={`${member.fullName}'s check-in & workout calendar`}
        />
      )}

      {/* Tab 3: PT Sessions & Packages */}
      {activeTab === 'pt' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {memberPurchases.length === 0 ? (
              <div className="md:col-span-3 liquid-glass-card rounded-[16px] p-5 text-[13px] text-[#737373]">
                No PT packages assigned to this member yet.
              </div>
            ) : (
              memberPurchases.map((p) => (
                <div key={p.id} className="liquid-glass-card rounded-[16px] p-5 space-y-2">
                  <div className="flex items-center justify-between text-[12px] text-[#737373]">
                    <span>{p.trainerName}</span>
                    <span className="font-medium text-[#2667FF]">{p.status}</span>
                  </div>
                  <h3 className="font-display text-[17px] font-semibold text-black">{p.packageName}</h3>
                  <p className="text-[12px] text-[#737373] tabular-nums">Valid till {p.validUntil}</p>
                  <div className="flex items-baseline justify-between pt-2 border-t border-black/[0.06] tabular-nums">
                    <span className="font-display text-[22px] font-semibold text-[#2667FF]">
                      {p.remainingSessions}
                    </span>
                    <span className="text-[12px] text-[#737373]">
                      of {p.totalSessions} sessions remaining
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Update Ongoing PT Package (when 1 active package exists) */}
          {canEditMember && ongoingPtPurchase && onUpdateOngoingPtPackage && (
            <section className="liquid-glass-card rounded-[18px] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-[17px] font-semibold text-black">
                    Update ongoing PT package
                  </h2>
                  <p className="text-[12px] text-[#737373]">
                    One active PT package per member at a time. Adjust the package, trainer, credits, or validity below.
                  </p>
                </div>
                {!confirmEndPt ? (
                  <button
                    type="button"
                    onClick={() => setConfirmEndPt(true)}
                    className="h-8 rounded-[8px] border border-red-200 px-3 text-[12px] font-medium text-[#DC2626] hover:bg-red-50"
                  >
                    End PT package
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={ptBusy}
                      onClick={() => void handleEndOngoingPt()}
                      className="h-8 rounded-[8px] bg-[#DC2626] px-3 text-[12px] font-medium text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      Confirm end
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmEndPt(false)}
                      className="h-8 rounded-[8px] border border-black/15 px-3 text-[12px] font-medium text-[#24292F]"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              <form onSubmit={handleUpdateOngoingPt} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="lg:col-span-2">
                  <label htmlFor="upd-pkg" className="mainline-label">PT package</label>
                  <select
                    id="upd-pkg"
                    value={updPkgId || String(ongoingPtPurchase.packageId)}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setUpdPkgId(nextId);
                      const matched = ptPackages.find((p) => String(p.id) === nextId);
                      if (matched) {
                        setUpdTotal(String(matched.sessionsCount));
                      }
                    }}
                    className="mainline-input"
                  >
                    {ptPackages.map((pkg) => (
                      <option key={pkg.id} value={String(pkg.id)}>
                        {pkg.name} ({pkg.sessionsCount} sess{showPricing ? ` · ${formatInr(pkg.priceInr)}` : ''})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="upd-trainer" className="mainline-label">Assigned trainer</label>
                  <select
                    id="upd-trainer"
                    required
                    value={updTrainerId || String(ongoingPtPurchase.trainerId)}
                    onChange={(e) => setUpdTrainerId(e.target.value)}
                    className="mainline-input"
                  >
                    {activeTrainers.map((t) => (
                      <option key={t.id} value={String(t.id)}>
                        {t.fullName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="upd-total" className="mainline-label">Total sessions</label>
                  <input
                    id="upd-total"
                    type="number"
                    min={1}
                    value={updTotal}
                    onChange={(e) => setUpdTotal(e.target.value)}
                    className="mainline-input tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="upd-rem" className="mainline-label">Remaining</label>
                  <input
                    id="upd-rem"
                    type="number"
                    min={0}
                    value={updRemaining}
                    onChange={(e) => setUpdRemaining(e.target.value)}
                    className="mainline-input tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="upd-valid" className="mainline-label">Valid until</label>
                  <input
                    id="upd-valid"
                    type="date"
                    value={updValidUntil}
                    onChange={(e) => setUpdValidUntil(e.target.value)}
                    className="mainline-input tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-end gap-3 pt-5">
                  <div className="text-[12px]">
                    {ptErr && <span className="font-medium text-[#DC2626]">{ptErr}</span>}
                    {ptMsg && <span className="font-medium text-[#16A34A]">{ptMsg}</span>}
                  </div>
                  <button
                    type="submit"
                    disabled={ptBusy}
                    className="mainline-btn-primary h-10 rounded-[10px] px-4 text-[13px] font-medium disabled:opacity-60"
                  >
                    {ptBusy ? 'Saving...' : 'Save PT updates'}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* Assign PT package (ONLY when member has no ongoing PT package) */}
          {canEditMember && !ongoingPtPurchase && onAssignPtPackage && ptPackages.length > 0 && activeTrainers.length > 0 && (
            <section className="liquid-glass-card rounded-[18px] p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Plus className="h-4 w-4 text-[#2667FF]" />
                <div>
                  <h2 className="font-display text-[17px] font-semibold text-black">
                    Assign PT package
                  </h2>
                  <p className="text-[12px] text-[#737373]">
                    Creates a separate Personal Training GST invoice, pairs the trainer, and upgrades this member to PT Member.
                  </p>
                </div>
              </div>
              <form onSubmit={handleAssignPt} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="pp-pkg" className="mainline-label">PT package</label>
                  <select
                    id="pp-pkg"
                    value={ptPkgId}
                    onChange={(e) => setPtPkgId(e.target.value)}
                    className="mainline-input"
                  >
                    {ptPackages.map((pkg) => (
                      <option key={pkg.id} value={String(pkg.id)}>
                        {pkg.name} ({pkg.sessionsCount} sess{showPricing ? ` · ${formatInr(pkg.priceInr)}` : ''})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="pp-trainer" className="mainline-label">Assigned trainer</label>
                  <select
                    id="pp-trainer"
                    required
                    value={ptTrainerId}
                    onChange={(e) => setPtTrainerId(e.target.value)}
                    className="mainline-input"
                  >
                    <option value="">Select trainer</option>
                    {activeTrainers.map((t) => (
                      <option key={t.id} value={String(t.id)}>
                        {t.fullName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="pp-mode" className="mainline-label">Payment mode</label>
                  <select
                    id="pp-mode"
                    value={ptPaymentMode}
                    onChange={(e) => setPtPaymentMode(e.target.value)}
                    className="mainline-input"
                  >
                    {['UPI', 'Card', 'Cash', 'Bank Transfer'].map((mode) => (
                      <option key={mode} value={mode}>
                        {mode}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="pp-paid" className="mainline-label">
                    Paid now (INR)
                  </label>
                  <input
                    id="pp-paid"
                    type="number"
                    min={0}
                    value={ptPaidNow}
                    onChange={(e) => setPtPaidNow(e.target.value)}
                    placeholder={selectedPtPackage && showPricing ? `Full (${selectedPtPackage.priceInr}+GST)` : 'Full'}
                    className="mainline-input tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="text-[12px]">
                    {ptErr && <span className="font-medium text-[#DC2626]">{ptErr}</span>}
                    {ptMsg && <span className="font-medium text-[#16A34A]">{ptMsg}</span>}
                  </div>
                  <button
                    type="submit"
                    disabled={ptBusy}
                    className="mainline-btn-primary h-10 rounded-[10px] px-4 text-[13px] font-medium disabled:opacity-60"
                  >
                    {ptBusy ? 'Assigning...' : 'Assign PT package'}
                  </button>
                </div>
              </form>
            </section>
          )}

          <section className="liquid-glass-card rounded-[18px] p-5 sm:p-6">
            <h2 className="font-display text-[17px] font-semibold text-black mb-3">
              PT &amp; consultation session log
            </h2>
            {memberSessions.length === 0 ? (
              <p className="text-[13px] text-[#737373]">No sessions recorded yet.</p>
            ) : (
              <div className="divide-y divide-black/[0.06] text-[13px]">
                {memberSessions.map((s) => (
                  <div
                    key={s.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-medium text-black">
                        {s.sessionType} · {s.trainerName}{' '}
                        <span className="text-[12px] text-[#737373]">({s.mode})</span>
                      </p>
                      <p className="text-[12px] text-[#737373] tabular-nums">
                        {s.scheduledDate} · {s.startTime}–{s.endTime} ·{' '}
                        {branchMap.get(s.branchId) ?? 'Studio'}
                      </p>
                      {s.notes && <p className="text-[12px] text-[#24292F] mt-0.5">{s.notes}</p>}
                    </div>
                    <span
                      className={`font-semibold text-[12px] shrink-0 ${
                        s.status === 'Completed'
                          ? 'text-[#16A34A]'
                          : s.status === 'Scheduled'
                            ? 'text-[#2667FF]'
                            : 'text-[#DC2626]'
                      }`}
                    >
                      {s.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Tab 4: Payments & Invoices (Strictly billing-allowed roles only) */}
      {activeTab === 'payments' && canViewBillingSummary && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 tabular-nums">
            <div className="liquid-glass-card rounded-[14px] p-4">
              <p className="text-[11px] text-[#737373]">Invoices issued</p>
              <p className="font-display text-[22px] font-semibold text-black mt-1">
                {memberInvoices.length}
              </p>
            </div>
            <div className="liquid-glass-card rounded-[14px] p-4">
              <p className="text-[11px] text-[#737373]">Total paid</p>
              <p className="font-display text-[22px] font-semibold text-[#16A34A] mt-1">
                {formatInr(totalPaid)}
              </p>
            </div>
            <div className="liquid-glass-card rounded-[14px] p-4">
              <p className="text-[11px] text-[#737373]">Balance due</p>
              <p className="font-display text-[22px] font-semibold text-[#DC2626] mt-1">
                {formatInr(totalDue)}
              </p>
            </div>
          </div>

          <section className="liquid-glass-card rounded-[18px] p-5 sm:p-6">
            <h2 className="font-display text-[17px] font-semibold text-black mb-3">
              Invoices
            </h2>
            {memberInvoices.length === 0 ? (
              <p className="text-[13px] text-[#737373]">No invoices issued yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-black/[0.08] text-[12px] text-[#737373]">
                      <th className="py-2 pr-3">Invoice</th>
                      <th className="py-2 px-3">Description</th>
                      <th className="py-2 px-3 text-right">Paid</th>
                      <th className="py-2 px-3 text-right">Due</th>
                      <th className="py-2 pl-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06] tabular-nums">
                    {memberInvoices.map((inv) => (
                      <tr key={inv.id}>
                        <td className="py-2.5 pr-3 font-mono text-[12px]">{inv.invoiceNumber}</td>
                        <td className="py-2.5 px-3">{inv.description}</td>
                        <td className="py-2.5 px-3 text-right text-[#16A34A] font-medium">
                          {formatInr(inv.paidInr)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#DC2626] font-medium">
                          {formatInr(inv.balanceDueInr)}
                        </td>
                        <td className="py-2.5 pl-3 text-right font-semibold">{inv.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {memberPayments.length > 0 && (
            <section className="liquid-glass-card rounded-[18px] p-5 sm:p-6">
              <h2 className="font-display text-[17px] font-semibold text-black mb-3">
                Payment history
              </h2>
              <div className="divide-y divide-black/[0.06] text-[13px] tabular-nums">
                {memberPayments.map((p) => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-medium text-black">
                        {p.type} · {p.paymentMode}{' '}
                        <span className="font-mono text-[11px] text-[#737373]">{p.referenceNo}</span>
                      </p>
                      <p className="text-[12px] text-[#737373]">{p.reason}</p>
                    </div>
                    <span className="font-semibold text-black">{formatInr(p.amountInr)}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Tab 5: Edit Profile & Assign Trainer */}
      {activeTab === 'edit' && canEditMember && onUpdateMember && (
        <section className="liquid-glass-card rounded-[18px] p-5 sm:p-6 max-w-3xl">
          <div className="flex items-center gap-2 mb-4">
            <UserCheck className="h-5 w-5 text-[#2667FF]" />
            <div>
              <h2 className="font-display text-[18px] font-semibold text-black">
                Edit member profile &amp; trainer
              </h2>
              <p className="text-[12px] text-[#737373]">
                Update contact details, home branch, or assign a primary coach.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="form-section-card grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="ed-name" className="mainline-label">Full name</label>
                <input
                  id="ed-name"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="mainline-input"
                />
              </div>
              <div>
                <label htmlFor="ed-phone" className="mainline-label">Phone number</label>
                <input
                  id="ed-phone"
                  required
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="mainline-input"
                />
              </div>
              <div>
                <label htmlFor="ed-email" className="mainline-label">Email address</label>
                <input
                  id="ed-email"
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="mainline-input"
                />
              </div>
              <div>
                <label htmlFor="ed-gender" className="mainline-label">Gender</label>
                <select
                  id="ed-gender"
                  value={editGender}
                  onChange={(e) => setEditGender(e.target.value)}
                  className="mainline-input"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
              </div>
              <div>
                <label htmlFor="ed-dob" className="mainline-label">Date of birth</label>
                <input
                  id="ed-dob"
                  type="date"
                  value={editDob}
                  onChange={(e) => setEditDob(e.target.value)}
                  className="mainline-input tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="ed-emg" className="mainline-label">Emergency contact</label>
                <input
                  id="ed-emg"
                  value={editEmergency}
                  onChange={(e) => setEditEmergency(e.target.value)}
                  placeholder="Name & phone"
                  className="mainline-input"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="ed-addr" className="mainline-label">Address</label>
                <input
                  id="ed-addr"
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="mainline-input"
                />
              </div>
            </div>

            <div className="form-section-card grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {isPtClient ? (
                <div>
                  <label htmlFor="ed-trainer" className="mainline-label">Assigned trainer</label>
                  <select
                    id="ed-trainer"
                    value={editTrainerId}
                    onChange={(e) => setEditTrainerId(e.target.value)}
                    className="mainline-input"
                  >
                    {activeTrainers.map((t) => (
                      <option key={t.id} value={String(t.id)}>
                        {t.fullName} ({t.speciality})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="rounded-[10px] border border-dashed border-black/15 bg-black/[0.02] px-3 py-2.5 text-[12px] text-[#737373]">
                  Trainer assignment is only available for PT Members. Assign a PT package first.
                </div>
              )}
              <div>
                <label htmlFor="ed-branch" className="mainline-label">Home branch</label>
                <select
                  id="ed-branch"
                  disabled={isBranchLocked}
                  value={String(editBranchId)}
                  onChange={(e) => setEditBranchId(Number(e.target.value))}
                  className="mainline-input"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={String(b.id)}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="ed-weight" className="mainline-label">Weight (kg)</label>
                <input
                  id="ed-weight"
                  type="number"
                  min={0}
                  max={350}
                  step="0.1"
                  value={editWeightKg}
                  onChange={(e) => setEditWeightKg(e.target.value)}
                  placeholder="Not recorded"
                  className="mainline-input tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="ed-bf" className="mainline-label">Body fat (%)</label>
                <input
                  id="ed-bf"
                  type="number"
                  min={0}
                  max={75}
                  step="0.1"
                  value={editBodyFatPct}
                  onChange={(e) => setEditBodyFatPct(e.target.value)}
                  placeholder="Not recorded"
                  className="mainline-input tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="ed-goals" className="mainline-label">Fitness goal</label>
                <input
                  id="ed-goals"
                  value={editGoals}
                  onChange={(e) => setEditGoals(e.target.value)}
                  className="mainline-input"
                />
              </div>
              {canAccessSensitiveAssessments && (
                <div className="sm:col-span-2">
                  <label htmlFor="ed-health" className="mainline-label">
                    Health notes (restricted)
                  </label>
                  <input
                    id="ed-health"
                    value={editHealth}
                    onChange={(e) => setEditHealth(e.target.value)}
                    className="mainline-input"
                  />
                </div>
              )}
            </div>

            {editErr && (
              <p role="alert" className="text-[13px] font-medium text-[#DC2626]">{editErr}</p>
            )}
            {editMsg && (
              <p role="status" className="text-[13px] font-medium text-[#16A34A] flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" />
                {editMsg}
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={editBusy}
                className="mainline-btn-primary h-10 rounded-[12px] px-5 text-[14px] font-medium disabled:opacity-60"
              >
                {editBusy ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Tab 6: Reset Member Password (Front Desk / Manager / Admin / Super Admin only) */}
      {activeTab === 'password' && canResetMemberPassword && onResetMemberPassword && (
        <section className="liquid-glass-card rounded-[18px] p-5 sm:p-6 max-w-xl space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#2667FF]/10 text-[#2667FF]">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-[18px] font-semibold text-black">
                Reset member login password
              </h2>
              <p className="text-[12px] text-[#737373]">
                Set a new portal password for <strong className="text-black">{member.fullName}</strong> ({member.email}).
              </p>
            </div>
          </div>

          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="form-section-card space-y-3">
              <div>
                <label htmlFor="rst-pass" className="mainline-label">New password</label>
                <div className="relative">
                  <input
                    id="rst-pass"
                    type={showPass ? 'text' : 'password'}
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="mainline-input pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((p) => !p)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#737373] hover:text-black"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="rst-confirm" className="mainline-label">Confirm new password</label>
                <input
                  id="rst-confirm"
                  type={showPass ? 'text' : 'password'}
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  placeholder="Repeat new password"
                  className="mainline-input"
                />
              </div>
            </div>

            {passErr && (
              <p role="alert" className="text-[13px] font-medium text-[#DC2626]">{passErr}</p>
            )}
            {passMsg && (
              <p role="status" className="text-[13px] font-medium text-[#16A34A] flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" />
                {passMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={passBusy}
              className="mainline-btn-primary h-10 rounded-[12px] px-5 text-[14px] font-medium disabled:opacity-60"
            >
              {passBusy ? 'Resetting...' : 'Reset password'}
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
