import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaAiReadOnly: PrismaClient | undefined;
};

// Reuse single PrismaClient instance in development to avoid exhausting Neon connections.
export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

/**
 * Fail-closed read-only Prisma client bound to `DATABASE_AI_READONLY_URL`
 * (`ai_readonly` Postgres role). Never falls back to `DATABASE_URL`.
 */
export function getPrismaAiReadOnly(): PrismaClient {
  const url = process.env.DATABASE_AI_READONLY_URL?.trim();
  if (!url) {
    throw new Error(
      'DATABASE_AI_READONLY_URL chưa được cấu hình — từ chối chạy AI với tài khoản ghi.',
    );
  }
  if (!globalForPrisma.prismaAiReadOnly) {
    globalForPrisma.prismaAiReadOnly = new PrismaClient({
      datasources: { db: { url } },
      log: process.env.NODE_ENV === 'development' ? ['error'] : [],
    });
  }
  return globalForPrisma.prismaAiReadOnly;
}
