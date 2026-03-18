import { Prisma } from '@prisma/client';

// Transient DB errors that are worth retrying
export function isTransientDbError(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientInitializationError) return true;
  if (err instanceof Prisma.PrismaClientRustPanicError) return true;
  const msg = (err as any)?.message?.toLowerCase() || '';
  return (
    msg.includes('connection') ||
    msg.includes('timeout') ||
    msg.includes('pool') ||
    msg.includes('econnrefused') ||
    msg.includes('econnreset') ||
    msg.includes('server has closed the connection')
  );
}

// Retry a DB operation with exponential backoff (only for transient errors)
export async function withDbRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (!isTransientDbError(err) || attempt === maxRetries) break;
      const delayMs = Math.min(200 * Math.pow(2, attempt), 2000);
      await new Promise(r => setTimeout(r, delayMs));
    }
  }
  throw lastErr;
}
