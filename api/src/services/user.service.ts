import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { buildMeta, getPagination } from '../utils/pagination';

export async function list(params: {
  q?: string;
  role?: 'ADMIN' | 'PETUGAS' | 'NASABAH';
  status?: 'ACTIVE' | 'INACTIVE';
  page: number;
  limit: number;
}) {
  const { page, limit, skip, take } = getPagination(params);

  const where: Prisma.UserWhereInput = {
    ...(params.role ? { role: params.role } : {}),
    ...(params.status ? { status: params.status } : {}),
    ...(params.q
      ? {
          OR: [
            { name: { contains: params.q, mode: 'insensitive' } },
            { email: { contains: params.q, mode: 'insensitive' } },
            { memberCode: { contains: params.q, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { name: 'asc' },
      skip,
      take,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        memberCode: true,
        rt: true,
        rw: true,
        phone: true,
        account: { select: { balanceGram: true } },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return {
    data: rows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      status: row.status,
      memberCode: row.memberCode,
      rt: row.rt,
      rw: row.rw,
      phone: row.phone,
      balanceGram: Number(row.account?.balanceGram ?? 0n),
    })),
    meta: buildMeta(page, limit, total),
  };
}

export async function updateStatus(
  id: string,
  status: 'ACTIVE' | 'INACTIVE',
  actorId: string,
) {
  if (id === actorId && status === 'INACTIVE') {
    throw ApiError.business('Anda tidak dapat menonaktifkan akun sendiri');
  }

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw ApiError.notFound('Pengguna tidak ditemukan');

  return prisma.user.update({
    where: { id },
    data: { status },
    select: { id: true, name: true, email: true, role: true, status: true },
  });
}
