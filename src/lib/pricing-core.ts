export interface PriceTier {
  minPriceInr: number;
  maxPriceInr: number;
  customsDutyPercent: number;
  serviceChargePercent: number;
}

export interface WeightRate {
  region: string;
  baseWeightKg: number;
  baseRateNpr: number;
  additionalPerKgNpr: number;
  internationalFreightPerKgNpr: number;
}

export interface CalculationInput {
  priceInr: number;
  weightKg?: number;
  region?: 'KATHMANDU_VALLEY' | 'OUTSIDE_VALLEY';
  quantity?: number;
}

export interface PricingResult {
  priceInr: number;
  quantity: number;
  totalInr: number;
  exchangeRate: number;
  baseNpr: number;
  customsDutyPercent: number;
  customsFeeNpr: number;
  serviceChargePercent: number;
  serviceFeeNpr: number;
  weightKg: number;
  internationalFreightNpr: number;
  nepalDeliveryNpr: number;
  deliveryChargeNpr: number;
  itemTotalNpr: number;
  grandTotalNpr: number;
  advanceType: string;
  advanceValue: number;
  advanceRequiredNpr: number;
  codRemainingNpr: number;
  minimumOrderValueNpr: number;
  isBelowMinimum: boolean;
  isOversized?: boolean;
  isWeightMissing?: boolean;
  requiresAdminDeliveryConfig?: boolean;
  errorMessage?: string;
}

export function calculateDeliveryFee(
  weightKg: number,
  admin5to10Rate?: { baseRateNpr: number; additionalPerKgNpr?: number } | null
): {
  deliveryChargeNpr: number;
  isOversized: boolean;
  isWeightMissing: boolean;
  requiresAdminConfig: boolean;
  errorMessage?: string;
} {
  if (weightKg === undefined || weightKg === null || isNaN(weightKg) || weightKg <= 0) {
    return {
      deliveryChargeNpr: 0,
      isOversized: false,
      isWeightMissing: true,
      requiresAdminConfig: false,
      errorMessage: 'Product weight is required to calculate delivery charge.',
    };
  }

  if (weightKg > 10.0) {
    return {
      deliveryChargeNpr: 0,
      isOversized: true,
      isWeightMissing: false,
      requiresAdminConfig: false,
      errorMessage: 'Sorry, we currently accept orders weighing up to 10 kg only.',
    };
  }

  if (weightKg <= 2.0) {
    return { deliveryChargeNpr: 200, isOversized: false, isWeightMissing: false, requiresAdminConfig: false };
  }

  if (weightKg <= 5.0) {
    return { deliveryChargeNpr: 500, isOversized: false, isWeightMissing: false, requiresAdminConfig: false };
  }

  if (admin5to10Rate && admin5to10Rate.baseRateNpr > 0) {
    const extraWeight = Math.max(0, weightKg - 5.0);
    // If rate comes from standard 500 flat tier base, add per kg over 5kg
    const baseFee = Math.max(500, admin5to10Rate.baseRateNpr);
    const fee = Math.round((baseFee + extraWeight * (admin5to10Rate.additionalPerKgNpr || 80)) * 100) / 100;
    return { deliveryChargeNpr: fee, isOversized: false, isWeightMissing: false, requiresAdminConfig: false };
  }

  return {
    deliveryChargeNpr: 0,
    isOversized: false,
    isWeightMissing: false,
    requiresAdminConfig: true,
    errorMessage: 'Delivery pricing for orders between 5 kg and 10 kg has not been configured. Please contact administration before placing order.',
  };
}

export function matchPriceTier(priceInr: number, tiers: PriceTier[]): PriceTier {
  return tiers.find(t => priceInr >= t.minPriceInr && priceInr <= t.maxPriceInr) || {
    minPriceInr: 0,
    maxPriceInr: 999999,
    customsDutyPercent: 15.0,
    serviceChargePercent: 10.0,
  };
}

export function computePricing(
  input: CalculationInput,
  exchangeRate: number,
  tiers: PriceTier[],
  _deliveryRate?: WeightRate | null,
  businessConfig?: { advancePaymentType: string; advancePaymentValue: number; minimumOrderValueNpr: number },
  admin5to10Rate?: { baseRateNpr: number; additionalPerKgNpr?: number } | null
): PricingResult {
  const config = businessConfig || { advancePaymentType: 'PERCENTAGE', advancePaymentValue: 30, minimumOrderValueNpr: 800 };
  const qty = Math.max(1, input.quantity || 1);
  const singlePriceInr = Math.max(0, input.priceInr);
  const totalInr = singlePriceInr * qty;
  const isWeightProvided = input.weightKg !== undefined && input.weightKg !== null && !isNaN(Number(input.weightKg)) && Number(input.weightKg) > 0;
  const weight = Math.round((isWeightProvided ? Number(input.weightKg) * qty : 0) * 100) / 100;
  const baseNpr = Math.round(totalInr * exchangeRate * 100) / 100;
  const tier = matchPriceTier(singlePriceInr, tiers);
  const customsFeeNpr = Math.round(baseNpr * (tier.customsDutyPercent / 100) * 100) / 100;
  const serviceFeeNpr = Math.round(baseNpr * (tier.serviceChargePercent / 100) * 100) / 100;
  const deliveryFeeInfo = calculateDeliveryFee(weight, admin5to10Rate);
  const deliveryChargeNpr = deliveryFeeInfo.deliveryChargeNpr;
  const grandTotalNpr = Math.round((baseNpr + customsFeeNpr + serviceFeeNpr + deliveryChargeNpr) * 100) / 100;
  const advanceRequiredNpr = config.advancePaymentType === 'PERCENTAGE'
    ? Math.round(grandTotalNpr * (config.advancePaymentValue / 100))
    : Math.min(config.advancePaymentValue, grandTotalNpr);

  return {
    priceInr: singlePriceInr, quantity: qty, totalInr, exchangeRate, baseNpr,
    customsDutyPercent: tier.customsDutyPercent, customsFeeNpr,
    serviceChargePercent: tier.serviceChargePercent, serviceFeeNpr, weightKg: weight,
    internationalFreightNpr: 0, nepalDeliveryNpr: deliveryChargeNpr, deliveryChargeNpr,
    itemTotalNpr: Math.round((baseNpr + customsFeeNpr + serviceFeeNpr) * 100) / 100,
    grandTotalNpr, advanceType: config.advancePaymentType, advanceValue: config.advancePaymentValue,
    advanceRequiredNpr, codRemainingNpr: Math.max(0, Math.round((grandTotalNpr - advanceRequiredNpr) * 100) / 100),
    minimumOrderValueNpr: config.minimumOrderValueNpr, isBelowMinimum: grandTotalNpr < config.minimumOrderValueNpr,
    isOversized: deliveryFeeInfo.isOversized, isWeightMissing: !isWeightProvided,
    requiresAdminDeliveryConfig: deliveryFeeInfo.requiresAdminConfig,
    errorMessage: deliveryFeeInfo.errorMessage || (!isWeightProvided ? 'Product weight is required to calculate delivery charge.' : undefined),
  };
}
