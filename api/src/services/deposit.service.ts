import { Prisma, type DepositStatus } from '@prisma/client';
import type { CreateDepositInput } from '@rekampilah/shared';
import type { Role } from '@rekampilah/shared';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { estimateRupiah } from '../utils/estimate';
import { kgToGram, gramToKg, toNumber } from '../utils/weight';
import { documentCode, todayRange } from '../utils/documentCode';
import { buildMeta, getPagination } from '../utils/pagination';

const depositInclude = {
  items: { include: { wasteType: { select: { id: true, name: true, code: true } } } },
  nasabah: { select: { id: true, name: true, memberCode: true } },
  officer: { select: { id: true, name: true } },
} satisfies Prisma.DepositInclude;

type DepositWithRelations = Prisma.DepositGetPayload<{ include: typeof depositInclude }>;

function mapDeposit(deposit: DepositWithRelations, balanceAfterGram?: bigint) {
  return {
    id: deposit.id,
    code: deposit.code,
    nasabah: deposit.nasabah,
    officer: deposit.officer,
    depositedAt: deposit.depositedAt,
    createdAt: deposit.createdAt,
    totalWeightGram: toNumber(deposit.totalWeightGram),
    totalWeightKg: gramToKg(deposit.totalWeightGram),
    estimatedValue: toNumber(deposit.estimatedValue),
    status: deposit.status,
    voidReason: deposit.voidReason,
    voidedAt: deposit.voidedAt,
    items: deposit.items.map((item) => ({
      wasteTypeId: item.wasteTypeId,
      name: item.wasteType.name,
      code: item.wasteType.code,
      weightGram: toNumber(item.weightGram),
      weightKg: gramToKg(item.weightGram),
      unitPricePerKg: toNumber(item.unitPricePerKg),
      estimatedSubtotal: toNumber(item.estimatedSubtotal),
    })),
    ...(balanceAfterGram === undefined
      ? {}
      : {
          balanceAfterGram: toNumber(balanceAfterGram),
          balanceAfterKg: gramToKg(balanceAfterGram),
        }),
  };
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

export async function create(
  input: CreateDepositInput,
  officerId: string,
  options?: { pickupId?: string },
) {
  const nasabah = await prisma.user.findUnique({
    where: { id: input.nasabahId },
    select: { id: true, name: true, role: true, status: true, memberCode: true },
  });

  const validNasabah = nasabah && nasabah.role === 'NASABAH';
  if (!validNasabah) throw ApiError.notFound('Nasabah tidak ditemukan');
  if (nasabah.status === 'INACTIVE') throw ApiError.business('Akun nasabah tidak aktif');

  const depositedAt = input.depositedAt ? new Date(input.depositedAt) : new Date();

  const types = await prisma.wasteType.findMany({
    where: { id: { in: input.items.map((item) => item.wasteTypeId) }, isActive: true },
    select: { id: true, name: true },
  });

  const typeMap = new Map(types.map((type) => [type.id, type]));
  if (typeMap.size !== input.items.length) {
    throw ApiError.business('Ada jenis sampah yang tidak tersedia atau sudah nonaktif');
  }

  const prepared: {
    wasteTypeId: string;
    weightGram: bigint;
    unitPricePerKg: bigint;
    estimatedSubtotal: bigint;
  }[] = [];
  let totalWeightGram = 0;
  let totalEstimated = 0;

  for (const item of input.items) {
    const price = await prisma.wastePrice.findFirst({
      where: { wasteTypeId: item.wasteTypeId, effectiveFrom: { lte: depositedAt } },
      orderBy: { effectiveFrom: 'desc' },
    });

    if (!price) {
      throw ApiError.business(
        `Harga acuan untuk ${typeMap.get(item.wasteTypeId)?.name ?? 'jenis sampah'} belum tersedia`,
      );
    }

    const weightGram = kgToGram(item.weightKg);
    const estimatedSubtotal = estimateRupiah(weightGram, Number(price.pricePerKg));

    prepared.push({
      wasteTypeId: item.wasteTypeId,
      weightGram: BigInt(weightGram),
      unitPricePerKg: price.pricePerKg,
      estimatedSubtotal: BigInt(estimatedSubtotal),
    });

    totalWeightGram += weightGram;
    totalEstimated += estimatedSubtotal;
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const { start, end } = todayRange(depositedAt);
      const result = await prisma.$transaction(async (tx) => {
        const count = await tx.deposit.count({ where: { createdAt: { gte: start, lt: end } } });
        const code = documentCode('DEP', count + 1, depositedAt);

        const deposit = await tx.deposit.create({
          data: {
            code,
            nasabahId: input.nasabahId,
            officerId,
            depositedAt,
            totalWeightGram: BigInt(totalWeightGram),
            estimatedValue: BigInt(totalEstimated),
            ...(options?.pickupId ? { pickupId: options.pickupId } : {}),
            items: { create: prepared },
          },
          include: depositInclude,
        });

        if (options?.pickupId) {
          await tx.pickup.update({
            where: { id: options.pickupId },
            data: { status: 'COMPLETED', depositId: deposit.id, officerId },
          });
        }

        const rows = await tx.$queryRaw<{ id: string; balanceGram: bigint }[]>`
          SELECT id, "balanceGram" FROM "member_accounts" WHERE "userId" = ${input.nasabahId} FOR UPDATE
        `;
        const account = rows[0];
        if (!account) throw ApiError.business('Akun saldo nasabah tidak ditemukan');

        const balanceAfter = account.balanceGram + BigInt(totalWeightGram);

        await tx.memberAccount.update({
          where: { id: account.id },
          data: { balanceGram: balanceAfter },
        });

        await tx.balanceLedger.create({
          data: {
            accountId: account.id,
            direction: 'CREDIT',
            weightDeltaGram: BigInt(totalWeightGram),
            weightAfterGram: balanceAfter,
            refType: 'DEPOSIT',
            refId: deposit.id,
            note: `Setoran ${code}`,
          },
        });

        return { deposit, balanceAfter };
      });

      return mapDeposit(result.deposit, result.balanceAfter);
    } catch (error) {
      if (isUniqueViolation(error) && attempt < 4) continue;
      throw error;
    }
  }

  throw ApiError.conflict('Gagal membuat kode setoran, silakan coba lagi');
}

