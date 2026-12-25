import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPaymentOrRefund,
  buildStaffQrToken,
  calculateGstInvoice,
  calculateMembershipEndDate,
  canApprovePendingMember,
  canAssignTargetRole,
  canCancelWithNotice,
  canDeleteTrainerRole,
  canFillAssessmentForm,
  canPerformAction,
  canResetMemberPassword,
  canSchedulePtSessionForPair,
  computeAgeFromDob,
  computeBreakMinutes,
  computeLiveTrainerStats,
  computeWorkoutDurationMinutes,
  deductPtSession,
  evaluateBranchDeletion,
  evaluateCheckInEligibility,
  evaluateCrossBranchCheckIn,
  formatDurationMinutes,
  formatInr,
  formatInvoiceNumber,
  formatTrainerAvailability,
  getMembersExpiringWithinDays,
  getMemberTypeLabel,
  getOngoingPtPurchase,
  getSameDayVisitingBranchId,
  groupAttendanceByIstDate,
  hasBookingConflict,
  isBranchOwnershipAllowed,
  isConsultationModuleEnabled,
  isLeadConverted,
  isPtMember,
  isSectionAllowedForRole,
  isWebsiteSignupMember,
  parseShiftBreaks,
  parseTrainerAvailability,
  resolveBodyStatsDisplay,
  resolveMemberByQrOrQuery,
  resolveMemberRegistrationStatus,
  resolveStaffOnboardingDecision,
  ROLE_META,
  scopeRecordsByTenantAndBranch,
  toggleTenantModuleJson,
  toIstDateKey,
} from './gym-rules';

test('membership end date extends cleanly by frozen days (SRS Rule 1)', () => {
  assert.equal(calculateMembershipEndDate('2026-12-01', 90, 0), '2027-03-01');
  assert.equal(calculateMembershipEndDate('2026-12-01', 90, 14), '2027-03-15');
});

test('expired and frozen members are blocked on check-in unless staff overrides with reason (SRS Rule 2)', () => {
  const blocked = evaluateCheckInEligibility({
    memberStatus: 'Expired',
    balanceDueInr: 0,
    canOverride: true,
    overrideReason: '',
  });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.requiresOverride, true);

  const overridden = evaluateCheckInEligibility({
    memberStatus: 'Frozen',
    balanceDueInr: 0,
    canOverride: true,
    overrideReason: 'Renewal UPI pending verification',
  });
  assert.equal(overridden.allowed, true);
  assert.match(overridden.warning, /Override approved/);

  const activeWithDues = evaluateCheckInEligibility({
    memberStatus: 'Active',
    balanceDueInr: 2500,
  });
  assert.equal(activeWithDues.allowed, true);
  assert.equal(activeWithDues.warning, 'Balance due: ₹2,500');
});

test('GST invoice breakup and sequential numbering follow Indian INR context', () => {
  const calc = calculateGstInvoice({ subtotalInr: 12000, discountInr: 1000, gstRate: 18 });
  assert.equal(calc.taxableInr, 11000);
  assert.equal(calc.gstAmountInr, 1980);
  assert.equal(calc.cgstInr, 990);
  assert.equal(calc.sgstInr, 990);
  assert.equal(calc.totalInr, 12980);
  assert.equal(formatInr(129800), '₹1,29,800');
  assert.equal(formatInvoiceNumber('IFC/26-27', 7), 'IFC/26-27/0007');
});

test('immutable ledger enforces admin approval for refunds above limit (SRS Rules 5 & 6)', () => {
  const blockedRefund = applyPaymentOrRefund({
    totalInr: 12980,
    currentPaidInr: 12980,
    amountInr: 4000,
    type: 'Refund',
    refundApprovalLimitInr: 2000,
    isAdmin: false,
  });
  assert.equal(blockedRefund.ok, false);
  assert.equal(blockedRefund.requiresAdminApproval, true);

  const approvedRefund = applyPaymentOrRefund({
    totalInr: 12980,
    currentPaidInr: 12980,
    amountInr: 4000,
    type: 'Refund',
    refundApprovalLimitInr: 2000,
    isAdmin: true,
  });
  assert.equal(approvedRefund.ok, true);
  assert.equal(approvedRefund.paidInr, 8980);
  assert.equal(approvedRefund.balanceDueInr, 4000);
  assert.equal(approvedRefund.status, 'Partial');
});

