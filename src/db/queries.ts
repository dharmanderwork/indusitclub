import crypto from 'node:crypto';
import { and, count, desc, eq, isNull, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  assessments,
  attendanceRecords,
  auditLogs,
  branches,
  fitnessTestSnapshots,
  invoices,
  leads,
  members,
  membershipPlans,
  parqResponses,
  parqReviews,
  payments,
  ptPackages,
  ptPurchases,
  ptSessions,
  staffShifts,
  tenants,
  trainerSalaryPayments,
  trainers,
  users,
} from './schema.ts';
import {
  ensureDatabaseReady,
  getExtraTableSupport,
  getTrainerColumnSupport,
  getUserProfileColumnSupport,
} from './bootstrap.ts';
import { ensureSeeded } from './seed.ts';
import {
  getActiveClientSelector,
  isSuperAdminEmail,
  parseClientSelector,
} from '../lib/client-config.ts';
import {
  hashPassword,
  isValidEmail,
  normalizeEmail,
  validatePassword,
} from '../lib/auth-crypto.ts';
import {
  applyPaymentOrRefund,
  buildStaffQrToken,
  calculateGstInvoice,
  calculateMembershipEndDate,
  canApprovePendingMember,
  canAssignTargetRole,
  canDeleteTrainerRole,
  canFillAssessmentForm,
  canResetMemberPassword,
  canSchedulePtSessionForPair,
  computeLiveTrainerStats,
  deductPtSession,
  evaluateBranchDeletion,
  evaluateCheckInEligibility,
  evaluateCrossBranchCheckIn,
  formatInvoiceNumber,
  getOngoingPtPurchase,
  hasBookingConflict,
  isBranchOwnershipAllowed,
  isConsultationModuleEnabled,
  isLeadConverted,
  isWebsiteSignupMember,
  parseShiftBreaks,
  resolveMemberRegistrationStatus,
  resolveStaffOnboardingDecision,
  ROLE_META,
  toIstDateKey,
  toggleTenantModuleJson,
} from '../../lib/gym-rules';
import {
  calculateNextReassessmentDate,
  evaluateParqSubmission,
} from '../../lib/assessment-calc';
import { PT_ONLY_ASSESSMENT_TYPES } from '../../lib/assessment-config';
import type { StaffUserRecord, UserRole, WorkspaceBundle } from '../../lib/types';

function wrapDbError(context: string, error: unknown): never {
  console.error(`Database error (${context}):`, error);
  throw new Error('Database request could not be completed. Please try again.', { cause: error });
}

export async function resolveConfiguredTenant(overrideSelector?: string) {
  await ensureDatabaseReady({
    ensurePrimaryTenant: process.env['ALLOW_DEMO_SEED'] !== 'true',
  });
  await ensureSeeded();
  const selector = overrideSelector
    ? parseClientSelector(overrideSelector)
    : getActiveClientSelector();

  if (selector.tenantId !== null) {
    const [byId] = await db
      .select()
      .from(tenants)
      .where(eq(tenants.id, selector.tenantId))
      .limit(1);
    if (byId) return byId;
  }

  const [bySlug] = await db
    .select()
    .from(tenants)
    .where(eq(tenants.slug, selector.slug))
    .limit(1);
  if (bySlug) return bySlug;

  const [fallback] = await db.select().from(tenants).orderBy(tenants.id).limit(1);
  if (!fallback) {
    throw new Error('No gym client configured in database.');
  }
  return fallback;
}

export async function getPublicSiteData(overrideClientId?: string) {
  try {
    const activeTenant = await resolveConfiguredTenant(overrideClientId);

    const [tenantBranches, tenantPlans, tenantTrainers, tenantMembers, tenantPtPackages] =
      await Promise.all([
        db
          .select()
          .from(branches)
          .where(eq(branches.tenantId, activeTenant.id))
          .orderBy(branches.id),
        db
          .select()
          .from(membershipPlans)
          .where(
            and(
              eq(membershipPlans.tenantId, activeTenant.id),
              eq(membershipPlans.isActive, true),
            ),
          )
          .orderBy(membershipPlans.priceInr),
        db
          .select({
            id: trainers.id,
            tenantId: trainers.tenantId,
            branchId: trainers.branchId,
            fullName: trainers.fullName,
            roleType: trainers.roleType,
            speciality: trainers.speciality,
            certifications: trainers.certifications,
            bio: trainers.bio,
            availability: trainers.availability,
            consultationFeeInr: trainers.consultationFeeInr,
            commissionPct: trainers.commissionPct,
            ...(getTrainerColumnSupport().hasSalaryInr ? { salaryInr: trainers.salaryInr } : {}),
            assignedMembersCount: trainers.assignedMembersCount,
            sessionsDelivered: trainers.sessionsDelivered,
            retentionPct: trainers.retentionPct,
            isActive: trainers.isActive,
          })
          .from(trainers)
          .where(
            and(eq(trainers.tenantId, activeTenant.id), eq(trainers.isActive, true)),
          )
          .orderBy(trainers.id),
        db
          .select({ id: members.id, status: members.status })
          .from(members)
          .where(and(eq(members.tenantId, activeTenant.id), isNull(members.deletedAt))),
        db
          .select()
          .from(ptPackages)
          .where(eq(ptPackages.tenantId, activeTenant.id))
          .orderBy(ptPackages.priceInr),
      ]);

    const totalCapacity = tenantBranches.reduce((sum, b) => sum + b.capacity, 0);

    return {
      tenant: activeTenant,
      branches: tenantBranches,
      plans: tenantPlans,
      trainers: tenantTrainers,
      ptPackages: tenantPtPackages,
      stats: {
        branchCount: tenantBranches.length,
        activeMemberCount: tenantMembers.filter((m) => m.status === 'Active').length,
        trainerCount: tenantTrainers.length,
        totalCapacity,
      },
    };
  } catch (error) {
    wrapDbError('getPublicSiteData', error);
  }
}

export async function createPublicLead(input: {
  fullName: string;
  phone: string;
  email: string;
  interestedPlan: string;
  preferredBranch: string;
  notes?: string;
}) {
  try {
    const tenant = await resolveConfiguredTenant();

    const tenantBranches = await db
      .select()
      .from(branches)
      .where(eq(branches.tenantId, tenant.id));
    const matchedBranch =
      tenantBranches.find((b) => b.name === input.preferredBranch) ?? tenantBranches[0];

    const [created] = await db
      .insert(leads)
      .values({
        tenantId: tenant.id,
        branchId: matchedBranch?.id ?? null,
        fullName: input.fullName.trim().slice(0, 120),
        phone: input.phone.trim().slice(0, 32),
        email: input.email.trim().toLowerCase().slice(0, 160),
        interestedPlan: input.interestedPlan.trim().slice(0, 120),
        preferredBranch: (matchedBranch?.name ?? input.preferredBranch).slice(0, 120),
        source: 'Website',
        status: 'New',
        notes: (input.notes ?? '').trim().slice(0, 500),
      })
      .returning();

    return created;
  } catch (error) {
    wrapDbError('createPublicLead', error);
  }
}

export async function ensureMemberProfileForAuthUser(params: {
  tenantId: number;
  email: string;
  name: string;
}) {
  const normalizedEmail = params.email.trim().toLowerCase();
  const existing = await db
    .select()
    .from(members)
    .where(
      and(
        eq(members.tenantId, params.tenantId),
        eq(members.email, normalizedEmail),
        isNull(members.deletedAt),
      ),
    )
    .limit(1);

  if (existing[0]) return existing[0];

  const [tenant] = await db
    .select()
    .from(tenants)
    .where(eq(tenants.id, params.tenantId))
    .limit(1);
  const [branch] = await db
    .select()
    .from(branches)
    .where(eq(branches.tenantId, params.tenantId))
    .orderBy(branches.id)
    .limit(1);

  if (!tenant || !branch) return null;

  const tenantMembers = await db
    .select({ id: members.id })
    .from(members)
    .where(eq(members.tenantId, params.tenantId));
  const prefix = tenant.invoicePrefix.split('/')[0] || 'IFC';
  const memberCode = `${prefix}-${1001 + tenantMembers.length}`;
  const startDate = new Date().toISOString().slice(0, 10);

  const [created] = await db
    .insert(members)
    .values({
      tenantId: tenant.id,
      branchId: branch.id,
      memberCode,
      qrToken: `${tenant.slug.toUpperCase()}:${memberCode}:${branch.code}`,
      fullName: params.name || normalizedEmail.split('@')[0] || 'Gym Member',
      gender: 'Prefer not to say',
      phone: '+91 00000 00000',
      email: normalizedEmail,
      address: branch.city,
      emergencyContact: '',
      status: 'Pending Approval',
      planId: null,
      planName: 'Pending Assignment',
      startDate,
      endDate: startDate,
      frozenDays: 0,
      goals: 'Strength & General Fitness',
      healthNotes: 'Self-registered via website member portal',
    })
    .returning();

  return created;
}

export async function getOrCreateAuthUser(uid: string, email: string, name: string) {
  try {
    const activeTenant = await resolveConfiguredTenant();
    const normalizedEmail = email.trim().toLowerCase();
    const isSuperAdmin = isSuperAdminEmail(normalizedEmail);
    const assignedRole: UserRole = isSuperAdmin ? 'super_admin' : 'member';
    const displayName = name || normalizedEmail.split('@')[0] || 'Club Member';

    const profileCols = getUserProfileColumnSupport();
    const userSelectCols = {
      id: users.id,
      uid: users.uid,
      tenantId: users.tenantId,
      branchId: users.branchId,
      name: users.name,
      email: users.email,
      phone: users.phone,
      role: users.role,
      passwordHash: users.passwordHash,
      createdAt: users.createdAt,
      ...(profileCols.hasGender ? { gender: users.gender } : {}),
      ...(profileCols.hasDob ? { dob: users.dob } : {}),
    };

    const existing = await db
      .select(userSelectCols)
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    let userRow = existing[0];

    if (!userRow) {
      const [inserted] = await db
        .insert(users)
        .values({
          uid,
          tenantId: activeTenant.id,
          name: displayName,
          email: normalizedEmail,
          role: assignedRole,
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            email: normalizedEmail,
            name: displayName,
            ...(isSuperAdmin ? { role: 'super_admin' } : {}),
          },
        })
        .returning(userSelectCols);
      userRow = inserted;
    } else {
      const nextRole = isSuperAdmin ? 'super_admin' : userRow.role;
      const nextTenantId = isSuperAdmin ? userRow.tenantId : activeTenant.id;
      const [updated] = await db
        .update(users)
        .set({
          email: normalizedEmail,
          name: displayName,
          role: nextRole,
          tenantId: nextTenantId,
        })
        .where(eq(users.id, userRow.id))
        .returning(userSelectCols);
      userRow = updated ?? userRow;
    }

    if (userRow.role === 'member') {
      await ensureMemberProfileForAuthUser({
        tenantId: activeTenant.id,
        email: normalizedEmail,
        name: displayName,
      });
    }

    return userRow;
  } catch (error) {
    wrapDbError('getOrCreateAuthUser', error);
  }
}

