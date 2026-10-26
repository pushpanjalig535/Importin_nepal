const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Import in Nepal core system configuration...');

  // 1. Official Primary Administrator
  const adminPassword = await bcrypt.hash('Admin@12345', 10);
  const superAdmin = await prisma.user.upsert({
    where: { email: 'importinnepal5@gmail.com' },
    update: {
      role: 'SUPER_ADMIN',
      fullName: 'Import in Nepal Administrator',
    },
    create: {
      email: 'importinnepal5@gmail.com',
      passwordHash: adminPassword,
      fullName: 'Import in Nepal Administrator',
      phone: '+977-9801234567',
      role: 'SUPER_ADMIN',
      isActive: true,
    },
  });
  console.log('✅ Administrator account verified:', superAdmin.email);

  // 2. Supported Indian Shopping Platforms
  const platforms = [
    { name: 'Amazon India', domain: 'amazon.in', logoUrl: '/platforms/amazon.svg', displayOrder: 1 },
    { name: 'Flipkart', domain: 'flipkart.com', logoUrl: '/platforms/flipkart.svg', displayOrder: 2 },
    { name: 'Myntra', domain: 'myntra.com', logoUrl: '/platforms/myntra.svg', displayOrder: 3 },
    { name: 'Meesho', domain: 'meesho.com', logoUrl: '/platforms/meesho.svg', displayOrder: 4 },
    { name: 'Ajio', domain: 'ajio.com', logoUrl: '/platforms/ajio.svg', displayOrder: 5 },
    { name: 'Nykaa', domain: 'nykaa.com', logoUrl: '/platforms/nykaa.svg', displayOrder: 6 },
  ];

  for (const plat of platforms) {
    await prisma.platform.upsert({
      where: { name: plat.name },
      update: plat,
      create: plat,
    });
  }

  // 3. Exchange Rate Default (INR to NPR 1.62)
  const existingRate = await prisma.exchangeRate.findFirst();
  if (!existingRate) {
    await prisma.exchangeRate.create({
      data: {
        currencyFrom: 'INR',
        currencyTo: 'NPR',
        rate: 1.62,
        isAutomatic: false,
        source: 'MANUAL_ADMIN',
        setByUserId: superAdmin.id,
        notes: 'Official INR-to-NPR peg rate with standard currency buffer.',
      },
    });
  }

  // 4. Price Range Settings (Customs Duty & Service Charge Tiers)
  const existingRanges = await prisma.priceRangeSetting.count();
  if (existingRanges === 0) {
    await prisma.priceRangeSetting.createMany({
      data: [
        { minPriceInr: 0, maxPriceInr: 1000, customsDutyPercent: 10.0, serviceChargePercent: 12.0, notes: 'Economy tier' },
        { minPriceInr: 1001, maxPriceInr: 5000, customsDutyPercent: 12.0, serviceChargePercent: 10.0, notes: 'Standard retail tier' },
        { minPriceInr: 5001, maxPriceInr: 20000, customsDutyPercent: 15.0, serviceChargePercent: 8.0, notes: 'Mid-range electronics & fashion' },
        { minPriceInr: 20001, maxPriceInr: 999999, customsDutyPercent: 18.0, serviceChargePercent: 6.0, notes: 'High value premium goods' },
      ],
    });
  }

  // 5. Weight & Delivery Rates
  const existingWeightRates = await prisma.weightDeliveryRate.count();
  if (existingWeightRates === 0) {
    await prisma.weightDeliveryRate.createMany({
      data: [
        {
          region: 'KATHMANDU_VALLEY',
          baseWeightKg: 1.0,
          baseRateNpr: 150.0,
          additionalPerKgNpr: 80.0,
          internationalFreightPerKgNpr: 350.0,
        },
        {
          region: 'OUTSIDE_VALLEY',
          baseWeightKg: 1.0,
          baseRateNpr: 250.0,
          additionalPerKgNpr: 120.0,
          internationalFreightPerKgNpr: 350.0,
        },
      ],
    });
  }

  // 6. Global Business Configuration with Real eSewa QR
  await prisma.businessSetting.upsert({
    where: { id: 'global_config' },
    update: {
      esewaQrImageUrl: '/upload/qr/esewa-qr.png',
      supportEmail: 'importinnepal5@gmail.com',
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
      paymentInstructions: 'Scan the eSewa QR code or transfer directly to our Nabil Bank account. Submit your transaction reference code and receipt slip.',
      supportPhone: '+977-9801234567',
      supportEmail: 'importinnepal5@gmail.com',
      supportWhatsapp: '+9779801234567',
    },
  });

  // 7. Restricted Products Rules
  const existingRules = await prisma.restrictedProductRule.count();
  if (existingRules === 0) {
    await prisma.restrictedProductRule.createMany({
      data: [
        { patternType: 'KEYWORD', patternValue: 'drone', action: 'BLOCK', reason: 'Drones require CAAN and Ministry defense clearance in Nepal.' },
        { patternType: 'KEYWORD', patternValue: 'vape', action: 'BLOCK', reason: 'E-cigarettes and vape devices are restricted for individual cross-border import.' },
        { patternType: 'KEYWORD', patternValue: 'gold', action: 'BLOCK', reason: 'Bullion metals are restricted by Nepal Rastra Bank.' },
        { patternType: 'KEYWORD', patternValue: 'plant', action: 'WARN', reason: 'Live plants require agricultural quarantine permits.' },
        { patternType: 'KEYWORD', patternValue: 'battery', action: 'WARN', reason: 'Standalone lithium batteries have cargo air-freight limitations.' },
      ],
    });
  }

  console.log('✅ Seed completed cleanly with zero demo data.');
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
