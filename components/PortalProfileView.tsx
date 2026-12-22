'use client';

import { useState } from 'react';
import { Building2, CheckCircle2, Eye, EyeOff, KeyRound, Mail, Phone, ShieldCheck, UserCircle2 } from 'lucide-react';
import type { BranchRecord, MemberRecord, TenantRecord, TrainerRecord, UserRole } from '@/lib/types';
import { ROLE_META } from '@/lib/gym-rules';
import type { PortalAuthUser } from './PortalAuthForm';

interface PortalProfileViewProps {
  authUser: PortalAuthUser | null;
  sessionToken: string | null;
  role: UserRole;
  tenant: TenantRecord;
  branches: BranchRecord[];
  currentMember?: MemberRecord;
  coachProfile?: TrainerRecord;
}

export function PortalProfileView({
  authUser,
  sessionToken,
  role,
  tenant,
  branches,
  currentMember,
  coachProfile,
}: PortalProfileViewProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const roleMeta = ROLE_META[role];
  const branchId = authUser?.branchId ?? currentMember?.branchId ?? coachProfile?.branchId ?? null;
  const branchName = branchId
    ? branches.find((b) => b.id === branchId)?.name ?? 'Assigned Studio'
    : 'All branches';

  const displayName = authUser?.name ?? currentMember?.fullName ?? coachProfile?.fullName ?? roleMeta.label;
  const displayEmail = authUser?.email ?? currentMember?.email ?? 'preview@indusfitclub.com';
  const displayPhone = authUser?.phone || currentMember?.phone || 'Not added yet';

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!authUser) {
      setErrorMsg('Sign in with your live account to update your password.');
      return;
    }
    if (!currentPassword) {
      setErrorMsg('Please enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMsg('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const headers: HeadersInit = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'fetch',
      };
      if (sessionToken) {
        headers['Authorization'] = `Bearer ${sessionToken}`;
      }
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers,
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error ?? 'Could not update password.');
      } else {
        setSuccessMsg('Password updated successfully. Use your new password on your next sign-in.');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } catch {
      setErrorMsg('Network error updating password. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <p className="text-[12px] text-[#737373]">
          Account settings · {tenant.name} · Password &amp; role details
        </p>
        <h1 className="font-display text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-black">
          My profile
        </h1>
      </div>

      {/* Featured Identity Card */}
      <section className="liquid-glass-featured rounded-[20px] p-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] bg-white/15 border border-white/25">
            <UserCircle2 className="h-8 w-8 text-white" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] text-white/80 font-medium">{roleMeta.label}</p>
            <h2 className="font-display text-[22px] font-semibold tracking-[-0.02em] text-white truncate">
              {displayName}
            </h2>
            <p className="text-[13px] text-white/85 truncate">{displayEmail}</p>
          </div>
          {coachProfile && (
            <div className="flex items-center gap-5 border-t sm:border-t-0 border-white/20 pt-3 sm:pt-0 tabular-nums">
              <div>
                <p className="text-[11px] text-white/75">Clients</p>
                <p className="font-display text-[20px] font-semibold text-white">
                  {coachProfile.assignedMembersCount}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-white/75">Sessions</p>
                <p className="font-display text-[20px] font-semibold text-white">
                  {coachProfile.sessionsDelivered}
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Account Details */}
        <section className="lg:col-span-5 liquid-glass-card rounded-[18px] p-5 sm:p-6 space-y-4">
          <h3 className="font-display text-[17px] font-semibold text-black">
            Account details
          </h3>
          <div className="space-y-3 text-[13px]">
            <div className="flex items-start gap-2.5">
              <Mail className="h-4 w-4 text-[#2667FF] mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-[#737373]">Email</p>
                <p className="font-medium text-black break-all">{displayEmail}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Phone className="h-4 w-4 text-[#2667FF] mt-0.5 shrink-0" />
              <div>
                <p className="text-[11px] text-[#737373]">Phone</p>
                <p className="font-medium text-black tabular-nums">{displayPhone}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 text-[#2667FF] mt-0.5 shrink-0" />
              <div>
                <p className="text-[11px] text-[#737373]">Role &amp; Access</p>
                <p className="font-medium text-black">{roleMeta.label}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Building2 className="h-4 w-4 text-[#2667FF] mt-0.5 shrink-0" />
              <div>
                <p className="text-[11px] text-[#737373]">Branch Scope</p>
                <p className="font-medium text-black">{branchName}</p>
              </div>
            </div>
            {coachProfile && (
              <div className="pt-2 border-t border-black/[0.06] space-y-1">
                <p className="text-[11px] text-[#737373]">Coach Speciality</p>
                <p className="font-medium text-black">{coachProfile.speciality}</p>
                <p className="text-[12px] text-[#737373]">{coachProfile.certifications}</p>
                <p className="text-[12px] text-[#24292F]">{coachProfile.availability}</p>
              </div>
            )}
            {currentMember && (
              <div className="pt-2 border-t border-black/[0.06] space-y-1">
                <p className="text-[11px] text-[#737373]">Membership</p>
                <p className="font-medium text-black">
                  {currentMember.planName} · {currentMember.status}
                </p>
                <p className="text-[12px] text-[#737373] font-mono">{currentMember.memberCode}</p>
              </div>
            )}
          </div>
        </section>

        {/* Change Password Form */}
        <section className="lg:col-span-7 liquid-glass-card rounded-[18px] p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#2667FF]/10 text-[#2667FF]">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-[17px] font-semibold text-black">
                Change password
              </h3>
              <p className="text-[12px] text-[#737373]">
                Update your login password. Minimum 8 characters required.
              </p>
            </div>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-4">
            <div className="form-section-card space-y-3.5">
              <div>
                <label htmlFor="prof-curr-pass" className="mainline-label">
                  Current password
                </label>
                <div className="relative">
                  <input
                    id="prof-curr-pass"
                    type={showCurrent ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter your current password"
                    className="mainline-input pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent((p) => !p)}
                    aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#737373] hover:text-black"
                  >
                    {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prof-new-pass" className="mainline-label">
                    New password
                  </label>
                  <div className="relative">
                    <input
                      id="prof-new-pass"
                      type={showNew ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min 8 characters"
                      className="mainline-input pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNew((p) => !p)}
                      aria-label={showNew ? 'Hide new password' : 'Show new password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#737373] hover:text-black"
                    >
                      {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="prof-confirm-pass" className="mainline-label">
                    Confirm new password
                  </label>
                  <input
                    id="prof-confirm-pass"
                    type={showNew ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                    className="mainline-input"
                  />
                </div>
              </div>
            </div>

            {errorMsg && (
              <p role="alert" className="rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-2 text-[13px] font-medium text-[#DC2626]">
                {errorMsg}
              </p>
            )}

            {successMsg && (
              <p role="status" className="rounded-[10px] border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-[13px] font-medium text-[#166534] flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{successMsg}</span>
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="mainline-btn-primary inline-flex h-10 items-center gap-2 rounded-[12px] px-5 text-[14px] font-medium disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                {submitting ? 'Updating...' : 'Update password'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