test('PT booking prevents overlapping trainer slots and deducts sessions on complete/missed (SRS Rules 3 & 4)', () => {
  const existing = [
    {
      trainerId: 5,
      scheduledDate: '2026-12-14',
      startTime: '07:00',
      endTime: '08:00',
      status: 'Scheduled',
    },
  ];
  assert.equal(
    hasBookingConflict(existing, {
      trainerId: 5,
      scheduledDate: '2026-12-14',
      startTime: '07:30',
      endTime: '08:30',
    }),
    true,
  );
  assert.equal(
    hasBookingConflict(existing, {
      trainerId: 5,
      scheduledDate: '2026-12-14',
      startTime: '08:00',
      endTime: '09:00',
    }),
    false,
  );

  assert.equal(deductPtSession(10, 'Scheduled', 'Completed'), 9);
  assert.equal(deductPtSession(10, 'Scheduled', 'Missed'), 9);
  assert.equal(deductPtSession(10, 'Scheduled', 'Cancelled'), 10);
  assert.equal(deductPtSession(9, 'Completed', 'Completed'), 9);

  assert.equal(canCancelWithNotice('2026-12-15', '18:00', '2026-12-14T10:00:00+05:30', 12), true);
  assert.equal(canCancelWithNotice('2026-12-14', '14:00', '2026-12-14T10:00:00+05:30', 12), false);
});

test('strict multi-tenant and branch isolation prevents cross-tenant leakage (SRS Rule 7)', () => {
  const rows = [
    { id: 1, tenantId: 1, branchId: 10, name: 'Aarav (indusfitclub)' },
    { id: 2, tenantId: 1, branchId: 11, name: 'Diya (indusfitclub)' },
    { id: 3, tenantId: 2, branchId: 20, name: 'Kabir (apexiron)' },
  ];
  const t1All = scopeRecordsByTenantAndBranch(rows, 1, 'all');
  assert.equal(t1All.length, 2);
  assert.ok(t1All.every((r) => r.tenantId === 1));

  const t1Branch10 = scopeRecordsByTenantAndBranch(rows, 1, 10);
  assert.equal(t1Branch10.length, 1);
  assert.equal(t1Branch10[0].name, 'Aarav (indusfitclub)');

  const t2All = scopeRecordsByTenantAndBranch(rows, 2, 'all');
  assert.equal(t2All.length, 1);
  assert.equal(t2All[0].name, 'Kabir (apexiron)');

  assert.equal(isSectionAllowedForRole('front_desk', 'tenants'), false);
  assert.equal(isSectionAllowedForRole('super_admin', 'tenants'), true);
  assert.equal(isSectionAllowedForRole('member', 'member_home'), true);
});

test('QR scanner resolution and cross-branch check-in unlock same-day visiting PT access', () => {
  const clubMembers = [
    { id: 1, memberCode: 'IFC-1001', qrToken: 'INDUSFIT:IFC-1001:BLR-KOR' },
    { id: 2, memberCode: 'IFC-1002', qrToken: 'INDUSFIT:IFC-1002:BLR-IND' },
  ];

  assert.equal(
    resolveMemberByQrOrQuery(clubMembers, '  indusfit:ifc-1001:blr-kor ')?.id,
    1,
  );
  assert.equal(resolveMemberByQrOrQuery(clubMembers, 'IFC-1002')?.id, 2);
  assert.equal(resolveMemberByQrOrQuery(clubMembers, 'Aarav'), null);

  const visiting = evaluateCrossBranchCheckIn({
    memberHomeBranchId: 10,
    memberHomeBranchName: 'Koramangala Flagship',
    checkInBranchId: 11,
    checkInBranchName: 'Indiranagar Studio',
  });
  assert.equal(visiting.isVisitingBranch, true);
  assert.equal(visiting.unlocksSameDayPt, true);
  assert.match(visiting.visitingNotice, /Indiranagar Studio/);
  assert.match(visiting.visitingNotice, /Same-day PT program access active/);

  const home = evaluateCrossBranchCheckIn({
    memberHomeBranchId: 10,
    memberHomeBranchName: 'Koramangala Flagship',
    checkInBranchId: 10,
    checkInBranchName: 'Koramangala Flagship',
  });
  assert.equal(home.isVisitingBranch, false);
  assert.equal(home.unlocksSameDayPt, false);
  assert.equal(home.visitingNotice, '');

  assert.equal(toIstDateKey('2026-12-13T19:00:00.000Z'), '2026-12-14');

  const attendanceLog = [
    { memberId: 1, branchId: 11, checkInAt: '2026-12-14T03:00:00.000Z' }, // 08:30 IST on Dec 14
    { memberId: 1, branchId: 12, checkInAt: '2026-12-12T06:00:00.000Z' }, // Previous day
  ];
  assert.equal(getSameDayVisitingBranchId(attendanceLog, 1, 10, '2026-12-14'), 11);
  assert.equal(getSameDayVisitingBranchId(attendanceLog, 1, 10, '2026-12-15'), null);
});

