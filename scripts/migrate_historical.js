const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

function normalizePhoneNumber(rawPhone, defaultCountryCode = '+977') {
  if (!rawPhone) return { e164: '', national: '', isValid: false };
  let cleaned = String(rawPhone).trim().replace(/[\s\-\(\)\.]/g, '');

  let countryCode = defaultCountryCode;
  let national = cleaned;

  if (cleaned.startsWith('+')) {
    if (cleaned.startsWith('+977')) {
      countryCode = '+977';
      national = cleaned.substring(4);
    } else if (cleaned.startsWith('+91')) {
      countryCode = '+91';
      national = cleaned.substring(3);
    } else {
      const match = cleaned.match(/^(\+\d{1,4})(\d+)$/);
      if (match) {
        countryCode = match[1];
        national = match[2];
      }
    }
  } else if (cleaned.startsWith('977') && cleaned.length >= 13) {
    countryCode = '+977';
    national = cleaned.substring(3);
  } else if (cleaned.startsWith('0') && cleaned.length === 11) {
    national = cleaned.substring(1);
  }

  national = national.replace(/\D/g, '');

  if (countryCode === '+977') {
    if (national.length === 10 && (national.startsWith('98') || national.startsWith('97') || national.startsWith('96'))) {
      return { e164: countryCode + national, national, isValid: true };
    }
  } else if (national.length >= 7 && national.length <= 15) {
    return { e164: countryCode + national, national, isValid: true };
  }

  return { e164: countryCode + national, national, isValid: national.length >= 7 };
}

function parseExcelDate(val) {
  if (!val) return new Date();
  if (val instanceof Date) return val;
  const str = String(val).trim();
  if (!str) return new Date();

  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(str)) {
    const parts = str.split('/');
    const day = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const year = parseInt(parts[2], 10);
    const d = new Date(Date.UTC(year, month, day));
    if (!isNaN(d.getTime())) return d;
  }

  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) return parsed;
  return new Date();
}

function parseExcelNumber(val, fallback = 0) {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'number') return val;
  if (typeof val === 'object') {
    if (val.result !== undefined && typeof val.result === 'number') return val.result;
    if (val.result !== undefined && !isNaN(Number(val.result))) return Number(val.result);
  }
  const cleaned = String(val).replace(/[^0-9.-]/g, '');
  const num = parseFloat(cleaned);
  return isNaN(num) ? fallback : num;
}

function mapOrderStatus(statusText) {
  const s = String(statusText || '').toLowerCase().trim();
  if (s.includes('delivered')) return 'DELIVERED';
  if (s.includes('out for delivery')) return 'OUT_FOR_DELIVERY';
  if (s.includes('warehouse')) return 'RECEIVED_INDIAN_WAREHOUSE';
  if (s.includes('purchased') || s.includes('ordered')) return 'ORDERED_IN_INDIA';
  if (s.includes('shipped') || s.includes('transit') || s.includes('border')) return 'IN_TRANSIT_TO_BORDER';
  if (s.includes('customs')) return 'CUSTOMS_CLEARING';
  if (s.includes('cancel')) return 'CANCELLED';
  return 'DELIVERED';
}

function mapPaymentStatus(paymentText, codRemaining) {
  const p = String(paymentText || '').toLowerCase().trim();
  if (p.includes('collected') || p.includes('paid') || codRemaining <= 0) return 'FULLY_PAID';
  if (p.includes('advance') || p.includes('partial')) return 'PARTIALLY_PAID';
  return 'UNDER_REVIEW';
}

