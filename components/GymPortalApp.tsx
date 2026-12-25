'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Building2,
  LogOut,
} from 'lucide-react';
import { PortalAuthForm, type PortalAuthUser } from './PortalAuthForm';
import type { PortalSection, UserRole, WorkspaceBundle } from '@/lib/types';
import {
  applyPaymentOrRefund,
  buildStaffQrToken,
  calculateGstInvoice,
  calculateMembershipEndDate,
  canApprovePendingMember,
  canAssignTargetRole,
  canDeleteTrainerRole,
  canFillAssessmentForm,
  canPerformAction,
  canResetMemberPassword,
  canSchedulePtSessionForPair,
  computeLiveTrainerStats,
  deductPtSession,
  evaluateBranchDeletion,
  evaluateCheckInEligibility,
  evaluateCrossBranchCheckIn,
  formatInvoiceNumber,
  getOngoingPtPurchase,
  getSameDayVisitingBranchId,
  hasBookingConflict,
  isConsultationModuleEnabled,
  isLeadConverted,
  isWebsiteSignupMember,
  parseShiftBreaks,
  resolveMemberRegistrationStatus,
  resolveStaffOnboardingDecision,
  ROLE_META,
  scopeRecordsByTenantAndBranch,
  toIstDateKey,
  toggleTenantModuleJson,
} from '@/lib/gym-rules';
import { LiquidGlassBottomTray, SECTION_LABELS } from './LiquidGlassBottomTray';
import { PortalCheckInView, PortalOverviewView } from './PortalOverviewAndCheckIn';
import { PortalBillingView, PortalMembersView } from './PortalMembersAndBilling';
import { PortalPtAndConsultationsView } from './PortalPtAndConsultations';
import {
  PortalBranchesCmsView,
  PortalMemberHomeView,
  PortalReportsView,
  PortalTenantsView,
} from './PortalBranchesReportsTenants';
import PortalAssessmentsView from './assessments/PortalAssessmentsView';
import { PortalTeamView } from './PortalTeamView';
import { PortalProfileView } from './PortalProfileView';
import {
  calculateNextReassessmentDate,
  evaluateParqSubmission,
} from '@/lib/assessment-calc';

interface ConfiguredClientInfo {
  id: number;
  slug: string;
  name: string;
  domain: string;
}

interface GymPortalAppProps {
  configuredClient: ConfiguredClientInfo;
  demoPreviewEnabled?: boolean;
}

