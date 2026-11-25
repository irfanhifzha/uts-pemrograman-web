import { z } from 'zod';
import { TIME_WINDOWS, WEIGHT_LIMITS } from '../constants';
import { depositItemSchema } from './deposit';

export const createPickupSchema = z.object({
  requestedDate: z.string().date('Tanggal tidak valid'),
  timeWindow: z.enum(TIME_WINDOWS),
  address: z.string().trim().min(10, 'Alamat minimal 10 karakter').max(200),
  note: z.string().trim().max(300).optional().or(z.literal('')),
  estimatedWeightKg: z.coerce
    .number()
    .min(WEIGHT_LIMITS.MIN_ITEM_KG)
    .max(WEIGHT_LIMITS.MAX_ITEM_KG)
    .optional(),
});

export const approvePickupSchema = z.object({
  officerId: z.string().cuid().optional(),
  scheduledAt: z.string().datetime(),
  note: z.string().trim().max(300).optional(),
});

export const rejectPickupSchema = z.object({
  reason: z.string().trim().min(5, 'Alasan minimal 5 karakter').max(300),
});

export const completePickupSchema = z
  .object({
    items: z.array(depositItemSchema).min(1).max(WEIGHT_LIMITS.MAX_ITEMS),
    note: z.string().trim().max(300).optional(),
  })
  .refine(
    (value) => new Set(value.items.map((item) => item.wasteTypeId)).size === value.items.length,
    { message: 'Jenis sampah tidak boleh duplikat', path: ['items'] },
  );

export const listPickupsQuery = z
  .object({
    status: z.enum(['PENDING', 'APPROVED', 'COMPLETED', 'REJECTED', 'CANCELED']).optional(),
    from: z.string().date().optional(),
    to: z.string().date().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: 'Tanggal awal tidak boleh melewati tanggal akhir',
    path: ['from'],
  });

export type CreatePickupInput = z.infer<typeof createPickupSchema>;
