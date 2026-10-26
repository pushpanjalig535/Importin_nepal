import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, isStaffUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { parseDeliveryAddress } from '@/lib/order-utils';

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
