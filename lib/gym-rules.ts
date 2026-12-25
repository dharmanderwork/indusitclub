import type { PortalSection, UserRole } from './types';

export interface GstCalculationInput {
  subtotalInr: number;
  discountInr?: number;
  gstRate?: number;
}

export interface GstCalculationResult {
  taxableInr: number;
  cgstInr: number;
  sgstInr: number;
  gstAmountInr: number;
  totalInr: number;
}

export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const isNeg = safe < 0;
  const formatted = Math.abs(safe).toLocaleString('en-IN');
  return `${isNeg ? '-' : ''}₹${formatted}`;
}

export function calculateGstInvoice(input: GstCalculationInput): GstCalculationResult {
  const subtotal = Math.max(0, Math.round(input.subtotalInr));
  const discount = Math.min(subtotal, Math.max(0, Math.round(input.discountInr ?? 0)));
  const gstRate = Math.max(0, input.gstRate ?? 18);
  const taxableInr = subtotal - discount;
  const gstAmountInr = Math.round((taxableInr * gstRate) / 100);
  const cgstInr = Math.floor(gstAmountInr / 2);
  const sgstInr = gstAmountInr - cgstInr;
  const totalInr = taxableInr + gstAmountInr;
  return { taxableInr, cgstInr, sgstInr, gstAmountInr, totalInr };
}

export function formatInvoiceNumber(prefix: string, sequence: number): string {
  const cleanPrefix = prefix.trim().replace(/\/+$/, '');
  const seq = Math.max(1, Math.floor(sequence));
  return `${cleanPrefix}/${String(seq).padStart(4, '0')}`;
}

export function calculateMembershipEndDate(
  startDateIso: string,
  durationDays: number,
  frozenDays = 0,
): string {
  const base = new Date(`${startDateIso}T00:00:00Z`);
  if (Number.isNaN(base.getTime())) {
    throw new Error('Invalid start date');
  }
  const totalDays = Math.max(1, Math.floor(durationDays)) + Math.max(0, Math.floor(frozenDays));
  base.setUTCDate(base.getUTCDate() + totalDays);
  return base.toISOString().slice(0, 10);
}

export interface CheckInEligibilityResult {
  allowed: boolean;
  requiresOverride: boolean;
  warning: string;
  reason?: string;
}

export function evaluateCheckInEligibility(params: {
  memberStatus: string;
  balanceDueInr: number;
  overrideReason?: string;
  canOverride?: boolean;
}): CheckInEligibilityResult {
  const status = params.memberStatus;
  const hasDues = params.balanceDueInr > 0;

  if (status === 'Pending Approval') {
    return {
      allowed: false,
      requiresOverride: false,
      warning: '',
      reason: 'Check-in blocked: membership is Pending Approval. Complete onboarding approval first.',
    };
  }

  if (status === 'Expired' || status === 'Frozen' || status === 'Suspended' || status === 'Closed') {
    const trimmedReason = (params.overrideReason ?? '').trim();
    if (params.canOverride && trimmedReason.length >= 4) {
      return {
        allowed: true,
        requiresOverride: true,
        warning: `Override approved (${status}): ${trimmedReason}`,
      };
    }
    return {
      allowed: false,
      requiresOverride: true,
      warning: '',
      reason: `Check-in blocked: membership is ${status}. Staff override with a valid reason is required.`,
    };
  }

  return {
    allowed: true,
    requiresOverride: false,
    warning: hasDues ? `Balance due: ${formatInr(params.balanceDueInr)}` : '',
  };
}

export interface LedgerUpdateResult {
  ok: boolean;
  paidInr: number;
  balanceDueInr: number;
  status: 'Paid' | 'Partial' | 'Unpaid' | 'Refunded';
  requiresAdminApproval: boolean;
  error?: string;
}

export function applyPaymentOrRefund(params: {
  totalInr: number;
  currentPaidInr: number;
  amountInr: number;
  type: 'Payment' | 'Refund' | 'Waiver';
  refundApprovalLimitInr?: number;
  isAdmin?: boolean;
}): LedgerUpdateResult {
  const amount = Math.round(params.amountInr);
  const limit = params.refundApprovalLimitInr ?? 2000;

  if (amount <= 0) {
    return {
      ok: false,
      paidInr: params.currentPaidInr,
      balanceDueInr: Math.max(0, params.totalInr - params.currentPaidInr),
      status: params.currentPaidInr >= params.totalInr ? 'Paid' : params.currentPaidInr > 0 ? 'Partial' : 'Unpaid',
      requiresAdminApproval: false,
      error: 'Amount must be greater than zero.',
    };
  }

  if (params.type === 'Refund' || params.type === 'Waiver') {
    if (amount > limit && !params.isAdmin) {
      return {
        ok: false,
        paidInr: params.currentPaidInr,
        balanceDueInr: Math.max(0, params.totalInr - params.currentPaidInr),
        status: params.currentPaidInr >= params.totalInr ? 'Paid' : 'Partial',
        requiresAdminApproval: true,
        error: `${params.type}s above ${formatInr(limit)} require Gym Owner or Admin approval.`,
      };
    }
    if (params.type === 'Refund') {
      const nextPaid = Math.max(0, params.currentPaidInr - amount);
      const nextDue = Math.max(0, params.totalInr - nextPaid);
      return {
        ok: true,
        paidInr: nextPaid,
        balanceDueInr: nextDue,
        status: nextPaid === 0 ? 'Refunded' : 'Partial',
        requiresAdminApproval: amount > limit,
      };
    }
    // Waiver reduces balance due by crediting paid amount
    const nextPaid = Math.min(params.totalInr, params.currentPaidInr + amount);
    const nextDue = Math.max(0, params.totalInr - nextPaid);
    return {
      ok: true,
      paidInr: nextPaid,
      balanceDueInr: nextDue,
      status: nextDue === 0 ? 'Paid' : 'Partial',
      requiresAdminApproval: amount > limit,
    };
  }

  const nextPaid = Math.min(params.totalInr, params.currentPaidInr + amount);
  const nextDue = Math.max(0, params.totalInr - nextPaid);
  return {
    ok: true,
    paidInr: nextPaid,
    balanceDueInr: nextDue,
    status: nextDue === 0 ? 'Paid' : 'Partial',
    requiresAdminApproval: false,
  };
}

