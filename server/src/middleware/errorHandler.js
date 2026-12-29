import { AppError } from '../utils/errors.js';
import { env } from '../config/env.js';

export function notFoundHandler(req, res) {
  return res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found`,
    },
  });
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
  }

  // Handle PostgreSQL / Supabase error codes safely
  const pgCode = err?.code;
  if (pgCode === '23505') {
    return res.status(409).json({
      success: false,
      error: {
        code: 'DUPLICATE_RECORD',
        message: 'A record with this identifier already exists.',
      },
    });
  }
  if (pgCode === '23503') {
    return res.status(400).json({
      success: false,
      error: {
        code: 'FOREIGN_KEY_VIOLATION',
        message: 'Cannot complete operation because referenced record is missing or in use.',
      },
    });
  }
  if (pgCode === 'P0001' && err?.message) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'BUSINESS_RULE_VIOLATION',
        message: err.message,
      },
    });
  }

  if (env.nodeEnv !== 'production') {
    console.error('[Server Error]', err?.message || err);
  }

  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Something went wrong on our end. Please try again.',
    },
  });
}
