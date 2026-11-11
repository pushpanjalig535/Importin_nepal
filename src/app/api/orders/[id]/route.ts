import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, isStaffUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { parseDeliveryAddress } from '@/lib/order-utils';
import { buildWhatsAppChatUrl } from '@/lib/whatsapp';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const auth = await getAuthUser(req);
    const orderId = params.id;
    if (!auth) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

    const order = await prisma.order.findFirst({
      where: {
        OR: [
          { id: orderId },
          { orderNumber: orderId },
        ],
      },
      include: {
        customer: {
          select: { id: true, fullName: true, email: true, phone: true },
        },
        items: true,
        paymentProofs: {
          orderBy: { createdAt: 'desc' },
        },
        statusHistory: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    // Security check: Only customer who owns it or staff can view
    if (!isStaffUser(auth) && order.customerId !== auth.id) {
      return NextResponse.json({ error: 'Unauthorized access to this order' }, { status: 403 });
    }

    const deliveryAddress = parseDeliveryAddress(order.shippingAddressSnapshot, order.customer);

    // Build WhatsApp Click-to-Chat URL
    const createdDate = new Date(order.createdAt);
    const dateStr = createdDate.toISOString().split('T')[0];
    const timeStr = createdDate.toTimeString().split(' ')[0].slice(0, 5);

    const whatsAppUrl = buildWhatsAppChatUrl({
      orderNumber: order.orderNumber,
      orderDate: dateStr,
      orderTime: timeStr,
      customerName: deliveryAddress.recipientName || order.customer.fullName,
      customerPhone: deliveryAddress.phone || order.customer.phone || '',
      deliveryAddress: {
        streetAddress: deliveryAddress.streetAddress || '',
        municipalityWard: deliveryAddress.municipalityWard || '',
        district: deliveryAddress.district || '',
        province: deliveryAddress.province || 'Bagmati',
        landmark: deliveryAddress.landmark,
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
      paymentMethod: order.paymentProofs?.[0]?.paymentMethod === 'BANK_TRANSFER' ? 'Bank Payment' : 'eSewa QR',
      paymentStatus: order.paymentStatus === 'FULLY_PAID' ? 'Verified' : order.paymentStatus === 'UNDER_REVIEW' ? 'Pending Verification' : 'Pending Verification',
    });

    const orderWithDelivery = {
      ...order,
      deliveryAddress,
      whatsAppUrl,
    };

    return NextResponse.json({ order: orderWithDelivery });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to fetch order details' },
      { status: 500 }
    );
  }
}
