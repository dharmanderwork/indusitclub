import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  isValidEmail,
  normalizeEmail,
  safeEqualStrings,
  validatePassword,
  verifyPassword,
} from '../src/lib/auth-crypto.ts';

test('scrypt password hashing produces unique salted hashes and verifies accurately', () => {
  const hashA = hashPassword('StrongGymPass!2026');
  const hashB = hashPassword('StrongGymPass!2026');
  assert.notEqual(hashA, hashB);
  assert.equal(verifyPassword('StrongGymPass!2026', hashA), true);
  assert.equal(verifyPassword('WrongPassword!2026', hashA), false);
  assert.equal(verifyPassword('', hashA), false);
  assert.equal(verifyPassword('StrongGymPass!2026', ''), false);
  assert.equal(verifyPassword('StrongGymPass!2026', 'invalid-hash'), false);
});

test('opaque session tokens are unique and deterministically hashed via SHA-256', () => {
  const t1 = generateSessionToken();
  const t2 = generateSessionToken();
  assert.notEqual(t1, t2);
  assert.ok(t1.length >= 40);
  assert.equal(hashSessionToken(t1).length, 64);
  assert.equal(hashSessionToken(t1), hashSessionToken(t1));
  assert.notEqual(hashSessionToken(t1), hashSessionToken(t2));
});

test('email, password, and constant-time string checks enforce safe boundaries', () => {
  assert.equal(normalizeEmail('  Owner@IndusFitClub.COM '), 'owner@indusfitclub.com');
  assert.equal(isValidEmail('owner@indusfitclub.com'), true);
  assert.equal(isValidEmail('not-an-email'), false);
  assert.equal(validatePassword('short').ok, false);
  assert.equal(validatePassword('ValidPass123').ok, true);
  assert.equal(safeEqualStrings('setup-123', 'setup-123'), true);
  assert.equal(safeEqualStrings('setup-123', 'setup-124'), false);
  assert.equal(safeEqualStrings('', ''), false);
});
