import { BadRequestException } from '@nestjs/common';

export interface PageQuery {
  page?: number | string;
  limit?: number | string;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function normalizePage(query: PageQuery, maxLimit = 200) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number(query.limit) || 20));
  return { page, limit, offset: (page - 1) * limit };
}

export function pageMeta(
  total: number,
  page: number,
  limit: number,
): PageMeta {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}

export interface CursorQuery {
  cursor?: string;
  limit?: number | string;
}

export function normalizeCursor(query: CursorQuery, maxLimit = 200) {
  const limit = Math.min(maxLimit, Math.max(1, Number(query.limit) || 30));
  const cursor = query.cursor?.trim() || null;
  return { limit, cursor };
}

export function assertUuid(value: string | undefined | null, label = 'id') {
  const uuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!value || !uuid.test(value)) {
    throw new BadRequestException(`Invalid ${label}`);
  }
  return value;
}
