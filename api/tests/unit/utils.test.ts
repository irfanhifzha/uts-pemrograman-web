import { describe, expect, it } from 'vitest';
import {
  approvePickupSchema,
  completePickupSchema,
  createDepositSchema,
  createPickupSchema,
  meDepositsQuery,
  meLedgerQuery,
  rejectPickupSchema,
  upsertSortingSchema,
} from '@rekampilah/shared';
import { documentCode, todayRange } from '../../src/utils/documentCode';
import { estimateRupiah } from '../../src/utils/estimate';
import { buildMeta, getPagination } from '../../src/utils/pagination';
import { gramToKg, kgToGram, toNumber } from '../../src/utils/weight';

describe('utils/weight', () => {
  it('mengonversi kg ke gram dan kembali ke string 2 desimal', () => {
    expect(kgToGram(2.5)).toBe(2500);
    expect(kgToGram(1.05)).toBe(1050);
    expect(kgToGram(0.1)).toBe(100);
    expect(gramToKg(3700n)).toBe('3.70');
    expect(gramToKg(2500)).toBe('2.50');
    expect(toNumber(3700n)).toBe(3700);
    expect(toNumber(1200)).toBe(1200);
  });
});

describe('utils/estimate', () => {
  it('menghitung estimasi rupiah dengan pembulatan terdekat', () => {
    expect(estimateRupiah(2500, 4500)).toBe(11250);
    expect(estimateRupiah(1200, 2500)).toBe(3000);
    expect(estimateRupiah(333, 1000)).toBe(333);
    expect(estimateRupiah(555, 2501)).toBe(1388);
  });
});

describe('utils/pagination', () => {
  it('menjepit batas halaman dan menghitung meta', () => {
    expect(getPagination({})).toEqual({ page: 1, limit: 20, skip: 0, take: 20 });
    expect(getPagination({ page: 0, limit: 500 })).toEqual({ page: 1, limit: 100, skip: 0, take: 100 });
    expect(getPagination({ page: 3, limit: 10 })).toEqual({ page: 3, limit: 10, skip: 20, take: 10 });
    expect(buildMeta(2, 20, 42)).toEqual({ page: 2, limit: 20, total: 42, totalPages: 3 });
    expect(buildMeta(1, 20, 0)).toEqual({ page: 1, limit: 20, total: 0, totalPages: 1 });
  });
});

describe('utils/documentCode', () => {
  it('membentuk kode DEP dan PU berformat harian serta rentang hari UTC', () => {
    const d = new Date('2026-11-25T09:30:00.000Z');
    expect(documentCode('DEP', 7, d)).toBe('DEP-20261125-0007');
    expect(documentCode('PU', 12, d)).toBe('PU-20261125-0012');

    const { start, end } = todayRange(d);
    expect(start.toISOString()).toBe('2026-11-25T00:00:00.000Z');
    expect(end.toISOString()).toBe('2026-11-26T00:00:00.000Z');
  });
});

describe('shared Zod schemas', () => {
  const cuid1 = 'ckxxxxxxxxxxxxxxxxxxxxxxx';
  const cuid2 = 'ckyyyyyyyyyyyyyyyyyyyyyyy';

  it('memvalidasi createDepositSchema', () => {
    expect(
      createDepositSchema.safeParse({
        nasabahId: cuid1,
        items: [
          { wasteTypeId: cuid1, weightKg: 2.5 },
          { wasteTypeId: cuid2, weightKg: 1.2 },
        ],
      }).success,
    ).toBe(true);

    expect(
      createDepositSchema.safeParse({
        nasabahId: cuid1,
        items: [
          { wasteTypeId: cuid1, weightKg: 1 },
          { wasteTypeId: cuid1, weightKg: 2 },
        ],
      }).success,
    ).toBe(false);

    expect(
      createDepositSchema.safeParse({
        nasabahId: cuid1,
        items: [{ wasteTypeId: cuid1, weightKg: 0.05 }],
      }).success,
    ).toBe(false);
  });

  it('memvalidasi upsertSortingSchema', () => {
    expect(
      upsertSortingSchema.safeParse({
        householdId: cuid1,
        period: '2026-11',
        isSorting: true,
        organicKg: 2.5,
        inorganicKg: 1.2,
        residueKg: 0.8,
      }).success,
    ).toBe(true);

    expect(
      upsertSortingSchema.safeParse({
        householdId: cuid1,
        period: '2026-13',
        isSorting: false,
        organicKg: 0,
        inorganicKg: 0,
        residueKg: 0,
      }).success,
    ).toBe(false);

    expect(
      upsertSortingSchema.safeParse({
        householdId: cuid1,
        period: '2026-11',
        isSorting: false,
        organicKg: -1,
        inorganicKg: 0,
        residueKg: 0,
      }).success,
    ).toBe(false);
  });

  it('memvalidasi skema penjemputan dan query /me', () => {
    expect(
      createPickupSchema.safeParse({
        requestedDate: '2026-11-30',
        timeWindow: 'PAGI',
        address: 'Jl. Melati No. 12, RT 03',
      }).success,
    ).toBe(true);

    expect(
      createPickupSchema.safeParse({
        requestedDate: '2026-11-30',
        timeWindow: 'MALAM',
        address: 'Jl. Melati No. 12',
      }).success,
    ).toBe(false);

    expect(
      approvePickupSchema.safeParse({
        scheduledAt: '2026-11-30T08:00:00.000Z',
      }).success,
    ).toBe(true);

    expect(rejectPickupSchema.safeParse({ reason: 'abc' }).success).toBe(false);
    expect(completePickupSchema.safeParse({ items: [] }).success).toBe(false);

    expect(meLedgerQuery.safeParse({ from: '2026-11-10', to: '2026-11-01' }).success).toBe(false);
    expect(meLedgerQuery.safeParse({ from: '2026-11-01', to: '2026-11-30' }).success).toBe(true);
    const parsedMe = meDepositsQuery.parse({ nasabahId: cuid1 });
    expect('nasabahId' in parsedMe).toBe(false);
  });
});
