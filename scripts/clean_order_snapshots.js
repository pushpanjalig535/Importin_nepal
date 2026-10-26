const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const historical = await prisma.order.findMany({ where: { source: 'EXCEL_IMPORT' } });
  for (const o of historical) {
    let snap = {};
    try { snap = JSON.parse(o.shippingAddressSnapshot); } catch {}
    await prisma.order.update({
      where: { id: o.id },
      data: {
        shippingAddressSnapshot: JSON.stringify({
          recipientName: snap.recipientName || '',
          phone: snap.phone || '',
          isRecorded: false,
        }),
      },
    });
  }
  console.log(`Cleaned address snapshots for ${historical.length} historical orders.`);
}

main().then(() => prisma.$disconnect()).catch(err => {
  console.error(err);
  prisma.$disconnect();
});
