import ExcelJS from 'exceljs';

export interface OrderExportData {
  orderNumber: string;
  createdAt: Date;
  customerName: string;
  customerPhone: string;
  district: string;
  platformName: string;
  productTitle: string;
  productUrl: string;
  unitPriceInr: number;
  exchangeRate: number;
  subtotalNpr: number;
  customsPercent: number;
  customsNpr: number;
  servicePercent: number;
  serviceNpr: number;
  weightKg: number;
  freightNpr: number;
  nepalDeliveryNpr: number;
  grandTotalNpr: number;
  advanceRequiredNpr: number;
  advancePaidNpr: number;
  codRemainingNpr: number;
  paymentMethodAndRef: string;
  paymentStatus: string;
  orderStatus: string;
  indianMerchantOrderId: string;
  nepalCourierInfo: string;
}

export async function generateOrdersWorkbook(orders: OrderExportData[]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Import in Nepal Enterprise System';
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet('Order Tracker', {
    views: [{ state: 'frozen', ySplit: 3, xSplit: 2 }],
  });

  // Title Row
  worksheet.mergeCells('A1:AC1');
  const titleCell = worksheet.getCell('A1');
  titleCell.value = 'IMPORT IN NEPAL — ORDER FULFILLMENT & FINANCIAL TRACKER';
  titleCell.font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0F2C59' }, // Navy Blue
  };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  worksheet.getRow(1).height = 36;

  // Header Definition
  const headers = [
    { header: 'SN', key: 'sn', width: 6 },
    { header: 'Order ID', key: 'orderNumber', width: 16 },
    { header: 'Order Date', key: 'date', width: 14 },
    { header: 'Customer Name', key: 'customerName', width: 20 },
    { header: 'Contact Phone', key: 'customerPhone', width: 16 },
    { header: 'Destination District', key: 'district', width: 18 },
    { header: 'Platform', key: 'platformName', width: 15 },
    { header: 'Product Name', key: 'productTitle', width: 35 },
    { header: 'Product Link', key: 'productUrl', width: 25 },
    { header: 'Price (INR)', key: 'priceInr', width: 13 },
    { header: 'Exchange Rate', key: 'exchangeRate', width: 14 },
    { header: 'Base Price (NPR)', key: 'baseNpr', width: 16 },
    { header: 'Customs %', key: 'customsPercent', width: 12 },
    { header: 'Customs (NPR)', key: 'customsNpr', width: 15 },
    { header: 'Service %', key: 'servicePercent', width: 12 },
    { header: 'Service Fee (NPR)', key: 'serviceNpr', width: 16 },
    { header: 'Weight (kg)', key: 'weightKg', width: 12 },
    { header: 'Freight (NPR)', key: 'freightNpr', width: 14 },
    { header: 'Nepal Delivery (NPR)', key: 'nepalDeliveryNpr', width: 18 },
    { header: 'Grand Total (NPR)', key: 'grandTotalNpr', width: 18 },
    { header: 'Advance Required (NPR)', key: 'advanceRequiredNpr', width: 20 },
    { header: 'Advance Verified (NPR)', key: 'advancePaidNpr', width: 20 },
    { header: 'Remaining COD (NPR)', key: 'codRemainingNpr', width: 20 },
    { header: 'Payment Method & UTR', key: 'paymentMethodAndRef', width: 25 },
    { header: 'Payment Status', key: 'paymentStatus', width: 16 },
    { header: 'Order Status', key: 'orderStatus', width: 24 },
    { header: 'Indian Merchant Order ID', key: 'indianMerchantOrderId', width: 25 },
    { header: 'Nepal Courier & Tracking', key: 'nepalCourierInfo', width: 25 },
    { header: 'Gross Margin (NPR)', key: 'grossMarginNpr', width: 18 },
  ];

  worksheet.columns = headers;

  // Format Header Row (Row 2 is spacer or actual header row)
  const headerRow = worksheet.getRow(2);
  headerRow.values = headers.map(h => h.header);
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E3A8A' },
    };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFA0AEC0' } },
      left: { style: 'thin', color: { argb: 'FFA0AEC0' } },
      bottom: { style: 'medium', color: { argb: 'FF000000' } },
      right: { style: 'thin', color: { argb: 'FFA0AEC0' } },
    };
  });

  // Populate Order Rows
  let rowIndex = 3;
  orders.forEach((o, index) => {
    const row = worksheet.getRow(rowIndex);
    const dateStr = o.createdAt ? new Date(o.createdAt).toISOString().split('T')[0] : '';
    
    row.values = [
      index + 1,
      o.orderNumber,
      dateStr,
      o.customerName,
      o.customerPhone,
      o.district,
      o.platformName,
      o.productTitle,
      o.productUrl ? { text: 'View Product', hyperlink: o.productUrl } : '',
      o.unitPriceInr,
      o.exchangeRate,
      o.subtotalNpr,
      o.customsPercent ? `${o.customsPercent}%` : '',
      o.customsNpr,
      o.servicePercent ? `${o.servicePercent}%` : '',
      o.serviceNpr,
      o.weightKg,
      o.freightNpr,
      o.nepalDeliveryNpr,
      o.grandTotalNpr,
      o.advanceRequiredNpr,
      o.advancePaidNpr,
      o.codRemainingNpr,
      o.paymentMethodAndRef,
      o.paymentStatus,
      o.orderStatus,
      o.indianMerchantOrderId || 'N/A',
      o.nepalCourierInfo || 'Pending Dispatch',
      o.serviceNpr, // Gross margin is service charge
    ];

    // Alignments and zebra striping
    row.height = 22;
    row.eachCell((cell, colNumber) => {
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };

      if (rowIndex % 2 === 0) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF8FAFC' },
        };
      }

      // Numbers formatting
      if ([10, 12, 14, 16, 18, 19, 20, 21, 22, 23, 29].includes(colNumber)) {
        cell.numFmt = '#,##0.00';
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      } else if ([1, 2, 3, 5, 11, 13, 15, 17, 25, 26].includes(colNumber)) {
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      } else {
        cell.alignment = { horizontal: 'left', vertical: 'middle' };
      }
    });

    rowIndex++;
  });

  // Totals Summary Row
  if (orders.length > 0) {
    const totalRow = worksheet.getRow(rowIndex);
    totalRow.height = 26;
    totalRow.getCell(8).value = 'TOTALS:';
    totalRow.getCell(8).font = { bold: true };
    totalRow.getCell(8).alignment = { horizontal: 'right', vertical: 'middle' };

    // Grand total sum
    totalRow.getCell(20).value = { formula: `SUM(T3:T${rowIndex - 1})` };
    totalRow.getCell(20).numFmt = '#,##0.00';
    totalRow.getCell(20).font = { bold: true };

    // Advance Verified sum
    totalRow.getCell(22).value = { formula: `SUM(V3:V${rowIndex - 1})` };
    totalRow.getCell(22).numFmt = '#,##0.00';
    totalRow.getCell(22).font = { bold: true };

    // Remaining COD sum
    totalRow.getCell(23).value = { formula: `SUM(W3:W${rowIndex - 1})` };
    totalRow.getCell(23).numFmt = '#,##0.00';
    totalRow.getCell(23).font = { bold: true };

    // Total Margin sum
    totalRow.getCell(29).value = { formula: `SUM(AC3:AC${rowIndex - 1})` };
    totalRow.getCell(29).numFmt = '#,##0.00';
    totalRow.getCell(29).font = { bold: true };

    totalRow.eachCell((cell) => {
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF000000' } },
        bottom: { style: 'double', color: { argb: 'FF000000' } },
      };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFFEF3C7' }, // light yellow highlight
      };
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
