import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { ERROR_CODE } from '@rekampilah/shared';
import { ApiError } from '../utils/ApiError';
import { env } from '../config/env';

export function notFound(req: Request, res: Response) {
  res.status(404).json({
    error: { code: ERROR_CODE.NOT_FOUND, message: `Endpoint ${req.method} ${req.path} tidak ditemukan` },
  });
}

export function errorHandler(error: unknown, req: Request, res: Response, _next: NextFunction) {
  if (error instanceof ApiError) {
    res.status(error.status).json({
      error: { code: error.code, message: error.message, details: error.details },
    });
    return;
  }

  if (error instanceof ZodError) {
    res.status(400).json({
      error: {
        code: ERROR_CODE.VALIDATION_ERROR,
        message: 'Data yang dikirim belum valid',
        details: error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      res.status(409).json({
        error: { code: ERROR_CODE.CONFLICT, message: 'Data serupa sudah ada' },
      });
      return;
    }
    if (error.code === 'P2025') {
      res.status(404).json({
        error: { code: ERROR_CODE.NOT_FOUND, message: 'Data tidak ditemukan' },
      });
      return;
    }
  }

  if (error instanceof Error && error.name === 'PayloadTooLargeError') {
    res.status(413).json({
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'Data yang dikirim terlalu besar' },
    });
    return;
  }

  req.log?.error({ err: error }, 'unhandled error');

  res.status(500).json({
    error: {
      code: ERROR_CODE.INTERNAL_ERROR,
      message: 'Terjadi kesalahan pada server',
      ...(env.NODE_ENV === 'development' && error instanceof Error
        ? { details: error.message }
        : {}),
    },
  });
}
