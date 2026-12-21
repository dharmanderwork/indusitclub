import crypto from 'node:crypto';
import { and, eq, ne } from 'drizzle-orm';
import { createPool, db } from './index.ts';
import { users } from './schema.ts';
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
  const pool = createPool();
  await pool.query(
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash text NOT NULL DEFAULT ''`,
  );
  await pool.query(`
    CREATE TABLE IF NOT EXISTS sessions (
      id serial PRIMARY KEY,
      token_hash text NOT NULL UNIQUE,
      user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at timestamp NOT NULL,
      created_at timestamp NOT NULL DEFAULT now()
    )
  `);
  authSchemaEnsured = true;
}

function toSafeUser(row: typeof users.$inferSelect): AuthenticatedUser {
  return {
    id: row.id,
    uid: row.uid,
    tenantId: row.tenantId,
    branchId: row.branchId ?? null,
    name: row.name,
    email: row.email,
    phone: row.phone,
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

  const [existing] = await db
    .select()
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
        .returning();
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
    .returning();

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
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  const valid = verifyPassword(password, row?.passwordHash ?? '');
  if (!row || !valid) {
    return { ok: false, error: 'Invalid email or password.' };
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