test('role-based access flags, team management allowlist, and branch ownership checks stay strictly enforced', () => {
  // Trainer & consultant must never see financial, lead, export, commission, or team management controls
  for (const r of ['trainer', 'consultant'] as const) {
    assert.equal(ROLE_META[r].canManageBilling, false);
    assert.equal(ROLE_META[r].canRegisterMember, false);
    assert.equal(ROLE_META[r].canFreezeOrRenew, false);
    assert.equal(ROLE_META[r].canViewLeads, false);
    assert.equal(ROLE_META[r].canExportData, false);
    assert.equal(ROLE_META[r].canViewCommission, false);
    assert.equal(ROLE_META[r].canManageTeam, false);
    assert.equal(ROLE_META[r].canViewTeam, false);
    assert.equal(ROLE_META[r].isBranchLocked, true);
    assert.equal(canPerformAction(r, 'register_member'), false);
    assert.equal(canPerformAction(r, 'record_payment'), false);
    assert.equal(canPerformAction(r, 'update_user_role'), false);
  }

  // Front desk can manage desk ops & dues, but cannot see sensitive assessments, exports, commissions, or team management
  assert.equal(ROLE_META.front_desk.canManageBilling, true);
  assert.equal(ROLE_META.front_desk.canRegisterMember, true);
  assert.equal(ROLE_META.front_desk.canFreezeOrRenew, true);
  assert.equal(ROLE_META.front_desk.canAccessSensitiveAssessments, false);
  assert.equal(ROLE_META.front_desk.canExportData, false);
  assert.equal(ROLE_META.front_desk.canViewCommission, false);
  assert.equal(ROLE_META.front_desk.canManageTeam, false);
  assert.equal(ROLE_META.front_desk.isBranchLocked, true);

  // Branch manager can view own branch team, but cannot edit roles
  assert.equal(ROLE_META.branch_manager.canViewTeam, true);
  assert.equal(ROLE_META.branch_manager.canManageTeam, false);
  assert.equal(canPerformAction('branch_manager', 'update_user_role'), false);
  assert.equal(ROLE_META.branch_manager.isBranchLocked, true);

  // Gym owner & super admin can manage team; only super admin can touch super_admin accounts or multi-tenant controls
  assert.equal(canPerformAction('gym_owner', 'update_user_role'), true);
  assert.equal(canPerformAction('super_admin', 'update_user_role'), true);
  assert.equal(canAssignTargetRole('gym_owner', 'trainer', 'member'), true);
  assert.equal(canAssignTargetRole('gym_owner', 'super_admin', 'member'), false);
  assert.equal(canAssignTargetRole('gym_owner', 'gym_owner', 'super_admin'), false);
  assert.equal(canAssignTargetRole('super_admin', 'super_admin', 'member'), true);
  assert.equal(canAssignTargetRole('branch_manager', 'trainer', 'member'), false);

  // Member stays locked to self-only flows
  assert.equal(ROLE_META.member.canManageBilling, false);
  assert.equal(ROLE_META.member.canViewLeads, false);
  assert.equal(ROLE_META.member.canViewTeam, false);
  assert.equal(canPerformAction('member', 'update_user_role'), false);

  // Branch ownership helper enforces lock except cross-branch check-in and unlocked roles
  assert.equal(
    isBranchOwnershipAllowed({ role: 'trainer', actorBranchId: 10, targetBranchId: 11 }),
    false,
  );
  assert.equal(
    isBranchOwnershipAllowed({ role: 'trainer', actorBranchId: 10, targetBranchId: 10 }),
    true,
  );
  assert.equal(
    isBranchOwnershipAllowed({
      role: 'front_desk',
      actorBranchId: 10,
      targetBranchId: 11,
      allowCrossBranchCheckIn: true,
    }),
    true,
  );
  assert.equal(
    isBranchOwnershipAllowed({ role: 'gym_owner', actorBranchId: 10, targetBranchId: 11 }),
    true,
  );
  assert.equal(
    isBranchOwnershipAllowed({ role: 'super_admin', actorBranchId: null, targetBranchId: 11 }),
    true,
  );
});