export async function list(
  params: {
    nasabahId?: string;
    wasteTypeId?: string;
    status?: DepositStatus;
    q?: string;
    from?: string;
    to?: string;
    page: number;
    limit: number;
  },
  actor: { id: string; role: Role },
) {
  const { page, limit, skip, take } = getPagination(params);

  const where: Prisma.DepositWhereInput = {
    ...(actor.role === 'NASABAH'
      ? { nasabahId: actor.id }
      : params.nasabahId
        ? { nasabahId: params.nasabahId }
        : {}),
    ...(params.status ? { status: params.status } : {}),
    ...(params.wasteTypeId ? { items: { some: { wasteTypeId: params.wasteTypeId } } } : {}),
    ...(params.q
      ? {
          OR: [
            { code: { contains: params.q, mode: 'insensitive' } },
            { nasabah: { name: { contains: params.q, mode: 'insensitive' } } },
          ],
        }
      : {}),
    ...(params.from || params.to
      ? {
          depositedAt: {
            ...(params.from ? { gte: new Date(`${params.from}T00:00:00.000Z`) } : {}),
            ...(params.to ? { lte: new Date(`${params.to}T23:59:59.999Z`) } : {}),
          },
        }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.deposit.findMany({
      where,
      include: depositInclude,
      orderBy: { depositedAt: 'desc' },
      skip,
      take,
    }),
    prisma.deposit.count({ where }),
  ]);

  return { data: rows.map((row) => mapDeposit(row)), meta: buildMeta(page, limit, total) };
}

export async function detail(id: string, actor: { id: string; role: Role }) {
  const deposit = await prisma.deposit.findUnique({ where: { id }, include: depositInclude });
  if (!deposit) throw ApiError.notFound('Setoran tidak ditemukan');
  if (actor.role === 'NASABAH' && deposit.nasabahId !== actor.id) {
    throw ApiError.notFound('Setoran tidak ditemukan');
  }
  return mapDeposit(deposit);
}

