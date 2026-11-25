import { Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { createHouseholdSchema, updateHouseholdSchema } from '@rekampilah/shared';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { buildMeta, getPagination } from '../utils/pagination';
import { gramToKg, toNumber } from '../utils/weight';

type CreateInput = z.infer<typeof createHouseholdSchema>;
type UpdateInput = z.infer<typeof updateHouseholdSchema>;

function currentPeriod(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function mapSorting(record: {
  id: string;
  period: string;
  isSorting: boolean;
  organicGram: bigint;
  inorganicGram: bigint;
  residueGram: bigint;
  note: string | null;
  updatedAt: Date;
}) {
  const organic = toNumber(record.organicGram);
  const inorganic = toNumber(record.inorganicGram);
  const residue = toNumber(record.residueGram);
  const total = organic + inorganic + residue;

  return {
    id: record.id,
    period: record.period,
    isSorting: record.isSorting,
    organicGram: organic,
    organicKg: gramToKg(organic),
    inorganicGram: inorganic,
    inorganicKg: gramToKg(inorganic),
    residueGram: residue,
    residueKg: gramToKg(residue),
    totalGram: total,
    totalKg: gramToKg(total),
    residueRatio: total === 0 ? null : Number((residue / total).toFixed(4)),
    note: record.note,
    updatedAt: record.updatedAt,
  };
}

export async function list(params: {
  q?: string;
  rt?: string;
  rw?: string;
  page: number;
  limit: number;
}) {
  const { page, limit, skip, take } = getPagination(params);

  const where: Prisma.HouseholdWhereInput = {
    ...(params.rt ? { rt: params.rt } : {}),
    ...(params.rw ? { rw: params.rw } : {}),
    ...(params.q
      ? {
          OR: [
            { headName: { contains: params.q, mode: 'insensitive' } },
            { address: { contains: params.q, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.household.findMany({
      where,
      orderBy: [{ rt: 'asc' }, { headName: 'asc' }],
      skip,
      take,
      include: {
        records: { where: { period: currentPeriod() }, take: 1 },
      },
    }),
    prisma.household.count({ where }),
  ]);

  return {
    data: rows.map((row) => ({
      id: row.id,
      headName: row.headName,
      memberCount: row.memberCount,
      address: row.address,
      rt: row.rt,
      rw: row.rw,
      kelurahan: row.kelurahan,
      note: row.note,
      currentRecord: row.records[0] ? mapSorting(row.records[0]) : null,
    })),
    meta: buildMeta(page, limit, total),
  };
}

export async function detail(id: string) {
  const row = await prisma.household.findUnique({
    where: { id },
    include: { records: { orderBy: { period: 'desc' }, take: 6 } },
  });
  if (!row) throw ApiError.notFound('Data rumah tidak ditemukan');

  return {
    id: row.id,
    headName: row.headName,
    memberCount: row.memberCount,
    address: row.address,
    rt: row.rt,
    rw: row.rw,
    kelurahan: row.kelurahan,
    note: row.note,
    records: row.records.map(mapSorting),
  };
}

export async function create(input: CreateInput) {
  const existing = await prisma.household.findUnique({
    where: { headName_rt_rw: { headName: input.headName, rt: input.rt, rw: input.rw } },
  });
  if (existing) throw ApiError.conflict('Rumah dengan nama dan RT/RW yang sama sudah ada');

  return prisma.household.create({
    data: { ...input, note: input.note || null },
  });
}

export async function update(id: string, input: UpdateInput) {
  const existing = await prisma.household.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Data rumah tidak ditemukan');

  return prisma.household.update({
    where: { id },
    data: {
      ...input,
      ...(input.note !== undefined ? { note: input.note || null } : {}),
    },
  });
}
