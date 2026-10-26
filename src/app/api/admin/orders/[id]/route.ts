import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, isStaffUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { parseDeliveryAddress } from '@/lib/order-utils';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const auth = await getAuthUser(req);
    if (!auth || !isStaffUser(auth)) {
      return NextResponse.json({ error: 'Staff access required' }, { status: 403 });
    }

    const orderId = params.id;
    const order = await prisma.order.findFirst({
      where: {
        OR: [{ id: orderId }, { orderNumber: orderId }],
      },
      include: {
        customer: true,
        items: true,
        paymentProofs: { orderBy: { createdAt: 'desc' } },
        statusHistory: { orderBy: { createdAt: 'desc' } },
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const orderWithDelivery = {
      ...order,
      deliveryAddress: parseDeliveryAddress(order.shippingAddressSnapshot, order.customer),
    };

    return NextResponse.json({ order: orderWithDelivery });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to fetch order details' },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const auth = await getAuthUser(req);
    if (!auth || !isStaffUser(auth)) {
      return NextResponse.json({ error: 'Staff access required' }, { status: 403 });
    }

    const orderId = params.id;
    const body = await req.json();

    const existingOrder = await prisma.order.findFirst({
      where: {
        OR: [{ id: orderId }, { orderNumber: orderId }],
      },
      include: {
        items: true,
        customer: true,
      },
    });

    if (!existingOrder) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const updateData: any = {};

    // 1. Address snapshot updates
    if (body.deliveryAddress) {
      const addr = body.deliveryAddress;
      const snapshot = {
        isRecorded: true,
        recipientName: addr.recipientName || existingOrder.customer?.fullName || '',
        phone: addr.phone || existingOrder.customer?.phone || '',
        alternatePhone: addr.alternatePhone || '',
        province: addr.province || 'Bagmati',
        district: addr.district || '',
        municipalityWard: addr.municipalityWard || '',
        landmark: addr.landmark || '',
        streetAddress: addr.streetAddress || '',
      };
      updateData.shippingAddressSnapshot = JSON.stringify(snapshot);
    }

    // 2. Financials & Pricing updates
    if (body.grandTotalNpr !== undefined) updateData.grandTotalNpr = Number(body.grandTotalNpr);
    if (body.advanceRequiredNpr !== undefined) updateData.advanceRequiredNpr = Number(body.advanceRequiredNpr);
    if (body.advancePaidNpr !== undefined) updateData.advancePaidNpr = Number(body.advancePaidNpr);
    if (body.codRemainingNpr !== undefined) {
      updateData.codRemainingNpr = Number(body.codRemainingNpr);
    } else if (body.grandTotalNpr !== undefined || body.advancePaidNpr !== undefined) {
      const g = body.grandTotalNpr !== undefined ? Number(body.grandTotalNpr) : existingOrder.grandTotalNpr;
      const a = body.advancePaidNpr !== undefined ? Number(body.advancePaidNpr) : existingOrder.advancePaidNpr;
      updateData.codRemainingNpr = Math.max(0, g - a);
    }

    if (body.subtotalInr !== undefined) updateData.subtotalInr = Number(body.subtotalInr);
    if (body.subtotalNpr !== undefined) updateData.subtotalNpr = Number(body.subtotalNpr);
    if (body.exchangeRateApplied !== undefined) updateData.exchangeRateApplied = Number(body.exchangeRateApplied);
    if (body.totalCustomsNpr !== undefined) updateData.totalCustomsNpr = Number(body.totalCustomsNpr);
    if (body.totalServiceNpr !== undefined) updateData.totalServiceNpr = Number(body.totalServiceNpr);
    if (body.nepalDeliveryNpr !== undefined) updateData.nepalDeliveryNpr = Number(body.nepalDeliveryNpr);
    if (body.indianMerchantCostInr !== undefined) updateData.indianMerchantCostInr = Number(body.indianMerchantCostInr);

    // 3. Status updates
    if (body.status !== undefined) updateData.status = body.status;
    if (body.paymentStatus !== undefined) updateData.paymentStatus = body.paymentStatus;

    // 4. Fulfillment & Logistics
    if (body.indianMerchantOrderId !== undefined) updateData.indianMerchantOrderId = body.indianMerchantOrderId;
    if (body.nepalCourierName !== undefined) updateData.nepalCourierName = body.nepalCourierName;
    if (body.nepalCourierTrackingCode !== undefined) updateData.nepalCourierTrackingCode = body.nepalCourierTrackingCode;
    if (body.nepalCourierTrackingUrl !== undefined) updateData.nepalCourierTrackingUrl = body.nepalCourierTrackingUrl;
    if (body.estimatedDeliveryDate !== undefined) {
      updateData.estimatedDeliveryDate = body.estimatedDeliveryDate ? new Date(body.estimatedDeliveryDate) : null;
    }
    if (body.cancellationReason !== undefined) updateData.cancellationReason = body.cancellationReason;
    if (body.refundStatus !== undefined) updateData.refundStatus = body.refundStatus;
    if (body.refundAmountNpr !== undefined) updateData.refundAmountNpr = Number(body.refundAmountNpr);

    // 5. Notes
    if (body.customerNotes !== undefined) updateData.customerNotes = body.customerNotes;
    if (body.internalNotes !== undefined) updateData.internalAdminNotes = body.internalNotes;

    // Execute update
    const updated = await prisma.order.update({
      where: { id: existingOrder.id },
      data: updateData,
      include: {
        customer: true,
        items: true,
      },
    });

    // Record audit log
    await prisma.auditLog.create({
      data: {
        userId: auth.id,
        action: 'ORDER_EDITED_BY_ADMIN',
        entityName: 'Order',
        entityId: existingOrder.id,
        oldValue: JSON.stringify({
          status: existingOrder.status,
          grandTotalNpr: existingOrder.grandTotalNpr,
          advancePaidNpr: existingOrder.advancePaidNpr,
          shippingAddress: existingOrder.shippingAddressSnapshot,
        }),
        newValue: JSON.stringify(updateData),
      },
    });

    // Add status history entry if status or notes changed
    if (body.status && body.status !== existingOrder.status) {
      await prisma.orderStatusHistory.create({
        data: {
          orderId: existingOrder.id,
          fromStatus: existingOrder.status,
          toStatus: body.status,
          changedByUserId: auth.id,
          customerNote: body.statusChangeNote || `Status updated to ${body.status} by administrator`,
          internalNote: body.internalNotes || '',
        },
      });
    }

    return NextResponse.json({
      message: 'Order updated successfully',
      order: {
        ...updated,
        deliveryAddress: parseDeliveryAddress(updated.shippingAddressSnapshot, updated.customer),
      },
    });
  } catch (error: any) {
    console.error('[Admin Order Edit Error]:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to update order details' },
      { status: 500 }
    );
  }
}
