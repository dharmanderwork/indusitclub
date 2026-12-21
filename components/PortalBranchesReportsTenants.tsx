'use client';

import { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Download,
  Globe,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import type {
  AttendanceRecordItem,
  AuditLogRecord,
  BranchRecord,
  InvoiceRecord,
  MemberRecord,
  MembershipPlanRecord,
  PaymentRecord,
  PtPurchaseRecord,
  PtSessionRecord,
  TenantRecord,
  TrainerRecord,
} from '@/lib/types';
import { formatInr } from '@/lib/gym-rules';
import { QrPass } from './QrPass';

/* 1. Branches, Plans & Public Website CMS */
interface BranchesCmsProps {
  tenant: TenantRecord;
  branches: BranchRecord[];
  plans: MembershipPlanRecord[];
  onCreateBranch: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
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
  onCreateBranch,
  onUpdateWebsiteCms,
}: BranchesCmsProps) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [phone, setPhone] = useState('+91 80 4128 9400');
  const [timings, setTimings] = useState('05:30 AM – 10:30 PM (Mon–Sun)');
  const [capacity, setCapacity] = useState(80);
  const [branchMsg, setBranchMsg] = useState('');

  const [heroTitle, setHeroTitle] = useState(tenant.websiteHeroTitle);
  const [heroSubtitle, setHeroSubtitle] = useState(tenant.websiteHeroSubtitle);
  const [offerBanner, setOfferBanner] = useState(tenant.websiteOfferBanner);
  const [cmsMsg, setCmsMsg] = useState('');

  async function handleAddBranch(e: React.FormEvent) {
    e.preventDefault();
    setBranchMsg('');
    const res = await onCreateBranch({ name, code, address, city, phone, timings, capacity });
    if (res.ok) {
      setBranchMsg(`Branch "${name}" added to ${tenant.name}.`);
      setName('');
      setCode('');
      setAddress('');
    } else {
      setBranchMsg(res.error ?? 'Could not add branch.');
    }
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
          Branch locations, timings, INR membership plans &amp; live public website CMS
        </p>
        <h1 className="font-display text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-black">
          Branches &amp; website CMS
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
            {branches.map((b) => (
              <div key={b.id} className="py-3.5 flex items-start justify-between gap-3">
                <div>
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
                <span className="text-[12px] font-medium text-[#16A34A] shrink-0">{b.status}</span>
              </div>
            ))}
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
              <p role="status" className="text-[12px] font-medium text-[#16A34A]">
                {branchMsg}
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

          <div className="border-t border-black/[0.08] pt-4">
            <p className="text-[12px] font-medium text-[#737373] mb-2">
              Published plans ({plans.length})
            </p>
            <div className="space-y-1.5 text-[13px] tabular-nums">
              {plans.map((p) => (
                <div key={p.id} className="flex items-center justify-between">
                  <span className="text-black">{p.name}</span>
                  <span className="font-mono text-[#24292F]">{formatInr(p.priceInr)}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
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
}

export function PortalTenantsView({
  tenants,
  activeTenantId,
  auditLogs,
  onSwitchTenant,
  onCreateTenant,
  onToggleTenantStatus,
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

/* 4. Member Self-Service App Home (MBR-01..08) */
interface MemberHomeProps {
  tenant: TenantRecord;
  branches: BranchRecord[];
  member: MemberRecord | undefined;
  todayVisitingBranchId?: number | null;
  invoices: InvoiceRecord[];
  attendance: AttendanceRecordItem[];
  ptPurchases: PtPurchaseRecord[];
  ptSessions: PtSessionRecord[];
}

export function PortalMemberHomeView({
  tenant,
  branches,
  member,
  todayVisitingBranchId = null,
  invoices,
  attendance,
  ptPurchases,
  ptSessions,
}: MemberHomeProps) {
  if (!member) {
    return (
      <div className="mainline-surface rounded-[16px] p-6 text-[14px] text-[#737373]">
        No active member profile found for this tenant.
      </div>
    );
  }

  const branchNameById = new Map(branches.map((b) => [b.id, b.name]));
  const homeBranchName = branchNameById.get(member.branchId) ?? 'Home studio';
  const visitingBranchName = todayVisitingBranchId
    ? branchNameById.get(todayVisitingBranchId) ?? null
    : null;

  const memberInvoices = invoices.filter((i) => i.memberId === member.id);
  const memberDues = memberInvoices.reduce((s, i) => s + i.balanceDueInr, 0);
  const memberPt = ptPurchases.find((p) => p.memberId === member.id);
  const memberSessions = ptSessions.filter((s) => s.memberId === member.id);
  const memberAttendance = attendance.filter((a) => a.memberId === member.id);

  return (
    <div className="space-y-5">
      <div className="mainline-featured-card rounded-[16px] p-6">
        <div className="flex items-center justify-between text-[12px] text-white/80">
          <span>
            {tenant.name} · Home branch: {homeBranchName}
          </span>
          <span className="font-mono tabular-nums">{member.memberCode}</span>
        </div>
        <h1 className="font-display mt-2 text-[24px] font-semibold tracking-[-0.025em] text-white">
          Welcome back, {member.fullName.split(' ')[0]}
        </h1>
        <p className="mt-1 text-[13px] text-white/85">
          {member.planName} · Valid through {member.endDate} · {member.status}
        </p>
        <div className="mt-5 grid grid-cols-3 gap-2.5 border-t border-white/25 pt-4 tabular-nums">
          <div>
            <p className="text-[11px] text-white/75">Balance due</p>
            <p className="font-display text-[17px] font-semibold text-white">
              {formatInr(memberDues)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-white/75">PT credits</p>
            <p className="font-display text-[17px] font-semibold text-white">
              {memberPt ? memberPt.remainingSessions : 0} left
            </p>
          </div>
          <div>
            <p className="text-[11px] text-white/75">Body stats</p>
            <p className="font-display text-[17px] font-semibold text-white">
              {member.weightKg}kg · {member.bodyFatPct}%
            </p>
          </div>
        </div>
      </div>

      {visitingBranchName && (
        <div
          role="status"
          className="mainline-surface rounded-[14px] border border-[#2667FF]/30 bg-[#2667FF]/[0.05] px-4 py-3 text-[13px] text-[#0550AE]"
        >
          Checked in today at <strong className="font-semibold">{visitingBranchName}</strong> —
          same-day PT program access at {visitingBranchName} is active under your membership. Your
          club records remain linked to {homeBranchName}.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <section className="md:col-span-5 mainline-surface rounded-[16px] p-5 flex flex-col items-center text-center">
          <p className="text-[12px] font-medium text-[#737373] mb-3">
            Scan at any {tenant.name} studio front desk
          </p>
          <QrPass value={member.qrToken} label={member.fullName} size={160} />
          <p className="mt-3 text-[12px] text-[#24292F]">
            Home studio: {homeBranchName} · Goal: {member.goals}
          </p>
        </section>

        <section className="md:col-span-7 mainline-surface rounded-[16px] p-5 space-y-4">
          <h2 className="font-display text-[17px] font-semibold text-black">
            Upcoming sessions &amp; training plan
          </h2>
          {memberSessions.length === 0 ? (
            <p className="text-[13px] text-[#737373]">No upcoming PT or consultation bookings.</p>
          ) : (
            <div className="divide-y divide-black/[0.06]">
              {memberSessions.map((s) => (
                <div key={s.id} className="py-3">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-medium text-black">
                      {s.sessionType} · {s.trainerName} · {branchNameById.get(s.branchId) ?? homeBranchName}
                    </span>
                    <span className="font-mono text-[12px] text-[#0550AE] tabular-nums">
                      {s.scheduledDate} · {s.startTime}
                    </span>
                  </div>
                  {s.notes && <p className="text-[12px] text-[#737373] mt-1">{s.notes}</p>}
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-black/[0.08] pt-3">
            <p className="text-[12px] font-medium text-[#737373] mb-2">
              Recent studio visits ({memberAttendance.length})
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
                        Checked in at <strong className="font-medium text-black">{visitedName}</strong>
                        {isVisiting ? ' (Visiting branch · Same-day PT enabled)' : ' (Home branch)'} ·{' '}
                        {a.method} · {a.checkOutAt ? 'Completed visit' : 'Currently in club'}
                      </span>
                    </p>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

