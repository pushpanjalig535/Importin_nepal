const ExcelJS = require('exceljs');
const path = require('path');

async function inspectWorkbook() {
  const filePath = path.join(__dirname, '..', 'data', 'historical_orders.xlsx');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  console.log('=== WORKBOOK WORKSHEETS ===');
  workbook.worksheets.forEach((sheet, idx) => {
    console.log(`Sheet ${idx + 1}: "${sheet.name}" (Row count: ${sheet.rowCount}, Col count: ${sheet.columnCount})`);
  });

  // Inspect each sheet in detail
  for (const sheet of workbook.worksheets) {
    console.log(`\n========================================`);
    console.log(`INSPECTING SHEET: "${sheet.name}"`);
    console.log(`Total rows reported: ${sheet.rowCount}`);

    // Print first 5 rows to see headers and structure
    console.log('\nFirst 5 rows:');
    for (let r = 1; r <= Math.min(10, sheet.rowCount); r++) {
      const row = sheet.getRow(r);
      const values = [];
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        let val = cell.value;
        if (val && typeof val === 'object') {
          if (val.result !== undefined) val = `[Formula: ${val.formula} => ${val.result}]`;
          else if (val.text !== undefined) val = `[Text: ${val.text}]`;
          else if (val instanceof Date) val = val.toISOString();
        }
        values.push(`C${colNumber}: ${JSON.stringify(val)}`);
      });
      console.log(`Row ${r} (${values.length} cells):`, values.slice(0, 15).join(' | '));
    }
  }
}

inspectWorkbook().catch(console.error);
