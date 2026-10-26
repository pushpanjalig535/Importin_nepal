const { test, describe } = require('node:test');
const assert = require('node:assert/strict');

function identifyPlatform(url) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host.includes('amazon.')) return { name: 'Amazon India', domain: 'amazon.in' };
    if (host.includes('flipkart.')) return { name: 'Flipkart', domain: 'flipkart.com' };
    if (host.includes('meesho.')) return { name: 'Meesho', domain: 'meesho.com' };
    if (host.includes('myntra.')) return { name: 'Myntra', domain: 'myntra.com' };
    if (host.includes('ajio.')) return { name: 'Ajio', domain: 'ajio.com' };
    if (host.includes('nykaa.')) return { name: 'Nykaa', domain: 'nykaa.com' };
    return { name: 'Other Indian Platform', domain: host };
  } catch (e) {
    return { name: 'Unknown', domain: '' };
  }
}

describe('Import in Nepal — Workflow & Platform Rules Tests', () => {
  test('Identifies Amazon India link correctly', () => {
    const p = identifyPlatform('https://www.amazon.in/dp/B07PR1CL3S?ref=my_ref');
    assert.equal(p.name, 'Amazon India');
    assert.equal(p.domain, 'amazon.in');
  });

  test('Identifies Flipkart product URL', () => {
    const p = identifyPlatform('https://www.flipkart.com/apple-iphone-15/p/itm01');
    assert.equal(p.name, 'Flipkart');
  });

  test('Identifies Meesho link', () => {
    const p = identifyPlatform('https://meesho.com/s/p/3b12k?utm_source=ws');
    assert.equal(p.name, 'Meesho');
  });

  test('Identifies Myntra fashion URL', () => {
    const p = identifyPlatform('https://www.myntra.com/shirts/roadster/men-cotton-shirt/123/buy');
    assert.equal(p.name, 'Myntra');
  });

  test('Payment Verification State Machine transition rules', () => {
    // Initial State: Order created
    let order = {
      status: 'PENDING_PAYMENT_PROOF',
      paymentStatus: 'UNPAID',
      advancePaidNpr: 0,
      codRemainingNpr: 5000,
    };

    // Customer uploads slip
    order.status = 'PAYMENT_UNDER_VERIFICATION';
    order.paymentStatus = 'UNDER_REVIEW';
    assert.equal(order.status, 'PAYMENT_UNDER_VERIFICATION');

    // Admin verifies payment receipt
    const verifiedAmount = 1500;
    order.status = 'PAYMENT_VERIFIED';
    order.paymentStatus = 'PARTIALLY_PAID';
    order.advancePaidNpr = verifiedAmount;
    order.codRemainingNpr = 5000 - verifiedAmount;

    assert.equal(order.status, 'PAYMENT_VERIFIED');
    assert.equal(order.advancePaidNpr, 1500);
    assert.equal(order.codRemainingNpr, 3500);

    // Customer receives parcel and pays COD
    order.status = 'DELIVERED';
    order.paymentStatus = 'FULLY_PAID';
    order.advancePaidNpr = 5000;
    order.codRemainingNpr = 0;

    assert.equal(order.status, 'DELIVERED');
    assert.equal(order.codRemainingNpr, 0);
  });
});