export function GymPortalApp({
  configuredClient,
  demoPreviewEnabled = false,
}: GymPortalAppProps) {
  const searchParams = useSearchParams();
  const autostart = searchParams.get('autostart') === '1';
  const modeParam = searchParams.get('mode');
  const startAsAdmin = autostart || modeParam === 'admin';
  const startAsMember = modeParam === 'member';
  const effectiveStartAsAdmin = demoPreviewEnabled && startAsAdmin;
  const effectiveStartAsMember = demoPreviewEnabled && startAsMember;

  const [authUser, setAuthUser] = useState<PortalAuthUser | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [superAdminBootstrapRequired, setSuperAdminBootstrapRequired] = useState(false);
  const [previewMode, setPreviewMode] = useState<'none' | 'member' | 'admin'>(
    effectiveStartAsAdmin ? 'admin' : effectiveStartAsMember ? 'member' : 'none',
  );

  const [bundle, setBundle] = useState<WorkspaceBundle | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [serverRole, setServerRole] = useState<UserRole | null>(null);
  const [role, setRole] = useState<UserRole>(effectiveStartAsMember ? 'member' : 'super_admin');
  const [activeSection, setActiveSection] = useState<PortalSection>(
    effectiveStartAsMember ? 'member_home' : 'overview',
  );
  const [selectedBranchId, setSelectedBranchId] = useState<number | 'all'>('all');
  const [focusedMemberId, setFocusedMemberId] = useState<number | null>(null);
  const [assessmentBusy, setAssessmentBusy] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [todayIst] = useState(() => toIstDateKey(new Date().toISOString()));

  const buildAuthHeaders = useCallback(
    (token: string | null, extra?: HeadersInit): Headers => {
      const headers = new Headers(extra);
      headers.set('X-Requested-With', 'fetch');
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      return headers;
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/me', { headers: { 'X-Requested-With': 'fetch' } })
      .then((res) => res.json())
      .then((data: { user?: PortalAuthUser | null; superAdminBootstrapRequired?: boolean }) => {
        if (cancelled) return;
        setSuperAdminBootstrapRequired(Boolean(data.superAdminBootstrapRequired));
        if (data.user) {
          setAuthUser(data.user);
          setPreviewMode('none');
        }
        setAuthReady(true);
      })
      .catch(() => {
        if (!cancelled) setAuthReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const fetchWorkspaceBundle = useCallback(
    async (
      user: PortalAuthUser | null,
      token: string | null,
      inPreview: 'none' | 'member' | 'admin',
      tenantId?: number,
    ): Promise<{
      bundle?: WorkspaceBundle;
      userRole?: UserRole;
      userBranchId?: number | null;
      error?: string;
    }> => {
      if (user) {
        const url = tenantId ? `/api/workspace?tenantId=${tenantId}` : '/api/workspace';
        const res = await fetch(url, { headers: buildAuthHeaders(token) });
        const data = (await res.json()) as {
          user?: { role: UserRole; branchId?: number | null };
          bundle?: WorkspaceBundle;
          error?: string;
        };
        if (!res.ok || !data.bundle) {
          return { error: data.error ?? 'Failed to load authenticated workspace.' };
        }
        return {
          bundle: data.bundle,
          userRole: data.user?.role ?? 'member',
          userBranchId: data.user?.branchId ?? null,
        };
      }
      if (inPreview !== 'none' && demoPreviewEnabled) {
        const effectiveTenantId = inPreview === 'member' ? configuredClient.id : tenantId;
        const url = effectiveTenantId
          ? `/api/public/site?preview=1&tenantId=${effectiveTenantId}`
          : '/api/public/site?preview=1';
        const res = await fetch(url);
        const data = (await res.json()) as { bundle?: WorkspaceBundle; error?: string };
        if (!res.ok || !data.bundle) {
          return { error: data.error ?? 'Failed to load workspace preview.' };
        }
        return {
          bundle: data.bundle,
          userRole: inPreview === 'member' ? 'member' : 'super_admin',
          userBranchId: null,
        };
      }
      return {};
    },
    [configuredClient.id, demoPreviewEnabled, buildAuthHeaders],
  );

  const loadWorkspace = useCallback(
    async (tenantId?: number) => {
      setLoading(true);
      setLoadError('');
      try {
        const result = await fetchWorkspaceBundle(authUser, sessionToken, previewMode, tenantId);
        if (result.error) {
          setLoadError(result.error);
        } else if (result.bundle) {
          setBundle(result.bundle);
          const resolvedRole = result.userRole ?? role;
          if (authUser && ROLE_META[resolvedRole].isBranchLocked) {
            setSelectedBranchId(result.userBranchId ?? result.bundle.branches[0]?.id ?? 'all');
          } else {
            setSelectedBranchId('all');
          }
          if (result.userRole && authUser) {
            setServerRole(result.userRole);
            setRole(result.userRole);
            const allowed = ROLE_META[result.userRole].allowedSections;
            setActiveSection((prev) => (allowed.includes(prev) ? prev : allowed[0]));
          }
        }
      } catch (err) {
        console.error('Workspace load failed:', err);
        setLoadError('Unable to reach workspace server. Please retry.');
      } finally {
        setLoading(false);
      }
    },
    [authUser, sessionToken, previewMode, fetchWorkspaceBundle, role],
  );

  useEffect(() => {
    if (!authReady || (!authUser && previewMode === 'none')) return;
    let cancelled = false;
    fetchWorkspaceBundle(authUser, sessionToken, previewMode)
      .then((result) => {
        if (cancelled) return;
        if (result.error) {
          setLoadError(result.error);
        } else if (result.bundle) {
          setBundle(result.bundle);
          setLoadError('');
          if (result.userRole && authUser && ROLE_META[result.userRole].isBranchLocked) {
            setSelectedBranchId(result.userBranchId ?? result.bundle.branches[0]?.id ?? 'all');
          } else {
            setSelectedBranchId('all');
          }
          if (result.userRole) {
            if (authUser) setServerRole(result.userRole);
            setRole(result.userRole);
            const allowed = ROLE_META[result.userRole].allowedSections;
            setActiveSection(allowed[0]);
          }
        }
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('Workspace load failed:', err);
        setLoadError('Unable to reach workspace server. Please retry.');
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, authUser, sessionToken, previewMode, fetchWorkspaceBundle]);

  const canSwitchRole = authUser ? serverRole === 'super_admin' : previewMode === 'admin';
  const canSwitchTenant =
    (authUser ? serverRole === 'super_admin' : previewMode === 'admin') &&
    role === 'super_admin';

  function handleRoleChange(nextRole: UserRole) {
    if (!canSwitchRole) return;
    setRole(nextRole);
    const meta = ROLE_META[nextRole];
    if (meta.isBranchLocked && bundle && bundle.branches.length > 0 && selectedBranchId === 'all') {
      // Lock branch-scoped staff to the primary branch in role demo view
      setSelectedBranchId(bundle.branches[0].id);
    } else if (!meta.isBranchLocked) {
      setSelectedBranchId('all');
    }
    const allowed = meta.allowedSections;
    if (!allowed.includes(activeSection)) {
      setActiveSection(allowed[0]);
    }
  }

  async function handleSignOut() {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: buildAuthHeaders(sessionToken),
      });
    } catch {
      // Clear local session state regardless of network error
    }
    setAuthUser(null);
    setSessionToken(null);
    setServerRole(null);
    setBundle(null);
    setPreviewMode('none');
  }

  async function runAction(
    action: string,
    payload: Record<string, unknown>,
  ): Promise<{ ok: boolean; error?: string; warning?: string }> {
    if (!bundle) return { ok: false, error: 'Workspace not ready.' };

    // Authenticated user -> real PostgreSQL mutation via Neon DB session
    if (authUser) {
      try {
        const effectivePayload =
          authUser.role === 'super_admin' && role === 'front_desk' && action === 'register_member'
            ? { ...payload, simulateDeskPending: true }
            : payload;
        const res = await fetch('/api/workspace/action', {
          method: 'POST',
          headers: buildAuthHeaders(sessionToken, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            tenantId: bundle.activeTenantId,
            action,
            payload: effectivePayload,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          warning?: string;
          bundle?: WorkspaceBundle;
        };
        if (data.bundle) setBundle(data.bundle);
        return { ok: Boolean(res.ok && data.ok), error: data.error, warning: data.warning };
      } catch {
        return { ok: false, error: 'Network error communicating with database.' };
      }
    }

    // Interactive Preview Mode -> deterministic client-side state mirror using identical SRS pure rules
    if (!canPerformAction(role, action)) {
      return { ok: false, error: `Action not permitted for ${ROLE_META[role].label}.` };
    }
    const tenant = bundle.tenants.find((t) => t.id === bundle.activeTenantId) ?? bundle.tenants[0];
    const nowIso = new Date().toISOString();

    if (action === 'update_user_role') {
      if (!ROLE_META[role].canManageTeam) {
        return { ok: false, error: 'Only admins can update staff roles and branch access.' };
      }
      const userId = Number(payload.userId);
      const nextRole = String(payload.role ?? 'member') as UserRole;
      const rawBranchId = payload.branchId;
      const nextBranchId =
        rawBranchId === null || rawBranchId === '' || rawBranchId === undefined
          ? null
          : Number(rawBranchId);
      const currentUsers = bundle.users ?? [];
      const target = currentUsers.find((u) => u.id === userId);
      if (!target) return { ok: false, error: 'User account not found.' };
      if (!canAssignTargetRole(role, nextRole, target.role)) {
        return { ok: false, error: 'Insufficient privileges to assign this role.' };
      }
      if (nextBranchId !== null && !bundle.branches.some((b) => b.id === nextBranchId)) {
        return { ok: false, error: 'Selected branch does not belong to this club.' };
      }
      setBundle({
        ...bundle,
        users: currentUsers.map((u) =>
          u.id === userId ? { ...u, role: nextRole, branchId: nextBranchId } : u,
        ),
      });
      return { ok: true };
    }

    if (action === 'register_member') {
      const fullName = String(payload.fullName ?? '').trim();
      const phone = String(payload.phone ?? '').trim();
      const email = String(payload.email ?? '').trim();
      const branchId = Number(payload.branchId);
      const planId = Number(payload.planId);
      const discountInr = Math.max(0, Number(payload.discountInr ?? 0));
      const paymentMode = String(payload.paymentMode ?? 'UPI');
      const paidNowInput = Number(payload.paidNowInr ?? -1);
      const plan = bundle.plans.find((p) => p.id === planId) ?? bundle.plans[0];
      const branch = bundle.branches.find((b) => b.id === branchId) ?? bundle.branches[0];
      if (!fullName || !plan || !branch) {
        return { ok: false, error: 'Name, plan, and branch are required.' };
      }
      const leadId =
        payload.leadId !== undefined && payload.leadId !== null && String(payload.leadId) !== ''
          ? Number(payload.leadId)
          : null;
      const targetLead = leadId ? bundle.leads.find((l) => l.id === leadId) : undefined;
      if (leadId && !targetLead) {
        return { ok: false, error: 'Lead record not found.' };
      }
      if (targetLead && isLeadConverted(targetLead)) {
        return { ok: false, error: 'This lead has already been converted to a member.' };
      }

      const nextId = Math.max(0, ...bundle.members.map((m) => m.id)) + 1;
      const prefix = tenant.invoicePrefix.split('/')[0] || 'MEM';
      const memberCode = `${prefix}-${1001 + bundle.members.length}`;
      const startDate = nowIso.slice(0, 10);
      const endDate = calculateMembershipEndDate(startDate, plan.durationDays, 0);
      const initialStatus = resolveMemberRegistrationStatus(role);
      const ptPackageId =
        payload.ptPackageId !== undefined && payload.ptPackageId !== null && String(payload.ptPackageId) !== ''
          ? Number(payload.ptPackageId)
          : null;
      const ptPkg = ptPackageId ? bundle.ptPackages.find((p) => p.id === ptPackageId) ?? null : null;
      const requestedTrainerId =
        payload.assignedTrainerId !== undefined && payload.assignedTrainerId !== null && String(payload.assignedTrainerId) !== ''
          ? Number(payload.assignedTrainerId)
          : null;
      const ptTrainer = ptPkg
        ? (requestedTrainerId
            ? bundle.trainers.find((t) => t.id === requestedTrainerId && t.isActive) ?? null
            : bundle.trainers.find((t) => t.isActive) ?? null)
        : null;
      if (ptPkg && !ptTrainer) {
        return { ok: false, error: 'Please select an active trainer for the PT package.' };
      }
      const assignedTrainerId = ptPkg && ptTrainer ? ptTrainer.id : null;

      const newMember = {
        id: nextId,
        tenantId: tenant.id,
        branchId: branch.id,
        memberCode,
        qrToken: `${tenant.slug.toUpperCase()}:${memberCode}:${branch.code}`,
        fullName,
        gender: String(payload.gender ?? 'Prefer not to say'),
        dob: '1995-01-01',
        phone,
        email,
        address: branch.city,
        emergencyContact: '',
        status: initialStatus,
        planId: plan.id,
        planName: plan.name,
        startDate,
        endDate,
        frozenDays: 0,
        assignedTrainerId,
        healthNotes: String(payload.healthNotes ?? ''),
        goals: String(payload.goals ?? 'General Fitness'),
        weightKg: 70,
        bodyFatPct: 18,
      };

      const subtotalInr = plan.priceInr + plan.joiningFeeInr + (ptPkg?.priceInr ?? 0);
      const gst = calculateGstInvoice({
        subtotalInr,
        discountInr,
        gstRate: tenant.gstRate,
      });
      const paidInr =
        paidNowInput >= 0 ? Math.min(gst.totalInr, Math.round(paidNowInput)) : gst.totalInr;
      const balanceDueInr = Math.max(0, gst.totalInr - paidInr);
      const invId = Math.max(0, ...bundle.invoices.map((i) => i.id)) + 1;
      const invNumber = formatInvoiceNumber(tenant.invoicePrefix, bundle.invoices.length + 1);
      const newInv = {
        id: invId,
        tenantId: tenant.id,
        branchId: branch.id,
        memberId: newMember.id,
        memberName: newMember.fullName,
        invoiceNumber: invNumber,
        description: ptPkg
          ? `${plan.name} (${plan.durationDays} Days) + ${ptPkg.name}`
          : `${plan.name} (${plan.durationDays} Days)`,
        category: ptPkg ? 'Membership + PT' : 'Membership',
        subtotalInr,
        discountInr,
        gstRate: tenant.gstRate,
        gstAmountInr: gst.gstAmountInr,
        totalInr: gst.totalInr,
        paidInr,
        balanceDueInr,
        status: balanceDueInr === 0 ? 'Paid' : paidInr > 0 ? 'Partial' : 'Unpaid',
        dueDate: startDate,
        issuedAt: nowIso,
      };
      const newPay =
        paidInr > 0
          ? [
              {
                id: Math.max(0, ...bundle.payments.map((p) => p.id)) + 1,
                tenantId: tenant.id,
                branchId: branch.id,
                invoiceId: newInv.id,
                memberId: newMember.id,
                amountInr: paidInr,
                paymentMode,
                referenceNo: `${paymentMode.slice(0, 3).toUpperCase()}-${nowIso.replace(/\D/g, '').slice(-6)}`,
                type: 'Payment',
                reason: 'New member registration',
                approvedBy: ROLE_META[role].label,
                recordedAt: nowIso,
              },
            ]
          : [];
      const newPurchases = ptPkg
        ? [
            {
              id: Math.max(0, ...bundle.ptPurchases.map((p) => p.id)) + 1,
              tenantId: tenant.id,
              branchId: branch.id,
              memberId: newMember.id,
              memberName: newMember.fullName,
              packageId: ptPkg.id,
              trainerId: ptTrainer?.id ?? bundle.trainers[0]?.id ?? 1,
              trainerName: ptTrainer?.fullName ?? bundle.trainers[0]?.fullName ?? 'Assigned Coach',
              packageName: ptPkg.name,
              totalSessions: ptPkg.sessionsCount,
              remainingSessions: ptPkg.sessionsCount,
              validUntil: calculateMembershipEndDate(startDate, ptPkg.validityDays, 0),
              status: initialStatus === 'Active' ? 'Active' : 'Pending Approval',
            },
          ]
        : [];

      setBundle({
        ...bundle,
        members: [newMember, ...bundle.members],
        invoices: [newInv, ...bundle.invoices],
        payments: [...newPay, ...bundle.payments],
        ptPurchases: [...newPurchases, ...bundle.ptPurchases],
        leads: targetLead
          ? bundle.leads.map((l) =>
              l.id === targetLead.id
                ? {
                    ...l,
                    status: 'Converted',
                    notes: [l.notes, `Converted to member ${memberCode}`].filter(Boolean).join(' · '),
                  }
                : l,
            )
          : bundle.leads,
      });
      return {
        ok: true,
        warning:
          initialStatus === 'Pending Approval'
            ? 'Submitted as Pending Approval. A branch manager or admin must activate this member before check-in.'
            : undefined,
      };
    }

    if (action === 'approve_member') {
      const memberId = Number(payload.memberId);
      const member = bundle.members.find((m) => m.id === memberId);
      if (!member) return { ok: false, error: 'Member not found.' };
      if (member.status !== 'Pending Approval') {
        return { ok: false, error: 'Only pending members can be approved.' };
      }
      const isWebsite = isWebsiteSignupMember(member);
      if (!canApprovePendingMember({ actorRole: role, isWebsiteSignup: isWebsite })) {
        return {
          ok: false,
          error: isWebsite
            ? 'You are not permitted to approve website signups.'
            : 'Front desk cannot approve desk-submitted members. Ask a Branch Manager or Admin.',
        };
      }
      const branchId = Number(payload.branchId ?? member.branchId);
      const planId = Number(payload.planId ?? member.planId ?? bundle.plans[0]?.id);
      const branch = bundle.branches.find((b) => b.id === branchId) ?? bundle.branches[0];
      const plan = bundle.plans.find((p) => p.id === planId) ?? bundle.plans[0];
      if (!branch || !plan) {
        return { ok: false, error: 'Valid branch and plan are required to approve.' };
      }
      const phone = String(payload.phone ?? member.phone).trim() || member.phone;
      const existingPendingPt = bundle.ptPurchases.find(
        (p) => p.memberId === member.id && p.status === 'Pending Approval',
      );
      const existingOngoingPt = getOngoingPtPurchase(member.id, bundle.ptPurchases);
      const ptPackageId =
        payload.ptPackageId !== undefined && payload.ptPackageId !== null && String(payload.ptPackageId) !== ''
          ? Number(payload.ptPackageId)
          : null;
      if (ptPackageId && (existingOngoingPt || existingPendingPt)) {
        return {
          ok: false,
          error: 'This member already has a PT package assigned. Update the ongoing PT package after approval.',
        };
      }
      const ptPkg = ptPackageId ? bundle.ptPackages.find((p) => p.id === ptPackageId) ?? null : null;
      const requestedTrainerId =
        payload.assignedTrainerId !== undefined && payload.assignedTrainerId !== null && String(payload.assignedTrainerId) !== ''
          ? Number(payload.assignedTrainerId)
          : null;
      const ptTrainer = ptPkg
        ? (requestedTrainerId
            ? bundle.trainers.find((t) => t.id === requestedTrainerId && t.isActive) ?? null
            : bundle.trainers.find((t) => t.isActive) ?? null)
        : null;
      if (ptPkg && !ptTrainer) {
        return { ok: false, error: 'Please select an active trainer for the PT package.' };
      }
      const assignedTrainerId = ptPkg && ptTrainer
        ? ptTrainer.id
        : existingOngoingPt
          ? existingOngoingPt.trainerId
          : existingPendingPt
            ? existingPendingPt.trainerId
            : null;
      const startDate = nowIso.slice(0, 10);
      const endDate = calculateMembershipEndDate(startDate, plan.durationDays, 0);

      const updatedMembers = bundle.members.map((m) =>
        m.id === member.id
          ? {
              ...m,
              branchId: branch.id,
              phone,
              status: 'Active',
              planId: plan.id,
              planName: plan.name,
              startDate,
              endDate,
              assignedTrainerId,
              qrToken: `${tenant.slug.toUpperCase()}:${m.memberCode}:${branch.code}`,
            }
          : m,
      );

      let updatedPurchases = bundle.ptPurchases.map((p) =>
        p.memberId === member.id && p.status === 'Pending Approval'
          ? { ...p, status: 'Active' }
          : p,
      );
      if (ptPkg) {
        updatedPurchases = [
          {
            id: Math.max(0, ...bundle.ptPurchases.map((p) => p.id)) + 1,
            tenantId: tenant.id,
            branchId: branch.id,
            memberId: member.id,
            memberName: member.fullName,
            packageId: ptPkg.id,
            trainerId: ptTrainer?.id ?? bundle.trainers[0]?.id ?? 1,
            trainerName: ptTrainer?.fullName ?? bundle.trainers[0]?.fullName ?? 'Assigned Coach',
            packageName: ptPkg.name,
            totalSessions: ptPkg.sessionsCount,
            remainingSessions: ptPkg.sessionsCount,
            validUntil: calculateMembershipEndDate(startDate, ptPkg.validityDays, 0),
            status: 'Active',
          },
          ...updatedPurchases,
        ];
      }

      const existingInv = bundle.invoices.some((i) => i.memberId === member.id);
      let nextInvoices = bundle.invoices;
      let nextPayments = bundle.payments;
      if (!existingInv) {
        const subtotalInr = plan.priceInr + plan.joiningFeeInr + (ptPkg?.priceInr ?? 0);
        const gst = calculateGstInvoice({ subtotalInr, discountInr: 0, gstRate: tenant.gstRate });
        const paidNowInput = Number(payload.paidNowInr ?? -1);
        const paidInr = paidNowInput >= 0 ? Math.min(gst.totalInr, Math.round(paidNowInput)) : 0;
        const balanceDueInr = Math.max(0, gst.totalInr - paidInr);
        const invId = Math.max(0, ...bundle.invoices.map((i) => i.id)) + 1;
        const invNumber = formatInvoiceNumber(tenant.invoicePrefix, bundle.invoices.length + 1);
        const paymentMode = String(payload.paymentMode ?? 'UPI');
        const newInv = {
          id: invId,
          tenantId: tenant.id,
          branchId: branch.id,
          memberId: member.id,
          memberName: member.fullName,
          invoiceNumber: invNumber,
          description: ptPkg
            ? `${plan.name} (${plan.durationDays} Days) + ${ptPkg.name}`
            : `${plan.name} (${plan.durationDays} Days)`,
          category: ptPkg ? 'Membership + PT' : 'Membership',
          subtotalInr,
          discountInr: 0,
          gstRate: tenant.gstRate,
          gstAmountInr: gst.gstAmountInr,
          totalInr: gst.totalInr,
          paidInr,
          balanceDueInr,
          status: balanceDueInr === 0 ? 'Paid' : paidInr > 0 ? 'Partial' : 'Unpaid',
          dueDate: startDate,
          issuedAt: nowIso,
        };
        nextInvoices = [newInv, ...bundle.invoices];
        if (paidInr > 0) {
          nextPayments = [
            {
              id: Math.max(0, ...bundle.payments.map((p) => p.id)) + 1,
              tenantId: tenant.id,
              branchId: branch.id,
              invoiceId: newInv.id,
              memberId: member.id,
              amountInr: paidInr,
              paymentMode,
              referenceNo: `${paymentMode.slice(0, 3).toUpperCase()}-${nowIso.replace(/\D/g, '').slice(-6)}`,
              type: 'Payment',
              reason: 'Initial payment on approval',
              approvedBy: ROLE_META[role].label,
              recordedAt: nowIso,
            },
            ...bundle.payments,
          ];
        }
      }

      setBundle({
        ...bundle,
        members: updatedMembers,
        ptPurchases: updatedPurchases,
        invoices: nextInvoices,
        payments: nextPayments,
      });
      return { ok: true };
    }

    if (action === 'update_member') {
      if (!ROLE_META[role].canEditMember) {
        return { ok: false, error: 'Only Front Desk, Branch Manager, or Admin can edit members.' };
      }
      const memberId = Number(payload.memberId);
      const target = bundle.members.find((m) => m.id === memberId);
      if (!target) return { ok: false, error: 'Member not found.' };
      const fullName = String(payload.fullName ?? target.fullName).trim();
      const phone = String(payload.phone ?? target.phone).trim();
      const email = String(payload.email ?? target.email).trim();
      const branchId = Number(payload.branchId ?? target.branchId);
      const branch = bundle.branches.find((b) => b.id === branchId) ?? bundle.branches.find((b) => b.id === target.branchId);
      if (!fullName || !branch) return { ok: false, error: 'Full name and valid branch are required.' };
      const ongoingPt = getOngoingPtPurchase(memberId, bundle.ptPurchases);
      const hasTrainerPayload = payload.assignedTrainerId !== undefined;
      const rawTrainer = payload.assignedTrainerId;
      const requestedTrainerId =
        rawTrainer === '' || rawTrainer === null || rawTrainer === undefined
          ? null
          : Number(rawTrainer);
      if (!ongoingPt && requestedTrainerId !== null) {
        return {
          ok: false,
          error: 'Trainer can only be assigned to a PT member. Assign a PT package first.',
        };
      }
      const nextTrainer =
        ongoingPt && requestedTrainerId !== null
          ? bundle.trainers.find((t) => t.id === requestedTrainerId && t.isActive) ?? null
          : null;
      if (ongoingPt && hasTrainerPayload && requestedTrainerId !== null && !nextTrainer) {
        return { ok: false, error: 'Selected trainer is not active or not found.' };
      }
      const assignedTrainerId = ongoingPt
        ? hasTrainerPayload
          ? requestedTrainerId
          : target.assignedTrainerId
        : null;
      setBundle({
        ...bundle,
        members: bundle.members.map((m) =>
          m.id === memberId
            ? {
                ...m,
                fullName,
                phone,
                email,
                gender: String(payload.gender ?? m.gender),
                dob: String(payload.dob ?? m.dob),
                address: String(payload.address ?? m.address),
                emergencyContact: String(payload.emergencyContact ?? m.emergencyContact),
                goals: String(payload.goals ?? m.goals),
                healthNotes: ROLE_META[role].canAccessSensitiveAssessments
                  ? String(payload.healthNotes ?? m.healthNotes)
                  : m.healthNotes,
                branchId: branch.id,
                qrToken: `${tenant.slug.toUpperCase()}:${m.memberCode}:${branch.code}`,
                assignedTrainerId,
                weightKg:
                  payload.weightKg !== undefined
                    ? Math.min(350, Math.max(0, Number(payload.weightKg) || 0))
                    : m.weightKg,
                bodyFatPct:
                  payload.bodyFatPct !== undefined
                    ? Math.min(75, Math.max(0, Number(payload.bodyFatPct) || 0))
                    : m.bodyFatPct,
              }
            : m,
        ),
        ptPurchases:
          ongoingPt && nextTrainer
            ? bundle.ptPurchases.map((p) =>
                p.id === ongoingPt.id
                  ? { ...p, trainerId: nextTrainer.id, trainerName: nextTrainer.fullName }
                  : p,
              )
            : bundle.ptPurchases,
      });
      return { ok: true };
    }

    if (action === 'update_body_stats') {
      const memberId = Number(payload.memberId);
      const target = bundle.members.find((m) => m.id === memberId);
      if (!target) return { ok: false, error: 'Member not found.' };
      setBundle({
        ...bundle,
        members: bundle.members.map((m) =>
          m.id === memberId
            ? {
                ...m,
                weightKg: Math.min(350, Math.max(0, Number(payload.weightKg ?? m.weightKg) || 0)),
                bodyFatPct: Math.min(75, Math.max(0, Number(payload.bodyFatPct ?? m.bodyFatPct) || 0)),
              }
            : m,
        ),
      });
      return { ok: true };
    }

    if (action === 'assign_pt_package') {
      const memberId = Number(payload.memberId);
      const packageId = Number(payload.ptPackageId ?? payload.packageId);
      const trainerId = Number(payload.trainerId);
      const member = bundle.members.find((m) => m.id === memberId);
      const pkg = bundle.ptPackages.find((p) => p.id === packageId);
      const trainer = bundle.trainers.find((t) => t.id === trainerId && t.isActive);
      if (!member || !pkg || !trainer) {
        return { ok: false, error: 'Valid member, PT package, and active trainer are required.' };
      }
      if (getOngoingPtPurchase(member.id, bundle.ptPurchases)) {
        return {
          ok: false,
          error: 'This member already has an ongoing PT package. Update that package instead.',
        };
      }
      const startDate = nowIso.slice(0, 10);
      const gst = calculateGstInvoice({
        subtotalInr: pkg.priceInr,
        discountInr: 0,
        gstRate: tenant.gstRate,
      });
      const paidNowInput = Number(payload.paidNowInr ?? -1);
      const paidInr = paidNowInput >= 0 ? Math.min(gst.totalInr, Math.round(paidNowInput)) : gst.totalInr;
      const balanceDueInr = Math.max(0, gst.totalInr - paidInr);
      const invId = Math.max(0, ...bundle.invoices.map((i) => i.id)) + 1;
      const invNumber = formatInvoiceNumber(tenant.invoicePrefix, bundle.invoices.length + 1);
      const newPurchase = {
        id: Math.max(0, ...bundle.ptPurchases.map((p) => p.id)) + 1,
        tenantId: tenant.id,
        branchId: member.branchId,
        memberId: member.id,
        memberName: member.fullName,
        packageId: pkg.id,
        trainerId: trainer.id,
        trainerName: trainer.fullName,
        packageName: pkg.name,
        totalSessions: pkg.sessionsCount,
        remainingSessions: pkg.sessionsCount,
        validUntil: calculateMembershipEndDate(startDate, pkg.validityDays, 0),
        status: 'Active',
      };
      const newInv = {
        id: invId,
        tenantId: tenant.id,
        branchId: member.branchId,
        memberId: member.id,
        memberName: member.fullName,
        invoiceNumber: invNumber,
        description: `${pkg.name} (${pkg.sessionsCount} PT sessions · ${trainer.fullName})`,
        category: 'Personal Training',
        subtotalInr: pkg.priceInr,
        discountInr: 0,
        gstRate: tenant.gstRate,
        gstAmountInr: gst.gstAmountInr,
        totalInr: gst.totalInr,
        paidInr,
        balanceDueInr,
        status: balanceDueInr === 0 ? 'Paid' : paidInr > 0 ? 'Partial' : 'Unpaid',
        dueDate: startDate,
        issuedAt: nowIso,
      };
      const nextPayments =
        paidInr > 0
          ? [
              {
                id: Math.max(0, ...bundle.payments.map((p) => p.id)) + 1,
                tenantId: tenant.id,
                branchId: member.branchId,
                invoiceId: invId,
                memberId: member.id,
                amountInr: paidInr,
                paymentMode: String(payload.paymentMode ?? 'UPI'),
                referenceNo: `PT-${nowIso.replace(/\D/g, '').slice(-6)}`,
                type: 'Payment' as const,
                reason: `PT package: ${pkg.name}`,
                approvedBy: ROLE_META[role].label,
                recordedAt: nowIso,
              },
              ...bundle.payments,
            ]
          : bundle.payments;
      setBundle({
        ...bundle,
        members: bundle.members.map((m) =>
          m.id === member.id ? { ...m, assignedTrainerId: trainer.id } : m,
        ),
        ptPurchases: [newPurchase, ...bundle.ptPurchases],
        invoices: [newInv, ...bundle.invoices],
        payments: nextPayments,
      });
      return { ok: true };
    }

    if (action === 'update_ongoing_pt_package') {
      const purchaseId = Number(payload.purchaseId);
      const payloadMemberId = Number(payload.memberId);
      const ongoing = purchaseId
        ? bundle.ptPurchases.find((p) => p.id === purchaseId)
        : payloadMemberId
          ? getOngoingPtPurchase(payloadMemberId, bundle.ptPurchases)
          : undefined;
      if (!ongoing) {
        return { ok: false, error: 'No ongoing PT package found for this member.' };
      }
      const memberId = ongoing.memberId;
      const member = bundle.members.find((m) => m.id === memberId);
      if (!member) return { ok: false, error: 'Member not found.' };
      if (payload.cancel) {
        setBundle({
          ...bundle,
          ptPurchases: bundle.ptPurchases.map((p) =>
            p.id === ongoing.id ? { ...p, status: 'Cancelled' } : p,
          ),
          members: bundle.members.map((m) =>
            m.id === memberId ? { ...m, assignedTrainerId: null } : m,
          ),
        });
        return { ok: true };
      }
      const nextPkgId = Number(payload.ptPackageId ?? payload.packageId ?? ongoing.packageId);
      const pkg = bundle.ptPackages.find((p) => p.id === nextPkgId);
      const nextTrainerId = Number(payload.trainerId ?? ongoing.trainerId);
      const trainer = bundle.trainers.find((t) => t.id === nextTrainerId && t.isActive);
      if (!pkg || !trainer) {
        return { ok: false, error: 'Valid PT package and active trainer are required.' };
      }
      const totalSessions = Math.max(1, Math.round(Number(payload.totalSessions ?? ongoing.totalSessions)));
      const remainingSessions = Math.max(
        0,
        Math.min(totalSessions, Math.round(Number(payload.remainingSessions ?? ongoing.remainingSessions))),
      );
      const validUntil = String(payload.validUntil ?? ongoing.validUntil).trim() || ongoing.validUntil;
      const nextStatus = remainingSessions === 0 ? 'Exhausted' : 'Active';
      setBundle({
        ...bundle,
        ptPurchases: bundle.ptPurchases.map((p) =>
          p.id === ongoing.id
            ? {
                ...p,
                packageId: pkg.id,
                packageName: pkg.name,
                trainerId: trainer.id,
                trainerName: trainer.fullName,
                totalSessions,
                remainingSessions,
                validUntil,
                status: nextStatus,
              }
            : p,
        ),
        members: bundle.members.map((m) =>
          m.id === memberId
            ? { ...m, assignedTrainerId: nextStatus === 'Active' ? trainer.id : null }
            : m,
        ),
      });
      return { ok: true };
    }

    if (action === 'reset_member_password') {
      const memberId = Number(payload.memberId);
      const newPassword = String(payload.newPassword ?? '');
      const target = bundle.members.find((m) => m.id === memberId);
      if (!target) return { ok: false, error: 'Member not found.' };
      const check = canResetMemberPassword({
        actorRole: role,
        actorBranchId:
          ROLE_META[role].isBranchLocked && selectedBranchId !== 'all' ? selectedBranchId : null,
        targetMemberBranchId: target.branchId,
      });
      if (!check.ok) return { ok: false, error: check.error };
      if (newPassword.length < 8) {
        return { ok: false, error: 'New password must be at least 8 characters long.' };
      }
      return {
        ok: true,
        warning: 'Preview mode: sign in with a live account to save the password reset in Neon DB.',
      };
    }

    if (action === 'freeze_or_renew_member') {
      const memberId = Number(payload.memberId);
      const target = bundle.members.find((m) => m.id === memberId);
      if (!target) return { ok: false, error: 'Member not found.' };
      if (target.status === 'Pending Approval') {
        return {
          ok: false,
          error: 'Pending Approval members must be approved by a Branch Manager or Admin before freezing or renewing.',
        };
      }
      const mode = String(payload.mode ?? 'freeze');
      const days = Math.max(1, Number(payload.days ?? 14));
      setBundle({
        ...bundle,
        members: bundle.members.map((m) =>
          m.id === memberId
            ? {
                ...m,
                status: mode === 'freeze' ? 'Frozen' : 'Active',
                endDate: calculateMembershipEndDate(m.endDate, days, 0),
                frozenDays: mode === 'freeze' ? m.frozenDays + days : m.frozenDays,
              }
            : m,
        ),
      });
      return { ok: true };
    }

    if (action === 'check_in') {
      const memberId = Number(payload.memberId);
      const branchId = Number(payload.branchId);
      const method = String(payload.method ?? 'QR');
      const overrideReason = String(payload.overrideReason ?? '').trim();
      const member = bundle.members.find((m) => m.id === memberId);
      if (!member) return { ok: false, error: 'Member not found.' };
      const dues = bundle.invoices
        .filter((i) => i.memberId === member.id)
        .reduce((s, i) => s + i.balanceDueInr, 0);
      const check = evaluateCheckInEligibility({
        memberStatus: member.status,
        balanceDueInr: dues,
        overrideReason,
        canOverride: ROLE_META[role].canOverrideCheckIn,
      });
      if (!check.allowed) return { ok: false, error: check.reason };
      const targetBranchId = branchId || member.branchId;
      const homeBranchName =
        bundle.branches.find((b) => b.id === member.branchId)?.name ?? 'Home branch';
      const checkInBranchName =
        bundle.branches.find((b) => b.id === targetBranchId)?.name ?? homeBranchName;
      const crossBranch = evaluateCrossBranchCheckIn({
        memberHomeBranchId: member.branchId,
        memberHomeBranchName: homeBranchName,
        checkInBranchId: targetBranchId,
        checkInBranchName,
      });
      const combinedWarning = [check.warning, crossBranch.visitingNotice]
        .filter(Boolean)
        .join(' · ');
      const nextId = Math.max(0, ...bundle.attendance.map((a) => a.id)) + 1;
      setBundle({
        ...bundle,
        attendance: [
          {
            id: nextId,
            tenantId: tenant.id,
            branchId: targetBranchId,
            memberId: member.id,
            memberCode: member.memberCode,
            memberName: member.fullName,
            checkInAt: nowIso,
            checkOutAt: null,
            method,
            overrideReason,
            statusWarning: combinedWarning,
            isStaff: false,
          },
          ...bundle.attendance,
        ],
      });
      return { ok: true, warning: combinedWarning };
    }

    if (action === 'check_out') {
      const attendanceId = Number(payload.attendanceId);
      setBundle({
        ...bundle,
        attendance: bundle.attendance.map((a) =>
          a.id === attendanceId ? { ...a, checkOutAt: nowIso } : a,
        ),
      });
      return { ok: true };
    }

    if (action === 'record_payment') {
      const invoiceId = Number(payload.invoiceId);
      const amountInr = Number(payload.amountInr);
      const paymentMode = String(payload.paymentMode ?? 'UPI');
      const type = String(payload.type ?? 'Payment') as 'Payment' | 'Refund' | 'Waiver';
      const reason = String(payload.reason ?? '').trim();
      const inv = bundle.invoices.find((i) => i.id === invoiceId);
      if (!inv) return { ok: false, error: 'Invoice not found.' };

      const calc = applyPaymentOrRefund({
        totalInr: inv.totalInr,
        currentPaidInr: inv.paidInr,
        amountInr,
        type,
        refundApprovalLimitInr: 2000,
        isAdmin: ROLE_META[role].canApproveHighRefund,
      });
      if (!calc.ok) return { ok: false, error: calc.error };

      const nextPayId = Math.max(0, ...bundle.payments.map((p) => p.id)) + 1;
      setBundle({
        ...bundle,
        invoices: bundle.invoices.map((i) =>
          i.id === inv.id
            ? { ...i, paidInr: calc.paidInr, balanceDueInr: calc.balanceDueInr, status: calc.status }
            : i,
        ),
        payments: [
          {
            id: nextPayId,
            tenantId: tenant.id,
            branchId: inv.branchId,
            invoiceId: inv.id,
            memberId: inv.memberId,
            amountInr: Math.round(amountInr),
            paymentMode,
            referenceNo: `${type.slice(0, 3).toUpperCase()}-${nowIso.replace(/\D/g, '').slice(-6)}`,
            type,
            reason: reason || `${type} recorded`,
            approvedBy: ROLE_META[role].label,
            recordedAt: nowIso,
          },
          ...bundle.payments,
        ],
      });
      return { ok: true };
    }

    if (action === 'schedule_pt_session') {
      const memberId = Number(payload.memberId);
      const trainerId = Number(payload.trainerId);
      const branchId = Number(payload.branchId);
      const purchaseId = payload.purchaseId ? Number(payload.purchaseId) : null;
      const sessionType = String(payload.sessionType ?? 'PT');
      const mode = String(payload.mode ?? 'In-Person');
      const scheduledDate = String(payload.scheduledDate ?? '');
      const startTime = String(payload.startTime ?? '');
      const endTime = String(payload.endTime ?? '');
      const notes = String(payload.notes ?? '');

      if (
        sessionType === 'Consultation' &&
        !isConsultationModuleEnabled(tenant.modulesJson)
      ) {
        return { ok: false, error: 'Consultations module is disabled for this gym.' };
      }

      if (
        hasBookingConflict(bundle.ptSessions, {
          trainerId,
          scheduledDate,
          startTime,
          endTime,
        })
      ) {
        return { ok: false, error: 'Booking conflict detected for this trainer slot.' };
      }

      const member = bundle.members.find((m) => m.id === memberId);
      const trainer = bundle.trainers.find((t) => t.id === trainerId);
      if (!member || !trainer) return { ok: false, error: 'Member and specialist required.' };

      const pairCheck = canSchedulePtSessionForPair({
        actorRole: role,
        actorTrainerId: role === 'trainer' ? (coachProfile?.id ?? null) : null,
        requestedTrainerId: trainer.id,
        member,
        memberPurchases: bundle.ptPurchases.filter((p) => p.memberId === member.id),
        sessionType,
      });
      if (!pairCheck.ok) return { ok: false, error: pairCheck.error };

      const nextId = Math.max(0, ...bundle.ptSessions.map((s) => s.id)) + 1;
      setBundle({
        ...bundle,
        ptSessions: [
          {
            id: nextId,
            tenantId: tenant.id,
            branchId: branchId || member.branchId,
            purchaseId,
            memberId: member.id,
            memberName: member.fullName,
            trainerId: trainer.id,
            trainerName: trainer.fullName,
            sessionType,
            mode,
            scheduledDate,
            startTime,
            endTime,
            status: 'Scheduled',
            notes,
            workoutSummary: sessionType === 'PT' ? 'Personal Coaching' : 'Wellness Care',
          },
          ...bundle.ptSessions,
        ],
      });
      return { ok: true };
    }

    if (action === 'log_pt_session') {
      const memberId = Number(payload.memberId);
      const trainerId = Number(payload.trainerId);
      const branchId = Number(payload.branchId);
      const purchaseId = payload.purchaseId ? Number(payload.purchaseId) : null;
      const scheduledDate = String(payload.scheduledDate ?? nowIso.slice(0, 10));
      const status: 'Completed' = 'Completed';
      const workoutSummary = String(payload.workoutSummary ?? 'Personal Training').trim() || 'Personal Training';
      const notes = String(payload.notes ?? '').trim();

      const member = bundle.members.find((m) => m.id === memberId);
      const trainer = bundle.trainers.find((t) => t.id === trainerId);
      if (!member || !trainer) return { ok: false, error: 'Member and trainer required.' };

      const pairCheck = canSchedulePtSessionForPair({
        actorRole: role,
        actorTrainerId: role === 'trainer' ? (coachProfile?.id ?? null) : null,
        requestedTrainerId: trainer.id,
        member,
        memberPurchases: bundle.ptPurchases.filter((p) => p.memberId === member.id),
        sessionType: 'PT',
      });
      if (!pairCheck.ok) return { ok: false, error: pairCheck.error };

      const targetPurchase =
        (purchaseId ? bundle.ptPurchases.find((p) => p.id === purchaseId) : undefined) ??
        bundle.ptPurchases.find((p) => p.memberId === member.id && p.remainingSessions > 0);
      const nextPurchases = targetPurchase
        ? bundle.ptPurchases.map((p) => {
            if (p.id !== targetPurchase.id) return p;
            const nextRemaining = deductPtSession(p.remainingSessions, 'Scheduled', status);
            return {
              ...p,
              remainingSessions: nextRemaining,
              status: nextRemaining === 0 ? 'Exhausted' : p.status,
            };
          })
        : bundle.ptPurchases;

      const nextId = Math.max(0, ...bundle.ptSessions.map((s) => s.id)) + 1;
      setBundle({
        ...bundle,
        ptPurchases: nextPurchases,
        ptSessions: [
          {
            id: nextId,
            tenantId: tenant.id,
            branchId: role === 'trainer' ? trainer.branchId : branchId || member.branchId,
            purchaseId: targetPurchase?.id ?? null,
            memberId: member.id,
            memberName: member.fullName,
            trainerId: trainer.id,
            trainerName: trainer.fullName,
            sessionType: 'PT',
            mode: 'In-Person',
            scheduledDate,
            startTime: nowIso.slice(11, 16) || '09:00',
            endTime: nowIso.slice(11, 16) || '10:00',
            status,
            notes,
            workoutSummary,
          },
          ...bundle.ptSessions,
        ],
      });
      return { ok: true };
    }

    if (action === 'update_pt_status') {
      const sessionId = Number(payload.sessionId);
      const nextStatus = String(payload.status) as
        | 'Scheduled'
        | 'Completed'
        | 'Missed'
        | 'Cancelled';
      const target = bundle.ptSessions.find((s) => s.id === sessionId);
      if (!target) return { ok: false, error: 'Session not found.' };

      setBundle({
        ...bundle,
        ptSessions: bundle.ptSessions.map((s) =>
          s.id === sessionId ? { ...s, status: nextStatus } : s,
        ),
        ptPurchases: bundle.ptPurchases.map((p) =>
          target.purchaseId && p.id === target.purchaseId
            ? {
                ...p,
                remainingSessions: deductPtSession(p.remainingSessions, target.status, nextStatus),
              }
            : p,
        ),
      });
      return { ok: true };
    }

    if (action === 'create_branch') {
      const nextId = Math.max(0, ...bundle.branches.map((b) => b.id)) + 1;
      setBundle({
        ...bundle,
        branches: [
          ...bundle.branches,
          {
            id: nextId,
            tenantId: tenant.id,
            code: String(payload.code ?? 'BLR-NEW').toUpperCase(),
            name: String(payload.name ?? 'New Studio'),
            address: String(payload.address ?? ''),
            city: String(payload.city ?? 'Bengaluru'),
            phone: String(payload.phone ?? '+91 80 4128 9500'),
            timings: String(payload.timings ?? '06:00 AM – 10:00 PM'),
            holidays: '26 Jan, 15 Aug, Diwali',
            capacity: Number(payload.capacity ?? 75),
            status: 'Open',
          },
        ],
      });
      return { ok: true };
    }

    if (action === 'delete_branch') {
      const branchId = Number(payload.branchId);
      const decision = evaluateBranchDeletion({
        actorRole: role,
        totalBranchesInTenant: bundle.branches.filter((b) => b.tenantId === tenant.id).length,
        linkedMembersCount: bundle.members.filter((m) => m.branchId === branchId).length,
        linkedTrainersCount: bundle.trainers.filter((t) => t.branchId === branchId).length,
        linkedUsersCount: (bundle.users ?? []).filter((u) => u.branchId === branchId).length,
        linkedInvoicesCount: bundle.invoices.filter((i) => i.branchId === branchId).length,
        linkedAttendanceCount: bundle.attendance.filter((a) => a.branchId === branchId).length,
        linkedPtSessionsCount: bundle.ptSessions.filter((s) => s.branchId === branchId).length,
        linkedLeadsCount: bundle.leads.filter((l) => l.branchId === branchId).length,
        linkedPurchasesCount: bundle.ptPurchases.filter((p) => p.branchId === branchId).length,
        linkedAssessmentsCount: bundle.assessments.filter((a) => a.branchId === branchId).length,
      });
      if (!decision.ok) return { ok: false, error: decision.error };
      setBundle({
        ...bundle,
        branches: bundle.branches.filter((b) => b.id !== branchId),
      });
      return { ok: true };
    }

    if (action === 'create_plan') {
      if (!ROLE_META[role].canManagePlans) {
        return { ok: false, error: 'Only Admin or Super Admin can add membership plans.' };
      }
      const name = String(payload.name ?? '').trim();
      const priceInr = Math.max(0, Math.round(Number(payload.priceInr ?? 0)));
      if (!name || priceInr <= 0) {
        return { ok: false, error: 'Plan name and a positive price (INR) are required.' };
      }
      const nextId = Math.max(0, ...bundle.plans.map((p) => p.id)) + 1;
      setBundle({
        ...bundle,
        plans: [
          ...bundle.plans,
          {
            id: nextId,
            tenantId: tenant.id,
            name,
            planType: String(payload.planType ?? 'Standard'),
            durationDays: Math.max(1, Math.round(Number(payload.durationDays ?? 30))),
            priceInr,
            joiningFeeInr: Math.max(0, Math.round(Number(payload.joiningFeeInr ?? 0))),
            taxRate: Math.min(28, Math.max(0, Math.round(Number(payload.taxRate ?? 18)))),
            branchScope: String(payload.branchScope ?? 'All Branches'),
            accessRules: String(payload.accessRules ?? 'Full floor access · 05:30–22:30'),
            addons: String(payload.addons ?? ''),
            isActive: payload.isActive === undefined ? true : Boolean(payload.isActive),
          },
        ],
      });
      return { ok: true };
    }

    if (action === 'toggle_plan_status') {
      if (!ROLE_META[role].canManagePlans) {
        return { ok: false, error: 'Only Admin or Super Admin can update membership plans.' };
      }
      const planId = Number(payload.planId);
      const isActive = Boolean(payload.isActive);
      setBundle({
        ...bundle,
        plans: bundle.plans.map((p) => (p.id === planId ? { ...p, isActive } : p)),
      });
      return { ok: true };
    }

    if (action === 'delete_plan') {
      if (!ROLE_META[role].canManagePlans) {
        return { ok: false, error: 'Only Admin or Super Admin can delete membership plans.' };
      }
      const planId = Number(payload.planId);
      const linked = bundle.members.filter((m) => m.planId === planId).length;
      if (linked > 0) {
        return {
          ok: false,
          error: `Cannot delete plan while ${linked} member(s) are assigned to it. Archive it instead.`,
        };
      }
      setBundle({
        ...bundle,
        plans: bundle.plans.filter((p) => p.id !== planId),
      });
      return { ok: true };
    }

    if (action === 'create_pt_package') {
      if (!ROLE_META[role].canManagePlans) {
        return { ok: false, error: 'Only Admin or Super Admin can create PT packages.' };
      }
      const name = String(payload.name ?? '').trim();
      const sessionsCount = Math.max(1, Math.round(Number(payload.sessionsCount ?? 0)));
      const validityDays = Math.max(1, Math.round(Number(payload.validityDays ?? 30)));
      const priceInr = Math.max(0, Math.round(Number(payload.priceInr ?? 0)));
      const requestedTrainerId = payload.trainerId ? Number(payload.trainerId) : null;
      if (!name || priceInr <= 0 || sessionsCount <= 0) {
        return {
          ok: false,
          error: 'Package name, session count, and a positive price (INR) are required.',
        };
      }
      const matchedTrainer = requestedTrainerId
        ? bundle.trainers.find((t) => t.id === requestedTrainerId) ?? null
        : null;
      const nextId = Math.max(0, ...bundle.ptPackages.map((p) => p.id)) + 1;
      setBundle({
        ...bundle,
        ptPackages: [
          ...bundle.ptPackages,
          {
            id: nextId,
            tenantId: tenant.id,
            name,
            sessionsCount,
            validityDays,
            priceInr,
            trainerId: matchedTrainer?.id ?? null,
            trainerName: matchedTrainer?.fullName ?? 'Any Certified Coach',
            isGeneric: !matchedTrainer,
          },
        ],
      });
      return { ok: true };
    }

    if (action === 'delete_pt_package') {
      if (!ROLE_META[role].canManagePlans) {
        return { ok: false, error: 'Only Admin or Super Admin can delete PT packages.' };
      }
      const ptPackageId = Number(payload.ptPackageId ?? payload.packageId);
      const linked = bundle.ptPurchases.filter((p) => p.packageId === ptPackageId).length;
      if (linked > 0) {
        return {
          ok: false,
          error: `Cannot delete PT package while ${linked} member enrollment(s) reference it.`,
        };
      }
      setBundle({
        ...bundle,
        ptPackages: bundle.ptPackages.filter((p) => p.id !== ptPackageId),
      });
      return { ok: true };
    }

    if (action === 'onboard_trainer') {
      const requestedBranchId = Number(payload.branchId);
      const actorBranch =
        ROLE_META[role].isBranchLocked && selectedBranchId !== 'all' ? selectedBranchId : null;
      const decision = resolveStaffOnboardingDecision({
        actorRole: role,
        actorBranchId: actorBranch,
        requestedBranchId,
        requestedActive: payload.isActive === undefined ? true : Boolean(payload.isActive),
      });
      if (!decision.ok) return { ok: false, error: decision.error };
      const fullName = String(payload.fullName ?? '').trim();
      const speciality = String(payload.speciality ?? '').trim();
      if (!fullName || !speciality) {
        return { ok: false, error: 'Full name and speciality are required.' };
      }
      const roleTypeRaw = String(payload.roleType ?? 'Trainer');
      const roleType =
        roleTypeRaw === 'Consultant' && isConsultationModuleEnabled(tenant.modulesJson)
          ? 'Consultant'
          : 'Trainer';
      const nextId = Math.max(0, ...bundle.trainers.map((t) => t.id)) + 1;
      setBundle({
        ...bundle,
        trainers: [
          ...bundle.trainers,
          {
            id: nextId,
            tenantId: tenant.id,
            branchId: decision.branchId,
            fullName,
            roleType,
            speciality,
            certifications: String(payload.certifications ?? '').trim() || 'Certified Specialist',
            bio: String(payload.bio ?? '').trim(),
            availability:
              String(payload.availability ?? 'Mon–Sat · 06:00–11:00').trim(),
            consultationFeeInr: Math.max(0, Math.round(Number(payload.consultationFeeInr ?? 1200))),
            salaryInr: Math.max(0, Math.round(Number(payload.salaryInr ?? 0))),
            commissionPct: decision.canSetCommission
              ? Math.min(80, Math.max(0, Math.round(Number(payload.commissionPct ?? 30))))
              : 0,
            assignedMembersCount: 0,
            sessionsDelivered: 0,
            retentionPct: 100,
            isActive: decision.isActive,
          },
        ],
      });
      return {
        ok: true,
        warning: decision.isActive
          ? ''
          : 'Application submitted as Pending Activation. A Branch Manager or Admin must activate this profile before bookings open.',
      };
    }

    if (action === 'update_trainer') {
      if (!canDeleteTrainerRole(role)) {
        return {
          ok: false,
          error: 'Only Branch Manager, Admin, or Super Admin can update trainers.',
        };
      }
      const trainerId = Number(payload.trainerId);
      const fullName = String(payload.fullName ?? '').trim();
      const speciality = String(payload.speciality ?? '').trim();
      if (!fullName || !speciality) {
        return { ok: false, error: 'Full name and speciality are required.' };
      }
      const roleType =
        String(payload.roleType ?? 'Trainer') === 'Consultant' &&
        isConsultationModuleEnabled(tenant.modulesJson)
          ? 'Consultant'
          : 'Trainer';
      setBundle({
        ...bundle,
        trainers: bundle.trainers.map((t) =>
          t.id === trainerId
            ? {
                ...t,
                fullName,
                roleType,
                branchId: Number(payload.branchId || t.branchId),
                speciality,
                certifications:
                  String(payload.certifications ?? '').trim() || t.certifications,
                availability:
                  String(payload.availability ?? t.availability).trim(),
                consultationFeeInr: Math.max(
                  0,
                  Math.round(Number(payload.consultationFeeInr ?? t.consultationFeeInr)),
                ),
                salaryInr: Math.max(
                  0,
                  Math.round(Number(payload.salaryInr ?? t.salaryInr ?? 0)),
                ),
                commissionPct: Math.min(
                  80,
                  Math.max(0, Math.round(Number(payload.commissionPct ?? t.commissionPct))),
                ),
                bio: String(payload.bio ?? t.bio).trim(),
              }
            : t,
        ),
      });
      return { ok: true };
    }

    if (action === 'delete_trainer') {
      if (!canDeleteTrainerRole(role)) {
        return {
          ok: false,
          error: 'Only Branch Manager, Admin, or Super Admin can delete trainers.',
        };
      }
      const trainerId = Number(payload.trainerId);
      const target = bundle.trainers.find((t) => t.id === trainerId);
      if (!target) return { ok: false, error: 'Trainer not found.' };
      const hasActivePt = bundle.ptPurchases.some(
        (p) => p.trainerId === trainerId && p.status === 'Active',
      );
      if (hasActivePt) {
        return {
          ok: false,
          error: `Cannot delete ${target.fullName} while active PT packages are assigned. Deactivate instead.`,
        };
      }
      const hasHistory =
        bundle.ptPurchases.some((p) => p.trainerId === trainerId) ||
        bundle.ptSessions.some((s) => s.trainerId === trainerId);
      if (hasHistory) {
        return {
          ok: false,
          error: `${target.fullName} has historical PT records. Deactivate instead to preserve audit history.`,
        };
      }
      setBundle({
        ...bundle,
        trainers: bundle.trainers.filter((t) => t.id !== trainerId),
        members: bundle.members.map((m) =>
          m.assignedTrainerId === trainerId ? { ...m, assignedTrainerId: null } : m,
        ),
        ptPackages: bundle.ptPackages.map((p) =>
          p.trainerId === trainerId ? { ...p, trainerId: null } : p,
        ),
        salaryPayments: (bundle.salaryPayments ?? []).filter((p) => p.trainerId !== trainerId),
      });
      return { ok: true };
    }

    if (action === 'update_trainer_salary') {
      if (!canDeleteTrainerRole(role)) {
        return {
          ok: false,
          error: 'Only Branch Manager, Admin, or Super Admin can update salary.',
        };
      }
      const trainerId = Number(payload.trainerId);
      const salaryInr = Math.max(0, Math.round(Number(payload.salaryInr ?? 0)));
      setBundle({
        ...bundle,
        trainers: bundle.trainers.map((t) =>
          t.id === trainerId ? { ...t, salaryInr } : t,
        ),
      });
      return { ok: true };
    }

    if (action === 'record_salary_payment') {
      if (!canDeleteTrainerRole(role)) {
        return {
          ok: false,
          error: 'Only Branch Manager, Admin, or Super Admin can record salary payouts.',
        };
      }
      const trainerId = Number(payload.trainerId);
      const amountInr = Math.round(Number(payload.amountInr ?? 0));
      const monthLabel = String(payload.monthLabel ?? '').trim();
      const target = bundle.trainers.find((t) => t.id === trainerId);
      if (!target) return { ok: false, error: 'Trainer not found.' };
      if (amountInr <= 0) return { ok: false, error: 'Salary amount must be greater than zero.' };
      const existingPays = bundle.salaryPayments ?? [];
      const nextPayId = Math.max(0, ...existingPays.map((p) => p.id)) + 1;
      setBundle({
        ...bundle,
        salaryPayments: [
          {
            id: nextPayId,
            tenantId: tenant.id,
            branchId: target.branchId,
            trainerId: target.id,
            trainerName: target.fullName,
            monthLabel,
            amountInr,
            paymentMode: String(payload.paymentMode ?? 'Bank Transfer'),
            referenceNo: `SAL-${nowIso.replace(/\D/g, '').slice(-6)}`,
            notes: String(payload.notes ?? '').trim(),
            paidBy: ROLE_META[role].label,
            paidAt: nowIso,
          },
          ...existingPays,
        ],
      });
      return { ok: true };
    }

    if (action === 'staff_shift_action') {
      const shiftAction = String(payload.shiftAction ?? '');
      const branchId = Number(payload.branchId || bundle.branches[0]?.id || 1);
      const branch = bundle.branches.find((b) => b.id === branchId);
      const staffEmail = `${role}@indusfitclub.com`;
      const staffName = String(payload.staffName || ROLE_META[role].label);
      const shifts = bundle.staffShifts ?? [];
      const openIdx = shifts.findIndex(
        (s) => s.staffEmail.toLowerCase() === staffEmail.toLowerCase() && !s.checkOutAt,
      );
      if (shiftAction === 'check_in') {
        if (openIdx !== -1) return { ok: false, error: 'You are already checked in.' };
        const nextShiftId = Math.max(0, ...shifts.map((s) => s.id)) + 1;
        setBundle({
          ...bundle,
          staffShifts: [
            {
              id: nextShiftId,
              tenantId: tenant.id,
              branchId,
              staffEmail,
              staffName,
              staffRole: role,
              shiftDate: toIstDateKey(nowIso),
              qrToken: buildStaffQrToken(role, staffEmail, branch?.code ?? 'MAIN'),
              status: 'Working',
              checkInAt: nowIso,
              checkOutAt: null,
              breaksJson: '[]',
            },
            ...shifts,
          ],
        });
        return { ok: true };
      }
      if (openIdx === -1) {
        return { ok: false, error: 'No active shift found. Please check in first.' };
      }
      const openShift = shifts[openIdx];
      const breaks = parseShiftBreaks(openShift.breaksJson);
      let nextStatus = openShift.status;
      let nextCheckOut: string | null = openShift.checkOutAt;
      if (shiftAction === 'break_start') {
        if (openShift.status === 'On Break') return { ok: false, error: 'Already on a break.' };
        breaks.push({ startAt: nowIso, endAt: null });
        nextStatus = 'On Break';
      } else if (shiftAction === 'break_end') {
        if (openShift.status !== 'On Break') return { ok: false, error: 'Not currently on a break.' };
        const lastOpen = [...breaks].reverse().find((b) => !b.endAt);
        if (lastOpen) lastOpen.endAt = nowIso;
        nextStatus = 'Working';
      } else if (shiftAction === 'check_out') {
        const lastOpen = [...breaks].reverse().find((b) => !b.endAt);
        if (lastOpen) lastOpen.endAt = nowIso;
        nextStatus = 'Checked Out';
        nextCheckOut = nowIso;
      }
      setBundle({
        ...bundle,
        staffShifts: shifts.map((s, idx) =>
          idx === openIdx
            ? { ...s, status: nextStatus, checkOutAt: nextCheckOut, breaksJson: JSON.stringify(breaks) }
            : s,
        ),
      });
      return { ok: true };
    }

    if (action === 'set_trainer_active') {
      if (!ROLE_META[role].canActivateStaff) {
        return {
          ok: false,
          error: 'Only Branch Manager, Admin, or Super Admin can activate or deactivate trainers/consultants.',
        };
      }
      const trainerId = Number(payload.trainerId);
      const isActive = Boolean(payload.isActive);
      setBundle({
        ...bundle,
        trainers: bundle.trainers.map((t) => (t.id === trainerId ? { ...t, isActive } : t)),
      });
      return { ok: true };
    }

    if (action === 'update_website_cms') {
      setBundle({
        ...bundle,
        tenants: bundle.tenants.map((t) =>
          t.id === tenant.id
            ? {
                ...t,
                websiteHeroTitle: String(payload.websiteHeroTitle ?? t.websiteHeroTitle),
                websiteHeroSubtitle: String(payload.websiteHeroSubtitle ?? t.websiteHeroSubtitle),
                websiteOfferBanner: String(payload.websiteOfferBanner ?? t.websiteOfferBanner),
              }
            : t,
        ),
      });
      return { ok: true };
    }

    if (action === 'create_tenant') {
      const nextId = Math.max(0, ...bundle.tenants.map((t) => t.id)) + 1;
      const name = String(payload.name ?? 'New Gym');
      const domain = String(payload.domain ?? 'newgym.indusfitclub.com');
      const newTenant = {
        id: nextId,
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        name,
        domain,
        gstNumber: String(payload.gstNumber ?? '29AABCF1122K1Z3'),
        gstRate: 18,
        invoicePrefix: `${name.slice(0, 3).toUpperCase()}/26-27`,
        currency: 'INR',
        timezone: 'Asia/Kolkata',
        status: 'Active',
        planTier: 'Franchise Pro',
        modulesJson: '{}',
        websiteHeroTitle: `${name} — Athletic Training Studio`,
        websiteHeroSubtitle: `Powered by indusfitclub multi-tenant software.`,
        websiteOfferBanner: 'Founding memberships open.',
      };
      setBundle({
        ...bundle,
        tenants: [...bundle.tenants, newTenant],
      });
      return { ok: true };
    }

    if (action === 'toggle_tenant_status') {
      const targetId = Number(payload.targetTenantId);
      const nextStatus = String(payload.status ?? 'Active');
      setBundle({
        ...bundle,
        tenants: bundle.tenants.map((t) =>
          t.id === targetId ? { ...t, status: nextStatus } : t,
        ),
      });
      return { ok: true };
    }

    if (action === 'toggle_tenant_module') {
      const targetId = Number(payload.targetTenantId);
      const moduleKey = String(payload.moduleKey ?? 'consultations');
      const enabled = Boolean(payload.enabled);
      setBundle({
        ...bundle,
        tenants: bundle.tenants.map((t) =>
          t.id === targetId
            ? { ...t, modulesJson: toggleTenantModuleJson(t.modulesJson, moduleKey, enabled) }
            : t,
        ),
      });
      if (targetId === bundle.activeTenantId && moduleKey === 'consultations' && !enabled && activeSection === 'consultations') {
        setActiveSection(ROLE_META[role].allowedSections[0] ?? 'overview');
      }
      return { ok: true };
    }

    if (action === 'save_assessment_draft' || action === 'submit_assessment') {
      const isSubmit = action === 'submit_assessment';
      const memberId = Number(payload.memberId);
      const assessmentType = String(payload.assessmentType ?? 'PARQ');
      const assessmentDate = String(payload.assessmentDate ?? nowIso.slice(0, 10));
      const formData = (payload.formData ?? {}) as Record<string, unknown>;
      const member = bundle.members.find((m) => m.id === memberId);
      if (!member) return { ok: false, error: 'Member not found.' };
      const access = canFillAssessmentForm({
        actorRole: role,
        actorTrainerId: role === 'trainer' ? (coachProfile?.id ?? null) : null,
        assessmentType,
        member,
        memberPurchases: bundle.ptPurchases.filter((p) => p.memberId === member.id),
      });
      if (!access.ok) {
        return { ok: false, error: access.error ?? 'Not permitted to fill this form.' };
      }

      const existing = bundle.assessments.filter(
        (a) => a.memberId === member.id && a.assessmentType === assessmentType,
      );
      const nextVersion = (existing[0]?.version ?? 0) + 1;
      const nextId = Math.max(0, ...bundle.assessments.map((a) => a.id)) + 1;

      let status = isSubmit ? 'Under Review' : 'In Progress';
      let clearance = 'Pending';
      let flagged = false;
      let parqAns: {
        q1HeartCondition: boolean;
        q2ChestPainActivity: boolean;
        q3ChestPainRest: boolean;
        q4DizzinessBalance: boolean;
        q5BoneJoint: boolean;
        q6PrescriptionDrugs: boolean;
        q7OtherReason: boolean;
      } | null = null;

      if (assessmentType === 'PARQ') {
        const raw = (formData.answers ?? {}) as Record<string, unknown>;
        parqAns = {
          q1HeartCondition: Boolean(raw.q1HeartCondition),
          q2ChestPainActivity: Boolean(raw.q2ChestPainActivity),
          q3ChestPainRest: Boolean(raw.q3ChestPainRest),
          q4DizzinessBalance: Boolean(raw.q4DizzinessBalance),
          q5BoneJoint: Boolean(raw.q5BoneJoint),
          q6PrescriptionDrugs: Boolean(raw.q6PrescriptionDrugs),
          q7OtherReason: Boolean(raw.q7OtherReason),
        };
        const ev = evaluateParqSubmission(parqAns);
        flagged = ev.flaggedForReview;
        if (isSubmit) {
          status = ev.status;
          clearance = ev.medicalClearanceStatus;
        } else if (ev.flaggedForReview) {
          clearance = 'Requires Medical Clearance';
        }
      }

      const newRec = {
        id: nextId,
        tenantId: tenant.id,
        branchId: member.branchId,
        memberId: member.id,
        trainerId: member.assignedTrainerId,
        assessmentType,
        version: nextVersion,
        assessmentDate,
        nextReassessmentDate: calculateNextReassessmentDate(
          assessmentDate,
          assessmentType === 'PARQ' ? 365 : 90,
        ),
        status,
        medicalClearanceStatus: clearance,
        flaggedForReview: flagged,
        payloadJson: JSON.stringify(formData),
        clientSignature: String(payload.clientSignature ?? ''),
        clientSignedAt: isSubmit ? assessmentDate : '',
        witnessSignature: String(payload.witnessSignature ?? ''),
        consentAccepted: Boolean(payload.consentAccepted),
        trainerSignature: '',
        trainerSignedAt: '',
        trainerNotes: '',
        notes: String(payload.notes ?? ''),
        submittedAt: isSubmit ? nowIso : null,
        reviewedBy: '',
        reviewedAt: null,
        createdByEmail: `${role}@indusfitclub.com`,
        createdByRole: role,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const nextParqResponses =
        isSubmit && assessmentType === 'PARQ' && parqAns
          ? [
              {
                id: Math.max(0, ...bundle.parqResponses.map((r) => r.id)) + 1,
                assessmentId: newRec.id,
                tenantId: tenant.id,
                memberId: member.id,
                ...parqAns,
                followupQuestionNumbers: String(formData.followupQuestionNumbers ?? ''),
                followupExplanation: String(formData.followupExplanation ?? ''),
                furtherMedicalEvaluationRequired:
                  Boolean(formData.furtherMedicalEvaluationRequired) || flagged,
                originalAnswersJson: JSON.stringify(parqAns),
                createdAt: nowIso,
              },
              ...bundle.parqResponses,
            ]
          : bundle.parqResponses;

      setBundle({
        ...bundle,
        assessments: [newRec, ...bundle.assessments],
        parqResponses: nextParqResponses,
      });
      return { ok: true };
    }

    if (action === 'review_parq_assessment') {
      const assessmentId = Number(payload.assessmentId);
      const nextStatus = String(payload.status ?? 'Reviewed');
      const clearance = String(payload.medicalClearanceStatus ?? 'Cleared');
      const reviewNotes = String(payload.reviewNotes ?? '').trim();
      const target = bundle.assessments.find((a) => a.id === assessmentId);
      if (!target) return { ok: false, error: 'Assessment record not found.' };
      const newRev = {
        id: Math.max(0, ...bundle.parqReviews.map((r) => r.id)) + 1,
        assessmentId: target.id,
        tenantId: tenant.id,
        memberId: target.memberId,
        reviewerEmail: `${role}@indusfitclub.com`,
        reviewerRole: role,
        previousStatus: target.status,
        nextStatus,
        medicalClearanceStatus: clearance,
        reviewNotes,
        trainerVerificationSignature: String(payload.trainerSignature ?? ROLE_META[role].label),
        createdAt: nowIso,
      };
      setBundle({
        ...bundle,
        assessments: bundle.assessments.map((a) =>
          a.id === target.id
            ? {
                ...a,
                status: nextStatus,
                medicalClearanceStatus: clearance,
                trainerNotes: reviewNotes,
                trainerSignature: newRev.trainerVerificationSignature,
                trainerSignedAt: nowIso.slice(0, 10),
                reviewedBy: newRev.reviewerEmail,
                reviewedAt: nowIso,
              }
            : a,
        ),
        parqReviews: [newRev, ...bundle.parqReviews],
      });
      return { ok: true };
    }

    if (action === 'save_trainer_observation') {
      const assessmentId = Number(payload.assessmentId);
      const trainerNotes = String(payload.trainerNotes ?? '');
      const referral = Boolean(payload.referralRecommended);
      setBundle({
        ...bundle,
        assessments: bundle.assessments.map((a) => {
          if (a.id !== assessmentId) return a;
          let parsed: Record<string, unknown> = {};
          try {
            parsed = JSON.parse(a.payloadJson) as Record<string, unknown>;
          } catch {
            parsed = {};
          }
          return {
            ...a,
            trainerNotes,
            status: referral ? 'Requires Medical Clearance' : 'Reviewed',
            medicalClearanceStatus: referral
              ? 'Requires Medical Clearance'
              : a.medicalClearanceStatus,
            payloadJson: JSON.stringify({
              ...parsed,
              trainerObservations: trainerNotes,
              cautionExercises: String(payload.cautionExercises ?? ''),
              referralRecommended: referral,
            }),
            reviewedBy: `${role}@indusfitclub.com`,
            reviewedAt: nowIso,
          };
        }),
      });
      return { ok: true };
    }

    if (action === 'save_fitness_assessment') {
      const memberId = Number(payload.memberId);
      const assessmentDate = String(payload.assessmentDate ?? nowIso.slice(0, 10));
      const formData = (payload.formData ?? {}) as Record<string, unknown>;
      const member = bundle.members.find((m) => m.id === memberId);
      if (!member) return { ok: false, error: 'Member not found.' };
      const existing = bundle.assessments.filter(
        (a) => a.memberId === member.id && a.assessmentType === 'FITNESS_TEST',
      );
      const nextVersion = (existing[0]?.version ?? 0) + 1;
      const nextId = Math.max(0, ...bundle.assessments.map((a) => a.id)) + 1;
      const nextSnapId = Math.max(0, ...bundle.fitnessTestSnapshots.map((s) => s.id)) + 1;
      const numOrNull = (v: unknown) =>
        v === null || v === undefined || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null;

      const newRec = {
        id: nextId,
        tenantId: tenant.id,
        branchId: member.branchId,
        memberId: member.id,
        trainerId: member.assignedTrainerId,
        assessmentType: 'FITNESS_TEST',
        version: nextVersion,
        assessmentDate,
        nextReassessmentDate: calculateNextReassessmentDate(assessmentDate, 90),
        status: 'Completed',
        medicalClearanceStatus: 'Cleared',
        flaggedForReview: false,
        payloadJson: JSON.stringify(formData),
        clientSignature: '',
        clientSignedAt: '',
        witnessSignature: '',
        consentAccepted: false,
        trainerSignature: String(payload.trainerSignature ?? ROLE_META[role].label),
        trainerSignedAt: assessmentDate,
        trainerNotes: String(payload.trainerNotes ?? ''),
        notes: '',
        submittedAt: nowIso,
        reviewedBy: `${role}@indusfitclub.com`,
        reviewedAt: nowIso,
        createdByEmail: `${role}@indusfitclub.com`,
        createdByRole: role,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const newSnap = {
        id: nextSnapId,
        assessmentId: nextId,
        tenantId: tenant.id,
        branchId: member.branchId,
        memberId: member.id,
        assessmentDate,
        weightKg: numOrNull(formData.weightKg),
        heightCm: numOrNull(formData.heightCm),
        bmi: numOrNull(formData.bmi),
        bmrKcal: numOrNull(formData.bmrKcal),
        bodyFatPct: numOrNull(formData.bodyFatPct),
        bodyFatMethod: String(formData.bodyFatMethod ?? 'Jackson-Pollock 3-Site'),
        waistCm: numOrNull(formData.waistCm),
        hipCm: numOrNull(formData.hipsCm),
        waistHipRatio: numOrNull(formData.waistHipRatio),
        restingHrBpm: numOrNull(formData.restingHrBpm),
        exerciseHrBpm: numOrNull(formData.exerciseHrBpm),
        systolicBp: numOrNull(formData.systolicBp),
        diastolicBp: numOrNull(formData.diastolicBp),
        balkeVo2Max: numOrNull(formData.balkeVo2Max),
        rockportVo2Max: numOrNull(formData.rockportVo2Max),
        mets: numOrNull(formData.mets),
        flexorSec: numOrNull(formData.flexorSec),
        extensorSec: numOrNull(formData.extensorSec),
        sideBridgeRightSec: numOrNull(formData.sideBridgeRightSec),
        sideBridgeLeftSec: numOrNull(formData.sideBridgeLeftSec),
        plankSec: numOrNull(formData.plankSec),
        squatReps: numOrNull(formData.squatReps),
        storkStandSec: numOrNull(formData.storkStandSec),
        rombergSec: numOrNull(formData.rombergSec),
        recordedAt: nowIso,
      };
      setBundle({
        ...bundle,
        assessments: [newRec, ...bundle.assessments],
        fitnessTestSnapshots: [newSnap, ...bundle.fitnessTestSnapshots],
        members: bundle.members.map((m) =>
          m.id === member.id
            ? {
                ...m,
                weightKg: newSnap.weightKg ? Math.round(newSnap.weightKg) : m.weightKg,
                bodyFatPct: newSnap.bodyFatPct ? Math.round(newSnap.bodyFatPct) : m.bodyFatPct,
              }
            : m,
        ),
      });
      return { ok: true };
    }

    return { ok: false, error: 'Unsupported action.' };
  }

  const activeTenant = useMemo(() => {
    if (!bundle) return null;
    return bundle.tenants.find((t) => t.id === bundle.activeTenantId) ?? bundle.tenants[0] ?? null;
  }, [bundle]);

  const isMemberRole = role === 'member';

  const currentMember = useMemo(() => {
    if (!bundle || bundle.members.length === 0) return undefined;
    if (authUser?.email) {
      const normalized = authUser.email.trim().toLowerCase();
      const byEmail = bundle.members.find(
        (m) => m.email.trim().toLowerCase() === normalized,
      );
      if (byEmail) return byEmail;
    }
    return (
      bundle.members.find((m) => bundle.ptPurchases.some((p) => p.memberId === m.id)) ??
      bundle.members[0]
    );
  }, [bundle, authUser]);

  const currentMemberHomeBranch = useMemo(() => {
    if (!bundle || !currentMember) return undefined;
    return bundle.branches.find((b) => b.id === currentMember.branchId) ?? bundle.branches[0];
  }, [bundle, currentMember]);

  const todayVisitingBranchId = useMemo(() => {
    if (!bundle || !currentMember) return null;
    return getSameDayVisitingBranchId(
      bundle.attendance,
      currentMember.id,
      currentMember.branchId,
      todayIst,
    );
  }, [bundle, currentMember, todayIst]);

  const todayVisitingBranch = useMemo(() => {
    if (!bundle || !todayVisitingBranchId) return undefined;
    return bundle.branches.find((b) => b.id === todayVisitingBranchId);
  }, [bundle, todayVisitingBranchId]);

  const roleMeta = ROLE_META[role];
  const consultationsEnabled = activeTenant
    ? isConsultationModuleEnabled(activeTenant.modulesJson)
    : true;
  const visibleAllowedSections = useMemo(
    () =>
      roleMeta.allowedSections.filter(
        (s) => s !== 'consultations' || consultationsEnabled,
      ),
    [roleMeta.allowedSections, consultationsEnabled],
  );
  const canSeeFinancialData = roleMeta.canManageBilling || roleMeta.canViewReports;
  const showPricing = role !== 'member' && role !== 'trainer' && role !== 'consultant';

  const scopedMembers = useMemo(
    () =>
      bundle
        ? scopeRecordsByTenantAndBranch(bundle.members, bundle.activeTenantId, selectedBranchId)
        : [],
    [bundle, selectedBranchId],
  );
  const visibleScopedMembers = useMemo(() => {
    if (roleMeta.canAccessSensitiveAssessments) return scopedMembers;
    return scopedMembers.map((m) => ({ ...m, healthNotes: '' }));
  }, [scopedMembers, roleMeta.canAccessSensitiveAssessments]);

  const scopedInvoices = useMemo(
    () =>
      bundle
        ? scopeRecordsByTenantAndBranch(bundle.invoices, bundle.activeTenantId, selectedBranchId)
        : [],
    [bundle, selectedBranchId],
  );
  const visibleScopedInvoices = useMemo(
    () => (canSeeFinancialData ? scopedInvoices : []),
    [canSeeFinancialData, scopedInvoices],
  );

  const scopedPayments = useMemo(
    () =>
      bundle
        ? scopeRecordsByTenantAndBranch(bundle.payments, bundle.activeTenantId, selectedBranchId)
        : [],
    [bundle, selectedBranchId],
  );
  const visibleScopedPayments = useMemo(
    () => (canSeeFinancialData ? scopedPayments : []),
    [canSeeFinancialData, scopedPayments],
  );

  const scopedAttendance = useMemo(
    () =>
      bundle
        ? scopeRecordsByTenantAndBranch(bundle.attendance, bundle.activeTenantId, selectedBranchId)
        : [],
    [bundle, selectedBranchId],
  );
  const scopedSessions = useMemo(
    () =>
      bundle
        ? scopeRecordsByTenantAndBranch(bundle.ptSessions, bundle.activeTenantId, selectedBranchId)
        : [],
    [bundle, selectedBranchId],
  );

  const visibleScopedMemberIds = useMemo(
    () => new Set(visibleScopedMembers.map((m) => m.id)),
    [visibleScopedMembers],
  );

  const visibleScopedPtPurchases = useMemo(
    () =>
      bundle
        ? bundle.ptPurchases.filter(
            (p) => p.tenantId === bundle.activeTenantId && visibleScopedMemberIds.has(p.memberId),
          )
        : [],
    [bundle, visibleScopedMemberIds],
  );

  const scopedLeads = useMemo(() => {
    if (!bundle || !roleMeta.canViewLeads) return [];
    return scopeRecordsByTenantAndBranch(bundle.leads, bundle.activeTenantId, selectedBranchId);
  }, [bundle, roleMeta.canViewLeads, selectedBranchId]);

  const scopedAssessments = useMemo(() => {
    if (!bundle) return [];
    const base = scopeRecordsByTenantAndBranch(
      bundle.assessments,
      bundle.activeTenantId,
      selectedBranchId,
    );
    if (roleMeta.canAccessSensitiveAssessments) return base;
    return base.map((a) => ({
      ...a,
      payloadJson: '{}',
      trainerNotes: '',
      notes: '',
      clientSignature: '',
      witnessSignature: '',
      trainerSignature: '',
      isRedacted: true,
    }));
  }, [bundle, selectedBranchId, roleMeta.canAccessSensitiveAssessments]);

  const scopedParqResponses = useMemo(() => {
    if (!bundle || !roleMeta.canAccessSensitiveAssessments) return [];
    return bundle.parqResponses.filter(
      (r) => r.tenantId === bundle.activeTenantId && visibleScopedMemberIds.has(r.memberId),
    );
  }, [bundle, roleMeta.canAccessSensitiveAssessments, visibleScopedMemberIds]);

  const scopedParqReviews = useMemo(() => {
    if (!bundle || !roleMeta.canAccessSensitiveAssessments) return [];
    return bundle.parqReviews.filter(
      (r) => r.tenantId === bundle.activeTenantId && visibleScopedMemberIds.has(r.memberId),
    );
  }, [bundle, roleMeta.canAccessSensitiveAssessments, visibleScopedMemberIds]);

  const scopedFitnessSnapshots = useMemo(() => {
    if (!bundle || !roleMeta.canAccessSensitiveAssessments) return [];
    return scopeRecordsByTenantAndBranch(
      bundle.fitnessTestSnapshots,
      bundle.activeTenantId,
      selectedBranchId,
    );
  }, [bundle, roleMeta.canAccessSensitiveAssessments, selectedBranchId]);

  const liveTrainers = useMemo(() => {
    if (!bundle) return [];
    return computeLiveTrainerStats(
      bundle.trainers,
      bundle.members,
      bundle.ptPurchases,
      bundle.ptSessions,
    );
  }, [bundle]);

  const scopedTrainers = useMemo(() => {
    if (!bundle) return [];
    let list = liveTrainers;
    if (role === 'member') {
      list = list.filter((t) => t.isActive);
    } else if (role === 'trainer' || role === 'consultant') {
      list = list.filter(
        (t) => t.isActive && (selectedBranchId === 'all' || t.branchId === selectedBranchId),
      );
    } else if ((role === 'branch_manager' || role === 'front_desk') && selectedBranchId !== 'all') {
      list = list.filter((t) => t.branchId === selectedBranchId);
    }
    if (roleMeta.canViewCommission) return list;
    return list.map((t) => ({ ...t, commissionPct: 0, consultationFeeInr: showPricing ? t.consultationFeeInr : 0 }));
  }, [bundle, liveTrainers, role, selectedBranchId, roleMeta.canViewCommission, showPricing]);

  const normalizedAuthName = (authUser?.name ?? '').trim().toLowerCase();
  const coachProfile =
    role !== 'trainer'
      ? undefined
      : (normalizedAuthName
          ? liveTrainers.find((t) => t.fullName.trim().toLowerCase() === normalizedAuthName)
          : undefined) ??
        scopedTrainers.find((t) => t.roleType === 'Trainer') ??
        scopedTrainers[0];

  const scopedTeamUsers = useMemo(() => {
    if (!bundle || !roleMeta.canViewTeam || !bundle.users) return [];
    if (!roleMeta.isBranchLocked || selectedBranchId === 'all') return bundle.users;
    return bundle.users.filter((u) => u.branchId === selectedBranchId);
  }, [bundle, roleMeta.canViewTeam, roleMeta.isBranchLocked, selectedBranchId]);

  // Strict member-level privacy scoping for Member role (both live & interactive preview)
  const memberOwnInvoices = useMemo(
    () =>
      bundle && currentMember
        ? bundle.invoices.filter((i) => i.memberId === currentMember.id)
        : [],
    [bundle, currentMember],
  );
  const memberOwnPayments = useMemo(
    () =>
      bundle && currentMember
        ? bundle.payments.filter((p) => p.memberId === currentMember.id)
        : [],
    [bundle, currentMember],
  );
  const memberOwnAttendance = useMemo(
    () =>
      bundle && currentMember
        ? bundle.attendance.filter((a) => a.memberId === currentMember.id)
        : [],
    [bundle, currentMember],
  );
  const memberOwnPtPurchases = useMemo(
    () =>
      bundle && currentMember
        ? bundle.ptPurchases.filter((p) => p.memberId === currentMember.id)
        : [],
    [bundle, currentMember],
  );
  const memberOwnPtSessions = useMemo(
    () =>
      bundle && currentMember
        ? bundle.ptSessions.filter((s) => s.memberId === currentMember.id)
        : [],
    [bundle, currentMember],
  );

  // Sign-In Gate when not authenticated and not in Preview Mode
  if (authReady && !authUser && previewMode === 'none') {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <header className="border-b border-black/[0.08]">
          <div className="mx-auto flex h-16 max-w-[1146px] items-center justify-between px-4 sm:px-6">
            <Link
              href="/"
              className="font-display text-[20px] font-semibold tracking-[-0.025em] text-black"
            >
              {configuredClient.name}
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#24292F] hover:text-black"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to {configuredClient.domain}
            </Link>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
          <PortalAuthForm
            clientName={configuredClient.name}
            clientDomain={configuredClient.domain}
            superAdminBootstrapRequired={superAdminBootstrapRequired}
            demoPreviewEnabled={demoPreviewEnabled}
            onAuthenticated={(user, token) => {
              setSessionToken(token);
              setAuthUser(user);
              setPreviewMode('none');
            }}
            onPreviewMember={() => {
              setRole('member');
              setActiveSection('member_home');
              setPreviewMode('member');
            }}
            onPreviewAdmin={() => {
              setRole('super_admin');
              setActiveSection('overview');
              setPreviewMode('admin');
            }}
          />
        </main>
      </div>
    );
  }

  if (loading || !bundle || !activeTenant) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-3 text-center">
          {loadError ? (
            <div className="mainline-surface rounded-[16px] p-6 space-y-3">
              <p className="text-[14px] font-medium text-[#DC2626]">{loadError}</p>
              <button
                type="button"
                onClick={() => void loadWorkspace()}
                className="mainline-btn-primary h-10 rounded-[12px] px-4 text-[14px] font-medium"
              >
                Retry loading workspace
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="mx-auto h-8 w-40 rounded-[8px] bg-[#F4F4F5] animate-pulse" />
              <p className="text-[13px] text-[#737373]">
                Loading {activeTenant?.name ?? configuredClient.name} portal...
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  const getSectionLabel = (sectionId: PortalSection) =>
    sectionId === 'members' && !roleMeta.canViewLeads
      ? 'Members'
      : SECTION_LABELS[sectionId].label;

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-black flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-[248px] md:flex-col md:fixed md:inset-y-0 bg-white border-r border-black/[0.08] z-30">
        <div className="h-16 flex items-center justify-between px-5 border-b border-black/[0.08]">
          <Link
            href="/"
            className="font-display text-[19px] font-semibold tracking-[-0.025em] text-black truncate"
          >
            {activeTenant.name}
          </Link>
        </div>

        {/* Multi-Tenant Context Switcher (Super Admin Only) */}
        {canSwitchTenant && bundle.tenants.length > 1 && (
          <div className="px-4 pt-4">
            <label htmlFor="desktop-tenant" className="block text-[11px] font-medium text-[#737373] mb-1">
              Active gym client
            </label>
            <select
              id="desktop-tenant"
              value={String(bundle.activeTenantId)}
              onChange={(e) => void loadWorkspace(Number(e.target.value))}
              className="w-full h-9 rounded-[10px] border border-black/12 bg-[#FAFAFA] px-2.5 text-[13px] font-medium text-black focus:border-[#2667FF] focus:outline-none"
            >
              {bundle.tenants.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleAllowedSections.map((sectionId) => {
            const item = SECTION_LABELS[sectionId];
            const Icon = item.icon;
            const active = activeSection === sectionId;
            return (
              <button
                key={sectionId}
                type="button"
                onClick={() => setActiveSection(sectionId)}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-[14px] font-medium transition-colors duration-150 ${
                  active
                    ? 'bg-[#2667FF] text-white'
                    : 'text-[#24292F] hover:bg-[#F4F4F5] hover:text-black'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{getSectionLabel(sectionId)}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-black/[0.08] p-4 space-y-2.5">
          {canSwitchRole ? (
            <div>
              <label htmlFor="desktop-role" className="block text-[11px] font-medium text-[#737373] mb-1">
                Role perspective (Super Admin)
              </label>
              <select
                id="desktop-role"
                value={role}
                onChange={(e) => handleRoleChange(e.target.value as UserRole)}
                className="w-full h-9 rounded-[10px] border border-black/12 bg-white px-2.5 text-[13px] text-black focus:border-[#2667FF] focus:outline-none"
              >
                {(Object.keys(ROLE_META) as UserRole[]).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_META[r].label}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="text-[12px] text-[#737373]">
              <p className="font-medium text-black">
                {activeTenant.name} · {roleMeta.shortLabel}
              </p>
              <p className="truncate">{authUser?.email ?? activeTenant.domain}</p>
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <Link
              href="/"
              className="text-[12px] font-medium text-[#0550AE] hover:underline"
            >
              Public website
            </Link>
            {authUser ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-1 text-[12px] text-[#737373] hover:text-black"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setPreviewMode('none')}
                className="text-[12px] font-medium text-black hover:text-[#2667FF]"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 md:pl-[248px] flex flex-col min-w-0">
        {/* Desktop Top Bar */}
        <header className="hidden md:flex sticky top-0 z-20 h-16 items-center justify-between gap-4 liquid-glass-header px-6">
          <div className="flex items-center gap-3 text-[13px] text-[#24292F] min-w-0">
            <Building2 className="h-4 w-4 text-[#2667FF] shrink-0" />
            <span className="font-medium text-black whitespace-nowrap">{activeTenant.name}</span>
            <span className="text-[#737373]">/</span>
            <span className="truncate">{getSectionLabel(activeSection)}</span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isMemberRole ? (
              <span className="text-[12px] text-[#24292F] whitespace-nowrap">
                Home: <strong className="font-medium text-black">{currentMemberHomeBranch?.name ?? 'Studio'}</strong>
                {todayVisitingBranch ? (
                  <span className="text-[#0550AE]"> · Visiting {todayVisitingBranch.name} today</span>
                ) : null}
              </span>
            ) : roleMeta.isBranchLocked ? (
              <span className="text-[12px] text-[#24292F] whitespace-nowrap">
                Branch scope:{' '}
                <strong className="font-medium text-black">
                  {bundle.branches.find((b) => b.id === selectedBranchId)?.name ??
                    bundle.branches[0]?.name ??
                    'Assigned Branch'}
                </strong>
              </span>
            ) : (
              <>
                <label htmlFor="header-branch-filter" className="sr-only">
                  Filter branch
                </label>
                <select
                  id="header-branch-filter"
                  value={String(selectedBranchId)}
                  onChange={(e) => {
                    const v = e.target.value;
                    setSelectedBranchId(v === 'all' ? 'all' : Number(v));
                  }}
                  className="h-9 rounded-[10px] border border-black/15 bg-white px-3 text-[13px] text-black focus:border-[#2667FF] focus:outline-none"
                >
                  <option value="all">All branches ({bundle.branches.length})</option>
                  {bundle.branches.map((b) => (
                    <option key={b.id} value={String(b.id)}>
                      {b.name} ({b.code})
                    </option>
                  ))}
                </select>
              </>
            )}

            <span className="text-[12px] text-[#737373] whitespace-nowrap">
              {authUser ? authUser.email : `Preview · ${roleMeta.shortLabel}`}
            </span>
          </div>
        </header>

        {/* Compact Native-Style Mobile App Top Bar (52px, respects 15% sticky cap with bottom tray) */}
        <header className="md:hidden sticky top-0 z-20 h-[52px] flex items-center justify-between gap-2 liquid-glass-header px-4">
          <div className="min-w-0">
            <p className="font-display text-[16px] font-semibold tracking-[-0.025em] text-black truncate">
              {activeTenant.name}
            </p>
            <p className="text-[11px] text-[#737373] truncate">
              {roleMeta.shortLabel} ·{' '}
              {isMemberRole
                ? currentMemberHomeBranch?.name ?? 'Home studio'
                : selectedBranchId === 'all'
                  ? `${bundle.branches.length} branches`
                  : bundle.branches.find((b) => b.id === selectedBranchId)?.code ?? 'Branch'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {authUser ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                aria-label="Sign out"
                className="mainline-btn-outline flex h-9 items-center gap-1 rounded-[10px] px-2.5 text-[12px] font-medium"
              >
                <LogOut className="h-3.5 w-3.5" />
                Exit
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setPreviewMode('none')}
                className="mainline-btn-primary h-9 rounded-[10px] px-3 text-[12px] font-medium whitespace-nowrap"
              >
                Sign in
              </button>
            )}
          </div>
        </header>

        {/* Main Workspace Canvas (safe bottom padding for mobile Liquid Glass Tray) */}
        <main className="flex-1 mx-auto w-full max-w-[1146px] px-4 sm:px-6 pt-5 sm:pt-6 pb-28 md:pb-10">
          {activeSection === 'overview' && (
            <PortalOverviewView
              role={role}
              tenant={activeTenant}
              branches={bundle.branches}
              activeBranchId={selectedBranchId}
              members={visibleScopedMembers}
              allMembers={roleMeta.canAccessSensitiveAssessments ? bundle.members : bundle.members.map((m) => ({ ...m, healthNotes: '' }))}
              invoices={visibleScopedInvoices}
              attendance={scopedAttendance}
              ptPurchases={visibleScopedPtPurchases}
              ptSessions={scopedSessions}
              assessments={scopedAssessments}
              leads={scopedLeads}
              consultationsEnabled={consultationsEnabled}
              onNavigate={setActiveSection}
              onOpenMemberAssessment={(memberId) => {
                setFocusedMemberId(memberId);
                setActiveSection('assessments');
              }}
            />
          )}

          {activeSection === 'checkin' && (
            <PortalCheckInView
              branches={bundle.branches}
              activeBranchFilter={selectedBranchId}
              allMembers={roleMeta.canAccessSensitiveAssessments ? bundle.members : bundle.members.map((m) => ({ ...m, healthNotes: '' }))}
              allInvoices={canSeeFinancialData ? bundle.invoices : []}
              attendance={scopedAttendance}
              canOverride={roleMeta.canOverrideCheckIn}
              canViewDues={roleMeta.canManageBilling}
              actorRole={role}
              actorEmail={authUser?.email || `${role}@indusfitclub.com`}
              actorName={authUser?.name || ROLE_META[role].label}
              staffShifts={bundle.staffShifts ?? []}
              onStaffShiftAction={(p) => runAction('staff_shift_action', p)}
              onCheckIn={(p) => runAction('check_in', p)}
              onCheckOut={async (attendanceId) => {
                await runAction('check_out', { attendanceId });
              }}
            />
          )}

          {toastMsg && (
            <div className="mb-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900">
              <span>{toastMsg}</span>
              <button
                type="button"
                onClick={() => setToastMsg('')}
                className="text-xs font-medium text-emerald-800 hover:underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeSection === 'members' && (
            <PortalMembersView
              actorRole={role}
              tenant={activeTenant}
              branches={bundle.branches}
              plans={bundle.plans}
              trainers={scopedTrainers}
              ptPackages={bundle.ptPackages}
              members={visibleScopedMembers}
              leads={scopedLeads}
              invoices={visibleScopedInvoices}
              payments={visibleScopedPayments}
              attendance={scopedAttendance}
              ptPurchases={visibleScopedPtPurchases}
              ptSessions={scopedSessions}
              assessments={scopedAssessments}
              fitnessSnapshots={scopedFitnessSnapshots}
              canAccessSensitiveAssessments={roleMeta.canAccessSensitiveAssessments}
              canRegisterMember={roleMeta.canRegisterMember}
              canEditMember={roleMeta.canEditMember}
              canResetMemberPassword={roleMeta.canResetMemberPassword}
              canFreezeOrRenew={roleMeta.canFreezeOrRenew}
              canViewLeads={roleMeta.canViewLeads}
              canExportData={roleMeta.canExportData}
              canViewBillingSummary={canSeeFinancialData}
              canApproveWebsiteMember={roleMeta.canApproveWebsiteMember}
              canApproveDeskMember={roleMeta.canApproveDeskMember}
              isBranchLocked={roleMeta.isBranchLocked}
              onOpenAssessments={(memberId) => {
                setFocusedMemberId(memberId);
                setActiveSection('assessments');
              }}
              onRegisterMember={(p) => runAction('register_member', p)}
              onApproveMember={(p) => runAction('approve_member', p)}
              onUpdateMember={(p) => runAction('update_member', p)}
              onAssignPtPackage={(p) => runAction('assign_pt_package', p)}
              onUpdateOngoingPtPackage={(p) => runAction('update_ongoing_pt_package', p)}
              onResetMemberPassword={(p) => runAction('reset_member_password', p)}
              onFreezeOrRenew={(p) => runAction('freeze_or_renew_member', p)}
            />
          )}

          {activeSection === 'assessments' && (
            <PortalAssessmentsView
              role={role}
              actorName={authUser?.name || ROLE_META[role].label}
              actorTrainerId={coachProfile?.id ?? null}
              gymName={activeTenant.name}
              members={isMemberRole && currentMember ? [currentMember] : visibleScopedMembers}
              branches={bundle.branches}
              trainers={scopedTrainers}
              ptPurchases={isMemberRole ? memberOwnPtPurchases : visibleScopedPtPurchases}
              assessments={
                isMemberRole && currentMember
                  ? bundle.assessments.filter((a) => a.memberId === currentMember.id)
                  : scopedAssessments
              }
              parqResponses={
                isMemberRole && currentMember
                  ? bundle.parqResponses.filter((r) => r.memberId === currentMember.id)
                  : scopedParqResponses
              }
              parqReviews={
                isMemberRole && currentMember
                  ? bundle.parqReviews.filter((r) => r.memberId === currentMember.id)
                  : scopedParqReviews
              }
              fitnessSnapshots={
                isMemberRole && currentMember
                  ? bundle.fitnessTestSnapshots.filter((s) => s.memberId === currentMember.id)
                  : scopedFitnessSnapshots
              }
              focusedMemberId={
                isMemberRole && currentMember ? currentMember.id : focusedMemberId
              }
              onSelectMemberId={setFocusedMemberId}
              busy={assessmentBusy}
              onAction={async (action, payload, msg) => {
                setAssessmentBusy(true);
                const res = await runAction(action, payload);
                setAssessmentBusy(false);
                if (res.ok) {
                  setToastMsg(msg);
                } else {
                  setToastMsg(res.error ?? 'Could not save assessment.');
                }
                return res.ok;
              }}
            />
          )}

          {activeSection === 'billing' && roleMeta.canManageBilling && (
            <PortalBillingView
              tenant={activeTenant}
              invoices={visibleScopedInvoices}
              payments={visibleScopedPayments}
              members={visibleScopedMembers}
              canApproveHighRefund={roleMeta.canApproveHighRefund}
              canViewRevenue={roleMeta.canViewRevenue}
              isMemberView={false}
              onRecordPayment={(p) => runAction('record_payment', p)}
            />
          )}

          {(activeSection === 'pt' || (activeSection === 'consultations' && consultationsEnabled)) && (
            <PortalPtAndConsultationsView
              modeView={activeSection === 'consultations' ? 'consultations' : 'pt'}
              branches={bundle.branches}
              members={isMemberRole && currentMember ? [currentMember] : visibleScopedMembers}
              trainers={scopedTrainers}
              ptPackages={bundle.ptPackages}
              ptPurchases={isMemberRole ? memberOwnPtPurchases : visibleScopedPtPurchases}
              ptSessions={isMemberRole ? memberOwnPtSessions : scopedSessions}
              isMemberView={isMemberRole}
              isTrainerView={role === 'trainer'}
              showPricing={showPricing}
              canViewCommission={roleMeta.canViewCommission}
              currentMember={currentMember}
              coachProfile={coachProfile}
              todayVisitingBranchId={todayVisitingBranchId}
              onScheduleSession={(p) => runAction('schedule_pt_session', p)}
              onLogPtSession={(p) => runAction('log_pt_session', p)}
              onUpdateSessionStatus={(p) => runAction('update_pt_status', p)}
            />
          )}

          {activeSection === 'branches' && (
            <PortalBranchesCmsView
              tenant={activeTenant}
              branches={bundle.branches}
              plans={bundle.plans}
              ptPackages={bundle.ptPackages}
              trainers={bundle.trainers}
              canDeleteBranch={roleMeta.canDeleteBranches}
              canManagePlans={roleMeta.canManagePlans}
              onCreateBranch={(p) => runAction('create_branch', p)}
              onDeleteBranch={(branchId) => runAction('delete_branch', { branchId })}
              onCreatePlan={(p) => runAction('create_plan', p)}
              onTogglePlanStatus={(planId, isActive) =>
                runAction('toggle_plan_status', { planId, isActive })
              }
              onDeletePlan={(planId) => runAction('delete_plan', { planId })}
              onCreatePtPackage={(p) => runAction('create_pt_package', p)}
              onDeletePtPackage={(ptPackageId) => runAction('delete_pt_package', { ptPackageId })}
              onUpdateWebsiteCms={(p) => runAction('update_website_cms', p)}
            />
          )}

          {activeSection === 'team' && (
            <PortalTeamView
              tenant={activeTenant}
              actorRole={role}
              actorBranchId={
                authUser?.branchId ??
                (roleMeta.isBranchLocked && selectedBranchId !== 'all' ? selectedBranchId : null)
              }
              users={scopedTeamUsers}
              trainers={scopedTrainers}
              branches={bundle.branches}
              salaryPayments={bundle.salaryPayments ?? []}
              consultationsEnabled={consultationsEnabled}
              canViewTeam={roleMeta.canViewTeam}
              canManageTeam={roleMeta.canManageTeam}
              canOnboardStaff={roleMeta.canOnboardStaff}
              canActivateStaff={roleMeta.canActivateStaff}
              canViewCommission={roleMeta.canViewCommission}
              onUpdateUserRole={(p) => runAction('update_user_role', p)}
              onOnboardTrainer={(p) => runAction('onboard_trainer', p)}
              onUpdateTrainer={(p) => runAction('update_trainer', p)}
              onDeleteTrainer={(p) => runAction('delete_trainer', p)}
              onUpdateTrainerSalary={(p) => runAction('update_trainer_salary', p)}
              onRecordSalaryPayment={(p) => runAction('record_salary_payment', p)}
              onSetTrainerActive={(p) => runAction('set_trainer_active', p)}
            />
          )}

          {activeSection === 'reports' && (
            <PortalReportsView
              tenant={activeTenant}
              branches={bundle.branches}
              members={visibleScopedMembers}
              invoices={visibleScopedInvoices}
              payments={visibleScopedPayments}
              trainers={scopedTrainers}
            />
          )}

          {activeSection === 'tenants' && (
            <PortalTenantsView
              tenants={bundle.tenants}
              activeTenantId={bundle.activeTenantId}
              auditLogs={bundle.auditLogs}
              onSwitchTenant={(tid) => void loadWorkspace(tid)}
              onCreateTenant={(p) => runAction('create_tenant', p)}
              onToggleTenantStatus={async (targetTenantId, status) => {
                await runAction('toggle_tenant_status', { targetTenantId, status });
              }}
              onToggleTenantModule={(targetTenantId, moduleKey, enabled) =>
                runAction('toggle_tenant_module', { targetTenantId, moduleKey, enabled })
              }
            />
          )}

          {activeSection === 'member_home' && (
            <PortalMemberHomeView
              tenant={activeTenant}
              branches={bundle.branches}
              trainers={bundle.trainers}
              member={currentMember}
              todayVisitingBranchId={todayVisitingBranchId}
              attendance={memberOwnAttendance}
              ptPurchases={memberOwnPtPurchases}
              ptSessions={memberOwnPtSessions}
              fitnessSnapshots={
                currentMember
                  ? bundle.fitnessTestSnapshots.filter((s) => s.memberId === currentMember.id)
                  : []
              }
            />
          )}

          {activeSection === 'profile' && (
            <PortalProfileView
              authUser={authUser}
              sessionToken={sessionToken}
              role={role}
              tenant={activeTenant}
              branches={bundle.branches}
              currentMember={isMemberRole ? currentMember : undefined}
              coachProfile={role === 'trainer' ? coachProfile : undefined}
              onProfileUpdated={(updated) => setAuthUser(updated)}
            />
          )}
        </main>
      </div>

      {/* Signature Apple Liquid Glass Mobile App Bottom Menu Tray */}
      <LiquidGlassBottomTray
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        role={role}
        onChangeRole={handleRoleChange}
        canSwitchRole={canSwitchRole}
        canSwitchTenant={canSwitchTenant}
        homeBranchLabel={currentMemberHomeBranch?.name}
        branches={bundle.branches}
        selectedBranchId={selectedBranchId}
        onSelectBranch={setSelectedBranchId}
        tenants={bundle.tenants}
        activeTenantId={bundle.activeTenantId}
        onSelectTenant={(tid) => void loadWorkspace(tid)}
        consultationsEnabled={consultationsEnabled}
      />
    </div>
  );
}
