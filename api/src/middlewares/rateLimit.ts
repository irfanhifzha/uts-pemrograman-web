import rateLimit from 'express-rate-limit';
import { ERROR_CODE } from '@rekampilah/shared';
import type { Request } from 'express';

const message = {
  error: {
    code: ERROR_CODE.TOO_MANY_REQUESTS,
    message: 'Terlalu banyak percobaan. Coba lagi beberapa saat lagi.',
  },
};

export const globalLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message,
});

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message,
  keyGenerator: (req: Request) => `${req.ip}:${String(req.body?.email ?? '').toLowerCase()}`,
});

export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 3,
  standardHeaders: true,
  legacyHeaders: false,
  message,
});
