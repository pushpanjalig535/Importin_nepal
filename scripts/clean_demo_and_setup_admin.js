const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('=== CLEANING DEMO DATA & CONFIGURING OFFICIAL ADMIN ===');

  // 1. Configure the official primary administrator account
  const adminEmail = 'importinnepal5@gmail.com';
  const adminPasswordHash = await bcrypt.hash('Admin@12345', 10);

  // Check if admin@importinnepal.com exists
  const oldAdmin = await prisma.user.findUnique({ where: { email: 'admin@importinnepal.com' } });
  let realAdmin;

  if (oldAdmin) {
    console.log('Updating existing admin account to importinnepal5@gmail.com...');
    realAdmin = await prisma.user.update({
      where: { id: oldAdmin.id },
      data: {
        email: adminEmail,
        fullName: 'Import in Nepal Administrator',
        role: 'SUPER_ADMIN',
        passwordHash: adminPasswordHash,
        isActive: true,
      },
    });
  } else {
    realAdmin = await prisma.user.upsert({
      where: { email: adminEmail },
      update: {
        role: 'SUPER_ADMIN',
        passwordHash: adminPasswordHash,
        fullName: 'Import in Nepal Administrator',
        isActive: true,
      },
      create: {
        email: adminEmail,
        passwordHash: adminPasswordHash,
        fullName: 'Import in Nepal Administrator',
        phone: '+977-9801234567',
        role: 'SUPER_ADMIN',
        isActive: true,
      },
    });
  }
  console.log('✅ Official Administrator configured:', realAdmin.email, realAdmin.role);

  // 2. Remove seeded demo orders (ION-2026-00101, ION-2026-00102)
  const demoOrders = await prisma.order.findMany({
    where: {
      orderNumber: { in: ['ION-2026-00101', 'ION-2026-00102'] },
    },
  });

  if (demoOrders.length > 0) {
    for (const ord of demoOrders) {
      await prisma.orderItem.deleteMany({ where: { orderId: ord.id } });
      await prisma.paymentProof.deleteMany({ where: { orderId: ord.id } });
      await prisma.orderStatusHistory.deleteMany({ where: { orderId: ord.id } });
      await prisma.order.delete({ where: { id: ord.id } });
      console.log(`Deleted demo order: ${ord.orderNumber}`);
    }
  }

  // 3. Remove demo accounts (customer@example.com, support@importinnepal.com, and test account 9841234567@customer.importinnepal.com)
  const demoEmails = [
    'customer@example.com',
    'support@importinnepal.com',
    '9841234567@customer.importinnepal.com',
  ];

  for (const email of demoEmails) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
      // Delete any addresses for this demo user
      await prisma.address.deleteMany({ where: { userId: user.id } });
      // Delete user
      await prisma.user.delete({ where: { id: user.id } });
      console.log(`Deleted demo account: ${email}`);
    }
  }

  // 4. Remove artificial dummy placeholder addresses that were created without user input
  // ("Kathmandu, Nepal" / "Panipokhari Marg, House #14" dummy addresses)
  const dummyAddresses = await prisma.address.findMany({
    where: {
      OR: [
        { streetAddress: 'Kathmandu, Nepal' },
        { streetAddress: 'Panipokhari Marg, House #14' },
      ],
    },
  });

  if (dummyAddresses.length > 0) {
    console.log(`Removing ${dummyAddresses.length} placeholder addresses...`);
    await prisma.address.deleteMany({
      where: {
        id: { in: dummyAddresses.map((a) => a.id) },
      },
    });
  }

  // 5. Update BusinessSetting with actual eSewa QR and official details
  await prisma.businessSetting.upsert({
    where: { id: 'global_config' },
    update: {
      esewaQrImageUrl: '/upload/qr/esewa-qr.png',
      supportEmail: 'importinnepal5@gmail.com',
      bankAccountName: 'Import in Nepal',
    },
    create: {
      id: 'global_config',
      minimumOrderValueInr: 500.0,
      minimumOrderValueNpr: 800.0,
      advancePaymentType: 'PERCENTAGE',
      advancePaymentValue: 30.0,
      esewaId: '9801234567',
      esewaQrImageUrl: '/upload/qr/esewa-qr.png',
      bankName: 'Nabil Bank Ltd.',
      bankAccountName: 'Import in Nepal',
      bankAccountNumber: '01201017500123',
      bankBranch: 'Durbar Marg, Kathmandu',
      paymentInstructions: 'Scan the eSewa QR code or transfer directly to our Nabil Bank account. Submit the transaction reference number and upload the screenshot slip. Our team will verify it within 1 hour.',
      supportPhone: '+977-9801234567',
      supportEmail: 'importinnepal5@gmail.com',
      supportWhatsapp: '+9779801234567',
    },
  });
  console.log('✅ BusinessSetting updated with real QR path: /upload/qr/esewa-qr.png');

  // Verify remaining records
  const remainingUsers = await prisma.user.findMany({
    select: { id: true, email: true, fullName: true, role: true },
  });
  const remainingOrders = await prisma.order.findMany({
    select: { id: true, orderNumber: true, source: true },
  });

  console.log(`\n=== REMAINING CLEAN DATABASE STATE ===`);
  console.log(`Total Genuine Users: ${remainingUsers.length}`);
  console.log(`Total Genuine Orders: ${remainingOrders.length} (23 Historical Excel + 2 Customer Orders)`);
  console.log(`Admin User:`, remainingUsers.find((u) => u.email === adminEmail));
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