export async function getWorkspaceBundle(
  requestedTenantId?: number,
  options?: {
    role?: UserRole;
    memberEmail?: string;
    branchId?: number | null;
    includeAllTenants?: boolean;
  },
): Promise<WorkspaceBundle> {
  try {
    const configuredTenant = await resolveConfiguredTenant();
    const allTenants = await db.select().from(tenants).orderBy(tenants.id);
    if (allTenants.length === 0) throw new Error('No tenants found.');

    const canSwitchTenants = options?.includeAllTenants !== false;
    const targetTenant = canSwitchTenants
      ? (requestedTenantId
          ? allTenants.find((t) => t.id === requestedTenantId)
          : undefined) ?? configuredTenant
      : allTenants.find((t) => t.id === (requestedTenantId ?? configuredTenant.id)) ??
        configuredTenant;
    const tid = targetTenant.id;

    const [
      tenantBranches,
      tenantPlans,
      tenantTrainers,
      tenantMembers,
      tenantInvoices,
      tenantPayments,
      tenantAttendance,
      tenantPackages,
      tenantPurchases,
      tenantSessions,
      tenantLeads,
      tenantAudit,
      tenantAssessments,
      tenantParqResponses,
      tenantParqReviews,
      tenantSnapshots,
      tenantUsers,
    ] = await Promise.all([
      db.select().from(branches).where(eq(branches.tenantId, tid)).orderBy(branches.id),
      db
        .select()
        .from(membershipPlans)
        .where(eq(membershipPlans.tenantId, tid))
        .orderBy(membershipPlans.priceInr),
      db
        .select({
          id: trainers.id,
          tenantId: trainers.tenantId,
          branchId: trainers.branchId,
          fullName: trainers.fullName,
          roleType: trainers.roleType,
          speciality: trainers.speciality,
          certifications: trainers.certifications,
          bio: trainers.bio,
          availability: trainers.availability,
          consultationFeeInr: trainers.consultationFeeInr,
          commissionPct: trainers.commissionPct,
          ...(getTrainerColumnSupport().hasSalaryInr ? { salaryInr: trainers.salaryInr } : {}),
          assignedMembersCount: trainers.assignedMembersCount,
          sessionsDelivered: trainers.sessionsDelivered,
          retentionPct: trainers.retentionPct,
          isActive: trainers.isActive,
        })
        .from(trainers)
        .where(eq(trainers.tenantId, tid))
        .orderBy(trainers.id),
      db
        .select()
        .from(members)
        .where(and(eq(members.tenantId, tid), isNull(members.deletedAt)))
        .orderBy(desc(members.id)),
      db
        .select()
        .from(invoices)
        .where(and(eq(invoices.tenantId, tid), isNull(invoices.deletedAt)))
        .orderBy(desc(invoices.id)),
      db
        .select()
        .from(payments)
        .where(eq(payments.tenantId, tid))
        .orderBy(desc(payments.id)),
      db
        .select()
        .from(attendanceRecords)
        .where(eq(attendanceRecords.tenantId, tid))
        .orderBy(desc(attendanceRecords.checkInAt))
        .limit(400),
      db.select().from(ptPackages).where(eq(ptPackages.tenantId, tid)).orderBy(ptPackages.id),
      db.select().from(ptPurchases).where(eq(ptPurchases.tenantId, tid)).orderBy(desc(ptPurchases.id)),
      db.select().from(ptSessions).where(eq(ptSessions.tenantId, tid)).orderBy(desc(ptSessions.id)),
      db.select().from(leads).where(eq(leads.tenantId, tid)).orderBy(desc(leads.id)),
      db
        .select()
        .from(auditLogs)
        .where(eq(auditLogs.tenantId, tid))
        .orderBy(desc(auditLogs.id))
        .limit(40),
      db
        .select()
        .from(assessments)
        .where(and(eq(assessments.tenantId, tid), isNull(assessments.deletedAt)))
        .orderBy(desc(assessments.id)),
      db
        .select()
        .from(parqResponses)
        .where(eq(parqResponses.tenantId, tid))
        .orderBy(desc(parqResponses.id)),
      db
        .select()
        .from(parqReviews)
        .where(eq(parqReviews.tenantId, tid))
        .orderBy(desc(parqReviews.id)),
      db
        .select()
        .from(fitnessTestSnapshots)
        .where(eq(fitnessTestSnapshots.tenantId, tid))
        .orderBy(desc(fitnessTestSnapshots.assessmentDate), desc(fitnessTestSnapshots.id)),
      db
        .select({
          id: users.id,
          tenantId: users.tenantId,
          branchId: users.branchId,
          name: users.name,
          email: users.email,
          phone: users.phone,
          ...(getUserProfileColumnSupport().hasGender ? { gender: users.gender } : {}),
          ...(getUserProfileColumnSupport().hasDob ? { dob: users.dob } : {}),
          role: users.role,
          createdAt: users.createdAt,
        })
        .from(users)
        .where(eq(users.tenantId, tid))
        .orderBy(desc(users.id)),
    ]);

    let scopedMembers = tenantMembers;
    let scopedInvoices = tenantInvoices;
    let scopedPayments = tenantPayments;
    let scopedAttendance = tenantAttendance;
    let scopedPurchases = tenantPurchases;
    let scopedSessions = tenantSessions;
    let scopedLeads = tenantLeads;
    let scopedAudit = tenantAudit;
    let scopedAssessments = tenantAssessments.map((a) => ({
      ...a,
      submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
      reviewedAt: a.reviewedAt ? a.reviewedAt.toISOString() : null,
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
      isRedacted: false,
    }));
    let scopedParqResponses = tenantParqResponses.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    }));
    let scopedParqReviews = tenantParqReviews.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    }));
    let scopedSnapshots = tenantSnapshots.map((s) => ({
      ...s,
      recordedAt: s.recordedAt.toISOString(),
    }));

    const role = options?.role;
    const roleMeta = role && role in ROLE_META ? ROLE_META[role] : undefined;
    const assignedBranchId = options?.branchId ?? null;
    let scopedUsers: StaffUserRecord[] | undefined = undefined;

    // Strict member privacy scoping: authenticated members only receive their own records (NO pricing/billing)
    if (role === 'member' && options?.memberEmail) {
      const normalized = options.memberEmail.trim().toLowerCase();
      const ownMember = tenantMembers.find(
        (m) => m.email.trim().toLowerCase() === normalized,
      );
      if (ownMember) {
        const isPtClient = tenantPurchases.some((p) => p.memberId === ownMember.id);
        scopedMembers = [ownMember];
        scopedAttendance = tenantAttendance.filter((a) => a.memberId === ownMember.id);
        scopedPurchases = tenantPurchases.filter((p) => p.memberId === ownMember.id);
        scopedSessions = tenantSessions.filter((s) => s.memberId === ownMember.id);
        scopedAssessments = scopedAssessments.filter(
          (a) =>
            a.memberId === ownMember.id &&
            (isPtClient || !PT_ONLY_ASSESSMENT_TYPES.includes(a.assessmentType as (typeof PT_ONLY_ASSESSMENT_TYPES)[number])),
        );
        scopedParqResponses = scopedParqResponses.filter((r) => r.memberId === ownMember.id);
        scopedParqReviews = scopedParqReviews.filter((r) => r.memberId === ownMember.id);
        scopedSnapshots = scopedSnapshots.filter((s) => s.memberId === ownMember.id);
      } else {
        scopedMembers = [];
        scopedAttendance = [];
        scopedPurchases = [];
        scopedSessions = [];
        scopedAssessments = [];
        scopedParqResponses = [];
        scopedParqReviews = [];
        scopedSnapshots = [];
      }
      scopedInvoices = [];
      scopedPayments = [];
      scopedLeads = [];
      scopedAudit = [];
    } else if (role === 'front_desk') {
      // Front Desk sees PAR-Q clearance status only; sensitive health answers, notes, and fitness test details are redacted.
      // Keep website self-signup tag readable inside approval workflow via planName='Pending Assignment' without leaking medical notes.
      scopedMembers = tenantMembers.map((m) => ({
        ...m,
        healthNotes: isWebsiteSignupMember(m) ? 'Self-registered via website member portal' : '',
      }));
      if (assignedBranchId) {
        scopedInvoices = tenantInvoices.filter((i) => i.branchId === assignedBranchId);
        scopedPayments = tenantPayments.filter((p) => p.branchId === assignedBranchId);
        scopedAttendance = tenantAttendance.filter((a) => a.branchId === assignedBranchId);
        scopedPurchases = tenantPurchases.filter((p) => p.branchId === assignedBranchId);
        scopedSessions = tenantSessions.filter((s) => s.branchId === assignedBranchId);
        scopedLeads = tenantLeads.filter((l) => l.branchId === assignedBranchId);
      }
      scopedAssessments = scopedAssessments.map((a) => ({
        ...a,
        payloadJson: '{}',
        trainerNotes: '',
        notes: '',
        isRedacted: true,
      }));
      scopedParqResponses = [];
      scopedParqReviews = [];
      scopedSnapshots = [];
      scopedAudit = [];
    } else if (role === 'branch_manager' || role === 'trainer' || role === 'consultant') {
      if (assignedBranchId) {
        scopedMembers = tenantMembers.filter((m) => m.branchId === assignedBranchId);
        scopedInvoices = tenantInvoices.filter((i) => i.branchId === assignedBranchId);
        scopedPayments = tenantPayments.filter((p) => p.branchId === assignedBranchId);
        scopedAttendance = tenantAttendance.filter((a) => a.branchId === assignedBranchId);
        scopedPurchases = tenantPurchases.filter((p) => p.branchId === assignedBranchId);
        scopedSessions = tenantSessions.filter((s) => s.branchId === assignedBranchId);
        scopedAssessments = scopedAssessments.filter((a) => a.branchId === assignedBranchId);
        const allowedMemberIds = new Set(scopedMembers.map((m) => m.id));
        scopedParqResponses = scopedParqResponses.filter((r) => allowedMemberIds.has(r.memberId));
        scopedParqReviews = scopedParqReviews.filter((r) => allowedMemberIds.has(r.memberId));
        scopedSnapshots = scopedSnapshots.filter((s) => s.branchId === assignedBranchId);
        scopedLeads = tenantLeads.filter((l) => l.branchId === assignedBranchId);
      }
      if (role === 'trainer' || role === 'consultant') {
        if (role === 'trainer' && options?.memberEmail) {
          const userMatch = tenantUsers.find(
            (u) => u.email.trim().toLowerCase() === options.memberEmail?.trim().toLowerCase(),
          );
          const matchedTrainer = userMatch
            ? tenantTrainers.find(
                (t) => t.fullName.trim().toLowerCase() === userMatch.name.trim().toLowerCase(),
              )
            : undefined;
          if (matchedTrainer) {
            const assignedIds = new Set(
              scopedMembers
                .filter((m) => m.assignedTrainerId === matchedTrainer.id)
                .map((m) => m.id),
            );
            for (const p of scopedPurchases) {
              if (p.trainerId === matchedTrainer.id) assignedIds.add(p.memberId);
            }
            scopedMembers = scopedMembers.filter((m) => assignedIds.has(m.id));
            scopedPurchases = scopedPurchases.filter(
              (p) => p.trainerId === matchedTrainer.id || assignedIds.has(p.memberId),
            );
            scopedSessions = scopedSessions.filter(
              (s) => s.trainerId === matchedTrainer.id || assignedIds.has(s.memberId),
            );
            scopedAssessments = scopedAssessments.filter((a) => assignedIds.has(a.memberId));
            scopedParqResponses = scopedParqResponses.filter((r) => assignedIds.has(r.memberId));
            scopedParqReviews = scopedParqReviews.filter((r) => assignedIds.has(r.memberId));
            scopedSnapshots = scopedSnapshots.filter((s) => assignedIds.has(s.memberId));
          }
        }
        scopedInvoices = [];
        scopedPayments = [];
        scopedLeads = [];
        scopedAudit = [];
      }
    }

    if (!roleMeta || roleMeta.canViewTeam) {
      const relevantUsers =
        role === 'branch_manager' && assignedBranchId
          ? tenantUsers.filter((u) => u.branchId === assignedBranchId)
          : tenantUsers;
      scopedUsers = relevantUsers.map((u) => ({
        id: u.id,
        tenantId: u.tenantId,
        branchId: u.branchId,
        name: u.name,
        email: u.email,
        phone: u.phone,
        gender: 'gender' in u && typeof u.gender === 'string' ? u.gender : '',
        dob: 'dob' in u && typeof u.dob === 'string' ? u.dob : '',
        role: (u.role as UserRole) in ROLE_META ? (u.role as UserRole) : 'member',
        createdAt: u.createdAt.toISOString(),
      }));
    }

    const canSeeCommission = !roleMeta || roleMeta.canViewCommission;
    const hidePricing = role === 'member' || role === 'trainer' || role === 'consultant';
    const liveTenantTrainers = computeLiveTrainerStats(
      tenantTrainers,
      tenantMembers,
      tenantPurchases,
      tenantSessions,
    );
    let relevantTrainers = liveTenantTrainers;
    if (role === 'member') {
      relevantTrainers = liveTenantTrainers.filter((t) => t.isActive);
    } else if (role === 'trainer' || role === 'consultant') {
      relevantTrainers = liveTenantTrainers.filter(
        (t) => t.isActive && (!assignedBranchId || t.branchId === assignedBranchId),
      );
    } else if ((role === 'branch_manager' || role === 'front_desk') && assignedBranchId) {
      relevantTrainers = liveTenantTrainers.filter((t) => t.branchId === assignedBranchId);
    }
    const extraTables = getExtraTableSupport();
    const canSeeSalaries = role === 'super_admin' || role === 'gym_owner' || role === 'branch_manager' || !role;
    const [rawSalaryPayments, rawStaffShifts] = await Promise.all([
      canSeeSalaries && extraTables.hasSalaryPaymentsTable
        ? db
            .select()
            .from(trainerSalaryPayments)
            .where(eq(trainerSalaryPayments.tenantId, tid))
            .orderBy(desc(trainerSalaryPayments.paidAt), desc(trainerSalaryPayments.id))
        : Promise.resolve([]),
      extraTables.hasStaffShiftsTable
        ? db
            .select()
            .from(staffShifts)
            .where(eq(staffShifts.tenantId, tid))
            .orderBy(desc(staffShifts.checkInAt), desc(staffShifts.id))
            .limit(200)
        : Promise.resolve([]),
    ]);

    const scopedSalaryPayments =
      role === 'branch_manager' && assignedBranchId
        ? rawSalaryPayments.filter((p) => p.branchId === assignedBranchId)
        : rawSalaryPayments;

    const scopedStaffShifts =
      role === 'member'
        ? []
        : role === 'front_desk' || role === 'trainer' || role === 'consultant'
          ? rawStaffShifts.filter(
              (s) =>
                (!assignedBranchId || s.branchId === assignedBranchId) &&
                (!options?.memberEmail ||
                  s.staffEmail.toLowerCase() === options.memberEmail.toLowerCase()),
            )
          : role === 'branch_manager' && assignedBranchId
            ? rawStaffShifts.filter((s) => s.branchId === assignedBranchId)
            : rawStaffShifts;

    const maskedTrainers = relevantTrainers.map((t) => ({
      ...t,
      commissionPct: canSeeCommission ? t.commissionPct : 0,
      salaryInr: canSeeSalaries
        ? 'salaryInr' in t && typeof t.salaryInr === 'number'
          ? t.salaryInr
          : 0
        : 0,
      consultationFeeInr: hidePricing ? 0 : t.consultationFeeInr,
    }));
    const maskedPlans = hidePricing
      ? tenantPlans.map((p) => ({ ...p, priceInr: 0, joiningFeeInr: 0 }))
      : tenantPlans;
    const maskedPackages = hidePricing
      ? tenantPackages.map((p) => ({ ...p, priceInr: 0 }))
      : tenantPackages;

    return {
      tenants: canSwitchTenants ? allTenants : [targetTenant],
      activeTenantId: tid,
      branches: tenantBranches,
      plans: maskedPlans,
      trainers: maskedTrainers,
      members: scopedMembers,
      invoices: scopedInvoices.map((inv) => ({
        ...inv,
        issuedAt: inv.issuedAt.toISOString(),
      })),
      payments: scopedPayments.map((p) => ({
        ...p,
        recordedAt: p.recordedAt.toISOString(),
      })),
      attendance: scopedAttendance.map((a) => ({
        ...a,
        checkInAt: a.checkInAt.toISOString(),
        checkOutAt: a.checkOutAt ? a.checkOutAt.toISOString() : null,
      })),
      ptPackages: maskedPackages,
      ptPurchases: scopedPurchases,
      ptSessions: scopedSessions,
      leads: scopedLeads.map((l) => ({
        ...l,
        createdAt: l.createdAt.toISOString(),
      })),
      auditLogs: scopedAudit.map((al) => ({
        ...al,
        createdAt: al.createdAt.toISOString(),
      })),
      assessments: scopedAssessments,
      parqResponses: scopedParqResponses,
      parqReviews: scopedParqReviews,
      fitnessTestSnapshots: scopedSnapshots,
      users: scopedUsers,
      salaryPayments: scopedSalaryPayments.map((p) => ({
        ...p,
        paidAt: p.paidAt.toISOString(),
      })),
      staffShifts: scopedStaffShifts.map((s) => ({
        ...s,
        checkInAt: s.checkInAt.toISOString(),
        checkOutAt: s.checkOutAt ? s.checkOutAt.toISOString() : null,
      })),
    };
  } catch (error) {
    wrapDbError('getWorkspaceBundle', error);
  }
}

