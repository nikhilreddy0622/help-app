import rateLimit, { type Options } from 'express-rate-limit';
import { env } from '../config/env';
import { logger } from './core';

interface LimiterOptions {
  /** Short name for the logs, e.g. "admin-login". */
  name: string;
  windowMs: number;
  limit: number;
  keyGenerator?: Options['keyGenerator'];
  skip?: (req: import('express').Request) => boolean;
  error?: { code: string; message: string };
}

/** One rate limiter for the whole API: JSON error, a warning in the logs when hit, off in tests unless RATE_LIMIT_IN_TEST=1. */
export function limiter({ name, windowMs, limit, keyGenerator, skip, error }: LimiterOptions) {
  return rateLimit({
    windowMs, limit, standardHeaders: 'draft-7', legacyHeaders: false,
    ...(keyGenerator ? { keyGenerator } : {}),
    skip: (req) => (env.NODE_ENV === 'test' && process.env.RATE_LIMIT_IN_TEST !== '1') || !!skip?.(req),
    handler: (req, res) => {
      logger.warn({ limiter: name, ip: req.ip, userId: req.user?.id, adminId: req.admin?.id }, 'rate limit hit');
      res.status(429).json({ data: null, error: error ?? { code: 'RATE_LIMITED', message: 'Too many requests. Please wait a little and try again.' } });
    },
  });
}
export const byUser: Options['keyGenerator'] = (req) => req.user?.id ?? 'anon';
