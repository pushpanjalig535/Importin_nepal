import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, isStaffUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { updateOrderInSheet, syncTrackingToSheet } from '@/lib/google-sheets';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const auth = await getAuthUser(req);
    if (!auth || !isStaffUser(auth)) {
      return NextResponse.json({ error: 'Staff access required' }, { status: 403 });
    }

    const orderId = params.id;
    const body = await req.json();
    const {
      status,
      customerNote,
      internalNote,
      indianMerchantOrderId,
      indianMerchantCostInr,
      nepalCourierName,
      nepalCourierTrackingCode,
      nepalCourierTrackingUrl,
      estimatedDeliveryDate,
      cancellationReason,
      refundStatus,
      refundAmountNpr,
    } = body;

    const order = await prisma.order.findFirst({
      where: { OR: [{ id: orderId }, { orderNumber: orderId }] },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const updateData: any = {};
    if (status) updateData.status = status;
    if (indianMerchantOrderId !== undefined) updateData.indianMerchantOrderId = indianMerchantOrderId;
    if (indianMerchantCostInr !== undefined) updateData.indianMerchantCostInr = parseFloat(indianMerchantCostInr);
    if (nepalCourierName !== undefined) updateData.nepalCourierName = nepalCourierName;
    if (nepalCourierTrackingCode !== undefined) updateData.nepalCourierTrackingCode = nepalCourierTrackingCode;
    if (nepalCourierTrackingUrl !== undefined) updateData.nepalCourierTrackingUrl = nepalCourierTrackingUrl;
    if (estimatedDeliveryDate !== undefined) updateData.estimatedDeliveryDate = new Date(estimatedDeliveryDate);
    if (cancellationReason !== undefined) updateData.cancellationReason = cancellationReason;
    if (refundStatus !== undefined) updateData.refundStatus = refundStatus;
    if (refundAmountNpr !== undefined) updateData.refundAmountNpr = parseFloat(refundAmountNpr);

    // If marked delivered, update payment status if COD is collected
    if (status === 'DELIVERED') {
      updateData.paymentStatus = 'FULLY_PAID';
      updateData.advancePaidNpr = order.grandTotalNpr;
      updateData.codRemainingNpr = 0;
    }

    const updatedOrder = await prisma.order.update({
      where: { id: order.id },
      data: updateData,
    });

    // Create timeline history if status changed or note provided
    if (status !== order.status || customerNote || internalNote) {
      await prisma.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: status || order.status,
          changedByUserId: auth.id,
          customerNote: customerNote || `Status updated to ${status || order.status}`,
          internalNote: internalNote || '',
        },
      });
    }

    await prisma.auditLog.create({
      data: {
        userId: auth.id,
        action: 'ORDER_UPDATED',
        entityName: 'Order',
        entityId: order.id,
        oldValue: JSON.stringify({ status: order.status }),
        newValue: JSON.stringify(updateData),
      },
    });

    // Synchronize to Google Sheets
    try {
      if (status) {
        await updateOrderInSheet(order.orderNumber, {
          orderStatus: status,
          paymentStatus: updateData.paymentStatus,
          advancePaidNpr: updateData.advancePaidNpr,
          codRemainingNpr: updateData.codRemainingNpr,
        });

        await syncTrackingToSheet({
          trackingId: `TRK-${order.orderNumber}-${Date.now().toString().slice(-4)}`,
          orderNumber: order.orderNumber,
          currentStage: status,
          adminRemarks: customerNote || internalNote || `Status updated to ${status}`,
        });
      }
    } catch (sheetErr) {
      console.warn('[GoogleSheets] Order status sync error:', sheetErr);
    }

    return NextResponse.json({
      message: 'Order updated successfully',
      order: updatedOrder,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to update order status' },
      { status: 500 }
    );
  }
}
