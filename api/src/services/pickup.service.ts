import { Prisma, type PickupStatus } from '@prisma/client';
import type { CreatePickupInput, Role } from '@rekampilah/shared';
import { MAX_ACTIVE_PICKUPS } from '@rekampilah/shared';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { buildMeta, getPagination } from '../utils/pagination';
import { documentCode, todayRange } from '../utils/documentCode';
import { gramToKg, kgToGram, toNumber } from '../utils/weight';
import * as depositService from './deposit.service';

const pickupInclude = {
  nasabah: { select: { id: true, name: true, memberCode: true, address: true, rt: true, rw: true } },
  officer: { select: { id: true, name: true } },
  deposit: { select: { id: true, code: true, totalWeightGram: true, estimatedValue: true } },
} satisfies Prisma.PickupInclude;

type PickupWithRelations = Prisma.PickupGetPayload<{ include: typeof pickupInclude }>;

function mapPickup(pickup: PickupWithRelations) {
  return {
    id: pickup.id,
    code: pickup.code,
    nasabah: pickup.nasabah,
    requestedDate: pickup.requestedDate.toISOString().slice(0, 10),
    timeWindow: pickup.timeWindow,
    address: pickup.address,
    note: pickup.note,
    estimatedWeightGram: pickup.estimatedWeightGram ? toNumber(pickup.estimatedWeightGram) : null,
    estimatedWeightKg: pickup.estimatedWeightGram ? gramToKg(pickup.estimatedWeightGram) : null,
    status: pickup.status,
    officer: pickup.officer,
    scheduledAt: pickup.scheduledAt,
    rejectionReason: pickup.rejectionReason,
    createdAt: pickup.createdAt,
    deposit: pickup.deposit
      ? {
          id: pickup.deposit.id,
          code: pickup.deposit.code,
          totalWeightGram: toNumber(pickup.deposit.totalWeightGram),
          totalWeightKg: gramToKg(pickup.deposit.totalWeightGram),
          estimatedValue: toNumber(pickup.deposit.estimatedValue),
        }
      : null,
  };
}

export async function create(userId: string, input: CreatePickupInput) {
  const requestedDate = new Date(`${input.requestedDate}T00:00:00.000Z`);
  const today = new Date();
  const todayStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));

  if (requestedDate < todayStart) {
    throw ApiError.badRequest('Tanggal penjemputan tidak boleh sebelum hari ini', [
      { field: 'requestedDate', message: 'Pilih tanggal hari ini atau setelahnya' },
    ]);
  }

  const active = await prisma.pickup.count({
    where: { nasabahId: userId, status: { in: ['PENDING', 'APPROVED'] } },
  });
  if (active >= MAX_ACTIVE_PICKUPS) {
    throw ApiError.conflict(
      `Maksimal ${MAX_ACTIVE_PICKUPS} penjemputan aktif. Selesaikan atau batalkan yang lain dulu.`,
    );
  }

  const { start, end } = todayRange();
  const count = await prisma.pickup.count({ where: { createdAt: { gte: start, lt: end } } });

  const pickup = await prisma.pickup.create({
    data: {
      code: documentCode('PU', count + 1),
      nasabahId: userId,
      requestedDate,
      timeWindow: input.timeWindow,
      address: input.address,
      note: input.note || null,
      estimatedWeightGram:
        input.estimatedWeightKg === undefined ? null : BigInt(kgToGram(input.estimatedWeightKg)),
    },
    include: pickupInclude,
  });

  return mapPickup(pickup);
}

export async function list(
  params: { status?: PickupStatus; from?: string; to?: string; page: number; limit: number },
  actor: { id: string; role: Role },
) {
  const { page, limit, skip, take } = getPagination(params);

  const where: Prisma.PickupWhereInput = {
    ...(actor.role === 'NASABAH' ? { nasabahId: actor.id } : {}),
    ...(params.status ? { status: params.status } : {}),
    ...(params.from || params.to
      ? {
          requestedDate: {
            ...(params.from ? { gte: new Date(`${params.from}T00:00:00.000Z`) } : {}),
            ...(params.to ? { lte: new Date(`${params.to}T00:00:00.000Z`) } : {}),
          },
        }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.pickup.findMany({
      where,
      include: pickupInclude,
      orderBy: [{ requestedDate: 'asc' }, { createdAt: 'desc' }],
      skip,
      take,
    }),
    prisma.pickup.count({ where }),
  ]);

  return { data: rows.map(mapPickup), meta: buildMeta(page, limit, total) };
}

