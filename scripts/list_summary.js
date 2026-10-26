const ExcelJS = require('exceljs');
const path = require('path');

async function run() {
  const filePath = path.join(__dirname, '..', 'data', 'historical_orders.xlsx');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);
  const sheet = workbook.getWorksheet('Orders');

  const headers = [];
  sheet.getRow(1).eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber] = String(cell.value || '').trim();
  });

  const orders = [];
  for (let r = 2; r <= 35; r++) {
    const row = sheet.getRow(r);
    const customerName = row.getCell(3).value;
    if (!customerName) continue;

    const o = { rowNumber: r };
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      let val = cell.value;
      if (val && typeof val === 'object') {
        if (val.result !== undefined) val = val.result;
        else if (val.text !== undefined) val = val.text;
        else if (val.richText) val = val.richText.map(t => t.text).join('');
        else if (val instanceof Date) val = val.toISOString().split('T')[0];
      }
      const header = headers[colNumber] || `col_${colNumber}`;
      o[header] = val;
    });
    orders.push(o);
  }

  console.log(`\n================ TOTAL EXTRACTED ORDERS: ${orders.length} ================\n`);
  orders.forEach((o, i) => {
    console.log(
      `#${String(i + 1).padStart(2, ' ')} | SN:${o['S.N']} | ID: ${String(o['Order ID'] || 'BLANK').padEnd(10, ' ')} | ` +
      `Customer: ${String(o['Customer Name']).padEnd(18, ' ')} | Phone: ${String(o['Phone Number']).padEnd(11, ' ')} | ` +
      `Date: ${String(o['Order Date']).padEnd(10, ' ')} | Total: Rs.${String(o['Total Cost (NPR)']).padEnd(7, ' ')} | ` +
      `Adv: Rs.${String(o['Advance Received (NPR)']).padEnd(5, ' ')} | COD: Rs.${String(o['COD Amount (NPR)']).padEnd(6, ' ')} | ` +
      `Status: ${String(o['Order Status'] || 'N/A').padEnd(18, ' ')} | Remarks: ${o['Remarks'] || '-'}`
    );
  });
}

run().catch(console.error);
