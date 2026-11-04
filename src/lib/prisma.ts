import { PrismaClient } from '@prisma/client';
import path from 'path';
import fs from 'fs';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function getDatabaseUrl(): string {
  if (process.env.DATABASE_URL && process.env.DATABASE_URL.trim() !== '') {
    return process.env.DATABASE_URL.trim();
  }

  // Fallback: search well-known paths for the bundled SQLite database.
  // Order matters: Netlify Lambda runtime paths are tried first, then local dev paths.
  const possiblePaths = [
    // Netlify Lambda: deployed files land at /var/task
    '/var/task/prisma/dev.db',
    // Netlify build intermediate directory
    '/opt/build/repo/prisma/dev.db',
    // Standard CWD-relative paths (local dev & some CI)
    path.resolve(process.cwd(), 'prisma', 'dev.db'),
    path.resolve(process.cwd(), 'prisma', 'dev.db.bak'),
    // __dirname-relative paths (bundled Next.js server output)
    path.resolve(__dirname, '..', '..', 'prisma', 'dev.db'),
    path.resolve(__dirname, '..', '..', '..', 'prisma', 'dev.db'),
    path.resolve(__dirname, '..', '..', 'prisma', 'dev.db.bak'),
  ];

  for (const p of possiblePaths) {
    try {
      if (fs.existsSync(p)) {
        console.log(`[prisma] Using database at: ${p}`);
        return `file:${p}`;
      }
    } catch {
      // existsSync can throw in some restricted environments; continue to next path
    }
  }

  // Final fallback – use cwd-relative path and let Prisma surface a clear error
  const fallback = path.resolve(process.cwd(), 'prisma', 'dev.db');
  console.warn(`[prisma] Database file not found in any searched path. Falling back to: ${fallback}`);
  return `file:${fallback}`;
}

const dbUrl = getDatabaseUrl();

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: {
      db: {
        url: dbUrl,
      },
    },
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
