import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// Fallback to the production PostgreSQL URL if DATABASE_URL in runtime is empty or incorrectly set to file:
const FALLBACK_PG_URL =
  'postgres://3e2b5dd15f880c8816d15f5ee0e59e64063cd87d8cf9c906db2f72f65a06e8f2:sk_n8Y3ei_xp-3_dMN65VoQQ@pooled.db.prisma.io:5432/postgres?sslmode=require';

function getValidDatabaseUrl(): string {
  const envUrl = process.env.DATABASE_URL?.trim();
  if (envUrl && (envUrl.startsWith('postgresql://') || envUrl.startsWith('postgres://'))) {
    return envUrl;
  }
  return FALLBACK_PG_URL;
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: {
      db: {
        url: getValidDatabaseUrl(),
      },
    },
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
