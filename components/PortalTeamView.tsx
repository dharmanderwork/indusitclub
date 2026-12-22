'use client';

import { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Plus, ShieldAlert, ShieldCheck, UserPlus } from 'lucide-react';
import type {
  BranchRecord,
  StaffUserRecord,
  TenantRecord,
  TrainerRecord,
  UserRole,
} from '@/lib/types';
import { canAssignTargetRole, formatInr, ROLE_META } from '@/lib/gym-rules';

interface TeamViewProps {
  tenant: TenantRecord;
  actorRole: UserRole;
  actorBranchId?: number | null;
  users: StaffUserRecord[];
  trainers: TrainerRecord[];
  branches: BranchRecord[];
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
    commissionPct: number;
    bio: string;
    email?: string;
    password?: string;
    isActive: boolean;
  }) => Promise<{ ok: boolean; error?: string; warning?: string }>;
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

export function PortalTeamView({
  tenant,
  actorRole,
  actorBranchId = null,
  users,
  trainers,
  branches,
  canViewTeam,
  canManageTeam,
  canOnboardStaff,
  canActivateStaff,
  canViewCommission,
  onUpdateUserRole,
  onOnboardTrainer,
  onSetTrainerActive,
}: TeamViewProps) {
  const [drafts, setDrafts] = useState<Record<number, { role: UserRole; branchId: string }>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(
    null,
  );

  const isBranchLocked = ROLE_META[actorRole].isBranchLocked;
  const defaultBranchId =
    (isBranchLocked && actorBranchId ? actorBranchId : branches[0]?.id) ?? 1;

  const [fullName, setFullName] = useState('');
  const [roleType, setRoleType] = useState<'Trainer' | 'Consultant'>('Trainer');
  const [branchId, setBranchId] = useState<number>(defaultBranchId);
  const [speciality, setSpeciality] = useState('');
  const [certifications, setCertifications] = useState('');
  const [availability, setAvailability] = useState('Mon–Sat · 06:00–11:00 & 17:00–21:00');
  const [consultationFeeInr, setConsultationFeeInr] = useState(1200);
  const [commissionPct, setCommissionPct] = useState(30);
  const [bio, setBio] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [activateNow, setActivateNow] = useState(canActivateStaff);
  const [onboardingBusy, setOnboardingBusy] = useState(false);
  const [trainerBusyId, setTrainerBusyId] = useState<number | null>(null);
  const [onboardMsg, setOnboardMsg] = useState<{ tone: 'success' | 'error' | 'warn'; message: string } | null>(null);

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
      [...trainers].sort((a, b) => {
        if (a.isActive !== b.isActive) return a.isActive ? 1 : -1;
        return b.id - a.id;
      }),
    [trainers],
  );

  const branchNameById = useMemo(
    () => new Map(branches.map((b) => [b.id, `${b.name} (${b.code})`])),
    [branches],
  );

  async function handleOnboardSubmit(e: React.FormEvent) {
    e.preventDefault();
    setOnboardingBusy(true);
    setOnboardMsg(null);
    const effectiveBranchId = isBranchLocked && actorBranchId ? actorBranchId : branchId;
    const res = await onOnboardTrainer({
      fullName,
      roleType,
      branchId: effectiveBranchId,
      speciality,
      certifications,
      availability,
      consultationFeeInr,
      commissionPct: canViewCommission ? commissionPct : 0,
      bio,
      email: loginEmail.trim() || undefined,
      password: loginPassword || undefined,
      isActive: canActivateStaff ? activateNow : false,
    });
    setOnboardingBusy(false);
    if (res.ok) {
      setOnboardMsg({
        tone: res.warning ? 'warn' : 'success',
        message:
          res.warning ||
          `${roleType} "${fullName}" onboarded and activated.`,
      });
      setFullName('');
      setSpeciality('');
      setCertifications('');
      setBio('');
      setLoginEmail('');
      setLoginPassword('');
    } else {
      setOnboardMsg({ tone: 'error', message: res.error ?? 'Could not onboard profile.' });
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
      setFeedback({
        tone: 'error',
        message: res.error ?? 'Could not update role.',
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-[12px] text-[#737373]">
            {tenant.name} ·{' '}
            {canViewTeam
              ? 'Trainer & consultant onboarding, activation approvals, and staff role access'
              : 'Submit trainer & consultant onboarding applications for your branch'}
          </p>
          <h1 className="font-display text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-black">
            {canViewTeam ? 'Team & onboarding' : 'Staff onboarding'}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-[13px] text-[#24292F] tabular-nums">
          <span>
            <strong className="font-semibold text-black">{activeTrainersCount}</strong> active coaches
          </span>
          {pendingTrainersCount > 0 && (
            <span className="text-[#D97706]">
              <strong className="font-semibold">{pendingTrainersCount}</strong> pending activation
            </span>
          )}
          {canViewTeam && (
            <>
              <span>
                <strong className="font-semibold text-black">{staffCount}</strong> staff logins
              </span>
              <span>
                <strong className="font-semibold text-black">{memberCount}</strong> members
              </span>
            </>
          )}
        </div>
      </div>

      {/* Trainer & Consultant Onboarding + Activation */}
      <section className="mainline-surface rounded-[16px] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-[#2667FF]" />
            <h2 className="font-display text-[18px] font-semibold tracking-[-0.025em] text-black">
              Trainers &amp; consultants roster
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
            className={`flex items-start gap-2.5 rounded-[12px] px-4 py-3 text-[13px] font-medium ${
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

        <div className="divide-y divide-black/[0.06]">
          {sortedTrainers.length === 0 ? (
            <p className="py-3 text-[13px] text-[#737373]">
              No trainers or consultants onboarded for this scope yet.
            </p>
          ) : (
            sortedTrainers.map((t) => (
              <div
                key={t.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-[14px] font-semibold text-black">{t.fullName}</span>
                    <span className="text-[12px] text-[#737373]">
                      {t.roleType} · {branchNameById.get(t.branchId) ?? 'Studio'}
                    </span>
                    <span
                      className={`text-[11px] font-semibold ${
                        t.isActive ? 'text-[#16A34A]' : 'text-[#D97706]'
                      }`}
                    >
                      {t.isActive ? 'Active' : 'Pending Activation'}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#24292F] mt-0.5">
                    {t.speciality} · {t.certifications}
                  </p>
                  <p className="text-[12px] text-[#737373] mt-0.5 tabular-nums">
                    {t.availability} · Fee {formatInr(t.consultationFeeInr)}
                    {canViewCommission ? ` · ${t.commissionPct}% comm.` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {canActivateStaff ? (
                    <button
                      type="button"
                      disabled={trainerBusyId === t.id}
                      onClick={() => void handleToggleTrainer(t)}
                      className={`${
                        t.isActive ? 'mainline-btn-outline' : 'mainline-btn-primary'
                      } h-9 rounded-[10px] px-3.5 text-[12px] font-medium whitespace-nowrap disabled:opacity-50`}
                    >
                      {trainerBusyId === t.id
                        ? 'Updating...'
                        : t.isActive
                          ? 'Deactivate'
                          : 'Activate'}
                    </button>
                  ) : (
                    <span className="text-[12px] text-[#737373] whitespace-nowrap">
                      {t.isActive ? 'Live for bookings' : 'Awaiting activation'}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {canOnboardStaff && (
          <form onSubmit={handleOnboardSubmit} className="border-t border-black/[0.08] pt-4 space-y-3">
            <p className="text-[13px] font-semibold text-black">
              {canActivateStaff
                ? 'Onboard new trainer or consultant'
                : 'Apply to onboard trainer or consultant (branch desk request)'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                required
                aria-label="Trainer or consultant full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full name (e.g. Rohan Nair)"
                className="h-10 rounded-[10px] border border-black/15 px-3 text-[13px]"
              />
              <select
                aria-label="Role type"
                value={roleType}
                onChange={(e) => setRoleType(e.target.value as 'Trainer' | 'Consultant')}
                className="h-10 rounded-[10px] border border-black/15 bg-white px-3 text-[13px]"
              >
                <option value="Trainer">Trainer</option>
                <option value="Consultant">Consultant</option>
              </select>
              <select
                aria-label="Assigned branch"
                disabled={isBranchLocked && Boolean(actorBranchId)}
                value={isBranchLocked && actorBranchId ? actorBranchId : branchId}
                onChange={(e) => setBranchId(Number(e.target.value))}
                className="h-10 rounded-[10px] border border-black/15 bg-white px-3 text-[13px] disabled:bg-[#F4F4F5] disabled:text-[#737373]"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                required
                aria-label="Speciality"
                value={speciality}
                onChange={(e) => setSpeciality(e.target.value)}
                placeholder="Speciality (e.g. Strength & Mobility, Clinical Nutrition)"
                className="h-10 rounded-[10px] border border-black/15 px-3 text-[13px]"
              />
              <input
                aria-label="Certifications"
                value={certifications}
                onChange={(e) => setCertifications(e.target.value)}
                placeholder="Certifications (e.g. ACE-CPT, CSCS)"
                className="h-10 rounded-[10px] border border-black/15 px-3 text-[13px]"
              />
            </div>

            <div className={`grid grid-cols-1 ${canViewCommission ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-2.5`}>
              <input
                aria-label="Availability"
                value={availability}
                onChange={(e) => setAvailability(e.target.value)}
                placeholder="Mon–Sat · 06:00–11:00"
                className="h-10 rounded-[10px] border border-black/15 px-3 text-[13px]"
              />
              <div>
                <input
                  type="number"
                  min={0}
                  aria-label="Consultation fee in INR"
                  value={consultationFeeInr}
                  onChange={(e) => setConsultationFeeInr(Number(e.target.value))}
                  placeholder="Fee (INR)"
                  className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[13px] tabular-nums"
                />
              </div>
              {canViewCommission && (
                <div>
                  <input
                    type="number"
                    min={0}
                    max={80}
                    aria-label="Commission percentage"
                    value={commissionPct}
                    onChange={(e) => setCommissionPct(Number(e.target.value))}
                    placeholder="Commission %"
                    className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[13px] tabular-nums"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="email"
                aria-label="Portal login email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="Portal login email (optional, e.g. coach@indusfitclub.com)"
                className="h-10 rounded-[10px] border border-black/15 px-3 text-[13px]"
              />
              <input
                type="password"
                aria-label="Portal login password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Create portal password (min 8 chars, optional)"
                minLength={loginPassword ? 8 : undefined}
                className="h-10 rounded-[10px] border border-black/15 px-3 text-[13px]"
              />
            </div>

            <textarea
              rows={2}
              aria-label="Short bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Short bio or experience notes (optional)"
              className="w-full rounded-[10px] border border-black/15 px-3 py-2 text-[13px]"
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              {canActivateStaff ? (
                <label className="inline-flex items-center gap-2 text-[13px] text-[#24292F]">
                  <input
                    type="checkbox"
                    checked={activateNow}
                    onChange={(e) => setActivateNow(e.target.checked)}
                    className="h-4 w-4 rounded border-black/25 accent-[#2667FF]"
                  />
                  Activate immediately (uncheck to save as Pending Activation)
                </label>
              ) : (
                <span className="text-[12px] text-[#737373]">
                  Submitted as Pending Activation until Branch Manager or Admin approves.
                </span>
              )}

              <button
                type="submit"
                disabled={onboardingBusy}
                className="mainline-btn-primary inline-flex h-10 items-center gap-1.5 rounded-[12px] px-4 text-[13px] font-medium disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {onboardingBusy
                  ? 'Saving...'
                  : canActivateStaff
                    ? activateNow
                      ? `Add & activate ${roleType.toLowerCase()}`
                      : `Save ${roleType.toLowerCase()} as pending`
                    : 'Submit onboarding request'}
              </button>
            </div>
          </form>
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
                  const editable = canManageTeam && canAssignTargetRole(actorRole, draft.role, u.role);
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
                            {ALL_ROLES.filter((r) =>
                              actorRole === 'super_admin' ? true : r !== 'super_admin',
                            ).map((r) => (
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
                            {u.branchId ? branchNameById.get(u.branchId) ?? 'Assigned' : 'All branches'}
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
          {ALL_ROLES.map((r) => {
            const m = ROLE_META[r];
            return (
              <div key={r} className="rounded-[12px] border border-black/[0.08] p-3.5 space-y-1.5">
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
    </div>
  );
}
