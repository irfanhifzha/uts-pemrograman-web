import { prisma } from '../config/prisma';
import { gramToKg, toNumber } from '../utils/weight';

const CACHE_TTL_MS = 60_000;
let cachedStats: { value: Awaited<ReturnType<typeof computeStats>>; expiresAt: number } | null = null;

export function clearPublicStatsCache() {
  cachedStats = null;
}

async function computeStats() {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  const period = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;

  const [sorting, depositAgg, householdCount, householdsWithRecord] = await Promise.all([
    prisma.sortingRecord.findMany({
      where: { period },
      select: { organicGram: true, inorganicGram: true, residueGram: true, isSorting: true },
    }),
    prisma.deposit.aggregate({
      where: { status: 'CONFIRMED', depositedAt: { gte: start, lt: end } },
      _sum: { totalWeightGram: true, estimatedValue: true },
      _count: true,
    }),
    prisma.household.count(),
    prisma.sortingRecord.count({ where: { period } }),
  ]);

  const organic = sorting.reduce((sum, row) => sum + Number(row.organicGram), 0);
  const inorganic = sorting.reduce((sum, row) => sum + Number(row.inorganicGram), 0);
  const residue = sorting.reduce((sum, row) => sum + Number(row.residueGram), 0);
  const total = organic + inorganic + residue;

  return {
    period,
    households: householdCount,
    householdsRecorded: householdsWithRecord,
    householdsSorting: sorting.filter((row) => row.isSorting).length,
    organicGram: organic,
    organicKg: gramToKg(organic),
    inorganicGram: inorganic,
    inorganicKg: gramToKg(inorganic),
    residueGram: residue,
    residueKg: gramToKg(residue),
    totalGram: total,
    totalKg: gramToKg(total),
    residueRatio: total === 0 ? null : Number((residue / total).toFixed(4)),
    deposits: {
      count: depositAgg._count,
      totalWeightGram: toNumber(depositAgg._sum.totalWeightGram ?? 0n),
      totalWeightKg: gramToKg(depositAgg._sum.totalWeightGram ?? 0n),
      estimatedValue: toNumber(depositAgg._sum.estimatedValue ?? 0n),
    },
  };
}

export async function stats() {
  const now = Date.now();
  if (cachedStats && cachedStats.expiresAt > now) {
    return cachedStats.value;
  }

  const value = await computeStats();
  cachedStats = { value, expiresAt: now + CACHE_TTL_MS };
  return value;
}
