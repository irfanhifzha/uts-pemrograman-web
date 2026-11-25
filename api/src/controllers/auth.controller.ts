import type { Request, Response } from 'express';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';
import { durationToMs } from '../utils/duration';
import * as authService from '../services/auth.service';

const ACCESS_COOKIE = 'access_token';
const REFRESH_COOKIE = 'refresh_token';
const REFRESH_PATH = '/api/v1/auth';

interface Session {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
}

function setSessionCookies(res: Response, session: Session) {
  const secure = env.NODE_ENV === 'production';

  res.cookie(ACCESS_COOKIE, session.accessToken, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: durationToMs(env.ACCESS_TOKEN_TTL),
  });

  res.cookie(REFRESH_COOKIE, session.refreshToken, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: REFRESH_PATH,
    maxAge: durationToMs(env.REFRESH_TOKEN_TTL),
  });
}

function clearSessionCookies(res: Response) {
  res.clearCookie(ACCESS_COOKIE, { path: '/' });
  res.clearCookie(REFRESH_COOKIE, { path: REFRESH_PATH });
}

export async function register(req: Request, res: Response) {
  const result = await authService.register(req.body);
  setSessionCookies(res, result.session);
  res.status(201).json({ data: { user: result.user, balanceGram: result.balanceGram } });
}

export async function login(req: Request, res: Response) {
  const result = await authService.login(req.body.email, req.body.password);
  setSessionCookies(res, result.session);
  res.json({ data: { user: result.user } });
}

export async function refresh(req: Request, res: Response) {
  const token = req.cookies?.[REFRESH_COOKIE] as string | undefined;
  if (!token) throw ApiError.unauthorized('Sesi tidak ditemukan');

  const result = await authService.refresh(token);
  setSessionCookies(res, result.session);
  res.json({ data: { user: result.user } });
}

export async function logout(req: Request, res: Response) {
  const token = req.cookies?.[REFRESH_COOKIE] as string | undefined;
  await authService.logout(token);
  clearSessionCookies(res);
  res.status(204).send();
}

export async function me(req: Request, res: Response) {
  const user = await authService.me(req.user!.id);
  res.json({ data: user });
}
