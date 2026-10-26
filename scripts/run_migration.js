const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Pure script version of excel-importer for CLI execution
const { importOrdersFromExcel } = require('../src/lib/excel-importer');

async function main() {
  console.log('=== STARTING HISTORICAL EXCEL DATA MIGRATION ===');
  const filePath = path.join(__dirname, '..', 'data', 'historical_orders.xlsx');

  if (!fs.existsSync(filePath)) {
    console.error('File not found:', filePath);
    process.exit(1);
  }

  const buffer = fs.readFileSync(filePath);

  // Find admin user ID for audit log
  const admin = await prisma.user.findFirst({
    where: { role: 'SUPER_ADMIN' },
  });

  const summary = await importOrdersFromExcel(buffer, admin ? admin.id : undefined);

  console.log('\n================ MIGRATION REPORT ================');
  console.log(`Total Rows Processed: ${summary.totalRows}`);
  console.log(`✅ Successfully Imported: ${summary.imported}`);
  console.log(`⏭️  Skipped (Duplicates): ${summary.skipped}`);
  console.log(`❌ Failed Rows: ${summary.failed}`);

  console.log('\n--- Imported Records Breakdown ---');
  summary.results.forEach((r) => {
    const symbol = r.status === 'IMPORTED' ? '✅' : r.status === 'SKIPPED_DUPLICATE' ? '⏭️' : '❌';
    console.log(
      `${symbol} [Row ${r.rowNumber}] SN:${r.sn} | Order: ${r.orderNumber} | Customer: ${r.customerName} (${r.phone}) | Total: NPR ${r.totalNpr} | Status: ${r.status}${r.reason ? ` (${r.reason})` : ''}`
    );
  });

  if (summary.errors.length > 0) {
    console.log('\n--- Migration Errors ---');
    console.log(JSON.stringify(summary.errors, null, 2));
  }

  console.log('==================================================');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
