export const ROLE = {
  ADMIN: 'ADMIN',
  PETUGAS: 'PETUGAS',
  NASABAH: 'NASABAH',
} as const;

export type Role = (typeof ROLE)[keyof typeof ROLE];

export const USER_STATUS = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
} as const;

export const DEPOSIT_STATUS = {
  CONFIRMED: 'CONFIRMED',
  VOID: 'VOID',
} as const;

export const PICKUP_STATUS = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  COMPLETED: 'COMPLETED',
  REJECTED: 'REJECTED',
  CANCELED: 'CANCELED',
} as const;

export const TIME_WINDOWS = ['PAGI', 'SIANG', 'SORE'] as const;
export type TimeWindow = (typeof TIME_WINDOWS)[number];

export const TIME_WINDOW_LABEL: Record<TimeWindow, string> = {
  PAGI: 'Pagi (07.00–10.00)',
  SIANG: 'Siang (10.00–14.00)',
  SORE: 'Sore (15.00–17.00)',
};

export const WASTE_CATEGORIES = [
  'PLASTIK',
  'KERTAS',
  'LOGAM',
  'KACA',
  'ORGANIK',
  'LAINNYA',
] as const;

export const ACTIVITY_CATEGORIES = [
  'SOSIALISASI',
  'PENDAMPINGAN',
  'PENDATAAN',
  'KOORDINASI',
  'PELATIHAN',
  'LAINNYA',
] as const;

export const ERROR_CODE = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  BUSINESS_RULE: 'BUSINESS_RULE',
  TOO_MANY_REQUESTS: 'TOO_MANY_REQUESTS',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export type ErrorCode = (typeof ERROR_CODE)[keyof typeof ERROR_CODE];

export const API_BASE = '/api/v1';
export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

export const WEIGHT_LIMITS = {
  MIN_ITEM_KG: 0.1,
  MAX_ITEM_KG: 500,
  MAX_ITEMS: 20,
};

export const MAX_ACTIVE_PICKUPS = 3;
