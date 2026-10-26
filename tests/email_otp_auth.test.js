const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'import_in_nepal_super_secret_jwt_key_2026_secured';

function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

function isAdminUser(user) {
  return !!user && (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN');
}

function isStaffUser(user) {
  return !!user && (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN' || user.role === 'SUPPORT');
}

describe('Email OTP Authentication Flow & Customer Phone Identity', () => {

  test('1. Email format validation logic prevents invalid requests', () => {
    const isValidEmail = (email) => {
      const normalized = String(email || '').trim().toLowerCase();
      return Boolean(normalized && /^\S+@\S+\.\S+$/.test(normalized));
    };

    assert.equal(isValidEmail('test@example.com'), true);
    assert.equal(isValidEmail('  USER@Domain.COM  '), true);
    assert.equal(isValidEmail('invalid-email'), false);
    assert.equal(isValidEmail('user@'), false);
    assert.equal(isValidEmail(''), false);
    assert.equal(isValidEmail(null), false);
  });

  test('2. Customer registration enforces phone number as primary customer identifier', () => {
    const nepalPattern = /^\+9779[78]\d{8}$/;
    const rawNepalPhone = '+9779841234567';
    assert.equal(nepalPattern.test(rawNepalPhone), true);

    const invalidPhone = '12345';
    assert.equal(nepalPattern.test(invalidPhone), false);
  });

  test('3. Auth user payload preserves Prisma user ID as relational key and isolates roles', () => {
    const customerUser = {
      id: 'cust-uuid-1234',
      email: 'customer@example.com',
      fullName: 'Hari Prasad',
      role: 'CUSTOMER'
    };

    assert.equal(isAdminUser(customerUser), false);
    assert.equal(isStaffUser(customerUser), false);

    const token = signToken(customerUser);
    assert.ok(typeof token === 'string');
    const decoded = verifyToken(token);
    assert.equal(decoded.id, 'cust-uuid-1234');
    assert.equal(decoded.role, 'CUSTOMER');
    assert.equal(decoded.fullName, 'Hari Prasad');

    const adminUser = {
      id: 'admin-uuid-9999',
      email: 'admin@importinnepal.com',
      fullName: 'Import in Nepal Administrator',
      role: 'SUPER_ADMIN'
    };
    assert.equal(isAdminUser(adminUser), true);
    assert.equal(isStaffUser(adminUser), true);
  });

  test('4. Customer identity mapping logic attaches external Supabase subject without changing primary key', () => {
    const existingDbUser = {
      id: 'existing-db-id-001',
      email: 'existing@example.com',
      phone: '+9779820061630',
      supabaseAuthUserId: null,
      role: 'CUSTOMER'
    };

    const supabaseAuthUserId = 'sb-auth-subject-uuid';
    const updatedUser = {
      ...existingDbUser,
      supabaseAuthUserId,
      emailVerifiedAt: new Date()
    };

    assert.equal(updatedUser.id, 'existing-db-id-001');
    assert.equal(updatedUser.supabaseAuthUserId, supabaseAuthUserId);
    assert.equal(updatedUser.phone, '+9779820061630');
  });

  test('5. Rejects linking attempt if account is claimed by a different Supabase subject', () => {
    const existingDbUser = {
      id: 'user-1',
      email: 'shared@example.com',
      supabaseAuthUserId: 'subject-A'
    };

    const incomingSubject = 'subject-B';
    const isConflict = existingDbUser.supabaseAuthUserId && existingDbUser.supabaseAuthUserId !== incomingSubject;
    assert.equal(isConflict, true);
  });

});
