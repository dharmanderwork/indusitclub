export type UserRole =
  | 'super_admin'
  | 'gym_owner'
  | 'branch_manager'
  | 'front_desk'
  | 'trainer'
  | 'consultant'
  | 'member';

export type MemberStatus =
  | 'Lead'
  | 'Pending Approval'
  | 'Active'
  | 'Expired'
  | 'Frozen'
  | 'Suspended'
  | 'Closed';

export type PaymentMode = 'UPI' | 'Card' | 'Cash' | 'Bank Transfer' | 'Cheque';

export type PortalSection =
  | 'overview'
  | 'checkin'
  | 'members'
  | 'assessments'
  | 'billing'
  | 'pt'
  | 'consultations'
  | 'branches'
  | 'reports'
  | 'team'
  | 'tenants'
  | 'member_home'
  | 'profile';

export interface TenantRecord {
  id: number;
  slug: string;
  name: string;
  domain: string;
  gstNumber: string;
  gstRate: number;
  invoicePrefix: string;
  currency: string;
  timezone: string;
  status: string;
  planTier: string;
  modulesJson: string;
  websiteHeroTitle: string;
  websiteHeroSubtitle: string;
  websiteOfferBanner: string;
}

export interface BranchRecord {
  id: number;
  tenantId: number;
  code: string;
  name: string;
  address: string;
  city: string;
  phone: string;
  timings: string;
  holidays: string;
  capacity: number;
  status: string;
}

export interface MembershipPlanRecord {
  id: number;
  tenantId: number;
  name: string;
  planType: string;
  durationDays: number;
  priceInr: number;
  joiningFeeInr: number;
  taxRate: number;
  branchScope: string;
  accessRules: string;
  addons: string;
  isActive: boolean;
}

export interface TrainerRecord {
  id: number;
  tenantId: number;
  branchId: number;
  fullName: string;
  roleType: 'Trainer' | 'Consultant' | string;
  speciality: string;
  certifications: string;
  bio: string;
  availability: string;
  consultationFeeInr: number;
  commissionPct: number;
  salaryInr?: number;
  assignedMembersCount: number;
  sessionsDelivered: number;
  retentionPct: number;
  isActive: boolean;
}

export interface SalaryPaymentRecord {
  id: number;
  tenantId: number;
  branchId: number;
  trainerId: number;
  trainerName: string;
  monthLabel: string;
  amountInr: number;
  paymentMode: PaymentMode | string;
  referenceNo: string;
  notes: string;
  paidBy: string;
  paidAt: string;
}

export interface StaffShiftBreak {
  startAt: string;
  endAt: string | null;
}

export interface StaffShiftRecord {
  id: number;
  tenantId: number;
  branchId: number;
  staffEmail: string;
  staffName: string;
  staffRole: UserRole | string;
  shiftDate: string;
  qrToken: string;
  status: 'Working' | 'On Break' | 'Checked Out' | string;
  checkInAt: string;
  checkOutAt: string | null;
  breaksJson: string;
}

export interface MemberRecord {
  id: number;
  tenantId: number;
  branchId: number;
  memberCode: string;
  qrToken: string;
  fullName: string;
  gender: string;
  dob: string;
  phone: string;
  email: string;
  address: string;
  emergencyContact: string;
  status: MemberStatus | string;
  planId: number | null;
  planName: string;
  startDate: string;
  endDate: string;
  frozenDays: number;
  assignedTrainerId: number | null;
  healthNotes: string;
  goals: string;
  weightKg: number;
  bodyFatPct: number;
}

export interface InvoiceRecord {
  id: number;
  tenantId: number;
  branchId: number;
  memberId: number;
  memberName: string;
  invoiceNumber: string;
  description: string;
  category: string;
  subtotalInr: number;
  discountInr: number;
  gstRate: number;
  gstAmountInr: number;
  totalInr: number;
  paidInr: number;
  balanceDueInr: number;
  status: string;
  dueDate: string;
  issuedAt: string;
}

export interface PaymentRecord {
  id: number;
  tenantId: number;
  branchId: number;
  invoiceId: number;
  memberId: number;
  amountInr: number;
  paymentMode: PaymentMode | string;
  referenceNo: string;
  type: 'Payment' | 'Refund' | 'Waiver' | string;
  reason: string;
  approvedBy: string;
  recordedAt: string;
}

export interface AttendanceRecordItem {
  id: number;
  tenantId: number;
  branchId: number;
  memberId: number;
  memberCode: string;
  memberName: string;
  checkInAt: string;
  checkOutAt: string | null;
  method: string;
  overrideReason: string;
  statusWarning: string;
  isStaff: boolean;
}

export interface PtPackageRecord {
  id: number;
  tenantId: number;
  name: string;
  sessionsCount: number;
  validityDays: number;
  priceInr: number;
  trainerId: number | null;
  trainerName: string;
  isGeneric: boolean;
}

export interface PtPurchaseRecord {
  id: number;
  tenantId: number;
  branchId: number;
  memberId: number;
  memberName: string;
  packageId: number;
  packageName: string;
  trainerId: number;
  trainerName: string;
  totalSessions: number;
  remainingSessions: number;
  validUntil: string;
  status: string;
}