test('plan management, branch deletion guards, and trainer/consultant onboarding follow RBAC workflow', () => {
  // Plans & branch delete are strictly Admin / Super Admin only
  for (const r of ['super_admin', 'gym_owner'] as const) {
    assert.equal(ROLE_META[r].canManagePlans, true);
    assert.equal(ROLE_META[r].canDeleteBranches, true);
    assert.equal(canPerformAction(r, 'create_plan'), true);
    assert.equal(canPerformAction(r, 'toggle_plan_status'), true);
    assert.equal(canPerformAction(r, 'delete_plan'), true);
    assert.equal(canPerformAction(r, 'create_pt_package'), true);
    assert.equal(canPerformAction(r, 'delete_pt_package'), true);
    assert.equal(canPerformAction(r, 'delete_branch'), true);
  }
  for (const r of ['branch_manager', 'front_desk', 'trainer', 'consultant', 'member'] as const) {
    assert.equal(ROLE_META[r].canManagePlans, false);
    assert.equal(ROLE_META[r].canDeleteBranches, false);
    assert.equal(canPerformAction(r, 'create_plan'), false);
    assert.equal(canPerformAction(r, 'create_pt_package'), false);
    assert.equal(canPerformAction(r, 'delete_pt_package'), false);
    assert.equal(canPerformAction(r, 'delete_branch'), false);
  }

  // Front desk can apply to onboard staff in their own branch, always Pending Activation (isActive = false), no commission control
  const deskApply = resolveStaffOnboardingDecision({
    actorRole: 'front_desk',
    actorBranchId: 10,
    requestedBranchId: 10,
    requestedActive: true, // malicious client attempt must be overridden
  });
  assert.equal(deskApply.ok, true);
  assert.equal(deskApply.isActive, false);
  assert.equal(deskApply.canSetCommission, false);
  assert.equal(canPerformAction('front_desk', 'set_trainer_active'), false);
  assert.equal(isSectionAllowedForRole('front_desk', 'team'), true);

  // Front desk blocked from onboarding into another branch
  const deskCrossBranch = resolveStaffOnboardingDecision({
    actorRole: 'front_desk',
    actorBranchId: 10,
    requestedBranchId: 11,
  });
  assert.equal(deskCrossBranch.ok, false);

  // Branch manager can onboard and activate within own branch only
  const mgrOnboard = resolveStaffOnboardingDecision({
    actorRole: 'branch_manager',
    actorBranchId: 10,
    requestedBranchId: 10,
    requestedActive: true,
  });
  assert.equal(mgrOnboard.ok, true);
  assert.equal(mgrOnboard.isActive, true);
  assert.equal(mgrOnboard.canSetCommission, true);
  assert.equal(canPerformAction('branch_manager', 'set_trainer_active'), true);

  const mgrCrossBranch = resolveStaffOnboardingDecision({
    actorRole: 'branch_manager',
    actorBranchId: 10,
    requestedBranchId: 11,
  });
  assert.equal(mgrCrossBranch.ok, false);

  // Admin / Super Admin can onboard across any branch and activate immediately
  const adminOnboard = resolveStaffOnboardingDecision({
    actorRole: 'gym_owner',
    actorBranchId: null,
    requestedBranchId: 12,
    requestedActive: true,
  });
  assert.equal(adminOnboard.ok, true);
  assert.equal(adminOnboard.branchId, 12);
  assert.equal(adminOnboard.isActive, true);

  // Trainer, consultant, and member cannot onboard staff
  for (const r of ['trainer', 'consultant', 'member'] as const) {
    assert.equal(
      resolveStaffOnboardingDecision({ actorRole: r, actorBranchId: 10, requestedBranchId: 10 }).ok,
      false,
    );
  }

  // Branch deletion guards
  assert.equal(
    evaluateBranchDeletion({
      actorRole: 'branch_manager',
      totalBranchesInTenant: 3,
      linkedMembersCount: 0,
      linkedTrainersCount: 0,
      linkedUsersCount: 0,
      linkedInvoicesCount: 0,
      linkedAttendanceCount: 0,
      linkedPtSessionsCount: 0,
      linkedLeadsCount: 0,
      linkedPurchasesCount: 0,
      linkedAssessmentsCount: 0,
    }).ok,
    false,
  );
  assert.equal(
    evaluateBranchDeletion({
      actorRole: 'gym_owner',
      totalBranchesInTenant: 1,
      linkedMembersCount: 0,
      linkedTrainersCount: 0,
      linkedUsersCount: 0,
      linkedInvoicesCount: 0,
      linkedAttendanceCount: 0,
      linkedPtSessionsCount: 0,
      linkedLeadsCount: 0,
      linkedPurchasesCount: 0,
      linkedAssessmentsCount: 0,
    }).ok,
    false,
  );
  const blockedByMembers = evaluateBranchDeletion({
    actorRole: 'super_admin',
    totalBranchesInTenant: 2,
    linkedMembersCount: 4,
    linkedTrainersCount: 1,
    linkedUsersCount: 0,
    linkedInvoicesCount: 0,
    linkedAttendanceCount: 0,
    linkedPtSessionsCount: 0,
    linkedLeadsCount: 0,
    linkedPurchasesCount: 0,
    linkedAssessmentsCount: 0,
  });
  assert.equal(blockedByMembers.ok, false);
  assert.match(blockedByMembers.error ?? '', /4 member/);

  assert.equal(
    evaluateBranchDeletion({
      actorRole: 'gym_owner',
      totalBranchesInTenant: 2,
      linkedMembersCount: 0,
      linkedTrainersCount: 0,
      linkedUsersCount: 0,
      linkedInvoicesCount: 0,
      linkedAttendanceCount: 0,
      linkedPtSessionsCount: 0,
      linkedLeadsCount: 0,
      linkedPurchasesCount: 0,
      linkedAssessmentsCount: 0,
    }).ok,
    true,
  );
});

