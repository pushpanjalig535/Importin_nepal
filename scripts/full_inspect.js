const ExcelJS = require('exceljs');
const path = require('path');

async function fullInspection() {
  const filePath = path.join(__dirname, '..', 'data', 'historical_orders.xlsx');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const sheet = workbook.getWorksheet('Orders');
  console.log(`=== FULL COLUMN HEADERS (Row 1) ===`);
  const headers = [];
  sheet.getRow(1).eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber] = cell.value;
    console.log(`Col ${colNumber}: "${cell.value}"`);
  });

  console.log(`\n=== DATA ROWS ===`);
  let validRowCount = 0;
  for (let r = 2; r <= 100; r++) {
    const row = sheet.getRow(r);
    const sn = row.getCell(1).value;
    const orderId = row.getCell(2).value;
    const name = row.getCell(3).value;

    if (!sn && !orderId && !name) continue;
    validRowCount++;

    const rowObj = {};
    row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
      let val = cell.value;
      if (val && typeof val === 'object') {
        if (val.result !== undefined) val = val.result;
        else if (val.text !== undefined) val = val.text;
        else if (val instanceof Date) val = val.toISOString().split('T')[0];
      }
      const headerName = headers[colNumber] || `Col_${colNumber}`;
      rowObj[headerName] = val;
    });

    console.log(`[Row ${r}] Order ID: ${rowObj['Order ID']} | Customer: ${rowObj['Customer Name']} | Phone: ${rowObj['Phone Number']}`);
    console.log(JSON.stringify(rowObj, null, 2));
    console.log('--------------------------------------------------');
  }

  console.log(`\nTotal actual order data rows found: ${validRowCount}`);
}

fullInspection().catch(console.error);
