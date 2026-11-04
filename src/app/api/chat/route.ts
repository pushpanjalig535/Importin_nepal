import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthUser(req);
    const body = await req.json();
    const { message, orderIdReference } = body;

    if (!message || typeof message !== 'string') {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }

    const lower = message.toLowerCase().trim();

    // 1. Order Status Intent Check
    const orderMatch = message.match(/ION[-_ ]?\d{4}[-_ ]?\d{3,5}/i);
    const targetOrderNumber = orderMatch ? orderMatch[0].toUpperCase().replace(/[_ ]/g, '-') : orderIdReference;

    if (targetOrderNumber) {
      const order = await prisma.order.findFirst({
        where: {
          OR: [
            { orderNumber: targetOrderNumber },
            { id: targetOrderNumber },
          ],
        },
        include: {
          items: true,
          statusHistory: { orderBy: { createdAt: 'desc' }, take: 1 },
        },
      });

      if (!order) {
        return NextResponse.json({
          reply: `I searched our system for Order **${targetOrderNumber}**, but could not find a matching record. Please verify the order number on your confirmation receipt.`,
        });
      }

      // Privacy guard: If customer is logged in, verify ownership unless staff
      if (auth && auth.role === 'CUSTOMER' && order.customerId !== auth.id) {
        return NextResponse.json({
          reply: `For your security, order **${targetOrderNumber}** is associated with another account. Please log in with the account used to place the order.`,
        });
      }

      const latestNote = order.statusHistory[0]?.customerNote || 'In progress';
      const trackingMsg = order.nepalCourierTrackingCode
        ? `\n\n🚚 **Courier**: ${order.nepalCourierName || 'Nepal Courier'}\n📦 **Tracking Code**: \`${order.nepalCourierTrackingCode}\`${order.nepalCourierTrackingUrl ? `\n🔗 [Track Online](${order.nepalCourierTrackingUrl})` : ''}`
        : '';

      return NextResponse.json({
        reply: `Here is the current status for **${order.orderNumber}**:\n\n` +
          `• **Current Stage**: **${order.status.replace(/_/g, ' ')}**\n` +
          `• **Payment Status**: **${order.paymentStatus.replace(/_/g, ' ')}**\n` +
          `• **Advance Paid**: NPR ${order.advancePaidNpr.toLocaleString()} (Remaining COD: NPR ${order.codRemainingNpr.toLocaleString()})\n` +
          `• **Latest Update**: ${latestNote}` +
          trackingMsg +
          `\n\nIf you need further help with this shipment, our WhatsApp support is available at +977-9801234567.`,
        referencedOrder: {
          orderNumber: order.orderNumber,
          status: order.status,
          grandTotalNpr: order.grandTotalNpr,
          codRemainingNpr: order.codRemainingNpr,
        },
      });
    }

    // 2. Exchange Rate Query
    if (lower.includes('exchange rate') || lower.includes('inr to npr') || lower.includes('rate today')) {
      const rateRecord = await prisma.exchangeRate.findFirst({ orderBy: { createdAt: 'desc' } });
      const rate = rateRecord ? rateRecord.rate : 1.62;
      return NextResponse.json({
        reply: `Our current operational exchange rate is **₹1 INR = NPR ${rate}**.\n\nThis transparent rate includes foreign currency settlement and cross-border bank handling fees with zero hidden markups.`,
      });
    }

    // 3. Payment Instructions / eSewa
    if (lower.includes('esewa') || lower.includes('payment') || lower.includes('qr') || lower.includes('bank') || lower.includes('how to pay')) {
      const config = await prisma.businessSetting.findUnique({ where: { id: 'global_config' } });
      const advanceVal = config?.advancePaymentType === 'PERCENTAGE' ? `${config.advancePaymentValue}%` : `NPR ${config?.advancePaymentValue}`;

      return NextResponse.json({
        reply: `💳 **Payment Process**:\n\n` +
          `1. When placing an order, you only need to pay an advance of **${advanceVal}**.\n` +
          `2. You can pay via **eSewa QR** (eSewa ID: \`${config?.esewaId || '9801234567'}\`) or direct **Bank Transfer** to ${config?.bankName || 'Nabil Bank'}.\n` +
          `3. After payment, upload your transaction slip / screenshot and reference code on your order page.\n` +
          `4. The remaining balance is paid conveniently via **Cash on Delivery (COD)** when your package arrives at your doorstep in Nepal!`,
      });
    }

    // 4. Delivery Times / How long does it take
    if (lower.includes('delivery') || lower.includes('how long') || lower.includes('time') || lower.includes('duration') || lower.includes('when')) {
      return NextResponse.json({
        reply: `⏱️ **Delivery Timelines**:\n\n` +
          `• **Merchant Dispatch in India**: 2–4 business days to our border warehouse.\n` +
          `• **Customs Clearance & Kathmandu Hub**: 2–3 business days.\n` +
          `• **Final Doorstep Delivery in Nepal**: 1–2 days inside Kathmandu Valley, 2–4 days for other districts.\n\n` +
          `Overall transit typically takes **6 to 10 working days** from the date payment is verified.`,
      });
    }

    // 5. Restricted Products
    if (lower.includes('restricted') || lower.includes('prohibited') || lower.includes('cannot buy') || lower.includes('allowed') || lower.includes('drone') || lower.includes('gold')) {
      const rules = await prisma.restrictedProductRule.findMany({ where: { isActive: true } });
      const itemsList = rules.map(r => `• **${r.patternValue.toUpperCase()}** (${r.action}): ${r.reason}`).join('\n');

      return NextResponse.json({
        reply: `⚠️ **Prohibited & Restricted Items**:\n\nUnder Nepal Customs and air freight regulations, the following items have restrictions:\n\n${itemsList}\n\nIf you are unsure about a specific link, paste it in the import bar and our system will flag any potential compliance notices.`,
      });
    }

    // 6. How it works
    if (lower.includes('how it works') || lower.includes('what is import in nepal') || lower.includes('help')) {
      return NextResponse.json({
        reply: `🇳🇵 **How Import in Nepal Works**:\n\n` +
          `1. **Find any product** on Amazon India, Flipkart, Meesho, Myntra, or Ajio.\n` +
          `2. **Paste the link** into our search bar to get an instant, transparent quote in Nepalese Rupees (NPR).\n` +
          `3. **Pay a small advance** using eSewa or Bank Transfer and upload the slip.\n` +
          `4. **We buy the product**, clear customs, and ship it to your home in Nepal.\n` +
          `5. **Pay the remaining balance** via Cash on Delivery (COD) upon receiving your parcel!`,
      });
    }

    // Default Fallback
    return NextResponse.json({
      reply: `Hello! I am your **Import in Nepal** Virtual Assistant. I can help you with:\n\n` +
        `• **Order Tracking**: Ask *"Where is my order ION-2026-00101?"*\n` +
        `• **Pricing & Rates**: Ask *"What is today's exchange rate?"*\n` +
        `• **Payment**: Ask *"How do I pay with eSewa or bank transfer?"*\n` +
        `• **Delivery**: Ask *"How long does delivery to Nepal take?"*\n` +
        `• **Customs**: Ask *"What products are restricted?"*\n\n` +
        `How may I assist you today?`,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Chat service error' },
      { status: 500 }
    );
  }
}
