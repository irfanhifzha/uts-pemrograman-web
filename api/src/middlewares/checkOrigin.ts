import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/ApiError';
import { env } from '../config/env';

const allowed = env.CORS_ORIGIN.split(',').map((origin) => origin.trim());

export function checkOrigin(req: Request, _res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();

  const origin = req.headers.origin;
  const bypass = env.BYPASS_ORIGIN_CHECK && env.NODE_ENV !== 'production';

  if (!origin) {
    if (bypass) return next();
    return next(ApiError.forbidden('Permintaan tanpa Origin ditolak'));
  }

  if (!allowed.includes(origin)) {
    return next(ApiError.forbidden('Origin tidak diizinkan'));
  }

  next();
}
