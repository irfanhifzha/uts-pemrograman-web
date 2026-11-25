import { Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { upsertSortingSchema } from '@rekampilah/shared';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { buildMeta, getPagination } from '../utils/pagination';
import { kgToGram } from '../utils/weight';
import { mapSorting } from './household.service';

type UpsertInput = z.infer<typeof upsertSortingSchema>;

export async function upsert(input: UpsertInput, recordedById: string) {
  const household = await prisma.household.findUnique({ where: { id: input.householdId } });
  if (!household) throw ApiError.notFound('Data rumah tidak ditemukan');

  const record = await prisma.sortingRecord.upsert({
    where: { householdId_period: { householdId: input.householdId, period: input.period } },
    update: {
      isSorting: input.isSorting,
      organicGram: BigInt(kgToGram(input.organicKg)),
      inorganicGram: BigInt(kgToGram(input.inorganicKg)),
      residueGram: BigInt(kgToGram(input.residueKg)),
      note: input.note || null,
      recordedById,
    },
    create: {
      householdId: input.householdId,
      period: input.period,
      isSorting: input.isSorting,
      organicGram: BigInt(kgToGram(input.organicKg)),
      inorganicGram: BigInt(kgToGram(input.inorganicKg)),
      residueGram: BigInt(kgToGram(input.residueKg)),
      note: input.note || null,
      recordedById,
    },
    include: { household: { select: { id: true, headName: true, rt: true, rw: true } } },
  });

  return {
    ...mapSorting(record),
    household: record.household,
  };
}

export async function list(params: {
  period?: string;
  rt?: string;
  page: number;
  limit: number;
}) {
  const { page, limit, skip, take } = getPagination(params);

  const where: Prisma.SortingRecordWhereInput = {
    ...(params.period ? { period: params.period } : {}),
    ...(params.rt ? { household: { rt: params.rt } } : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.sortingRecord.findMany({
      where,
      orderBy: [{ period: 'desc' }, { household: { rt: 'asc' } }],
      skip,
      take,
      include: { household: { select: { id: true, headName: true, rt: true, rw: true } } },
    }),
    prisma.sortingRecord.count({ where }),
  ]);

  return {
    data: rows.map((row) => ({ ...mapSorting(row), household: row.household })),
    meta: buildMeta(page, limit, total),
  };
}

export async function summary(period: string) {
  const rows = await prisma.sortingRecord.findMany({
    where: { period },
    include: { household: { select: { rt: true } } },
  });

  const byRt = new Map<
    string,
    { rt: string; houses: number; sortedHouses: number; organic: number; inorganic: number; residue: number }
  >();

  for (const row of rows) {
    const rt = row.household.rt;
    const current =
      byRt.get(rt) ?? { rt, houses: 0, sortedHouses: 0, organic: 0, inorganic: 0, residue: 0 };
    current.houses += 1;
    if (row.isSorting) current.sortedHouses += 1;
    current.organic += Number(row.organicGram);
    current.inorganic += Number(row.inorganicGram);
    current.residue += Number(row.residueGram);
    byRt.set(rt, current);
  }

  return Array.from(byRt.values())
    .map((item) => {
      const total = item.organic + item.inorganic + item.residue;
      return {
        ...item,
        total,
        residueRatio: total === 0 ? null : Number((item.residue / total).toFixed(4)),
      };
    })
    .sort((a, b) => a.rt.localeCompare(b.rt));
}
