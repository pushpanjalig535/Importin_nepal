const { test, describe } = require('node:test');
const assert = require('node:assert/strict');

function calculateDeliveryFee(weightKg, admin5to10Rate) {
  if (weightKg === undefined || weightKg === null || isNaN(weightKg) || weightKg <= 0) {
    return {
      deliveryChargeNpr: 0,
      isOversized: false,
      isWeightMissing: true,
      requiresAdminConfig: false,
      errorMessage: 'Product weight is required to calculate delivery charge.',
    };
  }

  // Weight limit rule: Maximum accepted weight is 10 kg
  if (weightKg > 10.0) {
    return {
      deliveryChargeNpr: 0,
      isOversized: true,
      isWeightMissing: false,
      requiresAdminConfig: false,
      errorMessage: 'Sorry, we currently accept orders weighing up to 10 kg only.',
    };
  }

  // Rule 1: Up to 2 kg: NPR 200 total delivery charge
  if (weightKg <= 2.0) {
    return {
      deliveryChargeNpr: 200,
      isOversized: false,
      isWeightMissing: false,
      requiresAdminConfig: false,
    };
  }

  // Rule 2: Above 2 kg and up to 5 kg: NPR 500 total delivery charge
  if (weightKg <= 5.0) {
    return {
      deliveryChargeNpr: 500,
      isOversized: false,
      isWeightMissing: false,
      requiresAdminConfig: false,
    };
  }

  // Rule 3: Above 5 kg and up to 10 kg: use existing admin-configured rate if available; do not invent a rate
  if (admin5to10Rate && admin5to10Rate.baseRateNpr > 0) {
    const extraWeight = Math.max(0, weightKg - 5.0);
    const fee = Math.round((admin5to10Rate.baseRateNpr + extraWeight * (admin5to10Rate.additionalPerKgNpr || 0)) * 100) / 100;
    return {
      deliveryChargeNpr: fee,
      isOversized: false,
      isWeightMissing: false,
      requiresAdminConfig: false,
    };
  }

  // Flag for admin configuration before accepting the order
  return {
    deliveryChargeNpr: 0,
    isOversized: false,
    isWeightMissing: false,
    requiresAdminConfig: true,
    errorMessage: 'Delivery pricing for orders between 5 kg and 10 kg has not been configured. Please contact administration before placing order.',
  };
}

function computePricing(input, exchangeRate, tiers, deliveryRate, businessConfig, admin5to10Rate) {
  const config = businessConfig || {
    advancePaymentType: 'PERCENTAGE',
    advancePaymentValue: 30,
    minimumOrderValueNpr: 800,
  };

  const qty = Math.max(1, input.quantity || 1);
  const singlePriceInr = Math.max(0, input.priceInr);
  const totalInr = singlePriceInr * qty;

  const isWeightProvided =
    input.weightKg !== undefined &&
    input.weightKg !== null &&
    !isNaN(Number(input.weightKg)) &&
    Number(input.weightKg) > 0;

  const rawWeight = isWeightProvided ? Number(input.weightKg) * qty : 0;
  const weight = Math.round(rawWeight * 100) / 100;

  const baseNpr = Math.round(totalInr * exchangeRate * 100) / 100;

  const tier = tiers.find(t => singlePriceInr >= t.minPriceInr && singlePriceInr <= t.maxPriceInr) || {
    customsDutyPercent: 15.0,
    serviceChargePercent: 10.0,
  };

  const customsFeeNpr = Math.round(baseNpr * (tier.customsDutyPercent / 100) * 100) / 100;
  const serviceFeeNpr = Math.round(baseNpr * (tier.serviceChargePercent / 100) * 100) / 100;

  const deliveryFeeInfo = calculateDeliveryFee(weight, admin5to10Rate);
  const deliveryChargeNpr = deliveryFeeInfo.deliveryChargeNpr;
  const internationalFreightNpr = 0; // Cross-border shipping fee removed
  const nepalDeliveryNpr = deliveryChargeNpr;

  const grandTotalNpr = Math.round((baseNpr + customsFeeNpr + serviceFeeNpr + deliveryChargeNpr) * 100) / 100;

  let advanceRequiredNpr = 0;
  if (config.advancePaymentType === 'PERCENTAGE') {
    advanceRequiredNpr = Math.round(grandTotalNpr * (config.advancePaymentValue / 100));
  } else {
    advanceRequiredNpr = Math.min(config.advancePaymentValue, grandTotalNpr);
  }

  const codRemainingNpr = Math.max(0, Math.round((grandTotalNpr - advanceRequiredNpr) * 100) / 100);

  return {
    priceInr: singlePriceInr,
    quantity: qty,
    totalInr,
    exchangeRate,
    baseNpr,
    customsDutyPercent: tier.customsDutyPercent,
    customsFeeNpr,
    serviceChargePercent: tier.serviceChargePercent,
    serviceFeeNpr,
    weightKg: weight,
    internationalFreightNpr: 0,
    nepalDeliveryNpr,
    deliveryChargeNpr,
    itemTotalNpr: Math.round((baseNpr + customsFeeNpr + serviceFeeNpr) * 100) / 100,
    grandTotalNpr,
    advanceType: config.advancePaymentType,
    advanceValue: config.advancePaymentValue,
    advanceRequiredNpr,
    codRemainingNpr,
    minimumOrderValueNpr: config.minimumOrderValueNpr,
    isBelowMinimum: grandTotalNpr < config.minimumOrderValueNpr,
    isOversized: deliveryFeeInfo.isOversized,
    isWeightMissing: !isWeightProvided,
    requiresAdminDeliveryConfig: deliveryFeeInfo.requiresAdminConfig,
    errorMessage: deliveryFeeInfo.errorMessage || (!isWeightProvided ? 'Product weight is required to calculate delivery charge.' : undefined),
  };
}

