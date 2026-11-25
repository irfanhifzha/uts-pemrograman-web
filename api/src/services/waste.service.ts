import type { CreateWastePriceInput, CreateWasteTypeInput, UpdateWasteTypeInput } from '@rekampilah/shared';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { getPagination, buildMeta } from '../utils/pagination';

const today = () => new Date();

function mapActivePrice(
  prices: { pricePerKg: bigint; effectiveFrom: Date }[],
): { pricePerKg: number; effectiveFrom: string } | null {
  const price = prices[0];
  if (!price) return null;
  return {
    pricePerKg: Number(price.pricePerKg),
    effectiveFrom: price.effectiveFrom.toISOString().slice(0, 10),
  };
}

export async function list(params: {
  q?: string;
  category?: string;
  isActive?: boolean;
  page: number;
  limit: number;
}) {
  const { page, limit, skip, take } = getPagination(params);

  const where = {
    ...(params.isActive === undefined ? {} : { isActive: params.isActive }),
    ...(params.category ? { category: params.category as never } : {}),
    ...(params.q
      ? {
          OR: [
            { name: { contains: params.q, mode: 'insensitive' as const } },
            { code: { contains: params.q, mode: 'insensitive' as const } },
          ],
        }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.wasteType.findMany({
      where,
      orderBy: { name: 'asc' },
      skip,
      take,
      include: {
        prices: {
          where: { effectiveFrom: { lte: today() } },
          orderBy: { effectiveFrom: 'desc' },
          take: 1,
        },
      },
    }),
    prisma.wasteType.count({ where }),
  ]);

  return {
    data: rows.map((row) => ({
      id: row.id,
      code: row.code,
      name: row.name,
      category: row.category,
      description: row.description,
      isActive: row.isActive,
      activePrice: mapActivePrice(row.prices),
    })),
    meta: buildMeta(page, limit, total),
  };
}

export async function detail(id: string) {
  const row = await prisma.wasteType.findUnique({
    where: { id },
    include: { prices: { orderBy: { effectiveFrom: 'desc' } } },
  });

  if (!row) throw ApiError.notFound('Jenis sampah tidak ditemukan');

  const active = row.prices.find(
    (price) => price.effectiveFrom.getTime() <= today().getTime(),
  );

  return {
    id: row.id,
    code: row.code,
    name: row.name,
    category: row.category,
    description: row.description,
    isActive: row.isActive,
    activePrice: active
      ? { pricePerKg: Number(active.pricePerKg), effectiveFrom: active.effectiveFrom.toISOString().slice(0, 10) }
      : null,
    prices: row.prices.map((price) => ({
      id: price.id,
      pricePerKg: Number(price.pricePerKg),
      effectiveFrom: price.effectiveFrom.toISOString().slice(0, 10),
    })),
  };
}

export async function create(input: CreateWasteTypeInput) {
  const existing = await prisma.wasteType.findFirst({
    where: { OR: [{ code: input.code }, { name: input.name }] },
  });
  if (existing) {
    throw ApiError.conflict(
      existing.code === input.code ? 'Kode jenis sampah sudah dipakai' : 'Nama jenis sampah sudah ada',
    );
  }

  return prisma.wasteType.create({
    data: {
      code: input.code,
      name: input.name,
      category: input.category,
      description: input.description || null,
    },
  });
}

export async function update(id: string, input: UpdateWasteTypeInput) {
  const existing = await prisma.wasteType.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Jenis sampah tidak ditemukan');

  if (input.code || input.name) {
    const duplicate = await prisma.wasteType.findFirst({
      where: {
        id: { not: id },
        OR: [
          ...(input.code ? [{ code: input.code }] : []),
          ...(input.name ? [{ name: input.name }] : []),
        ],
      },
    });
    if (duplicate) throw ApiError.conflict('Kode atau nama sudah dipakai jenis lain');
  }

  return prisma.wasteType.update({
    where: { id },
    data: {
      ...(input.code ? { code: input.code } : {}),
      ...(input.name ? { name: input.name } : {}),
      ...(input.category ? { category: input.category } : {}),
      ...(input.description !== undefined ? { description: input.description || null } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  });
}

export async function listPrices(wasteTypeId: string) {
  const type = await prisma.wasteType.findUnique({ where: { id: wasteTypeId } });
  if (!type) throw ApiError.notFound('Jenis sampah tidak ditemukan');

  const prices = await prisma.wastePrice.findMany({
    where: { wasteTypeId },
    orderBy: { effectiveFrom: 'desc' },
  });

  return prices.map((price) => ({
    id: price.id,
    pricePerKg: Number(price.pricePerKg),
    effectiveFrom: price.effectiveFrom.toISOString().slice(0, 10),
  }));
}

export async function createPrice(wasteTypeId: string, input: CreateWastePriceInput) {
  const type = await prisma.wasteType.findUnique({ where: { id: wasteTypeId } });
  if (!type) throw ApiError.notFound('Jenis sampah tidak ditemukan');

  const effectiveFrom = new Date(`${input.effectiveFrom}T00:00:00.000Z`);

  const existing = await prisma.wastePrice.findUnique({
    where: { wasteTypeId_effectiveFrom: { wasteTypeId, effectiveFrom } },
  });
  if (existing) throw ApiError.conflict('Harga untuk tanggal tersebut sudah ada');

  return prisma.wastePrice.create({
    data: { wasteTypeId, pricePerKg: BigInt(input.pricePerKg), effectiveFrom },
  });
}