export interface TimeSlot {
  trainerId: number;
  scheduledDate: string;
  startTime: string;
  endTime: string;
  status?: string;
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((v) => Number.parseInt(v, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return -1;
  return h * 60 + m;
}

export function hasBookingConflict(existing: TimeSlot[], candidate: TimeSlot): boolean {
  const candStart = parseMinutes(candidate.startTime);
  const candEnd = parseMinutes(candidate.endTime);
  if (candStart < 0 || candEnd <= candStart) return true;

  return existing.some((slot) => {
    if (slot.status === 'Cancelled') return false;
    if (slot.trainerId !== candidate.trainerId) return false;
    if (slot.scheduledDate !== candidate.scheduledDate) return false;
    const slotStart = parseMinutes(slot.startTime);
    const slotEnd = parseMinutes(slot.endTime);
    return candStart < slotEnd && candEnd > slotStart;
  });
}

export function deductPtSession(
  remainingSessions: number,
  previousStatus: string,
  nextStatus: 'Scheduled' | 'Completed' | 'Missed' | 'Cancelled',
): number {
  const wasDeducted = previousStatus === 'Completed' || previousStatus === 'Missed';
  const shouldDeduct = nextStatus === 'Completed' || nextStatus === 'Missed';
  if (!wasDeducted && shouldDeduct) {
    return Math.max(0, remainingSessions - 1);
  }
  if (wasDeducted && !shouldDeduct) {
    return remainingSessions + 1;
  }
  return remainingSessions;
}

export function canCancelWithNotice(
  scheduledDate: string,
  startTime: string,
  nowIso: string,
  minNoticeHours = 12,
): boolean {
  const sessionMs = Date.parse(`${scheduledDate}T${startTime}:00+05:30`);
  const nowMs = Date.parse(nowIso);
  if (Number.isNaN(sessionMs) || Number.isNaN(nowMs)) return false;
  return sessionMs - nowMs >= minNoticeHours * 60 * 60 * 1000;
}

export function scopeRecordsByTenantAndBranch<
  T extends { tenantId: number; branchId?: number | null },
>(records: T[], tenantId: number, branchId: number | 'all' = 'all'): T[] {
  return records.filter((item) => {
    if (item.tenantId !== tenantId) return false;
    if (branchId !== 'all' && item.branchId !== undefined && item.branchId !== null) {
      return item.branchId === branchId;
    }
    return true;
  });
}

export const ROLE_META: Record<
  UserRole,
  {
    label: string;
    shortLabel: string;
    allowedSections: PortalSection[];
    mobilePrimaryTabs: PortalSection[];
    canOverrideCheckIn: boolean;
    canApproveHighRefund: boolean;
    canAccessSensitiveAssessments: boolean;
    canReviewParq: boolean;
    canEditFitnessTests: boolean;
    canManageBilling: boolean;
    canViewRevenue: boolean;
    canApproveWebsiteMember: boolean;
    canApproveDeskMember: boolean;
    canRegisterMember: boolean;
    canEditMember: boolean;
    canAssignTrainer: boolean;
    canResetMemberPassword: boolean;
    canFreezeOrRenew: boolean;
    canViewLeads: boolean;
    canExportData: boolean;
    canViewCommission: boolean;
    canManageTeam: boolean;
    canViewTeam: boolean;
    canManageBranchesCms: boolean;
    canManagePlans: boolean;
    canDeleteBranches: boolean;
    canOnboardStaff: boolean;
    canActivateStaff: boolean;
    canViewReports: boolean;
    canManageTenants: boolean;
    isBranchLocked: boolean;
  }
> = {
  super_admin: {
    label: 'Super Admin',
    shortLabel: 'Super Admin',
    allowedSections: [
      'overview',
      'tenants',
      'checkin',
      'members',
      'assessments',
      'billing',
      'pt',
      'consultations',
      'branches',
      'team',
      'reports',
      'profile',
    ],
    mobilePrimaryTabs: ['overview', 'tenants', 'checkin', 'assessments'],
    canOverrideCheckIn: true,
    canApproveHighRefund: true,
    canAccessSensitiveAssessments: true,
    canReviewParq: true,
    canEditFitnessTests: true,
    canManageBilling: true,
    canViewRevenue: true,
    canApproveWebsiteMember: true,
    canApproveDeskMember: true,
    canRegisterMember: true,
    canEditMember: true,
    canAssignTrainer: true,
    canResetMemberPassword: true,
    canFreezeOrRenew: true,
    canViewLeads: true,
    canExportData: true,
    canViewCommission: true,
    canManageTeam: true,
    canViewTeam: true,
    canManageBranchesCms: true,
    canManagePlans: true,
    canDeleteBranches: true,
    canOnboardStaff: true,
    canActivateStaff: true,
    canViewReports: true,
    canManageTenants: true,
    isBranchLocked: false,
  },
  gym_owner: {
    label: 'Gym Owner / Admin',
    shortLabel: 'Admin',
    allowedSections: [
      'overview',
      'checkin',
      'members',
      'assessments',
      'billing',
      'pt',
      'consultations',
      'branches',
      'team',
      'reports',
      'profile',
    ],
    mobilePrimaryTabs: ['overview', 'checkin', 'members', 'assessments'],
    canOverrideCheckIn: true,
    canApproveHighRefund: true,
    canAccessSensitiveAssessments: true,
    canReviewParq: true,
    canEditFitnessTests: true,
    canManageBilling: true,
    canViewRevenue: true,
    canApproveWebsiteMember: true,
    canApproveDeskMember: true,
    canRegisterMember: true,
    canEditMember: true,
    canAssignTrainer: true,
    canResetMemberPassword: true,
    canFreezeOrRenew: true,
    canViewLeads: true,
    canExportData: true,
    canViewCommission: true,
    canManageTeam: true,
    canViewTeam: true,
    canManageBranchesCms: true,
    canManagePlans: true,
    canDeleteBranches: true,
    canOnboardStaff: true,
    canActivateStaff: true,
    canViewReports: true,
    canManageTenants: false,
    isBranchLocked: false,
  },
  branch_manager: {
    label: 'Branch Manager',
    shortLabel: 'Manager',
    allowedSections: [
      'overview',
      'checkin',
      'members',
      'assessments',
      'billing',
      'pt',
      'consultations',
      'team',
      'reports',
      'profile',
    ],
    mobilePrimaryTabs: ['overview', 'checkin', 'members', 'assessments'],
    canOverrideCheckIn: true,
    canApproveHighRefund: false,
    canAccessSensitiveAssessments: true,
    canReviewParq: true,
    canEditFitnessTests: true,
    canManageBilling: true,
    canViewRevenue: true,
    canApproveWebsiteMember: true,
    canApproveDeskMember: true,
    canRegisterMember: true,
    canEditMember: true,
    canAssignTrainer: true,
    canResetMemberPassword: true,
    canFreezeOrRenew: true,
    canViewLeads: true,
    canExportData: true,
    canViewCommission: true,
    canManageTeam: false,
    canViewTeam: true,
    canManageBranchesCms: false,
    canManagePlans: false,
    canDeleteBranches: false,
    canOnboardStaff: true,
    canActivateStaff: true,
    canViewReports: true,
    canManageTenants: false,
    isBranchLocked: true,
  },
  front_desk: {
    label: 'Front Desk',
    shortLabel: 'Front Desk',
    allowedSections: ['overview', 'checkin', 'members', 'billing', 'consultations', 'team', 'profile'],
    mobilePrimaryTabs: ['overview', 'checkin', 'members', 'billing'],
    canOverrideCheckIn: true,
    canApproveHighRefund: false,
    canAccessSensitiveAssessments: false,
    canReviewParq: false,
    canEditFitnessTests: false,
    canManageBilling: true,
    canViewRevenue: false,
    canApproveWebsiteMember: true,
    canApproveDeskMember: false,
    canRegisterMember: true,
    canEditMember: true,
    canAssignTrainer: true,
    canResetMemberPassword: true,
    canFreezeOrRenew: true,
    canViewLeads: true,
    canExportData: false,
    canViewCommission: false,
    canManageTeam: false,
    canViewTeam: false,
    canManageBranchesCms: false,
    canManagePlans: false,
    canDeleteBranches: false,
    canOnboardStaff: true,
    canActivateStaff: false,
    canViewReports: false,
    canManageTenants: false,
    isBranchLocked: true,
  },
  trainer: {
    label: 'Trainer',
    shortLabel: 'Trainer',
    allowedSections: ['overview', 'checkin', 'members', 'assessments', 'pt', 'profile'],
    mobilePrimaryTabs: ['overview', 'checkin', 'assessments', 'pt'],
    canOverrideCheckIn: false,
    canApproveHighRefund: false,
    canAccessSensitiveAssessments: true,
    canReviewParq: true,
    canEditFitnessTests: true,
    canManageBilling: false,
    canViewRevenue: false,
    canApproveWebsiteMember: false,
    canApproveDeskMember: false,
    canRegisterMember: false,
    canEditMember: false,
    canAssignTrainer: false,
    canResetMemberPassword: false,
    canFreezeOrRenew: false,
    canViewLeads: false,
    canExportData: false,
    canViewCommission: false,
    canManageTeam: false,
    canViewTeam: false,
    canManageBranchesCms: false,
    canManagePlans: false,
    canDeleteBranches: false,
    canOnboardStaff: false,
    canActivateStaff: false,
    canViewReports: false,
    canManageTenants: false,
    isBranchLocked: true,
  },
  consultant: {
    label: 'Consultant',
    shortLabel: 'Consultant',
    allowedSections: ['overview', 'checkin', 'members', 'assessments', 'consultations', 'profile'],
    mobilePrimaryTabs: ['overview', 'checkin', 'assessments', 'consultations'],
    canOverrideCheckIn: false,
    canApproveHighRefund: false,
    canAccessSensitiveAssessments: true,
    canReviewParq: true,
    canEditFitnessTests: false,
    canManageBilling: false,
    canViewRevenue: false,
    canApproveWebsiteMember: false,
    canApproveDeskMember: false,
    canRegisterMember: false,
    canEditMember: false,
    canAssignTrainer: false,
    canResetMemberPassword: false,
    canFreezeOrRenew: false,
    canViewLeads: false,
    canExportData: false,
    canViewCommission: false,
    canManageTeam: false,
    canViewTeam: false,
    canManageBranchesCms: false,
    canManagePlans: false,
    canDeleteBranches: false,
    canOnboardStaff: false,
    canActivateStaff: false,
    canViewReports: false,
    canManageTenants: false,
    isBranchLocked: true,
  },
  member: {
    label: 'Member / Trainee',
    shortLabel: 'Member',
    allowedSections: ['member_home', 'assessments', 'consultations', 'profile'],
    mobilePrimaryTabs: ['member_home', 'assessments', 'consultations'],
    canOverrideCheckIn: false,
    canApproveHighRefund: false,
    canAccessSensitiveAssessments: true,
    canReviewParq: false,
    canEditFitnessTests: false,
    canManageBilling: false,
    canViewRevenue: false,
    canApproveWebsiteMember: false,
    canApproveDeskMember: false,
    canRegisterMember: false,
    canEditMember: false,
    canAssignTrainer: false,
    canResetMemberPassword: false,
    canFreezeOrRenew: false,
    canViewLeads: false,
    canExportData: false,
    canViewCommission: false,
    canManageTeam: false,
    canViewTeam: false,
    canManageBranchesCms: false,
    canManagePlans: false,
    canDeleteBranches: false,
    canOnboardStaff: false,
    canActivateStaff: false,
    canViewReports: false,
    canManageTenants: false,
    isBranchLocked: true,
  },
};

export function isSectionAllowedForRole(role: UserRole, section: PortalSection): boolean {
  return ROLE_META[role].allowedSections.includes(section);
}

const ROLE_ACTION_ALLOWLIST: Record<UserRole, Set<string>> = {
  super_admin: new Set([
    'register_member',
    'approve_member',
    'update_member',
    'update_body_stats',
    'reset_member_password',
    'freeze_or_renew_member',
    'check_in',
    'check_out',
    'record_payment',
    'assign_pt_package',
    'update_ongoing_pt_package',
    'schedule_pt_session',
    'log_pt_session',
    'update_pt_status',
    'create_branch',
    'delete_branch',
    'create_plan',
    'toggle_plan_status',
    'delete_plan',
    'create_pt_package',
    'delete_pt_package',
    'update_website_cms',
    'update_user_role',
    'onboard_trainer',
    'update_trainer',
    'delete_trainer',
    'set_trainer_active',
    'update_trainer_salary',
    'record_salary_payment',
    'staff_shift_action',
    'create_tenant',
    'toggle_tenant_status',
    'toggle_tenant_module',
    'save_assessment_draft',
    'submit_assessment',
    'review_parq_assessment',
    'save_trainer_observation',
    'save_fitness_assessment',
  ]),
  gym_owner: new Set([
    'register_member',
    'approve_member',
    'update_member',
    'update_body_stats',
    'reset_member_password',
    'freeze_or_renew_member',
    'check_in',
    'check_out',
    'record_payment',
    'assign_pt_package',
    'update_ongoing_pt_package',
    'schedule_pt_session',
    'log_pt_session',
    'update_pt_status',
    'create_branch',
    'delete_branch',
    'create_plan',
    'toggle_plan_status',
    'delete_plan',
    'create_pt_package',
    'delete_pt_package',
    'update_website_cms',
    'update_user_role',
    'onboard_trainer',
    'update_trainer',
    'delete_trainer',
    'set_trainer_active',
    'update_trainer_salary',
    'record_salary_payment',
    'staff_shift_action',
    'save_assessment_draft',
    'submit_assessment',
    'review_parq_assessment',
    'save_trainer_observation',
    'save_fitness_assessment',
  ]),
  branch_manager: new Set([
    'register_member',
    'approve_member',
    'update_member',
    'update_body_stats',
    'reset_member_password',
    'freeze_or_renew_member',
    'check_in',
    'check_out',
    'record_payment',
    'assign_pt_package',
    'update_ongoing_pt_package',
    'schedule_pt_session',
    'log_pt_session',
    'update_pt_status',
    'onboard_trainer',
    'update_trainer',
    'delete_trainer',
    'set_trainer_active',
    'update_trainer_salary',
    'record_salary_payment',
    'staff_shift_action',
    'save_assessment_draft',
    'submit_assessment',
    'review_parq_assessment',
    'save_trainer_observation',
    'save_fitness_assessment',
  ]),
  front_desk: new Set([
    'register_member',
    'approve_member',
    'update_member',
    'reset_member_password',
    'freeze_or_renew_member',
    'check_in',
    'check_out',
    'record_payment',
    'assign_pt_package',
    'update_ongoing_pt_package',
    'schedule_pt_session',
    'update_pt_status',
    'onboard_trainer',
    'staff_shift_action',
  ]),
  trainer: new Set([
    'check_in',
    'check_out',
    'update_body_stats',
    'log_pt_session',
    'update_pt_status',
    'staff_shift_action',
    'save_assessment_draft',
    'submit_assessment',
    'review_parq_assessment',
    'save_trainer_observation',
    'save_fitness_assessment',
  ]),
  consultant: new Set([
    'check_in',
    'check_out',
    'schedule_pt_session',
    'update_pt_status',
    'staff_shift_action',
    'save_assessment_draft',
    'submit_assessment',
    'review_parq_assessment',
    'save_trainer_observation',
  ]),
  member: new Set([]),
};

export function canPerformAction(role: UserRole, action: string): boolean {
  return ROLE_ACTION_ALLOWLIST[role]?.has(action) ?? false;
}

export function isBranchOwnershipAllowed(params: {
  role: UserRole;
  actorBranchId: number | null;
  targetBranchId: number | null;
  allowCrossBranchCheckIn?: boolean;
}): boolean {
  if (params.allowCrossBranchCheckIn) return true;
  if (!ROLE_META[params.role].isBranchLocked) return true;
  if (!params.actorBranchId) return true;
  if (params.targetBranchId === null) return false;
  return params.actorBranchId === params.targetBranchId;
}

export function canAssignTargetRole(
  actorRole: UserRole,
  targetRole: UserRole,
  existingRole: UserRole,
): boolean {
  if (actorRole === 'super_admin') return true;
  if (actorRole !== 'gym_owner') return false;
  if (existingRole === 'super_admin' || targetRole === 'super_admin') return false;
  return true;
}

export function resolveMemberRegistrationStatus(actorRole: UserRole): 'Active' | 'Pending Approval' {
  return actorRole === 'front_desk' ? 'Pending Approval' : 'Active';
}

export function isWebsiteSignupMember(member: { planName?: string | null; healthNotes?: string | null }): boolean {
  const planName = (member.planName ?? '').trim().toLowerCase();
  const notes = (member.healthNotes ?? '').toLowerCase();
  return planName === 'pending assignment' || notes.includes('self-registered via website');
}

export function canApprovePendingMember(params: {
  actorRole: UserRole;
  isWebsiteSignup: boolean;
}): { ok: boolean; error?: string } {
  const meta = ROLE_META[params.actorRole];
  if (params.isWebsiteSignup) {
    if (!meta.canApproveWebsiteMember) {
      return {
        ok: false,
        error: 'Forbidden: Your role cannot approve website self-registrations.',
      };
    }
    return { ok: true };
  }
  if (!meta.canApproveDeskMember) {
    return {
      ok: false,
      error: 'Forbidden: Members registered by Front Desk require Branch Manager or Admin approval.',
    };
  }
  return { ok: true };
}

export function resolveStaffOnboardingDecision(params: {
  actorRole: UserRole;
  actorBranchId: number | null;
  requestedBranchId: number;
  requestedActive?: boolean;
}): {
  ok: boolean;
  branchId: number;
  isActive: boolean;
  canSetCommission: boolean;
  error?: string;
} {
  const meta = ROLE_META[params.actorRole];
  if (!meta.canOnboardStaff) {
    return {
      ok: false,
      branchId: params.requestedBranchId,
      isActive: false,
      canSetCommission: false,
      error: 'Forbidden: Your role cannot onboard trainers or consultants.',
    };
  }

  const effectiveBranchId =
    meta.isBranchLocked && params.actorBranchId ? params.actorBranchId : params.requestedBranchId;

  if (
    meta.isBranchLocked &&
    params.actorBranchId &&
    params.requestedBranchId &&
    params.requestedBranchId !== params.actorBranchId
  ) {
    return {
      ok: false,
      branchId: effectiveBranchId,
      isActive: false,
      canSetCommission: false,
      error: 'Forbidden: You can only onboard staff for your assigned branch.',
    };
  }

  if (!meta.canActivateStaff) {
    // Front Desk applications ALWAYS start as Pending Activation (isActive = false)
    return {
      ok: true,
      branchId: effectiveBranchId,
      isActive: false,
      canSetCommission: false,
    };
  }

  return {
    ok: true,
    branchId: effectiveBranchId,
    isActive: params.requestedActive ?? true,
    canSetCommission: meta.canViewCommission,
  };
}

export function evaluateBranchDeletion(params: {
  actorRole: UserRole;
  totalBranchesInTenant: number;
  linkedMembersCount: number;
  linkedTrainersCount: number;
  linkedUsersCount: number;
  linkedInvoicesCount: number;
  linkedAttendanceCount: number;
  linkedPtSessionsCount: number;
  linkedLeadsCount: number;
  linkedPurchasesCount: number;
  linkedAssessmentsCount: number;
}): { ok: boolean; error?: string } {
  if (!ROLE_META[params.actorRole].canDeleteBranches) {
    return {
      ok: false,
      error: 'Forbidden: Only Admin or Super Admin can delete branches.',
    };
  }
  if (params.totalBranchesInTenant <= 1) {
    return {
      ok: false,
      error: 'Cannot delete the last remaining branch for this gym.',
    };
  }

  const blockers: string[] = [];
  if (params.linkedMembersCount > 0) blockers.push(`${params.linkedMembersCount} member(s)`);
  if (params.linkedTrainersCount > 0) blockers.push(`${params.linkedTrainersCount} trainer/consultant record(s)`);
  if (params.linkedUsersCount > 0) blockers.push(`${params.linkedUsersCount} staff account(s)`);
  if (params.linkedInvoicesCount > 0) blockers.push(`${params.linkedInvoicesCount} invoice(s)`);
  if (params.linkedAttendanceCount > 0) blockers.push(`${params.linkedAttendanceCount} attendance log(s)`);
  if (params.linkedPtSessionsCount > 0) blockers.push(`${params.linkedPtSessionsCount} PT session(s)`);
  if (params.linkedPurchasesCount > 0) blockers.push(`${params.linkedPurchasesCount} PT package purchase(s)`);
  if (params.linkedLeadsCount > 0) blockers.push(`${params.linkedLeadsCount} lead(s)`);
  if (params.linkedAssessmentsCount > 0) blockers.push(`${params.linkedAssessmentsCount} assessment(s)`);

  if (blockers.length > 0) {
    return {
      ok: false,
      error: `Cannot delete branch while linked to ${blockers.join(', ')}. Reassign or remove them first.`,
    };
  }

  return { ok: true };
}

export function toIstDateKey(isoTimestamp: string): string {
  const ms = Date.parse(isoTimestamp);
  if (Number.isNaN(ms)) return '';
  // Asia/Kolkata is fixed UTC+05:30 (no DST)
  const istMs = ms + 330 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

export function resolveMemberByQrOrQuery<
  T extends { qrToken: string; memberCode: string },
>(members: T[], rawScan: string): T | null {
  const cleaned = rawScan.trim().toLowerCase();
  if (!cleaned) return null;

  const exactQr = members.find((m) => m.qrToken.trim().toLowerCase() === cleaned);
  if (exactQr) return exactQr;

  const exactCode = members.find((m) => m.memberCode.trim().toLowerCase() === cleaned);
  if (exactCode) return exactCode;

  return null;
}

export interface CrossBranchCheckInInfo {
  isVisitingBranch: boolean;
  unlocksSameDayPt: boolean;
  visitingNotice: string;
  branchLabel: string;
}

export function evaluateCrossBranchCheckIn(params: {
  memberHomeBranchId: number;
  memberHomeBranchName: string;
  checkInBranchId: number;
  checkInBranchName: string;
}): CrossBranchCheckInInfo {
  const isVisitingBranch = params.checkInBranchId !== params.memberHomeBranchId;
  if (isVisitingBranch) {
    return {
      isVisitingBranch: true,
      unlocksSameDayPt: true,
      visitingNotice: `Visiting ${params.checkInBranchName} (Home: ${params.memberHomeBranchName}) · Same-day PT program access active`,
      branchLabel: `${params.checkInBranchName} (Visiting · Home: ${params.memberHomeBranchName})`,
    };
  }
  return {
    isVisitingBranch: false,
    unlocksSameDayPt: false,
    visitingNotice: '',
    branchLabel: `${params.checkInBranchName} (Home branch)`,
  };
}

export function getSameDayVisitingBranchId(
  attendance: Array<{ memberId: number; branchId: number; checkInAt: string }>,
  memberId: number,
  homeBranchId: number,
  todayIstDateKey: string,
): number | null {
  if (!todayIstDateKey) return null;
  const todaysVisits = attendance
    .filter(
      (rec) =>
        rec.memberId === memberId &&
        rec.branchId !== homeBranchId &&
        toIstDateKey(rec.checkInAt) === todayIstDateKey,
    )
    .sort((a, b) => Date.parse(b.checkInAt) - Date.parse(a.checkInAt));
  return todaysVisits[0]?.branchId ?? null;
}

export function computeWorkoutDurationMinutes(
  checkInIso: string,
  checkOutIso: string | null | undefined,
): number {
  if (!checkOutIso) return 0;
  const start = Date.parse(checkInIso);
  const end = Date.parse(checkOutIso);
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 0;
  return Math.round((end - start) / 60000);
}

export function formatDurationMinutes(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  if (safe === 0) return '0m';
  const hours = Math.floor(safe / 60);
  const rem = safe % 60;
  if (hours === 0) return `${rem}m`;
  if (rem === 0) return `${hours}h`;
  return `${hours}h ${rem}m`;
}

export interface DailyAttendanceSummary<T> {
  dateKey: string;
  records: T[];
  visitCount: number;
  totalMinutes: number;
  hasActiveSession: boolean;
}

export function groupAttendanceByIstDate<
  T extends { checkInAt: string; checkOutAt: string | null },
>(records: T[]): Map<string, DailyAttendanceSummary<T>> {
  const map = new Map<string, DailyAttendanceSummary<T>>();
  for (const rec of records) {
    const key = toIstDateKey(rec.checkInAt);
    if (!key) continue;
    const dur = computeWorkoutDurationMinutes(rec.checkInAt, rec.checkOutAt);
    const existing = map.get(key);
    if (existing) {
      existing.records.push(rec);
      existing.visitCount += 1;
      existing.totalMinutes += dur;
      if (!rec.checkOutAt) existing.hasActiveSession = true;
    } else {
      map.set(key, {
        dateKey: key,
        records: [rec],
        visitCount: 1,
        totalMinutes: dur,
        hasActiveSession: !rec.checkOutAt,
      });
    }
  }
  for (const summary of map.values()) {
    summary.records.sort((a, b) => Date.parse(b.checkInAt) - Date.parse(a.checkInAt));
  }
  return map;
}

export function computeLiveTrainerStats<
  TTrainer extends { id: number; assignedMembersCount: number; sessionsDelivered: number },
>(
  trainerList: TTrainer[],
  memberList: Array<{ id: number; assignedTrainerId: number | null; status: string }>,
  purchaseList: Array<{ memberId: number; trainerId: number; status: string }>,
  sessionList: Array<{ trainerId: number; status: string }>,
): TTrainer[] {
  return trainerList.map((trainer) => {
    const uniqueClients = new Set<number>();
    for (const m of memberList) {
      if (m.assignedTrainerId === trainer.id && m.status !== 'Closed') {
        uniqueClients.add(m.id);
      }
    }
    for (const p of purchaseList) {
      if (p.trainerId === trainer.id && p.status !== 'Cancelled' && p.status !== 'Expired') {
        uniqueClients.add(p.memberId);
      }
    }
    const completedSessions = sessionList.filter(
      (s) => s.trainerId === trainer.id && s.status === 'Completed',
    ).length;
    return {
      ...trainer,
      assignedMembersCount: uniqueClients.size,
      sessionsDelivered: completedSessions,
    };
  });
}

export function canSchedulePtSessionForPair(params: {
  actorRole: UserRole;
  actorTrainerId: number | null;
  requestedTrainerId: number;
  member: { id: number; assignedTrainerId: number | null };
  memberPurchases: Array<{ memberId: number; trainerId: number; status: string }>;
  sessionType: 'PT' | 'Consultation' | string;
}): { ok: boolean; error?: string } {
  if (params.actorRole === 'member') {
    return { ok: false, error: 'Forbidden: Members cannot schedule PT sessions directly.' };
  }
  if (params.actorRole === 'trainer' && params.sessionType !== 'Consultation') {
    if (!params.actorTrainerId) {
      return {
        ok: false,
        error: 'Your trainer account is not linked to a coach profile yet. Contact your admin.',
      };
    }
    if (params.requestedTrainerId !== params.actorTrainerId) {
      return {
        ok: false,
        error: 'Trainers can only schedule PT sessions under their own coaching profile.',
      };
    }
    const isAssigned =
      params.member.assignedTrainerId === params.actorTrainerId ||
      params.memberPurchases.some(
        (p) =>
          p.memberId === params.member.id &&
          p.trainerId === params.actorTrainerId &&
          p.status !== 'Cancelled' &&
          p.status !== 'Expired',
      );
    if (!isAssigned) {
      return {
        ok: false,
        error: 'Trainers can only create PT sessions for members assigned to them.',
      };
    }
  }
  return { ok: true };
}

export function canResetMemberPassword(params: {
  actorRole: UserRole;
  actorBranchId: number | null;
  targetMemberBranchId: number;
}): { ok: boolean; error?: string } {
  const meta = ROLE_META[params.actorRole];
  if (!meta.canResetMemberPassword) {
    return {
      ok: false,
      error: 'Forbidden: Your role cannot reset member passwords.',
    };
  }
  if (meta.isBranchLocked && params.actorBranchId && params.actorBranchId !== params.targetMemberBranchId) {
    return {
      ok: false,
      error: 'Forbidden: You can only reset passwords for members in your assigned branch.',
    };
  }
  return { ok: true };
}

export function isLeadConverted(lead: { status?: string | null }): boolean {
  return (lead.status ?? '').trim().toLowerCase() === 'converted';
}

export function isTenantModuleEnabled(
  modulesJson: string | null | undefined,
  moduleKey: string,
  defaultValue = true,
): boolean {
  if (!modulesJson) return defaultValue;
  try {
    const parsed = JSON.parse(modulesJson) as Record<string, unknown>;
    if (typeof parsed[moduleKey] === 'boolean') {
      return parsed[moduleKey] as boolean;
    }
    return defaultValue;
  } catch {
    return defaultValue;
  }
}

export function isConsultationModuleEnabled(modulesJson: string | null | undefined): boolean {
  return isTenantModuleEnabled(modulesJson, 'consultations', true);
}

export function toggleTenantModuleJson(
  modulesJson: string | null | undefined,
  moduleKey: string,
  enabled: boolean,
): string {
  let base: Record<string, unknown> = {};
  if (modulesJson) {
    try {
      const parsed = JSON.parse(modulesJson);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        base = { ...(parsed as Record<string, unknown>) };
      }
    } catch {
      base = {};
    }
  }
  base[moduleKey] = enabled;
  return JSON.stringify(base);
}

export function getOngoingPtPurchase<
  T extends { memberId: number; status: string; remainingSessions?: number },
>(memberId: number, ptPurchases: T[]): T | null {
  return (
    ptPurchases.find(
      (p) =>
        p.memberId === memberId &&
        p.status !== 'Cancelled' &&
        p.status !== 'Expired' &&
        (p.remainingSessions === undefined || p.remainingSessions > 0 || p.status === 'Active'),
    ) ?? null
  );
}

export function isPtMember(
  memberId: number,
  ptPurchases: Array<{ memberId: number; status: string; remainingSessions?: number }>,
): boolean {
  return Boolean(getOngoingPtPurchase(memberId, ptPurchases));
}

export function getMemberTypeLabel(
  memberId: number,
  ptPurchases: Array<{ memberId: number; status: string; remainingSessions?: number }>,
): 'PT Member' | 'Regular' {
  return isPtMember(memberId, ptPurchases) ? 'PT Member' : 'Regular';
}

export function isPtQuestionnaireType(assessmentType: string): boolean {
  return (
    assessmentType === 'LIFESTYLE_HEALTH' ||
    assessmentType === 'EXERCISE_ATTITUDE' ||
    assessmentType === 'MUSCULOSKELETAL'
  );
}

export function isMemberAssignedToTrainer(
  member: { id: number; assignedTrainerId: number | null },
  trainerId: number | null,
  memberPurchases: Array<{ memberId: number; trainerId: number; status: string }>,
): boolean {
  if (!trainerId) return false;
  if (member.assignedTrainerId === trainerId) return true;
  return memberPurchases.some(
    (p) =>
      p.memberId === member.id &&
      p.trainerId === trainerId &&
      p.status !== 'Cancelled' &&
      p.status !== 'Expired',
  );
}

export function canFillAssessmentForm(params: {
  actorRole: UserRole;
  actorTrainerId: number | null;
  assessmentType: string;
  member: { id: number; assignedTrainerId: number | null };
  memberPurchases: Array<{ memberId: number; trainerId: number; status: string }>;
}): { ok: boolean; error?: string } {
  const { actorRole, actorTrainerId, assessmentType, member, memberPurchases } = params;

  if (actorRole === 'member') {
    return {
      ok: false,
      error: 'Read-only: Trainees can view assessments only. Your trainer fills these forms on your behalf.',
    };
  }
  if (actorRole === 'front_desk') {
    return {
      ok: false,
      error: 'Forbidden: Front desk cannot fill clinical or fitness assessments.',
    };
  }
  if (actorRole === 'super_admin' || actorRole === 'gym_owner' || actorRole === 'branch_manager') {
    return { ok: true };
  }

  // PT intake questionnaires: strictly assigned PT trainer only
  if (isPtQuestionnaireType(assessmentType)) {
    if (actorRole !== 'trainer') {
      return {
        ok: false,
        error: 'Only the assigned PT trainer can fill PT intake forms.',
      };
    }
    if (!isMemberAssignedToTrainer(member, actorTrainerId, memberPurchases)) {
      return {
        ok: false,
        error: 'Only the assigned PT trainer for this trainee can fill PT forms.',
      };
    }
    return { ok: true };
  }

  // PAR-Q: any trainer or consultant
  if (assessmentType === 'PARQ') {
    if (actorRole === 'trainer' || actorRole === 'consultant') {
      return { ok: true };
    }
    return { ok: false, error: 'Forbidden: Cannot fill PAR-Q.' };
  }

  // Fitness Test (A-M): any trainer
  if (assessmentType === 'FITNESS_TEST') {
    if (actorRole === 'trainer') {
      return { ok: true };
    }
    return { ok: false, error: 'Only trainers or managers can fill fitness assessments.' };
  }

  return { ok: false, error: 'Forbidden: Cannot fill this assessment.' };
}

export function computeAgeFromDob(
  dob: string | null | undefined,
  refDateIso?: string,
): number | null {
  if (!dob || !/^\d{4}-\d{2}-\d{2}$/.test(dob.trim())) return null;
  const [y, m, d] = dob.trim().split('-').map(Number);
  const birth = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(birth.getTime())) return null;
  const ref = refDateIso ? new Date(refDateIso) : new Date();
  if (Number.isNaN(ref.getTime())) return null;
  let age = ref.getUTCFullYear() - birth.getUTCFullYear();
  const monthDiff = ref.getUTCMonth() - birth.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && ref.getUTCDate() < birth.getUTCDate())) {
    age -= 1;
  }
  return age >= 0 && age <= 120 ? age : null;
}