describe('Feature 5: Weight-Based Delivery Pricing Policy & Limits', () => {
  const sampleTiers = [
    { minPriceInr: 0, maxPriceInr: 1000, customsDutyPercent: 10.0, serviceChargePercent: 12.0 },
    { minPriceInr: 1001, maxPriceInr: 5000, customsDutyPercent: 12.0, serviceChargePercent: 10.0 },
    { minPriceInr: 5001, maxPriceInr: 20000, customsDutyPercent: 15.0, serviceChargePercent: 8.0 },
  ];

  const configPercentage = {
    advancePaymentType: 'PERCENTAGE',
    advancePaymentValue: 30.0,
    minimumOrderValueNpr: 800.0,
  };

  test('Boundary 1: Up to 2 kg: NPR 200 total delivery charge (0.5 kg, 1 kg, 2 kg)', () => {
    const fee05 = calculateDeliveryFee(0.5);
    assert.equal(fee05.deliveryChargeNpr, 200);
    assert.equal(fee05.isOversized, false);
    assert.equal(fee05.requiresAdminConfig, false);

    const fee10 = calculateDeliveryFee(1.0);
    assert.equal(fee10.deliveryChargeNpr, 200);

    const fee20 = calculateDeliveryFee(2.0);
    assert.equal(fee20.deliveryChargeNpr, 200);
    assert.equal(fee20.isOversized, false);

    // Verify through computePricing
    const quote = computePricing({ priceInr: 1000, weightKg: 2.0 }, 1.62, sampleTiers, null, configPercentage);
    assert.equal(quote.deliveryChargeNpr, 200);
    assert.equal(quote.nepalDeliveryNpr, 200);
    assert.equal(quote.internationalFreightNpr, 0); // No separate cross-border charge
    // base: 1620, customs: 162, service: 194.4, delivery: 200 -> total: 2176.4
    assert.equal(quote.grandTotalNpr, 2176.4);
  });

  test('Boundary 2: Above 2 kg and up to 5 kg: NPR 500 total delivery charge (2.1 kg, 3 kg, 5 kg)', () => {
    const fee21 = calculateDeliveryFee(2.1);
    assert.equal(fee21.deliveryChargeNpr, 500);
    assert.equal(fee21.isOversized, false);
    assert.equal(fee21.requiresAdminConfig, false);

    const fee35 = calculateDeliveryFee(3.5);
    assert.equal(fee35.deliveryChargeNpr, 500);

    const fee50 = calculateDeliveryFee(5.0);
    assert.equal(fee50.deliveryChargeNpr, 500);
    assert.equal(fee50.isOversized, false);

    // Verify through computePricing
    const quote = computePricing({ priceInr: 1000, weightKg: 2.1 }, 1.62, sampleTiers, null, configPercentage);
    assert.equal(quote.deliveryChargeNpr, 500);
    assert.equal(quote.nepalDeliveryNpr, 500);
    assert.equal(quote.internationalFreightNpr, 0); // No separate cross-border charge
  });

  test('Boundary 3: Above 5 kg up to 10 kg without admin config flags for admin configuration (5.1 kg)', () => {
    const fee51 = calculateDeliveryFee(5.1, null);
    assert.equal(fee51.deliveryChargeNpr, 0);
    assert.equal(fee51.isOversized, false);
    assert.equal(fee51.requiresAdminConfig, true);
    assert.match(fee51.errorMessage, /between 5 kg and 10 kg/i);

    const quote51 = computePricing({ priceInr: 2000, weightKg: 5.1 }, 1.62, sampleTiers, null, configPercentage, null);
    assert.equal(quote51.requiresAdminDeliveryConfig, true);
    assert.equal(quote51.internationalFreightNpr, 0);
  });

  test('Boundary 4: Above 5 kg up to 10 kg with admin config uses configured rate without inventing (5.1 kg, 10 kg)', () => {
    const adminRate = { baseRateNpr: 700, additionalPerKgNpr: 50 };
    // 5.1 kg: 700 + (5.1 - 5) * 50 = 700 + 5 = 705
    const fee51 = calculateDeliveryFee(5.1, adminRate);
    assert.equal(fee51.deliveryChargeNpr, 705);
    assert.equal(fee51.isOversized, false);
    assert.equal(fee51.requiresAdminConfig, false);

    // 10.0 kg: 700 + (10 - 5) * 50 = 700 + 250 = 950
    const fee10 = calculateDeliveryFee(10.0, adminRate);
    assert.equal(fee10.deliveryChargeNpr, 950);
    assert.equal(fee10.isOversized, false);

    const quote10 = computePricing({ priceInr: 2000, weightKg: 10.0 }, 1.62, sampleTiers, null, configPercentage, adminRate);
    assert.equal(quote10.deliveryChargeNpr, 950);
    assert.equal(quote10.nepalDeliveryNpr, 950);
    assert.equal(quote10.internationalFreightNpr, 0);
  });

  test('Boundary 5: Maximum accepted weight: 10 kg. Exceeding 10 kg is rejected with exact message (10.1 kg, 15 kg)', () => {
    const fee101 = calculateDeliveryFee(10.1);
    assert.equal(fee101.isOversized, true);
    assert.equal(fee101.deliveryChargeNpr, 0);
    assert.equal(fee101.errorMessage, 'Sorry, we currently accept orders weighing up to 10 kg only.');

    const fee15 = calculateDeliveryFee(15.0);
    assert.equal(fee15.isOversized, true);
    assert.equal(fee15.errorMessage, 'Sorry, we currently accept orders weighing up to 10 kg only.');

    const quote15 = computePricing({ priceInr: 2000, weightKg: 15.0 }, 1.62, sampleTiers, null, configPercentage);
    assert.equal(quote15.isOversized, true);
    assert.equal(quote15.errorMessage, 'Sorry, we currently accept orders weighing up to 10 kg only.');
  });

  test('Requirement 4: Unknown or missing weight does not assume default weight', () => {
    const feeMissing = calculateDeliveryFee(0);
    assert.equal(feeMissing.isWeightMissing, true);

    const quoteMissing = computePricing({ priceInr: 2000 }, 1.62, sampleTiers, null, configPercentage);
    assert.equal(quoteMissing.isWeightMissing, true);
    assert.match(quoteMissing.errorMessage, /weight is required/i);
  });

  test('Requirement 1 & 2: Single delivery fee, no duplicate charging, no cross-border freight', () => {
    const quote = computePricing({ priceInr: 3000, weightKg: 1.5 }, 1.62, sampleTiers, null, configPercentage);
    assert.equal(quote.internationalFreightNpr, 0);
    assert.equal(quote.deliveryChargeNpr, 200);
    assert.equal(quote.nepalDeliveryNpr, 200);
    // grandTotal = base (4860) + customs (583.2) + service (486) + delivery (200) = 6129.2
    assert.equal(quote.grandTotalNpr, 6129.2);
  });
});
