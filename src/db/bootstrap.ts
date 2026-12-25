import { createPool } from './index.ts';
import { getActiveClientSelector } from '../lib/client-config.ts';

let readyPromise: Promise<void> | null = null;
let userProfileColumns = { hasGender: false, hasDob: false };
let trainerSalaryColumnSupported = false;
let extraTablesSupported = { hasSalaryPaymentsTable: false, hasStaffShiftsTable: false };

export function getUserProfileColumnSupport(): { hasGender: boolean; hasDob: boolean } {
  return userProfileColumns;
}

export function getTrainerColumnSupport(): { hasSalaryInr: boolean } {
  return { hasSalaryInr: trainerSalaryColumnSupported };
}

export function getExtraTableSupport(): {
  hasSalaryPaymentsTable: boolean;
  hasStaffShiftsTable: boolean;
} {
  return extraTablesSupported;
}

const TABLE_DEFINITIONS: Array<{ table: string; sql: string }> = [
  {
    table: 'tenants',
    sql: `CREATE TABLE IF NOT EXISTS tenants (
    id serial PRIMARY KEY,
    slug text NOT NULL UNIQUE,
    name text NOT NULL,
    domain text NOT NULL,
    gst_number text NOT NULL DEFAULT '29AABCI1234F1Z5',
    gst_rate integer NOT NULL DEFAULT 18,
    invoice_prefix text NOT NULL DEFAULT 'IFC/26-27',
    currency text NOT NULL DEFAULT 'INR',
    timezone text NOT NULL DEFAULT 'Asia/Kolkata',
    status text NOT NULL DEFAULT 'Active',
    plan_tier text NOT NULL DEFAULT 'Enterprise Multi-Branch',
    modules_json text NOT NULL DEFAULT '{}',
    website_hero_title text NOT NULL DEFAULT 'Train with clarity across every indusfitclub studio.',
    website_hero_subtitle text NOT NULL DEFAULT 'Strength, conditioning, personal coaching, and nutrition care under one roof across Bengaluru.',
    website_offer_banner text NOT NULL DEFAULT 'Zero joining fee on annual plans through December 2026.',
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  },
  {
    table: 'branches',
    sql: `CREATE TABLE IF NOT EXISTS branches (
    id serial PRIMARY KEY,
    tenant_id integer NOT NULL REFERENCES tenants(id),
    code text NOT NULL,
    name text NOT NULL,
    address text NOT NULL,
    city text NOT NULL,
    phone text NOT NULL,
    timings text NOT NULL,
    holidays text NOT NULL DEFAULT 'Republic Day, Independence Day, Diwali',
    capacity integer NOT NULL DEFAULT 80,
    status text NOT NULL DEFAULT 'Open',
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  },
  {
    table: 'users',
    sql: `CREATE TABLE IF NOT EXISTS users (
    id serial PRIMARY KEY,
    uid text NOT NULL UNIQUE,
    tenant_id integer NOT NULL REFERENCES tenants(id),
    branch_id integer REFERENCES branches(id),
    name text NOT NULL,
    email text NOT NULL,
    phone text NOT NULL DEFAULT '',
    gender text NOT NULL DEFAULT '',
    dob text NOT NULL DEFAULT '',
    role text NOT NULL DEFAULT 'member',
    password_hash text NOT NULL DEFAULT '',
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  },
  {
    table: 'sessions',
    sql: `CREATE TABLE IF NOT EXISTS sessions (
    id serial PRIMARY KEY,
    token_hash text NOT NULL UNIQUE,
    user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at timestamp NOT NULL,
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  },
  {
    table: 'membership_plans',
    sql: `CREATE TABLE IF NOT EXISTS membership_plans (
    id serial PRIMARY KEY,
    tenant_id integer NOT NULL REFERENCES tenants(id),
    name text NOT NULL,
    plan_type text NOT NULL,
    duration_days integer NOT NULL,
    price_inr integer NOT NULL,
    joining_fee_inr integer NOT NULL DEFAULT 0,
    tax_rate integer NOT NULL DEFAULT 18,
    branch_scope text NOT NULL DEFAULT 'All Branches',
    access_rules text NOT NULL DEFAULT 'Full floor access · 05:30–22:30',
    addons text NOT NULL DEFAULT 'Locker, Steam & Sauna, Quarterly InBody Scan',
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  },
  {
    table: 'trainers',
    sql: `CREATE TABLE IF NOT EXISTS trainers (
    id serial PRIMARY KEY,
    tenant_id integer NOT NULL REFERENCES tenants(id),
    branch_id integer NOT NULL REFERENCES branches(id),
    full_name text NOT NULL,
    role_type text NOT NULL DEFAULT 'Trainer',
    speciality text NOT NULL,
    certifications text NOT NULL,
    bio text NOT NULL,
    availability text NOT NULL,
    consultation_fee_inr integer NOT NULL DEFAULT 1200,
    commission_pct integer NOT NULL DEFAULT 30,
    salary_inr integer NOT NULL DEFAULT 0,
    assigned_members_count integer NOT NULL DEFAULT 0,
    sessions_delivered integer NOT NULL DEFAULT 0,
    retention_pct integer NOT NULL DEFAULT 92,
    is_active boolean NOT NULL DEFAULT true
  )`,
  },
  {
    table: 'trainer_salary_payments',
    sql: `CREATE TABLE IF NOT EXISTS trainer_salary_payments (
    id serial PRIMARY KEY,
    tenant_id integer NOT NULL REFERENCES tenants(id),
    branch_id integer NOT NULL REFERENCES branches(id),
    trainer_id integer NOT NULL REFERENCES trainers(id),
    trainer_name text NOT NULL,
    month_label text NOT NULL,
    amount_inr integer NOT NULL,
    payment_mode text NOT NULL DEFAULT 'Bank Transfer',
    reference_no text NOT NULL DEFAULT '',
    notes text NOT NULL DEFAULT '',
    paid_by text NOT NULL DEFAULT 'Admin',
    paid_at timestamp NOT NULL DEFAULT now()
  )`,
  },
  {
    table: 'staff_shifts',
    sql: `CREATE TABLE IF NOT EXISTS staff_shifts (
    id serial PRIMARY KEY,
    tenant_id integer NOT NULL REFERENCES tenants(id),
    branch_id integer NOT NULL REFERENCES branches(id),
    staff_email text NOT NULL,
    staff_name text NOT NULL,
    staff_role text NOT NULL DEFAULT 'front_desk',
    shift_date text NOT NULL,
    qr_token text NOT NULL,
    status text NOT NULL DEFAULT 'Working',
    check_in_at timestamp NOT NULL DEFAULT now(),
    check_out_at timestamp,
    breaks_json text NOT NULL DEFAULT '[]'
  )`,
  },
  {
    table: 'members',
    sql: `CREATE TABLE IF NOT EXISTS members (
    id serial PRIMARY KEY,
    tenant_id integer NOT NULL REFERENCES tenants(id),
    branch_id integer NOT NULL REFERENCES branches(id),
    member_code text NOT NULL,
    qr_token text NOT NULL,
    full_name text NOT NULL,
    gender text NOT NULL DEFAULT 'Prefer not to say',
    dob text NOT NULL DEFAULT '1994-06-15',
    phone text NOT NULL,
    email text NOT NULL,
    address text NOT NULL DEFAULT 'Bengaluru, Karnataka',
    emergency_contact text NOT NULL DEFAULT '',
    status text NOT NULL DEFAULT 'Active',
    plan_id integer REFERENCES membership_plans(id),
    plan_name text NOT NULL DEFAULT 'Quarterly Performance',
    start_date text NOT NULL,
    end_date text NOT NULL,
    frozen_days integer NOT NULL DEFAULT 0,
    assigned_trainer_id integer REFERENCES trainers(id),
    health_notes text NOT NULL DEFAULT '',
    goals text NOT NULL DEFAULT 'Strength & Hypertrophy',
    weight_kg integer NOT NULL DEFAULT 72,
    body_fat_pct integer NOT NULL DEFAULT 18,
    created_at timestamp NOT NULL DEFAULT now(),
    deleted_at timestamp
  )`,
  },
  {
    table: 'invoices',
    sql: `CREATE TABLE IF NOT EXISTS invoices (
    id serial PRIMARY KEY,
    tenant_id integer NOT NULL REFERENCES tenants(id),
    branch_id integer NOT NULL REFERENCES branches(id),
    member_id integer NOT NULL REFERENCES members(id),
    member_name text NOT NULL,
    invoice_number text NOT NULL,
    description text NOT NULL,
    category text NOT NULL DEFAULT 'Membership',
    subtotal_inr integer NOT NULL,
    discount_inr integer NOT NULL DEFAULT 0,
    gst_rate integer NOT NULL DEFAULT 18,
    gst_amount_inr integer NOT NULL,
    total_inr integer NOT NULL,
    paid_inr integer NOT NULL DEFAULT 0,
    balance_due_inr integer NOT NULL DEFAULT 0,
    status text NOT NULL DEFAULT 'Paid',
    due_date text NOT NULL,
    issued_at timestamp NOT NULL DEFAULT now(),
    deleted_at timestamp
  )`,
  },
  {
    table: 'payments',
    sql: `CREATE TABLE IF NOT EXISTS payments (
    id serial PRIMARY KEY,
    tenant_id integer NOT NULL REFERENCES tenants(id),
    branch_id integer NOT NULL REFERENCES branches(id),
    invoice_id integer NOT NULL REFERENCES invoices(id),
    member_id integer NOT NULL REFERENCES members(id),
    amount_inr integer NOT NULL,
    payment_mode text NOT NULL DEFAULT 'UPI',
    reference_no text NOT NULL DEFAULT '',
    type text NOT NULL DEFAULT 'Payment',
    reason text NOT NULL DEFAULT '',
    approved_by text NOT NULL DEFAULT 'Front Desk',
    recorded_at timestamp NOT NULL DEFAULT now()
  )`,
  },
  {
    table: 'attendance_records',
    sql: `CREATE TABLE IF NOT EXISTS attendance_records (
    id serial PRIMARY KEY,
    tenant_id integer NOT NULL REFERENCES tenants(id),
    branch_id integer NOT NULL REFERENCES branches(id),
    member_id integer NOT NULL REFERENCES members(id),
    member_code text NOT NULL,
    member_name text NOT NULL,
    check_in_at timestamp NOT NULL DEFAULT now(),
    check_out_at timestamp,
    method text NOT NULL DEFAULT 'QR',
    override_reason text NOT NULL DEFAULT '',
    status_warning text NOT NULL DEFAULT '',
    is_staff boolean NOT NULL DEFAULT false
  )`,
  },
  {
    table: 'pt_packages',
    sql: `CREATE TABLE IF NOT EXISTS pt_packages (
    id serial PRIMARY KEY,
    tenant_id integer NOT NULL REFERENCES tenants(id),
    name text NOT NULL,
    sessions_count integer NOT NULL,
    validity_days integer NOT NULL,
    price_inr integer NOT NULL,
    trainer_id integer REFERENCES trainers(id),
    trainer_name text NOT NULL DEFAULT 'Any Certified Coach',
    is_generic boolean NOT NULL DEFAULT true
  )`,
  },
  {
    table: 'pt_purchases',
    sql: `CREATE TABLE IF NOT EXISTS pt_purchases (
    id serial PRIMARY KEY,
    tenant_id integer NOT NULL REFERENCES tenants(id),
    branch_id integer NOT NULL REFERENCES branches(id),
    member_id integer NOT NULL REFERENCES members(id),
    member_name text NOT NULL,
    package_id integer NOT NULL REFERENCES pt_packages(id),
    package_name text NOT NULL,
    trainer_id integer NOT NULL REFERENCES trainers(id),
    trainer_name text NOT NULL,
    total_sessions integer NOT NULL,
    remaining_sessions integer NOT NULL,
    valid_until text NOT NULL,
    status text NOT NULL DEFAULT 'Active'
  )`,
  },
  {
    table: 'pt_sessions',
    sql: `CREATE TABLE IF NOT EXISTS pt_sessions (
    id serial PRIMARY KEY,
    tenant_id integer NOT NULL REFERENCES tenants(id),
    branch_id integer NOT NULL REFERENCES branches(id),
    purchase_id integer REFERENCES pt_purchases(id),
    member_id integer NOT NULL REFERENCES members(id),
    member_name text NOT NULL,
    trainer_id integer NOT NULL REFERENCES trainers(id),
    trainer_name text NOT NULL,
    session_type text NOT NULL DEFAULT 'PT',
    mode text NOT NULL DEFAULT 'In-Person',
    scheduled_date text NOT NULL,
    start_time text NOT NULL,
    end_time text NOT NULL,
    status text NOT NULL DEFAULT 'Scheduled',
    notes text NOT NULL DEFAULT '',
    workout_summary text NOT NULL DEFAULT ''
  )`,
  },
  {
    table: 'leads',
    sql: `CREATE TABLE IF NOT EXISTS leads (
    id serial PRIMARY KEY,
    tenant_id integer NOT NULL REFERENCES tenants(id),
    branch_id integer REFERENCES branches(id),
    full_name text NOT NULL,
    phone text NOT NULL,
    email text NOT NULL,
    interested_plan text NOT NULL DEFAULT 'Quarterly Performance',
    preferred_branch text NOT NULL DEFAULT 'Koramangala Flagship',
    source text NOT NULL DEFAULT 'Website',
    status text NOT NULL DEFAULT 'New',
    notes text NOT NULL DEFAULT '',
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  },
  {
    table: 'audit_logs',
    sql: `CREATE TABLE IF NOT EXISTS audit_logs (
    id serial PRIMARY KEY,
    tenant_id integer NOT NULL REFERENCES tenants(id),
    actor_email text NOT NULL,
    actor_role text NOT NULL,
    action text NOT NULL,
    entity_type text NOT NULL,
    entity_id text NOT NULL,
    details text NOT NULL,
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  },
  {
    table: 'assessments',
    sql: `CREATE TABLE IF NOT EXISTS assessments (
    id serial PRIMARY KEY,
    tenant_id integer NOT NULL REFERENCES tenants(id),
    branch_id integer NOT NULL REFERENCES branches(id),
    member_id integer NOT NULL REFERENCES members(id),
    trainer_id integer REFERENCES trainers(id),
    assessment_type text NOT NULL,
    version integer NOT NULL DEFAULT 1,
    assessment_date text NOT NULL,
    next_reassessment_date text NOT NULL DEFAULT '',
    status text NOT NULL DEFAULT 'In Progress',
    medical_clearance_status text NOT NULL DEFAULT 'Pending',
    flagged_for_review boolean NOT NULL DEFAULT false,
    payload_json text NOT NULL DEFAULT '{}',
    client_signature text NOT NULL DEFAULT '',
    client_signed_at text NOT NULL DEFAULT '',
    witness_signature text NOT NULL DEFAULT '',
    consent_accepted boolean NOT NULL DEFAULT false,
    trainer_signature text NOT NULL DEFAULT '',
    trainer_signed_at text NOT NULL DEFAULT '',
    trainer_notes text NOT NULL DEFAULT '',
    notes text NOT NULL DEFAULT '',
    submitted_at timestamp,
    reviewed_by text NOT NULL DEFAULT '',
    reviewed_at timestamp,
    created_by_email text NOT NULL DEFAULT '',
    created_by_role text NOT NULL DEFAULT 'member',
    created_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now(),
    deleted_at timestamp
  )`,
  },
  {
    table: 'parq_responses',
    sql: `CREATE TABLE IF NOT EXISTS parq_responses (
    id serial PRIMARY KEY,
    assessment_id integer NOT NULL REFERENCES assessments(id),
    tenant_id integer NOT NULL REFERENCES tenants(id),
    member_id integer NOT NULL REFERENCES members(id),
    q1_heart_condition boolean NOT NULL DEFAULT false,
    q2_chest_pain_activity boolean NOT NULL DEFAULT false,
    q3_chest_pain_rest boolean NOT NULL DEFAULT false,
    q4_dizziness_balance boolean NOT NULL DEFAULT false,
    q5_bone_joint boolean NOT NULL DEFAULT false,
    q6_prescription_drugs boolean NOT NULL DEFAULT false,
    q7_other_reason boolean NOT NULL DEFAULT false,
    followup_question_numbers text NOT NULL DEFAULT '',
    followup_explanation text NOT NULL DEFAULT '',
    further_medical_evaluation_required boolean NOT NULL DEFAULT false,
    original_answers_json text NOT NULL DEFAULT '{}',
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  },
  {
    table: 'parq_reviews',
    sql: `CREATE TABLE IF NOT EXISTS parq_reviews (
    id serial PRIMARY KEY,
    assessment_id integer NOT NULL REFERENCES assessments(id),
    tenant_id integer NOT NULL REFERENCES tenants(id),
    member_id integer NOT NULL REFERENCES members(id),
    reviewer_email text NOT NULL,
    reviewer_role text NOT NULL,
    previous_status text NOT NULL,
    next_status text NOT NULL,
    medical_clearance_status text NOT NULL,
    review_notes text NOT NULL DEFAULT '',
    trainer_verification_signature text NOT NULL DEFAULT '',
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  },
  {
    table: 'fitness_test_snapshots',
    sql: `CREATE TABLE IF NOT EXISTS fitness_test_snapshots (
    id serial PRIMARY KEY,
    assessment_id integer NOT NULL REFERENCES assessments(id),
    tenant_id integer NOT NULL REFERENCES tenants(id),
    branch_id integer NOT NULL REFERENCES branches(id),
    member_id integer NOT NULL REFERENCES members(id),
    assessment_date text NOT NULL,
    weight_kg double precision,
    height_cm double precision,
    bmi double precision,
    bmr_kcal integer,
    body_fat_pct double precision,
    body_fat_method text NOT NULL DEFAULT 'Jackson-Pollock 3-Site',
    waist_cm double precision,
    hip_cm double precision,
    waist_hip_ratio double precision,
    resting_hr_bpm integer,
    exercise_hr_bpm integer,
    systolic_bp integer,
    diastolic_bp integer,
    balke_vo2_max double precision,
    rockport_vo2_max double precision,
    mets double precision,
    flexor_sec integer,
    extensor_sec integer,
    side_bridge_right_sec integer,
    side_bridge_left_sec integer,
    plank_sec integer,
    squat_reps integer,
    stork_stand_sec integer,
    romberg_sec integer,
    recorded_at timestamp NOT NULL DEFAULT now()
  )`,
  },
];

async function runBootstrap(options?: { ensurePrimaryTenant?: boolean }): Promise<void> {
  const pool = createPool();

  const schemaCheck = await pool.query<{ table_name: string }>(
    `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`,
  );
  const existingTables = new Set(schemaCheck.rows.map((row) => row.table_name));

  let usersHasPasswordHash = false;
  let usersHasGender = false;
  let usersHasDob = false;
  if (existingTables.has('users')) {
    const colCheck = await pool.query<{ column_name: string }>(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'users'
         AND column_name IN ('password_hash', 'gender', 'dob')`,
    );
    const cols = new Set(colCheck.rows.map((r) => r.column_name));
    usersHasPasswordHash = cols.has('password_hash');
    usersHasGender = cols.has('gender');
    usersHasDob = cols.has('dob');
  }

  for (const def of TABLE_DEFINITIONS) {
    if (!existingTables.has(def.table)) {
      try {
        await pool.query(def.sql);
        if (def.table === 'users') {
          usersHasPasswordHash = true;
          usersHasGender = true;
          usersHasDob = true;
        }
        if (def.table === 'trainers') {
          trainerSalaryColumnSupported = true;
        }
        existingTables.add(def.table);
      } catch (err) {
        const pgCode = (err as { code?: string })?.code;
        if (
          pgCode === '42501' &&
          (def.table === 'trainer_salary_payments' || def.table === 'staff_shifts')
        ) {
          console.warn(
            `[bootstrap] Skipping CREATE TABLE ${def.table}: insufficient privilege. Run Drizzle migration with table owner role.`,
          );
          continue;
        }
        throw err;
      }
    }
  }

  let trainersHasSalaryInr = trainerSalaryColumnSupported;
  if (existingTables.has('trainers') && !trainersHasSalaryInr) {
    const tColCheck = await pool.query<{ column_name: string }>(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'trainers' AND column_name = 'salary_inr'`,
    );
    trainersHasSalaryInr = (tColCheck.rowCount ?? 0) > 0;
  }

  const tryAddColumn = async (sqlStmt: string, label: string): Promise<boolean> => {
    try {
      await pool.query(sqlStmt);
      return true;
    } catch (err) {
      const pgCode = (err as { code?: string })?.code;
      if (pgCode === '42501') {
        console.warn(
          `[bootstrap] Skipping ALTER TABLE (${label}): insufficient privilege. Run Drizzle migration with table owner role (e.g. Neon DB).`,
        );
        return false;
      }
      throw err;
    }
  };

  if (existingTables.has('users')) {
    if (!usersHasPasswordHash) {
      usersHasPasswordHash = await tryAddColumn(
        `ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash text NOT NULL DEFAULT ''`,
        'users.password_hash',
      );
    }
    if (!usersHasGender) {
      usersHasGender = await tryAddColumn(
        `ALTER TABLE users ADD COLUMN IF NOT EXISTS gender text NOT NULL DEFAULT ''`,
        'users.gender',
      );
    }
    if (!usersHasDob) {
      usersHasDob = await tryAddColumn(
        `ALTER TABLE users ADD COLUMN IF NOT EXISTS dob text NOT NULL DEFAULT ''`,
        'users.dob',
      );
    }
  }

  if (existingTables.has('trainers') && !trainersHasSalaryInr) {
    trainersHasSalaryInr = await tryAddColumn(
      `ALTER TABLE trainers ADD COLUMN IF NOT EXISTS salary_inr integer NOT NULL DEFAULT 0`,
      'trainers.salary_inr',
    );
  }

  userProfileColumns = {
    hasGender: usersHasGender,
    hasDob: usersHasDob,
  };
  trainerSalaryColumnSupported = trainersHasSalaryInr;
  extraTablesSupported = {
    hasSalaryPaymentsTable: existingTables.has('trainer_salary_payments'),
    hasStaffShiftsTable: existingTables.has('staff_shifts'),
  };

  if (options?.ensurePrimaryTenant !== false) {
    const existing = await pool.query(`SELECT id FROM tenants LIMIT 1`);
    if (existing.rowCount === 0) {
      const selector = getActiveClientSelector();
      const slug = selector.slug || 'indusfitclub';
      const name = slug === 'indusfitclub' ? 'indusfitclub' : slug;
      const domain = slug === 'indusfitclub' ? 'indusfitclub.com' : `${slug}.indusfitclub.com`;
      await pool.query(
        `INSERT INTO tenants (slug, name, domain, modules_json)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (slug) DO NOTHING`,
        [
          slug,
          name,
          domain,
          JSON.stringify({
            qrAttendance: true,
            gstBilling: true,
            ptPortal: true,
            consultations: true,
            websiteCms: true,
            whatsappReminders: true,
          }),
        ],
      );
    }
  }
}

export async function ensureDatabaseReady(options?: {
  ensurePrimaryTenant?: boolean;
}): Promise<void> {
  if (!readyPromise) {
    readyPromise = runBootstrap(options).catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  await readyPromise;
}