export async function voidDeposit(
  id: string,
  reason: string,
  actor: { id: string; role: Role },
) {
  const deposit = await prisma.deposit.findUnique({
    where: { id },
    include: { nasabah: { select: { id: true } } },
  });

  if (!deposit) throw ApiError.notFound('Setoran tidak ditemukan');

  if (actor.role === 'PETUGAS') {
    if (deposit.officerId !== actor.id) {
      throw ApiError.forbidden('Anda hanya dapat membatalkan setoran yang Anda catat');
    }
    const hours = (Date.now() - deposit.createdAt.getTime()) / 36e5;
    if (hours > 24) throw ApiError.forbidden('Batas pembatalan 24 jam sudah lewat');
  }

  if (deposit.status === 'VOID') throw ApiError.conflict('Setoran sudah dibatalkan');

  try {
    const result = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ id: string; balanceGram: bigint }[]>`
        SELECT id, "balanceGram" FROM "member_accounts" WHERE "userId" = ${deposit.nasabahId} FOR UPDATE
      `;
      const account = rows[0];
      if (!account) throw ApiError.business('Akun saldo nasabah tidak ditemukan');

      if (account.balanceGram < deposit.totalWeightGram) {
        throw ApiError.business(
          'Saldo nasabah tidak mencukupi untuk membatalkan setoran ini. Catat setoran koreksi atau hubungi admin.',
        );
      }

      const balanceAfter = account.balanceGram - deposit.totalWeightGram;

      await tx.memberAccount.update({
        where: { id: account.id },
        data: { balanceGram: balanceAfter },
      });

      await tx.balanceLedger.create({
        data: {
          accountId: account.id,
          direction: 'DEBIT',
          weightDeltaGram: deposit.totalWeightGram,
          weightAfterGram: balanceAfter,
          refType: 'DEPOSIT_VOID',
          refId: deposit.id,
          note: `Void setoran ${deposit.code}: ${reason}`,
        },
      });

      const updated = await tx.deposit.update({
        where: { id: deposit.id },
        data: {
          status: 'VOID',
          voidReason: reason,
          voidedById: actor.id,
          voidedAt: new Date(),
        },
        include: depositInclude,
      });

      return { deposit: updated, balanceAfter };
    });

    return mapDeposit(result.deposit, result.balanceAfter);
  } catch (error) {
    if (isUniqueViolation(error)) throw ApiError.conflict('Setoran sudah dibatalkan');
    throw error;
  }
}

export async function meBalance(userId: string) {
  const account = await prisma.memberAccount.findUnique({ where: { userId } });
  if (!account) throw ApiError.notFound('Akun saldo tidak ditemukan');

  const aggregate = await prisma.deposit.aggregate({
    where: { nasabahId: userId, status: 'CONFIRMED' },
    _sum: { estimatedValue: true, totalWeightGram: true },
    _count: true,
  });

  return {
    balanceGram: toNumber(account.balanceGram),
    balanceKg: gramToKg(account.balanceGram),
    totalDepositedGram: toNumber(aggregate._sum.totalWeightGram ?? 0n),
    totalDepositedKg: gramToKg(aggregate._sum.totalWeightGram ?? 0n),
    estimatedTotalValue: toNumber(aggregate._sum.estimatedValue ?? 0n),
    depositCount: aggregate._count,
  };
}

export async function meLedger(
  userId: string,
  params: { from?: string; to?: string; page: number; limit: number },
) {
  const { page, limit, skip, take } = getPagination(params);
  const account = await prisma.memberAccount.findUnique({ where: { userId } });
  if (!account) throw ApiError.notFound('Akun saldo tidak ditemukan');

  const where: Prisma.BalanceLedgerWhereInput = {
    accountId: account.id,
    ...(params.from || params.to
      ? {
          createdAt: {
            ...(params.from ? { gte: new Date(`${params.from}T00:00:00.000Z`) } : {}),
            ...(params.to ? { lte: new Date(`${params.to}T23:59:59.999Z`) } : {}),
          },
        }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.balanceLedger.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    }),
    prisma.balanceLedger.count({ where }),
  ]);

  return {
    data: rows.map((row) => ({
      id: row.id,
      direction: row.direction,
      weightDeltaGram: toNumber(row.weightDeltaGram),
      weightDeltaKg: gramToKg(row.weightDeltaGram),
      weightAfterGram: toNumber(row.weightAfterGram),
      weightAfterKg: gramToKg(row.weightAfterGram),
      refType: row.refType,
      note: row.note,
      createdAt: row.createdAt,
    })),
    meta: buildMeta(page, limit, total),
  };
}
