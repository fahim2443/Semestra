import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'warn', 'error'] : ['error'],
  datasources: {
    db: {
      url: process.env.DATABASE_URL,
    },
  },
});

// Middleware: log slow queries in production so we can spot connection pool stalls
prisma.$use(async (params, next) => {
  const start = Date.now();
  try {
    const result = await next(params);
    const duration = Date.now() - start;
    if (duration > 5000) {
      console.warn(`⚠️  Slow query (${duration}ms): ${params.model}.${params.action}`);
    }
    return result;
  } catch (error: any) {
    const duration = Date.now() - start;
    // Log Prisma connection errors (P2024 = connection pool timeout, P1017 = server closed connection)
    if (error?.code === 'P2024' || error?.code === 'P1017') {
      console.error(`🔌 Prisma connection error (${error.code}, ${duration}ms): ${params.model}.${params.action}`, error.message);
      // Attempt to reconnect for next query
      try { await prisma.$disconnect(); } catch {}
      try { await prisma.$connect(); } catch {}
    }
    throw error;
  }
});

export default prisma;