export async function executeWorkspaceMutation(
  actor: { email: string; role: string; branchId?: number | null },
  tenantId: number,
  action: string,
  payload: Record<string, unknown>,
) {
  try {
    await ensureSeeded();
    const normalizedActorRole = String(actor.role ?? '').trim().toLowerCase() as UserRole;
    const actorRole = normalizedActorRole in ROLE_META ? normalizedActorRole : 'member';
    const actorMeta = ROLE_META[actorRole];
    const actorBranchId = actor.branchId ?? null;
    const assertBranch = (targetBranchId: number | null) =>
      isBranchOwnershipAllowed({ role: actorRole, actorBranchId, targetBranchId });

    const [tenant] = await db
      .select()
      .from(tenants)
      .where(eq(tenants.id, tenantId))
      .limit(1);
    if (!tenant) throw new Error('Tenant not found.');

    switch (action) {
      case 'register_member': {
        if (!actorMeta.canRegisterMember) {
          return { ok: false, error: 'Forbidden: Your role cannot register members.' };
        }
        const fullName = String(payload.fullName ?? '').trim();
        const phone = String(payload.phone ?? '').trim();
        const email = normalizeEmail(String(payload.email ?? ''));
        const password = String(payload.password ?? '');
        const branchId = Number(payload.branchId);
        if (!assertBranch(branchId)) {
          return { ok: false, error: 'Forbidden: You can only register members in your assigned branch.' };
        }
        const planId = Number(payload.planId);
        const assignedTrainerId = payload.assignedTrainerId ? Number(payload.assignedTrainerId) : null;
        const ptPackageId = payload.ptPackageId ? Number(payload.ptPackageId) : null;
        const discountInr = Math.max(0, Number(payload.discountInr ?? 0));
        const paymentMode = String(payload.paymentMode ?? 'UPI');
        const paidNowInput = Number(payload.paidNowInr ?? -1);
        const startDate = String(payload.startDate ?? new Date().toISOString().slice(0, 10));

        if (!fullName || !phone || !isValidEmail(email)) {
          return { ok: false, error: 'Name, phone, and a valid email address are required.' };
        }
        if (password) {
          const passCheck = validatePassword(password);
          if (!passCheck.ok) {
            return { ok: false, error: passCheck.error ?? 'Invalid portal password.' };
          }
        }

        const [plan] = await db
          .select()
          .from(membershipPlans)
          .where(and(eq(membershipPlans.id, planId), eq(membershipPlans.tenantId, tenantId)))
          .limit(1);
        const [branch] = await db
          .select()
          .from(branches)
          .where(and(eq(branches.id, branchId), eq(branches.tenantId, tenantId)))
          .limit(1);
        if (!plan || !branch) {
          return { ok: false, error: 'Valid branch and membership plan are required.' };
        }

        let validTrainer: typeof trainers.$inferSelect | null = null;
        if (assignedTrainerId) {
          const [t] = await db
            .select()
            .from(trainers)
            .where(and(eq(trainers.id, assignedTrainerId), eq(trainers.tenantId, tenantId)))
            .limit(1);
          if (t && t.isActive) validTrainer = t;
        }

        let validPtPackage: typeof ptPackages.$inferSelect | null = null;
        if (ptPackageId) {
          const [pkg] = await db
            .select()
            .from(ptPackages)
            .where(and(eq(ptPackages.id, ptPackageId), eq(ptPackages.tenantId, tenantId)))
            .limit(1);
          if (pkg) validPtPackage = pkg;
        }

        const leadId = payload.leadId ? Number(payload.leadId) : null;
        let convertingLead: typeof leads.$inferSelect | null = null;
        if (leadId) {
          const [foundLead] = await db
            .select()
            .from(leads)
            .where(and(eq(leads.id, leadId), eq(leads.tenantId, tenantId)))
            .limit(1);
          if (!foundLead) {
            return { ok: false, error: 'Selected website lead was not found.' };
          }
          if (isLeadConverted(foundLead)) {
            return { ok: false, error: 'This lead has already been converted to a member.' };
          }
          convertingLead = foundLead;
        }

        // Restrict-only flag: allows Super Admin testing Front Desk view to submit as Pending Approval
        const simulateDeskPending =
          actorRole === 'super_admin' && Boolean(payload.simulateDeskPending);
        const initialStatus = simulateDeskPending
          ? 'Pending Approval'
          : resolveMemberRegistrationStatus(actorRole);
        const existingMembers = await db
          .select({ id: members.id })
          .from(members)
          .where(eq(members.tenantId, tenantId));
        const seq = existingMembers.length + 1001;
        const prefix = tenant.invoicePrefix.split('/')[0] || 'MEM';
        const memberCode = `${prefix}-${seq}`;
        const endDate = calculateMembershipEndDate(startDate, plan.durationDays, 0);

        const [createdMember] = await db
          .insert(members)
          .values({
            tenantId,
            branchId: branch.id,
            memberCode,
            qrToken: `${tenant.slug.toUpperCase()}:${memberCode}:${branch.code}`,
            fullName,
            gender: String(payload.gender ?? 'Prefer not to say'),
            phone,
            email,
            address: String(payload.address ?? branch.city),
            emergencyContact: String(payload.emergencyContact ?? ''),
            status: initialStatus,
            planId: plan.id,
            planName: plan.name,
            startDate,
            endDate,
            frozenDays: 0,
            // Trainers are assigned ONLY when a PT package is enrolled.
            assignedTrainerId: validPtPackage && validTrainer ? validTrainer.id : null,
            goals: String(payload.goals ?? 'General Fitness'),
            healthNotes: String(payload.healthNotes ?? ''),
          })
          .returning();

        if (convertingLead) {
          const updatedNotes = [
            convertingLead.notes,
            `Converted to member ${memberCode}`,
          ]
            .filter(Boolean)
            .join(' · ');
          await db
            .update(leads)
            .set({ status: 'Converted', notes: updatedNotes })
            .where(and(eq(leads.id, convertingLead.id), eq(leads.tenantId, tenantId)));
        }

        // Create or link portal login account if a password was supplied
        if (password) {
          const passwordHash = hashPassword(password);
          const [existingUser] = await db
            .select({ id: users.id, role: users.role })
            .from(users)
            .where(eq(users.email, email))
            .limit(1);
          if (!existingUser) {
            await db.insert(users).values({
              uid: `local:${crypto.randomUUID()}`,
              tenantId,
              branchId: branch.id,
              name: fullName,
              email,
              phone,
              role: 'member',
              passwordHash,
            });
          } else if (existingUser.role === 'member') {
            await db
              .update(users)
              .set({ name: fullName, phone, branchId: branch.id, passwordHash })
              .where(eq(users.id, existingUser.id));
          }
        }

        if (validPtPackage && validTrainer) {
          const validUntil = calculateMembershipEndDate(startDate, validPtPackage.validityDays, 0);
          await db.insert(ptPurchases).values({
            tenantId,
            branchId: branch.id,
            memberId: createdMember.id,
            memberName: createdMember.fullName,
            packageId: validPtPackage.id,
            packageName: validPtPackage.name,
            trainerId: validTrainer.id,
            trainerName: validTrainer.fullName,
            totalSessions: validPtPackage.sessionsCount,
            remainingSessions: validPtPackage.sessionsCount,
            validUntil,
            status: initialStatus === 'Active' ? 'Active' : 'Pending',
          });
        }

        const subtotalInr =
          plan.priceInr + plan.joiningFeeInr + (validPtPackage ? validPtPackage.priceInr : 0);
        const gst = calculateGstInvoice({
          subtotalInr,
          discountInr,
          gstRate: tenant.gstRate,
        });
        const existingInvoices = await db
          .select({ id: invoices.id })
          .from(invoices)
          .where(eq(invoices.tenantId, tenantId));
        const invoiceNumber = formatInvoiceNumber(
          tenant.invoicePrefix,
          existingInvoices.length + 1,
        );
        const paidInr =
          paidNowInput >= 0 ? Math.min(gst.totalInr, Math.round(paidNowInput)) : gst.totalInr;
        const balanceDueInr = Math.max(0, gst.totalInr - paidInr);
        const invStatus = balanceDueInr === 0 ? 'Paid' : paidInr > 0 ? 'Partial' : 'Unpaid';

        const [createdInvoice] = await db
          .insert(invoices)
          .values({
            tenantId,
            branchId: branch.id,
            memberId: createdMember.id,
            memberName: createdMember.fullName,
            invoiceNumber,
            description: validPtPackage
              ? `${plan.name} + ${validPtPackage.name}`
              : `${plan.name} (${plan.durationDays} Days)`,
            category: 'Membership',
            subtotalInr,
            discountInr,
            gstRate: tenant.gstRate,
            gstAmountInr: gst.gstAmountInr,
            totalInr: gst.totalInr,
            paidInr,
            balanceDueInr,
            status: invStatus,
            dueDate: startDate,
          })
          .returning();

        if (paidInr > 0) {
          await db.insert(payments).values({
            tenantId,
            branchId: branch.id,
            invoiceId: createdInvoice.id,
            memberId: createdMember.id,
            amountInr: paidInr,
            paymentMode,
            referenceNo: `${paymentMode.toUpperCase().slice(0, 3)}-${Date.now().toString().slice(-6)}`,
            type: 'Payment',
            reason: 'New member registration settlement',
            approvedBy: actor.email,
          });
        }

        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: initialStatus === 'Active' ? 'MEMBER_REGISTERED' : 'MEMBER_PENDING_APPROVAL',
          entityType: 'Member',
          entityId: memberCode,
          details: `Registered ${fullName} on ${plan.name} (${initialStatus}, ${invoiceNumber}).`,
        });

        return {
          ok: true,
          member: createdMember,
          invoice: createdInvoice,
          warning:
            initialStatus === 'Pending Approval'
              ? 'Member submitted as Pending Approval. A Branch Manager or Admin must activate this membership.'
              : '',
        };
      }

      case 'approve_member': {
        const memberId = Number(payload.memberId);
        const [member] = await db
          .select()
          .from(members)
          .where(and(eq(members.id, memberId), eq(members.tenantId, tenantId)))
          .limit(1);
        if (!member) return { ok: false, error: 'Member not found.' };

        const isWebsiteSignup = isWebsiteSignupMember(member);
        const approvalCheck = canApprovePendingMember({ actorRole, isWebsiteSignup });
        if (!approvalCheck.ok) {
          return { ok: false, error: approvalCheck.error };
        }
        if (!isWebsiteSignup && !assertBranch(member.branchId)) {
          return { ok: false, error: 'Forbidden: Member belongs to another branch.' };
        }

        const requestedBranchId = Number(payload.branchId || member.branchId);
        const effectiveBranchId =
          actorMeta.isBranchLocked && actorBranchId ? actorBranchId : requestedBranchId;
        const [branch] = await db
          .select()
          .from(branches)
          .where(and(eq(branches.id, effectiveBranchId), eq(branches.tenantId, tenantId)))
          .limit(1);
        if (!branch) return { ok: false, error: 'Valid branch is required.' };

        const requestedPlanId = Number(payload.planId || member.planId);
        const [plan] = await db
          .select()
          .from(membershipPlans)
          .where(and(eq(membershipPlans.id, requestedPlanId), eq(membershipPlans.tenantId, tenantId)))
          .limit(1);
        if (!plan) return { ok: false, error: 'Please select a membership plan to approve.' };

        const phone = String(payload.phone ?? member.phone).trim() || member.phone;
        const gender = String(payload.gender ?? member.gender).trim() || member.gender;
        const goals = String(payload.goals ?? member.goals).trim() || member.goals;
        const assignedTrainerId =
          payload.assignedTrainerId === '' || payload.assignedTrainerId === undefined
            ? member.assignedTrainerId
            : Number(payload.assignedTrainerId) || null;
        const ptPackageId = payload.ptPackageId ? Number(payload.ptPackageId) : null;
        const startDate = new Date().toISOString().slice(0, 10);
        const endDate = calculateMembershipEndDate(startDate, plan.durationDays, 0);

        let validTrainer: typeof trainers.$inferSelect | null = null;
        if (assignedTrainerId) {
          const [t] = await db
            .select()
            .from(trainers)
            .where(and(eq(trainers.id, assignedTrainerId), eq(trainers.tenantId, tenantId)))
            .limit(1);
          if (t && t.isActive) validTrainer = t;
        }
        let validPtPackage: typeof ptPackages.$inferSelect | null = null;
        if (ptPackageId) {
          const [pkg] = await db
            .select()
            .from(ptPackages)
            .where(and(eq(ptPackages.id, ptPackageId), eq(ptPackages.tenantId, tenantId)))
            .limit(1);
          if (pkg) validPtPackage = pkg;
        }

        const [updated] = await db
          .update(members)
          .set({
            branchId: branch.id,
            phone,
            gender,
            goals,
            planId: plan.id,
            planName: plan.name,
            startDate,
            endDate,
            assignedTrainerId: validPtPackage && validTrainer ? validTrainer.id : null,
            status: 'Active',
            qrToken: `${tenant.slug.toUpperCase()}:${member.memberCode}:${branch.code}`,
            healthNotes: isWebsiteSignup ? '' : member.healthNotes,
          })
          .where(and(eq(members.id, member.id), eq(members.tenantId, tenantId)))
          .returning();

        // Keep user login branch synchronized with approved home branch
        await db
          .update(users)
          .set({ branchId: branch.id, phone })
          .where(
            and(
              eq(users.tenantId, tenantId),
              sql`LOWER(${users.email}) = LOWER(${member.email})`,
            ),
          );

        if (validPtPackage && validTrainer) {
          const validUntil = calculateMembershipEndDate(startDate, validPtPackage.validityDays, 0);
          await db.insert(ptPurchases).values({
            tenantId,
            branchId: branch.id,
            memberId: member.id,
            memberName: member.fullName,
            packageId: validPtPackage.id,
            packageName: validPtPackage.name,
            trainerId: validTrainer.id,
            trainerName: validTrainer.fullName,
            totalSessions: validPtPackage.sessionsCount,
            remainingSessions: validPtPackage.sessionsCount,
            validUntil,
            status: 'Active',
          });
        } else {
          await db
            .update(ptPurchases)
            .set({ status: 'Active', branchId: branch.id })
            .where(and(eq(ptPurchases.tenantId, tenantId), eq(ptPurchases.memberId, member.id)));
        }

        // Issue invoice & optional initial payment if none exists yet (e.g. website signup)
        const existingMemberInvoices = await db
          .select({ id: invoices.id })
          .from(invoices)
          .where(
            and(
              eq(invoices.tenantId, tenantId),
              eq(invoices.memberId, member.id),
              isNull(invoices.deletedAt),
            ),
          )
          .limit(1);

        if (existingMemberInvoices.length === 0) {
          const discountInr = Math.max(0, Number(payload.discountInr ?? 0));
          const paymentMode = String(payload.paymentMode ?? 'UPI');
          const paidNowInput = Number(payload.paidNowInr ?? -1);
          const subtotalInr =
            plan.priceInr + plan.joiningFeeInr + (validPtPackage ? validPtPackage.priceInr : 0);
          const gst = calculateGstInvoice({
            subtotalInr,
            discountInr,
            gstRate: tenant.gstRate,
          });
          const existingInvoices = await db
            .select({ id: invoices.id })
            .from(invoices)
            .where(eq(invoices.tenantId, tenantId));
          const invoiceNumber = formatInvoiceNumber(
            tenant.invoicePrefix,
            existingInvoices.length + 1,
          );
          const paidInr =
            paidNowInput >= 0 ? Math.min(gst.totalInr, Math.round(paidNowInput)) : 0;
          const balanceDueInr = Math.max(0, gst.totalInr - paidInr);
          const invStatus = balanceDueInr === 0 ? 'Paid' : paidInr > 0 ? 'Partial' : 'Unpaid';

          const [createdInvoice] = await db
            .insert(invoices)
            .values({
              tenantId,
              branchId: branch.id,
              memberId: member.id,
              memberName: member.fullName,
              invoiceNumber,
              description: validPtPackage
                ? `${plan.name} + ${validPtPackage.name}`
                : `${plan.name} (${plan.durationDays} Days)`,
              category: 'Membership',
              subtotalInr,
              discountInr,
              gstRate: tenant.gstRate,
              gstAmountInr: gst.gstAmountInr,
              totalInr: gst.totalInr,
              paidInr,
              balanceDueInr,
              status: invStatus,
              dueDate: startDate,
            })
            .returning();

          if (paidInr > 0) {
            await db.insert(payments).values({
              tenantId,
              branchId: branch.id,
              invoiceId: createdInvoice.id,
              memberId: member.id,
              amountInr: paidInr,
              paymentMode,
              referenceNo: `${paymentMode.toUpperCase().slice(0, 3)}-${Date.now().toString().slice(-6)}`,
              type: 'Payment',
              reason: 'Approval settlement payment',
              approvedBy: actor.email,
            });
          }
        }

        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'MEMBER_APPROVED',
          entityType: 'Member',
          entityId: member.memberCode,
          details: `Approved ${isWebsiteSignup ? 'website signup' : 'desk registration'} for ${member.fullName} on ${plan.name} (${branch.name}).`,
        });

        return { ok: true, member: updated };
      }

      case 'freeze_or_renew_member': {
        if (!actorMeta.canFreezeOrRenew) {
          return { ok: false, error: 'Forbidden: Your role cannot freeze or renew memberships.' };
        }
        const memberId = Number(payload.memberId);
        const mode = String(payload.mode ?? 'freeze');
        const days = Math.max(1, Number(payload.days ?? 14));
        const reason = String(payload.reason ?? 'Member request').trim();

        const [member] = await db
          .select()
          .from(members)
          .where(and(eq(members.id, memberId), eq(members.tenantId, tenantId)))
          .limit(1);
        if (!member) return { ok: false, error: 'Member not found.' };
        if (!assertBranch(member.branchId)) {
          return { ok: false, error: 'Forbidden: Member belongs to another branch.' };
        }
        if (member.status === 'Pending Approval') {
          return {
            ok: false,
            error: 'Cannot freeze or renew a Pending Approval member. Approve and activate first.',
          };
        }

        const nextEndDate = calculateMembershipEndDate(member.endDate, days, 0);
        const nextStatus = mode === 'freeze' ? 'Frozen' : 'Active';
        const nextFrozenDays = mode === 'freeze' ? member.frozenDays + days : member.frozenDays;

        await db
          .update(members)
          .set({ status: nextStatus, endDate: nextEndDate, frozenDays: nextFrozenDays })
          .where(and(eq(members.id, member.id), eq(members.tenantId, tenantId)));

        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: mode === 'freeze' ? 'MEMBERSHIP_FREEZE' : 'MEMBERSHIP_RENEW',
          entityType: 'Member',
          entityId: member.memberCode,
          details: `${mode === 'freeze' ? 'Frozen' : 'Extended'} by ${days} days to ${nextEndDate}. Reason: ${reason}`,
        });

        return { ok: true };
      }

      case 'update_member': {
        if (!actorMeta.canEditMember) {
          return { ok: false, error: 'Forbidden: Your role cannot edit member profiles.' };
        }
        const memberId = Number(payload.memberId);
        const [member] = await db
          .select()
          .from(members)
          .where(and(eq(members.id, memberId), eq(members.tenantId, tenantId)))
          .limit(1);
        if (!member) return { ok: false, error: 'Member not found.' };
        if (!assertBranch(member.branchId)) {
          return { ok: false, error: 'Forbidden: Member belongs to another branch.' };
        }

        const fullName = String(payload.fullName ?? member.fullName).trim();
        const phone = String(payload.phone ?? member.phone).trim();
        const nextEmailRaw = payload.email !== undefined ? String(payload.email) : member.email;
        const email = normalizeEmail(nextEmailRaw);
        if (!fullName || !phone || !isValidEmail(email)) {
          return { ok: false, error: 'Valid full name, phone number, and email are required.' };
        }

        const requestedBranchId = payload.branchId ? Number(payload.branchId) : member.branchId;
        const nextBranchId =
          actorMeta.isBranchLocked && actorBranchId ? actorBranchId : requestedBranchId;
        const [targetBranch] = await db
          .select()
          .from(branches)
          .where(and(eq(branches.id, nextBranchId), eq(branches.tenantId, tenantId)))
          .limit(1);
        if (!targetBranch) return { ok: false, error: 'Selected branch was not found.' };

        const existingMemberPurchases = await db
          .select()
          .from(ptPurchases)
          .where(and(eq(ptPurchases.tenantId, tenantId), eq(ptPurchases.memberId, member.id)));
        const ongoingPt = getOngoingPtPurchase(member.id, existingMemberPurchases);

        let assignedTrainerId: number | null = ongoingPt ? member.assignedTrainerId : null;
        if (payload.assignedTrainerId !== undefined) {
          if (payload.assignedTrainerId === null || payload.assignedTrainerId === '') {
            assignedTrainerId = null;
          } else {
            if (!ongoingPt) {
              return {
                ok: false,
                error: 'Cannot assign a trainer to a non-PT member. Assign a PT package first.',
              };
            }
            const tid = Number(payload.assignedTrainerId);
            const [trainerRow] = await db
              .select({ id: trainers.id, fullName: trainers.fullName, isActive: trainers.isActive })
              .from(trainers)
              .where(and(eq(trainers.id, tid), eq(trainers.tenantId, tenantId)))
              .limit(1);
            if (!trainerRow || !trainerRow.isActive) {
              return { ok: false, error: 'Selected trainer must be active in this gym.' };
            }
            assignedTrainerId = trainerRow.id;
            await db
              .update(ptPurchases)
              .set({ trainerId: trainerRow.id, trainerName: trainerRow.fullName })
              .where(eq(ptPurchases.id, ongoingPt.id));
          }
        }

        const nextDob = String(payload.dob ?? member.dob).trim() || member.dob;
        const nextGender = String(payload.gender ?? member.gender).trim() || member.gender;
        const nextAddress = String(payload.address ?? member.address).trim();
        const nextEmergency = String(payload.emergencyContact ?? member.emergencyContact).trim();
        const nextGoals = String(payload.goals ?? member.goals).trim();
        const nextHealthNotes = actorMeta.canAccessSensitiveAssessments
          ? String(payload.healthNotes ?? member.healthNotes).trim()
          : member.healthNotes;
        const parsedWeight =
          payload.weightKg !== undefined && payload.weightKg !== ''
            ? Number(payload.weightKg)
            : member.weightKg;
        const parsedBodyFat =
          payload.bodyFatPct !== undefined && payload.bodyFatPct !== ''
            ? Number(payload.bodyFatPct)
            : member.bodyFatPct;
        const nextWeightKg = Number.isFinite(parsedWeight)
          ? Math.max(0, Math.min(350, Math.round(parsedWeight)))
          : member.weightKg;
        const nextBodyFatPct = Number.isFinite(parsedBodyFat)
          ? Math.max(0, Math.min(75, Math.round(parsedBodyFat)))
          : member.bodyFatPct;

        const [updated] = await db
          .update(members)
          .set({
            fullName,
            phone,
            email,
            dob: nextDob,
            gender: nextGender,
            address: nextAddress,
            emergencyContact: nextEmergency,
            goals: nextGoals,
            healthNotes: nextHealthNotes,
            weightKg: nextWeightKg,
            bodyFatPct: nextBodyFatPct,
            branchId: targetBranch.id,
            assignedTrainerId,
            qrToken: `${tenant.slug.toUpperCase()}:${member.memberCode}:${targetBranch.code}`,
          })
          .where(and(eq(members.id, member.id), eq(members.tenantId, tenantId)))
          .returning();

        // Keep linked member login account in sync without escalating roles
        await db
          .update(users)
          .set({ name: fullName, phone, email, branchId: targetBranch.id })
          .where(
            and(
              eq(users.tenantId, tenantId),
              eq(users.role, 'member'),
              sql`LOWER(${users.email}) = LOWER(${member.email})`,
            ),
          );

        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'MEMBER_UPDATED',
          entityType: 'Member',
          entityId: member.memberCode,
          details: `Updated profile for ${fullName} (trainerId: ${assignedTrainerId ?? 'none'}, branch: ${targetBranch.name}).`,
        });

        return { ok: true, member: updated };
      }

      case 'update_body_stats': {
        const memberId = Number(payload.memberId);
        const [member] = await db
          .select()
          .from(members)
          .where(and(eq(members.id, memberId), eq(members.tenantId, tenantId)))
          .limit(1);
        if (!member) return { ok: false, error: 'Member not found.' };
        if (!assertBranch(member.branchId)) {
          return { ok: false, error: 'Forbidden: Member belongs to another branch.' };
        }
        const weightRaw = Number(payload.weightKg);
        const bodyFatRaw = Number(payload.bodyFatPct);
        const nextWeight = Number.isFinite(weightRaw)
          ? Math.max(0, Math.min(350, Math.round(weightRaw)))
          : member.weightKg;
        const nextBodyFat = Number.isFinite(bodyFatRaw)
          ? Math.max(0, Math.min(75, Math.round(bodyFatRaw)))
          : member.bodyFatPct;
        await db
          .update(members)
          .set({ weightKg: nextWeight, bodyFatPct: nextBodyFat })
          .where(and(eq(members.id, member.id), eq(members.tenantId, tenantId)));
        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'BODY_STATS_UPDATED',
          entityType: 'Member',
          entityId: member.memberCode,
          details: `Updated body stats for ${member.fullName}: ${nextWeight}kg · ${nextBodyFat}% body fat.`,
        });
        return { ok: true };
      }

      case 'assign_pt_package': {
        const memberId = Number(payload.memberId);
        const ptPackageId = Number(payload.ptPackageId ?? payload.packageId);
        const trainerId = Number(payload.trainerId);
        const paidNowInput = Number(payload.paidNowInr ?? -1);
        const paymentMode = String(payload.paymentMode ?? 'UPI');
        const discountInr = Math.max(0, Number(payload.discountInr ?? 0));

        const [member] = await db
          .select()
          .from(members)
          .where(and(eq(members.id, memberId), eq(members.tenantId, tenantId)))
          .limit(1);
        const [pkg] = await db
          .select()
          .from(ptPackages)
          .where(and(eq(ptPackages.id, ptPackageId), eq(ptPackages.tenantId, tenantId)))
          .limit(1);
        const [trainer] = await db
          .select()
          .from(trainers)
          .where(and(eq(trainers.id, trainerId), eq(trainers.tenantId, tenantId)))
          .limit(1);

        if (!member || !pkg || !trainer) {
          return { ok: false, error: 'Please select a valid member, PT package, and active trainer.' };
        }
        if (!trainer.isActive) {
          return { ok: false, error: 'Selected trainer must be active before assigning a PT package.' };
        }
        if (!assertBranch(member.branchId)) {
          return { ok: false, error: 'Forbidden: Member belongs to another branch.' };
        }

        const existingPurchases = await db
          .select()
          .from(ptPurchases)
          .where(and(eq(ptPurchases.tenantId, tenantId), eq(ptPurchases.memberId, member.id)));
        const existingOngoing = getOngoingPtPurchase(member.id, existingPurchases);
        if (existingOngoing) {
          return {
            ok: false,
            error: `This member already has an ongoing PT package ("${existingOngoing.packageName}"). Update that package instead.`,
          };
        }

        const startDate = new Date().toISOString().slice(0, 10);
        const validUntil = calculateMembershipEndDate(startDate, pkg.validityDays, 0);

        const [purchase] = await db
          .insert(ptPurchases)
          .values({
            tenantId,
            branchId: member.branchId,
            memberId: member.id,
            memberName: member.fullName,
            packageId: pkg.id,
            packageName: pkg.name,
            trainerId: trainer.id,
            trainerName: trainer.fullName,
            totalSessions: pkg.sessionsCount,
            remainingSessions: pkg.sessionsCount,
            validUntil,
            status: 'Active',
          })
          .returning();

        // Assigning a PT package always links the selected trainer and marks the trainee as a PT member.
        await db
          .update(members)
          .set({ assignedTrainerId: trainer.id })
          .where(and(eq(members.id, member.id), eq(members.tenantId, tenantId)));

        const gst = calculateGstInvoice({
          subtotalInr: pkg.priceInr,
          discountInr,
          gstRate: tenant.gstRate,
        });
        const existingInvoices = await db
          .select({ id: invoices.id })
          .from(invoices)
          .where(eq(invoices.tenantId, tenantId));
        const invoiceNumber = formatInvoiceNumber(
          tenant.invoicePrefix,
          existingInvoices.length + 1,
        );
        const paidInr =
          paidNowInput >= 0 ? Math.min(gst.totalInr, Math.round(paidNowInput)) : 0;
        const balanceDueInr = Math.max(0, gst.totalInr - paidInr);
        const invStatus = balanceDueInr === 0 ? 'Paid' : paidInr > 0 ? 'Partial' : 'Unpaid';

        const [inv] = await db
          .insert(invoices)
          .values({
            tenantId,
            branchId: member.branchId,
            memberId: member.id,
            memberName: member.fullName,
            invoiceNumber,
            description: `PT Package: ${pkg.name} (${pkg.sessionsCount} sessions) · ${trainer.fullName}`,
            category: 'Personal Training',
            subtotalInr: pkg.priceInr,
            discountInr,
            gstRate: tenant.gstRate,
            gstAmountInr: gst.gstAmountInr,
            totalInr: gst.totalInr,
            paidInr,
            balanceDueInr,
            status: invStatus,
            dueDate: startDate,
          })
          .returning();

        if (paidInr > 0) {
          await db.insert(payments).values({
            tenantId,
            branchId: member.branchId,
            invoiceId: inv.id,
            memberId: member.id,
            amountInr: paidInr,
            paymentMode,
            referenceNo: `PT-${Date.now().toString().slice(-6)}`,
            type: 'Payment',
            reason: `PT enrollment (${pkg.name})`,
            approvedBy: actor.email,
          });
        }

        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'PT_PACKAGE_ASSIGNED',
          entityType: 'Member',
          entityId: member.memberCode,
          details: `Assigned ${pkg.name} (${pkg.sessionsCount} sessions) with ${trainer.fullName}. Invoice ${invoiceNumber}.`,
        });

        return { ok: true, purchase };
      }

      case 'update_ongoing_pt_package': {
        const purchaseId = Number(payload.purchaseId);
        const [existing] = await db
          .select()
          .from(ptPurchases)
          .where(and(eq(ptPurchases.id, purchaseId), eq(ptPurchases.tenantId, tenantId)))
          .limit(1);
        if (!existing) {
          return { ok: false, error: 'Ongoing PT package not found.' };
        }
        if (!assertBranch(existing.branchId)) {
          return { ok: false, error: 'Forbidden: Member belongs to another branch.' };
        }

        const [member] = await db
          .select()
          .from(members)
          .where(and(eq(members.id, existing.memberId), eq(members.tenantId, tenantId)))
          .limit(1);
        if (!member) {
          return { ok: false, error: 'Linked member not found.' };
        }

        if (payload.cancel === true || payload.status === 'Cancelled') {
          await db
            .update(ptPurchases)
            .set({ status: 'Cancelled' })
            .where(eq(ptPurchases.id, existing.id));
          await db
            .update(members)
            .set({ assignedTrainerId: null })
            .where(and(eq(members.id, member.id), eq(members.tenantId, tenantId)));
          await db.insert(auditLogs).values({
            tenantId,
            actorEmail: actor.email,
            actorRole: actor.role,
            action: 'PT_PACKAGE_CANCELLED',
            entityType: 'Member',
            entityId: member.memberCode,
            details: `Ended ongoing PT package "${existing.packageName}" and unassigned trainer.`,
          });
          return { ok: true };
        }

        const nextPackageId = payload.ptPackageId ?? payload.packageId;
        let packageId = existing.packageId;
        let packageName = existing.packageName;
        if (nextPackageId && Number(nextPackageId) !== existing.packageId) {
          const [pkg] = await db
            .select()
            .from(ptPackages)
            .where(and(eq(ptPackages.id, Number(nextPackageId)), eq(ptPackages.tenantId, tenantId)))
            .limit(1);
          if (!pkg) {
            return { ok: false, error: 'Selected PT package not found.' };
          }
          packageId = pkg.id;
          packageName = pkg.name;
        }

        const requestedTrainerId = payload.trainerId ? Number(payload.trainerId) : existing.trainerId;
        const [trainer] = await db
          .select()
          .from(trainers)
          .where(and(eq(trainers.id, requestedTrainerId), eq(trainers.tenantId, tenantId)))
          .limit(1);
        if (!trainer || !trainer.isActive) {
          return { ok: false, error: 'Selected trainer must be active in this gym.' };
        }

        const totalSessions =
          payload.totalSessions !== undefined && payload.totalSessions !== ''
            ? Math.max(1, Math.round(Number(payload.totalSessions)))
            : existing.totalSessions;
        const remainingSessions =
          payload.remainingSessions !== undefined && payload.remainingSessions !== ''
            ? Math.max(0, Math.min(totalSessions, Math.round(Number(payload.remainingSessions))))
            : Math.min(totalSessions, existing.remainingSessions);
        const validUntil =
          String(payload.validUntil ?? existing.validUntil).trim() || existing.validUntil;
        const nextStatus = remainingSessions === 0 ? 'Exhausted' : 'Active';

        const [updatedPurchase] = await db
          .update(ptPurchases)
          .set({
            packageId,
            packageName,
            trainerId: trainer.id,
            trainerName: trainer.fullName,
            totalSessions,
            remainingSessions,
            validUntil,
            status: nextStatus,
          })
          .where(eq(ptPurchases.id, existing.id))
          .returning();

        await db
          .update(members)
          .set({ assignedTrainerId: nextStatus === 'Active' ? trainer.id : null })
          .where(and(eq(members.id, member.id), eq(members.tenantId, tenantId)));

        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'PT_PACKAGE_UPDATED',
          entityType: 'Member',
          entityId: member.memberCode,
          details: `Updated PT package to ${packageName} (${remainingSessions}/${totalSessions} left, valid till ${validUntil}, coach ${trainer.fullName}).`,
        });

        return { ok: true, purchase: updatedPurchase };
      }

      case 'reset_member_password': {
        const memberId = Number(payload.memberId);
        const newPassword = String(payload.newPassword ?? '');
        const passCheck = validatePassword(newPassword);
        if (!passCheck.ok) {
          return { ok: false, error: passCheck.error ?? 'Password must be at least 8 characters.' };
        }

        const [member] = await db
          .select()
          .from(members)
          .where(and(eq(members.id, memberId), eq(members.tenantId, tenantId)))
          .limit(1);
        if (!member) return { ok: false, error: 'Member not found.' };

        const perm = canResetMemberPassword({
          actorRole,
          actorBranchId,
          targetMemberBranchId: member.branchId,
        });
        if (!perm.ok) {
          return { ok: false, error: perm.error };
        }

        const email = normalizeEmail(member.email);
        if (!isValidEmail(email)) {
          return { ok: false, error: 'Member does not have a valid login email on file.' };
        }

        const passwordHash = hashPassword(newPassword);
        const [existingUser] = await db
          .select({ id: users.id, role: users.role })
          .from(users)
          .where(sql`LOWER(${users.email}) = LOWER(${email})`)
          .limit(1);

        if (existingUser) {
          if (existingUser.role !== 'member') {
            return {
              ok: false,
              error: 'Cannot reset a staff/admin account password from member profile.',
            };
          }
          await db
            .update(users)
            .set({ passwordHash, branchId: member.branchId, name: member.fullName, phone: member.phone })
            .where(eq(users.id, existingUser.id));
        } else {
          await db.insert(users).values({
            uid: `local:${crypto.randomUUID()}`,
            tenantId,
            branchId: member.branchId,
            name: member.fullName,
            email,
            phone: member.phone,
            role: 'member',
            passwordHash,
          });
        }

        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'MEMBER_PASSWORD_RESET',
          entityType: 'Member',
          entityId: member.memberCode,
          details: `Password reset for member ${member.fullName} (${email}).`,
        });

        return { ok: true };
      }

      case 'check_in': {
        const memberId = Number(payload.memberId);
        const branchId = Number(payload.branchId);
        const method = String(payload.method ?? 'QR');
        const overrideReason = String(payload.overrideReason ?? '').trim();

        const [member] = await db
          .select()
          .from(members)
          .where(and(eq(members.id, memberId), eq(members.tenantId, tenantId)))
          .limit(1);
        if (!member) return { ok: false, error: 'Member not found in active tenant.' };

        const memberInvoices = await db
          .select({ balanceDueInr: invoices.balanceDueInr })
          .from(invoices)
          .where(
            and(
              eq(invoices.tenantId, tenantId),
              eq(invoices.memberId, member.id),
              isNull(invoices.deletedAt),
            ),
          );
        const totalDues = memberInvoices.reduce((acc, i) => acc + i.balanceDueInr, 0);

        const eligibility = evaluateCheckInEligibility({
          memberStatus: member.status,
          balanceDueInr: totalDues,
          overrideReason,
          canOverride: actorMeta.canOverrideCheckIn,
        });
        if (!eligibility.allowed) {
          return { ok: false, error: eligibility.reason, requiresOverride: true };
        }

        const targetBranchId = branchId || member.branchId;
        const tenantBranchRows = await db
          .select({ id: branches.id, name: branches.name })
          .from(branches)
          .where(eq(branches.tenantId, tenantId));
        const homeBranchName =
          tenantBranchRows.find((b) => b.id === member.branchId)?.name ?? 'Home branch';
        const checkInBranchName =
          tenantBranchRows.find((b) => b.id === targetBranchId)?.name ?? homeBranchName;

        const crossBranch = evaluateCrossBranchCheckIn({
          memberHomeBranchId: member.branchId,
          memberHomeBranchName: homeBranchName,
          checkInBranchId: targetBranchId,
          checkInBranchName,
        });
        const combinedWarning = [eligibility.warning, crossBranch.visitingNotice]
          .filter(Boolean)
          .join(' · ');

        await db.insert(attendanceRecords).values({
          tenantId,
          branchId: targetBranchId,
          memberId: member.id,
          memberCode: member.memberCode,
          memberName: member.fullName,
          method,
          overrideReason,
          statusWarning: combinedWarning,
          isStaff: false,
        });

        if (overrideReason) {
          await db.insert(auditLogs).values({
            tenantId,
            actorEmail: actor.email,
            actorRole: actor.role,
            action: 'CHECKIN_OVERRIDE',
            entityType: 'Attendance',
            entityId: member.memberCode,
            details: `Check-in override for ${member.fullName} (${member.status}) at ${checkInBranchName}: ${overrideReason}`,
          });
        }

        return { ok: true, warning: combinedWarning };
      }

      case 'check_out': {
        const attendanceId = Number(payload.attendanceId);
        await db
          .update(attendanceRecords)
          .set({ checkOutAt: new Date() })
          .where(
            and(
              eq(attendanceRecords.id, attendanceId),
              eq(attendanceRecords.tenantId, tenantId),
            ),
          );
        return { ok: true };
      }

      case 'record_payment': {
        if (!actorMeta.canManageBilling) {
          return { ok: false, error: 'Forbidden: Your role cannot record payments or refunds.' };
        }
        const invoiceId = Number(payload.invoiceId);
        const amountInr = Number(payload.amountInr);
        const paymentMode = String(payload.paymentMode ?? 'UPI');
        const type = (String(payload.type ?? 'Payment') as 'Payment' | 'Refund' | 'Waiver');
        const reason = String(payload.reason ?? '').trim();

        const [inv] = await db
          .select()
          .from(invoices)
          .where(and(eq(invoices.id, invoiceId), eq(invoices.tenantId, tenantId)))
          .limit(1);
        if (!inv) return { ok: false, error: 'Invoice not found.' };
        if (!assertBranch(inv.branchId)) {
          return { ok: false, error: 'Forbidden: Invoice belongs to another branch.' };
        }

        const isAdmin = actorMeta.canApproveHighRefund;
        const calc = applyPaymentOrRefund({
          totalInr: inv.totalInr,
          currentPaidInr: inv.paidInr,
          amountInr,
          type,
          refundApprovalLimitInr: 2000,
          isAdmin,
        });
        if (!calc.ok) {
          return { ok: false, error: calc.error };
        }

        await db.insert(payments).values({
          tenantId,
          branchId: inv.branchId,
          invoiceId: inv.id,
          memberId: inv.memberId,
          amountInr: Math.round(amountInr),
          paymentMode,
          referenceNo: `${type.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-6)}`,
          type,
          reason: reason || `${type} recorded`,
          approvedBy: actor.email,
        });

        await db
          .update(invoices)
          .set({
            paidInr: calc.paidInr,
            balanceDueInr: calc.balanceDueInr,
            status: calc.status,
          })
          .where(and(eq(invoices.id, inv.id), eq(invoices.tenantId, tenantId)));

        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: `LEDGER_${type.toUpperCase()}`,
          entityType: 'Invoice',
          entityId: inv.invoiceNumber,
          details: `${type} of ₹${Math.round(amountInr)} via ${paymentMode}. ${reason}`,
        });

        return { ok: true };
      }

      case 'schedule_pt_session': {
        const memberId = Number(payload.memberId);
        const trainerId = Number(payload.trainerId);
        const branchId = Number(payload.branchId);
        const purchaseId = payload.purchaseId ? Number(payload.purchaseId) : null;
        const sessionType = String(payload.sessionType ?? 'PT');
        const mode = String(payload.mode ?? 'In-Person');
        const scheduledDate = String(payload.scheduledDate ?? '');
        const startTime = String(payload.startTime ?? '');
        const endTime = String(payload.endTime ?? '');
        const notes = String(payload.notes ?? '').trim();

        if (sessionType === 'Consultation' && !isConsultationModuleEnabled(tenant.modulesJson)) {
          return {
            ok: false,
            error: 'Consultations module is disabled for this gym.',
          };
        }
        if (actorRole === 'front_desk' && sessionType === 'PT') {
          return {
            ok: false,
            error: 'PT sessions are logged directly by trainers from the trainer portal.',
          };
        }

        const [member] = await db
          .select()
          .from(members)
          .where(and(eq(members.id, memberId), eq(members.tenantId, tenantId)))
          .limit(1);
        const [trainer] = await db
          .select()
          .from(trainers)
          .where(and(eq(trainers.id, trainerId), eq(trainers.tenantId, tenantId)))
          .limit(1);
        if (!member || !trainer) {
          return { ok: false, error: 'Valid member and trainer/consultant are required.' };
        }
        if (!trainer.isActive) {
          return {
            ok: false,
            error: 'This trainer or consultant is pending activation and cannot accept bookings yet.',
          };
        }
        const effectiveBranchId = branchId || member.branchId;
        if (actorRole !== 'member' && !assertBranch(effectiveBranchId)) {
          return { ok: false, error: 'Forbidden: You can only schedule sessions in your assigned branch.' };
        }

        let actorTrainerId: number | null = null;
        if (actorRole === 'trainer') {
          const [actorUser] = await db
            .select({ name: users.name })
            .from(users)
            .where(sql`LOWER(${users.email}) = LOWER(${actor.email})`)
            .limit(1);
          if (actorUser) {
            const [matchedTrainer] = await db
              .select({ id: trainers.id })
              .from(trainers)
              .where(
                and(
                  eq(trainers.tenantId, tenantId),
                  sql`LOWER(${trainers.fullName}) = LOWER(${actorUser.name})`,
                ),
              )
              .limit(1);
            actorTrainerId = matchedTrainer?.id ?? null;
          }
        }
        const memberPurchases = await db
          .select({
            memberId: ptPurchases.memberId,
            trainerId: ptPurchases.trainerId,
            status: ptPurchases.status,
          })
          .from(ptPurchases)
          .where(and(eq(ptPurchases.tenantId, tenantId), eq(ptPurchases.memberId, member.id)));
        const pairCheck = canSchedulePtSessionForPair({
          actorRole,
          actorTrainerId,
          requestedTrainerId: trainer.id,
          member,
          memberPurchases,
          sessionType,
        });
        if (!pairCheck.ok) {
          return { ok: false, error: pairCheck.error };
        }

        const existing = await db
          .select()
          .from(ptSessions)
          .where(
            and(
              eq(ptSessions.tenantId, tenantId),
              eq(ptSessions.trainerId, trainer.id),
              eq(ptSessions.scheduledDate, scheduledDate),
            ),
          );
        if (
          hasBookingConflict(existing, {
            trainerId: trainer.id,
            scheduledDate,
            startTime,
            endTime,
          })
        ) {
          return {
            ok: false,
            error: `Booking conflict: ${trainer.fullName} already has an overlapping slot on ${scheduledDate} (${startTime}–${endTime}).`,
          };
        }

        await db.insert(ptSessions).values({
          tenantId,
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
          workoutSummary: sessionType === 'PT' ? 'Personal Coaching Session' : 'Wellness Consultation',
        });

        return { ok: true };
      }

      case 'log_pt_session': {
        const memberId = Number(payload.memberId);
        const trainerId = Number(payload.trainerId);
        const branchId = Number(payload.branchId);
        // Every logged PT session is directly marked Completed (no status selector).
        const nextStatus: 'Completed' = 'Completed';
        const loggedDate = String(
          payload.scheduledDate ?? new Date().toISOString().slice(0, 10),
        ).slice(0, 10);
        const workoutSummary = String(
          payload.workoutSummary ?? 'Personal Training Session',
        )
          .trim()
          .slice(0, 200);
        const notes = String(payload.notes ?? '').trim().slice(0, 500);

        const [member] = await db
          .select()
          .from(members)
          .where(and(eq(members.id, memberId), eq(members.tenantId, tenantId)))
          .limit(1);
        const [trainer] = await db
          .select()
          .from(trainers)
          .where(and(eq(trainers.id, trainerId), eq(trainers.tenantId, tenantId)))
          .limit(1);
        if (!member || !trainer) {
          return { ok: false, error: 'Valid member and active trainer are required.' };
        }
        if (!trainer.isActive) {
          return { ok: false, error: 'This trainer is pending activation.' };
        }
        // Trainers always log sessions under their assigned studio branch.
        const effectiveBranchId =
          actorRole === 'trainer' ? trainer.branchId : branchId || member.branchId;
        if (!assertBranch(effectiveBranchId)) {
          return { ok: false, error: 'Forbidden: You can only log sessions in your assigned branch.' };
        }

        let actorTrainerId: number | null = null;
        if (actorRole === 'trainer') {
          const [actorUser] = await db
            .select({ name: users.name })
            .from(users)
            .where(sql`LOWER(${users.email}) = LOWER(${actor.email})`)
            .limit(1);
          if (actorUser) {
            const [matchedTrainer] = await db
              .select({ id: trainers.id })
              .from(trainers)
              .where(
                and(
                  eq(trainers.tenantId, tenantId),
                  sql`LOWER(${trainers.fullName}) = LOWER(${actorUser.name})`,
                ),
              )
              .limit(1);
            actorTrainerId = matchedTrainer?.id ?? null;
          }
        }
        const memberPurchases = await db
          .select()
          .from(ptPurchases)
          .where(and(eq(ptPurchases.tenantId, tenantId), eq(ptPurchases.memberId, member.id)));

        const pairCheck = canSchedulePtSessionForPair({
          actorRole,
          actorTrainerId,
          requestedTrainerId: trainer.id,
          member,
          memberPurchases,
          sessionType: 'PT',
        });
        if (!pairCheck.ok) {
          return { ok: false, error: pairCheck.error };
        }

        const requestedPurchaseId = payload.purchaseId ? Number(payload.purchaseId) : null;
        const activePurchase = requestedPurchaseId
          ? memberPurchases.find((p) => p.id === requestedPurchaseId && p.status === 'Active')
          : memberPurchases.find(
              (p) => p.status === 'Active' && p.remainingSessions > 0,
            );

        const nowTime = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(11, 16);

        await db.insert(ptSessions).values({
          tenantId,
          branchId: effectiveBranchId,
          purchaseId: activePurchase?.id ?? null,
          memberId: member.id,
          memberName: member.fullName,
          trainerId: trainer.id,
          trainerName: trainer.fullName,
          sessionType: 'PT',
          mode: 'In-Person',
          scheduledDate: loggedDate,
          startTime: nowTime,
          endTime: nowTime,
          status: nextStatus,
          notes,
          workoutSummary: workoutSummary || 'Personal Training Session',
        });

        if (activePurchase) {
          const nextRemaining = deductPtSession(
            activePurchase.remainingSessions,
            'Scheduled',
            nextStatus,
          );
          await db
            .update(ptPurchases)
            .set({
              remainingSessions: nextRemaining,
              status: nextRemaining === 0 ? 'Exhausted' : activePurchase.status,
            })
            .where(eq(ptPurchases.id, activePurchase.id));
        }

        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'PT_SESSION_LOGGED',
          entityType: 'Member',
          entityId: member.memberCode,
          details: `Logged ${nextStatus} PT session for ${member.fullName} with ${trainer.fullName} on ${loggedDate}.`,
        });

        return { ok: true };
      }

      case 'update_pt_status': {
        const sessionId = Number(payload.sessionId);
        const nextStatus = String(payload.status) as
          | 'Scheduled'
          | 'Completed'
          | 'Missed'
          | 'Cancelled';
        const notes = payload.notes !== undefined ? String(payload.notes) : undefined;

        const [session] = await db
          .select()
          .from(ptSessions)
          .where(and(eq(ptSessions.id, sessionId), eq(ptSessions.tenantId, tenantId)))
          .limit(1);
        if (!session) return { ok: false, error: 'Session not found.' };
        if (!assertBranch(session.branchId)) {
          return { ok: false, error: 'Forbidden: Session belongs to another branch.' };
        }

        await db
          .update(ptSessions)
          .set({
            status: nextStatus,
            ...(notes !== undefined ? { notes } : {}),
          })
          .where(and(eq(ptSessions.id, session.id), eq(ptSessions.tenantId, tenantId)));

        if (session.purchaseId) {
          const [purchase] = await db
            .select()
            .from(ptPurchases)
            .where(and(eq(ptPurchases.id, session.purchaseId), eq(ptPurchases.tenantId, tenantId)))
            .limit(1);
          if (purchase) {
            const nextRem = deductPtSession(
              purchase.remainingSessions,
              session.status,
              nextStatus,
            );
            await db
              .update(ptPurchases)
              .set({ remainingSessions: nextRem })
              .where(eq(ptPurchases.id, purchase.id));
          }
        }

        // Keep trainers.sessionsDelivered synced in the database as well
        if (session.status !== nextStatus) {
          const [{ n: completedCount }] = await db
            .select({ n: count() })
            .from(ptSessions)
            .where(
              and(
                eq(ptSessions.tenantId, tenantId),
                eq(ptSessions.trainerId, session.trainerId),
                eq(ptSessions.status, 'Completed'),
              ),
            );
          await db
            .update(trainers)
            .set({ sessionsDelivered: Number(completedCount ?? 0) })
            .where(and(eq(trainers.id, session.trainerId), eq(trainers.tenantId, tenantId)));
        }

        return { ok: true };
      }

      case 'create_branch': {
        if (!actorMeta.canManageBranchesCms) {
          return { ok: false, error: 'Forbidden: Only Admin or Super Admin can create branches.' };
        }
        const name = String(payload.name ?? '').trim();
        const code = String(payload.code ?? '').trim().toUpperCase();
        const address = String(payload.address ?? '').trim();
        const city = String(payload.city ?? '').trim();
        const phone = String(payload.phone ?? '').trim();
        const timings = String(payload.timings ?? '06:00 AM – 10:00 PM').trim();
        const capacity = Math.max(10, Number(payload.capacity ?? 75));
        if (!name || !code || !address) {
          return { ok: false, error: 'Branch name, code, and address are required.' };
        }
        await db.insert(branches).values({
          tenantId,
          code,
          name,
          address,
          city: city || 'Bengaluru',
          phone: phone || '+91 80 4128 9900',
          timings,
          capacity,
          status: 'Open',
        });
        return { ok: true };
      }

      case 'delete_branch': {
        if (!actorMeta.canDeleteBranches) {
          return { ok: false, error: 'Forbidden: Only Admin or Super Admin can delete branches.' };
        }
        const branchId = Number(payload.branchId);
        if (!Number.isFinite(branchId) || branchId <= 0) {
          return { ok: false, error: 'Valid branch ID is required.' };
        }
        const [targetBranch] = await db
          .select()
          .from(branches)
          .where(and(eq(branches.id, branchId), eq(branches.tenantId, tenantId)))
          .limit(1);
        if (!targetBranch) {
          return { ok: false, error: 'Branch not found in this gym.' };
        }

        const [
          [totalBranchesRow],
          [membersRow],
          [trainersRow],
          [usersRow],
          [invoicesRow],
          [attendanceRow],
          [ptSessionsRow],
          [leadsRow],
          [purchasesRow],
          [assessmentsRow],
        ] = await Promise.all([
          db.select({ n: count() }).from(branches).where(eq(branches.tenantId, tenantId)),
          db
            .select({ n: count() })
            .from(members)
            .where(and(eq(members.tenantId, tenantId), eq(members.branchId, branchId))),
          db
            .select({ n: count() })
            .from(trainers)
            .where(and(eq(trainers.tenantId, tenantId), eq(trainers.branchId, branchId))),
          db
            .select({ n: count() })
            .from(users)
            .where(and(eq(users.tenantId, tenantId), eq(users.branchId, branchId))),
          db
            .select({ n: count() })
            .from(invoices)
            .where(and(eq(invoices.tenantId, tenantId), eq(invoices.branchId, branchId))),
          db
            .select({ n: count() })
            .from(attendanceRecords)
            .where(
              and(
                eq(attendanceRecords.tenantId, tenantId),
                eq(attendanceRecords.branchId, branchId),
              ),
            ),
          db
            .select({ n: count() })
            .from(ptSessions)
            .where(and(eq(ptSessions.tenantId, tenantId), eq(ptSessions.branchId, branchId))),
          db
            .select({ n: count() })
            .from(leads)
            .where(and(eq(leads.tenantId, tenantId), eq(leads.branchId, branchId))),
          db
            .select({ n: count() })
            .from(ptPurchases)
            .where(and(eq(ptPurchases.tenantId, tenantId), eq(ptPurchases.branchId, branchId))),
          db
            .select({ n: count() })
            .from(assessments)
            .where(and(eq(assessments.tenantId, tenantId), eq(assessments.branchId, branchId))),
        ]);

        const decision = evaluateBranchDeletion({
          actorRole,
          totalBranchesInTenant: Number(totalBranchesRow?.n ?? 0),
          linkedMembersCount: Number(membersRow?.n ?? 0),
          linkedTrainersCount: Number(trainersRow?.n ?? 0),
          linkedUsersCount: Number(usersRow?.n ?? 0),
          linkedInvoicesCount: Number(invoicesRow?.n ?? 0),
          linkedAttendanceCount: Number(attendanceRow?.n ?? 0),
          linkedPtSessionsCount: Number(ptSessionsRow?.n ?? 0),
          linkedLeadsCount: Number(leadsRow?.n ?? 0),
          linkedPurchasesCount: Number(purchasesRow?.n ?? 0),
          linkedAssessmentsCount: Number(assessmentsRow?.n ?? 0),
        });
        if (!decision.ok) {
          return { ok: false, error: decision.error };
        }

        await db
          .delete(branches)
          .where(and(eq(branches.id, branchId), eq(branches.tenantId, tenantId)));

        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'BRANCH_DELETED',
          entityType: 'Branch',
          entityId: targetBranch.code,
          details: `Deleted branch ${targetBranch.name} (${targetBranch.code}).`,
        });

        return { ok: true };
      }

      case 'create_plan': {
        if (!actorMeta.canManagePlans) {
          return { ok: false, error: 'Forbidden: Only Admin or Super Admin can add membership plans.' };
        }
        const name = String(payload.name ?? '').trim();
        const planType = String(payload.planType ?? 'Standard').trim() || 'Standard';
        const durationDays = Math.max(1, Math.round(Number(payload.durationDays ?? 30)));
        const priceInr = Math.max(0, Math.round(Number(payload.priceInr ?? 0)));
        const joiningFeeInr = Math.max(0, Math.round(Number(payload.joiningFeeInr ?? 0)));
        const taxRate = Math.min(28, Math.max(0, Math.round(Number(payload.taxRate ?? 18))));
        const branchScope = String(payload.branchScope ?? 'All Branches').trim() || 'All Branches';
        const accessRules =
          String(payload.accessRules ?? 'Full floor access · 05:30–22:30').trim() ||
          'Full floor access · 05:30–22:30';
        const addons = String(payload.addons ?? '').trim();
        const isActive = payload.isActive === undefined ? true : Boolean(payload.isActive);

        if (!name || priceInr <= 0) {
          return { ok: false, error: 'Plan name and a positive price (INR) are required.' };
        }

        const [created] = await db
          .insert(membershipPlans)
          .values({
            tenantId,
            name,
            planType,
            durationDays,
            priceInr,
            joiningFeeInr,
            taxRate,
            branchScope,
            accessRules,
            addons,
            isActive,
          })
          .returning();

        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'PLAN_CREATED',
          entityType: 'MembershipPlan',
          entityId: String(created.id),
          details: `Created plan ${name} (${planType}, ${durationDays}d, INR ${priceInr}).`,
        });

        return { ok: true };
      }

      case 'toggle_plan_status': {
        if (!actorMeta.canManagePlans) {
          return { ok: false, error: 'Forbidden: Only Admin or Super Admin can update membership plans.' };
        }
        const planId = Number(payload.planId);
        const isActive = Boolean(payload.isActive);
        const [target] = await db
          .select()
          .from(membershipPlans)
          .where(and(eq(membershipPlans.id, planId), eq(membershipPlans.tenantId, tenantId)))
          .limit(1);
        if (!target) return { ok: false, error: 'Membership plan not found.' };

        await db
          .update(membershipPlans)
          .set({ isActive })
          .where(and(eq(membershipPlans.id, planId), eq(membershipPlans.tenantId, tenantId)));

        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: isActive ? 'PLAN_ACTIVATED' : 'PLAN_ARCHIVED',
          entityType: 'MembershipPlan',
          entityId: String(planId),
          details: `${isActive ? 'Activated' : 'Archived'} plan ${target.name}.`,
        });

        return { ok: true };
      }

      case 'delete_plan': {
        if (!actorMeta.canManagePlans) {
          return { ok: false, error: 'Forbidden: Only Admin or Super Admin can delete membership plans.' };
        }
        const planId = Number(payload.planId);
        const [target] = await db
          .select()
          .from(membershipPlans)
          .where(and(eq(membershipPlans.id, planId), eq(membershipPlans.tenantId, tenantId)))
          .limit(1);
        if (!target) return { ok: false, error: 'Membership plan not found.' };

        const [linkedMembersRow] = await db
          .select({ n: count() })
          .from(members)
          .where(and(eq(members.tenantId, tenantId), eq(members.planId, planId)));
        const linkedCount = Number(linkedMembersRow?.n ?? 0);
        if (linkedCount > 0) {
          return {
            ok: false,
            error: `Cannot delete "${target.name}" because ${linkedCount} member(s) are assigned to it. Archive it instead.`,
          };
        }

        await db
          .delete(membershipPlans)
          .where(and(eq(membershipPlans.id, planId), eq(membershipPlans.tenantId, tenantId)));

        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'PLAN_DELETED',
          entityType: 'MembershipPlan',
          entityId: String(planId),
          details: `Deleted plan ${target.name}.`,
        });

        return { ok: true };
      }

      case 'create_pt_package': {
        if (!actorMeta.canManagePlans) {
          return { ok: false, error: 'Forbidden: Only Admin or Super Admin can create PT packages.' };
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

        let trainerId: number | null = null;
        let trainerName = 'Any Certified Coach';
        let isGeneric = true;

        if (requestedTrainerId) {
          const [matchedTrainer] = await db
            .select()
            .from(trainers)
            .where(and(eq(trainers.id, requestedTrainerId), eq(trainers.tenantId, tenantId)))
            .limit(1);
          if (!matchedTrainer) {
            return { ok: false, error: 'Selected coach not found in this gym.' };
          }
          trainerId = matchedTrainer.id;
          trainerName = matchedTrainer.fullName;
          isGeneric = false;
        }

        const [created] = await db
          .insert(ptPackages)
          .values({
            tenantId,
            name,
            sessionsCount,
            validityDays,
            priceInr,
            trainerId,
            trainerName,
            isGeneric,
          })
          .returning();

        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'PT_PACKAGE_CREATED',
          entityType: 'PtPackage',
          entityId: String(created.id),
          details: `Created PT package ${name} (${sessionsCount} sessions, ${validityDays}d, INR ${priceInr}).`,
        });

        return { ok: true };
      }

      case 'delete_pt_package': {
        if (!actorMeta.canManagePlans) {
          return { ok: false, error: 'Forbidden: Only Admin or Super Admin can delete PT packages.' };
        }
        const ptPackageId = Number(payload.ptPackageId ?? payload.packageId);
        const [target] = await db
          .select()
          .from(ptPackages)
          .where(and(eq(ptPackages.id, ptPackageId), eq(ptPackages.tenantId, tenantId)))
          .limit(1);
        if (!target) return { ok: false, error: 'PT package not found.' };

        const [linkedPurchasesRow] = await db
          .select({ n: count() })
          .from(ptPurchases)
          .where(and(eq(ptPurchases.tenantId, tenantId), eq(ptPurchases.packageId, ptPackageId)));
        const linkedCount = Number(linkedPurchasesRow?.n ?? 0);
        if (linkedCount > 0) {
          return {
            ok: false,
            error: `Cannot delete "${target.name}" because ${linkedCount} member enrollment(s) reference it.`,
          };
        }

        await db
          .delete(ptPackages)
          .where(and(eq(ptPackages.id, ptPackageId), eq(ptPackages.tenantId, tenantId)));

        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'PT_PACKAGE_DELETED',
          entityType: 'PtPackage',
          entityId: String(ptPackageId),
          details: `Deleted PT package ${target.name}.`,
        });

        return { ok: true };
      }

      case 'onboard_trainer': {
        const requestedBranchId = Number(payload.branchId);
        const decision = resolveStaffOnboardingDecision({
          actorRole,
          actorBranchId,
          requestedBranchId,
          requestedActive:
            payload.isActive === undefined ? true : Boolean(payload.isActive),
        });
        if (!decision.ok) {
          return { ok: false, error: decision.error };
        }

        const fullName = String(payload.fullName ?? '').trim();
        const email = normalizeEmail(String(payload.email ?? ''));
        const password = String(payload.password ?? '');
        const roleTypeRaw = String(payload.roleType ?? 'Trainer').trim();
        const roleType =
          roleTypeRaw === 'Consultant' && isConsultationModuleEnabled(tenant.modulesJson)
            ? 'Consultant'
            : 'Trainer';
        const speciality = String(payload.speciality ?? '').trim();
        const certifications = String(payload.certifications ?? '').trim();
        const bio = String(payload.bio ?? '').trim();
        const availability =
          String(payload.availability ?? 'Mon–Sat · 06:00–11:00').trim() ||
          'Mon–Sat · 06:00–11:00';
        const consultationFeeInr = Math.max(0, Math.round(Number(payload.consultationFeeInr ?? 1200)));
        const salaryInr = Math.max(0, Math.round(Number(payload.salaryInr ?? 0)));
        const commissionPct = decision.canSetCommission
          ? Math.min(80, Math.max(0, Math.round(Number(payload.commissionPct ?? 30))))
          : 0;

        if (!fullName || !speciality) {
          return { ok: false, error: 'Full name and speciality are required.' };
        }
        if (email && !isValidEmail(email)) {
          return { ok: false, error: 'Please enter a valid login email address.' };
        }
        if (password) {
          const passCheck = validatePassword(password);
          if (!passCheck.ok) {
            return { ok: false, error: passCheck.error ?? 'Invalid portal password.' };
          }
          if (!email) {
            return { ok: false, error: 'Login email is required when setting a portal password.' };
          }
        }

        const [targetBranch] = await db
          .select({ id: branches.id, name: branches.name })
          .from(branches)
          .where(and(eq(branches.id, decision.branchId), eq(branches.tenantId, tenantId)))
          .limit(1);
        if (!targetBranch) {
          return { ok: false, error: 'Selected branch does not belong to this gym.' };
        }

        const hasSalaryCol = getTrainerColumnSupport().hasSalaryInr;
        const [created] = await db
          .insert(trainers)
          .values({
            tenantId,
            branchId: targetBranch.id,
            fullName,
            roleType,
            speciality,
            certifications: certifications || 'Certified Specialist',
            bio:
              bio ||
              `${roleType} specializing in ${speciality} at ${targetBranch.name}.`,
            availability,
            consultationFeeInr,
            commissionPct,
            ...(hasSalaryCol ? { salaryInr } : {}),
            assignedMembersCount: 0,
            sessionsDelivered: 0,
            retentionPct: 100,
            isActive: decision.isActive,
          })
          .returning({ id: trainers.id });

        // Create/link portal login user when email + password provided
        if (email && password) {
          const passwordHash = hashPassword(password);
          const targetRole: UserRole = roleType === 'Consultant' ? 'consultant' : 'trainer';
          const [existingUser] = await db
            .select({ id: users.id, role: users.role })
            .from(users)
            .where(eq(users.email, email))
            .limit(1);
          if (!existingUser) {
            await db.insert(users).values({
              uid: `local:${crypto.randomUUID()}`,
              tenantId,
              branchId: targetBranch.id,
              name: fullName,
              email,
              role: targetRole,
              passwordHash,
            });
          } else if (existingUser.role === 'trainer' || existingUser.role === 'consultant' || existingUser.role === 'member') {
            await db
              .update(users)
              .set({ name: fullName, branchId: targetBranch.id, role: targetRole, passwordHash })
              .where(eq(users.id, existingUser.id));
          }
        }

        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: decision.isActive ? 'TRAINER_ONBOARDED_ACTIVE' : 'TRAINER_ONBOARD_APPLIED',
          entityType: roleType,
          entityId: String(created.id),
          details: decision.isActive
            ? `Added & activated ${roleType} ${fullName} at ${targetBranch.name}.`
            : `Submitted ${roleType} onboarding request for ${fullName} at ${targetBranch.name} (Pending Activation).`,
        });

        return {
          ok: true,
          warning: decision.isActive
            ? ''
            : 'Application submitted as Pending Activation. A Branch Manager or Admin must activate this profile before bookings open.',
        };
      }

      case 'update_trainer': {
        if (!canDeleteTrainerRole(actorRole)) {
          return {
            ok: false,
            error: 'Forbidden: Only Branch Manager, Admin, or Super Admin can update trainer details.',
          };
        }
        const trainerId = Number(payload.trainerId);
        const [target] = await db
          .select({ id: trainers.id, branchId: trainers.branchId, fullName: trainers.fullName })
          .from(trainers)
          .where(and(eq(trainers.id, trainerId), eq(trainers.tenantId, tenantId)))
          .limit(1);
        if (!target) return { ok: false, error: 'Trainer not found in this gym.' };
        if (!assertBranch(target.branchId)) {
          return { ok: false, error: 'Forbidden: Trainer belongs to another branch.' };
        }
        const fullName = String(payload.fullName ?? '').trim();
        const speciality = String(payload.speciality ?? '').trim();
        if (!fullName || !speciality) {
          return { ok: false, error: 'Full name and speciality are required.' };
        }
        const roleTypeRaw = String(payload.roleType ?? 'Trainer').trim();
        const roleType =
          roleTypeRaw === 'Consultant' && isConsultationModuleEnabled(tenant.modulesJson)
            ? 'Consultant'
            : 'Trainer';
        const nextBranchId =
          actorRole === 'branch_manager' && actorBranchId
            ? actorBranchId
            : Number(payload.branchId || target.branchId);
        const hasSalaryCol = getTrainerColumnSupport().hasSalaryInr;
        const salaryInr = Math.max(0, Math.round(Number(payload.salaryInr ?? 0)));
        const updateSet = {
          fullName,
          roleType,
          branchId: nextBranchId,
          speciality,
          certifications: String(payload.certifications ?? '').trim() || 'Certified Specialist',
          availability: String(payload.availability ?? 'Mon–Sat · 06:00–11:00').trim(),
          bio: String(payload.bio ?? '').trim(),
          consultationFeeInr: Math.max(0, Math.round(Number(payload.consultationFeeInr ?? 1200))),
          commissionPct: Math.min(80, Math.max(0, Math.round(Number(payload.commissionPct ?? 30)))),
          ...(hasSalaryCol && payload.salaryInr !== undefined ? { salaryInr } : {}),
        };
        await db
          .update(trainers)
          .set(updateSet)
          .where(and(eq(trainers.id, trainerId), eq(trainers.tenantId, tenantId)));

        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'TRAINER_UPDATED',
          entityType: roleType,
          entityId: String(trainerId),
          details: `Updated ${roleType} profile ${fullName}.`,
        });
        return { ok: true };
      }

      case 'delete_trainer': {
        if (!canDeleteTrainerRole(actorRole)) {
          return {
            ok: false,
            error: 'Forbidden: Only Branch Manager, Admin, or Super Admin can delete trainers.',
          };
        }
        const trainerId = Number(payload.trainerId);
        const [target] = await db
          .select({ id: trainers.id, branchId: trainers.branchId, fullName: trainers.fullName, roleType: trainers.roleType })
          .from(trainers)
          .where(and(eq(trainers.id, trainerId), eq(trainers.tenantId, tenantId)))
          .limit(1);
        if (!target) return { ok: false, error: 'Trainer not found in this gym.' };
        if (!assertBranch(target.branchId)) {
          return { ok: false, error: 'Forbidden: Trainer belongs to another branch.' };
        }
        const [linkedPurchases] = await db
          .select({ cnt: count() })
          .from(ptPurchases)
          .where(and(eq(ptPurchases.tenantId, tenantId), eq(ptPurchases.trainerId, trainerId), eq(ptPurchases.status, 'Active')));
        if ((linkedPurchases?.cnt ?? 0) > 0) {
          return {
            ok: false,
            error: `Cannot delete ${target.fullName} while ${linkedPurchases.cnt} active PT package(s) are assigned. Reassign or deactivate instead.`,
          };
        }
        const [anyPurchases] = await db
          .select({ cnt: count() })
          .from(ptPurchases)
          .where(and(eq(ptPurchases.tenantId, tenantId), eq(ptPurchases.trainerId, trainerId)));
        const [anySessions] = await db
          .select({ cnt: count() })
          .from(ptSessions)
          .where(and(eq(ptSessions.tenantId, tenantId), eq(ptSessions.trainerId, trainerId)));
        if ((anyPurchases?.cnt ?? 0) > 0 || (anySessions?.cnt ?? 0) > 0) {
          return {
            ok: false,
            error: `${target.fullName} has historical PT records. Deactivate instead to keep audit history intact.`,
          };
        }
        await db
          .update(members)
          .set({ assignedTrainerId: null })
          .where(and(eq(members.tenantId, tenantId), eq(members.assignedTrainerId, trainerId)));
        await db
          .update(ptPackages)
          .set({ trainerId: null })
          .where(and(eq(ptPackages.tenantId, tenantId), eq(ptPackages.trainerId, trainerId)));
        if (getExtraTableSupport().hasSalaryPaymentsTable) {
          await db
            .delete(trainerSalaryPayments)
            .where(and(eq(trainerSalaryPayments.tenantId, tenantId), eq(trainerSalaryPayments.trainerId, trainerId)));
        }
        await db
          .delete(trainers)
          .where(and(eq(trainers.id, trainerId), eq(trainers.tenantId, tenantId)));

        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'TRAINER_DELETED',
          entityType: target.roleType,
          entityId: String(trainerId),
          details: `Deleted ${target.roleType} ${target.fullName}.`,
        });
        return { ok: true };
      }

      case 'update_trainer_salary': {
        if (!canDeleteTrainerRole(actorRole)) {
          return {
            ok: false,
            error: 'Forbidden: Only Branch Manager, Admin, or Super Admin can update salary.',
          };
        }
        const trainerId = Number(payload.trainerId);
        const salaryInr = Math.max(0, Math.round(Number(payload.salaryInr ?? 0)));
        const [target] = await db
          .select({ id: trainers.id, branchId: trainers.branchId, fullName: trainers.fullName })
          .from(trainers)
          .where(and(eq(trainers.id, trainerId), eq(trainers.tenantId, tenantId)))
          .limit(1);
        if (!target) return { ok: false, error: 'Trainer not found in this gym.' };
        if (!assertBranch(target.branchId)) {
          return { ok: false, error: 'Forbidden: Trainer belongs to another branch.' };
        }
        if (!getTrainerColumnSupport().hasSalaryInr) {
          return { ok: false, error: 'Salary column migration pending. Please contact database admin.' };
        }
        await db
          .update(trainers)
          .set({ salaryInr })
          .where(and(eq(trainers.id, trainerId), eq(trainers.tenantId, tenantId)));
        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'TRAINER_SALARY_UPDATED',
          entityType: 'Trainer',
          entityId: String(trainerId),
          details: `Updated monthly salary for ${target.fullName} to ₹${salaryInr}.`,
        });
        return { ok: true };
      }

      case 'record_salary_payment': {
        if (!canDeleteTrainerRole(actorRole)) {
          return {
            ok: false,
            error: 'Forbidden: Only Branch Manager, Admin, or Super Admin can record salary payouts.',
          };
        }
        if (!getExtraTableSupport().hasSalaryPaymentsTable) {
          return { ok: false, error: 'Salary payments table migration pending.' };
        }
        const trainerId = Number(payload.trainerId);
        const amountInr = Math.round(Number(payload.amountInr ?? 0));
        const monthLabel = String(payload.monthLabel ?? '').trim();
        const paymentMode = String(payload.paymentMode ?? 'Bank Transfer').trim() || 'Bank Transfer';
        const notes = String(payload.notes ?? '').trim();
        if (amountInr <= 0) return { ok: false, error: 'Salary amount must be greater than zero.' };
        if (!monthLabel) return { ok: false, error: 'Please select a salary month.' };

        const [target] = await db
          .select({ id: trainers.id, branchId: trainers.branchId, fullName: trainers.fullName })
          .from(trainers)
          .where(and(eq(trainers.id, trainerId), eq(trainers.tenantId, tenantId)))
          .limit(1);
        if (!target) return { ok: false, error: 'Trainer not found in this gym.' };
        if (!assertBranch(target.branchId)) {
          return { ok: false, error: 'Forbidden: Trainer belongs to another branch.' };
        }

        await db.insert(trainerSalaryPayments).values({
          tenantId,
          branchId: target.branchId,
          trainerId: target.id,
          trainerName: target.fullName,
          monthLabel,
          amountInr,
          paymentMode,
          referenceNo: `SAL-${Date.now().toString().slice(-6)}`,
          notes,
          paidBy: actor.email,
        });
        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'TRAINER_SALARY_PAID',
          entityType: 'Trainer',
          entityId: String(trainerId),
          details: `Recorded salary payout of ₹${amountInr} for ${target.fullName} (${monthLabel}) via ${paymentMode}.`,
        });
        return { ok: true };
      }

      case 'staff_shift_action': {
        if (!getExtraTableSupport().hasStaffShiftsTable) {
          return { ok: false, error: 'Staff shifts table migration pending.' };
        }
        const shiftAction = String(payload.shiftAction ?? '').trim();
        const branchId = Number(payload.branchId || actorBranchId || 0);
        if (!branchId) return { ok: false, error: 'Branch is required for shift check-in.' };
        const [targetBranch] = await db
          .select({ id: branches.id, code: branches.code })
          .from(branches)
          .where(and(eq(branches.id, branchId), eq(branches.tenantId, tenantId)))
          .limit(1);
        if (!targetBranch) return { ok: false, error: 'Branch not found in this gym.' };

        const now = new Date();
        const nowIso = now.toISOString();
        const shiftDate = toIstDateKey(nowIso);
        const staffName = String(payload.staffName ?? actor.email.split('@')[0]).trim();
        const qrToken = buildStaffQrToken(actorRole, actor.email, targetBranch.code);

        const [openShift] = await db
          .select()
          .from(staffShifts)
          .where(
            and(
              eq(staffShifts.tenantId, tenantId),
              eq(staffShifts.staffEmail, actor.email),
              isNull(staffShifts.checkOutAt),
            ),
          )
          .orderBy(desc(staffShifts.id))
          .limit(1);

        if (shiftAction === 'check_in') {
          if (openShift) return { ok: false, error: 'You are already checked in for your shift.' };
          await db.insert(staffShifts).values({
            tenantId,
            branchId: targetBranch.id,
            staffEmail: actor.email,
            staffName,
            staffRole: actorRole,
            shiftDate,
            qrToken,
            status: 'Working',
            checkInAt: now,
            breaksJson: '[]',
          });
          return { ok: true };
        }

        if (!openShift) {
          return { ok: false, error: 'No active shift found. Please check in first.' };
        }
        const breaks = parseShiftBreaks(openShift.breaksJson);

        if (shiftAction === 'break_start') {
          if (openShift.status === 'On Break') {
            return { ok: false, error: 'You are already on a break.' };
          }
          breaks.push({ startAt: nowIso, endAt: null });
          await db
            .update(staffShifts)
            .set({ status: 'On Break', breaksJson: JSON.stringify(breaks) })
            .where(eq(staffShifts.id, openShift.id));
          return { ok: true };
        }

        if (shiftAction === 'break_end') {
          if (openShift.status !== 'On Break') {
            return { ok: false, error: 'You are not currently on a break.' };
          }
          const lastOpen = [...breaks].reverse().find((b) => !b.endAt);
          if (lastOpen) lastOpen.endAt = nowIso;
          await db
            .update(staffShifts)
            .set({ status: 'Working', breaksJson: JSON.stringify(breaks) })
            .where(eq(staffShifts.id, openShift.id));
          return { ok: true };
        }

        if (shiftAction === 'check_out') {
          const lastOpen = [...breaks].reverse().find((b) => !b.endAt);
          if (lastOpen) lastOpen.endAt = nowIso;
          await db
            .update(staffShifts)
            .set({
              status: 'Checked Out',
              checkOutAt: now,
              breaksJson: JSON.stringify(breaks),
            })
            .where(eq(staffShifts.id, openShift.id));
          return { ok: true };
        }

        return { ok: false, error: 'Unsupported shift action.' };
      }

      case 'set_trainer_active': {
        if (!actorMeta.canActivateStaff) {
          return {
            ok: false,
            error: 'Forbidden: Only Branch Manager, Admin, or Super Admin can activate or deactivate trainers/consultants.',
          };
        }
        const trainerId = Number(payload.trainerId);
        const isActive = Boolean(payload.isActive);
        const [target] = await db
          .select({ id: trainers.id, branchId: trainers.branchId, fullName: trainers.fullName, roleType: trainers.roleType })
          .from(trainers)
          .where(and(eq(trainers.id, trainerId), eq(trainers.tenantId, tenantId)))
          .limit(1);
        if (!target) {
          return { ok: false, error: 'Trainer or consultant not found in this gym.' };
        }
        if (!assertBranch(target.branchId)) {
          return {
            ok: false,
            error: 'Forbidden: You can only activate or deactivate staff in your assigned branch.',
          };
        }

        await db
          .update(trainers)
          .set({ isActive })
          .where(and(eq(trainers.id, trainerId), eq(trainers.tenantId, tenantId)));

        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: isActive ? 'TRAINER_ACTIVATED' : 'TRAINER_DEACTIVATED',
          entityType: target.roleType,
          entityId: String(target.id),
          details: `${isActive ? 'Activated' : 'Deactivated'} ${target.roleType} ${target.fullName}.`,
        });

        return { ok: true };
      }

      case 'update_website_cms': {
        if (!actorMeta.canManageBranchesCms) {
          return { ok: false, error: 'Forbidden: Only Admin or Super Admin can update website CMS.' };
        }
        const heroTitle = String(payload.websiteHeroTitle ?? '').trim();
        const heroSubtitle = String(payload.websiteHeroSubtitle ?? '').trim();
        const offerBanner = String(payload.websiteOfferBanner ?? '').trim();
        if (!heroTitle) return { ok: false, error: 'Hero headline is required.' };
        await db
          .update(tenants)
          .set({
            websiteHeroTitle: heroTitle,
            websiteHeroSubtitle: heroSubtitle,
            websiteOfferBanner: offerBanner,
          })
          .where(eq(tenants.id, tenantId));
        return { ok: true };
      }

      case 'update_user_role': {
        if (!actorMeta.canManageTeam) {
          return { ok: false, error: 'Forbidden: Only Admin or Super Admin can manage staff roles.' };
        }
        const userId = Number(payload.userId);
        const nextRoleRaw = String(payload.role ?? '').trim() as UserRole;
        const rawBranchId = payload.branchId;
        const nextBranchId =
          rawBranchId === null || rawBranchId === '' || rawBranchId === undefined
            ? null
            : Number(rawBranchId);

        if (!(nextRoleRaw in ROLE_META)) {
          return { ok: false, error: 'Invalid target role.' };
        }

        const [targetUser] = await db
          .select({
            id: users.id,
            tenantId: users.tenantId,
            branchId: users.branchId,
            email: users.email,
            name: users.name,
            role: users.role,
          })
          .from(users)
          .where(and(eq(users.id, userId), eq(users.tenantId, tenantId)))
          .limit(1);
        if (!targetUser) return { ok: false, error: 'User account not found in this gym.' };

        if (!canAssignTargetRole(actorRole, nextRoleRaw, targetUser.role as UserRole)) {
          return {
            ok: false,
            error: 'Forbidden: Only Super Admin can assign or modify Super Admin accounts.',
          };
        }

        if (nextBranchId !== null) {
          const [branchRow] = await db
            .select({ id: branches.id })
            .from(branches)
            .where(and(eq(branches.id, nextBranchId), eq(branches.tenantId, tenantId)))
            .limit(1);
          if (!branchRow) {
            return { ok: false, error: 'Selected branch does not belong to this gym.' };
          }
        }

        await db
          .update(users)
          .set({ role: nextRoleRaw, branchId: nextBranchId })
          .where(and(eq(users.id, targetUser.id), eq(users.tenantId, tenantId)));

        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'USER_ROLE_UPDATED',
          entityType: 'User',
          entityId: targetUser.email,
          details: `Updated ${targetUser.email} role ${targetUser.role} -> ${nextRoleRaw}, branchId: ${nextBranchId ?? 'all'}.`,
        });

        return { ok: true };
      }

      case 'create_tenant': {
        if (!actorMeta.canManageTenants) {
          return { ok: false, error: 'Forbidden: Only Super Admin can create gym tenants.' };
        }
        const name = String(payload.name ?? '').trim();
        const domain = String(payload.domain ?? '').trim().toLowerCase();
        const gstNumber = String(payload.gstNumber ?? '29AABCI0000F1Z1').trim();
        const city = String(payload.city ?? 'Bengaluru').trim();
        if (!name || !domain) {
          return { ok: false, error: 'Gym tenant name and domain are required.' };
        }
        const slug = name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '') + '-' + Date.now().toString().slice(-3);
        const prefix = `${name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'GYM'}/26-27`;

        const [createdTenant] = await db
          .insert(tenants)
          .values({
            slug,
            name,
            domain,
            gstNumber,
            gstRate: 18,
            invoicePrefix: prefix,
            currency: 'INR',
            timezone: 'Asia/Kolkata',
            status: 'Active',
            planTier: 'Franchise Pro',
            modulesJson: JSON.stringify({
              qrAttendance: true,
              gstBilling: true,
              ptPortal: true,
              consultations: true,
              websiteCms: true,
            }),
            websiteHeroTitle: `${name} — High-Performance Strength & Conditioning.`,
            websiteHeroSubtitle: `Managed seamlessly across all ${name} branches.`,
            websiteOfferBanner: 'Founding member offers now open.',
          })
          .returning();

        await db.insert(branches).values({
          tenantId: createdTenant.id,
          code: `${prefix.slice(0, 3)}-HQ`,
          name: `${name} Flagship`,
          address: `Main Studio, ${city}`,
          city,
          phone: '+91 98000 00000',
          timings: '06:00 AM – 10:00 PM (Mon–Sun)',
          capacity: 80,
          status: 'Open',
        });

        await db.insert(membershipPlans).values({
          tenantId: createdTenant.id,
          name: 'Quarterly All-Access',
          planType: 'Quarterly',
          durationDays: 90,
          priceInr: 9500,
          joiningFeeInr: 0,
          taxRate: 18,
          branchScope: 'All Branches',
          accessRules: 'Full studio floor access',
          addons: 'Digital QR Pass, Locker',
          isActive: true,
        });

        await db.insert(auditLogs).values({
          tenantId: createdTenant.id,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'TENANT_CREATED',
          entityType: 'Tenant',
          entityId: createdTenant.slug,
          details: `Onboarded new gym client ${name} (${domain}).`,
        });

        return { ok: true, tenant: createdTenant };
      }

      case 'toggle_tenant_status': {
        if (!actorMeta.canManageTenants) {
          return { ok: false, error: 'Forbidden: Only Super Admin can change tenant status.' };
        }
        const targetId = Number(payload.targetTenantId);
        const nextStatus = String(payload.status) === 'Suspended' ? 'Suspended' : 'Active';
        await db
          .update(tenants)
          .set({ status: nextStatus })
          .where(eq(tenants.id, targetId));
        return { ok: true };
      }

      case 'toggle_tenant_module': {
        if (!actorMeta.canManageTenants) {
          return { ok: false, error: 'Forbidden: Only Super Admin can manage gym modules.' };
        }
        const targetId = Number(payload.targetTenantId);
        const moduleKey = String(payload.moduleKey ?? '').trim();
        const enabled = Boolean(payload.enabled);
        const allowedModules = new Set([
          'consultations',
          'qrAttendance',
          'gstBilling',
          'ptPortal',
          'websiteCms',
          'whatsappReminders',
        ]);
        if (!allowedModules.has(moduleKey)) {
          return { ok: false, error: 'Invalid module key.' };
        }
        const [targetTenant] = await db
          .select()
          .from(tenants)
          .where(eq(tenants.id, targetId))
          .limit(1);
        if (!targetTenant) {
          return { ok: false, error: 'Gym tenant not found.' };
        }
        const nextJson = toggleTenantModuleJson(targetTenant.modulesJson, moduleKey, enabled);
        await db
          .update(tenants)
          .set({ modulesJson: nextJson })
          .where(eq(tenants.id, targetTenant.id));

        await db.insert(auditLogs).values({
          tenantId: targetTenant.id,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'TENANT_MODULE_UPDATED',
          entityType: 'Tenant',
          entityId: targetTenant.slug,
          details: `${enabled ? 'Enabled' : 'Disabled'} ${moduleKey} module for ${targetTenant.name}.`,
        });
        return { ok: true, modulesJson: nextJson };
      }

      case 'save_assessment_draft':
      case 'submit_assessment': {
        const isSubmit = action === 'submit_assessment';
        const memberId = Number(payload.memberId);
        const assessmentType = String(payload.assessmentType ?? 'PARQ').trim().toUpperCase();
        const allowedTypes = new Set([
          'PARQ',
          'LIFESTYLE_HEALTH',
          'EXERCISE_ATTITUDE',
          'MUSCULOSKELETAL',
        ]);
        if (!allowedTypes.has(assessmentType)) {
          return { ok: false, error: 'Unsupported assessment form type.' };
        }

        if (!actorMeta.canAccessSensitiveAssessments) {
          return { ok: false, error: 'Forbidden: Your role cannot edit clinical assessments.' };
        }
        const [member] = await db
          .select()
          .from(members)
          .where(and(eq(members.id, memberId), eq(members.tenantId, tenantId)))
          .limit(1);
        if (!member) return { ok: false, error: 'Member not found.' };
        if (actorRole !== 'member' && !assertBranch(member.branchId)) {
          return { ok: false, error: 'Forbidden: Member belongs to another branch.' };
        }

        let actorTrainerId: number | null = null;
        if (actorRole === 'trainer') {
          const [actorUser] = await db
            .select({ name: users.name })
            .from(users)
            .where(sql`LOWER(${users.email}) = LOWER(${actor.email})`)
            .limit(1);
          if (actorUser) {
            const [matchedTrainer] = await db
              .select({ id: trainers.id })
              .from(trainers)
              .where(
                and(
                  eq(trainers.tenantId, tenantId),
                  sql`LOWER(${trainers.fullName}) = LOWER(${actorUser.name})`,
                ),
              )
              .limit(1);
            actorTrainerId = matchedTrainer?.id ?? null;
          }
        }

        const memberPtPurchases = await db
          .select({
            id: ptPurchases.id,
            memberId: ptPurchases.memberId,
            trainerId: ptPurchases.trainerId,
            status: ptPurchases.status,
          })
          .from(ptPurchases)
          .where(and(eq(ptPurchases.tenantId, tenantId), eq(ptPurchases.memberId, member.id)));

        const fillCheck = canFillAssessmentForm({
          actorRole,
          actorTrainerId,
          assessmentType,
          member,
          memberPurchases: memberPtPurchases,
        });
        if (!fillCheck.ok) {
          return { ok: false, error: fillCheck.error };
        }

        if (PT_ONLY_ASSESSMENT_TYPES.includes(assessmentType as (typeof PT_ONLY_ASSESSMENT_TYPES)[number])) {
          if (memberPtPurchases.length === 0 && actorRole !== 'super_admin' && actorRole !== 'gym_owner' && actorRole !== 'branch_manager') {
            return {
              ok: false,
              error: 'This questionnaire is restricted to Personal Training (PT) clients.',
            };
          }
        }

        const assessmentDate = String(
          payload.assessmentDate ?? new Date().toISOString().slice(0, 10),
        ).slice(0, 10);
        const formData =
          payload.formData && typeof payload.formData === 'object'
            ? (payload.formData as Record<string, unknown>)
            : {};
        const clientSignature = String(payload.clientSignature ?? '').trim().slice(0, 160);
        const witnessSignature = String(payload.witnessSignature ?? '').trim().slice(0, 160);
        const consentAccepted = Boolean(payload.consentAccepted);
        const notes = String(payload.notes ?? '').trim().slice(0, 1000);

        if (isSubmit && !consentAccepted) {
          return {
            ok: false,
            error: 'Please accept the declaration and consent acknowledgement before submitting.',
          };
        }
        if (isSubmit && !clientSignature) {
          return {
            ok: false,
            error: 'Please enter the client signature (full name) before submitting.',
          };
        }

        const existingVersions = await db
          .select({ id: assessments.id, version: assessments.version, status: assessments.status })
          .from(assessments)
          .where(
            and(
              eq(assessments.tenantId, tenantId),
              eq(assessments.memberId, member.id),
              eq(assessments.assessmentType, assessmentType),
              isNull(assessments.deletedAt),
            ),
          )
          .orderBy(desc(assessments.version));

        const latestDraft = existingVersions.find(
          (row) => row.status === 'In Progress' || row.status === 'Not Started',
        );
        const nextVersion = (existingVersions[0]?.version ?? 0) + 1;

        let status = isSubmit ? 'Submitted' : 'In Progress';
        let medicalClearanceStatus = 'Pending';
        let flaggedForReview = false;
        let parqEvalAnswers: {
          q1HeartCondition: boolean;
          q2ChestPainActivity: boolean;
          q3ChestPainRest: boolean;
          q4DizzinessBalance: boolean;
          q5BoneJoint: boolean;
          q6PrescriptionDrugs: boolean;
          q7OtherReason: boolean;
        } | null = null;

        if (assessmentType === 'PARQ') {
          const rawAns =
            formData.answers && typeof formData.answers === 'object'
              ? (formData.answers as Record<string, unknown>)
              : {};
          parqEvalAnswers = {
            q1HeartCondition: Boolean(rawAns.q1HeartCondition),
            q2ChestPainActivity: Boolean(rawAns.q2ChestPainActivity),
            q3ChestPainRest: Boolean(rawAns.q3ChestPainRest),
            q4DizzinessBalance: Boolean(rawAns.q4DizzinessBalance),
            q5BoneJoint: Boolean(rawAns.q5BoneJoint),
            q6PrescriptionDrugs: Boolean(rawAns.q6PrescriptionDrugs),
            q7OtherReason: Boolean(rawAns.q7OtherReason),
          };
          const evalRes = evaluateParqSubmission(parqEvalAnswers);
          flaggedForReview = evalRes.flaggedForReview;
          if (isSubmit) {
            status = evalRes.status;
            medicalClearanceStatus = evalRes.medicalClearanceStatus;
          } else if (evalRes.flaggedForReview) {
            medicalClearanceStatus = 'Requires Medical Clearance';
          }
        } else if (isSubmit) {
          status = 'Under Review';
        }

        const nextReassessmentDate = calculateNextReassessmentDate(
          assessmentDate,
          assessmentType === 'PARQ' ? 365 : 90,
        );

        let record;
        if (latestDraft) {
          // Only update an unsubmitted draft; never overwrite previously submitted records!
          const [updated] = await db
            .update(assessments)
            .set({
              assessmentDate,
              nextReassessmentDate,
              status,
              medicalClearanceStatus,
              flaggedForReview,
              payloadJson: JSON.stringify(formData),
              clientSignature,
              clientSignedAt: isSubmit ? assessmentDate : '',
              witnessSignature,
              consentAccepted,
              notes,
              submittedAt: isSubmit ? new Date() : null,
              updatedAt: new Date(),
            })
            .where(and(eq(assessments.id, latestDraft.id), eq(assessments.tenantId, tenantId)))
            .returning();
          record = updated;
        } else {
          const [inserted] = await db
            .insert(assessments)
            .values({
              tenantId,
              branchId: member.branchId,
              memberId: member.id,
              trainerId: member.assignedTrainerId,
              assessmentType,
              version: nextVersion,
              assessmentDate,
              nextReassessmentDate,
              status,
              medicalClearanceStatus,
              flaggedForReview,
              payloadJson: JSON.stringify(formData),
              clientSignature,
              clientSignedAt: isSubmit ? assessmentDate : '',
              witnessSignature,
              consentAccepted,
              notes,
              submittedAt: isSubmit ? new Date() : null,
              createdByEmail: actor.email,
              createdByRole: actor.role,
            })
            .returning();
          record = inserted;
        }

        if (isSubmit && assessmentType === 'PARQ' && parqEvalAnswers && record) {
          await db.insert(parqResponses).values({
            assessmentId: record.id,
            tenantId,
            memberId: member.id,
            ...parqEvalAnswers,
            followupQuestionNumbers: String(formData.followupQuestionNumbers ?? '').slice(0, 80),
            followupExplanation: String(formData.followupExplanation ?? '').slice(0, 2000),
            furtherMedicalEvaluationRequired:
              Boolean(formData.furtherMedicalEvaluationRequired) || flaggedForReview,
            originalAnswersJson: JSON.stringify(parqEvalAnswers),
          });
        }

        if (isSubmit && record) {
          await db.insert(auditLogs).values({
            tenantId,
            actorEmail: actor.email,
            actorRole: actor.role,
            action: flaggedForReview ? 'PARQ_FLAGGED_MEDICAL_CLEARANCE' : 'ASSESSMENT_SUBMITTED',
            entityType: 'Assessment',
            entityId: `${member.memberCode}:${assessmentType}:v${record.version}`,
            details: `${assessmentType} v${record.version} submitted for ${member.fullName}. Status: ${status}. Clearance: ${medicalClearanceStatus}.`,
          });
        }

        return { ok: true, assessment: record };
      }

      case 'review_parq_assessment': {
        const assessmentId = Number(payload.assessmentId);
        const nextStatus = String(payload.status ?? 'Reviewed').trim();
        const clearance = String(payload.medicalClearanceStatus ?? 'Under Review').trim();
        const reviewNotes = String(payload.reviewNotes ?? '').trim().slice(0, 2000);
        const trainerSig = String(payload.trainerSignature ?? '').trim().slice(0, 160);

        if (!actorMeta.canReviewParq) {
          return { ok: false, error: 'Forbidden: Your role cannot review PAR-Q medical clearance.' };
        }
        const [existing] = await db
          .select()
          .from(assessments)
          .where(and(eq(assessments.id, assessmentId), eq(assessments.tenantId, tenantId)))
          .limit(1);
        if (!existing) return { ok: false, error: 'Assessment record not found.' };
        if (!assertBranch(existing.branchId)) {
          return { ok: false, error: 'Forbidden: Assessment belongs to another branch.' };
        }

        const [member] = await db
          .select({ fullName: members.fullName, memberCode: members.memberCode })
          .from(members)
          .where(eq(members.id, existing.memberId))
          .limit(1);

        if (!reviewNotes) {
          return { ok: false, error: 'Review notes are required for audit traceability.' };
        }

        await db.insert(parqReviews).values({
          assessmentId: existing.id,
          tenantId,
          memberId: existing.memberId,
          reviewerEmail: actor.email,
          reviewerRole: actor.role,
          previousStatus: existing.status,
          nextStatus,
          medicalClearanceStatus: clearance,
          reviewNotes,
          trainerVerificationSignature: trainerSig || actor.email,
        });

        await db
          .update(assessments)
          .set({
            status: nextStatus,
            medicalClearanceStatus: clearance,
            trainerNotes: reviewNotes,
            trainerSignature: trainerSig || existing.trainerSignature,
            trainerSignedAt: new Date().toISOString().slice(0, 10),
            reviewedBy: actor.email,
            reviewedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(and(eq(assessments.id, existing.id), eq(assessments.tenantId, tenantId)));

        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'PARQ_MANUAL_REVIEW',
          entityType: 'Assessment',
          entityId: `${member?.memberCode ?? existing.memberId}:${existing.assessmentType}:v${existing.version}`,
          details: `Manual review by ${actor.email} (${actor.role}): ${existing.status} -> ${nextStatus}, clearance: ${clearance}. Original responses preserved immutably.`,
        });

        return { ok: true };
      }

      case 'save_trainer_observation': {
        const assessmentId = Number(payload.assessmentId);
        const trainerNotes = String(payload.trainerNotes ?? '').trim().slice(0, 2000);
        const cautionExercises = String(payload.cautionExercises ?? '').trim().slice(0, 1000);
        const movementLimitations = String(payload.movementLimitations ?? '').trim().slice(0, 1000);
        const referralRecommended = Boolean(payload.referralRecommended);
        const trainerSig = String(payload.trainerSignature ?? actor.email).trim().slice(0, 160);

        if (!actorMeta.canReviewParq) {
          return { ok: false, error: 'Forbidden: Your role cannot save clinical observations.' };
        }
        const [existing] = await db
          .select()
          .from(assessments)
          .where(and(eq(assessments.id, assessmentId), eq(assessments.tenantId, tenantId)))
          .limit(1);
        if (!existing) return { ok: false, error: 'Assessment record not found.' };
        if (!assertBranch(existing.branchId)) {
          return { ok: false, error: 'Forbidden: Assessment belongs to another branch.' };
        }

        let parsed: Record<string, unknown> = {};
        try {
          parsed = JSON.parse(existing.payloadJson) as Record<string, unknown>;
        } catch {
          parsed = {};
        }

        const mergedPayload = {
          ...parsed,
          trainerObservations: trainerNotes,
          cautionExercises,
          movementLimitations: movementLimitations || parsed.movementLimitations || '',
          referralRecommended,
        };

        await db
          .update(assessments)
          .set({
            payloadJson: JSON.stringify(mergedPayload),
            trainerNotes,
            trainerSignature: trainerSig,
            trainerSignedAt: new Date().toISOString().slice(0, 10),
            status: referralRecommended ? 'Requires Medical Clearance' : 'Reviewed',
            medicalClearanceStatus: referralRecommended
              ? 'Requires Medical Clearance'
              : existing.medicalClearanceStatus,
            reviewedBy: actor.email,
            reviewedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(and(eq(assessments.id, existing.id), eq(assessments.tenantId, tenantId)));

        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'TRAINER_OBSERVATION_SAVED',
          entityType: 'Assessment',
          entityId: `${existing.assessmentType}:v${existing.version}`,
          details: `Trainer observations updated by ${actor.email}. Healthcare referral flagged: ${referralRecommended ? 'Yes' : 'No'}.`,
        });

        return { ok: true };
      }

      case 'save_fitness_assessment': {
        const memberId = Number(payload.memberId);
        const assessmentDate = String(
          payload.assessmentDate ?? new Date().toISOString().slice(0, 10),
        ).slice(0, 10);
        const formData =
          payload.formData && typeof payload.formData === 'object'
            ? (payload.formData as Record<string, unknown>)
            : {};
        const trainerNotes = String(payload.trainerNotes ?? '').trim().slice(0, 2000);
        const trainerSignature = String(payload.trainerSignature ?? actor.email).trim().slice(0, 160);

        if (!actorMeta.canEditFitnessTests) {
          return { ok: false, error: 'Forbidden: Your role cannot record physical fitness assessments.' };
        }
        const [member] = await db
          .select()
          .from(members)
          .where(and(eq(members.id, memberId), eq(members.tenantId, tenantId)))
          .limit(1);
        if (!member) return { ok: false, error: 'Member not found.' };
        if (!assertBranch(member.branchId)) {
          return { ok: false, error: 'Forbidden: Member belongs to another branch.' };
        }
        const fitnessFillCheck = canFillAssessmentForm({
          actorRole,
          actorTrainerId: null,
          assessmentType: 'FITNESS_TEST',
          member,
          memberPurchases: [],
        });
        if (!fitnessFillCheck.ok) {
          return { ok: false, error: fitnessFillCheck.error };
        }

        const existingVersions = await db
          .select({ version: assessments.version })
          .from(assessments)
          .where(
            and(
              eq(assessments.tenantId, tenantId),
              eq(assessments.memberId, member.id),
              eq(assessments.assessmentType, 'FITNESS_TEST'),
              isNull(assessments.deletedAt),
            ),
          )
          .orderBy(desc(assessments.version));
        const nextVersion = (existingVersions[0]?.version ?? 0) + 1;
        const nextReassessmentDate = calculateNextReassessmentDate(assessmentDate, 90);

        const numOrNull = (val: unknown): number | null => {
          if (val === null || val === undefined || val === '') return null;
          const n = Number(val);
          return Number.isFinite(n) ? n : null;
        };
        const intOrNull = (val: unknown): number | null => {
          const n = numOrNull(val);
          return n !== null ? Math.round(n) : null;
        };

        const [created] = await db
          .insert(assessments)
          .values({
            tenantId,
            branchId: member.branchId,
            memberId: member.id,
            trainerId: member.assignedTrainerId,
            assessmentType: 'FITNESS_TEST',
            version: nextVersion,
            assessmentDate,
            nextReassessmentDate,
            status: 'Completed',
            medicalClearanceStatus: 'Cleared',
            flaggedForReview: false,
            payloadJson: JSON.stringify(formData),
            trainerSignature,
            trainerSignedAt: assessmentDate,
            trainerNotes,
            submittedAt: new Date(),
            reviewedBy: actor.email,
            reviewedAt: new Date(),
            createdByEmail: actor.email,
            createdByRole: actor.role,
          })
          .returning();

        const weightKg = numOrNull(formData.weightKg);
        const bodyFatPct = numOrNull(formData.bodyFatPct);

        await db.insert(fitnessTestSnapshots).values({
          assessmentId: created.id,
          tenantId,
          branchId: member.branchId,
          memberId: member.id,
          assessmentDate,
          weightKg,
          heightCm: numOrNull(formData.heightCm),
          bmi: numOrNull(formData.bmi),
          bmrKcal: intOrNull(formData.bmrKcal),
          bodyFatPct,
          bodyFatMethod: String(formData.bodyFatMethod ?? 'Jackson-Pollock 3-Site'),
          waistCm: numOrNull(formData.waistCm),
          hipCm: numOrNull(formData.hipsCm),
          waistHipRatio: numOrNull(formData.waistHipRatio),
          restingHrBpm: intOrNull(formData.restingHrBpm),
          exerciseHrBpm: intOrNull(formData.exerciseHrBpm),
          systolicBp: intOrNull(formData.systolicBp),
          diastolicBp: intOrNull(formData.diastolicBp),
          balkeVo2Max: numOrNull(formData.balkeVo2Max),
          rockportVo2Max: numOrNull(formData.rockportVo2Max),
          mets: numOrNull(formData.mets),
          flexorSec: intOrNull(formData.flexorSec),
          extensorSec: intOrNull(formData.extensorSec),
          sideBridgeRightSec: intOrNull(formData.sideBridgeRightSec),
          sideBridgeLeftSec: intOrNull(formData.sideBridgeLeftSec),
          plankSec: intOrNull(formData.plankSec),
          squatReps: intOrNull(formData.squatReps),
          storkStandSec: intOrNull(formData.storkStandSec),
          rombergSec: intOrNull(formData.rombergSec),
        });

        if (weightKg || bodyFatPct) {
          await db
            .update(members)
            .set({
              ...(weightKg ? { weightKg: Math.round(weightKg) } : {}),
              ...(bodyFatPct ? { bodyFatPct: Math.round(bodyFatPct) } : {}),
            })
            .where(and(eq(members.id, member.id), eq(members.tenantId, tenantId)));
        }

        await db.insert(auditLogs).values({
          tenantId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'FITNESS_ASSESSMENT_RECORDED',
          entityType: 'Assessment',
          entityId: `${member.memberCode}:FITNESS_TEST:v${nextVersion}`,
          details: `Physical fitness assessment v${nextVersion} saved for ${member.fullName} (Weight: ${weightKg ?? '-'} kg, BMI: ${numOrNull(formData.bmi) ?? '-'}).`,
        });

        return { ok: true, assessment: created };
      }

      default:
        return { ok: false, error: `Unknown workspace action: ${action}` };
    }
  } catch (error) {
    wrapDbError(`executeWorkspaceMutation:${action}`, error);
  }
}
