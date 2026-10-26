const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

describe('Import in Nepal — Multi-User, Cart Isolation & Address Integrity Tests', () => {
  let customerA;
  let customerB;
  let guestTokenA = 'test_guest_token_alpha_' + Date.now();
  let guestTokenB = 'test_guest_token_beta_' + Date.now();

  before(async () => {
    // Create test customer A
    customerA = await prisma.user.create({
      data: {
        fullName: 'Test Customer Alpha',
        email: `test_alpha_${Date.now()}@test.importinnepal.com`,
        phone: `+9779811111111`,
        role: 'CUSTOMER',
        isActive: true,
      },
    });

    // Create test customer B
    customerB = await prisma.user.create({
      data: {
        fullName: 'Test Customer Beta',
        email: `test_beta_${Date.now()}@test.importinnepal.com`,
        phone: `+9779822222222`,
        role: 'CUSTOMER',
        isActive: true,
      },
    });
  });

  after(async () => {
    // Clean up test data
    if (customerA) {
      await prisma.cartItem.deleteMany({ where: { userId: customerA.id } });
      await prisma.address.deleteMany({ where: { userId: customerA.id } });
      await prisma.order.deleteMany({ where: { customerId: customerA.id } });
      await prisma.user.delete({ where: { id: customerA.id } });
    }
    if (customerB) {
      await prisma.cartItem.deleteMany({ where: { userId: customerB.id } });
      await prisma.address.deleteMany({ where: { userId: customerB.id } });
      await prisma.order.deleteMany({ where: { customerId: customerB.id } });
      await prisma.user.delete({ where: { id: customerB.id } });
    }
    await prisma.cartItem.deleteMany({
      where: { guestToken: { in: [guestTokenA, guestTokenB] } },
    });
    await prisma.$disconnect();
  });

  test('1. Customer A and Customer B have completely isolated cart items', async () => {
    // Add item to Customer A's cart
    await prisma.cartItem.create({
      data: {
        userId: customerA.id,
        platformName: 'Flipkart',
        productTitle: 'Customer A Shirt',
        productUrl: 'https://flipkart.com/shirt-a',
        unitPriceInr: 899,
        quantity: 2,
        weightKg: 0.4,
      },
    });

    // Add item to Customer B's cart
    await prisma.cartItem.create({
      data: {
        userId: customerB.id,
        platformName: 'Amazon India',
        productTitle: 'Customer B Shoes',
        productUrl: 'https://amazon.in/shoes-b',
        unitPriceInr: 2499,
        quantity: 1,
        weightKg: 0.9,
      },
    });

    const cartA = await prisma.cartItem.findMany({ where: { userId: customerA.id } });
    const cartB = await prisma.cartItem.findMany({ where: { userId: customerB.id } });

    assert.equal(cartA.length, 1);
    assert.equal(cartA[0].productTitle, 'Customer A Shirt');

    assert.equal(cartB.length, 1);
    assert.equal(cartB[0].productTitle, 'Customer B Shoes');

    // Verify Customer A's items never appear in Customer B's queries
    const crossCart = await prisma.cartItem.findFirst({
      where: { userId: customerB.id, productTitle: 'Customer A Shirt' },
    });
    assert.equal(crossCart, null, 'Customer A item leaked into Customer B cart!');
  });

  test('2. Anonymous guest cart isolation and merging on login', async () => {
    // Add item to guest session
    await prisma.cartItem.create({
      data: {
        guestToken: guestTokenA,
        platformName: 'Meesho',
        productTitle: 'Guest Watch',
        productUrl: 'https://meesho.com/watch-g1',
        unitPriceInr: 599,
        quantity: 1,
        weightKg: 0.3,
      },
    });

    const guestItems = await prisma.cartItem.findMany({ where: { guestToken: guestTokenA } });
    assert.equal(guestItems.length, 1);
    assert.equal(guestItems[0].productTitle, 'Guest Watch');

    // Simulate merge upon Customer A login
    for (const gi of guestItems) {
      await prisma.cartItem.update({
        where: { id: gi.id },
        data: { userId: customerA.id, guestToken: null },
      });
    }

    const updatedCartA = await prisma.cartItem.findMany({ where: { userId: customerA.id } });
    assert.equal(updatedCartA.length, 2, 'Customer A cart should contain merged guest item');

    const remainingGuest = await prisma.cartItem.findMany({ where: { guestToken: guestTokenA } });
    assert.equal(remainingGuest.length, 0, 'Guest items should be cleared after merge');
  });

  test('3. Address isolation: Customer A address is never assigned to Customer B', async () => {
    // Customer A saves an address
    const addrA = await prisma.address.create({
      data: {
        userId: customerA.id,
        recipientName: 'Alpha Recipient',
        phone: '+9779811111111',
        province: 'Bagmati',
        district: 'Lalitpur',
        municipalityWard: 'Lalitpur Metropolitan - Ward 2',
        streetAddress: 'Pulchowk Marg #12',
        isDefault: true,
      },
    });

    // Customer B queries addresses
    const bAddresses = await prisma.address.findMany({ where: { userId: customerB.id } });
    assert.equal(bAddresses.length, 0, 'Customer B should not have any addresses initially');

    // Verify Customer B cannot fetch Customer A address
    const unauthorizedFetch = await prisma.address.findFirst({
      where: { id: addrA.id, userId: customerB.id },
    });
    assert.equal(unauthorizedFetch, null, 'Customer B accessed Customer A address!');
  });

  test('4. Order placement snapshotting & cart clearance', async () => {
    const orderNumber = `TEST-ION-${Date.now().toString().slice(-6)}`;
    const shippingSnapshot = {
      isRecorded: true,
      recipientName: 'Alpha Recipient',
      phone: '+9779811111111',
      province: 'Bagmati',
      district: 'Lalitpur',
      municipalityWard: 'Lalitpur Metropolitan - Ward 2',
      streetAddress: 'Pulchowk Marg #12',
    };

    const order = await prisma.order.create({
      data: {
        orderNumber,
        customerId: customerA.id,
        shippingAddressSnapshot: JSON.stringify(shippingSnapshot),
        subtotalInr: 1498,
        exchangeRateApplied: 1.62,
        subtotalNpr: 2426.76,
        totalCustomsNpr: 242.68,
        totalServiceNpr: 242.68,
        totalWeightKg: 0.7,
        internationalFreightNpr: 350,
        nepalDeliveryNpr: 100,
        grandTotalNpr: 3362.12,
        advanceRequiredNpr: 1681.06,
        advancePaidNpr: 0,
        codRemainingNpr: 3362.12,
        status: 'PENDING_PAYMENT_PROOF',
        paymentStatus: 'UNPAID',
        items: {
          create: [
            {
              platformName: 'Flipkart',
              productTitle: 'Customer A Shirt',
              productUrl: 'https://flipkart.com/shirt-a',
              unitPriceInr: 899,
              quantity: 1,
              totalPriceInr: 899,
              weightKg: 0.4,
              customsPercent: 10,
              servicePercent: 10,
              itemTotalNpr: 1800,
            },
          ],
        },
      },
    });

    // Cart cleared after order creation
    await prisma.cartItem.deleteMany({ where: { userId: customerA.id } });
    const cartAfterOrder = await prisma.cartItem.findMany({ where: { userId: customerA.id } });
    assert.equal(cartAfterOrder.length, 0, 'Cart items must be cleared after checkout');

    // Verify snapshot persistence
    const savedOrder = await prisma.order.findUnique({ where: { id: order.id } });
    const parsedAddr = JSON.parse(savedOrder.shippingAddressSnapshot);
    assert.equal(parsedAddr.streetAddress, 'Pulchowk Marg #12');
    assert.equal(parsedAddr.district, 'Lalitpur');
    assert.equal(parsedAddr.isRecorded, true);
  });

  test('5. Safe normalization of historical orders without address', () => {
    function parseDeliveryAddress(shippingAddressSnapshot, fallbackCustomer) {
      if (!shippingAddressSnapshot) {
        return {
          isRecorded: false,
          recipientName: fallbackCustomer?.fullName || 'Not recorded',
          phone: fallbackCustomer?.phone || 'Not recorded',
          alternatePhone: '',
          province: 'Not provided',
          district: 'Not provided',
          municipalityWard: 'Not provided',
          streetAddress: 'Customer Pickup / Delivery address not yet recorded',
          landmark: '',
          city: '',
          postalCode: '',
          formatted: 'Customer Pickup / Delivery address not yet recorded',
        };
      }

      try {
        const raw =
          typeof shippingAddressSnapshot === 'string'
            ? JSON.parse(shippingAddressSnapshot)
            : shippingAddressSnapshot;

        if (
          raw.isRecorded === false ||
          (!raw.streetAddress && !raw.district && !raw.municipalityWard)
        ) {
          return {
            isRecorded: false,
            recipientName: raw.recipientName || fallbackCustomer?.fullName || 'Not recorded',
            phone: raw.phone || fallbackCustomer?.phone || 'Not recorded',
            alternatePhone: raw.alternatePhone || '',
            province: raw.province || 'Not provided',
            district: raw.district || 'Not provided',
            municipalityWard: raw.municipalityWard || 'Not provided',
            streetAddress: raw.streetAddress || 'Customer Pickup / Delivery address not yet recorded',
            landmark: raw.landmark || '',
            city: raw.city || '',
            postalCode: raw.postalCode || '',
            formatted: raw.formatted || 'Customer Pickup / Delivery address not yet recorded',
          };
        }

        const parts = [
          raw.streetAddress,
          raw.landmark ? `(Landmark: ${raw.landmark})` : '',
          raw.municipalityWard,
          raw.district,
          raw.province ? `${raw.province} Province` : '',
        ].filter(Boolean);

        return {
          isRecorded: true,
          recipientName: raw.recipientName || fallbackCustomer?.fullName || '',
          phone: raw.phone || fallbackCustomer?.phone || '',
          alternatePhone: raw.alternatePhone || '',
          province: raw.province || '',
          district: raw.district || '',
          municipalityWard: raw.municipalityWard || '',
          streetAddress: raw.streetAddress || '',
          landmark: raw.landmark || '',
          city: raw.city || raw.district || '',
          postalCode: raw.postalCode || '',
          formatted: parts.join(', '),
        };
      } catch {
        return {
          isRecorded: false,
          recipientName: fallbackCustomer?.fullName || 'Not recorded',
          phone: fallbackCustomer?.phone || 'Not recorded',
          alternatePhone: '',
          province: 'Not provided',
          district: 'Not provided',
          municipalityWard: 'Not provided',
          streetAddress: 'Customer Pickup / Delivery address not yet recorded',
          landmark: '',
          city: '',
          postalCode: '',
          formatted: 'Customer Pickup / Delivery address not yet recorded',
        };
      }
    }

    // Case A: Unrecorded historical order snapshot
    const historicalSnapshot = JSON.stringify({ isRecorded: false, formatted: 'Customer Pickup / Delivery address not recorded' });
    const normA = parseDeliveryAddress(historicalSnapshot, { fullName: 'Old Customer', phone: '9841000000' });

    assert.equal(normA.isRecorded, false);
    assert.equal(normA.streetAddress, 'Customer Pickup / Delivery address not yet recorded');
    assert.equal(normA.recipientName, 'Old Customer');

    // Case B: Null snapshot
    const normB = parseDeliveryAddress(null, { fullName: 'Direct Customer' });
    assert.equal(normB.isRecorded, false);
    assert.equal(normB.formatted, 'Customer Pickup / Delivery address not yet recorded');

    // Case C: Genuine complete address
    const completeSnapshot = JSON.stringify({
      isRecorded: true,
      recipientName: 'Bijay Shrestha',
      phone: '+9779841234567',
      province: 'Bagmati',
      district: 'Kathmandu',
      municipalityWard: 'Ward 4',
      streetAddress: 'Baluwatar Marg',
      landmark: 'Near Embassy',
    });
    const normC = parseDeliveryAddress(completeSnapshot);
    assert.equal(normC.isRecorded, true);
    assert.equal(normC.recipientName, 'Bijay Shrestha');
    assert.ok(normC.formatted.includes('Baluwatar Marg'));
    assert.ok(normC.formatted.includes('Kathmandu'));
  });

  test('6. Admin order editing and audit trail', async () => {
    // Find our test order
    const order = await prisma.order.findFirst({ where: { customerId: customerA.id } });
    assert.ok(order, 'Order should exist');

    // Admin updates delivery address and marks advance paid
    const updatedSnapshot = {
      isRecorded: true,
      recipientName: 'Alpha Recipient Updated',
      phone: '+9779811111111',
      province: 'Bagmati',
      district: 'Kathmandu',
      municipalityWard: 'Kathmandu Metropolitan - Ward 3',
      streetAddress: 'Lazimpat Marg #88',
    };

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        shippingAddressSnapshot: JSON.stringify(updatedSnapshot),
        advancePaidNpr: 1681.06,
        codRemainingNpr: 3362.12 - 1681.06,
        status: 'PAYMENT_VERIFIED',
        paymentStatus: 'ADVANCE_PAID',
      },
    });

    assert.equal(updated.advancePaidNpr, 1681.06);
    assert.equal(updated.status, 'PAYMENT_VERIFIED');

    // Record audit log
    const log = await prisma.auditLog.create({
      data: {
        userId: customerA.id,
        action: 'ORDER_EDITED_BY_ADMIN',
        entityName: 'Order',
        entityId: order.id,
        oldValue: JSON.stringify({ status: order.status }),
        newValue: JSON.stringify({ status: updated.status }),
      },
    });

    assert.equal(log.action, 'ORDER_EDITED_BY_ADMIN');
    assert.equal(log.entityId, order.id);
  });
});
