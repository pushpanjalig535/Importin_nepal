import { PrismaClient } from '@prisma/client';
import path from 'path';
import fs from 'fs';
import os from 'os';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function getDatabaseUrl(): string {
  // If explicitly provided via env (e.g. Postgres / remote URL), use it
  if (
    process.env.DATABASE_URL &&
    process.env.DATABASE_URL.trim() !== '' &&
    !process.env.DATABASE_URL.startsWith('file:./')
  ) {
    return process.env.DATABASE_URL.trim();
  }

  // Find the source SQLite database file across all possible runtime locations
  const possibleSourcePaths = [
    // Standard project locations
    path.resolve(process.cwd(), 'prisma', 'dev.db'),
    path.resolve(process.cwd(), 'prisma', 'dev.db.bak'),
    // Netlify Lambda runtime environment
    '/var/task/prisma/dev.db',
    path.join(__dirname, 'prisma', 'dev.db'),
    path.resolve(__dirname, '..', '..', 'prisma', 'dev.db'),
    path.resolve(__dirname, '..', '..', '..', 'prisma', 'dev.db'),
    path.resolve(__dirname, '..', '..', '..', '..', 'prisma', 'dev.db'),
    '/opt/build/repo/prisma/dev.db',
  ];

  let sourceDbPath: string | null = null;
  for (const p of possibleSourcePaths) {
    try {
      if (fs.existsSync(p)) {
        sourceDbPath = p;
        break;
      }
    } catch {
      // Continue search
    }
  }

  // In AWS Lambda / Netlify Serverless, the deployment root (/var/task) is read-only.
  // SQLite cannot open a database file in read-write mode or create journal/lock files
  // in a read-only directory, triggering "Error code 14: Unable to open the database file".
  // The only writable filesystem available in serverless functions is /tmp.
  const isServerless =
    Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME) ||
    Boolean(process.env.NETLIFY) ||
    process.env.NODE_ENV === 'production';

  if (isServerless && sourceDbPath) {
    try {
      const tmpDbPath = path.join(os.tmpdir(), 'dev.db');
      // If the file does not exist in /tmp or source is newer, copy it over
      let shouldCopy = !fs.existsSync(tmpDbPath);
      if (!shouldCopy) {
        try {
          const sourceStat = fs.statSync(sourceDbPath);
          const tmpStat = fs.statSync(tmpDbPath);
          if (sourceStat.mtimeMs > tmpStat.mtimeMs) {
            shouldCopy = true;
          }
        } catch {
          shouldCopy = true;
        }
      }

      if (shouldCopy) {
        fs.copyFileSync(sourceDbPath, tmpDbPath);
        try {
          fs.chmodSync(tmpDbPath, 0o666);
        } catch {}
      }

      console.log(`[prisma] Running with SQLite at writable location: ${tmpDbPath}`);
      return `file:${tmpDbPath}`;
    } catch (err: any) {
      console.warn('[prisma] Failed to copy SQLite db to /tmp, using source path:', err.message);
    }
  }

  if (sourceDbPath) {
    console.log(`[prisma] Using database at: ${sourceDbPath}`);
    return `file:${sourceDbPath}`;
  }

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
