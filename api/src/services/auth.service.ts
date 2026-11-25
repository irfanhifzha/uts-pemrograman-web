import { createHash, randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { RegisterInput } from '@rekampilah/shared';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';
import { comparePassword, hashPassword } from '../utils/password';
import { signAccess, signRefresh, verifyRefresh } from '../utils/jwt';
import { durationToMs } from '../utils/duration';

export const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  status: true,
  memberCode: true,
  phone: true,
  address: true,
  rt: true,
  rw: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export type PublicUser = Prisma.UserGetPayload<{ select: typeof publicUserSelect }>;

function sha256(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

async function createSession(user: { id: string; role: 'ADMIN' | 'PETUGAS' | 'NASABAH' }) {
  const accessToken = signAccess({ sub: user.id, role: user.role });
  const { token: refreshToken, jti } = signRefresh(user.id);
  const expiresAt = new Date(Date.now() + durationToMs(env.REFRESH_TOKEN_TTL));

  await prisma.refreshToken.create({
    data: { userId: user.id, tokenHash: sha256(refreshToken), jti, expiresAt },
  });

  return { accessToken, refreshToken, refreshExpiresAt: expiresAt };
}

async function revokeAllSessions(userId: string) {
  await prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function register(input: RegisterInput) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw ApiError.conflict('Email sudah terdaftar');

  const passwordHash = await hashPassword(input.password);
  const year = new Date().getFullYear();
  const totalNasabah = await prisma.user.count({ where: { role: 'NASABAH' } });

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const memberCode = `BS-${year}-${String(totalNasabah + 1 + attempt).padStart(4, '0')}`;
    try {
      const user = await prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            name: input.name,
            email: input.email,
            passwordHash,
            phone: input.phone || null,
            address: input.address || null,
            rt: input.rt || null,
            rw: input.rw || null,
            role: 'NASABAH',
            memberCode,
          },
          select: publicUserSelect,
        });

        await tx.memberAccount.create({ data: { userId: created.id, balanceGram: 0 } });
        return created;
      });

      return { user, balanceGram: 0, session: await createSession(user) };
    } catch (error) {
      const isDuplicate =
        error instanceof Error && 'code' in error && (error as { code?: string }).code === 'P2002';
      if (!isDuplicate) throw error;
    }
  }

  throw ApiError.conflict('Gagal membuat nomor anggota, coba lagi');
}

export async function login(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw ApiError.unauthorized('Email atau kata sandi salah');

  const valid = await comparePassword(password, user.passwordHash);
  if (!valid) throw ApiError.unauthorized('Email atau kata sandi salah');
  if (user.status === 'INACTIVE') throw ApiError.forbidden('Akun Anda tidak aktif');

  const safeUser = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: publicUserSelect,
  });

  return { user: safeUser, session: await createSession(user) };
}

export async function refresh(oldToken: string) {
  let payload;
  try {
    payload = verifyRefresh(oldToken);
  } catch {
    throw ApiError.unauthorized('Sesi Anda sudah berakhir, silakan masuk lagi');
  }

  const record = await prisma.refreshToken.findUnique({ where: { tokenHash: sha256(oldToken) } });

  if (!record || record.revokedAt || record.expiresAt < new Date()) {
    await revokeAllSessions(payload.sub);
    throw ApiError.unauthorized('Sesi tidak valid, silakan masuk lagi');
  }

  const user = await prisma.user.findUnique({
    where: { id: record.userId },
    select: { id: true, role: true, status: true },
  });

  if (!user || user.status === 'INACTIVE') {
    await revokeAllSessions(record.userId);
    throw ApiError.unauthorized('Akun tidak aktif');
  }

  await prisma.refreshToken.update({
    where: { id: record.id },
    data: { revokedAt: new Date() },
  });

  const session = await createSession(user);
  const safeUser = await prisma.user.findUniqueOrThrow({
    where: { id: record.userId },
    select: publicUserSelect,
  });

  return { user: safeUser, session };
}

export async function logout(refreshToken?: string) {
  if (!refreshToken) return;
  await prisma.refreshToken.updateMany({
    where: { tokenHash: sha256(refreshToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function me(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { ...publicUserSelect, account: { select: { balanceGram: true } } },
  });

  if (!user) throw ApiError.notFound('Pengguna tidak ditemukan');

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    memberCode: user.memberCode,
    phone: user.phone,
    address: user.address,
    rt: user.rt,
    rw: user.rw,
    createdAt: user.createdAt,
    balanceGram: Number(user.account?.balanceGram ?? 0n),
  };
}

export function newJti(): string {
  return randomUUID();
}
