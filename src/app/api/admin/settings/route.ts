import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, isAdminUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { syncSettingsToSheet } from '@/lib/google-sheets';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthUser(req);
    // Allow public or auth reading of essential settings like exchange rate and platforms
    const isStaff = auth && (auth.role === 'SUPER_ADMIN' || auth.role === 'ADMIN' || auth.role === 'SUPPORT');

    const [exchangeRates, priceRanges, deliveryRates, platforms, businessSetting, restrictedRules] =
      await Promise.all([
        prisma.exchangeRate.findMany({ orderBy: { createdAt: 'desc' }, take: 10 }),
        prisma.priceRangeSetting.findMany({ orderBy: { minPriceInr: 'asc' } }),
        prisma.weightDeliveryRate.findMany({ orderBy: { region: 'asc' } }),
        prisma.platform.findMany({ orderBy: { displayOrder: 'asc' } }),
        prisma.businessSetting.findUnique({ where: { id: 'global_config' } }),
        prisma.restrictedProductRule.findMany({ orderBy: { createdAt: 'desc' } }),
      ]);

    return NextResponse.json({
      exchangeRates,
      activeExchangeRate: exchangeRates[0] ? exchangeRates[0].rate : 1.62,
      priceRanges,
      deliveryRates,
      platforms,
      businessSetting,
      restrictedRules,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to fetch settings' },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = await getAuthUser(req);
    if (!auth || !isAdminUser(auth)) {
      return NextResponse.json({ error: 'Super Admin or Admin privileges required' }, { status: 403 });
    }

    const body = await req.json();
    const {
      exchangeRate,
      exchangeRateNotes,
      priceRanges,
      deliveryRates,
      businessSetting,
      restrictedRules,
      platforms,
    } = body;

    // 1. Update Exchange Rate if supplied
    if (exchangeRate !== undefined && !isNaN(parseFloat(exchangeRate))) {
      await prisma.exchangeRate.create({
        data: {
          currencyFrom: 'INR',
          currencyTo: 'NPR',
          rate: parseFloat(exchangeRate),
          source: 'MANUAL_ADMIN',
          setByUserId: auth.id,
          notes: exchangeRateNotes || `Updated manually by ${auth.fullName}`,
        },
      });
    }

    // 2. Update Business Global Setting
    if (businessSetting) {
      await prisma.businessSetting.upsert({
        where: { id: 'global_config' },
        update: {
          minimumOrderValueInr: parseFloat(businessSetting.minimumOrderValueInr || 500),
          minimumOrderValueNpr: parseFloat(businessSetting.minimumOrderValueNpr || 800),
          advancePaymentType: businessSetting.advancePaymentType || 'PERCENTAGE',
          advancePaymentValue: parseFloat(businessSetting.advancePaymentValue || 30),
          esewaId: businessSetting.esewaId || '',
          esewaQrImageUrl: businessSetting.esewaQrImageUrl || '/uploads/qr/esewa-sample.png',
          bankName: businessSetting.bankName || '',
          bankAccountName: businessSetting.bankAccountName || '',
          bankAccountNumber: businessSetting.bankAccountNumber || '',
          bankBranch: businessSetting.bankBranch || '',
          paymentInstructions: businessSetting.paymentInstructions || '',
          supportPhone: businessSetting.supportPhone || '',
          supportEmail: businessSetting.supportEmail || '',
          supportWhatsapp: businessSetting.supportWhatsapp || '',
        },
        create: {
          id: 'global_config',
          minimumOrderValueInr: parseFloat(businessSetting.minimumOrderValueInr || 500),
          minimumOrderValueNpr: parseFloat(businessSetting.minimumOrderValueNpr || 800),
          advancePaymentType: businessSetting.advancePaymentType || 'PERCENTAGE',
          advancePaymentValue: parseFloat(businessSetting.advancePaymentValue || 30),
          esewaId: businessSetting.esewaId || '',
          esewaQrImageUrl: businessSetting.esewaQrImageUrl || '/uploads/qr/esewa-sample.png',
          bankName: businessSetting.bankName || '',
          bankAccountName: businessSetting.bankAccountName || '',
          bankAccountNumber: businessSetting.bankAccountNumber || '',
          bankBranch: businessSetting.bankBranch || '',
          paymentInstructions: businessSetting.paymentInstructions || '',
          supportPhone: businessSetting.supportPhone || '',
          supportEmail: businessSetting.supportEmail || '',
          supportWhatsapp: businessSetting.supportWhatsapp || '',
        },
      });
    }

    // 3. Update Price Ranges (Tiers)
    if (priceRanges && Array.isArray(priceRanges)) {
      for (const tier of priceRanges) {
        if (tier.id) {
          await prisma.priceRangeSetting.update({
            where: { id: tier.id },
            data: {
              minPriceInr: parseFloat(tier.minPriceInr),
              maxPriceInr: parseFloat(tier.maxPriceInr),
              customsDutyPercent: parseFloat(tier.customsDutyPercent),
              serviceChargePercent: parseFloat(tier.serviceChargePercent),
              isActive: tier.isActive !== undefined ? Boolean(tier.isActive) : true,
              notes: tier.notes,
            },
          });
        }
      }
    }

    // 4. Update Delivery Rates
    if (deliveryRates && Array.isArray(deliveryRates)) {
      for (const rate of deliveryRates) {
        if (rate.id) {
          await prisma.weightDeliveryRate.update({
            where: { id: rate.id },
            data: {
              baseWeightKg: parseFloat(rate.baseWeightKg || 1),
              baseRateNpr: parseFloat(rate.baseRateNpr || 0),
              additionalPerKgNpr: parseFloat(rate.additionalPerKgNpr || 0),
              internationalFreightPerKgNpr: parseFloat(rate.internationalFreightPerKgNpr || 0),
              isActive: rate.isActive !== undefined ? Boolean(rate.isActive) : true,
            },
          });
        } else if (rate.region) {
          await prisma.weightDeliveryRate.create({
            data: {
              region: rate.region,
              baseWeightKg: parseFloat(rate.baseWeightKg || 5),
              baseRateNpr: parseFloat(rate.baseRateNpr || 0),
              additionalPerKgNpr: parseFloat(rate.additionalPerKgNpr || 0),
              internationalFreightPerKgNpr: 0,
              isActive: rate.isActive !== undefined ? Boolean(rate.isActive) : true,
            },
          });
        }
      }
    }

    // 5. Update Platforms
    if (platforms && Array.isArray(platforms)) {
      for (const plat of platforms) {
        if (plat.id) {
          await prisma.platform.update({
            where: { id: plat.id },
            data: {
              isActive: plat.isActive !== undefined ? Boolean(plat.isActive) : true,
              affiliateTag: plat.affiliateTag || '',
              displayOrder: parseInt(plat.displayOrder || 0),
            },
          });
        }
      }
    }

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: auth.id,
        action: 'SETTINGS_UPDATED',
        entityName: 'SystemSettings',
        newValue: JSON.stringify(body),
      },
    });

    // Synchronize to Google Sheets Settings tab
    try {
      await syncSettingsToSheet({
        Minimum_Order_Value: businessSetting?.minOrderValueInr ?? '1000 INR',
        INR_to_NPR_Rate: exchangeRate ?? '1.62',
        Support_Phone: businessSetting?.supportPhone ?? '+977-9820061630',
        Support_Email: businessSetting?.supportEmail ?? 'support@importinnepal.com',
        Weight_Limits: '10.0 KG Max Accepted',
        Payment_Options: 'eSewa QR, Bank Payment, Cash on Delivery',
        Last_Updated_By: auth.fullName,
      });
    } catch (sheetErr) {
      console.warn('[GoogleSheets] Settings sync error:', sheetErr);
    }

    return NextResponse.json({ message: 'Settings successfully updated' });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to update settings' },
      { status: 500 }
    );
  }
}
