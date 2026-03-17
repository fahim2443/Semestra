import { Request, Response, NextFunction } from 'express';

export class AppError extends Error {
  statusCode: number;
  isOperational: boolean;
  code?: string;

  constructor(message: string, statusCode: number, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    this.code = code;
    Error.captureStackTrace(this, this.constructor);
  }
}

// Determine if client should retry based on status code
const isRetryable = (statusCode: number): boolean => {
  // 503 Service Unavailable - temporary, retry
  // 429 Too Many Requests - temporary, retry after delay
  // 5xx except 500 - might be temporary
  return statusCode === 503 || statusCode === 429 || (statusCode >= 502 && statusCode <= 504);
};

export const errorHandler = (err: Error, req: Request, res: Response, _next: NextFunction): void => {
  if (err instanceof AppError) {
    const statusCode = err.statusCode;
    res.status(statusCode).json({
      error: err.message,
      code: err.code || undefined,
      retryable: isRetryable(statusCode),
    });
    return;
  }

  // Log unhandled errors for debugging
  console.error('Unhandled error on', req.method, req.originalUrl, ':', err?.message || err);
  
  // Return 500 with retryable: false so clients don't hammer the endpoint
  res.status(500).json({
    error: 'Internal server error',
    retryable: false,
  });
};

export const notFound = (req: Request, res: Response): void => {
  res.status(404).json({ 
    error: `Route ${req.originalUrl} not found`,
    retryable: false,
  });
};
