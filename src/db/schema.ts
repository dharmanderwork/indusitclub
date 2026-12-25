import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const tenants = pgTable('tenants', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  domain: text('domain').notNull(),
  gstNumber: text('gst_number').notNull().default('29AABCI1234F1Z5'),
  gstRate: integer('gst_rate').notNull().default(18),
  invoicePrefix: text('invoice_prefix').notNull().default('IFC/26-27'),
  currency: text('currency').notNull().default('INR'),
  timezone: text('timezone').notNull().default('Asia/Kolkata'),
  status: text('status').notNull().default('Active'),
  planTier: text('plan_tier').notNull().default('Enterprise Multi-Branch'),
  modulesJson: text('modules_json').notNull().default('{}'),
  websiteHeroTitle: text('website_hero_title').notNull().default('Train with clarity across every indusfitclub studio.'),
  websiteHeroSubtitle: text('website_hero_subtitle').notNull().default('Strength, conditioning, personal coaching, and nutrition care under one roof across Bengaluru.'),
  websiteOfferBanner: text('website_offer_banner').notNull().default('Zero joining fee on annual plans through December 2026.'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const branches = pgTable('branches', {
  id: serial('id').primaryKey(),
  tenantId: integer('tenant_id')
    .references(() => tenants.id)
    .notNull(),
  code: text('code').notNull(),
  name: text('name').notNull(),
  address: text('address').notNull(),
  city: text('city').notNull(),
  phone: text('phone').notNull(),
  timings: text('timings').notNull(),
  holidays: text('holidays').notNull().default('Republic Day, Independence Day, Diwali'),
  capacity: integer('capacity').notNull().default(80),
  status: text('status').notNull().default('Open'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  tenantId: integer('tenant_id')
    .references(() => tenants.id)
    .notNull(),
  branchId: integer('branch_id').references(() => branches.id),
  name: text('name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull().default(''),
  gender: text('gender').notNull().default(''),
  dob: text('dob').notNull().default(''),
  role: text('role').notNull().default('member'),
  passwordHash: text('password_hash').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const sessions = pgTable('sessions', {
  id: serial('id').primaryKey(),
  tokenHash: text('token_hash').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const membershipPlans = pgTable('membership_plans', {
  id: serial('id').primaryKey(),
  tenantId: integer('tenant_id')
    .references(() => tenants.id)
    .notNull(),
  name: text('name').notNull(),
  planType: text('plan_type').notNull(),
  durationDays: integer('duration_days').notNull(),
  priceInr: integer('price_inr').notNull(),
  joiningFeeInr: integer('joining_fee_inr').notNull().default(0),
  taxRate: integer('tax_rate').notNull().default(18),
  branchScope: text('branch_scope').notNull().default('All Branches'),
  accessRules: text('access_rules').notNull().default('Full floor access · 05:30–22:30'),
  addons: text('addons').notNull().default('Locker, Steam & Sauna, Quarterly InBody Scan'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const trainers = pgTable('trainers', {
  id: serial('id').primaryKey(),
  tenantId: integer('tenant_id')
    .references(() => tenants.id)
    .notNull(),
  branchId: integer('branch_id')
    .references(() => branches.id)
    .notNull(),
  fullName: text('full_name').notNull(),
  roleType: text('role_type').notNull().default('Trainer'),
  speciality: text('speciality').notNull(),
  certifications: text('certifications').notNull(),
  bio: text('bio').notNull(),
  availability: text('availability').notNull(),
  consultationFeeInr: integer('consultation_fee_inr').notNull().default(1200),
  commissionPct: integer('commission_pct').notNull().default(30),
  salaryInr: integer('salary_inr').notNull().default(0),
  assignedMembersCount: integer('assigned_members_count').notNull().default(0),
  sessionsDelivered: integer('sessions_delivered').notNull().default(0),
  retentionPct: integer('retention_pct').notNull().default(92),
  isActive: boolean('is_active').notNull().default(true),
});

export const trainerSalaryPayments = pgTable('trainer_salary_payments', {
  id: serial('id').primaryKey(),
  tenantId: integer('tenant_id')
    .references(() => tenants.id)
    .notNull(),
  branchId: integer('branch_id')
    .references(() => branches.id)
    .notNull(),
  trainerId: integer('trainer_id')
    .references(() => trainers.id)
    .notNull(),
  trainerName: text('trainer_name').notNull(),
  monthLabel: text('month_label').notNull(),
  amountInr: integer('amount_inr').notNull(),
  paymentMode: text('payment_mode').notNull().default('Bank Transfer'),
  referenceNo: text('reference_no').notNull().default(''),
  notes: text('notes').notNull().default(''),
  paidBy: text('paid_by').notNull().default('Admin'),
  paidAt: timestamp('paid_at').defaultNow().notNull(),
});

export const staffShifts = pgTable('staff_shifts', {
  id: serial('id').primaryKey(),
  tenantId: integer('tenant_id')
    .references(() => tenants.id)
    .notNull(),
  branchId: integer('branch_id')
    .references(() => branches.id)
    .notNull(),
  staffEmail: text('staff_email').notNull(),
  staffName: text('staff_name').notNull(),
  staffRole: text('staff_role').notNull().default('front_desk'),
  shiftDate: text('shift_date').notNull(),
  qrToken: text('qr_token').notNull(),
  status: text('status').notNull().default('Working'),
  checkInAt: timestamp('check_in_at').defaultNow().notNull(),
  checkOutAt: timestamp('check_out_at'),
  breaksJson: text('breaks_json').notNull().default('[]'),
});

export const members = pgTable('members', {
  id: serial('id').primaryKey(),
  tenantId: integer('tenant_id')
    .references(() => tenants.id)
    .notNull(),
  branchId: integer('branch_id')
    .references(() => branches.id)
    .notNull(),
  memberCode: text('member_code').notNull(),
  qrToken: text('qr_token').notNull(),
  fullName: text('full_name').notNull(),
  gender: text('gender').notNull().default('Prefer not to say'),
  dob: text('dob').notNull().default('1994-06-15'),
  phone: text('phone').notNull(),
  email: text('email').notNull(),
  address: text('address').notNull().default('Bengaluru, Karnataka'),
  emergencyContact: text('emergency_contact').notNull().default(''),
  status: text('status').notNull().default('Active'),
  planId: integer('plan_id').references(() => membershipPlans.id),
  planName: text('plan_name').notNull().default('Quarterly Performance'),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  frozenDays: integer('frozen_days').notNull().default(0),
  assignedTrainerId: integer('assigned_trainer_id').references(() => trainers.id),
  healthNotes: text('health_notes').notNull().default(''),
  goals: text('goals').notNull().default('Strength & Hypertrophy'),
  weightKg: integer('weight_kg').notNull().default(0),
  bodyFatPct: integer('body_fat_pct').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  deletedAt: timestamp('deleted_at'),
});

export const invoices = pgTable('invoices', {
  id: serial('id').primaryKey(),
  tenantId: integer('tenant_id')
    .references(() => tenants.id)
    .notNull(),
  branchId: integer('branch_id')
    .references(() => branches.id)
    .notNull(),
  memberId: integer('member_id')
    .references(() => members.id)
    .notNull(),
  memberName: text('member_name').notNull(),
  invoiceNumber: text('invoice_number').notNull(),
  description: text('description').notNull(),
  category: text('category').notNull().default('Membership'),
  subtotalInr: integer('subtotal_inr').notNull(),
  discountInr: integer('discount_inr').notNull().default(0),
  gstRate: integer('gst_rate').notNull().default(18),
  gstAmountInr: integer('gst_amount_inr').notNull(),
  totalInr: integer('total_inr').notNull(),
  paidInr: integer('paid_inr').notNull().default(0),
  balanceDueInr: integer('balance_due_inr').notNull().default(0),
  status: text('status').notNull().default('Paid'),
  dueDate: text('due_date').notNull(),
  issuedAt: timestamp('issued_at').defaultNow().notNull(),
  deletedAt: timestamp('deleted_at'),
});

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  tenantId: integer('tenant_id')
    .references(() => tenants.id)
    .notNull(),
  branchId: integer('branch_id')
    .references(() => branches.id)
    .notNull(),
  invoiceId: integer('invoice_id')
    .references(() => invoices.id)
    .notNull(),
  memberId: integer('member_id')
    .references(() => members.id)
    .notNull(),
  amountInr: integer('amount_inr').notNull(),
  paymentMode: text('payment_mode').notNull().default('UPI'),
  referenceNo: text('reference_no').notNull().default(''),
  type: text('type').notNull().default('Payment'),
  reason: text('reason').notNull().default(''),
  approvedBy: text('approved_by').notNull().default('Front Desk'),
  recordedAt: timestamp('recorded_at').defaultNow().notNull(),
});

export const attendanceRecords = pgTable('attendance_records', {
  id: serial('id').primaryKey(),
  tenantId: integer('tenant_id')
    .references(() => tenants.id)
    .notNull(),
  branchId: integer('branch_id')
    .references(() => branches.id)
    .notNull(),
  memberId: integer('member_id')
    .references(() => members.id)
    .notNull(),
  memberCode: text('member_code').notNull(),
  memberName: text('member_name').notNull(),
  checkInAt: timestamp('check_in_at').defaultNow().notNull(),
  checkOutAt: timestamp('check_out_at'),
  method: text('method').notNull().default('QR'),
  overrideReason: text('override_reason').notNull().default(''),
  statusWarning: text('status_warning').notNull().default(''),
  isStaff: boolean('is_staff').notNull().default(false),
});

export const ptPackages = pgTable('pt_packages', {
  id: serial('id').primaryKey(),
  tenantId: integer('tenant_id')
    .references(() => tenants.id)
    .notNull(),
  name: text('name').notNull(),
  sessionsCount: integer('sessions_count').notNull(),
  validityDays: integer('validity_days').notNull(),
  priceInr: integer('price_inr').notNull(),
  trainerId: integer('trainer_id').references(() => trainers.id),
  trainerName: text('trainer_name').notNull().default('Any Certified Coach'),
  isGeneric: boolean('is_generic').notNull().default(true),
});

export const ptPurchases = pgTable('pt_purchases', {
  id: serial('id').primaryKey(),
  tenantId: integer('tenant_id')
    .references(() => tenants.id)
    .notNull(),
  branchId: integer('branch_id')
    .references(() => branches.id)
    .notNull(),
  memberId: integer('member_id')
    .references(() => members.id)
    .notNull(),
  memberName: text('member_name').notNull(),
  packageId: integer('package_id')
    .references(() => ptPackages.id)
    .notNull(),
  packageName: text('package_name').notNull(),
  trainerId: integer('trainer_id')
    .references(() => trainers.id)
    .notNull(),
  trainerName: text('trainer_name').notNull(),
  totalSessions: integer('total_sessions').notNull(),
  remainingSessions: integer('remaining_sessions').notNull(),
  validUntil: text('valid_until').notNull(),
  status: text('status').notNull().default('Active'),
});

export const ptSessions = pgTable('pt_sessions', {
  id: serial('id').primaryKey(),
  tenantId: integer('tenant_id')
    .references(() => tenants.id)
    .notNull(),
  branchId: integer('branch_id')
    .references(() => branches.id)
    .notNull(),
  purchaseId: integer('purchase_id').references(() => ptPurchases.id),
  memberId: integer('member_id')
    .references(() => members.id)
    .notNull(),
  memberName: text('member_name').notNull(),
  trainerId: integer('trainer_id')
    .references(() => trainers.id)
    .notNull(),
  trainerName: text('trainer_name').notNull(),
  sessionType: text('session_type').notNull().default('PT'),
  mode: text('mode').notNull().default('In-Person'),
  scheduledDate: text('scheduled_date').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  status: text('status').notNull().default('Scheduled'),
  notes: text('notes').notNull().default(''),
  workoutSummary: text('workout_summary').notNull().default(''),
});

export const leads = pgTable('leads', {
  id: serial('id').primaryKey(),
  tenantId: integer('tenant_id')
    .references(() => tenants.id)
    .notNull(),
  branchId: integer('branch_id').references(() => branches.id),
  fullName: text('full_name').notNull(),
  phone: text('phone').notNull(),
  email: text('email').notNull(),
  interestedPlan: text('interested_plan').notNull().default('Quarterly Performance'),
  preferredBranch: text('preferred_branch').notNull().default('Koramangala Flagship'),
  source: text('source').notNull().default('Website'),
  status: text('status').notNull().default('New'),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  tenantId: integer('tenant_id')
    .references(() => tenants.id)
    .notNull(),
  actorEmail: text('actor_email').notNull(),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  details: text('details').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const assessments = pgTable('assessments', {
  id: serial('id').primaryKey(),
  tenantId: integer('tenant_id')
    .references(() => tenants.id)
    .notNull(),
  branchId: integer('branch_id')
    .references(() => branches.id)
    .notNull(),
  memberId: integer('member_id')
    .references(() => members.id)
    .notNull(),
  trainerId: integer('trainer_id').references(() => trainers.id),
  assessmentType: text('assessment_type').notNull(), // PARQ | LIFESTYLE_HEALTH | EXERCISE_ATTITUDE | MUSCULOSKELETAL | FITNESS_TEST
  version: integer('version').notNull().default(1),
  assessmentDate: text('assessment_date').notNull(),
  nextReassessmentDate: text('next_reassessment_date').notNull().default(''),
  status: text('status').notNull().default('In Progress'), // Not Started | In Progress | Submitted | Under Review | Requires Medical Clearance | Reviewed | Completed
  medicalClearanceStatus: text('medical_clearance_status').notNull().default('Pending'), // Pending | Requires Medical Clearance | Under Review | Cleared | Restricted
  flaggedForReview: boolean('flagged_for_review').notNull().default(false),
  payloadJson: text('payload_json').notNull().default('{}'),
  clientSignature: text('client_signature').notNull().default(''),
  clientSignedAt: text('client_signed_at').notNull().default(''),
  witnessSignature: text('witness_signature').notNull().default(''),
  consentAccepted: boolean('consent_accepted').notNull().default(false),
  trainerSignature: text('trainer_signature').notNull().default(''),
  trainerSignedAt: text('trainer_signed_at').notNull().default(''),
  trainerNotes: text('trainer_notes').notNull().default(''),
  notes: text('notes').notNull().default(''),
  submittedAt: timestamp('submitted_at'),
  reviewedBy: text('reviewed_by').notNull().default(''),
  reviewedAt: timestamp('reviewed_at'),
  createdByEmail: text('created_by_email').notNull().default(''),
  createdByRole: text('created_by_role').notNull().default('member'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  deletedAt: timestamp('deleted_at'),
});

export const parqResponses = pgTable('parq_responses', {
  id: serial('id').primaryKey(),
  assessmentId: integer('assessment_id')
    .references(() => assessments.id)
    .notNull(),
  tenantId: integer('tenant_id')
    .references(() => tenants.id)
    .notNull(),
  memberId: integer('member_id')
    .references(() => members.id)
    .notNull(),
  q1HeartCondition: boolean('q1_heart_condition').notNull().default(false),
  q2ChestPainActivity: boolean('q2_chest_pain_activity').notNull().default(false),
  q3ChestPainRest: boolean('q3_chest_pain_rest').notNull().default(false),
  q4DizzinessBalance: boolean('q4_dizziness_balance').notNull().default(false),
  q5BoneJoint: boolean('q5_bone_joint').notNull().default(false),
  q6PrescriptionDrugs: boolean('q6_prescription_drugs').notNull().default(false),
  q7OtherReason: boolean('q7_other_reason').notNull().default(false),
  followupQuestionNumbers: text('followup_question_numbers').notNull().default(''),
  followupExplanation: text('followup_explanation').notNull().default(''),
  furtherMedicalEvaluationRequired: boolean('further_medical_evaluation_required')
    .notNull()
    .default(false),
  originalAnswersJson: text('original_answers_json').notNull().default('{}'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const parqReviews = pgTable('parq_reviews', {
  id: serial('id').primaryKey(),
  assessmentId: integer('assessment_id')
    .references(() => assessments.id)
    .notNull(),
  tenantId: integer('tenant_id')
    .references(() => tenants.id)
    .notNull(),
  memberId: integer('member_id')
    .references(() => members.id)
    .notNull(),
  reviewerEmail: text('reviewer_email').notNull(),
  reviewerRole: text('reviewer_role').notNull(),
  previousStatus: text('previous_status').notNull(),
  nextStatus: text('next_status').notNull(),
  medicalClearanceStatus: text('medical_clearance_status').notNull(),
  reviewNotes: text('review_notes').notNull().default(''),
  trainerVerificationSignature: text('trainer_verification_signature').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const fitnessTestSnapshots = pgTable('fitness_test_snapshots', {
  id: serial('id').primaryKey(),
  assessmentId: integer('assessment_id')
    .references(() => assessments.id)
    .notNull(),
  tenantId: integer('tenant_id')
    .references(() => tenants.id)
    .notNull(),
  branchId: integer('branch_id')
    .references(() => branches.id)
    .notNull(),
  memberId: integer('member_id')
    .references(() => members.id)
    .notNull(),
  assessmentDate: text('assessment_date').notNull(),
  weightKg: doublePrecision('weight_kg'),
  heightCm: doublePrecision('height_cm'),
  bmi: doublePrecision('bmi'),
  bmrKcal: integer('bmr_kcal'),
  bodyFatPct: doublePrecision('body_fat_pct'),
  bodyFatMethod: text('body_fat_method').notNull().default('Jackson-Pollock 3-Site'),
  waistCm: doublePrecision('waist_cm'),
  hipCm: doublePrecision('hip_cm'),
  waistHipRatio: doublePrecision('waist_hip_ratio'),
  restingHrBpm: integer('resting_hr_bpm'),
  exerciseHrBpm: integer('exercise_hr_bpm'),
  systolicBp: integer('systolic_bp'),
  diastolicBp: integer('diastolic_bp'),
  balkeVo2Max: doublePrecision('balke_vo2_max'),
  rockportVo2Max: doublePrecision('rockport_vo2_max'),
  mets: doublePrecision('mets'),
  flexorSec: integer('flexor_sec'),
  extensorSec: integer('extensor_sec'),
  sideBridgeRightSec: integer('side_bridge_right_sec'),
  sideBridgeLeftSec: integer('side_bridge_left_sec'),
  plankSec: integer('plank_sec'),
  squatReps: integer('squat_reps'),
  storkStandSec: integer('stork_stand_sec'),
  rombergSec: integer('romberg_sec'),
  recordedAt: timestamp('recorded_at').defaultNow().notNull(),
});

export const tenantsRelations = relations(tenants, ({ many }) => ({
  branches: many(branches),
  users: many(users),
  members: many(members),
  membershipPlans: many(membershipPlans),
}));

export const branchesRelations = relations(branches, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [branches.tenantId],
    references: [tenants.id],
  }),
  members: many(members),
}));
