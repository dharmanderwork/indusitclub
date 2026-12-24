'use client';

import { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Download,
  Globe,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  AttendanceRecordItem,
  AuditLogRecord,
  BranchRecord,
  FitnessTestSnapshotRecord,
  InvoiceRecord,
  MemberRecord,
  MembershipPlanRecord,
  PaymentRecord,
  PtPackageRecord,
  PtPurchaseRecord,
  PtSessionRecord,
  TenantRecord,
  TrainerRecord,
} from '@/lib/types';
import {
  formatInr,
  isConsultationModuleEnabled,
} from '@/lib/gym-rules';
import { QrPass } from './QrPass';
import { AttendanceCalendarView } from './AttendanceCalendarView';
import { PtSessionCalendar } from './PtSessionCalendar';

/* 1. Branches, Plans & Public Website CMS */
interface BranchesCmsProps {
  tenant: TenantRecord;
  branches: BranchRecord[];
  plans: MembershipPlanRecord[];
  ptPackages?: PtPackageRecord[];
  trainers?: TrainerRecord[];
  canDeleteBranch: boolean;
  canManagePlans: boolean;
  onCreateBranch: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
  onDeleteBranch: (branchId: number) => Promise<{ ok: boolean; error?: string }>;
  onCreatePlan: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
  onTogglePlanStatus: (planId: number, isActive: boolean) => Promise<{ ok: boolean; error?: string }>;
  onDeletePlan: (planId: number) => Promise<{ ok: boolean; error?: string }>;
  onCreatePtPackage?: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
  onDeletePtPackage?: (ptPackageId: number) => Promise<{ ok: boolean; error?: string }>;
  onUpdateWebsiteCms: (payload: {
    websiteHeroTitle: string;
    websiteHeroSubtitle: string;
    websiteOfferBanner: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

export function PortalBranchesCmsView({
  tenant,
  branches,
  plans,
  ptPackages = [],
  trainers = [],
  canDeleteBranch,
  canManagePlans,
  onCreateBranch,
  onDeleteBranch,
  onCreatePlan,
  onTogglePlanStatus,
  onDeletePlan,
  onCreatePtPackage,
  onDeletePtPackage,
  onUpdateWebsiteCms,
}: BranchesCmsProps) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [phone, setPhone] = useState('+91 80 4128 9400');
  const [timings, setTimings] = useState('05:30 AM – 10:30 PM (Mon–Sun)');
  const [capacity, setCapacity] = useState(80);
  const [branchMsg, setBranchMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [confirmDeleteBranchId, setConfirmDeleteBranchId] = useState<number | null>(null);
  const [deletingBranchId, setDeletingBranchId] = useState<number | null>(null);

  const [planName, setPlanName] = useState('');
  const [planType, setPlanType] = useState('Standard');
  const [planDurationDays, setPlanDurationDays] = useState(90);
  const [planPriceInr, setPlanPriceInr] = useState(8500);
  const [planJoiningFeeInr, setPlanJoiningFeeInr] = useState(0);
  const [planTaxRate, setPlanTaxRate] = useState(tenant.gstRate || 18);
  const [planBranchScope, setPlanBranchScope] = useState('All Branches');
  const [planAccessRules, setPlanAccessRules] = useState('Full floor access · 05:30–22:30');
  const [planAddons, setPlanAddons] = useState('Locker, Steam & Sauna');
  const [planActive, setPlanActive] = useState(true);
  const [planMsg, setPlanMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [confirmDeletePlanId, setConfirmDeletePlanId] = useState<number | null>(null);
  const [busyPlanId, setBusyPlanId] = useState<number | null>(null);

  const [ptPkgName, setPtPkgName] = useState('');
  const [ptSessionsCount, setPtSessionsCount] = useState(12);
  const [ptValidityDays, setPtValidityDays] = useState(60);
  const [ptPriceInr, setPtPriceInr] = useState(15000);
  const [ptTrainerId, setPtTrainerId] = useState('');
  const [ptPkgMsg, setPtPkgMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [confirmDeletePtPkgId, setConfirmDeletePtPkgId] = useState<number | null>(null);
  const [busyPtPkgId, setBusyPtPkgId] = useState<number | null>(null);

  const [heroTitle, setHeroTitle] = useState(tenant.websiteHeroTitle);
  const [heroSubtitle, setHeroSubtitle] = useState(tenant.websiteHeroSubtitle);
  const [offerBanner, setOfferBanner] = useState(tenant.websiteOfferBanner);
  const [cmsMsg, setCmsMsg] = useState('');

  async function handleAddBranch(e: React.FormEvent) {
    e.preventDefault();
    setBranchMsg(null);
    const res = await onCreateBranch({ name, code, address, city, phone, timings, capacity });
    if (res.ok) {
      setBranchMsg({ tone: 'ok', text: `Branch "${name}" added to ${tenant.name}.` });
      setName('');
      setCode('');
      setAddress('');
    } else {
      setBranchMsg({ tone: 'err', text: res.error ?? 'Could not add branch.' });
    }
  }

  async function handleConfirmDeleteBranch(branch: BranchRecord) {
    setDeletingBranchId(branch.id);
    setBranchMsg(null);
    const res = await onDeleteBranch(branch.id);
    setDeletingBranchId(null);
    setConfirmDeleteBranchId(null);
    if (res.ok) {
      setBranchMsg({ tone: 'ok', text: `Branch "${branch.name}" (${branch.code}) deleted.` });
    } else {
      setBranchMsg({ tone: 'err', text: res.error ?? 'Could not delete branch.' });
    }
  }

  async function handleAddPlan(e: React.FormEvent) {
    e.preventDefault();
    setPlanMsg(null);
    const res = await onCreatePlan({
      name: planName,
      planType,
      durationDays: planDurationDays,
      priceInr: planPriceInr,
      joiningFeeInr: planJoiningFeeInr,
      taxRate: planTaxRate,
      branchScope: planBranchScope,
      accessRules: planAccessRules,
      addons: planAddons,
      isActive: planActive,
    });
    if (res.ok) {
      setPlanMsg({ tone: 'ok', text: `Plan "${planName}" added.` });
      setPlanName('');
      setPlanJoiningFeeInr(0);
    } else {
      setPlanMsg({ tone: 'err', text: res.error ?? 'Could not add membership plan.' });
    }
  }

  async function handleTogglePlan(plan: MembershipPlanRecord) {
    setBusyPlanId(plan.id);
    setPlanMsg(null);
    const res = await onTogglePlanStatus(plan.id, !plan.isActive);
    setBusyPlanId(null);
    setPlanMsg(
      res.ok
        ? { tone: 'ok', text: `"${plan.name}" is now ${!plan.isActive ? 'Active' : 'Archived'}.` }
        : { tone: 'err', text: res.error ?? 'Could not update plan status.' },
    );
  }

  async function handleConfirmDeletePlan(plan: MembershipPlanRecord) {
    setBusyPlanId(plan.id);
    setPlanMsg(null);
    const res = await onDeletePlan(plan.id);
    setBusyPlanId(null);
    setConfirmDeletePlanId(null);
    setPlanMsg(
      res.ok
        ? { tone: 'ok', text: `Plan "${plan.name}" deleted.` }
        : { tone: 'err', text: res.error ?? 'Could not delete plan.' },
    );
  }

  async function handleAddPtPackage(e: React.FormEvent) {
    e.preventDefault();
    if (!onCreatePtPackage) return;
    setPtPkgMsg(null);
    const res = await onCreatePtPackage({
      name: ptPkgName,
      sessionsCount: ptSessionsCount,
      validityDays: ptValidityDays,
      priceInr: ptPriceInr,
      trainerId: ptTrainerId ? Number(ptTrainerId) : null,
    });
    if (res.ok) {
      setPtPkgMsg({ tone: 'ok', text: `PT package "${ptPkgName}" created.` });
      setPtPkgName('');
      setPtTrainerId('');
    } else {
      setPtPkgMsg({ tone: 'err', text: res.error ?? 'Could not create PT package.' });
    }
  }

  async function handleConfirmDeletePtPackage(pkg: PtPackageRecord) {
    if (!onDeletePtPackage) return;
    setBusyPtPkgId(pkg.id);
    setPtPkgMsg(null);
    const res = await onDeletePtPackage(pkg.id);
    setBusyPtPkgId(null);
    setConfirmDeletePtPkgId(null);
    setPtPkgMsg(
      res.ok
        ? { tone: 'ok', text: `PT package "${pkg.name}" deleted.` }
        : { tone: 'err', text: res.error ?? 'Could not delete PT package.' },
    );
  }

  async function handleSaveCms(e: React.FormEvent) {
    e.preventDefault();
    setCmsMsg('');
    const res = await onUpdateWebsiteCms({
      websiteHeroTitle: heroTitle,
      websiteHeroSubtitle: heroSubtitle,
      websiteOfferBanner: offerBanner,
    });
    setCmsMsg(
      res.ok
        ? `Public website copy updated for ${tenant.domain}.`
        : res.error ?? 'Could not update website copy.',
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[12px] text-[#737373]">
          Branch locations, timings, INR membership plans &amp; add-ons, and live public website CMS
        </p>
        <h1 className="font-display text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-black">
          Branches, plans &amp; website CMS
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Existing Branches + Add Branch */}
        <section className="lg:col-span-7 mainline-surface rounded-[16px] p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[18px] font-semibold text-black">
              Active branches ({branches.length})
            </h2>
            <span className="font-mono text-[12px] text-[#737373]">{tenant.domain}</span>
          </div>

          <div className="divide-y divide-black/[0.06]">
            {branches.map((b) => {
              const confirming = confirmDeleteBranchId === b.id;
              return (
                <div key={b.id} className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-black">
                      {b.name}{' '}
                      <span className="font-mono text-[11px] font-normal text-[#737373]">
                        {b.code}
                      </span>
                    </p>
                    <p className="text-[12px] text-[#262626] mt-0.5">
                      {b.address}, {b.city}
                    </p>
                    <p className="text-[12px] text-[#737373] mt-0.5">
                      {b.timings} · Capacity {b.capacity} · {b.phone}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-[12px] font-medium text-[#16A34A]">{b.status}</span>
                    {canDeleteBranch && !confirming && (
                      <button
                        type="button"
                        disabled={branches.length <= 1}
                        title={
                          branches.length <= 1
                            ? 'Cannot delete the only branch'
                            : `Delete ${b.name}`
                        }
                        onClick={() => setConfirmDeleteBranchId(b.id)}
                        className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-red-200 px-2.5 text-[12px] font-medium text-[#DC2626] hover:bg-red-50 disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    )}
                    {canDeleteBranch && confirming && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingBranchId === b.id}
                          onClick={() => void handleConfirmDeleteBranch(b)}
                          className="h-8 rounded-[8px] bg-[#DC2626] px-2.5 text-[12px] font-medium text-white hover:bg-red-700 disabled:opacity-50"
                        >
                          {deletingBranchId === b.id ? 'Deleting...' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteBranchId(null)}
                          className="h-8 rounded-[8px] border border-black/15 px-2.5 text-[12px] font-medium text-[#24292F]"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <form onSubmit={handleAddBranch} className="border-t border-black/[0.08] pt-4 space-y-3">
            <p className="text-[13px] font-semibold text-black">Add new branch location</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                required
                aria-label="Branch name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Whitefield Club"
                className="sm:col-span-2 h-10 rounded-[10px] border border-black/15 px-3 text-[13px]"
              />
              <input
                required
                aria-label="Branch code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="BLR-WFD"
                className="h-10 rounded-[10px] border border-black/15 px-3 text-[13px] font-mono uppercase"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                required
                aria-label="Branch address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="ITPL Main Road, Whitefield"
                className="sm:col-span-2 h-10 rounded-[10px] border border-black/15 px-3 text-[13px]"
              />
              <input
                aria-label="Branch capacity"
                type="number"
                min={10}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="h-10 rounded-[10px] border border-black/15 px-3 text-[13px] tabular-nums"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                aria-label="City"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="h-10 rounded-[10px] border border-black/15 px-3 text-[13px]"
              />
              <input
                aria-label="Timings"
                value={timings}
                onChange={(e) => setTimings(e.target.value)}
                className="h-10 rounded-[10px] border border-black/15 px-3 text-[13px]"
              />
            </div>
            {branchMsg && (
              <p
                role={branchMsg.tone === 'err' ? 'alert' : 'status'}
                className={`text-[12px] font-medium ${
                  branchMsg.tone === 'err' ? 'text-[#DC2626]' : 'text-[#16A34A]'
                }`}
              >
                {branchMsg.text}
              </p>
            )}
            <button
              type="submit"
              className="mainline-btn-primary inline-flex h-10 items-center gap-1.5 rounded-[12px] px-4 text-[13px] font-medium"
            >
              <Plus className="h-4 w-4" />
              Add branch
            </button>
          </form>
        </section>

        {/* Live Website CMS */}
        <section className="lg:col-span-5 mainline-surface rounded-[16px] p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[#2667FF]" />
            <h2 className="font-display text-[18px] font-semibold text-black">
              Public website CMS (WEB-03)
            </h2>
          </div>
          <p className="text-[12px] text-[#737373]">
            Edit banners and headlines shown on {tenant.domain}.
          </p>

          <form onSubmit={handleSaveCms} className="space-y-3">
            <div>
              <label htmlFor="cms-title" className="block text-[12px] font-medium text-[#24292F] mb-1">
                Hero headline
              </label>
              <textarea
                id="cms-title"
                rows={2}
                value={heroTitle}
                onChange={(e) => setHeroTitle(e.target.value)}
                className="w-full rounded-[10px] border border-black/15 px-3 py-2 text-[13px]"
              />
            </div>
            <div>
              <label htmlFor="cms-sub" className="block text-[12px] font-medium text-[#24292F] mb-1">
                Hero subtitle
              </label>
              <textarea
                id="cms-sub"
                rows={3}
                value={heroSubtitle}
                onChange={(e) => setHeroSubtitle(e.target.value)}
                className="w-full rounded-[10px] border border-black/15 px-3 py-2 text-[13px]"
              />
            </div>
            <div>
              <label htmlFor="cms-offer" className="block text-[12px] font-medium text-[#24292F] mb-1">
                Seasonal offer line
              </label>
              <input
                id="cms-offer"
                value={offerBanner}
                onChange={(e) => setOfferBanner(e.target.value)}
                className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[13px]"
              />
            </div>
            {cmsMsg && (
              <p role="status" className="text-[12px] font-medium text-[#16A34A]">
                {cmsMsg}
              </p>
            )}
            <button
              type="submit"
              className="mainline-btn-primary h-10 w-full rounded-[12px] text-[14px] font-medium"
            >
              Publish website copy
            </button>
          </form>

        </section>
      </div>

      {/* Membership Plans & Add-ons Management */}
      <section className="mainline-surface rounded-[16px] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-[18px] font-semibold text-black">
              Membership plans &amp; add-ons ({plans.length})
            </h2>
            <p className="text-[12px] text-[#737373]">
              Create standard, PT combo, or add-on plans, control GST and joining fees, and publish or archive anytime.
            </p>
          </div>
          <span className="text-[12px] text-[#737373] tabular-nums">
            {plans.filter((p) => p.isActive).length} active
          </span>
        </div>

        <div className="divide-y divide-black/[0.06]">
          {plans.length === 0 ? (
            <p className="py-4 text-[13px] text-[#737373]">
              No membership plans yet. Use the form below to create your first plan.
            </p>
          ) : (
            plans.map((p) => {
              const confirming = confirmDeletePlanId === p.id;
              return (
                <div
                  key={p.id}
                  className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-[14px] font-semibold text-black">{p.name}</span>
                      <span className="text-[12px] text-[#737373]">
                        {p.planType} · {p.durationDays} days · {p.branchScope}
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          p.isActive ? 'text-[#16A34A]' : 'text-[#737373]'
                        }`}
                      >
                        {p.isActive ? 'Active' : 'Archived'}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#24292F] mt-0.5 tabular-nums">
                      Price {formatInr(p.priceInr)} · Joining fee {formatInr(p.joiningFeeInr)} · GST {p.taxRate}%
                    </p>
                    <p className="text-[12px] text-[#737373] mt-0.5">
                      {p.accessRules}
                      {p.addons ? ` · Add-ons: ${p.addons}` : ''}
                    </p>
                  </div>

                  {canManagePlans && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyPlanId === p.id}
                        onClick={() => void handleTogglePlan(p)}
                        className="mainline-btn-outline h-8 rounded-[8px] px-3 text-[12px] font-medium disabled:opacity-50"
                      >
                        {p.isActive ? 'Archive' : 'Activate'}
                      </button>
                      {!confirming ? (
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePlanId(p.id)}
                          className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-red-200 px-2.5 text-[12px] font-medium text-[#DC2626] hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyPlanId === p.id}
                            onClick={() => void handleConfirmDeletePlan(p)}
                            className="h-8 rounded-[8px] bg-[#DC2626] px-2.5 text-[12px] font-medium text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePlanId(null)}
                            className="h-8 rounded-[8px] border border-black/15 px-2.5 text-[12px] font-medium text-[#24292F]"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {canManagePlans && (
          <form onSubmit={handleAddPlan} className="border-t border-black/[0.08] pt-4 space-y-3">
            <p className="text-[13px] font-semibold text-black">Add membership plan or add-on</p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                required
                aria-label="Plan name"
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                placeholder="e.g. Quarterly Strength + Recovery"
                className="sm:col-span-2 h-10 rounded-[10px] border border-black/15 px-3 text-[13px]"
              />
              <select
                aria-label="Plan type"
                value={planType}
                onChange={(e) => setPlanType(e.target.value)}
                className="h-10 rounded-[10px] border border-black/15 bg-white px-3 text-[13px]"
              >
                <option value="Standard">Standard</option>
                <option value="Premium">Premium</option>
                <option value="PT Combo">PT Combo</option>
                <option value="Add-on">Add-on</option>
                <option value="Corporate">Corporate</option>
                <option value="Student">Student</option>
              </select>
              <select
                aria-label="Branch scope"
                value={planBranchScope}
                onChange={(e) => setPlanBranchScope(e.target.value)}
                className="h-10 rounded-[10px] border border-black/15 bg-white px-3 text-[13px]"
              >
                <option value="All Branches">All Branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[11px] text-[#737373] mb-1">Duration (days)</label>
                <input
                  required
                  type="number"
                  min={1}
                  aria-label="Plan duration in days"
                  value={planDurationDays}
                  onChange={(e) => setPlanDurationDays(Number(e.target.value))}
                  className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[13px] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#737373] mb-1">Price (INR)</label>
                <input
                  required
                  type="number"
                  min={1}
                  aria-label="Plan price in INR"
                  value={planPriceInr}
                  onChange={(e) => setPlanPriceInr(Number(e.target.value))}
                  className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[13px] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#737373] mb-1">Joining fee (INR)</label>
                <input
                  type="number"
                  min={0}
                  aria-label="Joining fee in INR"
                  value={planJoiningFeeInr}
                  onChange={(e) => setPlanJoiningFeeInr(Number(e.target.value))}
                  className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[13px] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#737373] mb-1">GST %</label>
                <input
                  type="number"
                  min={0}
                  max={28}
                  aria-label="Plan GST rate"
                  value={planTaxRate}
                  onChange={(e) => setPlanTaxRate(Number(e.target.value))}
                  className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[13px] tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-[#737373] mb-1">Access rules</label>
                <input
                  value={planAccessRules}
                  onChange={(e) => setPlanAccessRules(e.target.value)}
                  placeholder="Full floor access · 05:30–22:30"
                  className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#737373] mb-1">Included add-ons</label>
                <input
                  value={planAddons}
                  onChange={(e) => setPlanAddons(e.target.value)}
                  placeholder="Locker, Steam & Sauna, Quarterly InBody Scan"
                  className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[13px]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-[13px] text-[#24292F]">
                <input
                  type="checkbox"
                  checked={planActive}
                  onChange={(e) => setPlanActive(e.target.checked)}
                  className="h-4 w-4 rounded border-black/25 accent-[#2667FF]"
                />
                Publish immediately on website &amp; registration desk
              </label>

              <button
                type="submit"
                className="mainline-btn-primary inline-flex h-10 items-center gap-1.5 rounded-[12px] px-4 text-[13px] font-medium"
              >
                <Plus className="h-4 w-4" />
                Add membership plan
              </button>
            </div>

            {planMsg && (
              <p
                role={planMsg.tone === 'err' ? 'alert' : 'status'}
                className={`text-[12px] font-medium ${
                  planMsg.tone === 'err' ? 'text-[#DC2626]' : 'text-[#16A34A]'
                }`}
              >
                {planMsg.text}
              </p>
            )}
          </form>
        )}
      </section>

      {/* Personal Training Packages */}
      <section className="mainline-surface rounded-[16px] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-[18px] font-semibold text-black">
              PT packages ({ptPackages.length})
            </h2>
            <p className="text-[12px] text-[#737373]">
              Create personal training session packs. Assigning a PT package to a member pairs them with a trainer and marks them as a PT Member.
            </p>
          </div>
          <span className="text-[12px] text-[#737373] tabular-nums">
            {ptPackages.length} packages
          </span>
        </div>

        <div className="divide-y divide-black/[0.06]">
          {ptPackages.length === 0 ? (
            <p className="py-4 text-[13px] text-[#737373]">
              No PT packages yet. Add your first package below.
            </p>
          ) : (
            ptPackages.map((pkg) => {
              const confirming = confirmDeletePtPkgId === pkg.id;
              return (
                <div
                  key={pkg.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-black">{pkg.name}</p>
                    <p className="text-[12px] text-[#24292F] mt-0.5 tabular-nums">
                      {pkg.sessionsCount} sessions · {pkg.validityDays} days · {formatInr(pkg.priceInr)} + GST · {pkg.trainerName}
                    </p>
                  </div>
                  {canManagePlans && onDeletePtPackage && (
                    <div className="flex items-center gap-2 shrink-0">
                      {!confirming ? (
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePtPkgId(pkg.id)}
                          className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-red-200 px-2.5 text-[12px] font-medium text-[#DC2626] hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyPtPkgId === pkg.id}
                            onClick={() => void handleConfirmDeletePtPackage(pkg)}
                            className="h-8 rounded-[8px] bg-[#DC2626] px-2.5 text-[12px] font-medium text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePtPkgId(null)}
                            className="h-8 rounded-[8px] border border-black/15 px-2.5 text-[12px] font-medium text-[#24292F]"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {canManagePlans && onCreatePtPackage && (
          <form onSubmit={handleAddPtPackage} className="border-t border-black/[0.08] pt-4 space-y-3">
            <p className="text-[13px] font-semibold text-black">Create PT package</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <div className="lg:col-span-2">
                <label className="block text-[11px] text-[#737373] mb-1">Package name</label>
                <input
                  required
                  value={ptPkgName}
                  onChange={(e) => setPtPkgName(e.target.value)}
                  placeholder="e.g. 12-Session Transformation Pack"
                  className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#737373] mb-1">Sessions</label>
                <input
                  required
                  type="number"
                  min={1}
                  value={ptSessionsCount}
                  onChange={(e) => setPtSessionsCount(Number(e.target.value))}
                  className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[13px] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#737373] mb-1">Validity (days)</label>
                <input
                  required
                  type="number"
                  min={1}
                  value={ptValidityDays}
                  onChange={(e) => setPtValidityDays(Number(e.target.value))}
                  className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[13px] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#737373] mb-1">Price (INR)</label>
                <input
                  required
                  type="number"
                  min={1}
                  value={ptPriceInr}
                  onChange={(e) => setPtPriceInr(Number(e.target.value))}
                  className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[13px] tabular-nums"
                />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="sm:w-72">
                <label className="block text-[11px] text-[#737373] mb-1">
                  Default coach (optional)
                </label>
                <select
                  value={ptTrainerId}
                  onChange={(e) => setPtTrainerId(e.target.value)}
                  className="w-full h-10 rounded-[10px] border border-black/15 bg-white px-3 text-[13px]"
                >
                  <option value="">Any Certified Coach</option>
                  {trainers
                    .filter((t) => t.isActive && t.roleType === 'Trainer')
                    .map((t) => (
                      <option key={t.id} value={String(t.id)}>
                        {t.fullName}
                      </option>
                    ))}
                </select>
              </div>
              <button
                type="submit"
                className="mainline-btn-primary inline-flex h-10 items-center justify-center gap-1.5 rounded-[12px] px-4 text-[13px] font-medium"
              >
                <Plus className="h-4 w-4" />
                Create PT package
              </button>
            </div>
            {ptPkgMsg && (
              <p
                role={ptPkgMsg.tone === 'err' ? 'alert' : 'status'}
                className={`text-[12px] font-medium ${
                  ptPkgMsg.tone === 'err' ? 'text-[#DC2626]' : 'text-[#16A34A]'
                }`}
              >
                {ptPkgMsg.text}
              </p>
            )}
          </form>
        )}
      </section>
    </div>
  );
}

/* 2. Reports & Analytics */
interface ReportsProps {
  tenant: TenantRecord;
  branches: BranchRecord[];
  members: MemberRecord[];
  invoices: InvoiceRecord[];
  payments: PaymentRecord[];
  trainers: TrainerRecord[];
}

export function PortalReportsView({
  tenant,
  branches,
  members,
  invoices,
  payments,
  trainers,
}: ReportsProps) {
  const modes = ['UPI', 'Card', 'Cash', 'Bank Transfer', 'Cheque'];
  const modeTotals = modes.map((mode) => ({
    mode,
    amount: payments
      .filter((p) => p.paymentMode === mode && p.type === 'Payment')
      .reduce((s, p) => s + p.amountInr, 0),
  }));
  const maxMode = Math.max(...modeTotals.map((m) => m.amount), 1);

  const branchRevenue = branches.map((b) => ({
    branch: b,
    collected: invoices
      .filter((i) => i.branchId === b.id)
      .reduce((s, i) => s + i.paidInr, 0),
    due: invoices
      .filter((i) => i.branchId === b.id)
      .reduce((s, i) => s + i.balanceDueInr, 0),
    activeMembers: members.filter((m) => m.branchId === b.id && m.status === 'Active').length,
  }));

  function exportFinancialCsv() {
    const header = ['Invoice #', 'Member', 'Category', 'Subtotal', 'GST', 'Total', 'Paid', 'Due', 'Status'];
    const rows = invoices.map((i) => [
      i.invoiceNumber,
      i.memberName,
      i.category,
      i.subtotalInr,
      i.gstAmountInr,
      i.totalInr,
      i.paidInr,
      i.balanceDueInr,
      i.status,
    ]);
    const csv = [header, ...rows].map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${tenant.slug}-gst-financial-report.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-[12px] text-[#737373]">
            Financial collections, payment mode mix, branch P&amp;L &amp; trainer retention
          </p>
          <h1 className="font-display text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-black">
            Reports &amp; analytics
          </h1>
        </div>
        <button
          type="button"
          onClick={exportFinancialCsv}
          className="mainline-btn-outline inline-flex h-10 items-center gap-1.5 rounded-[12px] px-4 text-[13px] font-medium whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" />
          Export GST report (CSV)
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-6 mainline-surface rounded-[16px] p-5 sm:p-6">
          <h2 className="font-display text-[18px] font-semibold text-black mb-4">
            Collection by payment mode (INR)
          </h2>
          <div className="space-y-3.5 tabular-nums">
            {modeTotals.map((item) => (
              <div key={item.mode}>
                <div className="flex justify-between text-[13px] mb-1">
                  <span className="text-black font-medium">{item.mode}</span>
                  <span className="font-mono text-[#24292F]">{formatInr(item.amount)}</span>
                </div>
                <div className="h-2 rounded-full bg-[#E5E5E5] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#2667FF]"
                    style={{ width: `${Math.round((item.amount / maxMode) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-6 mainline-surface rounded-[16px] p-5 sm:p-6">
          <h2 className="font-display text-[18px] font-semibold text-black mb-4">
            Branch performance breakdown
          </h2>
          <div className="divide-y divide-black/[0.06] text-[13px] tabular-nums">
            {branchRevenue.map(({ branch, collected, due, activeMembers }) => (
              <div key={branch.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-black">{branch.name}</p>
                  <p className="text-[12px] text-[#737373]">
                    {activeMembers} active members · Due {formatInr(due)}
                  </p>
                </div>
                <span className="font-mono font-semibold text-[#16A34A]">
                  {formatInr(collected)}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="mainline-surface rounded-[16px] p-5 sm:p-6">
        <h2 className="font-display text-[18px] font-semibold text-black mb-3">
          Trainer &amp; consultant retention report
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px] tabular-nums">
            <thead>
              <tr className="border-b border-black/[0.08] text-[12px] text-[#737373]">
                <th className="py-2.5 pr-4">Specialist</th>
                <th className="py-2.5 px-4">Role</th>
                <th className="py-2.5 px-4 text-right">Assigned Clients</th>
                <th className="py-2.5 px-4 text-right">Sessions Delivered</th>
                <th className="py-2.5 pl-4 text-right">Retention</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {trainers.map((t) => (
                <tr key={t.id}>
                  <td className="py-3 pr-4 font-medium text-black">{t.fullName}</td>
                  <td className="py-3 px-4 text-[#262626]">{t.roleType}</td>
                  <td className="py-3 px-4 text-right">{t.assignedMembersCount}</td>
                  <td className="py-3 px-4 text-right">{t.sessionsDelivered}</td>
                  <td className="py-3 pl-4 text-right font-semibold text-[#16A34A]">
                    {t.retentionPct}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/* 3. Multi-Tenant Franchise Console & Audit Logs */
interface TenantsViewProps {
  tenants: TenantRecord[];
  activeTenantId: number;
  auditLogs: AuditLogRecord[];
  onSwitchTenant: (tenantId: number) => void;
  onCreateTenant: (payload: {
    name: string;
    domain: string;
    gstNumber: string;
    city: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onToggleTenantStatus: (targetTenantId: number, nextStatus: 'Active' | 'Suspended') => Promise<void>;
  onToggleTenantModule?: (
    targetTenantId: number,
    moduleKey: string,
    enabled: boolean,
  ) => Promise<{ ok: boolean; error?: string }>;
}

export function PortalTenantsView({
  tenants,
  activeTenantId,
  auditLogs,
  onSwitchTenant,
  onCreateTenant,
  onToggleTenantStatus,
  onToggleTenantModule,
}: TenantsViewProps) {
  const [name, setName] = useState('');
  const [domain, setDomain] = useState('');
  const [gstNumber, setGstNumber] = useState('29AABCF1122K1Z3');
  const [city, setCity] = useState('Pune');
  const [msg, setMsg] = useState('');

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    const res = await onCreateTenant({ name, domain, gstNumber, city });
    if (res.ok) {
      setMsg(`Onboarded gym client "${name}" with isolated tenant workspace.`);
      setName('');
      setDomain('');
    } else {
      setMsg(res.error ?? 'Could not create tenant.');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[12px] text-[#737373]">
          Super Admin SaaS Layer · Strict tenant_id isolation across gym brands &amp; franchises
        </p>
        <h1 className="font-display text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-black">
          Multi-client gym tenants
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-7 space-y-3">
          {tenants.map((t) => {
            const isActive = t.id === activeTenantId;
            return (
              <div
                key={t.id}
                className={`mainline-surface rounded-[16px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  isActive ? 'ring-2 ring-[#2667FF]' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-[#2667FF] shrink-0" />
                    <h2 className="font-display text-[18px] font-semibold text-black truncate">
                      {t.name}
                    </h2>
                    {isActive && (
                      <span className="text-[11px] font-semibold text-[#2667FF]">
                        · Active context
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] text-[#737373] mt-1 font-mono">
                    {t.domain} · GST {t.gstNumber} · Prefix {t.invoicePrefix}
                  </p>
                  <p className="text-[12px] text-[#0550AE] mt-1 font-mono">
                    Env config: GYM_CLIENT_ID=&quot;{t.slug}&quot; (ID: {t.id})
                  </p>
                  <p className="text-[12px] text-[#24292F] mt-1">
                    {t.planTier} · Status:{' '}
                    <span
                      className={
                        t.status === 'Active' ? 'text-[#16A34A] font-medium' : 'text-[#DC2626] font-medium'
                      }
                    >
                      {t.status}
                    </span>
                  </p>
                  {onToggleTenantModule && (
                    <div className="mt-2.5 flex items-center gap-3 pt-2 border-t border-black/[0.06]">
                      <span className="text-[12px] text-[#737373]">Consultations module</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isConsultationModuleEnabled(t.modulesJson)}
                        onClick={() =>
                          void onToggleTenantModule(
                            t.id,
                            'consultations',
                            !isConsultationModuleEnabled(t.modulesJson),
                          )
                        }
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                          isConsultationModuleEnabled(t.modulesJson)
                            ? 'bg-[#2667FF]'
                            : 'bg-black/15'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                            isConsultationModuleEnabled(t.modulesJson)
                              ? 'translate-x-6'
                              : 'translate-x-1'
                          }`}
                        />
                      </button>
                      <span
                        className={`text-[12px] font-medium ${
                          isConsultationModuleEnabled(t.modulesJson)
                            ? 'text-[#2667FF]'
                            : 'text-[#737373]'
                        }`}
                      >
                        {isConsultationModuleEnabled(t.modulesJson) ? 'Enabled' : 'Hidden'}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isActive}
                    onClick={() => onSwitchTenant(t.id)}
                    className={`h-9 rounded-[10px] px-3.5 text-[12px] font-medium whitespace-nowrap ${
                      isActive
                        ? 'bg-[#F4F4F5] text-[#737373] cursor-default'
                        : 'mainline-btn-primary'
                    }`}
                  >
                    {isActive ? 'Selected' : 'Switch workspace'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onToggleTenantStatus(t.id, t.status === 'Active' ? 'Suspended' : 'Active')
                    }
                    className="mainline-btn-outline h-9 rounded-[10px] px-3 text-[12px] font-medium whitespace-nowrap"
                  >
                    {t.status === 'Active' ? 'Suspend' : 'Activate'}
                  </button>
                </div>
              </div>
            );
          })}
        </section>

        <section className="lg:col-span-5 mainline-surface rounded-[16px] p-5 sm:p-6">
          <div className="flex items-center gap-2 mb-1">
            <ShieldCheck className="h-4 w-4 text-[#2667FF]" />
            <h2 className="font-display text-[18px] font-semibold text-black">
              Onboard new gym client
            </h2>
          </div>
          <p className="text-[12px] text-[#737373] mb-4">
            Creates an isolated tenant with its own branches, GST sequence, and custom domain.
          </p>

          <form onSubmit={handleCreate} className="space-y-3">
            <div>
              <label htmlFor="ten-name" className="block text-[12px] font-medium text-[#24292F] mb-1">
                Gym / franchise brand name
              </label>
              <input
                id="ten-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Deccan Barbell Collective"
                className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[13px]"
              />
            </div>
            <div>
              <label htmlFor="ten-domain" className="block text-[12px] font-medium text-[#24292F] mb-1">
                Domain / subdomain
              </label>
              <input
                id="ten-domain"
                required
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="deccanbarbell.indusfitclub.com"
                className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[13px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="ten-gst" className="block text-[12px] font-medium text-[#24292F] mb-1">
                  GSTIN
                </label>
                <input
                  id="ten-gst"
                  value={gstNumber}
                  onChange={(e) => setGstNumber(e.target.value)}
                  className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[12px] font-mono"
                />
              </div>
              <div>
                <label htmlFor="ten-city" className="block text-[12px] font-medium text-[#24292F] mb-1">
                  HQ City
                </label>
                <input
                  id="ten-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[13px]"
                />
              </div>
            </div>
            {msg && (
              <p role="status" className="text-[12px] font-medium text-[#16A34A]">
                {msg}
              </p>
            )}
            <button
              type="submit"
              className="mainline-btn-primary inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-[12px] text-[14px] font-medium"
            >
              <Plus className="h-4 w-4" />
              Provision gym tenant
            </button>
          </form>
        </section>
      </div>

      {/* Audit Log Trail (AUTH-08) */}
      <section className="mainline-surface rounded-[16px] p-5 sm:p-6">
        <h2 className="font-display text-[18px] font-semibold text-black mb-3">
          Security &amp; compliance audit log (AUTH-08)
        </h2>
        <div className="divide-y divide-black/[0.06] text-[13px]">
          {auditLogs.map((log) => (
            <div key={log.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="font-medium text-black">
                  <span className="font-mono text-[12px] text-[#0550AE]">{log.action}</span> ·{' '}
                  {log.entityType} ({log.entityId})
                </p>
                <p className="text-[12px] text-[#262626] mt-0.5">{log.details}</p>
              </div>
              <span className="text-[12px] text-[#737373] shrink-0">
                {log.actorEmail} ({log.actorRole})
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/* 4. Member Self-Service App Home (MBR-01..08) — Strictly NO pricing / NO billing */
interface MemberHomeProps {
  tenant: TenantRecord;
  branches: BranchRecord[];
  trainers?: TrainerRecord[];
  member: MemberRecord | undefined;
  todayVisitingBranchId?: number | null;
  attendance: AttendanceRecordItem[];
  ptPurchases: PtPurchaseRecord[];
  ptSessions: PtSessionRecord[];
  fitnessSnapshots?: FitnessTestSnapshotRecord[];
}

export function PortalMemberHomeView({
  tenant,
  branches,
  trainers = [],
  member,
  todayVisitingBranchId = null,
  attendance,
  ptPurchases,
  ptSessions,
}: MemberHomeProps) {
  if (!member) {
    return (
      <div className="liquid-glass-card rounded-[18px] p-6 text-[14px] text-[#737373]">
        No active member profile found for this tenant.
      </div>
    );
  }

  const branchNameById = new Map(branches.map((b) => [b.id, b.name]));
  const homeBranchName = branchNameById.get(member.branchId) ?? 'Home studio';
  const visitingBranchName = todayVisitingBranchId
    ? branchNameById.get(todayVisitingBranchId) ?? null
    : null;

  const isPendingApproval = member.status === 'Pending Approval';
  const memberPt =
    ptPurchases.find(
      (p) => p.memberId === member.id && p.status !== 'Cancelled' && p.status !== 'Expired',
    ) ?? null;
  const memberSessions = ptSessions.filter((s) => s.memberId === member.id);
  const memberAttendance = attendance.filter((a) => a.memberId === member.id);
  const assignedTrainerName =
    memberPt?.trainerName ||
    (member.assignedTrainerId
      ? trainers.find((t) => t.id === member.assignedTrainerId)?.fullName ?? ''
      : '');
  const usedPtSessions = memberPt
    ? Math.max(0, memberPt.totalSessions - memberPt.remainingSessions)
    : 0;

  return (
    <div className="space-y-5">
      {/* Member Identity Card — Liquid Glass Featured */}
      <div className="liquid-glass-featured rounded-[20px] p-6">
        <div className="flex items-start justify-between gap-3 text-[12px] text-white/80">
          <span className="min-w-0 truncate">
            {tenant.name} · {homeBranchName}
          </span>
          <span className="font-mono tabular-nums whitespace-nowrap shrink-0">{member.memberCode}</span>
        </div>
        <h1 className="font-display mt-2 text-[24px] font-semibold tracking-[-0.025em] text-white">
          Welcome back, {member.fullName.split(' ')[0]}
        </h1>
        <p className="mt-1 text-[13px] text-white/85">
          {member.planName} ·{' '}
          {isPendingApproval ? 'Awaiting approval' : `Valid through ${member.endDate}`} ·{' '}
          {member.status}
        </p>
        <div
          className={`mt-5 grid ${
            assignedTrainerName ? 'grid-cols-3' : 'grid-cols-2'
          } gap-2.5 border-t border-white/25 pt-4 tabular-nums`}
        >
          <div>
            <p className="text-[11px] text-white/75">Membership</p>
            <p className="font-display text-[16px] font-semibold text-white truncate">
              {member.status}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-white/75">PT sessions left</p>
            <p className="font-display text-[17px] font-semibold text-white">
              {memberPt ? `${memberPt.remainingSessions}/${memberPt.totalSessions}` : 'None'}
            </p>
          </div>
          {assignedTrainerName && (
            <div className="min-w-0">
              <p className="text-[11px] text-white/75">Assigned trainer</p>
              <p className="font-display text-[14px] sm:text-[16px] font-semibold text-white truncate">
                {assignedTrainerName}
              </p>
            </div>
          )}
        </div>
      </div>

      {isPendingApproval && (
        <div
          role="status"
          className="liquid-glass-card rounded-[16px] border border-amber-300/60 bg-amber-50/85 px-4 py-3.5 text-[13px] text-[#92400E]"
        >
          Your account is <strong className="font-semibold">Pending Approval</strong>. Please visit
          the front desk or wait for our team to assign your branch, membership plan, and activate
          your QR check-in pass.
        </div>
      )}

      {visitingBranchName && (
        <div
          role="status"
          className="liquid-glass-card rounded-[16px] border border-[#2667FF]/30 bg-[#2667FF]/[0.06] px-4 py-3 text-[13px] text-[#0550AE]"
        >
          Checked in today at <strong className="font-semibold">{visitingBranchName}</strong> —
          same-day PT program access at {visitingBranchName} is active under your membership. Your
          club records remain linked to {homeBranchName}.
        </div>
      )}

      {/* Separated Membership Card & PT Program Card (NO pricing anywhere) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="liquid-glass-card rounded-[18px] p-5 space-y-2.5">
          <p className="text-[12px] font-medium text-[#737373]">Membership</p>
          <h2 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-black">
            {member.planName}
          </h2>
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-black/[0.06] text-[13px] tabular-nums">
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
            <div className="min-w-0">
              <p className="text-[11px] text-[#737373]">Validity</p>
              <p className="font-medium text-black text-[12px] sm:text-[13px] flex flex-wrap items-center gap-x-1">
                {isPendingApproval ? (
                  'Pending assignment'
                ) : (
                  <>
                    <span className="whitespace-nowrap">{member.startDate}</span>
                    <span className="text-[#737373]">→</span>
                    <span className="whitespace-nowrap">{member.endDate}</span>
                  </>
                )}
              </p>
            </div>
          </div>
          <p className="text-[12px] text-[#737373]">
            Home studio: <strong className="font-medium text-[#24292F]">{homeBranchName}</strong> ·
            Goal: {member.goals}
          </p>
        </section>

        <section className="liquid-glass-card rounded-[18px] p-5 space-y-2.5">
          <p className="text-[12px] font-medium text-[#737373]">PT Program</p>
          {memberPt ? (
            <>
              <h2 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-black">
                {memberPt.packageName}
              </h2>
              <p className="text-[13px] text-[#24292F]">
                Coach: <strong className="font-semibold text-black">{memberPt.trainerName}</strong> ·
                Valid till {memberPt.validUntil}
              </p>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-black/[0.06] text-[13px] tabular-nums">
                <div>
                  <p className="text-[11px] text-[#737373]">Total</p>
                  <p className="font-semibold text-black">{memberPt.totalSessions}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#737373]">Used</p>
                  <p className="font-semibold text-[#24292F]">{usedPtSessions}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#737373]">Remaining</p>
                  <p className="font-semibold text-[#2667FF]">{memberPt.remainingSessions}</p>
                </div>
              </div>
              <div className="h-1.5 w-full rounded-full bg-black/[0.08] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#2667FF]"
                  style={{
                    width: `${Math.round(
                      (memberPt.remainingSessions / Math.max(1, memberPt.totalSessions)) * 100,
                    )}%`,
                  }}
                />
              </div>
            </>
          ) : (
            <div className="pt-1">
              <h2 className="font-display text-[17px] font-semibold text-black">
                No active PT package
              </h2>
              <p className="mt-1 text-[13px] text-[#737373]">
                Contact your club front desk or branch manager to enroll with a personal trainer.
              </p>
            </div>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <section className="md:col-span-5 liquid-glass-card rounded-[18px] p-5 flex flex-col items-center text-center">
          <p className="text-[12px] font-medium text-[#737373] mb-3">
            {isPendingApproval
              ? 'QR pass activates after front desk approval'
              : `Scan at any ${tenant.name} studio front desk`}
          </p>
          <div className={isPendingApproval ? 'opacity-45 pointer-events-none select-none' : ''}>
            <QrPass value={member.qrToken} label={member.fullName} size={160} />
          </div>
          <p className="mt-3 text-[12px] text-[#24292F]">
            {member.fullName} · {member.memberCode}
          </p>
        </section>

        <section className="md:col-span-7 liquid-glass-card rounded-[18px] p-5 space-y-4">
          <PtSessionCalendar
            mode="member"
            sessions={memberSessions}
            branches={branches}
            activePurchase={memberPt}
            title="PT session calendar"
            compact
          />

          <div className="border-t border-black/[0.08] pt-3">
            <p className="text-[12px] font-medium text-[#737373] mb-2">
              Recent attendance ({memberAttendance.length})
            </p>
            {memberAttendance.length === 0 ? (
              <p className="text-[12px] text-[#737373]">No check-ins recorded yet.</p>
            ) : (
              <div className="space-y-1.5 text-[12px] text-[#24292F]">
                {memberAttendance.slice(0, 5).map((a) => {
                  const visitedName = branchNameById.get(a.branchId) ?? homeBranchName;
                  const isVisiting = a.branchId !== member.branchId;
                  return (
                    <p key={a.id} className="flex items-start gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                      <span>
                        Attended <strong className="font-medium text-black">{visitedName}</strong>
                        {isVisiting ? ' (Visiting)' : ''} · {a.method}
                      </span>
                    </p>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Attendance Calendar — Trainee view hides workout duration */}
      <AttendanceCalendarView
        attendance={memberAttendance}
        branches={branches}
        homeBranchId={member.branchId}
        title="My attendance calendar"
        showDuration={false}
      />
    </div>
  );
}


