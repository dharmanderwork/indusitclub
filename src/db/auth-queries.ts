import crypto from 'node:crypto';
import { and, eq, ne, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { ensureDatabaseReady, getUserProfileColumnSupport } from './bootstrap.ts';
import { members, trainers, users } from './schema.ts';
import { ensureMemberProfileForAuthUser, resolveConfiguredTenant } from './queries.ts';
import {
  hashPassword,
  isValidEmail,
  normalizeEmail,
  safeEqualStrings,
  validatePassword,
  verifyPassword,
} from '../lib/auth-crypto.ts';
import { isSuperAdminEmail } from '../lib/client-config.ts';
import type { AuthenticatedUser } from '../lib/auth-server.ts';
import type { UserRole } from '../../lib/types';

let authSchemaEnsured = false;

export async function ensureAuthSchema(): Promise<void> {
  if (authSchemaEnsured) return;
  await ensureDatabaseReady({
    ensurePrimaryTenant: process.env['ALLOW_DEMO_SEED'] !== 'true',
  });
  authSchemaEnsured = true;
}

function userSelectShape() {
  const { hasGender, hasDob } = getUserProfileColumnSupport();
  return {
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
    ...(hasGender ? { gender: users.gender } : {}),
    ...(hasDob ? { dob: users.dob } : {}),
  };
}

function toSafeUser(row: {
  id: number;
  uid: string;
  tenantId: number;
  branchId: number | null;
  name: string;
  email: string;
  phone: string;
  role: string;
  createdAt: Date;
  gender?: string | null;
  dob?: string | null;
}): AuthenticatedUser {
  return {
    id: row.id,
    uid: row.uid,
    tenantId: row.tenantId,
    branchId: row.branchId ?? null,
    name: row.name,
    email: row.email,
    phone: row.phone,
    gender: row.gender ?? '',
    dob: row.dob ?? '',
    role: row.role as UserRole,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function hasConfiguredSuperAdminPassword(): Promise<boolean> {
  await ensureAuthSchema();
  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.role, 'super_admin'), ne(users.passwordHash, '')))
    .limit(1);
  return Boolean(row);
}

export async function registerUserAccount(params: {
  name: string;
  email: string;
  password: string;
  setupCode?: string;
}): Promise<{ ok: true; user: AuthenticatedUser } | { ok: false; error: string; status: number }> {
  await ensureAuthSchema();
  const email = normalizeEmail(params.email ?? '');
  const name = String(params.name ?? '').trim();
  const password = String(params.password ?? '');
  const setupCode = String(params.setupCode ?? '').trim();

  if (!isValidEmail(email)) {
    return { ok: false, error: 'Please enter a valid email address.', status: 400 };
  }
  const passCheck = validatePassword(password);
  if (!passCheck.ok) {
    return { ok: false, error: passCheck.error ?? 'Invalid password.', status: 400 };
  }
  if (!name || name.length < 2) {
    return { ok: false, error: 'Please enter your full name.', status: 400 };
  }

  const activeTenant = await resolveConfiguredTenant();
  const isOwnerEmail = isSuperAdminEmail(email);
  const envSetupCode = (process.env['ADMIN_SETUP_CODE'] ?? '').trim();
  const matchesSetupCode = Boolean(envSetupCode && setupCode && safeEqualStrings(setupCode, envSetupCode));
  const superAdminExists = await hasConfiguredSuperAdminPassword();
  const canClaimSuperAdmin = isOwnerEmail && (matchesSetupCode || !superAdminExists);

  const selectShape = userSelectShape();
  const [existing] = await db
    .select(selectShape)
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  const passwordHash = hashPassword(password);

  if (existing) {
    // Allow claiming a legacy passwordless super_admin record on first-run or with ADMIN_SETUP_CODE
    if (canClaimSuperAdmin && (!existing.passwordHash || matchesSetupCode)) {
      const [updated] = await db
        .update(users)
        .set({
          name: name || existing.name,
          role: 'super_admin',
          passwordHash,
        })
        .where(eq(users.id, existing.id))
        .returning(selectShape);
      return { ok: true, user: toSafeUser(updated ?? existing) };
    }
    return {
      ok: false,
      error: existing.passwordHash
        ? 'An account with this email already exists. Please sign in.'
        : 'An account with this email already exists. Please contact your club admin.',
      status: 409,
    };
  }

  const assignedRole: UserRole = canClaimSuperAdmin ? 'super_admin' : 'member';
  const [inserted] = await db
    .insert(users)
    .values({
      uid: `local:${crypto.randomUUID()}`,
      tenantId: activeTenant.id,
      name,
      email,
      role: assignedRole,
      passwordHash,
    })
    .returning(selectShape);

  if (assignedRole === 'member') {
    await ensureMemberProfileForAuthUser({
      tenantId: activeTenant.id,
      email,
      name,
    });
  }

  return { ok: true, user: toSafeUser(inserted) };
}

