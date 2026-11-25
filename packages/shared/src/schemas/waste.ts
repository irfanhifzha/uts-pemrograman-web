import { z } from 'zod';
import { WASTE_CATEGORIES } from '../constants';

export const wasteCategorySchema = z.enum(WASTE_CATEGORIES);

export const createWasteTypeSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, 'Kode minimal 2 karakter')
    .max(20)
    .regex(/^[A-Z0-9_-]+$/, 'Kode hanya huruf, angka, garis bawah, atau strip'),
  name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(80),
  category: wasteCategorySchema,
  description: z.string().trim().max(300).optional().or(z.literal('')),
});

export const updateWasteTypeSchema = createWasteTypeSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const createWastePriceSchema = z.object({
  pricePerKg: z.coerce
    .number()
    .int('Harga harus bilangan bulat rupiah')
    .positive('Harga harus lebih dari 0')
    .max(100_000_000),
  effectiveFrom: z.string().date('Tanggal tidak valid (YYYY-MM-DD)'),
});

export const listWasteTypesQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category: wasteCategorySchema.optional(),
  isActive: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => (value === undefined ? undefined : value === 'true')),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateWasteTypeInput = z.infer<typeof createWasteTypeSchema>;
export type UpdateWasteTypeInput = z.infer<typeof updateWasteTypeSchema>;
export type CreateWastePriceInput = z.infer<typeof createWastePriceSchema>;
