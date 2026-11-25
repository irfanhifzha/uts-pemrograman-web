import { Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { createActivitySchema, updateActivitySchema } from '@rekampilah/shared';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { buildMeta, getPagination } from '../utils/pagination';

type CreateInput = z.infer<typeof createActivitySchema>;
type UpdateInput = z.infer<typeof updateActivitySchema>;

const activityInclude = { user: { select: { id: true, name: true, role: true } } } satisfies Prisma.ActivityInclude;

function monthRange(month: string) {
  const start = new Date(`${month}-01T00:00:00.000Z`);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  return { start, end };
}

export async function list(params: {
  category?: Prisma.ActivityWhereInput['category'];
  month?: string;
  userId?: string;
  page: number;
  limit: number;
}) {
  const { page, limit, skip, take } = getPagination(params);

  const where: Prisma.ActivityWhereInput = {
    ...(params.category ? { category: params.category } : {}),
    ...(params.userId ? { userId: params.userId } : {}),
    ...(params.month
      ? (() => {
          const { start, end } = monthRange(params.month);
          return { date: { gte: start, lt: end } };
        })()
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.activity.findMany({
      where,
      include: activityInclude,
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      skip,
      take,
    }),
    prisma.activity.count({ where }),
  ]);

  return {
    data: rows.map((row) => ({
      ...row,
      date: row.date.toISOString().slice(0, 10),
    })),
    meta: buildMeta(page, limit, total),
  };
}

export async function create(input: CreateInput, userId: string) {
  const row = await prisma.activity.create({
    data: {
      userId,
      date: new Date(`${input.date}T00:00:00.000Z`),
      category: input.category,
      title: input.title,
      description: input.description,
      quantity: input.quantity ?? null,
      unit: input.unit || null,
      evidenceUrl: input.evidenceUrl || null,
    },
    include: activityInclude,
  });

  return { ...row, date: row.date.toISOString().slice(0, 10) };
}

export async function update(id: string, input: UpdateInput, actor: { id: string; role: string }) {
  const existing = await prisma.activity.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Kegiatan tidak ditemukan');
  if (actor.role !== 'ADMIN' && existing.userId !== actor.id) {
    throw ApiError.forbidden('Anda hanya dapat mengubah kegiatan yang Anda catat');
  }

  const row = await prisma.activity.update({
    where: { id },
    data: {
      ...(input.date ? { date: new Date(`${input.date}T00:00:00.000Z`) } : {}),
      ...(input.category ? { category: input.category } : {}),
      ...(input.title ? { title: input.title } : {}),
      ...(input.description ? { description: input.description } : {}),
      ...(input.quantity !== undefined ? { quantity: input.quantity } : {}),
      ...(input.unit !== undefined ? { unit: input.unit || null } : {}),
      ...(input.evidenceUrl !== undefined ? { evidenceUrl: input.evidenceUrl || null } : {}),
    },
    include: activityInclude,
  });

  return { ...row, date: row.date.toISOString().slice(0, 10) };
}

export async function remove(id: string) {
  const existing = await prisma.activity.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Kegiatan tidak ditemukan');
  await prisma.activity.delete({ where: { id } });
}
