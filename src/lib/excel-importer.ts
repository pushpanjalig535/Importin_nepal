import ExcelJS from 'exceljs';
import { prisma } from './prisma';
import { normalizePhoneNumber } from './phone';

export interface ImportRowResult {
  rowNumber: number;
  sn: number;
  orderNumber: string;
  customerName: string;
  phone: string;
  productName: string;
  totalNpr: number;
  status: 'IMPORTED' | 'SKIPPED_DUPLICATE' | 'FAILED';
  reason?: string;
}

export interface ImportSummary {
  totalRows: number;
  imported: number;
  skipped: number;
  failed: number;
  results: ImportRowResult[];
  errors: Array<{ rowNumber: number; error: string; rowData?: any }>;
}

/**
 * Robust date parser handling Date objects, ISO strings, and DD/MM/YYYY formats
 */
export function parseExcelDate(val: any): Date {
  if (!val) return new Date();
  if (val instanceof Date) return val;

  const str = String(val).trim();
  if (!str) return new Date();

  // Handle DD/MM/YYYY
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(str)) {
    const parts = str.split('/');
    const day = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const year = parseInt(parts[2], 10);
    const d = new Date(Date.UTC(year, month, day));
    if (!isNaN(d.getTime())) return d;
  }

  // Handle ISO or standard strings
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) return parsed;

  return new Date();
}

/**
 * Safely extracts number from Excel cell (handles formulas, objects, strings)
 */
