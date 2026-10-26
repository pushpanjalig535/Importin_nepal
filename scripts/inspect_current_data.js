const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function inspect() {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
      fullName: true,
      phone: true,
      role: true,
      isPhoneVerified: true,
      createdAt: true,
      _count: { select: { orders: true, addresses: true } }
    }
  });
  console.log(`=== USERS (${users.length}) ===`);
  console.table(users.map(u => ({
    id: u.id.slice(0, 8),
    email: u.email,
    name: u.fullName,
    phone: u.phone,
    role: u.role,
    orders: u._count.orders,
    addrs: u._count.addresses
  })));

  const orders = await prisma.order.findMany({
    select: {
      id: true,
      orderNumber: true,
      source: true,
      customer: { select: { fullName: true, phone: true } },
      shippingAddress: { select: { recipientName: true, streetAddress: true, district: true } },
      shippingAddressId: true,
      shippingAddressSnapshot: true,
      grandTotalNpr: true
    }
  });
  console.log(`=== ORDERS (${orders.length}) ===`);
  console.table(orders.map(o => ({
    num: o.orderNumber,
    src: o.source,
    cust: o.customer?.fullName,
    phone: o.customer?.phone,
    hasSnap: o.shippingAddressSnapshot && o.shippingAddressSnapshot !== '{}' ? 'YES' : 'NO',
    snapPreview: o.shippingAddressSnapshot ? o.shippingAddressSnapshot.slice(0, 35) : 'NONE',
    total: o.grandTotalNpr
  })));

  const addrs = await prisma.address.findMany();
  console.log(`=== SAVED ADDRESSES (${addrs.length}) ===`);
  console.table(addrs);
}

inspect().then(() => prisma.$disconnect()).catch(err => {
  console.error(err);
  prisma.$disconnect();
});
