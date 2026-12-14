import { z } from 'zod';

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional().default(''),
  status: z.enum(['ACTIVE', 'INACTIVE', 'PENDING', 'ARCHIVED']).optional(),
  sortBy: z.string().trim().optional(),
  sortDir: z.enum(['asc', 'desc']).optional().default('desc')
});

export type ListQuery = z.infer<typeof listQuerySchema> & {
  skip: number;
  take: number;
};

export function parseListQuery(query: unknown, allowedSort: string[] = ['createdAt', 'updatedAt', 'name']): ListQuery {
  const parsed = listQuerySchema.parse(query);
  const sortBy = allowedSort.includes(String(parsed.sortBy || ''))
    ? String(parsed.sortBy)
    : allowedSort[0] || 'createdAt';
  return {
    ...parsed,
    sortBy,
    skip: (parsed.page - 1) * parsed.pageSize,
    take: parsed.pageSize
  };
}

export function listMeta(total: number, page: number, pageSize: number) {
  return {
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize))
  };
}
