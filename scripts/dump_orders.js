const ExcelJS = require('exceljs');
const path = require('path');

async function dumpRows() {
  const filePath = path.join(__dirname, '..', 'data', 'historical_orders.xlsx');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);
  const sheet = workbook.getWorksheet('Orders');

  const headers = [];
  sheet.getRow(1).eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber] = String(cell.value || '').trim();
  });

  const orders = [];
  for (let r = 2; r <= 50; r++) {
    const row = sheet.getRow(r);
    const customerName = row.getCell(3).value;
    if (!customerName) continue; // Skip blank templates

    const data = { rowNumber: r };
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      let val = cell.value;
      if (val && typeof val === 'object') {
        if (val.result !== undefined) val = val.result;
        else if (val.text !== undefined) val = val.text;
        else if (val.richText) val = val.richText.map(t => t.text).join('');
        else if (val instanceof Date) val = val.toISOString();
      }
      const header = headers[colNumber] || `col_${colNumber}`;
      data[header] = val;
    });
    orders.push(data);
  }

  console.log(`Extracted ${orders.length} real historical orders.`);
  console.log(JSON.stringify(orders, null, 2));
}

dumpRows().catch(console.error);
