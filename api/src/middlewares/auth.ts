import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/ApiError';
import { verifyAccess } from '../utils/jwt';
import { prisma } from '../config/prisma';

export async function auth(req: Request, _res: Response, next: NextFunction) {
  try {
    const cookieToken = req.cookies?.access_token as string | undefined;
    const header = req.headers.authorization;
    const bearer = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
    const token = cookieToken ?? bearer;

    if (!token) throw ApiError.unauthorized();

    let payload;
    try {
      payload = verifyAccess(token);
    } catch {
      throw ApiError.unauthorized('Sesi Anda sudah berakhir, silakan masuk lagi');
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, role: true, status: true },
    });

    if (!user) throw ApiError.unauthorized();
    if (user.status === 'INACTIVE') throw ApiError.forbidden('Akun Anda tidak aktif');

    req.user = { id: user.id, role: user.role };
    next();
  } catch (error) {
    next(error);
  }
}
