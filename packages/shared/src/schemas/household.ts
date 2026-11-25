import { z } from 'zod';

export const createHouseholdSchema = z.object({
  headName: z.string().trim().min(2, 'Nama minimal 2 karakter').max(120),
  memberCount: z.coerce.number().int().min(1, 'Minimal 1 anggota').max(30),
  address: z.string().trim().min(5, 'Alamat minimal 5 karakter').max(200),
  rt: z.string().trim().regex(/^\d{1,3}$/, 'RT berupa 1–3 angka'),
  rw: z.string().trim().regex(/^\d{1,3}$/, 'RW berupa 1–3 angka'),
  kelurahan: z.string().trim().min(2).max(80),
  note: z.string().trim().max(300).optional().or(z.literal('')),
});

export const updateHouseholdSchema = createHouseholdSchema.partial();

export const listHouseholdsQuery = z.object({
  q: z.string().trim().max(100).optional(),
  rt: z.string().trim().max(3).optional(),
  rw: z.string().trim().max(3).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const upsertSortingSchema = z.object({
  householdId: z.string().cuid('Rumah tidak valid'),
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Periode harus format YYYY-MM'),
  isSorting: z.boolean(),
  organicKg: z.coerce.number().min(0).max(500),
  inorganicKg: z.coerce.number().min(0).max(500),
  residueKg: z.coerce.number().min(0).max(500),
  note: z.string().trim().max(300).optional().or(z.literal('')),
});

export const listSortingQuery = z.object({
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
  rt: z.string().trim().max(3).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const activityCategoriesSchema = z.enum([
  'SOSIALISASI',
  'PENDAMPINGAN',
  'PENDATAAN',
  'KOORDINASI',
  'PELATIHAN',
  'LAINNYA',
]);

export const createActivitySchema = z.object({
  date: z.string().date('Tanggal tidak valid'),
  category: activityCategoriesSchema,
  title: z.string().trim().min(5, 'Judul minimal 5 karakter').max(150),
  description: z.string().trim().min(10, 'Deskripsi minimal 10 karakter').max(1000),
  quantity: z.coerce.number().int().min(0).max(1_000_000).optional(),
  unit: z.string().trim().max(20).optional().or(z.literal('')),
  evidenceUrl: z.string().trim().url('Tautan bukti harus berupa URL').max(500).optional().or(z.literal('')),
});

export const updateActivitySchema = createActivitySchema.partial();

export const listActivitiesQuery = z.object({
  category: activityCategoriesSchema.optional(),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
  userId: z.string().cuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
