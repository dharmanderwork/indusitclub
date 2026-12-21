import crypto from 'node:crypto';

const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_PREFIX = 'scrypt';
const DUMMY_PASSWORD_HASH = `${SCRYPT_PREFIX}$${'0'.repeat(32)}$${'0'.repeat(128)}`;

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  const email = normalizeEmail(raw);
  if (!email || email.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function validatePassword(raw: string): { ok: boolean; error?: string } {
  if (typeof raw !== 'string' || raw.length < 8) {
    return { ok: false, error: 'Password must be at least 8 characters long.' };
  }
  if (raw.length > 128) {
    return { ok: false, error: 'Password must be 128 characters or fewer.' };
  }
  return { ok: true };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEY_LENGTH).toString('hex');
  return `${SCRYPT_PREFIX}$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (typeof password !== 'string' || !password) return false;
  const candidateHash = storedHash && storedHash.startsWith(`${SCRYPT_PREFIX}$`)
    ? storedHash
    : DUMMY_PASSWORD_HASH;

  const parts = candidateHash.split('$');
  if (parts.length !== 3 || parts[0] !== SCRYPT_PREFIX) {
    return false;
  }
  const [, salt, hexHash] = parts;
  if (!salt || !hexHash || hexHash.length !== SCRYPT_KEY_LENGTH * 2) {
    return false;
  }
  try {
    const expected = Buffer.from(hexHash, 'hex');
    const actual = crypto.scryptSync(password, salt, SCRYPT_KEY_LENGTH);
    if (expected.length !== actual.length) return false;
    const match = crypto.timingSafeEqual(expected, actual);
    return storedHash === candidateHash && match;
  } catch {
    return false;
  }
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function safeEqualStrings(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
