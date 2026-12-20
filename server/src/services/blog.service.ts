import type { BlogPost, Category, Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { adminListQuerySchema, blogPostSchema, blogPostUpdateSchema } from '@portfolio/shared';
import { prisma } from '../config/prisma.js';
import { conflict, notFound } from '../utils/errors.js';
import { cleanSearch, paginationMeta, parsePagination, toDate } from '../utils/http.js';

export type BlogCreateInput = z.infer<typeof blogPostSchema>;
export type BlogUpdateInput = z.infer<typeof blogPostUpdateSchema>;
type AdminListQuery = z.infer<typeof adminListQuerySchema>;
type PostWithCategory = BlogPost & { category: Category | null };

const includeCategory = { category: true } satisfies Prisma.BlogPostInclude;

export function toBlogDto(post: PostWithCategory) {
  return { ...post, tags: post.tags ?? [] };
}

function estimateReadingMinutes(content: string): number {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.min(240, Math.round(words / 200)));
}

async function assertCategory(categoryId: string | null | undefined) {
  if (!categoryId) return;
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category || category.kind !== 'BLOG') throw conflict('The selected category is not a blog category');
}

/* ------------------------------ admin ------------------------------ */

export async function adminListPosts(query: AdminListQuery) {
  const { page, limit, skip, take } = parsePagination(query, 20, 100);
  const search = cleanSearch(query.search);
  const status = query.status ?? 'all';
  const where: Prisma.BlogPostWhereInput = {};

  if (status === 'trashed') where.deletedAt = { not: null };
  else {
    where.deletedAt = null;
    if (status === 'published') where.published = true;
    if (status === 'draft') where.published = false;
    if (status === 'featured') where.featured = true;
  }
  if (search) {
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { slug: { contains: search, mode: 'insensitive' } },
      { excerpt: { contains: search, mode: 'insensitive' } },
    ];
  }

  const orderBy: Prisma.BlogPostOrderByWithRelationInput[] =
    query.sort === 'title'
      ? [{ title: query.order === 'desc' ? 'desc' : 'asc' }]
      : query.sort === 'views'
        ? [{ views: query.order === 'asc' ? 'asc' : 'desc' }]
        : [{ createdAt: query.order === 'asc' ? 'asc' : 'desc' }];

  const [items, total] = await Promise.all([
    prisma.blogPost.findMany({ where, include: includeCategory, orderBy, skip, take }),
    prisma.blogPost.count({ where }),
  ]);
  return { items: items.map(toBlogDto), pagination: paginationMeta(total, page, limit) };
}

export async function adminGetPost(id: string) {
  const post = await prisma.blogPost.findUnique({ where: { id }, include: includeCategory });
  if (!post) throw notFound('Blog post not found');
  return toBlogDto(post);
}

export async function adminCreatePost(input: BlogCreateInput) {
  await assertCategory(input.categoryId);
  const { publishedAt, ...rest } = input;
  const created = await prisma.blogPost.create({
    data: {
      ...rest,
      readingMinutes: input.readingMinutes ?? estimateReadingMinutes(input.content),
      publishedAt: publishedAt ? new Date(publishedAt) : input.published ? new Date() : null,
    },
    include: includeCategory,
  });
  return toBlogDto(created);
}

export async function adminUpdatePost(id: string, input: BlogUpdateInput) {
  const existing = await prisma.blogPost.findUnique({ where: { id } });
  if (!existing) throw notFound('Blog post not found');
  if (input.categoryId !== undefined) await assertCategory(input.categoryId);

  const { publishedAt, ...rest } = input;
  const data: Prisma.BlogPostUncheckedUpdateInput = { ...rest };
  if (publishedAt !== undefined) data.publishedAt = publishedAt ? new Date(publishedAt) : null;
  if (input.published === true && existing.publishedAt === null && publishedAt === undefined) {
    data.publishedAt = new Date();
  }
  if (input.content && input.readingMinutes === undefined) {
    data.readingMinutes = estimateReadingMinutes(input.content);
  }
  const updated = await prisma.blogPost.update({ where: { id }, data, include: includeCategory });
  return toBlogDto(updated);
}

export async function adminSoftDeletePost(id: string) {
  const existing = await prisma.blogPost.findUnique({ where: { id } });
  if (!existing) throw notFound('Blog post not found');
  await prisma.blogPost.update({ where: { id }, data: { deletedAt: new Date(), published: false } });
}

export async function adminRestorePost(id: string) {
  const existing = await prisma.blogPost.findUnique({ where: { id } });
  if (!existing) throw notFound('Blog post not found');
  const restored = await prisma.blogPost.update({ where: { id }, data: { deletedAt: null }, include: includeCategory });
  return toBlogDto(restored);
}

export async function adminPermanentDeletePost(id: string) {
  const existing = await prisma.blogPost.findUnique({ where: { id } });
  if (!existing) throw notFound('Blog post not found');
  if (!existing.deletedAt) throw conflict('Move the post to trash before deleting it permanently');
  await prisma.blogPost.delete({ where: { id } });
}

/* ------------------------------ public ------------------------------ */

export interface PublicBlogQuery {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  tag?: string;
  featured?: boolean;
  sort?: string;
}

export async function publicListPosts(query: PublicBlogQuery) {
  const { page, limit, skip, take } = parsePagination(query, 9, 36);
  const search = cleanSearch(query.search);
  const where: Prisma.BlogPostWhereInput = {
    published: true,
    deletedAt: null,
    ...(query.featured !== undefined ? { featured: query.featured } : {}),
    ...(query.category ? { category: { slug: query.category, kind: 'BLOG' } } : {}),
    ...(query.tag ? { tags: { has: query.tag } } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { excerpt: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };
  const orderBy: Prisma.BlogPostOrderByWithRelationInput[] =
    query.sort === 'oldest'
      ? [{ publishedAt: 'asc' }]
      : query.sort === 'popular'
        ? [{ views: 'desc' }]
        : [{ publishedAt: 'desc' }];

  const [items, total] = await Promise.all([
    prisma.blogPost.findMany({ where, include: includeCategory, orderBy, skip, take }),
    prisma.blogPost.count({ where }),
  ]);
  return { items: items.map(toBlogDto), pagination: paginationMeta(total, page, limit) };
}

export async function publicGetPost(slug: string) {
  const post = await prisma.blogPost.findFirst({
    where: { slug, published: true, deletedAt: null },
    include: includeCategory,
  });
  if (!post) throw notFound('Article not found');
  await prisma.blogPost.update({ where: { id: post.id }, data: { views: { increment: 1 } } }).catch(() => undefined);

  const related = await prisma.blogPost.findMany({
    where: {
      published: true,
      deletedAt: null,
      id: { not: post.id },
      ...(post.categoryId ? { categoryId: post.categoryId } : {}),
    },
    include: includeCategory,
    orderBy: { publishedAt: 'desc' },
    take: 3,
  });
  return { ...toBlogDto(post), views: post.views + 1, related: related.map(toBlogDto) };
}

export { toDate };