async function runMigration() {
  console.log('=== EXECUTING IMPORT IN NEPAL HISTORICAL MIGRATION ===\n');

  const filePath = path.join(__dirname, '..', 'data', 'historical_orders.xlsx');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const sheet = workbook.getWorksheet('Orders') || workbook.worksheets[0];
  const headers = {};
  sheet.getRow(1).eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber] = String(cell.value || '').trim();
  });

  const results = [];
  const errors = [];
  let importedCount = 0;
  let skippedCount = 0;
  let failedCount = 0;

  for (let r = 2; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const snRaw = row.getCell(1).value;
    const customerNameRaw = row.getCell(3).value;

    if (!customerNameRaw && !snRaw) continue;

    const rowData = { rowNumber: r };
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      let val = cell.value;
      if (val && typeof val === 'object') {
        if (val.result !== undefined) val = val.result;
        else if (val.text !== undefined) val = val.text;
        else if (val.richText) val = val.richText.map(t => t.text).join('');
        else if (val instanceof Date) val = val.toISOString();
      }
      const header = headers[colNumber] || `col_${colNumber}`;
      rowData[header] = val;
    });

    const sn = parseExcelNumber(rowData['S.N'], r - 1);
    const customerName = String(rowData['Customer Name'] || '').trim();
    if (!customerName) continue;

    const rawPhone = rowData['Phone Number'] || '';
    const normPhone = normalizePhoneNumber(rawPhone);
    const phone = normPhone.isValid ? normPhone.e164 : String(rawPhone || '').trim();

    const rawOrderId = String(rowData['Order ID'] || '').trim();
    const productTitle = String(rowData['Product Name'] || 'Imported Goods').trim();
    const productLink = String(rowData['Product Link'] || '').trim();
    const orderDate = parseExcelDate(rowData['Order Date']);

    const productCostInr = parseExcelNumber(rowData['Product Cost (INR)'], 0);
    const deliveryChargeInr = parseExcelNumber(rowData['Delivery Charge (INR)'], 0);
    const customsChargeNpr = parseExcelNumber(rowData['Customs Charge (NPR)'], 0);
    const serviceChargeNpr = parseExcelNumber(rowData['Your Service Charge (NPR)'], 0);
    const totalCostNpr = parseExcelNumber(rowData['Total Cost (NPR)'], 0);
    const customerPaidAmountNpr = parseExcelNumber(rowData['Customer Paid Amount (NPR)'], totalCostNpr);
    const advanceReceivedNpr = parseExcelNumber(rowData['Advance Received (NPR)'], 0);

    let codAmountNpr = parseExcelNumber(rowData['COD Amount (NPR)'], -1);
    if (codAmountNpr < 0) {
      codAmountNpr = Math.max(0, customerPaidAmountNpr - advanceReceivedNpr);
    }

    const profitNpr = parseExcelNumber(rowData['Profit (NPR)'], serviceChargeNpr);
    const orderStatusStr = String(rowData['Order Status'] || 'Delivered').trim();
    const paymentStatusStr = String(rowData['Payment Status'] || 'COD Collected').trim();

    const warehouseDate = rowData['Warehouse Received Date'] ? parseExcelDate(rowData['Warehouse Received Date']) : null;
    const dispatchDate = rowData['Nepal Dispatch Date'] ? parseExcelDate(rowData['Nepal Dispatch Date']) : null;
    const deliveredDate = rowData['Delivered Date'] ? parseExcelDate(rowData['Delivered Date']) : null;
    const remarks = String(rowData['Remarks'] || '').trim();

    const orderNumber = rawOrderId ? `ION-${rawOrderId}` : `ION-HIST-${String(sn).padStart(4, '0')}`;

    try {
      // 1. Duplicate check
      const existing = await prisma.order.findFirst({
        where: {
          OR: [
            { orderNumber },
            { indianMerchantOrderId: rawOrderId ? rawOrderId : undefined },
          ].filter(Boolean),
        },
      });

      if (existing) {
        skippedCount++;
        results.push({
          rowNumber: r,
          sn,
          orderNumber,
          customerName,
          phone,
          productName: productTitle,
          totalNpr: totalCostNpr,
          status: 'SKIPPED_DUPLICATE',
          reason: `Order already exists in DB (${existing.orderNumber}). Record preserved.`,
        });
        continue;
      }

      // 2. Customer account
      let customer = await prisma.user.findFirst({
        where: {
          OR: [
            { phone: normPhone.isValid ? normPhone.e164 : phone },
            { fullName: customerName },
          ],
        },
      });

      if (!customer) {
        const placeholderEmail = normPhone.isValid
          ? `${normPhone.national}@customer.importinnepal.com`
          : `customer_${sn}_${Date.now()}@importinnepal.com`;

        customer = await prisma.user.create({
          data: {
            fullName: customerName,
            phone: normPhone.isValid ? normPhone.e164 : phone,
            email: placeholderEmail,
            role: 'CUSTOMER',
            isPhoneVerified: false,
            isActive: true,
          },
        });
      }

      const addressCount = await prisma.address.count({ where: { userId: customer.id } });
      if (addressCount === 0) {
        await prisma.address.create({
          data: {
            userId: customer.id,
            recipientName: customerName,
            phone: normPhone.isValid ? normPhone.e164 : phone,
            province: 'Bagmati',
            district: 'Kathmandu',
            municipalityWard: 'Kathmandu Metropolitan',
            streetAddress: 'Kathmandu, Nepal',
            isDefault: true,
          },
        });
      }

      let platformName = 'Amazon India';
      if (productLink.includes('flipkart.com')) platformName = 'Flipkart';
      else if (productLink.includes('meesho.com')) platformName = 'Meesho';
      else if (productLink.includes('myntra.com')) platformName = 'Myntra';
      else if (productLink.includes('ajio.com')) platformName = 'Ajio';

      const dbOrderStatus = mapOrderStatus(orderStatusStr);
      const dbPaymentStatus = mapPaymentStatus(paymentStatusStr, codAmountNpr);

      const newOrder = await prisma.order.create({
        data: {
          orderNumber,
          customerId: customer.id,
          shippingAddressSnapshot: JSON.stringify({
            recipientName: customerName,
            phone: normPhone.isValid ? normPhone.e164 : phone,
            province: 'Bagmati',
            district: 'Kathmandu',
            streetAddress: 'Kathmandu Delivery Hub',
          }),
          subtotalInr: productCostInr,
          exchangeRateApplied: 1.6,
          subtotalNpr: Math.round(productCostInr * 1.6 * 100) / 100,
          totalCustomsNpr: customsChargeNpr,
          totalServiceNpr: serviceChargeNpr,
          totalWeightKg: 1.0,
          internationalFreightNpr: Math.round(deliveryChargeInr * 1.6 * 100) / 100,
          nepalDeliveryNpr: 150.0,
          grandTotalNpr: totalCostNpr,
          advanceRequiredNpr: advanceReceivedNpr,
          advancePaidNpr: advanceReceivedNpr,
          codRemainingNpr: codAmountNpr,
          customerPaidAmountNpr,
          profitNpr,
          warehouseReceivedDate: warehouseDate,
          nepalDispatchDate: dispatchDate,
          deliveredDate: deliveredDate,
          status: dbOrderStatus,
          paymentStatus: dbPaymentStatus,
          indianMerchantOrderId: rawOrderId || null,
          customerNotes: remarks || null,
          internalAdminNotes: `Imported from Excel workbook (Row ${r}, S.N ${sn}). Original payment: ${paymentStatusStr}. Status: ${orderStatusStr}.`,
          source: 'EXCEL_IMPORT',
          excelRowNumber: r,
          linkingStatus: 'VERIFIED',
          createdAt: orderDate,
          items: {
            create: [
              {
                platformName,
                productTitle,
                productUrl: productLink || '',
                productImageUrl: '/uploads/sample-product.jpg',
                unitPriceInr: productCostInr,
                quantity: 1,
                totalPriceInr: productCostInr,
                weightKg: 1.0,
                customsPercent: totalCostNpr > 0 ? Math.round((customsChargeNpr / (productCostInr * 1.6 || 1)) * 100) : 12,
                servicePercent: totalCostNpr > 0 ? Math.round((serviceChargeNpr / (productCostInr * 1.6 || 1)) * 100) : 10,
                itemTotalNpr: totalCostNpr,
                createdAt: orderDate,
              },
            ],
          },
          statusHistory: {
            create: [
              {
                toStatus: 'PENDING_PAYMENT_PROOF',
                customerNote: 'Order recorded.',
                createdAt: orderDate,
              },
              ...(advanceReceivedNpr > 0
                ? [
                    {
                      toStatus: 'PAYMENT_VERIFIED',
                      customerNote: `Advance of NPR ${advanceReceivedNpr.toLocaleString()} confirmed.`,
                      createdAt: orderDate,
                    },
                  ]
                : []),
              ...(warehouseDate
                ? [
                    {
                      toStatus: 'RECEIVED_INDIAN_WAREHOUSE',
                      customerNote: 'Parcel received at Indian border warehouse.',
                      createdAt: warehouseDate,
                    },
                  ]
                : []),
              ...(dispatchDate
                ? [
                    {
                      toStatus: 'OUT_FOR_DELIVERY',
                      customerNote: 'Dispatched for local delivery in Nepal.',
                      createdAt: dispatchDate,
                    },
                  ]
                : []),
              ...(deliveredDate
                ? [
                    {
                      toStatus: 'DELIVERED',
                      customerNote: `Delivered successfully. COD collected: NPR ${codAmountNpr.toLocaleString()}.`,
                      createdAt: deliveredDate,
                    },
                  ]
                : []),
            ],
          },
        },
      });

      importedCount++;
      results.push({
        rowNumber: r,
        sn,
        orderNumber: newOrder.orderNumber,
        customerName,
        phone,
        productName: productTitle,
        totalNpr: totalCostNpr,
        status: 'IMPORTED',
      });
    } catch (err) {
      failedCount++;
      errors.push({ rowNumber: r, error: err.message });
      results.push({
        rowNumber: r,
        sn,
        orderNumber,
        customerName,
        phone,
        productName: productTitle,
        totalNpr: totalCostNpr,
        status: 'FAILED',
        reason: err.message,
      });
    }
  }

  console.log('================ MIGRATION REPORT ================');
  console.log(`Total Rows Processed: ${results.length}`);
  console.log(`✅ Successfully Imported: ${importedCount}`);
  console.log(`⏭️  Skipped (Duplicates): ${skippedCount}`);
  console.log(`❌ Failed Rows: ${failedCount}`);

  console.log('\n--- Records Detail ---');
  results.forEach(r => {
    const sym = r.status === 'IMPORTED' ? '✅' : r.status === 'SKIPPED_DUPLICATE' ? '⏭️' : '❌';
    console.log(`${sym} [Row ${r.rowNumber}] SN:${r.sn} | Order: ${r.orderNumber} | Customer: ${r.customerName} (${r.phone}) | Total: NPR ${r.totalNpr} | ${r.status}`);
  });

  console.log('\n==================================================');
}

runMigration()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
