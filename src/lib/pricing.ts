import { prisma } from './prisma';
import { computePricing } from './pricing-core';
import type { CalculationInput, PricingResult } from './pricing-core';
export type { PriceTier, WeightRate, CalculationInput, PricingResult } from './pricing-core';
export { calculateDeliveryFee, matchPriceTier, computePricing } from './pricing-core';

export async function calculateLiveQuote(input: CalculationInput): Promise<PricingResult> {
  // 1. Fetch latest exchange rate
  const latestRate = await prisma.exchangeRate.findFirst({
    orderBy: { createdAt: 'desc' },
  });
  const exchangeRate = latestRate ? latestRate.rate : 1.62;

  // 2. Fetch price tiers
  const tiers = await prisma.priceRangeSetting.findMany({
    where: { isActive: true },
    orderBy: { minPriceInr: 'asc' },
  });

  // 3. Fetch delivery rates / admin-configured 5-10kg rate
  const region = input.region || 'KATHMANDU_VALLEY';
  const deliveryRate = await prisma.weightDeliveryRate.findFirst({
    where: { region, isActive: true },
  });

  // Check for explicit 5-10kg tier first, otherwise fall back to region's active rate if baseRate > 0
  const admin5to10Rate =
    (await prisma.weightDeliveryRate.findFirst({
      where: {
        isActive: true,
        OR: [
          { baseWeightKg: 5 },
          { region: { contains: '5_10' } },
          { region: '5_TO_10_KG' },
          { region: 'TIER_5_TO_10_KG' },
        ],
      },
    })) ||
    deliveryRate;

  // 4. Fetch global business setting
  let config = await prisma.businessSetting.findUnique({
    where: { id: 'global_config' },
  });

  if (!config) {
    config = {
      id: 'global_config',
      minimumOrderValueInr: 500,
      minimumOrderValueNpr: 800,
      advancePaymentType: 'PERCENTAGE',
      advancePaymentValue: 30,
      esewaId: '9801234567',
      esewaQrImageUrl: '/uploads/qr/esewa-sample.png',
      bankName: 'Nabil Bank Ltd.',
      bankAccountName: 'Import In Nepal Pvt. Ltd.',
      bankAccountNumber: '01201017500123',
      bankBranch: 'Durbar Marg, Kathmandu',
      paymentInstructions: 'Scan eSewa QR or bank transfer.',
      supportPhone: '+977-9820061630',
      supportEmail: 'support@importinnepal.com',
      supportWhatsapp: '+9779820061630',
      updatedAt: new Date(),
    };
  }

  return computePricing(
    input,
    exchangeRate,
    tiers.map(t => ({
      minPriceInr: t.minPriceInr,
      maxPriceInr: t.maxPriceInr,
      customsDutyPercent: t.customsDutyPercent,
      serviceChargePercent: t.serviceChargePercent,
    })),
    deliveryRate,
    {
      advancePaymentType: config.advancePaymentType,
      advancePaymentValue: config.advancePaymentValue,
      minimumOrderValueNpr: config.minimumOrderValueNpr,
    },
    admin5to10Rate ? {
      baseRateNpr: admin5to10Rate.baseRateNpr,
      additionalPerKgNpr: admin5to10Rate.additionalPerKgNpr,
    } : null
  );
}
