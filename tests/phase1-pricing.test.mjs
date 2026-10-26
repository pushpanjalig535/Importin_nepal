import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { calculateDeliveryFee, computePricing } from '../src/lib/pricing-core.ts';

const tiers = [{ minPriceInr: 0, maxPriceInr: 10000, customsDutyPercent: 10, serviceChargePercent: 10 }];
const config = { advancePaymentType: 'PERCENTAGE', advancePaymentValue: 30, minimumOrderValueNpr: 800 };

describe('Phase 1 production pricing module', () => {
  test('requires an explicit positive weight and preserves an explicit 0.5 kg weight', () => {
    assert.equal(computePricing({ priceInr: 1000 }, 1.62, tiers, null, config).isWeightMissing, true);
    const explicitHalfKg = computePricing({ priceInr: 1000, weightKg: 0.5 }, 1.62, tiers, null, config);
    assert.equal(explicitHalfKg.isWeightMissing, false);
    assert.equal(explicitHalfKg.deliveryChargeNpr, 200);
  });

  test('applies the approved delivery boundaries without cross-border freight', () => {
    assert.equal(calculateDeliveryFee(2).deliveryChargeNpr, 200);
    assert.equal(calculateDeliveryFee(2.01).deliveryChargeNpr, 500);
    assert.equal(calculateDeliveryFee(5).deliveryChargeNpr, 500);
    assert.equal(calculateDeliveryFee(5.01).requiresAdminConfig, true);
    assert.equal(calculateDeliveryFee(10, { baseRateNpr: 700, additionalPerKgNpr: 50 }).deliveryChargeNpr, 950);
    assert.equal(calculateDeliveryFee(10.01).isOversized, true);
    assert.equal(computePricing({ priceInr: 1000, weightKg: 2 }, 1.62, tiers, null, config).internationalFreightNpr, 0);
  });
});
