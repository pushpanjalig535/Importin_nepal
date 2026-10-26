import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, isStaffUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { calculateLiveQuote } from '@/lib/pricing';
import { normalizePhoneNumber } from '@/lib/phone';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthUser(req);
    if (!auth || !isStaffUser(auth)) {
      return NextResponse.json({ error: 'Staff access required' }, { status: 403 });
    }

    const body = await req.json();
    const {
      customerId,
      customerName,
      customerPhone,
      customerEmail,
      items,
      shippingAddress,
      customerNotes,
      internalNotes,
      region = 'KATHMANDU_VALLEY',
      advancePaidNpr = 0,
      status = 'PENDING_PAYMENT_PROOF',
      paymentStatus = 'UNPAID',
      indianMerchantOrderId,
      nepalCourierName,
      nepalCourierTrackingCode,
      nepalCourierTrackingUrl,
    } = body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'Order must contain at least one product item' }, { status: 400 });
    }

    // Validate all weights before any customer lookup or creation.
    for (const item of items) {
      const itemWeight = Number(item.weightKg);
      if (item.weightKg === undefined || item.weightKg === null || String(item.weightKg).trim() === '' || !Number.isFinite(itemWeight) || itemWeight <= 0) {
        return NextResponse.json(
          { error: `A valid product weight in kg is required for "${item.productTitle || 'item'}" before creating an order.` },
          { status: 400 }
        );
      }
    }

    // 1. Resolve or create customer account
    let finalCustomerId = customerId;
    if (!finalCustomerId) {
      if (!customerPhone && !customerEmail) {
        return NextResponse.json({ error: 'Customer phone or email is required to assign order' }, { status: 400 });
      }

      const phoneNorm = customerPhone ? normalizePhoneNumber(customerPhone) : null;
      const cleanPhone = phoneNorm?.isValid ? phoneNorm.e164 : customerPhone || null;

      // Look up existing user by phone or email
      let user = await prisma.user.findFirst({
        where: {
          OR: [
            ...(cleanPhone ? [{ phone: cleanPhone }] : []),
            ...(customerEmail ? [{ email: customerEmail.toLowerCase().trim() }] : []),
          ],
        },
      });

      if (!user) {
        const nationalPart = phoneNorm?.isValid ? phoneNorm.national : 'cust' + Date.now().toString().slice(-6);
        user = await prisma.user.create({
          data: {
            fullName: customerName?.trim() || `Customer ${nationalPart.slice(-4)}`,
            phone: cleanPhone,
            email: customerEmail ? customerEmail.toLowerCase().trim() : `${nationalPart}@customer.importinnepal.com`,
            role: 'CUSTOMER',
            isActive: true,
          },
        });
      }
      finalCustomerId = user.id;
    }

    // 2. Compute live quote or custom item pricing
    let subtotalInr = 0;
    let totalCustomsNpr = 0;
    let totalServiceNpr = 0;
    let totalWeightKg = 0;
    let exchangeRateApplied = 1.62;

    const processedItems: any[] = [];

    for (const item of items) {
      const itemWeight = Number(item.weightKg);
      const quote = await calculateLiveQuote({
        priceInr: Number(item.unitPriceInr || 0),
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
        productTitle: item.productTitle || 'Custom Imported Item',
        productUrl: item.productUrl || '',
        productImageUrl: item.productImageUrl || '',
        variantNotes: item.variantNotes || '',
        unitPriceInr: quote.priceInr,
        quantity: quote.quantity,
        totalPriceInr: quote.totalInr,
        weightKg: quote.weightKg,
        customsPercent: quote.customsDutyPercent,
        servicePercent: quote.serviceChargePercent,
        itemTotalNpr: quote.itemTotalNpr,
      });
    }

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
        { error: 'Delivery pricing for orders between 5 kg and 10 kg has not been configured. Please contact administrator to configure pricing before creating an order.' },
        { status: 400 }
      );
    }

    const grandTotalNpr = body.customGrandTotalNpr !== undefined ? Number(body.customGrandTotalNpr) : aggregatedQuote.grandTotalNpr;
    const advanceRequiredNpr = body.customAdvanceRequiredNpr !== undefined ? Number(body.customAdvanceRequiredNpr) : aggregatedQuote.advanceRequiredNpr;
    const paidNpr = Number(advancePaidNpr || 0);
    const codRemainingNpr = Math.max(0, grandTotalNpr - paidNpr);

    // 3. Format address snapshot safely
    const addressSnapshot = shippingAddress ? {
      isRecorded: true,
      recipientName: shippingAddress.recipientName || customerName || '',
      phone: shippingAddress.phone || customerPhone || '',
      alternatePhone: shippingAddress.alternatePhone || '',
      province: shippingAddress.province || 'Bagmati',
      district: shippingAddress.district || '',
      municipalityWard: shippingAddress.municipalityWard || '',
      landmark: shippingAddress.landmark || '',
      streetAddress: shippingAddress.streetAddress || '',
    } : {
      isRecorded: false,
      recipientName: customerName || 'Not recorded',
      phone: customerPhone || 'Not recorded',
      alternatePhone: '',
      province: 'Not provided',
      district: 'Not provided',
      municipalityWard: 'Not provided',
      streetAddress: 'Customer Pickup / Delivery address not yet recorded',
      landmark: '',
      formatted: 'Customer Pickup / Delivery address not yet recorded',
    };

    // 4. Generate order ID
    const count = await prisma.order.count();
    const orderNumber = `ION-${new Date().getFullYear()}-${String(count + 101).padStart(5, '0')}`;

    const order = await prisma.order.create({
      data: {
        orderNumber,
        customerId: finalCustomerId,
        shippingAddressSnapshot: JSON.stringify(addressSnapshot),
        subtotalInr,
        exchangeRateApplied,
        subtotalNpr: aggregatedQuote.baseNpr,
        totalCustomsNpr,
        totalServiceNpr,
        totalWeightKg,
        internationalFreightNpr: aggregatedQuote.internationalFreightNpr,
        nepalDeliveryNpr: aggregatedQuote.nepalDeliveryNpr,
        grandTotalNpr,
        advanceRequiredNpr,
        advancePaidNpr: paidNpr,
        codRemainingNpr,
        status,
        paymentStatus,
        customerNotes: customerNotes || '',
        internalAdminNotes: internalNotes || '',
        indianMerchantOrderId: indianMerchantOrderId || null,
        nepalCourierName: nepalCourierName || null,
        nepalCourierTrackingCode: nepalCourierTrackingCode || null,
        nepalCourierTrackingUrl: nepalCourierTrackingUrl || null,
        items: {
          create: processedItems,
        },
        statusHistory: {
          create: [
            {
              fromStatus: 'CREATED',
              toStatus: status,
              changedByUserId: auth.id,
              customerNote: 'Order manually created by administrator.',
              internalNote: internalNotes || '',
            },
          ],
        },
      },
      include: {
        items: true,
        customer: true,
      },
    });

    // 5. Audit Log
    await prisma.auditLog.create({
      data: {
        userId: auth.id,
        action: 'ORDER_CREATED_BY_ADMIN',
        entityName: 'Order',
        entityId: order.id,
        newValue: JSON.stringify({
          orderNumber: order.orderNumber,
          customerId: order.customerId,
          grandTotalNpr: order.grandTotalNpr,
          status: order.status,
        }),
      },
    });

    return NextResponse.json({
      message: 'Order created successfully by administrator',
      order,
    });
  } catch (error: any) {
    console.error('[Admin Order Create Error]:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to create order' },
      { status: 500 }
    );
  }
}
