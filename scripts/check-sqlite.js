const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient({
  datasources: { db: { url: 'file:../prisma/dev.db' } }
});

async function main() {
  try {
    const user = await p.user.findFirst();
    console.log('SUCCESS! Found user:', user ? user.fullName : 'No users in DB');
  } catch (e) {
    console.error('FAILED:', e.message);
  } finally {
    await p.$disconnect();
  }
}

main();