test('pending approval workflow, strict no-money roles, and check-in guard enforce enterprise boundaries', () => {
  // Pending Approval members cannot check in, even if staff has override permission
  const pendingCheckIn = evaluateCheckInEligibility({
    memberStatus: 'Pending Approval',
    balanceDueInr: 0,
    canOverride: true,
    overrideReason: 'Emergency override attempt',
  });
  assert.equal(pendingCheckIn.allowed, false);
  assert.equal(pendingCheckIn.requiresOverride, false);
  assert.match(pendingCheckIn.reason ?? '', /Pending Approval/);

  // Member has NO billing section, NO revenue view, and CANNOT schedule PT sessions
  assert.equal(isSectionAllowedForRole('member', 'billing'), false);
  assert.equal(ROLE_META.member.mobilePrimaryTabs.includes('billing'), false);
  assert.equal(ROLE_META.member.canViewRevenue, false);
  assert.equal(canPerformAction('member', 'schedule_pt_session'), false);
  assert.equal(canPerformAction('member', 'submit_assessment'), false);
  assert.equal(canPerformAction('member', 'save_assessment_draft'), false);

  // Trainer, consultant, and front desk must NEVER see aggregate gym/branch revenue totals
  for (const r of ['front_desk', 'trainer', 'consultant', 'member'] as const) {
    assert.equal(ROLE_META[r].canViewRevenue, false);
    assert.equal(ROLE_META[r].canViewReports, false);
  }
  // Branch manager, admin, and super admin see revenue within their allowed scope
  for (const r of ['branch_manager', 'gym_owner', 'super_admin'] as const) {
    assert.equal(ROLE_META[r].canViewRevenue, true);
  }

  // Front Desk member registration enters Pending Approval; Manager/Admin activate directly
  assert.equal(resolveMemberRegistrationStatus('front_desk'), 'Pending Approval');
  assert.equal(resolveMemberRegistrationStatus('branch_manager'), 'Active');
  assert.equal(resolveMemberRegistrationStatus('gym_owner'), 'Active');
  assert.equal(resolveMemberRegistrationStatus('super_admin'), 'Active');

  // Website signup detection
  assert.equal(
    isWebsiteSignupMember({ planName: 'Pending Assignment', healthNotes: '' }),
    true,
  );
  assert.equal(
    isWebsiteSignupMember({ planName: 'Quarterly All-Access', healthNotes: 'Desk walk-in' }),
    false,
  );

  // Front Desk can approve website signups, NOT Desk-created pending members
  assert.equal(
    canApprovePendingMember({ actorRole: 'front_desk', isWebsiteSignup: true }).ok,
    true,
  );
  assert.equal(
    canApprovePendingMember({ actorRole: 'front_desk', isWebsiteSignup: false }).ok,
    false,
  );

  // Branch Manager / Admin / Super Admin can approve both
  for (const r of ['branch_manager', 'gym_owner', 'super_admin'] as const) {
    assert.equal(canApprovePendingMember({ actorRole: r, isWebsiteSignup: true }).ok, true);
    assert.equal(canApprovePendingMember({ actorRole: r, isWebsiteSignup: false }).ok, true);
  }

  // Trainer / consultant / member cannot approve any pending member
  for (const r of ['trainer', 'consultant', 'member'] as const) {
    assert.equal(canApprovePendingMember({ actorRole: r, isWebsiteSignup: true }).ok, false);
    assert.equal(canApprovePendingMember({ actorRole: r, isWebsiteSignup: false }).ok, false);
  }
});