export async function authenticateUserWithPassword(params: {
  email: string;
  password: string;
}): Promise<{ ok: true; user: AuthenticatedUser } | { ok: false; error: string }> {
  await ensureAuthSchema();
  const email = normalizeEmail(params.email ?? '');
  const password = String(params.password ?? '');

  if (!isValidEmail(email) || !password) {
    return { ok: false, error: 'Invalid email or password.' };
  }

  const [row] = await db
    .select(userSelectShape())
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  const valid = verifyPassword(password, row?.passwordHash ?? '');
  if (!row || !valid) {
    return { ok: false, error: 'Invalid email or password.' };
  }

  if (row.role === 'trainer' || row.role === 'consultant') {
    const [trainerRow] = await db
      .select({ isActive: trainers.isActive })
      .from(trainers)
      .where(
        and(
          eq(trainers.tenantId, row.tenantId),
          sql`LOWER(${trainers.fullName}) = LOWER(${row.name})`,
        ),
      )
      .limit(1);
    if (trainerRow && !trainerRow.isActive) {
      return {
        ok: false,
        error: 'Your account is pending activation by a Branch Manager or Admin.',
      };
    }
  }

  if (row.role === 'member') {
    await ensureMemberProfileForAuthUser({
      tenantId: row.tenantId,
      email: row.email,
      name: row.name,
    });
  }

  return { ok: true, user: toSafeUser(row) };
}

export async function changeOwnPassword(params: {
  userId: number;
  currentPassword: string;
  newPassword: string;
}): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  await ensureAuthSchema();
  const currentPassword = String(params.currentPassword ?? '');
  const newPassword = String(params.newPassword ?? '');

  if (!currentPassword) {
    return { ok: false, error: 'Please enter your current password.', status: 400 };
  }
  const passCheck = validatePassword(newPassword);
  if (!passCheck.ok) {
    return { ok: false, error: passCheck.error ?? 'Invalid new password.', status: 400 };
  }
  if (currentPassword === newPassword) {
    return { ok: false, error: 'New password must be different from your current password.', status: 400 };
  }

  const [row] = await db
    .select({ id: users.id, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, params.userId))
    .limit(1);

  if (!row || !verifyPassword(currentPassword, row.passwordHash ?? '')) {
    return { ok: false, error: 'Current password is incorrect.', status: 400 };
  }

  const nextHash = hashPassword(newPassword);
  await db
    .update(users)
    .set({ passwordHash: nextHash })
    .where(eq(users.id, row.id));

  return { ok: true };
}

export async function updateOwnProfile(params: {
  userId: number;
  name: string;
  phone: string;
  gender: string;
  dob: string;
}): Promise<{ ok: true; user: AuthenticatedUser } | { ok: false; error: string; status: number }> {
  await ensureAuthSchema();
  const name = String(params.name ?? '').trim().slice(0, 120);
  const phone = String(params.phone ?? '').trim().slice(0, 40);
  const allowedGenders = new Set(['', 'Male', 'Female', 'Non-binary', 'Prefer not to say']);
  const genderRaw = String(params.gender ?? '').trim();
  const gender = allowedGenders.has(genderRaw) ? genderRaw : 'Prefer not to say';
  const dobRaw = String(params.dob ?? '').trim();
  const dob = dobRaw && /^\d{4}-\d{2}-\d{2}$/.test(dobRaw) ? dobRaw : '';

  if (name.length < 2) {
    return { ok: false, error: 'Please enter a valid full name.', status: 400 };
  }
  if (dobRaw && !dob) {
    return { ok: false, error: 'Please enter a valid date of birth (YYYY-MM-DD).', status: 400 };
  }

  const { hasGender, hasDob } = getUserProfileColumnSupport();
  const patch: Partial<typeof users.$inferInsert> = { name, phone };
  if (hasGender) patch.gender = gender;
  if (hasDob) patch.dob = dob;

  const [updated] = await db
    .update(users)
    .set(patch)
    .where(eq(users.id, params.userId))
    .returning(userSelectShape());

  if (!updated) {
    return { ok: false, error: 'Account not found.', status: 404 };
  }

  if (updated.role === 'member') {
    const memberPatch: Partial<typeof members.$inferInsert> = {
      fullName: name,
    };
    if (phone) memberPatch.phone = phone;
    if (gender) memberPatch.gender = gender;
    if (dob) memberPatch.dob = dob;
    await db
      .update(members)
      .set(memberPatch)
      .where(
        and(
          eq(members.tenantId, updated.tenantId),
          sql`LOWER(${members.email}) = LOWER(${updated.email})`,
        ),
      );
  }

  return { ok: true, user: toSafeUser(updated) };
}


