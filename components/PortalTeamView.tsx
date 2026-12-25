'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  IndianRupee,
  Loader2,
  Pencil,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import type {
  BranchRecord,
  SalaryPaymentRecord,
  StaffUserRecord,
  TenantRecord,
  TrainerRecord,
  UserRole,
} from '@/lib/types';
import {
  canAssignTargetRole,
  canDeleteTrainerRole,
  formatInr,
  formatTrainerAvailability,
  parseTrainerAvailability,
  ROLE_META,
  WEEKDAY_CODES,
  type WeekdayCode,
} from '@/lib/gym-rules';

interface TeamViewProps {
  tenant: TenantRecord;
  actorRole: UserRole;
  actorBranchId?: number | null;
  users: StaffUserRecord[];
  trainers: TrainerRecord[];
  branches: BranchRecord[];
  salaryPayments?: SalaryPaymentRecord[];
  consultationsEnabled?: boolean;
  canViewTeam: boolean;
  canManageTeam: boolean;
  canOnboardStaff: boolean;
  canActivateStaff: boolean;
  canViewCommission: boolean;
  onUpdateUserRole: (payload: {
    userId: number;
    role: UserRole;
    branchId: number | null;
  }) => Promise<{ ok: boolean; error?: string }>;
  onOnboardTrainer: (payload: {
    fullName: string;
    roleType: 'Trainer' | 'Consultant';
    branchId: number;
    speciality: string;
    certifications: string;
    availability: string;
    consultationFeeInr: number;
    salaryInr: number;
    commissionPct: number;
    bio: string;
    email?: string;
    password?: string;
    isActive: boolean;
  }) => Promise<{ ok: boolean; error?: string; warning?: string }>;
  onUpdateTrainer?: (payload: {
    trainerId: number;
    fullName: string;
    roleType: 'Trainer' | 'Consultant';
    branchId: number;
    speciality: string;
    certifications: string;
    availability: string;
    consultationFeeInr: number;
    salaryInr: number;
    commissionPct: number;
    bio: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onDeleteTrainer?: (payload: { trainerId: number }) => Promise<{ ok: boolean; error?: string }>;
  onUpdateTrainerSalary?: (payload: {
    trainerId: number;
    salaryInr: number;
  }) => Promise<{ ok: boolean; error?: string }>;
  onRecordSalaryPayment?: (payload: {
    trainerId: number;
    amountInr: number;
    monthLabel: string;
    paymentMode: string;
    notes: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onSetTrainerActive: (payload: {
    trainerId: number;
    isActive: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
}

const ALL_ROLES: UserRole[] = [
  'super_admin',
  'gym_owner',
  'branch_manager',
  'front_desk',
  'trainer',
  'consultant',
  'member',
];

function currentMonthValue(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

function SchedulePicker({
  days,
  setDays,
  startTime,
  setStartTime,
  endTime,
  setEndTime,
  hasSplit,
  setHasSplit,
  splitStart,
  setSplitStart,
  splitEnd,
  setSplitEnd,
}: {
  days: WeekdayCode[];
  setDays: (next: WeekdayCode[]) => void;
  startTime: string;
  setStartTime: (val: string) => void;
  endTime: string;
  setEndTime: (val: string) => void;
  hasSplit: boolean;
  setHasSplit: (val: boolean) => void;
  splitStart: string;
  setSplitStart: (val: string) => void;
  splitEnd: string;
  setSplitEnd: (val: string) => void;
}) {
  const toggleDay = (d: WeekdayCode) => {
    if (days.includes(d)) {
      if (days.length === 1) return;
      setDays(days.filter((x) => x !== d));
    } else {
      setDays(WEEKDAY_CODES.filter((x) => x === d || days.includes(x)));
    }
  };

  const formatted = formatTrainerAvailability({
    days,
    startTime,
    endTime,
    hasSplit,
    splitStart,
    splitEnd,
  });

  return (
    <div className="rounded-[12px] border border-black/10 bg-[#FAFAFA] p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-black">
          <Calendar className="h-3.5 w-3.5 text-[#2667FF]" />
          Shift days &amp; timing
        </span>
        <div className="flex items-center gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => setDays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri'])}
            className="rounded-[6px] border border-black/10 bg-white px-2 py-0.5 text-[#24292F] hover:border-[#2667FF]"
          >
            Mon–Fri
          </button>
          <button
            type="button"
            onClick={() => setDays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'])}
            className="rounded-[6px] border border-black/10 bg-white px-2 py-0.5 text-[#24292F] hover:border-[#2667FF]"
          >
            Mon–Sat
          </button>
          <button
            type="button"
            onClick={() => setDays([...WEEKDAY_CODES])}
            className="rounded-[6px] border border-black/10 bg-white px-2 py-0.5 text-[#24292F] hover:border-[#2667FF]"
          >
            Daily
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {WEEKDAY_CODES.map((d) => {
          const active = days.includes(d);
          return (
            <button
              key={d}
              type="button"
              onClick={() => toggleDay(d)}
              className={`h-8 rounded-[8px] text-[12px] font-medium transition-colors ${
                active
                  ? 'bg-[#2667FF] text-white'
                  : 'border border-black/10 bg-white text-[#737373] hover:text-black'
              }`}
            >
              {d}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <label className="space-y-1">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#737373]">
            <Clock className="h-3 w-3" />
            Shift start
          </span>
          <input
            type="time"
            required
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="h-9 w-full rounded-[8px] border border-black/15 bg-white px-2.5 text-[13px] tabular-nums"
          />
        </label>
        <label className="space-y-1">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#737373]">
            <Clock className="h-3 w-3" />
            Shift end
          </span>
          <input
            type="time"
            required
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="h-9 w-full rounded-[8px] border border-black/15 bg-white px-2.5 text-[13px] tabular-nums"
          />
        </label>
      </div>

      <div className="space-y-2">
        <label className="inline-flex items-center gap-2 text-[12px] text-[#24292F] cursor-pointer">
          <input
            type="checkbox"
            checked={hasSplit}
            onChange={(e) => setHasSplit(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-black/25 accent-[#2667FF]"
          />
          Add split evening shift
        </label>
        {hasSplit && (
          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="text-[11px] font-medium text-[#737373]">Evening start</span>
              <input
                type="time"
                value={splitStart}
                onChange={(e) => setSplitStart(e.target.value)}
                className="h-9 w-full rounded-[8px] border border-black/15 bg-white px-2.5 text-[13px] tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-medium text-[#737373]">Evening end</span>
              <input
                type="time"
                value={splitEnd}
                onChange={(e) => setSplitEnd(e.target.value)}
                className="h-9 w-full rounded-[8px] border border-black/15 bg-white px-2.5 text-[13px] tabular-nums"
              />
            </label>
          </div>
        )}
      </div>

      <p className="text-[11px] text-[#737373] tabular-nums">
        Schedule preview: <span className="font-medium text-black">{formatted}</span>
      </p>
    </div>
  );
}

export function PortalTeamView({
  tenant,
  actorRole,
  actorBranchId = null,
  users,
  trainers,
  branches,
  salaryPayments = [],
  consultationsEnabled = true,
  canViewTeam,
  canManageTeam,
  canOnboardStaff,
  canActivateStaff,
  canViewCommission,
  onUpdateUserRole,
  onOnboardTrainer,
  onUpdateTrainer,
  onDeleteTrainer,
  onUpdateTrainerSalary,
  onRecordSalaryPayment,
  onSetTrainerActive,
}: TeamViewProps) {
  const [drafts, setDrafts] = useState<Record<number, { role: UserRole; branchId: string }>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(
    null,
  );

  const isBranchLocked = ROLE_META[actorRole].isBranchLocked;
  const canManageTrainers = canDeleteTrainerRole(actorRole);
  const defaultBranchId =
    (isBranchLocked && actorBranchId ? actorBranchId : branches[0]?.id) ?? 1;

  // Drawer state: null | onboard | edit | salary
  const [drawerMode, setDrawerMode] = useState<'onboard' | 'edit' | 'salary' | null>(null);
  const [selectedTrainer, setSelectedTrainer] = useState<TrainerRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // Onboard / Edit form state
  const [fullName, setFullName] = useState('');
  const [roleType, setRoleType] = useState<'Trainer' | 'Consultant'>('Trainer');
  const [branchId, setBranchId] = useState<number>(defaultBranchId);
  const [speciality, setSpeciality] = useState('');
  const [certifications, setCertifications] = useState('');
  const [days, setDays] = useState<WeekdayCode[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
  const [startTime, setStartTime] = useState('06:00');
  const [endTime, setEndTime] = useState('11:00');
  const [hasSplit, setHasSplit] = useState(false);
  const [splitStart, setSplitStart] = useState('17:00');
  const [splitEnd, setSplitEnd] = useState('21:00');
  const [consultationFeeInr, setConsultationFeeInr] = useState(1200);
  const [salaryInr, setSalaryInr] = useState(28000);
  const [commissionPct, setCommissionPct] = useState(30);
  const [bio, setBio] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [activateNow, setActivateNow] = useState(canActivateStaff);
  const [formBusy, setFormBusy] = useState(false);
  const [formError, setFormError] = useState('');

  // Salary drawer state
  const [nextSalaryInr, setNextSalaryInr] = useState(0);
  const [incrementPct, setIncrementPct] = useState(10);
  const [salarySaving, setSalarySaving] = useState(false);
  const [payAmountInr, setPayAmountInr] = useState(0);
  const [payMonth, setPayMonth] = useState(currentMonthValue);
  const [payMode, setPayMode] = useState('Bank Transfer');
  const [payNotes, setPayNotes] = useState('');
  const [payBusy, setPayBusy] = useState(false);
  const [salaryFeedback, setSalaryFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  const [trainerBusyId, setTrainerBusyId] = useState<number | null>(null);
  const [onboardMsg, setOnboardMsg] = useState<{
    tone: 'success' | 'error' | 'warn';
    message: string;
  } | null>(null);

  // Close drawer on Escape
  useEffect(() => {
    if (!drawerMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerMode(null);
        setSelectedTrainer(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerMode]);

  // Keep selectedTrainer fresh when trainers list updates
  const liveSelectedTrainer = useMemo(() => {
    if (!selectedTrainer) return null;
    return trainers.find((t) => t.id === selectedTrainer.id) ?? selectedTrainer;
  }, [selectedTrainer, trainers]);

  const selectedTrainerHistory = useMemo(() => {
    if (!liveSelectedTrainer) return [];
    return salaryPayments.filter((p) => p.trainerId === liveSelectedTrainer.id);
  }, [liveSelectedTrainer, salaryPayments]);

  const visibleRoles = useMemo(
    () => ALL_ROLES.filter((r) => consultationsEnabled || r !== 'consultant'),
    [consultationsEnabled],
  );

  const staffCount = useMemo(() => users.filter((u) => u.role !== 'member').length, [users]);
  const memberCount = useMemo(() => users.filter((u) => u.role === 'member').length, [users]);
  const activeTrainersCount = useMemo(
    () => trainers.filter((t) => t.isActive).length,
    [trainers],
  );
  const pendingTrainersCount = useMemo(
    () => trainers.filter((t) => !t.isActive).length,
    [trainers],
  );

  const sortedTrainers = useMemo(
    () =>
      [...trainers]
        .filter((t) => consultationsEnabled || t.roleType !== 'Consultant')
        .sort((a, b) => {
          if (a.isActive !== b.isActive) return a.isActive ? 1 : -1;
          return b.id - a.id;
        }),
    [trainers, consultationsEnabled],
  );

  const branchNameById = useMemo(
    () => new Map(branches.map((b) => [b.id, `${b.name} (${b.code})`])),
    [branches],
  );

  function openOnboardDrawer() {
    setFormError('');
    setFullName('');
    setRoleType('Trainer');
    setBranchId(defaultBranchId);
    setSpeciality('');
    setCertifications('');
    setDays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    setStartTime('06:00');
    setEndTime('11:00');
    setHasSplit(false);
    setSplitStart('17:00');
    setSplitEnd('21:00');
    setConsultationFeeInr(1200);
    setSalaryInr(28000);
    setCommissionPct(30);
    setBio('');
    setLoginEmail('');
    setLoginPassword('');
    setActivateNow(canActivateStaff);
    setSelectedTrainer(null);
    setDrawerMode('onboard');
  }

  function openEditDrawer(t: TrainerRecord) {
    const parsed = parseTrainerAvailability(t.availability);
    setFormError('');
    setSelectedTrainer(t);
    setFullName(t.fullName);
    setRoleType(consultationsEnabled && t.roleType === 'Consultant' ? 'Consultant' : 'Trainer');
    setBranchId(t.branchId);
    setSpeciality(t.speciality);
    setCertifications(t.certifications);
    setDays(parsed.days);
    setStartTime(parsed.startTime);
    setEndTime(parsed.endTime);
    setHasSplit(parsed.hasSplit);
    setSplitStart(parsed.splitStart);
    setSplitEnd(parsed.splitEnd);
    setConsultationFeeInr(t.consultationFeeInr);
    setSalaryInr(t.salaryInr ?? 0);
    setCommissionPct(t.commissionPct);
    setBio(t.bio);
    setDrawerMode('edit');
  }

  function openSalaryDrawer(t: TrainerRecord) {
    const cur = t.salaryInr ?? 0;
    setSelectedTrainer(t);
    setNextSalaryInr(cur);
    setPayAmountInr(cur > 0 ? cur : 25000);
    setPayMonth(currentMonthValue());
    setPayMode('Bank Transfer');
    setPayNotes('');
    setSalaryFeedback(null);
    setDrawerMode('salary');
  }

  async function handleTrainerFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormBusy(true);
    setFormError('');
    setOnboardMsg(null);
    const effectiveRole: 'Trainer' | 'Consultant' = consultationsEnabled ? roleType : 'Trainer';
    const effectiveBranchId = isBranchLocked && actorBranchId ? actorBranchId : branchId;
    const availability = formatTrainerAvailability({
      days,
      startTime,
      endTime,
      hasSplit,
      splitStart,
      splitEnd,
    });

    if (drawerMode === 'edit' && selectedTrainer && onUpdateTrainer) {
      const res = await onUpdateTrainer({
        trainerId: selectedTrainer.id,
        fullName,
        roleType: effectiveRole,
        branchId: effectiveBranchId,
        speciality,
        certifications,
        availability,
        consultationFeeInr: consultationsEnabled ? consultationFeeInr : 0,
        salaryInr,
        commissionPct: canViewCommission ? commissionPct : 0,
        bio,
      });
      setFormBusy(false);
      if (res.ok) {
        setOnboardMsg({
          tone: 'success',
          message: `Updated ${effectiveRole} "${fullName}".`,
        });
        setDrawerMode(null);
        setSelectedTrainer(null);
      } else {
        setFormError(res.error ?? 'Could not update profile.');
      }
      return;
    }

    const res = await onOnboardTrainer({
      fullName,
      roleType: effectiveRole,
      branchId: effectiveBranchId,
      speciality,
      certifications,
      availability,
      consultationFeeInr: consultationsEnabled ? consultationFeeInr : 0,
      salaryInr,
      commissionPct: canViewCommission ? commissionPct : 0,
      bio,
      email: loginEmail.trim() || undefined,
      password: loginPassword || undefined,
      isActive: canActivateStaff ? activateNow : false,
    });
    setFormBusy(false);
    if (res.ok) {
      setOnboardMsg({
        tone: res.warning ? 'warn' : 'success',
        message: res.warning || `${effectiveRole} "${fullName}" onboarded and activated.`,
      });
      setDrawerMode(null);
    } else {
      setFormError(res.error ?? 'Could not onboard profile.');
    }
  }

  async function handleToggleTrainer(t: TrainerRecord) {
    setTrainerBusyId(t.id);
    setOnboardMsg(null);
    const res = await onSetTrainerActive({ trainerId: t.id, isActive: !t.isActive });
    setTrainerBusyId(null);
    if (res.ok) {
      setOnboardMsg({
        tone: 'success',
        message: `${t.roleType} "${t.fullName}" is now ${!t.isActive ? 'Active' : 'Inactive / Pending'}.`,
      });
    } else {
      setOnboardMsg({ tone: 'error', message: res.error ?? 'Could not update activation status.' });
    }
  }

  async function handleConfirmDelete(t: TrainerRecord) {
    if (!onDeleteTrainer) return;
    setDeletingId(t.id);
    setOnboardMsg(null);
    const res = await onDeleteTrainer({ trainerId: t.id });
    setDeletingId(null);
    setConfirmDeleteId(null);
    if (res.ok) {
      setOnboardMsg({ tone: 'success', message: `Deleted ${t.roleType} "${t.fullName}".` });
    } else {
      setOnboardMsg({ tone: 'error', message: res.error ?? 'Could not delete trainer.' });
    }
  }

  async function handleUpdateSalary(e: React.FormEvent) {
    e.preventDefault();
    if (!liveSelectedTrainer || !onUpdateTrainerSalary) return;
    setSalarySaving(true);
    setSalaryFeedback(null);
    const res = await onUpdateTrainerSalary({
      trainerId: liveSelectedTrainer.id,
      salaryInr: nextSalaryInr,
    });
    setSalarySaving(false);
    if (res.ok) {
      setSalaryFeedback({
        tone: 'success',
        message: `Monthly salary updated to ${formatInr(nextSalaryInr)}.`,
      });
      setPayAmountInr(nextSalaryInr);
    } else {
      setSalaryFeedback({ tone: 'error', message: res.error ?? 'Could not update salary.' });
    }
  }

  async function handlePaySalary(e: React.FormEvent) {
    e.preventDefault();
    if (!liveSelectedTrainer || !onRecordSalaryPayment) return;
    setPayBusy(true);
    setSalaryFeedback(null);
    const res = await onRecordSalaryPayment({
      trainerId: liveSelectedTrainer.id,
      amountInr: payAmountInr,
      monthLabel: payMonth,
      paymentMode: payMode,
      notes: payNotes,
    });
    setPayBusy(false);
    if (res.ok) {
      setSalaryFeedback({
        tone: 'success',
        message: `Salary payout of ${formatInr(payAmountInr)} recorded for ${payMonth}.`,
      });
      setPayNotes('');
    } else {
      setSalaryFeedback({ tone: 'error', message: res.error ?? 'Could not record salary payout.' });
    }
  }

  function applyIncrement() {
    const base = liveSelectedTrainer?.salaryInr ?? nextSalaryInr;
    if (base <= 0) return;
    const bumped = Math.round(base * (1 + incrementPct / 100));
    setNextSalaryInr(bumped);
  }

  function getDraft(user: StaffUserRecord) {
    return (
      drafts[user.id] ?? {
        role: user.role,
        branchId: user.branchId ? String(user.branchId) : '',
      }
    );
  }

  async function handleSave(user: StaffUserRecord) {
    const draft = getDraft(user);
    setSavingId(user.id);
    setFeedback(null);
    const res = await onUpdateUserRole({
      userId: user.id,
      role: draft.role,
      branchId: draft.branchId ? Number(draft.branchId) : null,
    });
    setSavingId(null);
    if (res.ok) {
      setFeedback({
        tone: 'success',
        message: `Updated ${user.email} to ${ROLE_META[draft.role].label}.`,
      });
    } else {
      setFeedback({ tone: 'error', message: res.error ?? 'Could not update role.' });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-[12px] text-[#737373]">
            {tenant.name} ·{' '}
            {consultationsEnabled
              ? 'Trainer & consultant onboarding, salaries, and access control'
              : 'Trainer onboarding, shift schedules, salaries, and access control'}
          </p>
          <h1 className="font-display text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-black">
            {canViewTeam ? 'Team & access' : 'Staff onboarding'}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-3.5 text-[13px] text-[#24292F] tabular-nums">
            <span>
              <strong className="font-semibold text-black">{activeTrainersCount}</strong> active
            </span>
            {pendingTrainersCount > 0 && (
              <span className="text-[#D97706]">
                <strong className="font-semibold">{pendingTrainersCount}</strong> pending
              </span>
            )}
            {canViewTeam && (
              <span>
                <strong className="font-semibold text-black">{staffCount}</strong> staff logins
              </span>
            )}
            {canViewTeam && (
              <span>
                <strong className="font-semibold text-black">{memberCount}</strong> members
              </span>
            )}
          </div>
          {canOnboardStaff && (
            <button
              type="button"
              onClick={openOnboardDrawer}
              className="mainline-btn-primary inline-flex h-10 items-center gap-1.5 rounded-[12px] px-4 text-[13px] font-medium whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Onboard trainer
            </button>
          )}
        </div>
      </div>

      {/* Trainer List First */}
      <section className="mainline-surface rounded-[16px] overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-4 border-b border-black/[0.08]">
          <div className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-[#2667FF]" />
            <h2 className="font-display text-[18px] font-semibold tracking-[-0.025em] text-black">
              {consultationsEnabled ? 'Trainers & consultants' : 'Trainers'}
            </h2>
          </div>
          {!canActivateStaff && (
            <span className="text-[12px] text-[#D97706] font-medium">
              Applications require Branch Manager or Admin activation
            </span>
          )}
        </div>

        {onboardMsg && (
          <div
            role={onboardMsg.tone === 'error' ? 'alert' : 'status'}
            className={`mx-5 mt-4 flex items-start gap-2.5 rounded-[12px] px-4 py-3 text-[13px] font-medium ${
              onboardMsg.tone === 'error'
                ? 'bg-red-50 text-[#DC2626]'
                : onboardMsg.tone === 'warn'
                  ? 'bg-amber-50 text-[#B45309]'
                  : 'bg-emerald-50 text-[#16A34A]'
            }`}
          >
            {onboardMsg.tone === 'error' ? (
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
            ) : onboardMsg.tone === 'warn' ? (
              <Clock className="h-4 w-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            )}
            <span>{onboardMsg.message}</span>
          </div>
        )}

        {sortedTrainers.length === 0 ? (
          <div className="p-6 text-[13px] text-[#737373]">
            No trainers onboarded for this scope yet. Click{' '}
            <strong className="text-black">Onboard trainer</strong> to add one.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-black/[0.08] text-[12px] font-medium text-[#737373]">
                  <th className="py-3 px-4 whitespace-nowrap">Name &amp; Role</th>
                  <th className="py-3 px-4 whitespace-nowrap">Branch &amp; Speciality</th>
                  <th className="py-3 px-4 whitespace-nowrap">Shift timing</th>
                  {canManageTrainers && <th className="py-3 px-4 text-right whitespace-nowrap">Salary / mo</th>}
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] text-[13px]">
                {sortedTrainers.map((t) => {
                  const isConfirmingDelete = confirmDeleteId === t.id;
                  return (
                    <tr key={t.id} className="hover:bg-[#FAFAFA]">
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-black">{t.fullName}</p>
                        <p className="text-[12px] text-[#737373]">{t.roleType}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-[#24292F] font-medium">{t.speciality}</p>
                        <p className="text-[12px] text-[#737373]">
                          {branchNameById.get(t.branchId) ?? 'Studio'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-[#24292F] tabular-nums whitespace-nowrap">
                        {t.availability}
                      </td>
                      {canManageTrainers && (
                        <td className="py-3.5 px-4 text-right font-mono font-medium text-black tabular-nums whitespace-nowrap">
                          {(t.salaryInr ?? 0) > 0 ? formatInr(t.salaryInr ?? 0) : '—'}
                        </td>
                      )}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`text-[12px] font-semibold ${
                            t.isActive ? 'text-[#16A34A]' : 'text-[#D97706]'
                          }`}
                        >
                          {t.isActive ? 'Active' : 'Pending'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {isConfirmingDelete ? (
                          <div className="inline-flex items-center gap-1.5">
                            <span className="text-[12px] text-[#DC2626] font-medium">Delete?</span>
                            <button
                              type="button"
                              disabled={deletingId === t.id}
                              onClick={() => void handleConfirmDelete(t)}
                              className="h-8 rounded-[8px] bg-[#DC2626] px-2.5 text-[12px] font-medium text-white disabled:opacity-50"
                            >
                              {deletingId === t.id ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === t.id}
                              onClick={() => setConfirmDeleteId(null)}
                              className="mainline-btn-outline h-8 rounded-[8px] px-2 text-[12px]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {canManageTrainers && (
                              <>
                                <button
                                  type="button"
                                  title="Update trainer"
                                  aria-label={`Update ${t.fullName}`}
                                  onClick={() => openEditDrawer(t)}
                                  className="mainline-btn-outline inline-flex h-8 items-center gap-1 rounded-[8px] px-2.5 text-[12px] font-medium whitespace-nowrap"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                  Update
                                </button>
                                <button
                                  type="button"
                                  title="Manage salary"
                                  aria-label={`Salary for ${t.fullName}`}
                                  onClick={() => openSalaryDrawer(t)}
                                  className="mainline-btn-outline inline-flex h-8 items-center gap-1 rounded-[8px] px-2.5 text-[12px] font-medium whitespace-nowrap"
                                >
                                  <Wallet className="h-3.5 w-3.5 text-[#2667FF]" />
                                  Salary
                                </button>
                              </>
                            )}
                            {canActivateStaff ? (
                              <button
                                type="button"
                                disabled={trainerBusyId === t.id}
                                onClick={() => void handleToggleTrainer(t)}
                                className={`${
                                  t.isActive ? 'mainline-btn-outline' : 'mainline-btn-primary'
                                } h-8 rounded-[8px] px-2.5 text-[12px] font-medium whitespace-nowrap disabled:opacity-50`}
                              >
                                {trainerBusyId === t.id
                                  ? 'Saving...'
                                  : t.isActive
                                    ? 'Deactivate'
                                    : 'Activate'}
                              </button>
                            ) : (
                              <span className="text-[12px] text-[#737373] whitespace-nowrap">
                                {t.isActive ? 'Active' : 'Awaiting approval'}
                              </span>
                            )}
                            {canManageTrainers && onDeleteTrainer && (
                              <button
                                type="button"
                                title="Delete trainer"
                                aria-label={`Delete ${t.fullName}`}
                                onClick={() => setConfirmDeleteId(t.id)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-red-200 text-[#DC2626] hover:bg-red-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {canViewTeam && (
        <>
          {feedback && (
            <div
              role={feedback.tone === 'error' ? 'alert' : 'status'}
              className={`flex items-start gap-2.5 rounded-[12px] px-4 py-3 text-[13px] font-medium ${
                feedback.tone === 'error'
                  ? 'bg-red-50 text-[#DC2626]'
                  : 'bg-emerald-50 text-[#16A34A]'
              }`}
            >
              {feedback.tone === 'error' ? (
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          <div className="mainline-surface rounded-[16px] overflow-hidden">
            {users.length === 0 ? (
              <div className="p-6 text-[14px] text-[#737373]">
                No registered accounts yet. Ask staff members to create an account on{' '}
                <span className="font-mono text-black">/portal</span>; their account will appear here
                for role and branch assignment.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-black/[0.08] text-[12px] font-medium text-[#737373]">
                      <th className="py-3.5 px-4">User</th>
                      <th className="py-3.5 px-4">Role</th>
                      <th className="py-3.5 px-4">Assigned Branch</th>
                      {canManageTeam && <th className="py-3.5 px-4 text-right">Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06] text-[14px]">
                    {users.map((u) => {
                      const draft = getDraft(u);
                      const dirty =
                        draft.role !== u.role ||
                        draft.branchId !== (u.branchId ? String(u.branchId) : '');
                      const editable =
                        canManageTeam && canAssignTargetRole(actorRole, draft.role, u.role);
                      const rowLocked =
                        !canManageTeam || (actorRole !== 'super_admin' && u.role === 'super_admin');
                      return (
                        <tr key={u.id} className="hover:bg-[#F4F4F5]/60">
                          <td className="py-3 px-4">
                            <p className="font-medium text-black flex items-center gap-1.5">
                              {(u.role === 'super_admin' || u.role === 'gym_owner') && (
                                <ShieldCheck className="h-3.5 w-3.5 text-[#2667FF] shrink-0" />
                              )}
                              <span>{u.name}</span>
                            </p>
                            <p className="text-[12px] text-[#737373]">{u.email}</p>
                          </td>
                          <td className="py-3 px-4">
                            {rowLocked ? (
                              <span className="text-[13px] font-medium text-[#24292F]">
                                {ROLE_META[u.role]?.label ?? u.role}
                              </span>
                            ) : (
                              <select
                                aria-label={`Role for ${u.email}`}
                                value={draft.role}
                                onChange={(e) =>
                                  setDrafts((prev) => ({
                                    ...prev,
                                    [u.id]: { ...draft, role: e.target.value as UserRole },
                                  }))
                                }
                                className="h-9 rounded-[10px] border border-black/15 bg-white px-2.5 text-[13px] text-black focus:border-[#2667FF] focus:outline-none"
                              >
                                {visibleRoles
                                  .filter((r) =>
                                    actorRole === 'super_admin' ? true : r !== 'super_admin',
                                  )
                                  .map((r) => (
                                    <option key={r} value={r}>
                                      {ROLE_META[r].label}
                                    </option>
                                  ))}
                              </select>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            {rowLocked ? (
                              <span className="text-[13px] text-[#24292F]">
                                {u.branchId
                                  ? branchNameById.get(u.branchId) ?? 'Assigned'
                                  : 'All branches'}
                              </span>
                            ) : (
                              <select
                                aria-label={`Branch for ${u.email}`}
                                value={draft.branchId}
                                onChange={(e) =>
                                  setDrafts((prev) => ({
                                    ...prev,
                                    [u.id]: { ...draft, branchId: e.target.value },
                                  }))
                                }
                                className="h-9 rounded-[10px] border border-black/15 bg-white px-2.5 text-[13px] text-black focus:border-[#2667FF] focus:outline-none"
                              >
                                <option value="">All branches</option>
                                {branches.map((b) => (
                                  <option key={b.id} value={String(b.id)}>
                                    {b.name} ({b.code})
                                  </option>
                                ))}
                              </select>
                            )}
                          </td>
                          {canManageTeam && (
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                disabled={!dirty || !editable || savingId === u.id}
                                onClick={() => void handleSave(u)}
                                className="mainline-btn-outline h-9 rounded-[10px] px-3 text-[13px] font-medium disabled:opacity-40 whitespace-nowrap"
                              >
                                {savingId === u.id ? 'Saving...' : 'Save access'}
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <section className="mainline-surface rounded-[16px] p-5 sm:p-6">
            <h2 className="font-display text-[18px] font-semibold tracking-[-0.025em] text-black mb-3">
              Role access matrix
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-[13px]">
              {visibleRoles.map((r) => {
                const m = ROLE_META[r];
                return (
                  <div
                    key={r}
                    className="rounded-[12px] border border-black/[0.08] p-3.5 space-y-1.5"
                  >
                    <p className="font-semibold text-black">{m.label}</p>
                    <p className="text-[12px] text-[#737373]">
                      Scope: {m.isBranchLocked ? 'Assigned branch only' : 'All branches'}
                    </p>
                    <p className="text-[12px] text-[#24292F]">
                      {m.allowedSections.length} modules · {m.canManageBilling ? 'Billing' : 'No billing'} ·{' '}
                      {m.canAccessSensitiveAssessments ? 'Assessments' : 'Clearance badge only'}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* Side Drawer: Onboard / Edit Trainer */}
      {(drawerMode === 'onboard' || drawerMode === 'edit') && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/35">
          <div
            className="flex-1"
            aria-hidden="true"
            onClick={() => {
              if (!formBusy) {
                setDrawerMode(null);
                setSelectedTrainer(null);
              }
            }}
          />
          <aside
            role="dialog"
            aria-label={drawerMode === 'edit' ? 'Update trainer' : 'Onboard trainer'}
            className="h-full w-full max-w-xl bg-white shadow-2xl flex flex-col"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-black/[0.08]">
              <div>
                <h2 className="font-display text-[19px] font-semibold text-black">
                  {drawerMode === 'edit'
                    ? `Update ${selectedTrainer?.fullName ?? 'trainer'}`
                    : canActivateStaff
                      ? 'Onboard new trainer'
                      : 'Apply to onboard trainer'}
                </h2>
                <p className="text-[12px] text-[#737373]">
                  {drawerMode === 'edit'
                    ? 'Edit profile details, shift timing, and monthly salary.'
                    : canActivateStaff
                      ? 'Add profile, shift days/timing, and monthly salary.'
                      : 'Submitted as Pending Activation until approved.'}
                </p>
              </div>
              <button
                type="button"
                disabled={formBusy}
                onClick={() => {
                  setDrawerMode(null);
                  setSelectedTrainer(null);
                }}
                aria-label="Close drawer"
                className="flex h-9 w-9 items-center justify-center rounded-[10px] mainline-btn-outline"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleTrainerFormSubmit}
              className="flex-1 overflow-y-auto px-6 py-5 space-y-4"
            >
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-[#24292F]">Full name</label>
                <input
                  required
                  aria-label="Trainer full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Rohan Nair"
                  className="h-10 w-full rounded-[10px] border border-black/15 px-3 text-[13px]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[12px] font-medium text-[#24292F]">Role type</label>
                  <select
                    aria-label="Role type"
                    value={consultationsEnabled ? roleType : 'Trainer'}
                    onChange={(e) => setRoleType(e.target.value as 'Trainer' | 'Consultant')}
                    className="h-10 w-full rounded-[10px] border border-black/15 bg-white px-3 text-[13px]"
                  >
                    <option value="Trainer">Trainer</option>
                    {consultationsEnabled && <option value="Consultant">Consultant</option>}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[12px] font-medium text-[#24292F]">Assigned branch</label>
                  <select
                    aria-label="Assigned branch"
                    disabled={isBranchLocked && Boolean(actorBranchId)}
                    value={isBranchLocked && actorBranchId ? actorBranchId : branchId}
                    onChange={(e) => setBranchId(Number(e.target.value))}
                    className="h-10 w-full rounded-[10px] border border-black/15 bg-white px-3 text-[13px] disabled:bg-[#F4F4F5] disabled:text-[#737373]"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[12px] font-medium text-[#24292F]">Speciality</label>
                  <input
                    required
                    aria-label="Speciality"
                    value={speciality}
                    onChange={(e) => setSpeciality(e.target.value)}
                    placeholder="e.g. Strength & Mobility"
                    className="h-10 w-full rounded-[10px] border border-black/15 px-3 text-[13px]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-medium text-[#24292F]">Certifications</label>
                  <input
                    aria-label="Certifications"
                    value={certifications}
                    onChange={(e) => setCertifications(e.target.value)}
                    placeholder="e.g. ACE-CPT, CSCS"
                    className="h-10 w-full rounded-[10px] border border-black/15 px-3 text-[13px]"
                  />
                </div>
              </div>

              <SchedulePicker
                days={days}
                setDays={setDays}
                startTime={startTime}
                setStartTime={setStartTime}
                endTime={endTime}
                setEndTime={setEndTime}
                hasSplit={hasSplit}
                setHasSplit={setHasSplit}
                splitStart={splitStart}
                setSplitStart={setSplitStart}
                splitEnd={splitEnd}
                setSplitEnd={setSplitEnd}
              />

              <div className={`grid grid-cols-1 ${consultationsEnabled ? 'sm:grid-cols-2' : ''} gap-3`}>
                <div className="space-y-1">
                  <label className="text-[12px] font-medium text-[#24292F]">
                    Monthly salary (INR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    aria-label="Monthly salary in INR"
                    value={salaryInr}
                    onChange={(e) => setSalaryInr(Number(e.target.value))}
                    placeholder="e.g. 28000"
                    className="h-10 w-full rounded-[10px] border border-black/15 px-3 text-[13px] tabular-nums"
                  />
                </div>
                {consultationsEnabled && (
                  <div className="space-y-1">
                    <label className="text-[12px] font-medium text-[#24292F]">
                      Consultation fee (INR)
                    </label>
                    <input
                      type="number"
                      min={0}
                      aria-label="Consultation fee in INR"
                      value={consultationFeeInr}
                      onChange={(e) => setConsultationFeeInr(Number(e.target.value))}
                      className="h-10 w-full rounded-[10px] border border-black/15 px-3 text-[13px] tabular-nums"
                    />
                  </div>
                )}
              </div>

              {drawerMode === 'onboard' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[12px] font-medium text-[#24292F]">
                      Login email (optional)
                    </label>
                    <input
                      type="email"
                      aria-label="Portal login email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="coach@indusfitclub.com"
                      className="h-10 w-full rounded-[10px] border border-black/15 px-3 text-[13px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[12px] font-medium text-[#24292F]">
                      Portal password (optional)
                    </label>
                    <input
                      type="password"
                      aria-label="Portal login password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Min 8 characters"
                      minLength={loginPassword ? 8 : undefined}
                      className="h-10 w-full rounded-[10px] border border-black/15 px-3 text-[13px]"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[12px] font-medium text-[#24292F]">Bio / notes</label>
                <textarea
                  rows={2}
                  aria-label="Short bio"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Experience notes (optional)"
                  className="w-full rounded-[10px] border border-black/15 px-3 py-2 text-[13px]"
                />
              </div>

              {drawerMode === 'onboard' && canActivateStaff && (
                <label className="inline-flex items-center gap-2 text-[13px] text-[#24292F] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activateNow}
                    onChange={(e) => setActivateNow(e.target.checked)}
                    className="h-4 w-4 rounded border-black/25 accent-[#2667FF]"
                  />
                  Activate immediately
                </label>
              )}

              {formError && (
                <p role="alert" className="text-[13px] font-medium text-[#DC2626]">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-black/[0.08]">
                <button
                  type="button"
                  disabled={formBusy}
                  onClick={() => {
                    setDrawerMode(null);
                    setSelectedTrainer(null);
                  }}
                  className="mainline-btn-outline h-10 rounded-[12px] px-4 text-[13px] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formBusy}
                  className="mainline-btn-primary inline-flex h-10 items-center gap-1.5 rounded-[12px] px-4 text-[13px] font-medium disabled:opacity-60"
                >
                  {formBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {formBusy
                    ? 'Processing...'
                    : drawerMode === 'edit'
                      ? 'Save changes'
                      : canActivateStaff
                        ? activateNow
                          ? 'Onboard & activate'
                          : 'Save as pending'
                        : 'Submit application'}
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}

      {/* Side Drawer: Salary Management (NO PT commission calculation) */}
      {drawerMode === 'salary' && liveSelectedTrainer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/35">
          <div
            className="flex-1"
            aria-hidden="true"
            onClick={() => {
              if (!salarySaving && !payBusy) {
                setDrawerMode(null);
                setSelectedTrainer(null);
              }
            }}
          />
          <aside
            role="dialog"
            aria-label={`Salary management for ${liveSelectedTrainer.fullName}`}
            className="h-full w-full max-w-lg bg-white shadow-2xl flex flex-col"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-black/[0.08]">
              <div>
                <h2 className="font-display text-[19px] font-semibold text-black">
                  Salary · {liveSelectedTrainer.fullName}
                </h2>
                <p className="text-[12px] text-[#737373]">
                  Current monthly salary:{' '}
                  <strong className="font-mono text-black">
                    {(liveSelectedTrainer.salaryInr ?? 0) > 0
                      ? formatInr(liveSelectedTrainer.salaryInr ?? 0)
                      : 'Not set'}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                disabled={salarySaving || payBusy}
                onClick={() => {
                  setDrawerMode(null);
                  setSelectedTrainer(null);
                }}
                aria-label="Close salary drawer"
                className="flex h-9 w-9 items-center justify-center rounded-[10px] mainline-btn-outline"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {salaryFeedback && (
                <div
                  role={salaryFeedback.tone === 'error' ? 'alert' : 'status'}
                  className={`rounded-[12px] px-4 py-3 text-[13px] font-medium ${
                    salaryFeedback.tone === 'error'
                      ? 'bg-red-50 text-[#DC2626]'
                      : 'bg-emerald-50 text-[#16A34A]'
                  }`}
                >
                  {salaryFeedback.message}
                </div>
              )}

              {/* Update Salary / Increment */}
              <form
                onSubmit={handleUpdateSalary}
                className="rounded-[12px] border border-black/[0.08] p-4 space-y-3"
              >
                <div className="flex items-center gap-2">
                  <IndianRupee className="h-4 w-4 text-[#2667FF]" />
                  <h3 className="text-[14px] font-semibold text-black">
                    Update salary / increment
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[12px] text-[#737373]">Monthly salary (INR)</label>
                    <input
                      type="number"
                      min={0}
                      required
                      aria-label="Updated monthly salary"
                      value={nextSalaryInr}
                      onChange={(e) => setNextSalaryInr(Number(e.target.value))}
                      className="h-10 w-full rounded-[10px] border border-black/15 px-3 text-[13px] tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[12px] text-[#737373]">Quick increment (%)</label>
                    <div className="flex gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={100}
                        aria-label="Increment percentage"
                        value={incrementPct}
                        onChange={(e) => setIncrementPct(Number(e.target.value))}
                        className="h-10 w-full rounded-[10px] border border-black/15 px-2.5 text-[13px] tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={applyIncrement}
                        className="mainline-btn-outline h-10 rounded-[10px] px-3 text-[12px] font-medium whitespace-nowrap"
                      >
                        Apply +{incrementPct}%
                      </button>
                    </div>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={salarySaving}
                  className="mainline-btn-primary inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3.5 text-[13px] font-medium disabled:opacity-60"
                >
                  {salarySaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {salarySaving ? 'Updating...' : 'Save monthly salary'}
                </button>
              </form>

              {/* Record Salary Payout */}
              <form
                onSubmit={handlePaySalary}
                className="rounded-[12px] border border-black/[0.08] p-4 space-y-3"
              >
                <div className="flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-[#16A34A]" />
                  <h3 className="text-[14px] font-semibold text-black">Record salary payout</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[12px] text-[#737373]">Salary month</label>
                    <input
                      type="month"
                      required
                      aria-label="Salary month"
                      value={payMonth}
                      onChange={(e) => setPayMonth(e.target.value)}
                      className="h-10 w-full rounded-[10px] border border-black/15 px-3 text-[13px] tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[12px] text-[#737373]">Amount (INR)</label>
                    <input
                      type="number"
                      min={1}
                      required
                      aria-label="Payout amount in INR"
                      value={payAmountInr}
                      onChange={(e) => setPayAmountInr(Number(e.target.value))}
                      className="h-10 w-full rounded-[10px] border border-black/15 px-3 text-[13px] tabular-nums"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[12px] text-[#737373]">Mode</label>
                    <select
                      aria-label="Salary payment mode"
                      value={payMode}
                      onChange={(e) => setPayMode(e.target.value)}
                      className="h-10 w-full rounded-[10px] border border-black/15 bg-white px-3 text-[13px]"
                    >
                      {['Bank Transfer', 'UPI', 'Cash', 'Cheque'].map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[12px] text-[#737373]">Notes (optional)</label>
                    <input
                      aria-label="Salary payout notes"
                      value={payNotes}
                      onChange={(e) => setPayNotes(e.target.value)}
                      placeholder="UTR / bonus note"
                      className="h-10 w-full rounded-[10px] border border-black/15 px-3 text-[13px]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={payBusy}
                  className="mainline-btn-primary inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3.5 text-[13px] font-medium disabled:opacity-60"
                >
                  {payBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {payBusy ? 'Processing...' : 'Record payout'}
                </button>
              </form>

              {/* Salary Pay History */}
              <div className="space-y-2.5">
                <h3 className="text-[14px] font-semibold text-black">Salary pay history</h3>
                {selectedTrainerHistory.length === 0 ? (
                  <p className="text-[13px] text-[#737373]">No salary payouts recorded yet.</p>
                ) : (
                  <div className="divide-y divide-black/[0.06] rounded-[12px] border border-black/[0.08]">
                    {selectedTrainerHistory.map((p) => (
                      <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-black tabular-nums">
                            {p.monthLabel} · {p.paymentMode}{' '}
                            <span className="font-mono text-[11px] text-[#737373]">
                              {p.referenceNo}
                            </span>
                          </p>
                          <p className="text-[12px] text-[#737373] truncate">
                            {p.notes || 'Monthly salary payout'} · By {p.paidBy}
                          </p>
                        </div>
                        <span className="font-mono text-[13px] font-semibold text-[#16A34A] shrink-0 tabular-nums">
                          {formatInr(p.amountInr)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