test('workout duration calendar, live trainer stats, PT trainer assignment, password reset, and lead conversion rules', () => {
  // Duration helpers
  assert.equal(
    computeWorkoutDurationMinutes('2026-12-22T01:30:00.000Z', '2026-12-22T02:55:00.000Z'),
    85,
  );
  assert.equal(computeWorkoutDurationMinutes('2026-12-22T01:30:00.000Z', null), 0);
  assert.equal(formatDurationMinutes(85), '1h 25m');
  assert.equal(formatDurationMinutes(60), '1h');
  assert.equal(formatDurationMinutes(42), '42m');

  // IST calendar grouping (01:30 UTC == 07:00 IST on same day)
  const grouped = groupAttendanceByIstDate([
    { checkInAt: '2026-12-22T01:30:00.000Z', checkOutAt: '2026-12-22T02:30:00.000Z' },
    { checkInAt: '2026-12-22T12:00:00.000Z', checkOutAt: '2026-12-22T12:45:00.000Z' },
    { checkInAt: '2026-12-21T20:00:00.000Z', checkOutAt: null }, // 2026-12-22 01:30 IST
  ]);
  assert.equal(grouped.get('2026-12-22')?.visitCount, 3);
  assert.equal(grouped.get('2026-12-22')?.totalMinutes, 105);
  assert.equal(grouped.get('2026-12-22')?.hasActiveSession, true);

  // Live trainer stats deduplicate members assigned directly and via PT package
  const liveTrainers = computeLiveTrainerStats(
    [
      { id: 1, assignedMembersCount: 0, sessionsDelivered: 0 },
      { id: 2, assignedMembersCount: 99, sessionsDelivered: 99 },
    ],
    [
      { id: 10, assignedTrainerId: 1, status: 'Active' },
      { id: 11, assignedTrainerId: 1, status: 'Closed' },
      { id: 12, assignedTrainerId: 2, status: 'Active' },
    ],
    [
      { memberId: 10, trainerId: 1, status: 'Active' },
      { memberId: 13, trainerId: 1, status: 'Active' },
    ],
    [
      { trainerId: 1, status: 'Completed' },
      { trainerId: 1, status: 'Completed' },
      { trainerId: 1, status: 'Scheduled' },
      { trainerId: 2, status: 'Missed' },
    ],
  );
  assert.equal(liveTrainers[0].assignedMembersCount, 2);
  assert.equal(liveTrainers[0].sessionsDelivered, 2);
  assert.equal(liveTrainers[1].assignedMembersCount, 1);
  assert.equal(liveTrainers[1].sessionsDelivered, 0);

  // PT session scheduling: trainer restricted to assigned members + own profile
  assert.equal(
    canSchedulePtSessionForPair({
      actorRole: 'trainer',
      actorTrainerId: 1,
      requestedTrainerId: 1,
      member: { id: 10, assignedTrainerId: 1 },
      memberPurchases: [],
      sessionType: 'PT',
    }).ok,
    true,
  );
  assert.equal(
    canSchedulePtSessionForPair({
      actorRole: 'trainer',
      actorTrainerId: 1,
      requestedTrainerId: 1,
      member: { id: 12, assignedTrainerId: 2 },
      memberPurchases: [],
      sessionType: 'PT',
    }).ok,
    false,
  );
  assert.equal(
    canSchedulePtSessionForPair({
      actorRole: 'trainer',
      actorTrainerId: 1,
      requestedTrainerId: 2,
      member: { id: 10, assignedTrainerId: 1 },
      memberPurchases: [],
      sessionType: 'PT',
    }).ok,
    false,
  );
  // Front desk can assign ANY active trainer (substitute coach)
  assert.equal(
    canSchedulePtSessionForPair({
      actorRole: 'front_desk',
      actorTrainerId: null,
      requestedTrainerId: 2,
      member: { id: 10, assignedTrainerId: 1 },
      memberPurchases: [],
      sessionType: 'PT',
    }).ok,
    true,
  );

  // Member password reset RBAC & branch isolation
  assert.equal(canResetMemberPassword({ actorRole: 'front_desk', actorBranchId: 1, targetMemberBranchId: 1 }).ok, true);
  assert.equal(canResetMemberPassword({ actorRole: 'front_desk', actorBranchId: 1, targetMemberBranchId: 2 }).ok, false);
  assert.equal(canResetMemberPassword({ actorRole: 'branch_manager', actorBranchId: 1, targetMemberBranchId: 1 }).ok, true);
  assert.equal(canResetMemberPassword({ actorRole: 'gym_owner', actorBranchId: null, targetMemberBranchId: 2 }).ok, true);
  assert.equal(canResetMemberPassword({ actorRole: 'trainer', actorBranchId: 1, targetMemberBranchId: 1 }).ok, false);
  assert.equal(canResetMemberPassword({ actorRole: 'member', actorBranchId: 1, targetMemberBranchId: 1 }).ok, false);

  // Every role has access to profile section
  for (const r of Object.keys(ROLE_META) as Array<keyof typeof ROLE_META>) {
    assert.equal(isSectionAllowedForRole(r, 'profile'), true);
  }

  // Lead conversion helper
  assert.equal(isLeadConverted({ status: 'Converted' }), true);
  assert.equal(isLeadConverted({ status: 'converted' }), true);
  assert.equal(isLeadConverted({ status: 'New' }), false);
});

