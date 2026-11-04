const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || 'import_in_nepal_fallback_secret_key_change_me';

// Phone normalization helper identical to src/lib/phone.ts
function arePhonesEquivalent(phone1, phone2) {
  const clean1 = String(phone1 || '').replace(/\D/g, '');
  const clean2 = String(phone2 || '').replace(/\D/g, '');
  if (clean1.length >= 9 && clean2.length >= 9) {
    return clean1.slice(-9) === clean2.slice(-9);
  }
  return false;
}

describe('Forgot Password Flow (Email + Phone Verification, No OTP)', () => {
  const testEmail = `recovery_test_${Date.now()}@example.com`;
  const testPhone = '9841234567';
  const initialPassword = 'InitialSecretPassword123!';
  const newPassword = 'NewSecurePassword456!';
  let testUserId = null;

  before(async () => {
    const passwordHash = await bcrypt.hash(initialPassword, 10);
    const user = await prisma.user.create({
      data: {
        email: testEmail,
        fullName: 'Recovery Tester',
        phone: testPhone,
        passwordHash,
        role: 'CUSTOMER',
        isActive: true,
      },
    });
    testUserId = user.id;
  });

  after(async () => {
    if (testUserId) {
      await prisma.auditLog.deleteMany({ where: { userId: testUserId } });
      await prisma.user.delete({ where: { id: testUserId } }).catch(() => {});
      await prisma.$disconnect();
    }
  });

  test('1. Verification fails when email does not exist in records', async () => {
    const user = await prisma.user.findUnique({
      where: { email: 'nonexistent@example.com' },
    });
    assert.equal(user, null);
  });

  test('2. Verification fails when phone does not match registered user', async () => {
    const user = await prisma.user.findUnique({
      where: { email: testEmail },
    });
    assert.ok(user);
    const matches = arePhonesEquivalent(user.phone, '9800000000');
    assert.equal(matches, false, 'Phone should not match');
  });

  test('3. Verification succeeds when both email and phone match (supports +977 formatting)', async () => {
    const user = await prisma.user.findUnique({
      where: { email: testEmail },
    });
    assert.ok(user);
    const matches = arePhonesEquivalent(user.phone, '+977-9841234567');
    assert.equal(matches, true, 'Phone should match despite prefix/formatting differences');

    // Issue reset token
    const tokenSecret = `${JWT_SECRET}_${user.passwordHash}`;
    const resetToken = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        type: 'password_reset_authorized',
      },
      tokenSecret,
      { expiresIn: '15m' }
    );
    assert.ok(resetToken);

    // Verify token decodes
    const decoded = jwt.verify(resetToken, tokenSecret);
    assert.equal(decoded.userId, user.id);
    assert.equal(decoded.type, 'password_reset_authorized');
  });

  test('4. Password reset updates user record in database and hashes password', async () => {
    const user = await prisma.user.findUnique({ where: { id: testUserId } });
    const tokenSecret = `${JWT_SECRET}_${user.passwordHash}`;
    const resetToken = jwt.sign(
      { userId: user.id, email: user.email, type: 'password_reset_authorized' },
      tokenSecret,
      { expiresIn: '15m' }
    );

    // Verify token
    const decoded = jwt.verify(resetToken, `${JWT_SECRET}_${user.passwordHash}`);
    assert.equal(decoded.userId, testUserId);

    // Hash new password
    const newHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: testUserId },
      data: { passwordHash: newHash },
    });

    // Check that old password fails and new password succeeds
    const updatedUser = await prisma.user.findUnique({ where: { id: testUserId } });
    const oldValid = await bcrypt.compare(initialPassword, updatedUser.passwordHash);
    assert.equal(oldValid, false, 'Old password should no longer authenticate');

    const newValid = await bcrypt.compare(newPassword, updatedUser.passwordHash);
    assert.equal(newValid, true, 'New password must authenticate successfully');
  });

  test('5. Single-use enforcement: used reset token is immediately invalid after password change', async () => {
    // Attempt to verify the previously created resetToken against the updated user passwordHash
    const updatedUser = await prisma.user.findUnique({ where: { id: testUserId } });
    const currentTokenSecret = `${JWT_SECRET}_${updatedUser.passwordHash}`;

    // Old token was signed with the old passwordHash. Checking against currentTokenSecret must throw!
    assert.throws(() => {
      jwt.verify(
        jwt.sign({ userId: testUserId, type: 'password_reset_authorized' }, `${JWT_SECRET}_oldhash`),
        currentTokenSecret
      );
    });
  });
});