export function resolveBodyStatsDisplay(params: {
  memberWeightKg: number | null | undefined;
  memberBodyFatPct: number | null | undefined;
  latestSnapshot?: { weightKg: number | null; bodyFatPct: number | null } | null;
}): {
  hasStats: boolean;
  weightKg: number | null;
  bodyFatPct: number | null;
  label: string;
} {
  const snapWeight = params.latestSnapshot?.weightKg ?? null;
  const snapBf = params.latestSnapshot?.bodyFatPct ?? null;
  const rawWeight = params.memberWeightKg && params.memberWeightKg > 0 ? params.memberWeightKg : null;
  const rawBf = params.memberBodyFatPct && params.memberBodyFatPct > 0 ? params.memberBodyFatPct : null;

  const weightKg = snapWeight && snapWeight > 0 ? snapWeight : rawWeight;
  const bodyFatPct = snapBf && snapBf > 0 ? snapBf : rawBf;

  if (!weightKg && !bodyFatPct) {
    return { hasStats: false, weightKg: null, bodyFatPct: null, label: 'Not recorded' };
  }
  const parts: string[] = [];
  if (weightKg) parts.push(`${weightKg}kg`);
  if (bodyFatPct) parts.push(`${bodyFatPct}%`);
  return { hasStats: true, weightKg, bodyFatPct, label: parts.join(' · ') };
}

