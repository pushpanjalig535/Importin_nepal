import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, isStaffUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import fs from 'fs';
import path from 'path';
import { syncPaymentToSheet, updateOrderInSheet } from '@/lib/google-sheets';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const auth = await getAuthUser(req);
    if (!auth) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const orderId = params.id;

    const order = await prisma.order.findFirst({
      where: {
        OR: [{ id: orderId }, { orderNumber: orderId }],
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    if (order.customerId !== auth.id && !isStaffUser(auth)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const contentType = req.headers.get('content-type') || '';
    let paymentMethod = 'ESEWA_QR';
    let transactionReference = '';
    let submittedAmountNpr = order.advanceRequiredNpr;
    let customerRemarks = '';
    let slipImageUrl = '/uploads/proofs/sample-slip.jpg';

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      paymentMethod = (formData.get('paymentMethod') as string) || 'ESEWA_QR';
      transactionReference = (formData.get('transactionReference') as string) || '';
      const amountStr = formData.get('submittedAmountNpr') as string;
      if (amountStr) submittedAmountNpr = parseFloat(amountStr);
      customerRemarks = (formData.get('customerRemarks') as string) || '';

      const file = formData.get('slip') as File | null;
      if (file && file.size > 0) {
        // Validate mime type
        const allowedMime = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
        if (!allowedMime.includes(file.type)) {
          return NextResponse.json({ error: 'Invalid file format. Please upload JPG, PNG, WebP or PDF.' }, { status: 400 });
        }
        if (file.size > 5 * 1024 * 1024) {
          return NextResponse.json({ error: 'File size exceeds 5MB limit.' }, { status: 400 });
        }

        const ext = file.name.split('.').pop() || 'png';
        const fileName = `slip_${order.orderNumber}_${Date.now()}.${ext}`;
        const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'proofs');
        if (!fs.existsSync(uploadDir)) {
          fs.mkdirSync(uploadDir, { recursive: true });
        }
        const filePath = path.join(uploadDir, fileName);
        const arrayBuffer = await file.arrayBuffer();
        await fs.promises.writeFile(filePath, Buffer.from(arrayBuffer));
        slipImageUrl = `/uploads/proofs/${fileName}`;
      }
    } else {
      const json = await req.json();
      paymentMethod = json.paymentMethod || 'ESEWA_QR';
      transactionReference = json.transactionReference || '';
      if (json.submittedAmountNpr) submittedAmountNpr = parseFloat(json.submittedAmountNpr);
      customerRemarks = json.customerRemarks || '';
      if (json.slipImageUrl) slipImageUrl = json.slipImageUrl;
    }

    if (!transactionReference.trim()) {
      return NextResponse.json({ error: 'Transaction Reference ID (UTR / eSewa Ref) is required' }, { status: 400 });
    }

    // Save payment proof as UNVERIFIED CLAIM
    const proof = await prisma.paymentProof.create({
      data: {
        orderId: order.id,
        paymentMethod,
        transactionReference: transactionReference.trim(),
        slipImageUrl,
        submittedAmountNpr,
        status: 'PENDING',
        customerRemarks,
      },
    });

    // Update order status
    await prisma.order.update({
      where: { id: order.id },
      data: {
        status: 'PAYMENT_UNDER_VERIFICATION',
        paymentStatus: 'UNDER_REVIEW',
      },
    });

    // Append to status history
    await prisma.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: order.status,
        toStatus: 'PAYMENT_UNDER_VERIFICATION',
        customerNote: `Payment proof uploaded (${paymentMethod}: Ref ${transactionReference}). Accounts team will verify with bank/eSewa statement.`,
      },
    });

    // Synchronize to Google Sheets Payments tab
    try {
      await syncPaymentToSheet({
        paymentId: proof.id,
        orderNumber: order.orderNumber,
        paymentMethod,
        amount: submittedAmountNpr,
        transactionReference: transactionReference.trim(),
        paymentProofLink: slipImageUrl,
        paymentStatus: 'PENDING_VERIFICATION',
        adminRemarks: customerRemarks ? `Customer Remarks: ${customerRemarks}` : '',
      });

      // Update order status in Google Sheets Orders tab
      await updateOrderInSheet(order.orderNumber, {
        paymentStatus: 'UNDER_REVIEW',
        orderStatus: 'PAYMENT_UNDER_VERIFICATION',
      });
    } catch (sheetErr) {
      console.warn('[GoogleSheets] Payment proof sync error:', sheetErr);
    }

    return NextResponse.json({
      message: 'Payment proof submitted successfully. Verification pending.',
      proofId: proof.id,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to submit payment proof' },
      { status: 500 }
    );
  }
}