test('consultation module toggle, PT member tracking, assessment edit RBAC, walk-in PT log, age, and body stats', () => {
  // Consultation module toggle (Super Admin only)
  assert.equal(isConsultationModuleEnabled('{"qrAttendance":true}'), true);
  assert.equal(isConsultationModuleEnabled('{"consultations":false}'), false);
  assert.equal(isConsultationModuleEnabled('{"consultations":true}'), true);
  const disabledJson = toggleTenantModuleJson('{"qrAttendance":true,"consultations":true}', 'consultations', false);
  assert.equal(isConsultationModuleEnabled(disabledJson), false);
  assert.equal(canPerformAction('super_admin', 'toggle_tenant_module'), true);
  assert.equal(canPerformAction('gym_owner', 'toggle_tenant_module'), false);
  assert.equal(canPerformAction('branch_manager', 'toggle_tenant_module'), false);

  // PT member vs Regular classification
  const purchases = [
    { memberId: 1, status: 'Active', remainingSessions: 8 },
    { memberId: 2, status: 'Expired', remainingSessions: 0 },
    { memberId: 3, status: 'Cancelled', remainingSessions: 5 },
  ];
  assert.equal(isPtMember(1, purchases), true);
  assert.equal(getMemberTypeLabel(1, purchases), 'PT Member');
  assert.equal(isPtMember(2, purchases), false);
  assert.equal(getMemberTypeLabel(2, purchases), 'Regular');
  assert.equal(isPtMember(3, purchases), false);
  assert.equal(isPtMember(99, purchases), false);

  // PT portal walk-in log action allowlist & removed tabs
  assert.equal(isSectionAllowedForRole('member', 'pt'), false);
  assert.equal(ROLE_META.member.mobilePrimaryTabs.includes('pt'), false);
  assert.equal(isSectionAllowedForRole('front_desk', 'pt'), false);
  assert.equal(canPerformAction('front_desk', 'log_pt_session'), false);
  assert.equal(isSectionAllowedForRole('trainer', 'pt'), true);
  assert.equal(canPerformAction('trainer', 'log_pt_session'), true);
  assert.equal(canPerformAction('trainer', 'schedule_pt_session'), false);
  assert.equal(canPerformAction('front_desk', 'assign_pt_package'), true);
  assert.equal(canPerformAction('front_desk', 'update_ongoing_pt_package'), true);
  assert.equal(canPerformAction('branch_manager', 'update_ongoing_pt_package'), true);
  assert.equal(canPerformAction('gym_owner', 'update_ongoing_pt_package'), true);
  assert.equal(canPerformAction('super_admin', 'update_ongoing_pt_package'), true);
  assert.equal(canPerformAction('trainer', 'assign_pt_package'), false);
  assert.equal(canPerformAction('trainer', 'update_ongoing_pt_package'), false);
  assert.equal(canPerformAction('member', 'update_ongoing_pt_package'), false);
  assert.equal(getOngoingPtPurchase(1, purchases)?.remainingSessions, 8);
  assert.equal(getOngoingPtPurchase(2, purchases), null);
  assert.equal(getOngoingPtPurchase(3, purchases), null);

  // Assessment fill RBAC: member read-only; PT forms assigned trainer only; PAR-Q & Fitness any trainer
  const memberA = { id: 10, assignedTrainerId: 1 };
  const memberPurchases = [{ memberId: 10, trainerId: 1, status: 'Active' }];
  assert.equal(
    canFillAssessmentForm({ actorRole: 'member', actorTrainerId: null, assessmentType: 'PARQ', member: memberA, memberPurchases }).ok,
    false,
  );
  assert.equal(
    canFillAssessmentForm({ actorRole: 'member', actorTrainerId: null, assessmentType: 'LIFESTYLE_HEALTH', member: memberA, memberPurchases }).ok,
    false,
  );
  // Assigned trainer can fill PT form, PAR-Q, and Fitness Test
  assert.equal(
    canFillAssessmentForm({ actorRole: 'trainer', actorTrainerId: 1, assessmentType: 'LIFESTYLE_HEALTH', member: memberA, memberPurchases }).ok,
    true,
  );
  assert.equal(
    canFillAssessmentForm({ actorRole: 'trainer', actorTrainerId: 1, assessmentType: 'MUSCULOSKELETAL', member: memberA, memberPurchases }).ok,
    true,
  );
  // Unassigned trainer CANNOT fill PT forms, but CAN fill PAR-Q & Fitness Test (A-M)
  assert.equal(
    canFillAssessmentForm({ actorRole: 'trainer', actorTrainerId: 2, assessmentType: 'LIFESTYLE_HEALTH', member: memberA, memberPurchases }).ok,
    false,
  );
  assert.equal(
    canFillAssessmentForm({ actorRole: 'trainer', actorTrainerId: 2, assessmentType: 'EXERCISE_ATTITUDE', member: memberA, memberPurchases }).ok,
    false,
  );
  assert.equal(
    canFillAssessmentForm({ actorRole: 'trainer', actorTrainerId: 2, assessmentType: 'PARQ', member: memberA, memberPurchases }).ok,
    true,
  );
  assert.equal(
    canFillAssessmentForm({ actorRole: 'trainer', actorTrainerId: 2, assessmentType: 'FITNESS_TEST', member: memberA, memberPurchases }).ok,
    true,
  );
  // Manager/Admin can fill all forms; Front Desk cannot
  assert.equal(
    canFillAssessmentForm({ actorRole: 'branch_manager', actorTrainerId: null, assessmentType: 'MUSCULOSKELETAL', member: memberA, memberPurchases }).ok,
    true,
  );
  assert.equal(
    canFillAssessmentForm({ actorRole: 'front_desk', actorTrainerId: null, assessmentType: 'PARQ', member: memberA, memberPurchases }).ok,
    false,
  );

  // Age from DOB
  assert.equal(computeAgeFromDob('1996-12-25', '2026-12-24T00:00:00Z'), 29);
  assert.equal(computeAgeFromDob('1996-12-24', '2026-12-24T00:00:00Z'), 30);
  assert.equal(computeAgeFromDob('', '2026-12-24T00:00:00Z'), null);

  // Body stats display (no fake defaults)
  assert.equal(
    resolveBodyStatsDisplay({ memberWeightKg: 0, memberBodyFatPct: 0, latestSnapshot: null }).hasStats,
    false,
  );
  assert.equal(
    resolveBodyStatsDisplay({ memberWeightKg: 0, memberBodyFatPct: 0, latestSnapshot: null }).label,
    'Not recorded',
  );
  assert.equal(
    resolveBodyStatsDisplay({ memberWeightKg: 74, memberBodyFatPct: 16, latestSnapshot: { weightKg: 72.5, bodyFatPct: 15 } }).label,
    '72.5kg · 15%',
  );
});

