'use client';

import { useMemo, useState } from 'react';
import { Calendar, CalendarDays, CheckCircle2, Clock, MapPin, Plus, Search, Users, XCircle } from 'lucide-react';
import type {
  BranchRecord,
  MemberRecord,
  PtPackageRecord,
  PtPurchaseRecord,
  PtSessionRecord,
  TrainerRecord,
} from '@/lib/types';
import { formatInr, getOngoingPtPurchase, hasBookingConflict, toIstDateKey } from '@/lib/gym-rules';
import { PtSessionCalendar } from './PtSessionCalendar';

interface PtConsultProps {
  modeView: 'pt' | 'consultations';
  branches: BranchRecord[];
  members: MemberRecord[];
  trainers: TrainerRecord[];
  ptPackages: PtPackageRecord[];
  ptPurchases: PtPurchaseRecord[];
  ptSessions: PtSessionRecord[];
  isMemberView?: boolean;
  isTrainerView?: boolean;
  showPricing?: boolean;
  canViewCommission?: boolean;
  currentMember?: MemberRecord;
  coachProfile?: TrainerRecord;
  todayVisitingBranchId?: number | null;
  onScheduleSession: (payload: {
    memberId: number;
    trainerId: number;
    branchId: number;
    purchaseId: number | null;
    sessionType: 'PT' | 'Consultation';
    mode: string;
    scheduledDate: string;
    startTime: string;
    endTime: string;
    notes: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onLogPtSession?: (payload: {
    memberId: number;
    trainerId: number;
    branchId: number;
    purchaseId: number | null;
    scheduledDate: string;
    status: 'Completed' | 'Missed';
    workoutSummary: string;
    notes: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onUpdateSessionStatus: (payload: {
    sessionId: number;
    status: 'Scheduled' | 'Completed' | 'Missed' | 'Cancelled';
    notes?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

export function PortalPtAndConsultationsView({
  modeView,
  branches,
  members,
  trainers,
  ptPackages,
  ptPurchases,
  ptSessions,
  isMemberView = false,
  isTrainerView = false,
  showPricing = true,
  canViewCommission = true,
  currentMember,
  coachProfile,
  todayVisitingBranchId = null,
  onScheduleSession,
  onLogPtSession,
  onUpdateSessionStatus,
}: PtConsultProps) {
  const isConsult = modeView === 'consultations';
  const branchNameById = useMemo(
    () => new Map(branches.map((b) => [b.id, b.name])),
    [branches],
  );

  const homeBranch = useMemo(
    () =>
      isMemberView && currentMember
        ? branches.find((b) => b.id === currentMember.branchId) ?? branches[0]
        : branches[0],
    [branches, currentMember, isMemberView],
  );
  const visitingBranch = useMemo(
    () =>
      todayVisitingBranchId
        ? branches.find((b) => b.id === todayVisitingBranchId) ?? null
        : null,
    [branches, todayVisitingBranchId],
  );

  // Members see their Home Branch by default, plus today's visiting branch if checked in there today.
  const bookingBranches = useMemo(() => {
    if (!isMemberView || !homeBranch) return branches;
    if (visitingBranch && visitingBranch.id !== homeBranch.id) {
      return [homeBranch, visitingBranch];
    }
    return [homeBranch];
  }, [branches, homeBranch, isMemberView, visitingBranch]);

  const allowedBranchIds = useMemo(
    () => new Set(bookingBranches.map((b) => b.id)),
    [bookingBranches],
  );

  const relevantStaff = useMemo(() => {
    const activeOnly = trainers.filter((t) => t.isActive);
    const byRole = activeOnly.filter((t) =>
      isConsult ? t.roleType === 'Consultant' : t.roleType === 'Trainer',
    );
    const pool = byRole.length > 0 ? byRole : activeOnly;
    if (!isMemberView) return pool;
    const branchScoped = pool.filter((t) => allowedBranchIds.has(t.branchId));
    return branchScoped.length > 0 ? branchScoped : pool;
  }, [trainers, isConsult, isMemberView, allowedBranchIds]);

  const staffList = relevantStaff;

  const filteredSessions = useMemo(
    () =>
      ptSessions.filter((s) =>
        isConsult ? s.sessionType === 'Consultation' : s.sessionType === 'PT',
      ),
    [ptSessions, isConsult],
  );

  const bookableMembers = useMemo(() => {
    if (!isConsult) {
      const ptPool = members.filter((m) => Boolean(getOngoingPtPurchase(m.id, ptPurchases)));
      if (isTrainerView && coachProfile) {
        return ptPool.filter((m) => {
          const ongoing = getOngoingPtPurchase(m.id, ptPurchases);
          return ongoing ? ongoing.trainerId === coachProfile.id : false;
        });
      }
      return ptPool;
    }
    return members;
  }, [isTrainerView, isConsult, coachProfile, members, ptPurchases]);

  const effectiveTrainerList = useMemo(() => {
    if (isTrainerView && !isConsult && coachProfile) {
      return [coachProfile];
    }
    return staffList;
  }, [isTrainerView, isConsult, coachProfile, staffList]);

  const defaultBranchId =
    isTrainerView && !isConsult && coachProfile
      ? coachProfile.branchId
      : isMemberView && visitingBranch
        ? visitingBranch.id
        : homeBranch?.id ?? branches[0]?.id ?? 1;
  const defaultMemberId = isMemberView && currentMember ? currentMember.id : bookableMembers[0]?.id ?? 0;
  const defaultTrainerId = effectiveTrainerList[0]?.id ?? coachProfile?.id ?? staffList[0]?.id ?? 1;
  const todayIst = toIstDateKey(new Date().toISOString()) || '2026-12-14';

  const [pickedMemberId, setPickedMemberId] = useState<number | null>(null);
  const [pickedTrainerId, setPickedTrainerId] = useState<number | null>(null);
  const [pickedBranchId, setPickedBranchId] = useState<number | null>(null);
  const [sessionMode, setSessionMode] = useState<string>(isConsult ? 'Video' : 'In-Person');
  const [scheduledDate, setScheduledDate] = useState(todayIst);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [workoutSummary, setWorkoutSummary] = useState('');
  const [notes, setNotes] = useState('');
  const [bookingError, setBookingError] = useState('');
  const [bookingSuccess, setBookingSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ptTab, setPtTab] = useState<'sessions' | 'clients'>('sessions');
  const [clientSearch, setClientSearch] = useState('');

  const activePtPurchases = useMemo(() => {
    const base = isTrainerView && !isConsult && coachProfile
      ? ptPurchases.filter((p) => p.trainerId === coachProfile.id && p.status !== 'Cancelled')
      : ptPurchases.filter((p) => p.status !== 'Cancelled');
    const q = clientSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (p) =>
        p.memberName.toLowerCase().includes(q) ||
        p.packageName.toLowerCase().includes(q) ||
        p.trainerName.toLowerCase().includes(q),
    );
  }, [ptPurchases, isTrainerView, isConsult, coachProfile, clientSearch]);

  const totalPtClientCount = useMemo(
    () =>
      (isTrainerView && !isConsult && coachProfile
        ? ptPurchases.filter((p) => p.trainerId === coachProfile.id && p.status !== 'Cancelled')
        : ptPurchases.filter((p) => p.status !== 'Cancelled')
      ).length,
    [ptPurchases, isTrainerView, isConsult, coachProfile],
  );

  const effectiveMemberId =
    isMemberView && currentMember
      ? currentMember.id
      : pickedMemberId && bookableMembers.some((m) => m.id === pickedMemberId)
        ? pickedMemberId
        : defaultMemberId;
  const effectiveBranchId =
    isTrainerView && !isConsult && coachProfile
      ? coachProfile.branchId
      : pickedBranchId && bookingBranches.some((b) => b.id === pickedBranchId)
        ? pickedBranchId
        : defaultBranchId;
  const effectiveTrainerId =
    isTrainerView && !isConsult && coachProfile
      ? coachProfile.id
      : pickedTrainerId && effectiveTrainerList.some((t) => t.id === pickedTrainerId)
        ? pickedTrainerId
        : defaultTrainerId;

  const selectedMemberObj = bookableMembers.find((m) => m.id === effectiveMemberId);
  const selectedMemberPrimaryTrainer = selectedMemberObj?.assignedTrainerId
    ? trainers.find((t) => t.id === selectedMemberObj.assignedTrainerId)
    : undefined;

  const activePurchaseForMember = ptPurchases.find(
    (p) => p.memberId === effectiveMemberId && p.remainingSessions > 0,
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBookingError('');
    setBookingSuccess('');

    if (!isConsult && onLogPtSession) {
      if (!effectiveMemberId) {
        setBookingError('Select a trainee to log this session.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await onLogPtSession({
          memberId: effectiveMemberId,
          trainerId: effectiveTrainerId,
          branchId: effectiveBranchId,
          purchaseId: activePurchaseForMember ? activePurchaseForMember.id : null,
          scheduledDate,
          status: 'Completed',
          workoutSummary: workoutSummary.trim() || 'Personal Training Session',
          notes,
        });
        if (!res.ok) {
          setBookingError(res.error ?? 'Could not log PT session.');
        } else {
          setBookingSuccess(
            `Completed session logged for ${selectedMemberObj?.fullName ?? 'trainee'} on ${scheduledDate}.`,
          );
          setWorkoutSummary('');
          setNotes('');
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (
      hasBookingConflict(ptSessions, {
        trainerId: effectiveTrainerId,
        scheduledDate,
        startTime,
        endTime,
      })
    ) {
      setBookingError(
        `Conflict detected: this consultant already has an overlapping booking on ${scheduledDate} (${startTime}–${endTime}).`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await onScheduleSession({
        memberId: effectiveMemberId,
        trainerId: effectiveTrainerId,
        branchId: effectiveBranchId,
        purchaseId: null,
        sessionType: 'Consultation',
        mode: sessionMode,
        scheduledDate,
        startTime,
        endTime,
        notes,
      });
      if (!res.ok) {
        setBookingError(res.error ?? 'Could not schedule consultation.');
      } else {
        const bookedBranchName = branchNameById.get(effectiveBranchId) ?? 'your branch';
        setBookingSuccess(
          `Consultation confirmed at ${bookedBranchName} for ${scheduledDate} (${startTime}–${endTime}).`,
        );
        setNotes('');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[12px] text-[#737373]">
          {isMemberView && homeBranch
            ? `Home branch: ${homeBranch.name}${visitingBranch ? ` · Visiting ${visitingBranch.name} today` : ''}`
            : isConsult
              ? 'Wellness consultations & appointment slots'
              : 'Walk-in session logging · Credits deduct automatically'}
        </p>
        <h1 className="font-display text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-black">
          {isConsult ? 'Consultations' : 'Personal training'}
        </h1>
      </div>

      {/* Same-day Visiting Branch PT Unlock Notice */}
      {isMemberView && visitingBranch && homeBranch && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-[12px] border border-[#2667FF]/25 bg-[#2667FF]/[0.06] px-4 py-3 text-[13px] text-[#0550AE]"
        >
          <MapPin className="h-4 w-4 shrink-0 mt-0.5 text-[#2667FF]" />
          <span>
            You checked in at <strong className="font-semibold">{visitingBranch.name}</strong> today.
            Same-day {isConsult ? 'consultation' : 'PT program'} access at{' '}
            <strong className="font-semibold">{visitingBranch.name}</strong> is unlocked under your
            membership while your primary profile remains on {homeBranch.name}.
          </span>
        </div>
      )}

      {/* Trainer Coaching Profile Summary (NO pricing / NO commission) */}
      {isTrainerView && !isConsult && coachProfile && (
        <section className="liquid-glass-featured rounded-[18px] p-5 text-white">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-[12px] text-white/80">My coaching profile · {coachProfile.speciality}</p>
              <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-white mt-0.5">
                {coachProfile.fullName}
              </h2>
              <p className="text-[12px] text-white/85 mt-1">
                {coachProfile.certifications} · {coachProfile.availability}
              </p>
            </div>
            <div className="flex items-center gap-6 tabular-nums border-t sm:border-t-0 border-white/20 pt-3 sm:pt-0">
              <div>
                <p className="text-[11px] text-white/75">Sessions delivered</p>
                <p className="font-display text-[22px] font-semibold text-white">
                  {coachProfile.sessionsDelivered}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-white/75">Active PT clients</p>
                <p className="font-display text-[22px] font-semibold text-white">
                  {totalPtClientCount}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* PT Portal Tab Switch: Sessions & Calendar vs PT Clients */}
      {!isConsult && (
        <div className="flex flex-wrap items-center gap-1 rounded-[12px] border border-black/[0.08] bg-[#FAFAFA] p-1 w-fit">
          <button
            type="button"
            onClick={() => setPtTab('sessions')}
            className={`inline-flex items-center gap-1.5 rounded-[9px] px-3.5 py-2 text-[13px] font-medium transition-colors whitespace-nowrap ${
              ptTab === 'sessions'
                ? 'bg-white text-black shadow-xs border border-black/[0.06]'
                : 'text-[#525252] hover:text-black'
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            <span>Sessions &amp; Calendar</span>
          </button>
          <button
            type="button"
            onClick={() => setPtTab('clients')}
            className={`inline-flex items-center gap-1.5 rounded-[9px] px-3.5 py-2 text-[13px] font-medium transition-colors whitespace-nowrap ${
              ptTab === 'clients'
                ? 'bg-white text-black shadow-xs border border-black/[0.06]'
                : 'text-[#525252] hover:text-black'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>PT Clients ({totalPtClientCount})</span>
          </button>
        </div>
      )}

      {/* PT Clients Tab Content */}
      {!isConsult && ptTab === 'clients' && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-[18px] font-semibold tracking-[-0.02em] text-black">
                {isTrainerView ? 'My PT clients' : 'Active PT clients'}
              </h2>
              <p className="text-[12px] text-[#737373]">
                {isTrainerView
                  ? 'All active personal training packages assigned to you.'
                  : 'All active personal training client packages in view.'}
              </p>
            </div>
            {totalPtClientCount > 0 && (
              <div className="flex w-full sm:w-64 items-center gap-2 h-9 rounded-[10px] border border-black/15 bg-white px-3 focus-within:border-[#2667FF]">
                <Search className="h-4 w-4 shrink-0 text-[#737373]" />
                <input
                  type="search"
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  placeholder="Search PT clients..."
                  aria-label="Search PT clients"
                  className="w-full bg-transparent text-[13px] text-black placeholder:text-[#737373] focus:outline-none"
                />
              </div>
            )}
          </div>

          {activePtPurchases.length === 0 ? (
            <div className="liquid-glass-card rounded-[16px] p-8 text-center">
              <Users className="h-6 w-6 text-[#A1A1A1] mx-auto mb-2" />
              <p className="text-[14px] font-medium text-black">
                {totalPtClientCount === 0
                  ? isTrainerView
                    ? 'No PT clients assigned yet'
                    : 'No active PT clients in this branch'
                  : 'No PT clients match your search'}
              </p>
              <p className="text-[12px] text-[#737373] mt-1">
                {totalPtClientCount === 0
                  ? 'Assign a PT package to a member to see them listed here.'
                  : 'Try clearing the search filter.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {activePtPurchases.map((pur) => (
                <div key={pur.id} className="liquid-glass-card rounded-[16px] p-5">
                  <div className="flex items-center justify-between text-[12px] text-[#737373]">
                    <span>{pur.trainerName}</span>
                    <span className="tabular-nums">Valid till {pur.validUntil}</span>
                  </div>
                  <h3 className="font-display mt-1.5 text-[18px] font-semibold text-black">
                    {pur.memberName}
                  </h3>
                  <p className="text-[13px] text-[#24292F]">{pur.packageName}</p>
                  <div className="mt-4 flex items-baseline justify-between">
                    <span className="font-display text-[26px] font-semibold text-[#2667FF] tabular-nums">
                      {pur.remainingSessions}
                    </span>
                    <span className="text-[12px] text-[#737373] tabular-nums">
                      of {pur.totalSessions} sessions remaining
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-[#E5E5E5] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#2667FF]"
                      style={{
                        width: `${Math.round(
                          (pur.remainingSessions / Math.max(1, pur.totalSessions)) * 100,
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {!isTrainerView && ptPackages.length > 0 && (
            <div className="pt-2 space-y-3">
              <h3 className="font-display text-[15px] font-semibold text-black">
                Available PT packages
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {ptPackages.map((pkg) => (
                  <div key={`pkg-${pkg.id}`} className="liquid-glass-card rounded-[16px] p-5 bg-[#FAFAFA]/80">
                    <p className="text-[12px] text-[#0550AE] font-medium">Available PT package</p>
                    <h4 className="font-display mt-1 text-[17px] font-semibold text-black">{pkg.name}</h4>
                    <p className="mt-1 text-[13px] text-[#737373] tabular-nums">
                      {pkg.sessionsCount} sessions · {pkg.validityDays} days · {pkg.trainerName}
                    </p>
                    {showPricing && (
                      <p className="font-display mt-4 text-[20px] font-semibold text-black tabular-nums">
                        {formatInr(pkg.priceInr)}{' '}
                        <span className="text-[12px] font-normal text-[#737373]">+ GST</span>
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {(isConsult || ptTab === 'sessions') && (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Schedule Form (Staff only — Members view PT session logs read-only) */}
        {isMemberView ? (
          <section className="lg:col-span-5 liquid-glass-card rounded-[16px] p-5 sm:p-6 space-y-3">
            <h2 className="font-display text-[18px] font-semibold tracking-[-0.025em] text-black">
              {isConsult ? 'Consultation schedule' : 'Assigned PT coaching'}
            </h2>
            <p className="text-[13px] text-[#24292F] leading-relaxed">
              {isConsult
                ? 'Consultations are booked by the studio desk or consultant.'
                : 'Sessions appear here once your trainer logs your visit.'}
            </p>
            {currentMember && (
              <div className="rounded-[12px] border border-black/[0.06] bg-white/70 p-3.5 text-[13px] space-y-1">
                <p className="font-semibold text-black">{currentMember.fullName}</p>
                <p className="text-[12px] text-[#737373]">
                  {currentMember.planName} · {currentMember.status}
                </p>
              </div>
            )}
          </section>
        ) : (
        <section className="lg:col-span-5 liquid-glass-card rounded-[16px] p-5 sm:p-6">
          <h2 className="font-display text-[18px] font-semibold tracking-[-0.025em] text-black mb-1">
            {isConsult ? 'Book consultation slot' : 'Log PT session'}
          </h2>
          <p className="text-[12px] text-[#737373] mb-4">
            {isConsult
              ? 'Conflict protection prevents double booking.'
              : 'Record a session when the trainee arrives. Deducts 1 credit automatically.'}
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="form-section-card space-y-3">
              {isTrainerView && !isConsult && (
                <p className="text-[11px] font-medium text-[#0550AE]">
                  Showing only trainees assigned to you. Front desk can assign a substitute trainer if needed.
                </p>
              )}
              <div>
                <label htmlFor="pt-member" className="mainline-label">
                  Member
                </label>
                {bookableMembers.length === 0 ? (
                  <p className="rounded-[10px] border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-[#92400E]">
                    No assigned trainees found yet. Ask Front Desk or Branch Manager to assign a member to your coaching profile.
                  </p>
                ) : (
                  <select
                    id="pt-member"
                    value={String(effectiveMemberId)}
                    onChange={(e) => setPickedMemberId(Number(e.target.value))}
                    className="mainline-input"
                  >
                    {bookableMembers.map((m) => {
                      const activePkg = ptPurchases.find(
                        (p) => p.memberId === m.id && p.remainingSessions > 0,
                      );
                      return (
                        <option key={m.id} value={String(m.id)}>
                          {m.fullName} ({m.memberCode})
                          {!isConsult && activePkg ? ` · ${activePkg.remainingSessions} left` : ''}
                        </option>
                      );
                    })}
                  </select>
                )}
              </div>

              {!isTrainerView && !isConsult && selectedMemberObj && (
                <p className="text-[11px] text-[#737373]">
                  Primary trainer:{' '}
                  <strong className="text-[#24292F]">
                    {selectedMemberPrimaryTrainer?.fullName ?? 'Unassigned'}
                  </strong>{' '}
                  · Any active trainer can cover if unavailable.
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pt-trainer" className="mainline-label">
                    {isConsult ? 'Consultant' : 'Trainer'}
                  </label>
                  <select
                    id="pt-trainer"
                    disabled={isTrainerView && !isConsult}
                    value={String(effectiveTrainerId)}
                    onChange={(e) => setPickedTrainerId(Number(e.target.value))}
                    className="mainline-input disabled:bg-black/[0.03] disabled:text-[#24292F]"
                  >
                    {effectiveTrainerList.map((t) => (
                      <option key={t.id} value={String(t.id)}>
                        {t.fullName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="pt-branch" className="mainline-label">
                    {isConsult ? 'Mode' : 'Studio branch'}
                  </label>
                  {isConsult ? (
                    <select
                      id="pt-branch"
                      value={sessionMode}
                      onChange={(e) => setSessionMode(e.target.value)}
                      className="mainline-input"
                    >
                      <option value="In-Person">In-Person</option>
                      <option value="Video">Video Link</option>
                      <option value="Phone">Phone</option>
                    </select>
                  ) : isTrainerView ? (
                    <input
                      id="pt-branch"
                      type="text"
                      readOnly
                      value={branchNameById.get(effectiveBranchId) ?? 'Assigned branch'}
                      className="mainline-input bg-black/[0.03] text-[#24292F] cursor-default"
                    />
                  ) : (
                    <select
                      id="pt-branch"
                      value={String(effectiveBranchId)}
                      onChange={(e) => setPickedBranchId(Number(e.target.value))}
                      className="mainline-input"
                    >
                      {bookingBranches.map((b) => (
                        <option key={b.id} value={String(b.id)}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            </div>

            {isConsult ? (
              <div className="form-section-card grid grid-cols-3 gap-2.5">
                <div>
                  <label htmlFor="pt-date" className="mainline-label">
                    Date
                  </label>
                  <input
                    id="pt-date"
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="mainline-input px-2.5 text-[13px] tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="pt-start" className="mainline-label">
                    Start
                  </label>
                  <input
                    id="pt-start"
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="mainline-input px-2.5 text-[13px] tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="pt-end" className="mainline-label">
                    End
                  </label>
                  <input
                    id="pt-end"
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full h-10 rounded-[10px] border border-black/15 px-2.5 text-[13px] tabular-nums"
                  />
                </div>
              </div>
            ) : (
              <div className="form-section-card space-y-3">
                <div>
                  <label htmlFor="pt-date" className="mainline-label">
                    Session date
                  </label>
                  <input
                    id="pt-date"
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="mainline-input px-2.5 text-[13px] tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="pt-summary" className="mainline-label">
                    Session focus
                  </label>
                  <input
                    id="pt-summary"
                    value={workoutSummary}
                    onChange={(e) => setWorkoutSummary(e.target.value)}
                    placeholder="e.g. Lower body strength & mobility"
                    className="mainline-input text-[13px]"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="pt-notes" className="block text-[12px] font-medium text-[#24292F] mb-1">
                {isConsult ? 'Consultation notes' : 'Note'}
              </label>
              <textarea
                id="pt-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  isConsult
                    ? 'Recommendations, follow-up plan...'
                    : 'Weights, RPE, cues, modifications...'
                }
                className="w-full rounded-[10px] border border-black/15 px-3 py-2 text-[13px]"
              />
            </div>

            {bookingError && (
              <p role="alert" className="rounded-[10px] bg-red-50 px-3 py-2 text-[12px] font-medium text-[#DC2626]">
                {bookingError}
              </p>
            )}
            {bookingSuccess && (
              <p role="status" className="rounded-[10px] bg-emerald-50 px-3 py-2 text-[12px] font-medium text-[#16A34A]">
                {bookingSuccess}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || (!isConsult && bookableMembers.length === 0)}
              className="mainline-btn-primary inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-[12px] text-[14px] font-medium disabled:opacity-60"
            >
              {isConsult ? <Plus className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
              {submitting
                ? 'Saving...'
                : isConsult
                  ? 'Confirm consultation'
                  : 'Log session'}
            </button>
          </form>
        </section>
        )}

        {/* Sessions Log / Trainer Monthly Calendar */}
        <section className="lg:col-span-7 mainline-surface rounded-[16px] p-5 sm:p-6">
          {!isConsult ? (
            <PtSessionCalendar
              mode="trainer"
              sessions={filteredSessions}
              branches={branches}
              title="PT session calendar"
              compact
              detailMode="drawer"
            />
          ) : (
            <>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-[18px] font-semibold tracking-[-0.025em] text-black">
                  Consultation calendar
                </h2>
                <span className="text-[12px] text-[#737373] tabular-nums">
                  {filteredSessions.length} total
                </span>
              </div>

          {filteredSessions.length === 0 ? (
            <p className="text-[13px] text-[#737373] py-6">
              {isConsult
                ? 'No consultations booked yet.'
                : 'No PT sessions logged yet.'}
            </p>
          ) : (
            <div className="divide-y divide-black/[0.06]">
              {filteredSessions.map((session) => (
                <div key={session.id} className="py-4 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div>
                      <p className="text-[14px] font-semibold text-black">
                        {session.memberName}{' '}
                        <span className="font-normal text-[#737373]">with</span>{' '}
                        {session.trainerName}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px] text-[#24292F] tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-[#737373]" />
                          {session.scheduledDate}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-[#737373]" />
                          {session.startTime}–{session.endTime}
                        </span>
                        <span>· {branchNameById.get(session.branchId) ?? 'Studio'}</span>
                        <span>· {session.mode}</span>
                      </p>
                    </div>
                    <span
                      className={`text-[12px] font-semibold whitespace-nowrap ${
                        session.status === 'Completed'
                          ? 'text-[#16A34A]'
                          : session.status === 'Scheduled'
                            ? 'text-[#2667FF]'
                            : session.status === 'Missed'
                              ? 'text-[#D97706]'
                              : 'text-[#737373]'
                      }`}
                    >
                      {session.status}
                    </span>
                  </div>

                  {session.notes && (
                    <p className="text-[13px] text-[#262626] bg-[#FAFAFA] rounded-[10px] px-3 py-2 border border-black/[0.05]">
                      {session.notes}
                    </p>
                  )}

                  {session.status === 'Scheduled' && !isMemberView && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateSessionStatus({ sessionId: session.id, status: 'Completed' })
                        }
                        className="mainline-btn-primary inline-flex h-8 items-center gap-1 rounded-[8px] px-3 text-[12px] font-medium"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark completed
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateSessionStatus({ sessionId: session.id, status: 'Missed' })
                        }
                        className="mainline-btn-outline inline-flex h-8 items-center gap-1 rounded-[8px] px-3 text-[12px] font-medium"
                      >
                        No-show (deduct)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateSessionStatus({ sessionId: session.id, status: 'Cancelled' })
                        }
                        className="mainline-btn-outline inline-flex h-8 items-center gap-1 rounded-[8px] px-3 text-[12px] font-medium text-[#737373]"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
            </>
          )}
        </section>
      </div>
      )}

      {/* Staff Roster Performance */}
      {(isConsult || (!isTrainerView && ptTab === 'sessions')) && (
      <section className="mainline-surface rounded-[16px] p-5 sm:p-6">
        <h2 className="font-display text-[18px] font-semibold tracking-[-0.025em] text-black mb-3">
          {isMemberView
            ? isConsult
              ? 'Available wellness consultants'
              : 'Available coaches at your studio'
            : isConsult
              ? showPricing
                ? 'Consultants & fees'
                : 'Consultants roster'
              : canViewCommission
                ? 'Trainer workload, retention & commission'
                : 'Trainer workload & retention'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 tabular-nums">
          {staffList.map((t) => (
            <div key={t.id} className="rounded-[12px] border border-black/[0.08] p-4">
              <p className="text-[14px] font-semibold text-black">{t.fullName}</p>
              <p className="text-[12px] text-[#737373]">
                {t.speciality} · {branchNameById.get(t.branchId) ?? 'Studio'}
              </p>
              <p className="mt-2 text-[12px] text-[#24292F]">{t.availability}</p>
              <div className="mt-3 flex items-center justify-between text-[12px] border-t border-black/[0.06] pt-2.5">
                {isMemberView ? (
                  <span className="text-[#737373]">{t.sessionsDelivered} sessions coached</span>
                ) : (
                  <span className="text-[#737373]">
                    {t.assignedMembersCount} clients · {t.sessionsDelivered} delivered
                  </span>
                )}
                <span className="font-semibold text-[#0550AE]">
                  {isConsult
                    ? showPricing
                      ? formatInr(t.consultationFeeInr)
                      : `${t.retentionPct}% retention`
                    : isMemberView
                      ? 'Assigned coach'
                      : canViewCommission
                        ? `${t.commissionPct}% comm.`
                        : `${t.retentionPct}% retention`}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
      )}
    </div>
  );
}

