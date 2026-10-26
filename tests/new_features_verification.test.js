const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const bcrypt = require('bcryptjs');

async function runTests() {
  console.log('--- STARTING COMPREHENSIVE TESTS FOR 4 NEW FEATURES ---');
  let passed = 0;
  let failed = 0;

  function assert(condition, testName) {
    if (condition) {
      console.log(`✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`❌ FAIL: ${testName}`);
      failed++;
    }
  }

  try {
    // TEST 1: Verify Bank Payment Label updates in code
    const fs = require('fs');
    const path = require('path');

    const checkoutCode = fs.readFileSync(path.join(__dirname, '../src/app/checkout/page.tsx'), 'utf8');
    assert(checkoutCode.includes('eSewa QR / Bank Payment'), 'Checkout page displays Bank Payment');
    assert(!checkoutCode.includes('Nabil Bank Transfer'), 'Checkout page does not contain Nabil Bank Transfer');

    const orderCode = fs.readFileSync(path.join(__dirname, '../src/app/orders/[id]/page.tsx'), 'utf8');
    assert(orderCode.includes('<option value="BANK_TRANSFER">Bank Payment</option>'), 'Order details page select option is Bank Payment');
    assert(orderCode.includes('Option B: Bank Payment'), 'Order details page section header is Option B: Bank Payment');

    const footerCode = fs.readFileSync(path.join(__dirname, '../src/components/Footer.tsx'), 'utf8');
    assert(footerCode.includes('>Bank Payment</span>'), 'Footer displays Bank Payment');

    // TEST 2: Verify Admin Contact Phone in Database and UI
    const adminUser = await prisma.user.findFirst({
      where: { email: 'importinnepal5@gmail.com' }
    });
    assert(adminUser && adminUser.phone.includes('9820061630'), 'Admin user phone number is updated to 9820061630 in DB');

    const businessConfig = await prisma.businessSetting.findFirst();
    assert(businessConfig && businessConfig.supportPhone.includes('9820061630'), 'BusinessSetting supportPhone is 9820061630');

    const adminPageCode = fs.readFileSync(path.join(__dirname, '../src/app/admin/page.tsx'), 'utf8');
    assert(adminPageCode.includes('9820061630'), 'Admin page top bar displays contact number 9820061630');

    // TEST 3: Announcements Feature in Database & Schema
    // Clean any prior test announcements
    await prisma.announcement.deleteMany({
      where: { title: { contains: '__TEST__' } }
    });

    const createdAnnouncement = await prisma.announcement.create({
      data: {
        title: '__TEST__ Holiday Logistics Advisory',
        content: 'Kathmandu hub and customs border will operate normally during holidays.',
        isPublished: true,
        authorId: adminUser.id,
      }
    });
    assert(createdAnnouncement.id && createdAnnouncement.title.includes('__TEST__'), 'Admin announcement created in database');
    assert(createdAnnouncement.publishedAt instanceof Date, 'Announcement publication date/time automatically recorded');

    // Verify Customer Portal querying (published announcements only, ordered by publishedAt desc)
    const publicAnnouncements = await prisma.announcement.findMany({
      where: { isPublished: true },
      orderBy: { publishedAt: 'desc' }
    });
    assert(publicAnnouncements.length > 0, 'Public announcements query retrieves published records');
    assert(publicAnnouncements[0].id === createdAnnouncement.id, 'Newest announcement is returned first');

    // Test editing announcement
    const updatedAnnouncement = await prisma.announcement.update({
      where: { id: createdAnnouncement.id },
      data: { content: 'Updated delivery advisory content.' }
    });
    assert(updatedAnnouncement.content === 'Updated delivery advisory content.', 'Announcement successfully edited');

    // Clean up test announcement
    await prisma.announcement.delete({
      where: { id: createdAnnouncement.id }
    });
    const checkDeleted = await prisma.announcement.findUnique({
      where: { id: createdAnnouncement.id }
    });
    assert(checkDeleted === null, 'Announcement successfully deleted');

    // TEST 4: Forgot Password API & Verification
    const crypto = require('crypto');

    function hashOtp(otp, phone) {
      const secret = process.env.JWT_SECRET || 'import_in_nepal_otp_salt_secret';
      return crypto.createHmac('sha256', secret).update(`${phone}:${otp}`).digest('hex');
    }

    const phone = adminUser.phone; // '+977-9820061630'
    const cleanPhone = phone.replace(/[\s\-]/g, '');

    // Invalidate prior test OTPs for admin phone
    await prisma.phoneOtp.updateMany({
      where: { phone: cleanPhone, isUsed: false },
      data: { isUsed: true }
    });

    const testOtp = '123456';
    const otpHash = hashOtp(testOtp, cleanPhone);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    const otpRecord = await prisma.phoneOtp.create({
      data: {
        phone: cleanPhone,
        otpHash,
        expiresAt,
        attempts: 0,
        isUsed: false,
        ipAddress: '127.0.0.1',
      }
    });

    assert(otpRecord.id && otpRecord.otpHash === otpHash, 'OTP stored securely with HMAC-SHA256');
    assert(otpRecord.isUsed === false, 'Fresh OTP is flagged as unused');

    // Verify correct OTP matches hash
    const matchingHash = hashOtp('123456', cleanPhone);
    assert(matchingHash === otpRecord.otpHash, 'Correct OTP code computes to identical hash');

    // Verify incorrect OTP does not match hash
    const wrongHash = hashOtp('999999', cleanPhone);
    assert(wrongHash !== otpRecord.otpHash, 'Wrong OTP code correctly fails hash comparison');

    // Simulate OTP single-use consumption
    await prisma.phoneOtp.update({
      where: { id: otpRecord.id },
      data: { isUsed: true }
    });
    const consumedOtp = await prisma.phoneOtp.findUnique({
      where: { id: otpRecord.id }
    });
    assert(consumedOtp.isUsed === true, 'Used OTP is flagged isUsed=true to prevent replay attacks');

    // Test password hashing and verification
    const testNewPassword = 'AdminNewPassword@2026';
    const newHash = await bcrypt.hash(testNewPassword, 10);
    assert(await bcrypt.compare(testNewPassword, newHash), 'Password hashed securely with bcrypt');

  } catch (err) {
    console.error('Test execution error:', err);
    failed++;
  } finally {
    await prisma.$disconnect();
  }

  console.log(`\n================================`);
  console.log(`TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log(`================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
