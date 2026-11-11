const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { buildWhatsAppOrderMessage, buildWhatsAppChatUrl, getWhatsAppBusinessNumber } = require('../src/lib/whatsapp.ts');

describe('WhatsApp Integration & Order Message Formatting Suite', () => {
  const sampleOrder = {
    orderNumber: 'ION-2026-00105',
    orderDate: '2026-11-11',
    orderTime: '15:30',
    customerName: 'Samip Shrestha',
    customerPhone: '+977-9851144990',
    deliveryAddress: {
      streetAddress: 'Baluwatar Road, House 12',
      municipalityWard: 'Kathmandu Metro - Ward 4',
      district: 'Kathmandu',
      province: 'Bagmati',
      landmark: 'Near Russian Embassy',
    },
    products: [
      {
        productTitle: 'boAt Rockerz 450 Bluetooth On Ear Headphones with Mic',
        productUrl: 'https://www.amazon.in/dp/B07PR1CL3S',
        platformName: 'Amazon India',
        quantity: 2,
        unitPriceInr: 1499,
        totalPriceInr: 2998,
        weightKg: 0.5,
      },
      {
        productTitle: 'Wildcraft Casual Waterproof Backpack 30L',
        productUrl: 'https://www.flipkart.com/wildcraft-backpack/p/itm12345',
        platformName: 'Flipkart',
        quantity: 1,
        unitPriceInr: 1200,
        totalPriceInr: 1200,
        weightKg: 0.8,
      },
    ],
    pricing: {
      totalProductPriceInr: 4198,
      estimatedTotalNpr: 8850,
      serviceChargeNpr: 1062,
      deliveryChargeNpr: 200,
      advanceAmountNpr: 2655,
      remainingAmountNpr: 6195,
    },
    paymentMethod: 'eSewa QR / Bank Payment',
    paymentStatus: 'Pending Verification',
  };

  test('1. Configurable business WhatsApp number defaults correctly', () => {
    const num = getWhatsAppBusinessNumber();
    assert.ok(num.length >= 10);
    assert.equal(num.startsWith('977'), true);
  });

  test('2. Order message includes full header, customer details, and timestamps', () => {
    const msg = buildWhatsAppOrderMessage(sampleOrder);
    assert.ok(msg.includes('Hello Import in Nepal! I have placed an order through your website.'));
    assert.ok(msg.includes('Order ID: ION-2026-00105'));
    assert.ok(msg.includes('Date: 2026-11-11'));
    assert.ok(msg.includes('Time: 15:30'));
    assert.ok(msg.includes('Name: Samip Shrestha'));
    assert.ok(msg.includes('Phone: +977-9851144990'));
    assert.ok(msg.includes('City: Kathmandu'));
    assert.ok(msg.includes('Province: Bagmati'));
  });

  test('3. Every product includes its own separate block with complete clickable original URL', () => {
    const msg = buildWhatsAppOrderMessage(sampleOrder);

    // Product 1
    assert.ok(msg.includes('Product 1:'));
    assert.ok(msg.includes('Product Name: boAt Rockerz 450 Bluetooth On Ear Headphones with Mic'));
    assert.ok(msg.includes('Platform: Amazon India'));
    assert.ok(msg.includes('Product Link: https://www.amazon.in/dp/B07PR1CL3S'));
    assert.ok(msg.includes('Quantity: 2'));
    assert.ok(msg.includes('Price: ₹1,499'));
    assert.ok(msg.includes('Weight: 0.5 kg'));

    // Product 2
    assert.ok(msg.includes('Product 2:'));
    assert.ok(msg.includes('Product Name: Wildcraft Casual Waterproof Backpack 30L'));
    assert.ok(msg.includes('Platform: Flipkart'));
    assert.ok(msg.includes('Product Link: https://www.flipkart.com/wildcraft-backpack/p/itm12345'));
    assert.ok(msg.includes('Quantity: 1'));
    assert.ok(msg.includes('Price: ₹1,200'));
    assert.ok(msg.includes('Weight: 0.8 kg'));
  });

  test('4. Message contains complete itemized payment and advance breakdown', () => {
    const msg = buildWhatsAppOrderMessage(sampleOrder);
    assert.ok(msg.includes('PAYMENT DETAILS'));
    assert.ok(msg.includes('Product Total: ₹4,198'));
    assert.ok(msg.includes('Estimated Total: NPR 8,850'));
    assert.ok(msg.includes('Service Charge: NPR 1,062'));
    assert.ok(msg.includes('Delivery Charge: NPR 200'));
    assert.ok(msg.includes('Advance Amount: NPR 2,655'));
    assert.ok(msg.includes('Remaining Amount: NPR 6,195'));
    assert.ok(msg.includes('Payment Method: eSewa QR / Bank Payment'));
    assert.ok(msg.includes('Payment Status: Pending Verification'));
  });

  test('5. WhatsApp Click-to-Chat URL is correctly formed and URL encoded', () => {
    const url = buildWhatsAppChatUrl(sampleOrder, '9779820061630');
    assert.ok(url.startsWith('https://wa.me/9779820061630?text='));
    // Ensure product URL is present inside the encoded text
    const encodedPart = url.split('?text=')[1];
    const decodedMsg = decodeURIComponent(encodedPart);
    assert.equal(decodedMsg, buildWhatsAppOrderMessage(sampleOrder));
    assert.ok(decodedMsg.includes('https://www.amazon.in/dp/B07PR1CL3S'));
    assert.ok(decodedMsg.includes('https://www.flipkart.com/wildcraft-backpack/p/itm12345'));
  });
});
