import { DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT } from '@rekampilah/shared';

export interface PaginationInput {
  page?: number;
  limit?: number;
}

export function getPagination(input: PaginationInput) {
  const page = Math.max(input.page ?? DEFAULT_PAGE, 1);
  const limit = Math.min(Math.max(input.limit ?? DEFAULT_LIMIT, 1), MAX_LIMIT);
  return { page, limit, skip: (page - 1) * limit, take: limit };
}

export function buildMeta(page: number, limit: number, total: number) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(Math.ceil(total / limit), 1),
  };
}
