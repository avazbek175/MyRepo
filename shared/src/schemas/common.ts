import { z } from 'zod';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, LOCALES, PLATFORMS, DOWNLOAD_PROVIDERS } from '../constants';

/** Lowercase kebab-case slug, 2-120 chars */
export const slugSchema = z
  .string()
  .trim()
  .min(2, 'Slug is too short')
  .max(120, 'Slug is too long')
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single hyphens');

const httpUrl = z
  .string()
  .trim()
  .max(2000)
  .url('Must be a valid URL')
  .refine((v) => /^https?:\/\//i.test(v), 'Only http(s) URLs are allowed');

/** Asset URL: absolute http(s) URL or a site-relative path (never javascript:, data: etc.) */
export const assetUrlSchema = z
  .string()
  .trim()
  .max(2000)
  .refine(
    (v) => v.startsWith('/') || /^https?:\/\//i.test(v),
    'Must be a valid http(s) URL or a site-relative path',
  );

function emptyToNull<T extends z.ZodTypeAny>(schema: T) {
  return z.preprocess((v) => (v === '' || v === undefined ? null : v), schema.nullable());
}

export const optionalExternalUrl = emptyToNull(httpUrl);
export const optionalAssetUrl = emptyToNull(assetUrlSchema);
export const requiredExternalUrl = httpUrl;

export const uuidSchema = z.string().uuid('Invalid identifier');

export const booleanQuery = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((v) => v === true || v === 'true' || v === '1')
  .optional();

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

export const adminListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  status: z.enum(['all', 'published', 'draft', 'featured', 'trashed']).optional(),
  sort: z.string().max(40).optional(),
  order: z.enum(['asc', 'desc']).optional(),
});

export const dateStringSchema = z
  .string()
  .min(1, 'Date is required')
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date');

export const optionalDateString = z.preprocess(
  (v) => (v === '' || v === undefined ? null : v),
  dateStringSchema.nullable(),
);

export const idParamSchema = z.object({ id: uuidSchema });
export const slugParamSchema = z.object({ slug: slugSchema });

export const platformEnum = z.enum(PLATFORMS);
export const downloadProviderEnum = z.enum(DOWNLOAD_PROVIDERS);
export const localeEnum = z.enum(LOCALES);

export const tagsSchema = z
  .array(z.string().trim().min(1).max(40))
  .max(20)
  .default([]);

export const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Use a 6-digit hex color like #C6F24E');

export type PaginatedResult<T> = {
  items: T[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};