test('trainer schedule format/parse, 5-day expiry, salary/delete RBAC, and staff shift helpers', () => {
  // Availability format + round-trip parse (single & split shift)
  const single = formatTrainerAvailability({
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    startTime: '06:00',
    endTime: '14:00',
  });
  assert.equal(single, 'Mon–Sat · 06:00–14:00');
  const parsedSingle = parseTrainerAvailability(single);
  assert.deepEqual(parsedSingle.days, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
  assert.equal(parsedSingle.startTime, '06:00');
  assert.equal(parsedSingle.endTime, '14:00');
  assert.equal(parsedSingle.hasSplit, false);

  const split = formatTrainerAvailability({
    days: ['Mon', 'Wed', 'Fri'],
    startTime: '06:30',
    endTime: '11:00',
    hasSplit: true,
    splitStart: '17:00',
    splitEnd: '21:30',
  });
  assert.equal(split, 'Mon, Wed, Fri · 06:30–11:00 & 17:00–21:30');
  const parsedSplit = parseTrainerAvailability(split);
  assert.deepEqual(parsedSplit.days, ['Mon', 'Wed', 'Fri']);
  assert.equal(parsedSplit.hasSplit, true);
  assert.equal(parsedSplit.splitStart, '17:00');
  assert.equal(parsedSplit.splitEnd, '21:30');

  // Expiring within 5 days (IST key)
  const sampleMembers = [
    { id: 1, status: 'Active', endDate: '2026-12-25' }, // 0 days
    { id: 2, status: 'Active', endDate: '2026-12-30' }, // 5 days
    { id: 3, status: 'Active', endDate: '2026-12-31' }, // 6 days (excluded)
    { id: 4, status: 'Active', endDate: '2026-12-24' }, // past (excluded)
    { id: 5, status: 'Expired', endDate: '2026-12-26' }, // not Active (excluded)
    { id: 6, status: 'Active', endDate: '2026-12-27' }, // 2 days
  ];
  const expiring = getMembersExpiringWithinDays(sampleMembers, '2026-12-25', 5);
  assert.deepEqual(
    expiring.map((m) => [m.id, m.daysLeft]),
    [
      [1, 0],
      [6, 2],
      [2, 5],
    ],
  );

  // Trainer delete & salary RBAC
  for (const allowed of ['super_admin', 'gym_owner', 'branch_manager'] as const) {
    assert.equal(canDeleteTrainerRole(allowed), true);
    assert.equal(canPerformAction(allowed, 'update_trainer'), true);
    assert.equal(canPerformAction(allowed, 'delete_trainer'), true);
    assert.equal(canPerformAction(allowed, 'update_trainer_salary'), true);
    assert.equal(canPerformAction(allowed, 'record_salary_payment'), true);
    assert.equal(canPerformAction(allowed, 'staff_shift_action'), true);
  }
  assert.equal(canDeleteTrainerRole('front_desk'), false);
  assert.equal(canPerformAction('front_desk', 'delete_trainer'), false);
  assert.equal(canPerformAction('front_desk', 'update_trainer_salary'), false);
  assert.equal(canPerformAction('front_desk', 'record_salary_payment'), false);
  assert.equal(canPerformAction('front_desk', 'staff_shift_action'), true);
  assert.equal(canPerformAction('trainer', 'staff_shift_action'), true);
  assert.equal(canPerformAction('member', 'staff_shift_action'), false);

  // Shift breaks & duration
  const breaks = parseShiftBreaks(
    JSON.stringify([
      { startAt: '2026-12-25T05:00:00.000Z', endAt: '2026-12-25T05:15:00.000Z' },
      { startAt: '2026-12-25T07:00:00.000Z', endAt: null },
    ]),
  );
  assert.equal(breaks.length, 2);
  assert.equal(computeBreakMinutes(breaks, '2026-12-25T07:20:00.000Z'), 35);
  assert.deepEqual(parseShiftBreaks('invalid-json'), []);

  // Staff QR token format
  const token = buildStaffQrToken('front_desk', 'desk.kor@indusfitclub.com', 'BLR-KOR');
  assert.equal(token, 'INDUSFIT:STAFF-FRONTD-DESKKOR:BLR-KOR');
});
