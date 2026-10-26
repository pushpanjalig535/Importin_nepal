const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const allOrders = await prisma.order.findMany({
    include: {
      customer: true,
      items: true,
      shippingAddress: true,
    }
  });

  console.log(`TOTAL ORDERS: ${allOrders.length}`);
  for (const o of allOrders) {
    console.log(`[${o.orderNumber}] source=${o.source} status=${o.status} customer="${o.customer?.fullName}" (${o.customer?.email}) phone=${o.customer?.phone} total=${o.grandTotalNpr} items=${o.items.length}`);
    if (o.shippingAddressSnapshot && o.shippingAddressSnapshot !== '{}') {
      console.log(`   Address Snapshot: ${o.shippingAddressSnapshot}`);
    } else {
      console.log(`   Address Snapshot: NONE/EMPTY`);
    }
  }
}

main().then(() => prisma.$disconnect()).catch(err => {
  console.error(err);
  prisma.$disconnect();
});
