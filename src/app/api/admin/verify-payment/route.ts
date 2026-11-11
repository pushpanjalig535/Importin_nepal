import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, isAdminUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { updateOrderInSheet, syncPaymentToSheet } from '@/lib/google-sheets';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthUser(req);
    if (!auth || !isAdminUser(auth)) {
      return NextResponse.json({ error: 'Admin privileges required' }, { status: 403 });
    }

    const { proofId, orderId, action, verifiedAmountNpr, reason } = await req.json();

    if (!orderId || !action) {
      return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { paymentProofs: true },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const targetProof = proofId
      ? order.paymentProofs.find((p) => p.id === proofId)
      : order.paymentProofs[0];

    if (action === 'APPROVE') {
      const verifiedAmount = verifiedAmountNpr !== undefined ? parseFloat(verifiedAmountNpr) : order.advanceRequiredNpr;
      const newCodRemaining = Math.max(0, Math.round((order.grandTotalNpr - verifiedAmount) * 100) / 100);
      const newPaymentStatus = newCodRemaining === 0 ? 'FULLY_PAID' : 'PARTIALLY_PAID';

      if (targetProof) {
        await prisma.paymentProof.update({
          where: { id: targetProof.id },
          data: {
            status: 'APPROVED',
            verifiedAmountNpr: verifiedAmount,
            verifiedByUserId: auth.id,
            verifiedAt: new Date(),
          },
        });
      }

      await prisma.order.update({
        where: { id: order.id },
        data: {
          status: 'PAYMENT_VERIFIED',
          paymentStatus: newPaymentStatus,
          advancePaidNpr: verifiedAmount,
          codRemainingNpr: newCodRemaining,
        },
      });

      await prisma.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: 'PAYMENT_VERIFIED',
          changedByUserId: auth.id,
          customerNote: `Advance payment of NPR ${verifiedAmount.toLocaleString()} verified by Accounts. Your order is queued for procurement in India.`,
          internalNote: `Verified by ${auth.fullName} (${auth.email}). Matched bank/eSewa statement.`,
        },
      });

      await prisma.auditLog.create({
        data: {
          userId: auth.id,
          action: 'PAYMENT_VERIFIED',
          entityName: 'Order',
          entityId: order.id,
          newValue: JSON.stringify({ verifiedAmount, newPaymentStatus }),
        },
      });

      // Synchronize update to Google Sheets
      try {
        await updateOrderInSheet(order.orderNumber, {
          paymentStatus: newPaymentStatus,
          orderStatus: 'PAYMENT_VERIFIED',
          advancePaidNpr: verifiedAmount,
          codRemainingNpr: newCodRemaining,
        });
      } catch (sheetErr) {
        console.warn('[GoogleSheets] verify-payment sync error:', sheetErr);
      }

      return NextResponse.json({
        message: 'Payment verified successfully. Order transitioned to PAYMENT_VERIFIED.',
      });
    } else if (action === 'REJECT') {
      if (!reason || !reason.trim()) {
        return NextResponse.json({ error: 'Rejection reason is required' }, { status: 400 });
      }

      if (targetProof) {
        await prisma.paymentProof.update({
          where: { id: targetProof.id },
          data: {
            status: 'REJECTED',
            rejectionReason: reason.trim(),
            verifiedByUserId: auth.id,
            verifiedAt: new Date(),
          },
        });
      }

      await prisma.order.update({
        where: { id: order.id },
        data: {
          status: 'PENDING_PAYMENT_PROOF',
          paymentStatus: 'UNPAID',
        },
      });

      await prisma.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: 'PENDING_PAYMENT_PROOF',
          changedByUserId: auth.id,
          customerNote: `Payment verification rejected: ${reason.trim()}. Please review your transaction details or re-upload a valid proof.`,
          internalNote: `Rejected by ${auth.fullName}: ${reason.trim()}`,
        },
      });

      await prisma.auditLog.create({
        data: {
          userId: auth.id,
          action: 'PAYMENT_REJECTED',
          entityName: 'Order',
          entityId: order.id,
          newValue: JSON.stringify({ reason }),
        },
      });

      // Synchronize rejection to Google Sheets
      try {
        await updateOrderInSheet(order.orderNumber, {
          paymentStatus: 'UNPAID',
          orderStatus: 'PENDING_PAYMENT_PROOF',
        });
      } catch (sheetErr) {
        console.warn('[GoogleSheets] verify-payment reject sync error:', sheetErr);
      }

      return NextResponse.json({
        message: 'Payment rejected. Order returned to PENDING_PAYMENT_PROOF.',
      });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Verification error' },
      { status: 500 }
    );
  }
}