export interface PtSessionRecord {
  id: number;
  tenantId: number;
  branchId: number;
  purchaseId: number | null;
  memberId: number;
  memberName: string;
  trainerId: number;
  trainerName: string;
  sessionType: 'PT' | 'Consultation' | string;
  mode: string;
  scheduledDate: string;
  startTime: string;
  endTime: string;
  status: 'Scheduled' | 'Completed' | 'Missed' | 'Cancelled' | string;
  notes: string;
  workoutSummary: string;
}

export interface LeadRecord {
  id: number;
  tenantId: number;
  branchId: number | null;
  fullName: string;
  phone: string;
  email: string;
  interestedPlan: string;
  preferredBranch: string;
  source: string;
  status: string;
  notes: string;
  createdAt: string;
}

export interface AuditLogRecord {
  id: number;
  tenantId: number;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}

export interface AssessmentRecord {
  id: number;
  tenantId: number;
  branchId: number;
  memberId: number;
  trainerId: number | null;
  assessmentType:
    | 'PARQ'
    | 'LIFESTYLE_HEALTH'
    | 'EXERCISE_ATTITUDE'
    | 'MUSCULOSKELETAL'
    | 'FITNESS_TEST'
    | string;
  version: number;
  assessmentDate: string;
  nextReassessmentDate: string;
  status: string;
  medicalClearanceStatus: string;
  flaggedForReview: boolean;
  payloadJson: string;
  clientSignature: string;
  clientSignedAt: string;
  witnessSignature: string;
  consentAccepted: boolean;
  trainerSignature: string;
  trainerSignedAt: string;
  trainerNotes: string;
  notes: string;
  submittedAt: string | null;
  reviewedBy: string;
  reviewedAt: string | null;
  createdByEmail: string;
  createdByRole: string;
  createdAt: string;
  updatedAt: string;
  isRedacted?: boolean;
}

export interface ParqResponseRecord {
  id: number;
  assessmentId: number;
  tenantId: number;
  memberId: number;
  q1HeartCondition: boolean;
  q2ChestPainActivity: boolean;
  q3ChestPainRest: boolean;
  q4DizzinessBalance: boolean;
  q5BoneJoint: boolean;
  q6PrescriptionDrugs: boolean;
  q7OtherReason: boolean;
  followupQuestionNumbers: string;
  followupExplanation: string;
  furtherMedicalEvaluationRequired: boolean;
  originalAnswersJson: string;
  createdAt: string;
}

export interface ParqReviewRecord {
  id: number;
  assessmentId: number;
  tenantId: number;
  memberId: number;
  reviewerEmail: string;
  reviewerRole: string;
  previousStatus: string;
  nextStatus: string;
  medicalClearanceStatus: string;
  reviewNotes: string;
  trainerVerificationSignature: string;
  createdAt: string;
}

export interface FitnessTestSnapshotRecord {
  id: number;
  assessmentId: number;
  tenantId: number;
  branchId: number;
  memberId: number;
  assessmentDate: string;
  weightKg: number | null;
  heightCm: number | null;
  bmi: number | null;
  bmrKcal: number | null;
  bodyFatPct: number | null;
  bodyFatMethod: string;
  waistCm: number | null;
  hipCm: number | null;
  waistHipRatio: number | null;
  restingHrBpm: number | null;
  exerciseHrBpm: number | null;
  systolicBp: number | null;
  diastolicBp: number | null;
  balkeVo2Max: number | null;
  rockportVo2Max: number | null;
  mets: number | null;
  flexorSec: number | null;
  extensorSec: number | null;
  sideBridgeRightSec: number | null;
  sideBridgeLeftSec: number | null;
  plankSec: number | null;
  squatReps: number | null;
  storkStandSec: number | null;
  rombergSec: number | null;
  recordedAt: string;
}

export interface StaffUserRecord {
  id: number;
  tenantId: number;
  branchId: number | null;
  name: string;
  email: string;
  phone: string;
  gender?: string;
  dob?: string;
  role: UserRole;
  createdAt: string;
}

export interface WorkspaceBundle {
  tenants: TenantRecord[];
  activeTenantId: number;
  branches: BranchRecord[];
  plans: MembershipPlanRecord[];
  trainers: TrainerRecord[];
  members: MemberRecord[];
  invoices: InvoiceRecord[];
  payments: PaymentRecord[];
  attendance: AttendanceRecordItem[];
  ptPackages: PtPackageRecord[];
  ptPurchases: PtPurchaseRecord[];
  ptSessions: PtSessionRecord[];
  leads: LeadRecord[];
  auditLogs: AuditLogRecord[];
  assessments: AssessmentRecord[];
  parqResponses: ParqResponseRecord[];
  parqReviews: ParqReviewRecord[];
  fitnessTestSnapshots: FitnessTestSnapshotRecord[];
  users?: StaffUserRecord[];
  salaryPayments?: SalaryPaymentRecord[];
  staffShifts?: StaffShiftRecord[];
}
