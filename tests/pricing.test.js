const { test, describe } = require('node:test');
const assert = require('node:assert/strict');

// Import pure pricing calculation logic
function matchPriceTier(priceInr, tiers) {
  const matched = tiers.find(t => priceInr >= t.minPriceInr && priceInr <= t.maxPriceInr);
  if (matched) return matched;
  return {
    minPriceInr: 0,
    maxPriceInr: 999999,
    customsDutyPercent: 15.0,
    serviceChargePercent: 10.0,
  };
}

function computePricing(input, exchangeRate, tiers, deliveryRate, businessConfig) {
  const qty = Math.max(1, input.quantity || 1);
  const singlePriceInr = Math.max(0, input.priceInr);
  const totalInr = singlePriceInr * qty;
  const weight = Math.max(0.1, (input.weightKg || 0.5) * qty);

  const baseNpr = Math.round(totalInr * exchangeRate * 100) / 100;
  const tier = matchPriceTier(singlePriceInr, tiers);

  const customsDutyPercent = tier.customsDutyPercent;
  const serviceChargePercent = tier.serviceChargePercent;

  const customsFeeNpr = Math.round(baseNpr * (customsDutyPercent / 100) * 100) / 100;
  const serviceFeeNpr = Math.round(baseNpr * (serviceChargePercent / 100) * 100) / 100;

  const internationalFreightNpr = Math.round(weight * deliveryRate.internationalFreightPerKgNpr * 100) / 100;

  const extraWeight = Math.max(0, weight - deliveryRate.baseWeightKg);
  const nepalDeliveryNpr = Math.round((deliveryRate.baseRateNpr + extraWeight * deliveryRate.additionalPerKgNpr) * 100) / 100;

  const grandTotalNpr = Math.round((baseNpr + customsFeeNpr + serviceFeeNpr + internationalFreightNpr + nepalDeliveryNpr) * 100) / 100;

  let advanceRequiredNpr = 0;
  if (businessConfig.advancePaymentType === 'PERCENTAGE') {
    advanceRequiredNpr = Math.round(grandTotalNpr * (businessConfig.advancePaymentValue / 100));
  } else {
    advanceRequiredNpr = Math.min(businessConfig.advancePaymentValue, grandTotalNpr);
  }

  const codRemainingNpr = Math.max(0, Math.round((grandTotalNpr - advanceRequiredNpr) * 100) / 100);

  return {
    priceInr: singlePriceInr,
    quantity: qty,
    totalInr,
    exchangeRate,
    baseNpr,
    customsDutyPercent,
    customsFeeNpr,
    serviceChargePercent,
    serviceFeeNpr,
    weightKg: Math.round(weight * 100) / 100,
    internationalFreightNpr,
    nepalDeliveryNpr,
    grandTotalNpr,
    advanceRequiredNpr,
    codRemainingNpr,
    isBelowMinimum: grandTotalNpr < businessConfig.minimumOrderValueNpr,
  };
}

describe('Import in Nepal — Pricing Engine Unit Tests', () => {
  const sampleTiers = [
    { minPriceInr: 0, maxPriceInr: 1000, customsDutyPercent: 10.0, serviceChargePercent: 12.0 },
    { minPriceInr: 1001, maxPriceInr: 5000, customsDutyPercent: 12.0, serviceChargePercent: 10.0 },
    { minPriceInr: 5001, maxPriceInr: 20000, customsDutyPercent: 15.0, serviceChargePercent: 8.0 },
  ];

  const ktmDelivery = {
    region: 'KATHMANDU_VALLEY',
    baseWeightKg: 1.0,
    baseRateNpr: 150.0,
    additionalPerKgNpr: 80.0,
    internationalFreightPerKgNpr: 350.0,
  };

  const outsideDelivery = {
    region: 'OUTSIDE_VALLEY',
    baseWeightKg: 1.0,
    baseRateNpr: 250.0,
    additionalPerKgNpr: 120.0,
    internationalFreightPerKgNpr: 350.0,
  };

  const configPercentage = {
    advancePaymentType: 'PERCENTAGE',
    advancePaymentValue: 30.0,
    minimumOrderValueNpr: 800.0,
  };

  test('Correctly calculates base NPR with exchange rate 1.62', () => {
    const res = computePricing({ priceInr: 1000, weightKg: 0.5 }, 1.62, sampleTiers, ktmDelivery, configPercentage);
    assert.equal(res.baseNpr, 1620.0);
  });

  test('Matches tier 1 (<= 1000 INR) customs 10% and service fee 12%', () => {
    const res = computePricing({ priceInr: 1000, weightKg: 0.5 }, 1.62, sampleTiers, ktmDelivery, configPercentage);
    assert.equal(res.customsDutyPercent, 10.0);
    assert.equal(res.customsFeeNpr, 162.0); // 10% of 1620
    assert.equal(res.serviceChargePercent, 12.0);
    assert.equal(res.serviceFeeNpr, 194.4); // 12% of 1620
  });

  test('Matches tier 2 (1001 - 5000 INR) customs 12% and service fee 10%', () => {
    const res = computePricing({ priceInr: 2000, weightKg: 1.0 }, 1.62, sampleTiers, ktmDelivery, configPercentage);
    assert.equal(res.customsDutyPercent, 12.0);
    assert.equal(res.serviceChargePercent, 10.0);
    assert.equal(res.baseNpr, 3240.0);
    assert.equal(res.customsFeeNpr, 388.8);
    assert.equal(res.serviceFeeNpr, 324.0);
  });

  test('Calculates weight freight and extra local delivery charges for overweight items', () => {
    // 2.5 kg package in Outside Valley
    const res = computePricing({ priceInr: 3000, weightKg: 2.5 }, 1.62, sampleTiers, outsideDelivery, configPercentage);
    // Freight: 2.5 * 350 = 875 NPR
    assert.equal(res.internationalFreightNpr, 875.0);
    // Local: Base 250 + (2.5 - 1.0) * 120 = 250 + 180 = 430 NPR
    assert.equal(res.nepalDeliveryNpr, 430.0);
  });

  test('Advance payment (30%) and COD remaining balance sum to grand total', () => {
    const res = computePricing({ priceInr: 4000, weightKg: 1.2 }, 1.62, sampleTiers, ktmDelivery, configPercentage);
    assert.ok(res.advanceRequiredNpr > 0);
    assert.ok(res.codRemainingNpr > 0);
    // Sum of advance + COD equals grand total
    assert.equal(res.advanceRequiredNpr + res.codRemainingNpr, res.grandTotalNpr);
  });

  test('Calculates fixed advance payment correctly', () => {
    const configFixed = {
      advancePaymentType: 'FIXED',
      advancePaymentValue: 1000.0,
      minimumOrderValueNpr: 800.0,
    };
    const res = computePricing({ priceInr: 4000, weightKg: 1.0 }, 1.62, sampleTiers, ktmDelivery, configFixed);
    assert.equal(res.advanceRequiredNpr, 1000.0);
    assert.equal(res.codRemainingNpr, res.grandTotalNpr - 1000.0);
  });

  test('Flags order below minimum order threshold', () => {
    const res = computePricing({ priceInr: 100, weightKg: 0.1 }, 1.62, sampleTiers, ktmDelivery, configPercentage);
    assert.equal(res.isBelowMinimum, true);
  });
});
