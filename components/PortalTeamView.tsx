'use client';

import { useMemo, useState } from 'react';
import { CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { BranchRecord, StaffUserRecord, TenantRecord, UserRole } from '@/lib/types';
import { canAssignTargetRole, ROLE_META } from '@/lib/gym-rules';

interface TeamViewProps {
  tenant: TenantRecord;
  actorRole: UserRole;
  users: StaffUserRecord[];
  branches: BranchRecord[];
  canManageTeam: boolean;
  onUpdateUserRole: (payload: {
    userId: number;
    role: UserRole;
    branchId: number | null;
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
  users,
  branches,
  canManageTeam,
  onUpdateUserRole,
}: TeamViewProps) {
  const [drafts, setDrafts] = useState<Record<number, { role: UserRole; branchId: string }>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(
    null,
  );

  const staffCount = useMemo(() => users.filter((u) => u.role !== 'member').length, [users]);
  const memberCount = useMemo(() => users.filter((u) => u.role === 'member').length, [users]);

  const branchNameById = useMemo(
    () => new Map(branches.map((b) => [b.id, `${b.name} (${b.code})`])),
    [branches],
  );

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
            {tenant.name} · Assign staff roles and branch scopes for real Google-authenticated accounts
          </p>
          <h1 className="font-display text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-black">
            Team &amp; access control
          </h1>
        </div>
        <div className="flex items-center gap-4 text-[13px] text-[#24292F] tabular-nums">
          <span>
            <strong className="font-semibold text-black">{staffCount}</strong> staff
          </span>
          <span>
            <strong className="font-semibold text-black">{memberCount}</strong> members
          </span>
        </div>
      </div>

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
            No registered accounts yet. Ask staff members to sign in once with Google on{' '}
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
    </div>
  );
}
