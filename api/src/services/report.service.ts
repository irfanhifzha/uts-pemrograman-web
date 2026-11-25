import { prisma } from '../config/prisma';
import { gramToKg, toNumber } from '../utils/weight';
import { summary as sortingSummary } from './sorting.service';

function monthBounds(date = new Date()) {
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
  const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1));
  return { start, end };
}

function parseRange(from?: string, to?: string) {
  const now = new Date();
  const defaults = monthBounds(now);
  const start = from ? new Date(`${from}T00:00:00.000Z`) : defaults.start;
  const end = to ? new Date(`${to}T23:59:59.999Z`) : defaults.end;
  return { start, end };
}

function periodsBetween(start: Date, end: Date): string[] {
  const periods: string[] = [];
  const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
  while (cursor <= end && periods.length < 60) {
    periods.push(`${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, '0')}`);
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return periods;
}

export async function summary(params: { from?: string; to?: string }) {
  const { start, end } = parseRange(params.from, params.to);

  const [depositAgg, activeNasabah, balanceAgg, householdCount, sortingRows] = await Promise.all([
    prisma.deposit.aggregate({
      where: { status: 'CONFIRMED', depositedAt: { gte: start, lte: end } },
      _sum: { totalWeightGram: true, estimatedValue: true },
      _count: true,
    }),
    prisma.user.count({ where: { role: 'NASABAH', status: 'ACTIVE' } }),
    prisma.memberAccount.aggregate({ _sum: { balanceGram: true } }),
    prisma.household.count(),
    prisma.sortingRecord.findMany({
      where: { period: { in: periodsBetween(start, end) } },
      select: { organicGram: true, inorganicGram: true, residueGram: true, isSorting: true },
    }),
  ]);

  const organic = sortingRows.reduce((sum, row) => sum + Number(row.organicGram), 0);
  const inorganic = sortingRows.reduce((sum, row) => sum + Number(row.inorganicGram), 0);
  const residue = sortingRows.reduce((sum, row) => sum + Number(row.residueGram), 0);
  const total = organic + inorganic + residue;

  return {
    period: {
      from: start.toISOString().slice(0, 10),
      to: end.toISOString().slice(0, 10),
    },
    deposits: {
      count: depositAgg._count,
      totalWeightGram: toNumber(depositAgg._sum.totalWeightGram ?? 0n),
      totalWeightKg: gramToKg(depositAgg._sum.totalWeightGram ?? 0n),
      estimatedValue: toNumber(depositAgg._sum.estimatedValue ?? 0n),
    },
    activeNasabah,
    households: householdCount,
    totalBalanceGram: toNumber(balanceAgg._sum.balanceGram ?? 0n),
    totalBalanceKg: gramToKg(balanceAgg._sum.balanceGram ?? 0n),
    sorting: {
      organicGram: organic,
      organicKg: gramToKg(organic),
      inorganicGram: inorganic,
      inorganicKg: gramToKg(inorganic),
      residueGram: residue,
      residueKg: gramToKg(residue),
      totalGram: total,
      totalKg: gramToKg(total),
      residueRatio: total === 0 ? null : Number((residue / total).toFixed(4)),
      sortedHouseholds: sortingRows.filter((row) => row.isSorting).length,
      recordedHouseholds: sortingRows.length,
    },
  };
}

export async function byWasteType(params: { from?: string; to?: string }) {
  const { start, end } = parseRange(params.from, params.to);

  const grouped = await prisma.depositItem.groupBy({
    by: ['wasteTypeId'],
    where: {
      deposit: { status: 'CONFIRMED', depositedAt: { gte: start, lte: end } },
    },
    _sum: { weightGram: true, estimatedSubtotal: true },
    _count: true,
  });

  const types = await prisma.wasteType.findMany({
    where: { id: { in: grouped.map((row) => row.wasteTypeId) } },
    select: { id: true, name: true, code: true, category: true },
  });
  const typeMap = new Map(types.map((type) => [type.id, type]));

  return grouped
    .map((row) => {
      const type = typeMap.get(row.wasteTypeId);
      return {
        wasteTypeId: row.wasteTypeId,
        name: type?.name ?? 'Tidak dikenal',
        code: type?.code ?? '-',
        category: type?.category ?? 'LAINNYA',
        totalWeightGram: toNumber(row._sum.weightGram ?? 0n),
        totalWeightKg: gramToKg(row._sum.weightGram ?? 0n),
        estimatedValue: toNumber(row._sum.estimatedSubtotal ?? 0n),
        itemCount: row._count,
      };
    })
    .sort((a, b) => b.totalWeightGram - a.totalWeightGram);
}

export async function areas(period?: string) {
  const now = new Date();
  const target = period ?? `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const rows = await sortingSummary(target);
  return { period: target, areas: rows };
}
