import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, isAdminUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  isGoogleSheetsConfigured,
  initializeSheetStructure,
  syncCustomerToSheet,
  syncOrderToSheet,
  syncPaymentToSheet,
  syncTrackingToSheet,
  syncSettingsToSheet,
} from '@/lib/google-sheets';

export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/google-sheets
 * Check Google Sheets connection status and configuration
 */
export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthUser(req);
    if (!auth || !isAdminUser(auth)) {
      return NextResponse.json({ error: 'Admin privileges required' }, { status: 403 });
    }

    const isConfigured = isGoogleSheetsConfigured();

    let sheetStatus: any = {
      isConfigured,
      spreadsheetId: process.env.GOOGLE_SHEET_ID ? `${process.env.GOOGLE_SHEET_ID.slice(0, 6)}...` : null,
      clientEmail: process.env.GOOGLE_CLIENT_EMAIL || null,
      whatsappNumber: process.env.WHATSAPP_BUSINESS_NUMBER || '+977-9820061630',
    };

    if (isConfigured) {
      const initResult = await initializeSheetStructure();
      sheetStatus.connectionTest = initResult.success ? 'CONNECTED' : 'ERROR';
      sheetStatus.message = initResult.message;
    } else {
      sheetStatus.connectionTest = 'NOT_CONFIGURED';
      sheetStatus.message = 'Environment variables GOOGLE_SHEET_ID, GOOGLE_CLIENT_EMAIL, and GOOGLE_PRIVATE_KEY are required.';
    }

    return NextResponse.json(sheetStatus);
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to inspect Google Sheets status' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/google-sheets
 * Admin action to trigger full initial sync of existing DB records into Google Sheets
 */
export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthUser(req);
    if (!auth || !isAdminUser(auth)) {
      return NextResponse.json({ error: 'Admin privileges required' }, { status: 403 });
    }

    if (!isGoogleSheetsConfigured()) {
      return NextResponse.json(
        {
          error: 'Google Sheets credentials are not configured. Please add GOOGLE_SHEET_ID, GOOGLE_CLIENT_EMAIL, and GOOGLE_PRIVATE_KEY to your environment variables.',
        },
        { status: 400 }
      );
    }

    // Step 1: Ensure tabs and headers exist
    const initRes = await initializeSheetStructure();
    if (!initRes.success) {
      return NextResponse.json(
        { error: `Failed to initialize sheet structure: ${initRes.message}` },
        { status: 500 }
      );
    }

    // Step 2: Sync Customers
    const customers = await prisma.user.findMany({
      select: { id: true, fullName: true, email: true, phone: true, createdAt: true },
    });

    for (const c of customers) {
      await syncCustomerToSheet(c);
    }

    // Step 3: Sync Orders and individual Order Items
    const orders = await prisma.order.findMany({
      include: {
        customer: true,
        items: true,
        paymentProofs: true,
      },
    });

    for (const ord of orders) {
      let shippingAddress: any = {};
      try {
        shippingAddress = ord.shippingAddressSnapshot ? JSON.parse(ord.shippingAddressSnapshot) : {};
      } catch {
        shippingAddress = {};
      }

      await syncOrderToSheet({
        order: {
          id: ord.id,
          orderNumber: ord.orderNumber,
          customerId: ord.customerId,
          subtotalInr: ord.subtotalInr,
          grandTotalNpr: ord.grandTotalNpr,
          totalWeightKg: ord.totalWeightKg,
          totalServiceNpr: ord.totalServiceNpr,
          nepalDeliveryNpr: ord.nepalDeliveryNpr,
          advanceRequiredNpr: ord.advanceRequiredNpr,
          codRemainingNpr: ord.codRemainingNpr,
          paymentStatus: ord.paymentStatus,
          status: ord.status,
          createdAt: ord.createdAt,
        },
        customer: {
          fullName: shippingAddress.recipientName || ord.customer.fullName,
          phone: shippingAddress.phone || ord.customer.phone || '',
        },
        shippingAddress,
        items: ord.items.map((it) => ({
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
        whatsAppStatus: 'Synced from Database',
      });

      // Sync payment proofs
      for (const proof of ord.paymentProofs) {
        await syncPaymentToSheet({
          paymentId: proof.id,
          orderNumber: ord.orderNumber,
          paymentMethod: proof.paymentMethod,
          amount: proof.submittedAmountNpr,
          transactionReference: proof.transactionReference,
          paymentProofLink: proof.slipImageUrl || '',
          paymentStatus: proof.status,
          adminRemarks: proof.customerRemarks || '',
        });
      }
    }

    // Step 4: Sync Settings
    const setting = await prisma.businessSetting.findUnique({ where: { id: 'global_config' } });
    const activeRate = await prisma.exchangeRate.findFirst({ orderBy: { createdAt: 'desc' } });

    await syncSettingsToSheet({
      Minimum_Order_Value: setting?.minimumOrderValueInr ?? 1000,
      INR_to_NPR_Rate: activeRate?.rate ?? 1.62,
      Support_Phone: setting?.supportPhone ?? '+977-9820061630',
      Support_Email: setting?.supportEmail ?? 'support@importinnepal.com',
      Weight_Limits: '10.0 KG Max Accepted',
      Payment_Options: 'eSewa QR, Bank Payment, Cash on Delivery',
      Last_Sync_Date: new Date().toISOString(),
    });

    return NextResponse.json({
      success: true,
      message: `Successfully synchronized ${customers.length} customers and ${orders.length} orders into Google Sheets.`,
      stats: {
        customersCount: customers.length,
        ordersCount: orders.length,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to sync database to Google Sheets' },
      { status: 500 }
    );
  }
}
