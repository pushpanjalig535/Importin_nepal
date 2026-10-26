import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, isStaffUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { generateOrdersWorkbook, OrderExportData } from '@/lib/excel';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthUser(req);
    if (!auth || !isStaffUser(auth)) {
      return NextResponse.json({ error: 'Unauthorized to export financial data' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');

    const where: any = {};
    if (status && status !== 'ALL') {
      where.status = status;
    }

    const orders = await prisma.order.findMany({
      where,
      include: {
        customer: true,
        items: true,
        paymentProofs: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const exportRows: OrderExportData[] = [];

    for (const order of orders) {
      let district = 'Kathmandu';
      try {
        const snap = JSON.parse(order.shippingAddressSnapshot || '{}');
        district = snap.district || 'Kathmandu';
      } catch (e) {}

      const latestProof = order.paymentProofs[0];
      const paymentMethodAndRef = latestProof
        ? `${latestProof.paymentMethod} (Ref: ${latestProof.transactionReference})`
        : 'Pending Submission';

      const courierInfo = order.nepalCourierTrackingCode
        ? `${order.nepalCourierName || 'Courier'}: ${order.nepalCourierTrackingCode}`
        : 'Pending Dispatch';

      if (order.items.length === 0) {
        exportRows.push({
          orderNumber: order.orderNumber,
          createdAt: order.createdAt,
          customerName: order.customer.fullName,
          customerPhone: order.customer.phone,
          district,
          platformName: 'General Order',
          productTitle: 'Imported Shipment',
          productUrl: '',
          unitPriceInr: order.subtotalInr,
          exchangeRate: order.exchangeRateApplied,
          subtotalNpr: order.subtotalNpr,
          customsPercent: Math.round((order.totalCustomsNpr / (order.subtotalNpr || 1)) * 100),
          customsNpr: order.totalCustomsNpr,
          servicePercent: Math.round((order.totalServiceNpr / (order.subtotalNpr || 1)) * 100),
          serviceNpr: order.totalServiceNpr,
          weightKg: order.totalWeightKg,
          freightNpr: order.internationalFreightNpr,
          nepalDeliveryNpr: order.nepalDeliveryNpr,
          grandTotalNpr: order.grandTotalNpr,
          advanceRequiredNpr: order.advanceRequiredNpr,
          advancePaidNpr: order.advancePaidNpr,
          codRemainingNpr: order.codRemainingNpr,
          paymentMethodAndRef,
          paymentStatus: order.paymentStatus,
          orderStatus: order.status,
          indianMerchantOrderId: order.indianMerchantOrderId || '',
          nepalCourierInfo: courierInfo,
        });
      } else {
        for (const item of order.items) {
          exportRows.push({
            orderNumber: order.orderNumber,
            createdAt: order.createdAt,
            customerName: order.customer.fullName,
            customerPhone: order.customer.phone,
            district,
            platformName: item.platformName,
            productTitle: item.productTitle,
            productUrl: item.productUrl,
            unitPriceInr: item.unitPriceInr,
            exchangeRate: order.exchangeRateApplied,
            subtotalNpr: item.itemTotalNpr,
            customsPercent: item.customsPercent,
            customsNpr: Math.round(item.itemTotalNpr * (item.customsPercent / 100)),
            servicePercent: item.servicePercent,
            serviceNpr: Math.round(item.itemTotalNpr * (item.servicePercent / 100)),
            weightKg: item.weightKg,
            freightNpr: Math.round(order.internationalFreightNpr / order.items.length),
            nepalDeliveryNpr: Math.round(order.nepalDeliveryNpr / order.items.length),
            grandTotalNpr: order.grandTotalNpr,
            advanceRequiredNpr: order.advanceRequiredNpr,
            advancePaidNpr: order.advancePaidNpr,
            codRemainingNpr: order.codRemainingNpr,
            paymentMethodAndRef,
            paymentStatus: order.paymentStatus,
            orderStatus: order.status,
            indianMerchantOrderId: order.indianMerchantOrderId || '',
            nepalCourierInfo: courierInfo,
          });
        }
      }
    }

    const buffer = await generateOrdersWorkbook(exportRows);
    const dateStr = new Date().toISOString().split('T')[0];
    const filename = `Import_In_Nepal_Order_Tracker_${dateStr}.xlsx`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to generate spreadsheet' },
      { status: 500 }
    );
  }
}
