const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function check() {
  try {
    const users = await prisma.user.findMany({ take: 3 });
    console.log('Database connected! User count:', users.length);
  } catch (err) {
    console.error('Database connection error:', err.message);
  } finally {
    await prisma.$disconnect();
  }
}

check();