export async function detail(id: string, actor: { id: string; role: Role }) {
  const pickup = await prisma.pickup.findUnique({ where: { id }, include: pickupInclude });
  if (!pickup) throw ApiError.notFound('Penjemputan tidak ditemukan');
  if (actor.role === 'NASABAH' && pickup.nasabahId !== actor.id) {
    throw ApiError.notFound('Penjemputan tidak ditemukan');
  }
  return mapPickup(pickup);
}

export async function approve(
  id: string,
  input: { officerId?: string; scheduledAt: string; note?: string },
) {
  const pickup = await prisma.pickup.findUnique({ where: { id } });
  if (!pickup) throw ApiError.notFound('Penjemputan tidak ditemukan');
  if (pickup.status !== 'PENDING') {
    throw ApiError.conflict('Hanya penjemputan berstatus menunggu yang dapat disetujui');
  }

  if (input.officerId) {
    const officer = await prisma.user.findUnique({ where: { id: input.officerId } });
    if (!officer || (officer.role !== 'PETUGAS' && officer.role !== 'ADMIN')) {
      throw ApiError.badRequest('Petugas yang dipilih tidak valid');
    }
  }

  const updated = await prisma.pickup.update({
    where: { id },
    data: {
      status: 'APPROVED',
      officerId: input.officerId ?? null,
      scheduledAt: new Date(input.scheduledAt),
      ...(input.note ? { note: input.note } : {}),
    },
    include: pickupInclude,
  });

  return mapPickup(updated);
}

export async function reject(id: string, reason: string) {
  const pickup = await prisma.pickup.findUnique({ where: { id } });
  if (!pickup) throw ApiError.notFound('Penjemputan tidak ditemukan');
  if (pickup.status !== 'PENDING') {
    throw ApiError.conflict('Hanya penjemputan berstatus menunggu yang dapat ditolak');
  }

  const updated = await prisma.pickup.update({
    where: { id },
    data: { status: 'REJECTED', rejectionReason: reason },
    include: pickupInclude,
  });

  return mapPickup(updated);
}

export async function cancel(id: string, actor: { id: string; role: Role }) {
  const pickup = await prisma.pickup.findUnique({ where: { id } });
  if (!pickup) throw ApiError.notFound('Penjemputan tidak ditemukan');
  if (actor.role === 'NASABAH' && pickup.nasabahId !== actor.id) {
    throw ApiError.notFound('Penjemputan tidak ditemukan');
  }
  if (pickup.status !== 'PENDING' && pickup.status !== 'APPROVED') {
    throw ApiError.conflict('Penjemputan ini tidak dapat dibatalkan');
  }

  const updated = await prisma.pickup.update({
    where: { id },
    data: { status: 'CANCELED' },
    include: pickupInclude,
  });

  return mapPickup(updated);
}

export async function complete(
  id: string,
  items: { wasteTypeId: string; weightKg: number }[],
  actor: { id: string; role: Role },
) {
  const pickup = await prisma.pickup.findUnique({ where: { id } });
  if (!pickup) throw ApiError.notFound('Penjemputan tidak ditemukan');
  if (pickup.status !== 'APPROVED') {
    throw ApiError.conflict('Penjemputan harus berstatus disetujui sebelum diselesaikan');
  }
  if (pickup.depositId) throw ApiError.conflict('Penjemputan ini sudah diselesaikan');

  let deposit;
  try {
    deposit = await depositService.create(
      {
        nasabahId: pickup.nasabahId,
        depositedAt: new Date().toISOString(),
        items,
      },
      actor.id,
      { pickupId: pickup.id },
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw ApiError.conflict('Penjemputan ini sudah diselesaikan');
    }
    throw error;
  }

  const updated = await prisma.pickup.findUniqueOrThrow({ where: { id }, include: pickupInclude });

  return { pickup: mapPickup(updated), deposit };
}
