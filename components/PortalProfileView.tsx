'use client';

import { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  User,
} from 'lucide-react';
import type { BranchRecord, MemberRecord, TenantRecord, TrainerRecord, UserRole } from '@/lib/types';
import { computeAgeFromDob, ROLE_META } from '@/lib/gym-rules';
import type { PortalAuthUser } from './PortalAuthForm';

interface PortalProfileViewProps {
  authUser: PortalAuthUser | null;
  sessionToken: string | null;
  role: UserRole;
  tenant: TenantRecord;
  branches: BranchRecord[];
  currentMember?: MemberRecord;
  coachProfile?: TrainerRecord;
  onProfileUpdated?: (updated: PortalAuthUser) => void;
}

const GENDER_OPTIONS = ['Male', 'Female', 'Non-binary', 'Prefer not to say'] as const;

export function PortalProfileView({
  authUser,
  sessionToken,
  role,
  tenant,
  branches,
  currentMember,
  coachProfile,
  onProfileUpdated,
}: PortalProfileViewProps) {
  const roleMeta = ROLE_META[role];
  const branchId = authUser?.branchId ?? currentMember?.branchId ?? coachProfile?.branchId ?? null;
  const branchName = branchId
    ? branches.find((b) => b.id === branchId)?.name ?? 'Assigned Studio'
    : 'All branches';

  const initialName = authUser?.name ?? currentMember?.fullName ?? coachProfile?.fullName ?? roleMeta.label;
  const initialEmail = authUser?.email ?? currentMember?.email ?? 'preview@indusfitclub.com';
  const initialPhone = authUser?.phone || currentMember?.phone || '';
  const initialGender = authUser?.gender || currentMember?.gender || '';
  const initialDob = authUser?.dob || currentMember?.dob || '';

  const [activeTab, setActiveTab] = useState<'details' | 'security'>('details');

  // Editable personal profile fields
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [gender, setGender] = useState(initialGender);
  const [dob, setDob] = useState(initialDob);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');

  // Change password fields
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [submittingPass, setSubmittingPass] = useState(false);
  const [passError, setPassError] = useState('');
  const [passSuccess, setPassSuccess] = useState('');

  const computedAge = computeAgeFromDob(dob);
  const initials = (name || initialName)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'IF';

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileError('');
    setProfileSuccess('');

    if (!authUser) {
      setProfileSuccess('Preview saved locally.');
      return;
    }

    setSavingProfile(true);
    try {
      const headers: HeadersInit = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'fetch',
      };
      if (sessionToken) {
        headers['Authorization'] = `Bearer ${sessionToken}`;
      }
      const res = await fetch('/api/auth/update-profile', {
        method: 'POST',
        headers,
        body: JSON.stringify({ name, phone, gender, dob }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        user?: PortalAuthUser;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.user) {
        setProfileError(data.error ?? 'Could not save profile.');
      } else {
        setProfileSuccess('Profile updated.');
        onProfileUpdated?.(data.user);
      }
    } catch {
      setProfileError('Network error. Please try again.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPassError('');
    setPassSuccess('');

    if (!authUser) {
      setPassError('Sign in with your account to change your password.');
      return;
    }
    if (!currentPassword) {
      setPassError('Enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setPassError('Minimum 8 characters required.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassError('Passwords do not match.');
      return;
    }

    setSubmittingPass(true);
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
        setPassError(data.error ?? 'Could not update password.');
      } else {
        setPassSuccess('Password updated.');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } catch {
      setPassError('Network error. Please try again.');
    } finally {
      setSubmittingPass(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[26px] sm:text-[30px] font-semibold tracking-[-0.03em] text-black leading-tight">
            Profile
          </h1>
          <p className="text-[13px] text-[#737373] mt-0.5">
            {tenant.name} · {branchName}
          </p>
        </div>

        <div className="inline-flex rounded-[12px] bg-[#F4F4F5] p-1 border border-black/[0.06] self-start">
          <button
            type="button"
            onClick={() => setActiveTab('details')}
            className={`h-8 rounded-[9px] px-3.5 text-[13px] font-medium transition-colors ${
              activeTab === 'details'
                ? 'bg-white text-black shadow-xs'
                : 'text-[#737373] hover:text-black'
            }`}
          >
            Personal
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className={`h-8 rounded-[9px] px-3.5 text-[13px] font-medium transition-colors ${
              activeTab === 'security'
                ? 'bg-white text-black shadow-xs'
                : 'text-[#737373] hover:text-black'
            }`}
          >
            Password
          </button>
        </div>
      </div>

      {/* Identity Hero Strip */}
      <section className="rounded-[20px] border border-black/[0.08] bg-white p-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[18px] bg-[#111827] font-display text-[20px] font-semibold tracking-[-0.02em] text-white">
            {initials}
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <h2 className="font-display text-[22px] font-semibold tracking-[-0.025em] text-black truncate">
                {name || initialName}
              </h2>
              <span className="text-[12px] font-medium text-[#2667FF]">{roleMeta.label}</span>
            </div>
            <p className="text-[13px] text-[#737373] truncate">{initialEmail}</p>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 pt-1.5 text-[12px] text-[#24292F] tabular-nums">
              <span>{gender || 'Gender unset'}</span>
              <span>{computedAge !== null ? `${computedAge} yrs` : 'Age unset'}</span>
              {currentMember && <span className="font-mono text-[#737373]">{currentMember.memberCode}</span>}
              {coachProfile && (
                <span>
                  {coachProfile.assignedMembersCount} clients · {coachProfile.sessionsDelivered} sessions
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-black/[0.06] pt-4 text-[12px]">
          <div>
            <p className="text-[#737373] flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5" /> Email
            </p>
            <p className="font-medium text-black truncate mt-0.5">{initialEmail}</p>
          </div>
          <div>
            <p className="text-[#737373] flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5" /> Phone
            </p>
            <p className="font-medium text-black tabular-nums mt-0.5">{phone || '—'}</p>
          </div>
          <div>
            <p className="text-[#737373] flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5" /> Studio
            </p>
            <p className="font-medium text-black truncate mt-0.5">{branchName}</p>
          </div>
          <div>
            <p className="text-[#737373] flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" /> Access
            </p>
            <p className="font-medium text-black mt-0.5">{roleMeta.shortLabel}</p>
          </div>
        </div>
      </section>

      {activeTab === 'details' ? (
        <section className="rounded-[20px] border border-black/[0.08] bg-white p-6">
          <div className="flex items-center gap-2 mb-5">
            <User className="h-4 w-4 text-[#2667FF]" />
            <h3 className="font-display text-[17px] font-semibold text-black">
              Personal details
            </h3>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prof-name" className="block text-[12px] font-medium text-[#24292F] mb-1.5">
                  Full name
                </label>
                <input
                  id="prof-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mainline-input"
                />
              </div>

              <div>
                <label htmlFor="prof-phone" className="block text-[12px] font-medium text-[#24292F] mb-1.5">
                  Phone number
                </label>
                <input
                  id="prof-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98000 00000"
                  className="mainline-input tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="prof-gender" className="block text-[12px] font-medium text-[#24292F] mb-1.5">
                  Gender
                </label>
                <select
                  id="prof-gender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="mainline-input"
                >
                  <option value="">Select gender</option>
                  {GENDER_OPTIONS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="prof-dob" className="block text-[12px] font-medium text-[#24292F] mb-1.5">
                  Date of birth
                </label>
                <div className="flex items-center gap-2.5">
                  <input
                    id="prof-dob"
                    type="date"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="mainline-input flex-1 tabular-nums"
                  />
                  <div className="shrink-0 text-right min-w-[58px]">
                    <p className="text-[10px] uppercase tracking-[0.04em] text-[#737373]">Age</p>
                    <p className="font-display text-[15px] font-semibold text-black tabular-nums leading-tight">
                      {computedAge !== null ? `${computedAge}` : '—'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {profileError && (
              <p role="alert" className="text-[13px] font-medium text-[#DC2626]">
                {profileError}
              </p>
            )}
            {profileSuccess && (
              <p role="status" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#16A34A]">
                <CheckCircle2 className="h-4 w-4" />
                {profileSuccess}
              </p>
            )}

            <div className="flex justify-end pt-2 border-t border-black/[0.06]">
              <button
                type="submit"
                disabled={savingProfile}
                className="mainline-btn-primary inline-flex h-10 items-center gap-2 rounded-[10px] px-5 text-[13px] font-medium disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {savingProfile ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </form>
        </section>
      ) : (
        <section className="rounded-[20px] border border-black/[0.08] bg-white p-6">
          <div className="flex items-center gap-2 mb-5">
            <KeyRound className="h-4 w-4 text-[#2667FF]" />
            <h3 className="font-display text-[17px] font-semibold text-black">
              Update password
            </h3>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label htmlFor="prof-curr-pass" className="block text-[12px] font-medium text-[#24292F] mb-1.5">
                Current password
              </label>
              <div className="relative">
                <input
                  id="prof-curr-pass"
                  type={showCurrent ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="mainline-input pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((p) => !p)}
                  aria-label={showCurrent ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#737373] hover:text-black"
                >
                  {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prof-new-pass" className="block text-[12px] font-medium text-[#24292F] mb-1.5">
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
                    aria-label={showNew ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#737373] hover:text-black"
                  >
                    {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="prof-confirm-pass" className="block text-[12px] font-medium text-[#24292F] mb-1.5">
                  Confirm password
                </label>
                <input
                  id="prof-confirm-pass"
                  type={showNew ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mainline-input"
                />
              </div>
            </div>

            {passError && (
              <p role="alert" className="text-[13px] font-medium text-[#DC2626]">
                {passError}
              </p>
            )}
            {passSuccess && (
              <p role="status" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#16A34A]">
                <CheckCircle2 className="h-4 w-4" />
                {passSuccess}
              </p>
            )}

            <div className="flex justify-end pt-2 border-t border-black/[0.06]">
              <button
                type="submit"
                disabled={submittingPass}
                className="mainline-btn-primary inline-flex h-10 items-center gap-2 rounded-[10px] px-5 text-[13px] font-medium disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                {submittingPass ? 'Updating...' : 'Update password'}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
