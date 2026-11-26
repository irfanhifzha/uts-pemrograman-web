import { z } from 'zod';
import { WEIGHT_LIMITS } from '../constants';

export const depositItemSchema = z.object({
  wasteTypeId: z.string().cuid('Jenis sampah tidak valid'),
  weightKg: z.coerce
    .number()
    .min(WEIGHT_LIMITS.MIN_ITEM_KG, `Berat minimal ${WEIGHT_LIMITS.MIN_ITEM_KG} kg`)
    .max(WEIGHT_LIMITS.MAX_ITEM_KG, `Berat maksimal ${WEIGHT_LIMITS.MAX_ITEM_KG} kg`),
});

export const createDepositSchema = z
  .object({
    nasabahId: z.string().cuid('Nasabah tidak valid'),
    depositedAt: z.string().datetime().optional(),
    items: z
      .array(depositItemSchema)
      .min(1, 'Minimal satu jenis sampah')
      .max(WEIGHT_LIMITS.MAX_ITEMS, `Maksimal ${WEIGHT_LIMITS.MAX_ITEMS} jenis`),
  })
  .refine(
    (value) => new Set(value.items.map((item) => item.wasteTypeId)).size === value.items.length,
    { message: 'Jenis sampah tidak boleh duplikat', path: ['items'] },
  );

export const voidDepositSchema = z.object({
  reason: z.string().trim().min(5, 'Alasan minimal 5 karakter').max(300),
});

const dateRangeFields = {
  from: z.string().date().optional(),
  to: z.string().date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

const validDateRange = (value: { from?: string; to?: string }) =>
  !value.from || !value.to || value.from <= value.to;

const dateRangeError = {
  message: 'Tanggal awal tidak boleh melewati tanggal akhir',
  path: ['from'],
};

export const listDepositsQuery = z
  .object({
    nasabahId: z.string().cuid().optional(),
    wasteTypeId: z.string().cuid().optional(),
    status: z.enum(['CONFIRMED', 'VOID']).optional(),
    q: z.string().trim().max(100).optional(),
    ...dateRangeFields,
  })
  .refine(validDateRange, dateRangeError);

export const meDepositsQuery = z
  .object({
    wasteTypeId: z.string().cuid().optional(),
    status: z.enum(['CONFIRMED', 'VOID']).optional(),
    q: z.string().trim().max(100).optional(),
    ...dateRangeFields,
  })
  .refine(validDateRange, dateRangeError);

export const meLedgerQuery = z
  .object({
    ...dateRangeFields,
  })
  .refine(validDateRange, dateRangeError);

export type CreateDepositInput = z.infer<typeof createDepositSchema>;
export type VoidDepositInput = z.infer<typeof voidDepositSchema>;
