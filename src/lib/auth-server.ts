import { and, eq, gt } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { ensureDatabaseReady, getUserProfileColumnSupport } from '../db/bootstrap.ts';
import { sessions, users } from '../db/schema.ts';
import { generateSessionToken, hashSessionToken } from './auth-crypto.ts';
import type { UserRole } from '../../lib/types';

export const SESSION_COOKIE_NAME = 'ifc_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

export interface AuthenticatedUser {
  id: number;
  uid: string;
  tenantId: number;
  branchId: number | null;
  name: string;
  email: string;
  phone: string;
  gender: string;
  dob: string;
  role: UserRole;
  createdAt: string;
}

function parseCookieHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return part.slice(idx + 1).trim();
      }
    }
  }
  return null;
}

export function isSameOriginMutation(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const expectedHost = (
      req.headers.get('x-forwarded-host') ||
      req.headers.get('host') ||
      ''
    )
      .split(',')[0]
      .trim()
      .toLowerCase();
    return Boolean(expectedHost && originHost === expectedHost);
  } catch {
    return false;
  }
}

export function buildSessionCookieHeader(token: string, maxAgeSeconds = SESSION_TTL_SECONDS): string {
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Max-Age=${maxAgeSeconds}; SameSite=None; Secure; Partitioned`;
}

export function buildClearSessionCookieHeader(): string {
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Max-Age=0; SameSite=None; Secure; Partitioned`;
}

export async function createDbSession(userId: number): Promise<string> {
  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);

  await db.insert(sessions).values({
    tokenHash,
    userId,
    expiresAt,
  });

  return rawToken;
}

export async function revokeDbSessionFromRequest(req: Request): Promise<void> {
  const authHeader = req.headers.get('authorization');
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.slice('Bearer '.length).trim()
      : null;
  const cookieToken = parseCookieHeader(req.headers.get('cookie'), SESSION_COOKIE_NAME);
  const token = bearerToken || cookieToken;
  if (!token) return;

  await ensureDatabaseReady({
    ensurePrimaryTenant: process.env['ALLOW_DEMO_SEED'] !== 'true',
  });
  await db.delete(sessions).where(eq(sessions.tokenHash, hashSessionToken(token)));
}

export async function verifyAuthRequest(req: Request): Promise<AuthenticatedUser | null> {
  const authHeader = req.headers.get('authorization');
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.slice('Bearer '.length).trim()
      : null;
  const cookieToken = parseCookieHeader(req.headers.get('cookie'), SESSION_COOKIE_NAME);

  const method = req.method.toUpperCase();
  const isMutating = method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE';

  // Enforce Origin match when authenticating via cookie on mutating routes
  if (!bearerToken && cookieToken && isMutating) {
    const hasCustomHeader = Boolean(req.headers.get('x-requested-with'));
    if (!hasCustomHeader && !isSameOriginMutation(req)) {
      return null;
    }
  }

  const rawToken = bearerToken || cookieToken;
  if (!rawToken) return null;

  try {
    await ensureDatabaseReady({
      ensurePrimaryTenant: process.env['ALLOW_DEMO_SEED'] !== 'true',
    });
    const tokenHash = hashSessionToken(rawToken);
    const now = new Date();
    const { hasGender, hasDob } = getUserProfileColumnSupport();
    const [row] = await db
      .select({
        id: users.id,
        uid: users.uid,
        tenantId: users.tenantId,
        branchId: users.branchId,
        name: users.name,
        email: users.email,
        phone: users.phone,
        role: users.role,
        createdAt: users.createdAt,
        ...(hasGender ? { gender: users.gender } : {}),
        ...(hasDob ? { dob: users.dob } : {}),
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
      .limit(1);

    if (!row) return null;

    return {
      id: row.id,
      uid: row.uid,
      tenantId: row.tenantId,
      branchId: row.branchId ?? null,
      name: row.name,
      email: row.email,
      phone: row.phone,
      gender: 'gender' in row && typeof row.gender === 'string' ? row.gender : '',
      dob: 'dob' in row && typeof row.dob === 'string' ? row.dob : '',
      role: row.role as UserRole,
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    console.error('Error verifying database session:', error);
    return null;
  }
}
