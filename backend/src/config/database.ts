import { PrismaClient } from '@prisma/client';

// Singleton pattern to prevent multiple Prisma instances in development/serverless
const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    datasources: {
      db: {
        url: process.env.DATABASE_URL,
      },
    },
  });

// Keep singleton in development to prevent connection exhaustion on hot reload
if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
// Also keep singleton in production to prevent multiple instances
globalForPrisma.prisma = prisma;

// Middleware: log slow queries and handle connection errors
prisma.$use(async (params, next) => {
  const start = Date.now();
  try {
    const result = await next(params);
    const duration = Date.now() - start;
    if (duration > 3000) {
      console.warn(`⚠️  Slow query (${duration}ms): ${params.model}.${params.action}`);
    }
    return result;
  } catch (error: any) {
    const duration = Date.now() - start;
    const code = error?.code;
    
    // Log specific Prisma errors
    if (code === 'P2024' || code === 'P1017' || code === '42P05') {
      console.error(`🔌 Prisma error (${code}, ${duration}ms): ${params.model}.${params.action}`, error.message);
    }
    throw error;
  }
});

export default prisma;