export function parseExcelNumber(val: any, fallback = 0): number {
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

/**
 * Maps Excel status text to standard database OrderStatus enum
 */
export function mapOrderStatus(statusText: string): string {
  const s = String(statusText || '').toLowerCase().trim();
  if (s.includes('delivered')) return 'DELIVERED';
  if (s.includes('out for delivery')) return 'OUT_FOR_DELIVERY';
  if (s.includes('warehouse')) return 'RECEIVED_INDIAN_WAREHOUSE';
  if (s.includes('purchased') || s.includes('ordered')) return 'ORDERED_IN_INDIA';
  if (s.includes('shipped') || s.includes('transit') || s.includes('border')) return 'IN_TRANSIT_TO_BORDER';
  if (s.includes('customs')) return 'CUSTOMS_CLEARING';
  if (s.includes('cancel')) return 'CANCELLED';
  return 'DELIVERED'; // Default for historical fulfilled orders
}

/**
 * Maps Excel payment status text to standard database PaymentStatus enum
 */
export function mapPaymentStatus(paymentText: string, codRemaining: number): string {
  const p = String(paymentText || '').toLowerCase().trim();
  if (p.includes('collected') || p.includes('paid') || codRemaining <= 0) return 'FULLY_PAID';
  if (p.includes('advance') || p.includes('partial')) return 'PARTIALLY_PAID';
  return 'UNDER_REVIEW';
}

/**
 * Processes an Excel workbook buffer and securely imports historical records
 */
export async function importOrdersFromExcel(
  buffer: Buffer,
  adminUserId?: string
): Promise<ImportSummary> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as any);

  const sheet = workbook.getWorksheet('Orders') || workbook.worksheets[0];
  if (!sheet) {
    throw new Error('Could not find "Orders" worksheet in the uploaded workbook.');
  }

  const headers: { [col: number]: string } = {};
  sheet.getRow(1).eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber] = String(cell.value || '').trim();
  });

  const results: ImportRowResult[] = [];
  const errors: Array<{ rowNumber: number; error: string; rowData?: any }> = [];
  let importedCount = 0;
  let skippedCount = 0;
  let failedCount = 0;

  // Process rows 2 onwards
  for (let r = 2; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const snRaw = row.getCell(1).value;
    const customerNameRaw = row.getCell(3).value;

    // Skip empty placeholder template rows
    if (!customerNameRaw && !snRaw) {
      continue;
    }

    const rowData: any = { rowNumber: r };
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      let val: any = cell.value;
      if (val && typeof val === 'object') {
        if (val instanceof Date) val = val.toISOString();
        else if (val.result !== undefined) val = val.result;
        else if (val.text !== undefined) val = val.text;
        else if (val.richText) val = val.richText.map((t: any) => t.text).join('');
      }
      const header = headers[colNumber] || `col_${colNumber}`;
      rowData[header] = val;
    });

    const sn = parseExcelNumber(rowData['S.N'], r - 1);
    const customerName = String(rowData['Customer Name'] || '').trim();
    if (!customerName) {
      continue; // Skip if no customer name
    }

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

    // Calculate COD amount accurately
    let codAmountNpr = parseExcelNumber(rowData['COD Amount (NPR)'], -1);
    if (codAmountNpr < 0) {
      codAmountNpr = Math.max(0, customerPaidAmountNpr - advanceReceivedNpr);
    }

    const profitNpr = parseExcelNumber(rowData['Profit (NPR)'], serviceChargeNpr);
    const orderStatusStr = String(rowData['Order Status'] || 'Delivered').trim();
    const paymentStatusStr = String(rowData['Payment Status'] || 'COD Collected').trim();

    const warehouseDate = rowData['Warehouse Received Date']
      ? parseExcelDate(rowData['Warehouse Received Date'])
      : null;
    const dispatchDate = rowData['Nepal Dispatch Date']
      ? parseExcelDate(rowData['Nepal Dispatch Date'])
      : null;
    const deliveredDate = rowData['Delivered Date']
      ? parseExcelDate(rowData['Delivered Date'])
      : null;

    const remarks = String(rowData['Remarks'] || '').trim();

    // Construct primary business identifier
    const orderNumber = rawOrderId
      ? `ION-${rawOrderId}`
      : `ION-HIST-${String(sn).padStart(4, '0')}`;

    try {
      // 1. DUPLICATE CHECK: Avoid importing the same order twice
      const existingOrder = await prisma.order.findFirst({
        where: {
          OR: [
            { orderNumber },
            { indianMerchantOrderId: rawOrderId ? rawOrderId : undefined },
            {
              AND: [
                { subtotalInr: productCostInr },
                { grandTotalNpr: totalCostNpr },
                { customerNotes: remarks ? { contains: remarks } : undefined },
              ],
            },
          ].filter(Boolean) as any,
        },
      });

      if (existingOrder) {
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
          reason: `Order already exists in database (${existingOrder.orderNumber}). Preserving existing record.`,
        });
        continue;
      }

      // 2. CUSTOMER ACCOUNT RECONCILIATION
      // Find or create customer account by normalized phone or name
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

      // Never insert a fake placeholder address. Address remains empty until explicitly provided by customer.

      // 3. IDENTIFY PLATFORM NAME FROM PRODUCT LINK
      let platformName = 'Amazon India';
      if (productLink.includes('flipkart.com')) platformName = 'Flipkart';
      else if (productLink.includes('meesho.com')) platformName = 'Meesho';
      else if (productLink.includes('myntra.com')) platformName = 'Myntra';
      else if (productLink.includes('ajio.com')) platformName = 'Ajio';

      // 4. MAP ORDER & PAYMENT STATUS
      const dbOrderStatus = mapOrderStatus(orderStatusStr);
      const dbPaymentStatus = mapPaymentStatus(paymentStatusStr, codAmountNpr);

      // 5. CREATE IMMUTABLE ORDER RECORD
      const newOrder = await prisma.order.create({
        data: {
          orderNumber,
          customerId: customer.id,
          shippingAddressSnapshot: JSON.stringify({
            recipientName: customerName,
            phone: normPhone.isValid ? normPhone.e164 : phone,
            isRecorded: false,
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
          internalAdminNotes: `Imported from Excel workbook (Row ${r}, S.N ${sn}). Original payment status: ${paymentStatusStr}. Original order status: ${orderStatusStr}.`,
          source: 'EXCEL_IMPORT',
          excelRowNumber: r,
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
    } catch (rowErr: any) {
      failedCount++;
      errors.push({
        rowNumber: r,
        error: rowErr.message,
        rowData,
      });
      results.push({
        rowNumber: r,
        sn,
        orderNumber,
        customerName,
        phone,
        productName: productTitle,
        totalNpr: totalCostNpr,
        status: 'FAILED',
        reason: rowErr.message,
      });
    }
  }

  // Audit log the migration
  if (adminUserId) {
    await prisma.auditLog.create({
      data: {
        userId: adminUserId,
        action: 'EXCEL_MIGRATION_EXECUTED',
        entityName: 'Order',
        newValue: JSON.stringify({
          importedCount,
          skippedCount,
          failedCount,
          totalRows: results.length,
        }),
      },
    });
  }

  return {
    totalRows: results.length,
    imported: importedCount,
    skipped: skippedCount,
    failed: failedCount,
    results,
    errors,
  };
}