export const WEEKDAY_CODES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export type WeekdayCode = (typeof WEEKDAY_CODES)[number];

export function formatTrainerAvailability(params: {
  days: string[];
  startTime: string;
  endTime: string;
  hasSplit?: boolean;
  splitStart?: string;
  splitEnd?: string;
}): string {
  const ordered = WEEKDAY_CODES.filter((d) => params.days.includes(d));
  const activeDays = ordered.length > 0 ? ordered : (['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as WeekdayCode[]);

  let dayLabel: string;
  if (activeDays.length === 7) {
    dayLabel = 'Daily';
  } else if (
    activeDays.length === 6 &&
    activeDays[0] === 'Mon' &&
    activeDays[5] === 'Sat'
  ) {
    dayLabel = 'Mon–Sat';
  } else if (
    activeDays.length === 5 &&
    activeDays[0] === 'Mon' &&
    activeDays[4] === 'Fri'
  ) {
    dayLabel = 'Mon–Fri';
  } else {
    dayLabel = activeDays.join(', ');
  }

  const start = params.startTime.trim() || '06:00';
  const end = params.endTime.trim() || '11:00';
  const splitValid =
    Boolean(params.hasSplit) &&
    Boolean(params.splitStart?.trim()) &&
    Boolean(params.splitEnd?.trim());
  const timeLabel = splitValid
    ? `${start}–${end} & ${params.splitStart!.trim()}–${params.splitEnd!.trim()}`
    : `${start}–${end}`;

  return `${dayLabel} · ${timeLabel}`;
}

export function parseTrainerAvailability(raw: string): {
  days: WeekdayCode[];
  startTime: string;
  endTime: string;
  hasSplit: boolean;
  splitStart: string;
  splitEnd: string;
} {
  const text = (raw || '').trim();
  const defaults = {
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as WeekdayCode[],
    startTime: '06:00',
    endTime: '11:00',
    hasSplit: false,
    splitStart: '17:00',
    splitEnd: '21:00',
  };
  if (!text) return defaults;

  const [dayPartRaw, timePartRaw = ''] = text.split('·').map((s) => s.trim());
  let days: WeekdayCode[] = [];
  const lowerDay = dayPartRaw.toLowerCase();
  if (lowerDay.includes('daily') || lowerDay.includes('mon–sun') || lowerDay.includes('mon-sun')) {
    days = [...WEEKDAY_CODES];
  } else if (lowerDay.includes('mon–sat') || lowerDay.includes('mon-sat')) {
    days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  } else if (lowerDay.includes('mon–fri') || lowerDay.includes('mon-fri')) {
    days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  } else {
    days = WEEKDAY_CODES.filter((code) => lowerDay.includes(code.toLowerCase()));
  }
  if (days.length === 0) days = [...defaults.days];

  const rangeMatches = [...timePartRaw.matchAll(/(\d{1,2}:\d{2})\s*[–-]\s*(\d{1,2}:\d{2})/g)];
  const padTime = (t: string) => {
    const [h, m] = t.split(':');
    return `${h.padStart(2, '0')}:${m.padStart(2, '0')}`;
  };

  if (rangeMatches.length >= 2) {
    return {
      days,
      startTime: padTime(rangeMatches[0][1]),
      endTime: padTime(rangeMatches[0][2]),
      hasSplit: true,
      splitStart: padTime(rangeMatches[1][1]),
      splitEnd: padTime(rangeMatches[1][2]),
    };
  }
  if (rangeMatches.length === 1) {
    return {
      days,
      startTime: padTime(rangeMatches[0][1]),
      endTime: padTime(rangeMatches[0][2]),
      hasSplit: false,
      splitStart: '17:00',
      splitEnd: '21:00',
    };
  }
  return { ...defaults, days };
}

export function getMembersExpiringWithinDays<T extends { status: string; endDate: string }>(
  members: T[],
  todayKey: string,
  days = 5,
): Array<T & { daysLeft: number }> {
  const baseMs = Date.parse(`${todayKey}T00:00:00.000Z`);
  if (Number.isNaN(baseMs)) return [];
  const results: Array<T & { daysLeft: number }> = [];
  for (const m of members) {
    if (m.status !== 'Active') continue;
    const endKey = (m.endDate || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(endKey)) continue;
    const endMs = Date.parse(`${endKey}T00:00:00.000Z`);
    if (Number.isNaN(endMs)) continue;
    const daysLeft = Math.round((endMs - baseMs) / 86400000);
    if (daysLeft >= 0 && daysLeft <= days) {
      results.push({ ...m, daysLeft });
    }
  }
  return results.sort((a, b) => a.daysLeft - b.daysLeft);
}

export function canDeleteTrainerRole(role: UserRole): boolean {
  return role === 'super_admin' || role === 'gym_owner' || role === 'branch_manager';
}

export function parseShiftBreaks(breaksJson: string): Array<{ startAt: string; endAt: string | null }> {
  if (!breaksJson) return [];
  try {
    const parsed = JSON.parse(breaksJson);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.startAt === 'string')
      .map((item) => ({
        startAt: String(item.startAt),
        endAt: typeof item.endAt === 'string' ? item.endAt : null,
      }));
  } catch {
    return [];
  }
}

export function computeBreakMinutes(
  breaks: Array<{ startAt: string; endAt: string | null }>,
  nowIso?: string,
): number {
  const fallbackMs = nowIso ? Date.parse(nowIso) : Date.now();
  let totalMs = 0;
  for (const b of breaks) {
    const startMs = Date.parse(b.startAt);
    const endMs = b.endAt ? Date.parse(b.endAt) : fallbackMs;
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs > startMs) {
      totalMs += endMs - startMs;
    }
  }
  return Math.floor(totalMs / 60000);
}

export function buildStaffQrToken(staffRole: string, staffEmail: string, branchCode: string): string {
  const cleanRole = staffRole.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6) || 'STAFF';
  const cleanId = (staffEmail || 'staff')
    .split('@')[0]
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 12) || 'USER';
  const cleanBranch = (branchCode || 'MAIN').replace(/[^a-zA-Z0-9-]/g, '').toUpperCase().slice(0, 10);
  return `INDUSFIT:STAFF-${cleanRole}-${cleanId}:${cleanBranch}`;
}
