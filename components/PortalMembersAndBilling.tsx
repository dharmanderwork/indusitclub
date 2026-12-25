'use client';

import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Plus,
  Printer,
  Search,
  User,
  X,
} from 'lucide-react';
import type {
  AssessmentRecord,
  AttendanceRecordItem,
  BranchRecord,
  FitnessTestSnapshotRecord,
  InvoiceRecord,
  LeadRecord,
  MemberRecord,
  MembershipPlanRecord,
  PaymentRecord,
  PtPackageRecord,
  PtPurchaseRecord,
  PtSessionRecord,
  TenantRecord,
  TrainerRecord,
  UserRole,
} from '@/lib/types';
import {
  calculateGstInvoice,
  canApprovePendingMember,
  formatInr,
  getMemberTypeLabel,
  isLeadConverted,
  isPtMember,
  isWebsiteSignupMember,
  resolveMemberRegistrationStatus,
} from '@/lib/gym-rules';
import { PortalMemberProfilePage } from './PortalMemberProfilePage';

interface MembersViewProps {
  actorRole?: UserRole;
  tenant: TenantRecord;
  branches: BranchRecord[];
  plans: MembershipPlanRecord[];
  trainers?: TrainerRecord[];
  ptPackages?: PtPackageRecord[];
  members: MemberRecord[];
  leads: LeadRecord[];
  invoices: InvoiceRecord[];
  payments?: PaymentRecord[];
  attendance?: AttendanceRecordItem[];
  ptPurchases?: PtPurchaseRecord[];
  ptSessions?: PtSessionRecord[];
  assessments?: AssessmentRecord[];
  fitnessSnapshots?: FitnessTestSnapshotRecord[];
  canAccessSensitiveAssessments?: boolean;
  canRegisterMember?: boolean;
  canEditMember?: boolean;
  canResetMemberPassword?: boolean;
  canFreezeOrRenew?: boolean;
  canViewLeads?: boolean;
  canExportData?: boolean;
  canViewBillingSummary?: boolean;
  canApproveWebsiteMember?: boolean;
  canApproveDeskMember?: boolean;
  isBranchLocked?: boolean;
  onOpenAssessments?: (memberId: number) => void;
  onRegisterMember: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string; warning?: string }>;
  onApproveMember?: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string; warning?: string }>;
  onUpdateMember?: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
  onAssignPtPackage?: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
  onUpdateOngoingPtPackage?: (payload: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
  onResetMemberPassword?: (payload: { memberId: number; newPassword: string }) => Promise<{ ok: boolean; error?: string }>;
  onFreezeOrRenew: (payload: {
    memberId: number;
    mode: 'freeze' | 'renew';
    days: number;
    reason: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

export function PortalMembersView({
  actorRole = 'gym_owner',
  tenant,
  branches,
  plans,
  trainers = [],
  ptPackages = [],
  members,
  leads,
  invoices,
  payments = [],
  attendance = [],
  ptPurchases = [],
  ptSessions = [],
  assessments = [],
  fitnessSnapshots = [],
  canAccessSensitiveAssessments = true,
  canRegisterMember = true,
  canEditMember = false,
  canResetMemberPassword = false,
  canFreezeOrRenew = true,
  canViewLeads = true,
  canExportData = true,
  canViewBillingSummary = true,
  canApproveWebsiteMember = false,
  canApproveDeskMember = false,
  isBranchLocked = false,
  onOpenAssessments,
  onRegisterMember,
  onApproveMember,
  onUpdateMember,
  onAssignPtPackage,
  onUpdateOngoingPtPackage,
  onResetMemberPassword,
  onFreezeOrRenew,
}: MembersViewProps) {
  const [tab, setTab] = useState<'members' | 'approvals' | 'leads'>('members');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [memberTypeFilter, setMemberTypeFilter] = useState<'all' | 'pt' | 'regular'>('all');
  const [showRegister, setShowRegister] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<number | null>(null);
  const [approvingMember, setApprovingMember] = useState<MemberRecord | null>(null);
  const [convertingLeadId, setConvertingLeadId] = useState<number | null>(null);
  const [noticeMsg, setNoticeMsg] = useState('');

  // Register form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [gender, setGender] = useState('Male');
  const [branchId, setBranchId] = useState<number>(branches[0]?.id ?? 1);
  const [planId, setPlanId] = useState<number>(plans[1]?.id ?? plans[0]?.id ?? 1);
  const [assignedTrainerId, setAssignedTrainerId] = useState<string>('');
  const [ptPackageId, setPtPackageId] = useState<string>('');
  const [discountInr, setDiscountInr] = useState(0);
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [partialAmount, setPartialAmount] = useState('');
  const [goals, setGoals] = useState('Strength & Conditioning');
  const [healthNotes, setHealthNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Approve modal state
  const [approveBranchId, setApproveBranchId] = useState<number>(branches[0]?.id ?? 1);
  const [approvePlanId, setApprovePlanId] = useState<number>(plans[0]?.id ?? 1);
  const [approveTrainerId, setApproveTrainerId] = useState<string>('');
  const [approvePtPackageId, setApprovePtPackageId] = useState<string>('');
  const [approvePhone, setApprovePhone] = useState('');
  const [approvePaidNow, setApprovePaidNow] = useState('');
  const [approveMode, setApproveMode] = useState('UPI');
  const [approveError, setApproveError] = useState('');
  const [approveBusy, setApproveBusy] = useState(false);

  const selectedMember = useMemo(
    () => (selectedMemberId !== null ? members.find((m) => m.id === selectedMemberId) ?? null : null),
    [selectedMemberId, members],
  );

  const isDeskRegistration = resolveMemberRegistrationStatus(actorRole) === 'Pending Approval';
  const activeTrainers = useMemo(() => trainers.filter((t) => t.isActive && t.roleType === 'Trainer'), [trainers]);
  const pendingMembers = useMemo(
    () => members.filter((m) => m.status === 'Pending Approval'),
    [members],
  );
  const showApprovalsTab = canApproveWebsiteMember || canApproveDeskMember || pendingMembers.length > 0;

  const branchMap = useMemo(() => new Map(branches.map((b) => [b.id, b.name])), [branches]);
  const selectedPlan = plans.find((p) => p.id === planId) ?? plans[0];
  const selectedPtPkg = ptPackages.find((p) => String(p.id) === ptPackageId);
  const liveGst = selectedPlan
    ? calculateGstInvoice({
        subtotalInr: selectedPlan.priceInr + selectedPlan.joiningFeeInr + (selectedPtPkg?.priceInr ?? 0),
        discountInr,
        gstRate: tenant.gstRate,
      })
    : null;

  const ptMemberCount = useMemo(
    () => members.filter((m) => isPtMember(m.id, ptPurchases)).length,
    [members, ptPurchases],
  );
  const regularMemberCount = members.length - ptMemberCount;

  const filteredMembers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter((m) => {
      if (statusFilter !== 'All' && m.status !== statusFilter) return false;
      const hasPt = isPtMember(m.id, ptPurchases);
      if (memberTypeFilter === 'pt' && !hasPt) return false;
      if (memberTypeFilter === 'regular' && hasPt) return false;
      if (!q) return true;
      return (
        m.fullName.toLowerCase().includes(q) ||
        m.memberCode.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q)
      );
    });
  }, [members, query, statusFilter, memberTypeFilter, ptPurchases]);

  function exportCsv() {
    const header = ['Member ID', 'Name', 'Phone', 'Email', 'Branch', 'Plan', 'Status', 'End Date'];
    const rows = filteredMembers.map((m) => [
      m.memberCode,
      m.fullName,
      m.phone,
      m.email,
      branchMap.get(m.branchId) ?? '',
      m.planName,
      m.status,
      m.endDate,
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${tenant.slug}-members.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    setNoticeMsg('');
    if (!fullName.trim() || !phone.trim() || !email.trim()) {
      setFormError('Full name, phone number, and email are required.');
      return;
    }
    if (password && password.length < 8) {
      setFormError('Portal password must be at least 8 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const paidNowInr =
        partialAmount.trim() === '' ? -1 : Math.max(0, Number(partialAmount));
      const res = await onRegisterMember({
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        password: password || undefined,
        gender,
        branchId,
        planId,
        assignedTrainerId: ptPackageId && assignedTrainerId ? Number(assignedTrainerId) : null,
        ptPackageId: ptPackageId ? Number(ptPackageId) : null,
        discountInr,
        paymentMode,
        paidNowInr,
        goals,
        healthNotes,
        leadId: convertingLeadId ?? undefined,
      });
      if (!res.ok) {
        setFormError(res.error ?? 'Could not register member.');
      } else {
        setShowRegister(false);
        setConvertingLeadId(null);
        setFullName('');
        setPhone('');
        setEmail('');
        setPassword('');
        setAssignedTrainerId('');
        setPtPackageId('');
        setDiscountInr(0);
        setPartialAmount('');
        setHealthNotes('');
        if (res.warning) {
          setNoticeMsg(res.warning);
        } else {
          setNoticeMsg('Member registered and activated.');
        }
      }
    } finally {
      setSubmitting(false);
    }
  }

  function openApproveModal(m: MemberRecord) {
    setApprovingMember(m);
    setApproveBranchId(m.branchId || branches[0]?.id || 1);
    setApprovePlanId(m.planId || plans[0]?.id || 1);
    setApproveTrainerId(m.assignedTrainerId ? String(m.assignedTrainerId) : '');
    setApprovePtPackageId('');
    setApprovePhone(m.phone);
    setApprovePaidNow('');
    setApproveMode('UPI');
    setApproveError('');
  }

  async function handleApproveSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!approvingMember || !onApproveMember) return;
    setApproveBusy(true);
    setApproveError('');
    const res = await onApproveMember({
      memberId: approvingMember.id,
      branchId: approveBranchId,
      planId: approvePlanId,
      assignedTrainerId: approvePtPackageId && approveTrainerId ? Number(approveTrainerId) : null,
      ptPackageId: approvePtPackageId ? Number(approvePtPackageId) : null,
      phone: approvePhone.trim() || approvingMember.phone,
      paymentMode: approveMode,
      paidNowInr: approvePaidNow.trim() === '' ? -1 : Math.max(0, Number(approvePaidNow)),
    });
    setApproveBusy(false);
    if (!res.ok) {
      setApproveError(res.error ?? 'Could not approve membership.');
    } else {
      setNoticeMsg(`Approved and activated ${approvingMember.fullName}.`);
      setApprovingMember(null);
    }
  }

  // Full-page Member Profile view (replaces popup dialog)
  if (selectedMember) {
    return (
      <PortalMemberProfilePage
        actorRole={actorRole}
        member={selectedMember}
        branches={branches}
        trainers={trainers}
        ptPackages={ptPackages}
        attendance={attendance}
        invoices={invoices}
        payments={payments}
        ptPurchases={ptPurchases}
        ptSessions={ptSessions}
        assessments={assessments}
        fitnessSnapshots={fitnessSnapshots}
        canAccessSensitiveAssessments={canAccessSensitiveAssessments}
        canFreezeOrRenew={canFreezeOrRenew}
        canViewBillingSummary={canViewBillingSummary}
        canEditMember={canEditMember}
        canResetMemberPassword={canResetMemberPassword}
        showPricing={canViewBillingSummary}
        isBranchLocked={isBranchLocked}
        onBack={() => setSelectedMemberId(null)}
        onOpenAssessments={onOpenAssessments}
        onFreezeOrRenew={onFreezeOrRenew}
        onUpdateMember={onUpdateMember}
        onAssignPtPackage={onAssignPtPackage}
        onUpdateOngoingPtPackage={onUpdateOngoingPtPackage}
        onResetMemberPassword={onResetMemberPassword}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-[12px] text-[#737373]">
            {canViewLeads
              ? 'Member directory, membership freeze & website trial leads'
              : 'Branch member directory & assessment onboarding'}
          </p>
          <h1 className="font-display text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-black">
            {canViewLeads ? 'Members & leads' : 'Members directory'}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canExportData && (
            <button
              type="button"
              onClick={exportCsv}
              className="mainline-btn-outline inline-flex h-10 items-center gap-1.5 rounded-[12px] px-3.5 text-[13px] font-medium whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
          )}
          {canRegisterMember && (
            <button
              type="button"
              onClick={() => setShowRegister(true)}
              className="mainline-btn-primary inline-flex h-10 items-center gap-1.5 rounded-[12px] px-4 text-[14px] font-medium whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Register member
            </button>
          )}
        </div>
      </div>

      {noticeMsg && (
        <div
          role="status"
          className="liquid-glass-card rounded-[12px] border border-emerald-200 bg-emerald-50/90 px-4 py-2.5 text-[13px] font-medium text-[#166534] flex items-center justify-between gap-2"
        >
          <span>{noticeMsg}</span>
          <button
            type="button"
            onClick={() => setNoticeMsg('')}
            className="text-[12px] underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Tab & Filter Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-[12px] bg-[#F4F4F5] p-1 self-start shrink-0 overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setTab('members')}
            className={`rounded-[8px] px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors duration-150 ${
              tab === 'members' ? 'bg-white text-black shadow-xs' : 'text-[#737373] hover:text-black'
            }`}
          >
            Members ({members.length})
          </button>
          {showApprovalsTab && (
            <button
              type="button"
              onClick={() => setTab('approvals')}
              className={`rounded-[8px] px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors duration-150 ${
                tab === 'approvals' ? 'bg-white text-black shadow-xs' : 'text-[#D97706] hover:text-black'
              }`}
            >
              Pending ({pendingMembers.length})
            </button>
          )}
          {canViewLeads && (
            <button
              type="button"
              onClick={() => setTab('leads')}
              className={`rounded-[8px] px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors duration-150 ${
                tab === 'leads' ? 'bg-white text-black shadow-xs' : 'text-[#737373] hover:text-black'
              }`}
            >
              Leads ({leads.length})
            </button>
          )}
        </div>

        {tab === 'members' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-none sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#737373]" />
              <input
                type="search"
                aria-label="Search members"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Name, ID, phone..."
                className="w-full h-10 rounded-[12px] border border-black/15 bg-white pl-9 pr-3 text-[13px] text-black focus:border-[#2667FF] focus:outline-none"
              />
            </div>
            <div className="inline-flex flex-wrap items-center gap-1 rounded-[12px] bg-[#F4F4F5] p-1">
              {([
                { id: 'all', label: `All (${members.length})` },
                { id: 'pt', label: `PT (${ptMemberCount})` },
                { id: 'regular', label: `Regular (${regularMemberCount})` },
              ] as const).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMemberTypeFilter(item.id)}
                  className={`rounded-[8px] px-2.5 py-1 text-[12px] font-medium tabular-nums transition-colors duration-150 ${
                    memberTypeFilter === item.id
                      ? 'bg-white text-[#2667FF] shadow-xs'
                      : 'text-[#737373] hover:text-black'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="inline-flex flex-wrap items-center gap-1 rounded-[12px] bg-[#F4F4F5] p-1">
              {['All', 'Active', 'Pending Approval', 'Frozen', 'Expired'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-[8px] px-2.5 py-1 text-[12px] font-medium transition-colors duration-150 ${
                    statusFilter === st
                      ? 'bg-white text-black shadow-xs'
                      : 'text-[#737373] hover:text-black'
                  }`}
                >
                  {st === 'Pending Approval' ? 'Pending' : st}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {tab === 'approvals' ? (
        <div className="liquid-glass-card rounded-[16px] divide-y divide-black/[0.06]">
          {pendingMembers.length === 0 ? (
            <p className="p-6 text-[13px] text-[#737373]">
              No pending member approvals right now. Website signups and Front Desk registrations awaiting activation will appear here.
            </p>
          ) : (
            pendingMembers.map((pm) => {
              const isWeb = isWebsiteSignupMember(pm);
              const decision = canApprovePendingMember({ actorRole, isWebsiteSignup: isWeb });
              return (
                <div
                  key={pm.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[14px] font-semibold text-black">{pm.fullName}</p>
                      <span
                        className={`text-[11px] font-semibold ${
                          isWeb ? 'text-[#2667FF]' : 'text-[#D97706]'
                        }`}
                      >
                        {isWeb ? 'Website Signup' : 'Desk Registration'}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#737373] tabular-nums mt-0.5">
                      <span className="font-mono">{pm.memberCode}</span> · {pm.email} · {pm.phone} ·{' '}
                      {branchMap.get(pm.branchId) ?? 'Primary Branch'} · Plan: {pm.planName}
                    </p>
                  </div>
                  {decision.ok && onApproveMember ? (
                    <button
                      type="button"
                      onClick={() => openApproveModal(pm)}
                      className="mainline-btn-primary h-9 rounded-[10px] px-4 text-[12px] font-medium whitespace-nowrap self-start sm:self-center"
                    >
                      Approve &amp; activate
                    </button>
                  ) : (
                    <span className="text-[12px] text-[#737373] whitespace-nowrap self-start sm:self-center">
                      Awaiting Manager / Admin approval
                    </span>
                  )}
                </div>
              );
            })
          )}
        </div>
      ) : tab === 'members' ? (
        <div className="liquid-glass-card rounded-[16px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-black/[0.08] text-[12px] font-medium text-[#737373]">
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Branch</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Plan &amp; Validity</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] text-[13px]">
                {filteredMembers.map((member) => {
                  const typeLabel = getMemberTypeLabel(member.id, ptPurchases);
                  return (
                  <tr key={member.id} className="hover:bg-[#FAFAFA] transition-colors duration-150">
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-black">{member.fullName}</p>
                      <p className="text-[12px] text-[#737373] tabular-nums">
                        <span className="font-mono">{member.memberCode}</span> · {member.phone}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-[#262626]">
                      {branchMap.get(member.branchId) ?? 'Primary Branch'}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`text-[12px] font-medium ${
                          typeLabel === 'PT Member' ? 'text-[#2667FF]' : 'text-[#737373]'
                        }`}
                      >
                        {typeLabel}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-black">{member.planName}</p>
                      <p className="text-[12px] text-[#737373] tabular-nums">
                        Ends {member.endDate}
                        {member.frozenDays > 0 ? ` (+${member.frozenDays}d frozen)` : ''}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`font-medium ${
                          member.status === 'Active'
                            ? 'text-[#16A34A]'
                            : member.status === 'Frozen' || member.status === 'Pending Approval'
                              ? 'text-[#D97706]'
                              : 'text-[#DC2626]'
                        }`}
                      >
                        {member.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedMemberId(member.id)}
                        className="mainline-btn-outline inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-[12px] font-medium whitespace-nowrap"
                      >
                        <User className="h-3.5 w-3.5" />
                        View profile
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="liquid-glass-card rounded-[16px] divide-y divide-black/[0.06]">
          {leads.length === 0 ? (
            <p className="p-6 text-[13px] text-[#737373]">
              No leads captured yet. Submissions from the public website appear here automatically.
            </p>
          ) : (
            leads.map((lead) => {
              const converted = isLeadConverted(lead);
              return (
                <div
                  key={lead.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[14px] font-medium text-black">{lead.fullName}</p>
                      <span
                        className={`text-[11px] font-semibold ${
                          converted ? 'text-[#16A34A]' : 'text-[#2667FF]'
                        }`}
                      >
                        {converted ? 'Converted' : lead.status}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#737373] tabular-nums">
                      {lead.phone} · {lead.email} · {lead.preferredBranch} · {lead.interestedPlan}
                    </p>
                    {lead.notes && <p className="mt-1 text-[12px] text-[#262626]">{lead.notes}</p>}
                  </div>
                  {converted ? (
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#16A34A] whitespace-nowrap self-start sm:self-center">
                      <CheckCircle2 className="h-4 w-4" />
                      Already converted
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setConvertingLeadId(lead.id);
                        setFullName(lead.fullName);
                        setPhone(lead.phone);
                        setEmail(lead.email);
                        setShowRegister(true);
                      }}
                      className="mainline-btn-primary h-9 rounded-[10px] px-3.5 text-[12px] font-medium whitespace-nowrap self-start sm:self-center"
                    >
                      Convert to member
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Register Member Modal (SRS Flow 9.1) */}
      {showRegister && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 overflow-y-auto"
          role="dialog"
          aria-label="Register new member"
        >
          <div className="w-full max-w-xl rounded-[20px] p-6 liquid-glass-modal max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-[20px] font-semibold tracking-[-0.025em] text-black">
                  New member registration
                </h2>
                <p className="text-[12px] text-[#737373]">
                  {isDeskRegistration
                    ? 'Submitted as Pending Approval — Branch Manager or Admin must activate this membership.'
                    : 'Activates membership, creates portal login (optional), generates QR pass, and issues GST invoice.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowRegister(false);
                  setConvertingLeadId(null);
                }}
                aria-label="Close registration dialog"
                className="flex h-10 w-10 items-center justify-center rounded-[10px] mainline-btn-outline"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              <div className="form-section-card space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#737373]">
                  Personal &amp; login details
                </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-name" className="block text-[12px] font-medium text-[#24292F] mb-1">
                    Full name
                  </label>
                  <input
                    id="reg-name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Meenakshi Rao"
                    className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[14px] focus:border-[#2667FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="reg-phone" className="block text-[12px] font-medium text-[#24292F] mb-1">
                    Mobile number
                  </label>
                  <input
                    id="reg-phone"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98450 55123"
                    className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[14px] focus:border-[#2667FF] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-email" className="block text-[12px] font-medium text-[#24292F] mb-1">
                    Email address
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="member@example.in"
                    className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[14px] focus:border-[#2667FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="reg-gender" className="block text-[12px] font-medium text-[#24292F] mb-1">
                    Gender
                  </label>
                  <select
                    id="reg-gender"
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[14px] bg-white focus:border-[#2667FF] focus:outline-none"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-password" className="block text-[12px] font-medium text-[#24292F] mb-1">
                    Portal login password (optional)
                  </label>
                  <input
                    id="reg-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 chars for member sign-in"
                    className="mainline-input"
                  />
                </div>
                {ptPackages.length > 0 && (
                  <div>
                    <label htmlFor="reg-pt-pkg" className="block text-[12px] font-medium text-[#24292F] mb-1">
                      Optional PT package
                    </label>
                    <select
                      id="reg-pt-pkg"
                      value={ptPackageId}
                      onChange={(e) => {
                        const nextPkg = e.target.value;
                        setPtPackageId(nextPkg);
                        if (!nextPkg) setAssignedTrainerId('');
                      }}
                      className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[14px] bg-white focus:border-[#2667FF] focus:outline-none"
                    >
                      <option value="">No PT package</option>
                      {ptPackages.map((pkg) => (
                        <option key={pkg.id} value={String(pkg.id)}>
                          {pkg.name} ({pkg.sessionsCount} sessions{canViewBillingSummary ? ` · ${formatInr(pkg.priceInr)}` : ''})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {ptPackageId && (
                <div>
                  <label htmlFor="reg-trainer" className="mainline-label">
                    Assigned trainer (required for PT package)
                  </label>
                  <select
                    id="reg-trainer"
                    required
                    value={assignedTrainerId}
                    onChange={(e) => setAssignedTrainerId(e.target.value)}
                    className="mainline-input"
                  >
                    <option value="">Select active trainer</option>
                    {activeTrainers.map((t) => (
                      <option key={t.id} value={String(t.id)}>
                        {t.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-branch" className="block text-[12px] font-medium text-[#24292F] mb-1">
                    Home branch
                  </label>
                  <select
                    id="reg-branch"
                    value={String(branchId)}
                    onChange={(e) => setBranchId(Number(e.target.value))}
                    className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[14px] bg-white focus:border-[#2667FF] focus:outline-none"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={String(b.id)}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="reg-plan" className="block text-[12px] font-medium text-[#24292F] mb-1">
                    Membership plan
                  </label>
                  <select
                    id="reg-plan"
                    value={String(planId)}
                    onChange={(e) => setPlanId(Number(e.target.value))}
                    className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[14px] bg-white focus:border-[#2667FF] focus:outline-none"
                  >
                    {plans.map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.name} ({formatInr(p.priceInr)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="reg-discount" className="block text-[12px] font-medium text-[#24292F] mb-1">
                    Discount (INR)
                  </label>
                  <input
                    id="reg-discount"
                    type="number"
                    min={0}
                    value={discountInr}
                    onChange={(e) => setDiscountInr(Number(e.target.value))}
                    className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[14px] tabular-nums focus:border-[#2667FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="reg-mode" className="block text-[12px] font-medium text-[#24292F] mb-1">
                    Payment mode
                  </label>
                  <select
                    id="reg-mode"
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value)}
                    className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[14px] bg-white focus:border-[#2667FF] focus:outline-none"
                  >
                    {['UPI', 'Card', 'Cash', 'Bank Transfer', 'Cheque'].map((mode) => (
                      <option key={mode} value={mode}>
                        {mode}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="reg-paid" className="block text-[12px] font-medium text-[#24292F] mb-1">
                    Paid now (optional part)
                  </label>
                  <input
                    id="reg-paid"
                    type="number"
                    min={0}
                    value={partialAmount}
                    onChange={(e) => setPartialAmount(e.target.value)}
                    placeholder={liveGst ? String(liveGst.totalInr) : ''}
                    className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[14px] tabular-nums focus:border-[#2667FF] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-goals" className="block text-[12px] font-medium text-[#24292F] mb-1">
                    Fitness goal
                  </label>
                  <input
                    id="reg-goals"
                    value={goals}
                    onChange={(e) => setGoals(e.target.value)}
                    className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[14px] focus:border-[#2667FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="reg-health" className="block text-[12px] font-medium text-[#24292F] mb-1">
                    Medical / health notes (restricted)
                  </label>
                  <input
                    id="reg-health"
                    value={healthNotes}
                    onChange={(e) => setHealthNotes(e.target.value)}
                    placeholder="Optional injury or allergy notes"
                    className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[14px] focus:border-[#2667FF] focus:outline-none"
                  />
                </div>
              </div>

              {liveGst && (
                <div className="rounded-[12px] bg-[#FAFAFA] border border-black/[0.08] p-3.5 text-[13px] space-y-1 tabular-nums">
                  <div className="flex justify-between text-[#24292F]">
                    <span>Taxable amount</span>
                    <span>{formatInr(liveGst.taxableInr)}</span>
                  </div>
                  <div className="flex justify-between text-[#737373]">
                    <span>CGST ({tenant.gstRate / 2}%) + SGST ({tenant.gstRate / 2}%)</span>
                    <span>{formatInr(liveGst.gstAmountInr)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-black pt-1 border-t border-black/[0.06]">
                    <span>Invoice total (INR)</span>
                    <span>{formatInr(liveGst.totalInr)}</span>
                  </div>
                </div>
              )}

              {formError && (
                <p role="alert" className="text-[13px] font-medium text-[#DC2626]">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowRegister(false);
                    setConvertingLeadId(null);
                  }}
                  className="mainline-btn-outline h-10 rounded-[12px] px-4 text-[14px] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="mainline-btn-primary h-10 rounded-[12px] px-5 text-[14px] font-medium disabled:opacity-60"
                >
                  {submitting
                    ? 'Saving...'
                    : isDeskRegistration
                      ? 'Submit for approval'
                      : 'Activate & issue GST invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Approve Pending Member Modal */}
      {approvingMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 overflow-y-auto"
          role="dialog"
          aria-label={`Approve ${approvingMember.fullName}`}
        >
          <div className="w-full max-w-lg rounded-[20px] p-6 liquid-glass-modal space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-[20px] font-semibold tracking-[-0.025em] text-black">
                  Approve &amp; activate member
                </h2>
                <p className="text-[12px] text-[#737373]">
                  {approvingMember.fullName} ({approvingMember.email}) · Assign branch, plan, optional PT, and initial payment.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setApprovingMember(null)}
                aria-label="Close approval dialog"
                className="flex h-9 w-9 items-center justify-center rounded-[10px] mainline-btn-outline"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleApproveSubmit} className="space-y-3">
              <div className="form-section-card space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="app-branch" className="mainline-label">
                      Branch
                    </label>
                    <select
                      id="app-branch"
                      value={String(approveBranchId)}
                      onChange={(e) => setApproveBranchId(Number(e.target.value))}
                      className="mainline-input"
                    >
                      {branches.map((b) => (
                        <option key={b.id} value={String(b.id)}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="app-plan" className="mainline-label">
                      Membership plan
                    </label>
                    <select
                      id="app-plan"
                      value={String(approvePlanId)}
                      onChange={(e) => setApprovePlanId(Number(e.target.value))}
                      className="mainline-input"
                    >
                      {plans.map((p) => (
                        <option key={p.id} value={String(p.id)}>
                          {p.name} ({formatInr(p.priceInr)})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="app-phone" className="mainline-label">
                      Phone number
                    </label>
                    <input
                      id="app-phone"
                      value={approvePhone}
                      onChange={(e) => setApprovePhone(e.target.value)}
                      className="mainline-input"
                    />
                  </div>
                  {ptPackages.length > 0 && (
                    <div>
                      <label htmlFor="app-pt-pkg" className="mainline-label">
                        PT package (optional)
                      </label>
                      <select
                        id="app-pt-pkg"
                        value={approvePtPackageId}
                        onChange={(e) => {
                          const nextPkg = e.target.value;
                          setApprovePtPackageId(nextPkg);
                          if (!nextPkg) setApproveTrainerId('');
                        }}
                        className="mainline-input"
                      >
                        <option value="">No PT package</option>
                        {ptPackages.map((pkg) => (
                          <option key={pkg.id} value={String(pkg.id)}>
                            {pkg.name} ({pkg.sessionsCount} sessions · {formatInr(pkg.priceInr)})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {approvePtPackageId && (
                  <div>
                    <label htmlFor="app-trainer" className="mainline-label">
                      Assigned trainer (required for PT package)
                    </label>
                    <select
                      id="app-trainer"
                      required
                      value={approveTrainerId}
                      onChange={(e) => setApproveTrainerId(e.target.value)}
                      className="mainline-input"
                    >
                      <option value="">Select active trainer</option>
                      {activeTrainers.map((t) => (
                        <option key={t.id} value={String(t.id)}>
                          {t.fullName}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="app-mode" className="mainline-label">
                      Payment mode
                    </label>
                    <select
                      id="app-mode"
                      value={approveMode}
                      onChange={(e) => setApproveMode(e.target.value)}
                      className="mainline-input"
                    >
                      {['UPI', 'Card', 'Cash', 'Bank Transfer'].map((mode) => (
                        <option key={mode} value={mode}>
                          {mode}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="app-paid" className="mainline-label">
                      Paid now (INR, optional)
                    </label>
                    <input
                      id="app-paid"
                      type="number"
                      min={0}
                      value={approvePaidNow}
                      onChange={(e) => setApprovePaidNow(e.target.value)}
                      placeholder="0 if paying later"
                      className="mainline-input tabular-nums"
                    />
                  </div>
                </div>
              </div>

              {approveError && (
                <p role="alert" className="text-[12px] font-medium text-[#DC2626]">
                  {approveError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setApprovingMember(null)}
                  className="mainline-btn-outline h-10 rounded-[12px] px-4 text-[13px] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={approveBusy}
                  className="mainline-btn-primary h-10 rounded-[12px] px-5 text-[13px] font-medium disabled:opacity-50"
                >
                  {approveBusy ? 'Approving...' : 'Approve & activate'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Profile & QR now opens full-page via PortalMemberProfilePage above */}
    </div>
  );
}

interface BillingViewProps {
  tenant: TenantRecord;
  invoices: InvoiceRecord[];
  payments: PaymentRecord[];
  members?: MemberRecord[];
  canApproveHighRefund: boolean;
  canViewRevenue?: boolean;
  isMemberView?: boolean;
  memberName?: string;
  memberHomeBranchName?: string;
  onRecordPayment: (payload: {
    invoiceId: number;
    amountInr: number;
    paymentMode: string;
    type: 'Payment' | 'Refund' | 'Waiver';
    reason: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

export function PortalBillingView({
  tenant,
  invoices,
  payments,
  members = [],
  canApproveHighRefund,
  canViewRevenue = true,
  isMemberView = false,
  memberName,
  memberHomeBranchName,
  onRecordPayment,
}: BillingViewProps) {
  const [sectionTab, setSectionTab] = useState<'invoices' | 'ledger'>('invoices');
  const [filter, setFilter] = useState<'All' | 'Due' | 'Paid' | 'Refunded'>('All');
  const [receiptInvoice, setReceiptInvoice] = useState<InvoiceRecord | null>(null);
  const [ledgerInvoice, setLedgerInvoice] = useState<InvoiceRecord | null>(null);
  const [entryType, setEntryType] = useState<'Payment' | 'Refund' | 'Waiver'>('Payment');
  const [amountInr, setAmountInr] = useState(1000);
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [reason, setReason] = useState('');
  const [ledgerError, setLedgerError] = useState('');
  const [ledgerBusy, setLedgerBusy] = useState(false);
  const [billingNotice, setBillingNotice] = useState('');

  const totalBilled = invoices.reduce((s, i) => s + i.totalInr, 0);
  const totalPaid = invoices.reduce((s, i) => s + i.paidInr, 0);
  const totalDue = invoices.reduce((s, i) => s + i.balanceDueInr, 0);
  const totalGst = invoices.reduce((s, i) => s + i.gstAmountInr, 0);

  const memberNameById = useMemo(() => {
    const map = new Map<number, string>();
    for (const m of members) map.set(m.id, m.fullName);
    for (const inv of invoices) {
      if (!map.has(inv.memberId) && inv.memberName) {
        map.set(inv.memberId, inv.memberName);
      }
    }
    return map;
  }, [members, invoices]);

  const invoiceById = useMemo(
    () => new Map(invoices.map((inv) => [inv.id, inv])),
    [invoices],
  );

  const refundedAmountByInvoiceId = useMemo(() => {
    const map = new Map<number, number>();
    for (const p of payments) {
      if (p.type === 'Refund') {
        map.set(p.invoiceId, (map.get(p.invoiceId) ?? 0) + p.amountInr);
      }
    }
    return map;
  }, [payments]);

  const isRefundedInvoice = (inv: InvoiceRecord) =>
    inv.status === 'Refunded' || refundedAmountByInvoiceId.has(inv.id);

  const filterCounts = useMemo(
    () => ({
      All: invoices.length,
      Due: invoices.filter((i) => i.balanceDueInr > 0).length,
      Paid: invoices.filter((i) => i.status === 'Paid').length,
      Refunded: invoices.filter(
        (i) => i.status === 'Refunded' || refundedAmountByInvoiceId.has(i.id),
      ).length,
    }),
    [invoices, refundedAmountByInvoiceId],
  );

  const visibleInvoices = invoices.filter((inv) => {
    if (filter === 'Due') return inv.balanceDueInr > 0;
    if (filter === 'Paid') return inv.status === 'Paid';
    if (filter === 'Refunded') return isRefundedInvoice(inv);
    return true;
  });

  async function submitLedger(e: React.FormEvent) {
    e.preventDefault();
    if (!ledgerInvoice || ledgerBusy) return;
    setLedgerError('');
    setLedgerBusy(true);
    try {
      const res = await onRecordPayment({
        invoiceId: ledgerInvoice.id,
        amountInr,
        paymentMode,
        type: entryType,
        reason: reason.trim() || `${entryType} recorded`,
      });
      if (!res.ok) {
        setLedgerError(res.error ?? 'Could not record transaction.');
      } else {
        const label = `${entryType} of ${formatInr(amountInr)} recorded for ${ledgerInvoice.memberName} (${ledgerInvoice.invoiceNumber}).`;
        setBillingNotice(label);
        setLedgerInvoice(null);
        setReason('');
      }
    } catch {
      setLedgerError('Could not record transaction. Please try again.');
    } finally {
      setLedgerBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[12px] text-[#737373]">
          {isMemberView
            ? `${memberHomeBranchName ? `Home branch: ${memberHomeBranchName} · ` : ''}GSTIN ${tenant.gstNumber} · Your personal tax invoices${memberName ? ` (${memberName})` : ''}`
            : canViewRevenue
              ? `GSTIN ${tenant.gstNumber} · Sequential numbering (${tenant.invoicePrefix}/XXXX) · Immutable payment ledger`
              : `Client payment status ledger · Check paid amount & balance due per member (aggregate revenue totals hidden)`}
        </p>
        <h1 className="font-display text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-black">
          {isMemberView
            ? 'My billing & GST receipts'
            : canViewRevenue
              ? 'Billing & GST automation'
              : 'Client dues & receipts'}
        </h1>
      </div>

      {canViewRevenue && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 tabular-nums">
          <div className="liquid-glass-card rounded-[16px] p-4 sm:p-5">
            <p className="text-[12px] text-[#737373]">Total invoiced</p>
            <p className="font-display mt-1.5 text-[22px] font-semibold text-black">
              {formatInr(totalBilled)}
            </p>
          </div>
          <div className="liquid-glass-card rounded-[16px] p-4 sm:p-5">
            <p className="text-[12px] text-[#737373]">Net collected</p>
            <p className="font-display mt-1.5 text-[22px] font-semibold text-[#16A34A]">
              {formatInr(totalPaid)}
            </p>
          </div>
          <div className="liquid-glass-card rounded-[16px] p-4 sm:p-5">
            <p className="text-[12px] text-[#737373]">Balance due</p>
            <p className="font-display mt-1.5 text-[22px] font-semibold text-[#D97706]">
              {formatInr(totalDue)}
            </p>
          </div>
          <div className="liquid-glass-card rounded-[16px] p-4 sm:p-5">
            <p className="text-[12px] text-[#737373]">GST ({tenant.gstRate}%)</p>
            <p className="font-display mt-1.5 text-[22px] font-semibold text-[#0550AE]">
              {formatInr(totalGst)}
            </p>
          </div>
        </div>
      )}

      {billingNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-[12px] bg-emerald-50 px-4 py-3 text-[13px] font-medium text-[#16A34A]"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {billingNotice}
          </span>
          <button
            type="button"
            onClick={() => setBillingNotice('')}
            className="text-[12px] hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top-level Billing tabs: Invoices vs Ledger Logs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-[12px] bg-[#F4F4F5] p-1">
          <button
            type="button"
            onClick={() => setSectionTab('invoices')}
            className={`rounded-[8px] px-3.5 py-1.5 text-[13px] font-medium transition-colors duration-150 ${
              sectionTab === 'invoices' ? 'bg-white text-black shadow-xs' : 'text-[#737373] hover:text-black'
            }`}
          >
            Invoices ({invoices.length})
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('ledger')}
            className={`rounded-[8px] px-3.5 py-1.5 text-[13px] font-medium transition-colors duration-150 ${
              sectionTab === 'ledger' ? 'bg-white text-black shadow-xs' : 'text-[#737373] hover:text-black'
            }`}
          >
            {isMemberView ? `Payment history (${payments.length})` : `Ledger logs (${payments.length})`}
          </button>
        </div>

        {sectionTab === 'invoices' && (
          <div className="inline-flex flex-wrap items-center gap-1 rounded-[12px] bg-[#F4F4F5] p-1">
            {(['All', 'Due', 'Paid', 'Refunded'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-[8px] px-3 py-1.5 text-[13px] font-medium transition-colors duration-150 tabular-nums ${
                  filter === tab ? 'bg-white text-black shadow-xs' : 'text-[#737373] hover:text-black'
                }`}
              >
                {tab === 'Due' ? 'Overdue & Partial' : tab} ({filterCounts[tab]})
              </button>
            ))}
          </div>
        )}
      </div>

      {sectionTab === 'invoices' ? (
        <div className="mainline-surface rounded-[16px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-black/[0.08] text-[12px] font-medium text-[#737373]">
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Member &amp; Description</th>
                  <th className="py-3 px-4 text-right">Paid</th>
                  <th className="py-3 px-4 text-right">Due</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] text-[13px] tabular-nums">
                {visibleInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 px-4 text-center text-[13px] text-[#737373]">
                      No invoices found for this filter.
                    </td>
                  </tr>
                ) : (
                  visibleInvoices.map((inv) => {
                    const refundedAmt = refundedAmountByInvoiceId.get(inv.id) ?? 0;
                    const displayStatus =
                      inv.status === 'Refunded'
                        ? 'Refunded'
                        : refundedAmt > 0
                          ? `${inv.status} (Refunded ${formatInr(refundedAmt)})`
                          : inv.status;
                    return (
                      <tr key={inv.id} className="hover:bg-[#FAFAFA]">
                        <td className="py-3.5 px-4 font-mono text-[12px] text-black">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-black">{inv.memberName}</p>
                          <p className="text-[12px] text-[#737373]">
                            {inv.description} · Total {formatInr(inv.totalInr)}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-right font-medium text-[#16A34A]">
                          {formatInr(inv.paidInr)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-medium text-[#D97706]">
                          {formatInr(inv.balanceDueInr)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`font-medium ${
                              inv.status === 'Refunded' || refundedAmt > 0
                                ? 'text-[#DC2626]'
                                : inv.status === 'Paid'
                                  ? 'text-[#16A34A]'
                                  : inv.status === 'Partial'
                                    ? 'text-[#D97706]'
                                    : 'text-[#DC2626]'
                            }`}
                          >
                            {displayStatus}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setReceiptInvoice(inv)}
                              className="mainline-btn-outline inline-flex h-8 items-center gap-1 rounded-[8px] px-2.5 text-[12px] font-medium whitespace-nowrap"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              GST Receipt
                            </button>
                            {!isMemberView && (
                              <button
                                type="button"
                                onClick={() => {
                                  setLedgerInvoice(inv);
                                  setEntryType(inv.balanceDueInr > 0 ? 'Payment' : 'Refund');
                                  setAmountInr(
                                    inv.balanceDueInr > 0
                                      ? inv.balanceDueInr
                                      : Math.min(1000, Math.max(1, inv.paidInr)),
                                  );
                                  setLedgerError('');
                                }}
                                className="mainline-btn-primary inline-flex h-8 items-center rounded-[8px] px-2.5 text-[12px] font-medium whitespace-nowrap"
                              >
                                {inv.balanceDueInr > 0 ? 'Collect' : 'Refund'}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <section className="mainline-surface rounded-[16px] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-black/[0.08]">
            <h2 className="font-display text-[18px] font-semibold tracking-[-0.025em] text-black">
              {isMemberView ? 'My payment history' : 'Immutable payment & refund ledger'}
            </h2>
            <span className="text-[12px] text-[#737373] tabular-nums">
              {payments.length} entries
            </span>
          </div>
          {payments.length === 0 ? (
            <p className="text-[13px] text-[#737373] p-6">No payments recorded yet.</p>
          ) : (
            <div className="max-h-[480px] overflow-y-auto overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-white z-10">
                  <tr className="border-b border-black/[0.08] text-[12px] font-medium text-[#737373]">
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Type &amp; Reference</th>
                    <th className="py-3 px-4">Reason &amp; Approved By</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.06] text-[13px] tabular-nums">
                  {payments.map((p) => {
                    const inv = invoiceById.get(p.invoiceId);
                    const displayMemberName =
                      memberNameById.get(p.memberId) ?? inv?.memberName ?? `Member #${p.memberId}`;
                    return (
                      <tr key={p.id} className="hover:bg-[#FAFAFA]">
                        <td className="py-3 px-4">
                          <p className="font-medium text-black">{displayMemberName}</p>
                          {inv?.invoiceNumber && (
                            <p className="font-mono text-[11px] text-[#737373]">
                              {inv.invoiceNumber}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-black">
                            {p.type} · {p.paymentMode}
                          </p>
                          <p className="font-mono text-[11px] text-[#737373]">{p.referenceNo}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-[#24292F]">{p.reason}</p>
                          <p className="text-[11px] text-[#737373]">Approved by {p.approvedBy}</p>
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono font-semibold whitespace-nowrap ${
                            p.type === 'Refund'
                              ? 'text-[#DC2626]'
                              : p.type === 'Waiver'
                                ? 'text-[#2667FF]'
                                : 'text-[#16A34A]'
                          }`}
                        >
                          {p.type === 'Refund' ? '-' : '+'}
                          {formatInr(p.amountInr)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Collect / Refund / Waiver Modal (Staff Only) */}
      {!isMemberView && ledgerInvoice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-label="Record payment or refund"
        >
          <div className="w-full max-w-md rounded-[16px] bg-white p-6 mainline-surface space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-[19px] font-semibold text-black">
                  Ledger entry · {ledgerInvoice.invoiceNumber}
                </h2>
                <p className="text-[12px] text-[#737373]">
                  {ledgerInvoice.memberName} · Balance due {formatInr(ledgerInvoice.balanceDueInr)}
                </p>
              </div>
              <button
                type="button"
                disabled={ledgerBusy}
                onClick={() => setLedgerInvoice(null)}
                aria-label="Close ledger dialog"
                className="flex h-9 w-9 items-center justify-center rounded-[10px] mainline-btn-outline disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={submitLedger} className="space-y-3.5">
              <div className="grid grid-cols-3 gap-1.5 rounded-[10px] bg-[#F4F4F5] p-1">
                {(['Payment', 'Refund', 'Waiver'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    disabled={ledgerBusy}
                    onClick={() => setEntryType(t)}
                    className={`rounded-[8px] py-1.5 text-[12px] font-medium disabled:opacity-50 ${
                      entryType === t ? 'bg-white text-black shadow-xs' : 'text-[#737373]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ledger-amount" className="block text-[12px] font-medium text-[#24292F] mb-1">
                    Amount (INR)
                  </label>
                  <input
                    id="ledger-amount"
                    type="number"
                    min={1}
                    required
                    disabled={ledgerBusy}
                    value={amountInr}
                    onChange={(e) => setAmountInr(Number(e.target.value))}
                    className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[14px] tabular-nums disabled:bg-[#F4F4F5]"
                  />
                </div>
                <div>
                  <label htmlFor="ledger-mode" className="block text-[12px] font-medium text-[#24292F] mb-1">
                    Mode
                  </label>
                  <select
                    id="ledger-mode"
                    disabled={ledgerBusy}
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value)}
                    className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[14px] bg-white disabled:bg-[#F4F4F5]"
                  >
                    {['UPI', 'Card', 'Cash', 'Bank Transfer', 'Cheque'].map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="ledger-reason" className="block text-[12px] font-medium text-[#24292F] mb-1">
                  Reason / reference note
                </label>
                <input
                  id="ledger-reason"
                  required
                  disabled={ledgerBusy}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Installment 2 via UPI, refund reason, or waiver note..."
                  className="w-full h-10 rounded-[10px] border border-black/15 px-3 text-[14px] disabled:bg-[#F4F4F5]"
                />
              </div>

              {!canApproveHighRefund && entryType !== 'Payment' && (
                <p className="text-[12px] text-[#737373]">
                  Note: Refunds/waivers above ₹2,000 require Gym Owner or Super Admin role approval.
                </p>
              )}

              {ledgerError && (
                <p role="alert" className="text-[13px] font-medium text-[#DC2626]">
                  {ledgerError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={ledgerBusy}
                  onClick={() => setLedgerInvoice(null)}
                  className="mainline-btn-outline h-10 rounded-[12px] px-4 text-[13px] font-medium disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={ledgerBusy}
                  className="mainline-btn-primary inline-flex h-10 items-center gap-1.5 rounded-[12px] px-4 text-[13px] font-medium disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {ledgerBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {ledgerBusy ? 'Processing...' : `Record ${entryType.toLowerCase()}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable GST Tax Invoice Modal */}
      {receiptInvoice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-label="GST tax invoice receipt"
        >
          <div className="w-full max-w-lg rounded-[16px] bg-white p-6 mainline-surface space-y-4">
            <div className="flex items-start justify-between border-b border-black/[0.08] pb-4">
              <div>
                <p className="font-display text-[20px] font-semibold text-black">{tenant.name}</p>
                <p className="text-[12px] text-[#737373]">
                  {tenant.domain} · GSTIN: {tenant.gstNumber}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-[13px] font-semibold text-black">
                  {receiptInvoice.invoiceNumber}
                </p>
                <p className="text-[12px] text-[#737373]">Tax Invoice (INR)</p>
              </div>
            </div>

            <div className="text-[13px] space-y-1">
              <p className="font-medium text-black">Billed to: {receiptInvoice.memberName}</p>
              <p className="text-[#737373]">
                Description: {receiptInvoice.description} ({receiptInvoice.category})
              </p>
            </div>

            <div className="rounded-[12px] bg-[#FAFAFA] border border-black/[0.08] p-4 space-y-2 text-[13px] tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#24292F]">Subtotal</span>
                <span>{formatInr(receiptInvoice.subtotalInr)}</span>
              </div>
              {receiptInvoice.discountInr > 0 && (
                <div className="flex justify-between text-[#16A34A]">
                  <span>Discount</span>
                  <span>-{formatInr(receiptInvoice.discountInr)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#737373]">
                <span>CGST ({receiptInvoice.gstRate / 2}%)</span>
                <span>{formatInr(Math.floor(receiptInvoice.gstAmountInr / 2))}</span>
              </div>
              <div className="flex justify-between text-[#737373]">
                <span>SGST ({receiptInvoice.gstRate / 2}%)</span>
                <span>
                  {formatInr(
                    receiptInvoice.gstAmountInr - Math.floor(receiptInvoice.gstAmountInr / 2),
                  )}
                </span>
              </div>
              <div className="flex justify-between font-semibold text-black border-t border-black/[0.08] pt-2">
                <span>Grand Total</span>
                <span>{formatInr(receiptInvoice.totalInr)}</span>
              </div>
              <div className="flex justify-between text-[#16A34A]">
                <span>Paid</span>
                <span>{formatInr(receiptInvoice.paidInr)}</span>
              </div>
              <div className="flex justify-between text-[#D97706]">
                <span>Balance Due</span>
                <span>{formatInr(receiptInvoice.balanceDueInr)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="mainline-btn-outline inline-flex h-10 items-center gap-1.5 rounded-[12px] px-4 text-[13px] font-medium"
              >
                <Printer className="h-4 w-4" />
                Print / Save PDF
              </button>
              <button
                type="button"
                onClick={() => setReceiptInvoice(null)}
                className="mainline-btn-primary h-10 rounded-[12px] px-4 text-[13px] font-medium"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
