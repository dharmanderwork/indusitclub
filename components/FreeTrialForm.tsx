'use client';

import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { BranchRecord, MembershipPlanRecord } from '@/lib/types';
import { formatInr } from '@/lib/gym-rules';

interface FreeTrialFormProps {
  tenantName: string;
  branches: BranchRecord[];
  plans: MembershipPlanRecord[];
  defaultBranch?: string;
  defaultPlan?: string;
}

export function FreeTrialForm({
  tenantName,
  branches,
  plans,
  defaultBranch,
  defaultPlan,
}: FreeTrialFormProps) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [preferredBranch, setPreferredBranch] = useState(
    defaultBranch || branches[0]?.name || 'Koramangala Flagship',
  );
  const [interestedPlan, setInterestedPlan] = useState(
    defaultPlan || plans[1]?.name || plans[0]?.name || 'Quarterly Performance',
  );
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    if (fullName.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (phone.replace(/\D/g, '').length < 10) {
      setFormError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/public/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          phone,
          email,
          preferredBranch,
          interestedPlan,
          notes,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setFormError(data.error ?? 'Could not submit your trial request. Please retry.');
      } else {
        setFormSuccess(
          `Free trial pass reserved for ${fullName.trim()} at ${preferredBranch}. Our ${tenantName} team will confirm your studio slot shortly.`,
        );
        setFullName('');
        setPhone('');
        setEmail('');
        setNotes('');
      }
    } catch {
      setFormError('Network error submitting your enquiry. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mainline-surface rounded-[16px] p-6 sm:p-8 space-y-4"
      noValidate
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="enquiry-name"
            className="block text-[13px] font-medium text-[#24292F] mb-1.5"
          >
            Full name
          </label>
          <input
            id="enquiry-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g. Vikram Shenoy"
            className="w-full h-11 rounded-[12px] border border-black/15 bg-white px-3.5 text-[14px] text-black placeholder:text-[#737373] focus:border-[#2667FF] focus:outline-none"
          />
        </div>
        <div>
          <label
            htmlFor="enquiry-phone"
            className="block text-[13px] font-medium text-[#24292F] mb-1.5"
          >
            Mobile number
          </label>
          <input
            id="enquiry-phone"
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98450 00000"
            className="w-full h-11 rounded-[12px] border border-black/15 bg-white px-3.5 text-[14px] text-black placeholder:text-[#737373] focus:border-[#2667FF] focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="enquiry-email"
            className="block text-[13px] font-medium text-[#24292F] mb-1.5"
          >
            Email address
          </label>
          <input
            id="enquiry-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.in"
            className="w-full h-11 rounded-[12px] border border-black/15 bg-white px-3.5 text-[14px] text-black placeholder:text-[#737373] focus:border-[#2667FF] focus:outline-none"
          />
        </div>
        <div>
          <label
            htmlFor="enquiry-branch"
            className="block text-[13px] font-medium text-[#24292F] mb-1.5"
          >
            Preferred studio
          </label>
          <select
            id="enquiry-branch"
            value={preferredBranch}
            onChange={(e) => setPreferredBranch(e.target.value)}
            className="w-full h-11 rounded-[12px] border border-black/15 bg-white px-3.5 text-[14px] text-black focus:border-[#2667FF] focus:outline-none"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.name}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label
          htmlFor="enquiry-plan"
          className="block text-[13px] font-medium text-[#24292F] mb-1.5"
        >
          What are you interested in?
        </label>
        <select
          id="enquiry-plan"
          value={interestedPlan}
          onChange={(e) => setInterestedPlan(e.target.value)}
          className="w-full h-11 rounded-[12px] border border-black/15 bg-white px-3.5 text-[14px] text-black focus:border-[#2667FF] focus:outline-none"
        >
          {plans.map((p) => (
            <option key={p.id} value={p.name}>
              {p.name} — {formatInr(p.priceInr)}
            </option>
          ))}
          <option value="Complimentary Day Pass">Complimentary Day Pass</option>
          <option value="Personal Training Assessment">Personal Training Assessment</option>
          <option value="Nutrition / Physio Consultation">Nutrition / Physio Consultation</option>
        </select>
      </div>

      <div>
        <label
          htmlFor="enquiry-notes"
          className="block text-[13px] font-medium text-[#24292F] mb-1.5"
        >
          Goals or preferred visit time (optional)
        </label>
        <textarea
          id="enquiry-notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Morning strength training, fat loss coaching, InBody scan..."
          className="w-full rounded-[12px] border border-black/15 bg-white px-3.5 py-2.5 text-[14px] text-black placeholder:text-[#737373] focus:border-[#2667FF] focus:outline-none"
        />
      </div>

      {formError && (
        <p
          role="alert"
          className="rounded-[10px] bg-red-50 px-3.5 py-2.5 text-[13px] font-medium text-[#DC2626]"
        >
          {formError}
        </p>
      )}

      {formSuccess && (
        <p
          role="status"
          className="rounded-[10px] bg-emerald-50 px-3.5 py-2.5 text-[13px] font-medium text-[#16A34A]"
        >
          {formSuccess}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="mainline-btn-primary inline-flex h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-[12px] px-6 text-[15px] font-medium disabled:opacity-60"
      >
        {submitting ? 'Booking your pass...' : 'Book free trial pass'}
        <ArrowRight className="h-4 w-4" />
      </button>
    </form>
  );
}
