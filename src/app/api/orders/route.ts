import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, isStaffUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { calculateLiveQuote } from '@/lib/pricing';
import { notifyAdminNewOrder } from '@/lib/notifications';
import { parseDeliveryAddress } from '@/lib/order-utils';
import { syncOrderToSheet, syncCustomerToSheet } from '@/lib/google-sheets';
import { buildWhatsAppChatUrl } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthUser(req);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const search = searchParams.get('search');

    const where: any = {};

    // Customer only sees their orders, staff sees all
    if (!isStaffUser(auth)) {
      where.customerId = auth.id;
    }

    if (status && status !== 'ALL') {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { orderNumber: { contains: search } },
        { customerNotes: { contains: search } },
        { indianMerchantOrderId: { contains: search } },
        { nepalCourierTrackingCode: { contains: search } },
      ];
    }

    const orders = await prisma.order.findMany({
      where,
      include: {
        customer: {
          select: { id: true, fullName: true, email: true, phone: true, isPhoneVerified: true },
        },
        items: true,
        paymentProofs: {
          orderBy: { createdAt: 'desc' },
        },
        statusHistory: {
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const ordersWithDelivery = orders.map((o) => ({
      ...o,
      deliveryAddress: parseDeliveryAddress(o.shippingAddressSnapshot, o.customer),
    }));

    return NextResponse.json({ orders: ordersWithDelivery });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to fetch orders' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthUser(req);
    if (!auth) {
      return NextResponse.json({ error: 'Please login or register to place an order' }, { status: 401 });
    }

    const body = await req.json();
    const { items, shippingAddress, customerNotes, region, idempotencyKey } = body;

    // Idempotency: if key provided and a recent order exists for this user+key, return it instead of creating a duplicate
    if (idempotencyKey && typeof idempotencyKey === 'string') {
      const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
      const existingOrder = await prisma.order.findFirst({
        where: {
          customerId: auth.id,
          idempotencyKey,
          createdAt: { gte: tenMinutesAgo },
        },
        include: { items: true },
      });
      if (existingOrder) {
        return NextResponse.json({
          orderNumber: existingOrder.orderNumber,
          orderId: existingOrder.id,
          message: 'Order already created (idempotent response)',
        });
      }
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'Order must contain at least one item' }, { status: 400 });
    }

    if (!shippingAddress || !shippingAddress.recipientName || !shippingAddress.phone || !shippingAddress.district) {
      return NextResponse.json({ error: 'Complete shipping address is required' }, { status: 400 });
    }

    // Verify weight is provided for all items - do not assume unknown weights
    for (const item of items) {
      const w = Number(item.weightKg);
      if (item.weightKg === undefined || item.weightKg === null || isNaN(w) || w <= 0) {
        return NextResponse.json(
          { error: `Weight is required for "${item.productTitle || 'item'}". Please provide a valid weight in kg.` },
          { status: 400 }
        );
      }
    }

    // 1. Calculate server-side verified pricing for all items
    let subtotalInr = 0;
    let totalCustomsNpr = 0;
    let totalServiceNpr = 0;
    let totalWeightKg = 0;
    let grandTotalNpr = 0;
    let advanceRequiredNpr = 0;
    let exchangeRateApplied = 1.62;

    const processedItems: any[] = [];

    for (const item of items) {
      const itemWeight = Number(item.weightKg);
      const quote = await calculateLiveQuote({
        priceInr: Number(item.unitPriceInr),
        weightKg: itemWeight,
        region: region === 'OUTSIDE_VALLEY' ? 'OUTSIDE_VALLEY' : 'KATHMANDU_VALLEY',
        quantity: Number(item.quantity || 1),
      });

      exchangeRateApplied = quote.exchangeRate;
      subtotalInr += quote.totalInr;
      totalCustomsNpr += quote.customsFeeNpr;
      totalServiceNpr += quote.serviceFeeNpr;
      totalWeightKg += quote.weightKg;

      processedItems.push({
        platformName: item.platformName || 'Indian Merchant',
        productTitle: item.productTitle,
        productUrl: item.productUrl || '',
        productImageUrl: item.productImageUrl || '',
        variantNotes: item.variantNotes || '',
        unitPriceInr: quote.priceInr,
        quantity: quote.quantity,
        totalPriceInr: quote.totalInr,
        weightKg: quote.weightKg,
        customsPercent: quote.customsDutyPercent,
        servicePercent: quote.serviceChargePercent,
        itemTotalNpr: Math.round((quote.baseNpr + quote.customsFeeNpr + quote.serviceFeeNpr) * 100) / 100,
      });
    }

    // Enforce maximum accepted weight limit: 10 kg
    if (totalWeightKg > 10.0) {
      return NextResponse.json(
        { error: 'Sorry, we currently accept orders weighing up to 10 kg only.' },
        { status: 400 }
      );
    }

    // Single aggregated order pricing calculation
    const aggregatedQuote = await calculateLiveQuote({
      priceInr: subtotalInr,
      weightKg: totalWeightKg,
      region: region === 'OUTSIDE_VALLEY' ? 'OUTSIDE_VALLEY' : 'KATHMANDU_VALLEY',
      quantity: 1,
    });

    if (aggregatedQuote.isOversized || totalWeightKg > 10.0) {
      return NextResponse.json(
        { error: 'Sorry, we currently accept orders weighing up to 10 kg only.' },
        { status: 400 }
      );
    }

    if (aggregatedQuote.requiresAdminDeliveryConfig) {
      return NextResponse.json(
        { error: 'Delivery pricing for orders between 5 kg and 10 kg has not been configured. Please contact administrator to configure pricing before placing order.' },
        { status: 400 }
      );
    }

    grandTotalNpr = aggregatedQuote.grandTotalNpr;
    advanceRequiredNpr = aggregatedQuote.advanceRequiredNpr;
    const codRemainingNpr = grandTotalNpr - 0; // unpaid initially

    // Check minimum order value
    if (aggregatedQuote.isBelowMinimum) {
      return NextResponse.json(
        { error: `Order total must be at least NPR ${aggregatedQuote.minimumOrderValueNpr.toLocaleString()}` },
        { status: 400 }
      );
    }

    // 2. Generate unique order number (collision-resistant with retry)
    const generateOrderNumber = () => {
      const year = new Date().getFullYear();
      const rand = Math.random().toString(36).substring(2, 7).toUpperCase(); // 5 alphanumeric chars
      return `ION-${year}-${rand}`;
    };

    let orderNumber = generateOrderNumber();
    let attempts = 0;
    while (attempts < 5) {
      const existing = await prisma.order.findUnique({ where: { orderNumber }, select: { id: true } });
      if (!existing) break;
      orderNumber = generateOrderNumber();
      attempts++;
    }

    // 3. Save Order & Address (with P2002 retry in case of race condition)
    let order: any = null;
    for (let createAttempt = 0; createAttempt < 5; createAttempt++) {
      try {
        order = await prisma.order.create({
          data: {
            orderNumber,
            customerId: auth.id,
            idempotencyKey: idempotencyKey || null,
            shippingAddressSnapshot: JSON.stringify(shippingAddress),
            subtotalInr,
            exchangeRateApplied,
            subtotalNpr: aggregatedQuote.baseNpr,
            totalCustomsNpr: aggregatedQuote.customsFeeNpr,
            totalServiceNpr: aggregatedQuote.serviceFeeNpr,
            totalWeightKg,
            internationalFreightNpr: aggregatedQuote.internationalFreightNpr,
            nepalDeliveryNpr: aggregatedQuote.nepalDeliveryNpr,
            grandTotalNpr,
            advanceRequiredNpr,
            advancePaidNpr: 0.0,
            codRemainingNpr,
            status: 'PENDING_PAYMENT_PROOF',
            paymentStatus: 'UNPAID',
            customerNotes: customerNotes || '',
            items: {
              create: processedItems,
            },
            statusHistory: {
              create: [
                {
                  toStatus: 'PENDING_PAYMENT_PROOF',
                  customerNote: 'Order created. Please submit advance payment proof via eSewa QR or Bank Transfer.',
                },
              ],
            },
          },
          include: {
            items: true,
          },
        });
        break; // success — exit retry loop
      } catch (createErr: any) {
        if (createErr?.code === 'P2002' && createErr?.meta?.target?.includes('orderNumber')) {
          // Race condition: another concurrent request used this order number — regenerate and retry
          orderNumber = generateOrderNumber();
        } else {
          throw createErr;
        }
      }
    }
    if (!order) {
      return NextResponse.json({ error: 'Failed to generate a unique order number. Please try again.' }, { status: 500 });
    }

    // 4. Trigger in-app notification & admin email dispatch (Backend triggered, idempotent)
    await notifyAdminNewOrder({
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerName: shippingAddress.recipientName || auth.fullName,
      customerPhone: shippingAddress.phone,
      customerEmail: auth.email,
      grandTotalNpr: order.grandTotalNpr,
      paymentMethod: 'eSewa QR / Bank Transfer',
      paymentStatus: order.paymentStatus,
      itemCount: order.items.length,
    });

    // 5. Clean up customer's server-persisted cart items after successful order creation
    await prisma.cartItem.deleteMany({
      where: { userId: auth.id },
    });

    // 6. Save customer address if first order or explicitly requested
    try {
      const existingAddressCount = await prisma.address.count({ where: { userId: auth.id } });
      if (existingAddressCount === 0 || body.saveAddress) {
        await prisma.address.create({
          data: {
            userId: auth.id,
            recipientName: shippingAddress.recipientName,
            phone: shippingAddress.phone,
            alternatePhone: shippingAddress.alternatePhone || '',
            province: shippingAddress.province,
            district: shippingAddress.district,
            municipalityWard: shippingAddress.municipalityWard,
            landmark: shippingAddress.landmark || '',
            streetAddress: shippingAddress.streetAddress,
            isDefault: existingAddressCount === 0,
          },
        });
      }
    } catch (addrErr) {
      console.warn('[Address] Failed to save address preference:', addrErr);
    }

    // 7. Synchronize Order and individual Order_Items into Google Sheets Database
    try {
      await syncOrderToSheet({
        order: {
          id: order.id,
          orderNumber: order.orderNumber,
          customerId: auth.id,
          subtotalInr: order.subtotalInr,
          grandTotalNpr: order.grandTotalNpr,
          totalWeightKg: order.totalWeightKg,
          totalServiceNpr: order.totalServiceNpr,
          nepalDeliveryNpr: order.nepalDeliveryNpr,
          advanceRequiredNpr: order.advanceRequiredNpr,
          codRemainingNpr: order.codRemainingNpr,
          paymentStatus: order.paymentStatus,
          status: order.status,
          createdAt: order.createdAt,
        },
        customer: {
          fullName: shippingAddress.recipientName || auth.fullName,
          phone: shippingAddress.phone || (auth as any).phone || '',
        },
        shippingAddress: {
          recipientName: shippingAddress.recipientName,
          phone: shippingAddress.phone,
          streetAddress: shippingAddress.streetAddress,
          municipalityWard: shippingAddress.municipalityWard,
          district: shippingAddress.district,
          province: shippingAddress.province,
          landmark: shippingAddress.landmark,
        },
        items: order.items.map((it: any) => ({
          id: it.id,
          productTitle: it.productTitle,
          productUrl: it.productUrl,
          platformName: it.platformName,
          unitPriceInr: it.unitPriceInr,
          quantity: it.quantity,
          weightKg: it.weightKg,
          totalPriceInr: it.totalPriceInr,
          itemTotalNpr: it.itemTotalNpr,
        })),
        paymentMethod: 'eSewa QR / Bank Payment',
        whatsAppStatus: 'Pending Customer Send',
      });
    } catch (sheetErr) {
      console.warn('[GoogleSheets] Background sync error:', sheetErr);
    }

    // 8. Generate WhatsApp Click-to-Chat URL
    const createdDate = new Date(order.createdAt);
    const dateStr = createdDate.toISOString().split('T')[0];
    const timeStr = createdDate.toTimeString().split(' ')[0].slice(0, 5);

    const whatsAppUrl = buildWhatsAppChatUrl({
      orderNumber: order.orderNumber,
      orderDate: dateStr,
      orderTime: timeStr,
      customerName: shippingAddress.recipientName || auth.fullName,
      customerPhone: shippingAddress.phone,
      deliveryAddress: {
        streetAddress: shippingAddress.streetAddress,
        municipalityWard: shippingAddress.municipalityWard,
        district: shippingAddress.district,
        province: shippingAddress.province,
        landmark: shippingAddress.landmark,
      },
      products: order.items.map((it: any) => ({
        productTitle: it.productTitle,
        productUrl: it.productUrl,
        platformName: it.platformName,
        quantity: it.quantity,
        unitPriceInr: it.unitPriceInr,
        totalPriceInr: it.totalPriceInr,
        weightKg: it.weightKg,
      })),
      pricing: {
        totalProductPriceInr: order.subtotalInr,
        estimatedTotalNpr: order.grandTotalNpr,
        serviceChargeNpr: order.totalServiceNpr,
        deliveryChargeNpr: order.nepalDeliveryNpr,
        advanceAmountNpr: order.advanceRequiredNpr,
        remainingAmountNpr: order.codRemainingNpr,
      },
      paymentMethod: 'eSewa QR / Bank Payment',
      paymentStatus: 'Pending Verification',
    });

    return NextResponse.json({
      message: 'Order created successfully',
      orderNumber: order.orderNumber,
      orderId: order.id,
      grandTotalNpr: order.grandTotalNpr,
      advanceRequiredNpr: order.advanceRequiredNpr,
      codRemainingNpr: order.codRemainingNpr,
      whatsAppUrl,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to place order' },
      { status: 500 }
    );
  }
}
