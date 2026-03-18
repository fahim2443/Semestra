import { Request, Response, NextFunction } from 'express';

const DEFAULT_TIMEOUT_MS = 10_000; // 10 seconds

/**
 * Middleware that enforces a server-side request timeout.
 * If a handler takes longer than the timeout, the request is aborted
 * and a 503 is returned to prevent hanging DB calls from exhausting the pool.
 */
export function requestTimeout(timeoutMs = DEFAULT_TIMEOUT_MS) {
  return (req: Request, res: Response, next: NextFunction) => {
    // Skip timeout for file uploads and downloads (they can legitimately take longer)
    const isFileOperation =
      req.path.includes('/upload') ||
      req.path.includes('/download') ||
      req.path.startsWith('/api/files/') ||
      req.method === 'OPTIONS';

    if (isFileOperation) {
      return next();
    }

    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      console.error(`Request timeout (${timeoutMs}ms): ${req.method} ${req.originalUrl}`);
      
      if (!res.headersSent) {
        res.status(503).json({
          error: 'Request timed out. Please try again.',
          code: 'REQUEST_TIMEOUT',
          retryable: true,
        });
      }
    }, timeoutMs);

    // Clear timeout when response finishes
    res.on('finish', () => clearTimeout(timer));
    res.on('close', () => clearTimeout(timer));

    // Patch res.json and res.send to prevent sending after timeout
    const originalJson = res.json.bind(res);
    const originalSend = res.send.bind(res);

    res.json = function (body: any) {
      if (timedOut) return res;
      clearTimeout(timer);
      return originalJson(body);
    };

    res.send = function (body: any) {
      if (timedOut) return res;
      clearTimeout(timer);
      return originalSend(body);
    };

    next();
  };
}
