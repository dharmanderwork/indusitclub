'use client';

import { useState, type FormEvent } from 'react';
import { ArrowRight, ShieldCheck, Smartphone } from 'lucide-react';

export interface PortalAuthUser {
  id: number;
  uid: string;
  tenantId: number;
  branchId: number | null;
  name: string;
  email: string;
  phone: string;
  gender?: string;
  dob?: string;
  role: string;
  createdAt: string;
}

interface PortalAuthFormProps {
  clientName: string;
  clientDomain: string;
  superAdminBootstrapRequired: boolean;
  demoPreviewEnabled: boolean;
  onAuthenticated: (user: PortalAuthUser, token: string) => void;
  onPreviewMember: () => void;
  onPreviewAdmin: () => void;
}

export function PortalAuthForm({
  clientName,
  clientDomain,
  superAdminBootstrapRequired,
  demoPreviewEnabled,
  onAuthenticated,
  onPreviewMember,
  onPreviewAdmin,
}: PortalAuthFormProps) {
  const [mode, setMode] = useState<'login' | 'register'>(
    superAdminBootstrapRequired ? 'register' : 'login',
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [setupCode, setSetupCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body =
        mode === 'login'
          ? { email, password }
          : { name, email, password, ...(setupCode.trim() ? { setupCode: setupCode.trim() } : {}) };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as {
        user?: PortalAuthUser;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.user || !data.token) {
        setError(data.error ?? 'Authentication failed. Please try again.');
        return;
      }
      onAuthenticated(data.user, data.token);
    } catch {
      setError('Unable to reach authentication server. Please retry.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-md mainline-surface rounded-[16px] p-6 sm:p-8 space-y-5">
      <div>
        <p className="text-[12px] font-medium text-[#0550AE]">
          {clientDomain} · Member Portal
        </p>
        <h1 className="font-display mt-1.5 text-[26px] font-semibold tracking-[-0.025em] text-black">
          {mode === 'login' ? `Sign in to ${clientName}` : `Create ${clientName} account`}
        </h1>
        <p className="mt-1.5 text-[14px] leading-[1.5] text-[#262626]">
          {mode === 'login'
            ? 'Access your digital QR studio pass, PT bookings, assessments, and GST receipts.'
            : superAdminBootstrapRequired
              ? 'First-time setup: create your Super Admin owner account or register as a club member.'
              : 'Register with your email to access your member profile. Staff roles are assigned by your club admin.'}
        </p>
      </div>

      <div className="grid grid-cols-2 rounded-[12px] bg-[#F4F4F5] p-1 text-[13px] font-medium">
        <button
          type="button"
          onClick={() => {
            setMode('login');
            setError('');
          }}
          className={`h-9 rounded-[9px] transition-colors ${
            mode === 'login' ? 'bg-white text-black shadow-sm' : 'text-[#737373] hover:text-black'
          }`}
        >
          Sign in
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('register');
            setError('');
          }}
          className={`h-9 rounded-[9px] transition-colors ${
            mode === 'register'
              ? 'bg-white text-black shadow-sm'
              : 'text-[#737373] hover:text-black'
          }`}
        >
          Create account
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-[10px] bg-red-50 px-3.5 py-2.5 text-[13px] text-[#DC2626]">
          {error}
        </p>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
        {mode === 'register' && (
          <div>
            <label htmlFor="auth-name" className="block text-[12px] font-medium text-[#24292F] mb-1">
              Full name
            </label>
            <input
              id="auth-name"
              type="text"
              required
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Aarav Sharma"
              className="h-10 w-full rounded-[10px] border border-black/15 bg-white px-3 text-[14px] text-black focus:border-[#2667FF] focus:outline-none"
            />
          </div>
        )}

        <div>
          <label htmlFor="auth-email" className="block text-[12px] font-medium text-[#24292F] mb-1">
            Email address
          </label>
          <input
            id="auth-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="h-10 w-full rounded-[10px] border border-black/15 bg-white px-3 text-[14px] text-black focus:border-[#2667FF] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="auth-password" className="block text-[12px] font-medium text-[#24292F] mb-1">
            Password
          </label>
          <input
            id="auth-password"
            type="password"
            required
            minLength={8}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={mode === 'login' ? 'Enter your password' : 'Minimum 8 characters'}
            className="h-10 w-full rounded-[10px] border border-black/15 bg-white px-3 text-[14px] text-black focus:border-[#2667FF] focus:outline-none"
          />
        </div>

        {mode === 'register' && superAdminBootstrapRequired && (
          <div>
            <label htmlFor="auth-setup-code" className="block text-[12px] font-medium text-[#24292F] mb-1">
              Owner setup code (optional)
            </label>
            <input
              id="auth-setup-code"
              type="password"
              value={setupCode}
              onChange={(e) => setSetupCode(e.target.value)}
              placeholder="Required only if ADMIN_SETUP_CODE is set"
              className="h-10 w-full rounded-[10px] border border-black/15 bg-white px-3 text-[14px] text-black focus:border-[#2667FF] focus:outline-none"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="mainline-btn-primary flex h-11 w-full items-center justify-center gap-2 rounded-[12px] text-[15px] font-medium disabled:opacity-60"
        >
          <ShieldCheck className="h-4 w-4" />
          {submitting
            ? mode === 'login'
              ? 'Signing in...'
              : 'Creating account...'
            : mode === 'login'
              ? 'Sign in'
              : 'Create account'}
        </button>
      </form>

      {demoPreviewEnabled && (
        <button
          type="button"
          onClick={onPreviewMember}
          className="mainline-btn-outline flex h-11 w-full items-center justify-center gap-2 rounded-[12px] text-[14px] font-medium"
        >
          Preview {clientName} Member App
          <ArrowRight className="h-4 w-4" />
        </button>
      )}

      <div className="border-t border-black/[0.08] pt-4 text-[12px] text-[#737373] space-y-2.5">
        <p className="flex items-center gap-2 text-[#24292F] font-medium">
          <Smartphone className="h-4 w-4 text-[#2667FF]" />
          Secured directly by {clientName} PostgreSQL sessions
        </p>
        {demoPreviewEnabled ? (
          <div className="flex items-center justify-between pt-1">
            <span>Club staff or Super Admin?</span>
            <button
              type="button"
              onClick={onPreviewAdmin}
              className="font-medium text-[#0550AE] hover:underline"
            >
              Open Super Admin Demo
            </button>
          </div>
        ) : (
          <p className="text-[12px] text-[#737373]">
            Staff roles and branch access are assigned by your club admin inside Team &amp; Access.
          </p>
        )}
      </div>
    </div>
  );
}
