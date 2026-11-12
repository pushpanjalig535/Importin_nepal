/**
 * WhatsApp Click-to-Chat Integration for Import in Nepal
 * Generates formatted order summary messages containing original product URLs.
 */

export interface WhatsAppOrderProduct {
  productTitle: string;
  productUrl: string;
  platformName: string;
  quantity: number;
  unitPriceInr: number;
  totalPriceInr?: number;
  weightKg?: number;
}

export interface WhatsAppOrderDetails {
  orderNumber: string;
  orderDate: string; // e.g. "2026-11-11"
  orderTime: string; // e.g. "14:30"
  customerName: string;
  customerPhone: string;
  deliveryAddress: {
    streetAddress: string;
    municipalityWard: string;
    district: string;
    province: string;
    landmark?: string;
  };
  products: WhatsAppOrderProduct[];
  pricing: {
    totalProductPriceInr: number;
    estimatedTotalNpr: number;
    serviceChargeNpr: number;
    deliveryChargeNpr: number;
    advanceAmountNpr: number;
    remainingAmountNpr: number;
  };
  paymentMethod: string; // e.g. "eSewa QR", "Bank Payment", "COD"
  paymentStatus: string; // e.g. "Pending Verification", "Verified", "COD"
  transactionReference?: string;
}

/**
 * Normalizes WhatsApp destination phone number into international digits without leading + or dashes.
 * Initial default: +977-9820061630 -> 9779820061630
 */
export function getWhatsAppBusinessNumber(): string {
  const rawNumber = process.env.WHATSAPP_BUSINESS_NUMBER || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '+977-9820061630';
  // Strip non-digit characters
  const cleaned = rawNumber.replace(/\D/g, '');
  return cleaned || '9779820061630';
}

/**
 * Formats the exact order message according to business specification
 */
export function buildWhatsAppOrderMessage(data: WhatsAppOrderDetails): string {
  const addr = data.deliveryAddress;
  const fullAddress = [
    addr.streetAddress,
    addr.municipalityWard,
    addr.district,
    addr.landmark ? `(Landmark: ${addr.landmark})` : '',
  ]
    .filter(Boolean)
    .join(', ');

  // Format products section
  const productSections = data.products
    .map((p, index) => {
      const price = p.unitPriceInr || 0;
      const weightStr = p.weightKg !== undefined && p.weightKg !== null ? `${p.weightKg} kg` : 'N/A';
      return [
        `Product ${index + 1}:`,
        `Product Name: ${p.productTitle}`,
        `Platform: ${p.platformName || 'Indian Merchant'}`,
        `Product Link: ${p.productUrl || 'N/A'}`,
        `Quantity: ${p.quantity}`,
        `Price: ₹${price.toLocaleString()}`,
        `Weight: ${weightStr}`,
      ].join('\n');
    })
    .join('\n\n');

  const p = data.pricing;

  const lines = [
    'Hello Import in Nepal! I have placed an order through your website.',
    '',
    'ORDER DETAILS',
    '',
    `Order ID: ${data.orderNumber}`,
    `Date: ${data.orderDate}`,
    `Time: ${data.orderTime}`,
    '',
    'CUSTOMER DETAILS',
    '',
    `Name: ${data.customerName}`,
    `Phone: ${data.customerPhone}`,
    `Delivery Address: ${fullAddress}`,
    `City: ${addr.district}`,
    `Province: ${addr.province}`,
    '',
    'PRODUCT DETAILS',
    '',
    productSections,
    '',
    'PAYMENT DETAILS',
    '',
    `Product Total: ₹${p.totalProductPriceInr.toLocaleString()}`,
    `Estimated Total: NPR ${p.estimatedTotalNpr.toLocaleString()}`,
    `Service Charge: NPR ${p.serviceChargeNpr.toLocaleString()}`,
    `Delivery Charge: NPR ${p.deliveryChargeNpr.toLocaleString()}`,
    `Advance Amount: NPR ${p.advanceAmountNpr.toLocaleString()}`,
    `Remaining Amount: NPR ${p.remainingAmountNpr.toLocaleString()}`,
    '',
    `Payment Method: ${data.paymentMethod}`,
    `Payment Status: ${data.paymentStatus}`,
    data.transactionReference ? `Transaction Ref / UTR: ${data.transactionReference}` : '',
    '',
    '📎 PAYMENT RECEIPT PROOF:',
    'I am attaching my payment slip / receipt screenshot below directly in this chat.',
    '',
    'Please verify my order and confirm the next steps.',
  ].filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''));

  return lines.join('\n');
}

/**
 * Builds the official WhatsApp Click-to-Chat URL
 * https://wa.me/<number>?text=<urlencoded_message>
 */
export function buildWhatsAppChatUrl(data: WhatsAppOrderDetails, businessNumber?: string): string {
  const number = (businessNumber || getWhatsAppBusinessNumber()).replace(/\D/g, '');
  const message = buildWhatsAppOrderMessage(data);
  const encodedMessage = encodeURIComponent(message);
  return `https://wa.me/${number}?text=${encodedMessage}`;
}
