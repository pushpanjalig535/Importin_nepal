import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, isStaffUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthUser(req);
    if (!auth || !isStaffUser(auth)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search');

    const where: any = {
      role: 'CUSTOMER',
    };

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { fullName: { contains: q } },
        { phone: { contains: q } },
        { email: { contains: q } },
      ];
    }

    const customers = await prisma.user.findMany({
      where,
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        isPhoneVerified: true,
        phoneVerifiedAt: true,
        createdAt: true,
        addresses: {
          orderBy: { isDefault: 'desc' },
        },
        orders: {
          select: {
            id: true,
            orderNumber: true,
            createdAt: true,
            grandTotalNpr: true,
            advancePaidNpr: true,
            codRemainingNpr: true,
            status: true,
            paymentStatus: true,
            customerNotes: true,
            internalAdminNotes: true,
            linkingStatus: true,
            linkingReviewNotes: true,
            items: {
              select: {
                productTitle: true,
                platformName: true,
                quantity: true,
                unitPriceInr: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Compute aggregated metrics per customer
    const formatted = customers.map((c) => {
      const totalOrders = c.orders.length;
      const totalPaid = c.orders.reduce((sum, o) => sum + (o.advancePaidNpr || 0), 0);
      const totalLanded = c.orders.reduce((sum, o) => sum + (o.grandTotalNpr || 0), 0);
      const outstandingCod = c.orders
        .filter((o) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED')
        .reduce((sum, o) => sum + (o.codRemainingNpr || 0), 0);

      // Extract unique customer remarks from all orders
      const remarks = Array.from(
        new Set(
          c.orders
            .map((o) => o.customerNotes || o.internalAdminNotes)
            .filter(Boolean)
        )
      );

      return {
        ...c,
        totalOrders,
        totalOrdersCount: totalOrders,
        totalPaid,
        totalPaidNpr: totalPaid,
        totalLanded,
        lifetimeSpendNpr: totalLanded,
        outstandingCod,
        totalCodBalanceNpr: outstandingCod,
        remarks,
      };
    });

    return NextResponse.json({
      customers: formatted,
      total: formatted.length,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to fetch customer directory' },
      { status: 500 }
    );
  }
}
