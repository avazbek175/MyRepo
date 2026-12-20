import type { Prisma, Project, ProjectImage, Category } from '@prisma/client';
import type { z } from 'zod';
import type { projectSchema, projectUpdateSchema, adminListQuerySchema } from '@portfolio/shared';
import { prisma } from '../config/prisma.js';
import { notFound, conflict } from '../utils/errors.js';
import { paginationMeta, parsePagination, cleanSearch } from '../utils/http.js';

export type ProjectCreateInput = z.infer<typeof projectSchema>;
export type ProjectUpdateInput = z.infer<typeof projectUpdateSchema>;
type AdminListQuery = z.infer<typeof adminListQuerySchema>;
type ProjectWithRelations = Project & { category: Category | null; images: ProjectImage[] };

const includeRelations = {
  category: true,
  images: { orderBy: { sortOrder: 'asc' } },
} satisfies Prisma.ProjectInclude;

export function toProjectDto(project: ProjectWithRelations) {
  const { images, ...rest } = project;
  return { ...rest, gallery: images.map((i) => i.url) };
}

function buildAdminWhere(query: AdminListQuery): Prisma.ProjectWhereInput {
  const search = cleanSearch(query.search);
  const where: Prisma.ProjectWhereInput = {};
  const status = query.status ?? 'all';

  if (status === 'trashed') {
    where.deletedAt = { not: null };
  } else {
    where.deletedAt = null;
    if (status === 'published') where.published = true;
    if (status === 'draft') where.published = false;
    if (status === 'featured') where.featured = true;
  }
  if (search) {
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { slug: { contains: search, mode: 'insensitive' } },
      { shortDescription: { contains: search, mode: 'insensitive' } },
    ];
  }
  return where;
}

function adminOrderBy(query: AdminListQuery): Prisma.ProjectOrderByWithRelationInput[] {
  const dir = query.order === 'asc' ? 'asc' : query.order === 'desc' ? 'desc' : undefined;
  switch (query.sort) {
    case 'title':
      return [{ title: dir ?? 'asc' }];
    case 'createdAt':
      return [{ createdAt: dir ?? 'desc' }];
    case 'publishedAt':
      return [{ publishedAt: dir ?? 'desc' }];
    case 'views':
      return [{ views: dir ?? 'desc' }];
    default:
      return [{ sortOrder: 'asc' }, { createdAt: dir ?? 'desc' }];
  }
}

export async function adminListProjects(query: AdminListQuery) {
  const { page, limit, skip, take } = parsePagination(query, 20, 100);
  const where = buildAdminWhere(query);
  const [items, total] = await Promise.all([
    prisma.project.findMany({ where, include: includeRelations, orderBy: adminOrderBy(query), skip, take }),
    prisma.project.count({ where }),
  ]);
  return { items: items.map(toProjectDto), pagination: paginationMeta(total, page, limit) };
}

export async function adminGetProject(id: string) {
  const project = await prisma.project.findUnique({ where: { id }, include: includeRelations });
  if (!project) throw notFound('Project not found');
  return toProjectDto(project);
}

async function assertCategory(categoryId: string | null | undefined) {
  if (!categoryId) return;
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category || category.kind !== 'PROJECT') throw conflict('The selected category is not a project category');
}

function createData(input: ProjectCreateInput): Prisma.ProjectUncheckedCreateInput {
  const { gallery, publishedAt, ...rest } = input;
  return {
    ...rest,
    publishedAt: publishedAt ? new Date(publishedAt) : input.published ? new Date() : null,
    images: { create: gallery.map((url, index) => ({ url, sortOrder: index })) },
  };
}

export async function adminCreateProject(input: ProjectCreateInput) {
  await assertCategory(input.categoryId);
  const created = await prisma.project.create({ data: createData(input), include: includeRelations });
  return toProjectDto(created);
}

export async function adminUpdateProject(id: string, input: ProjectUpdateInput) {
  const existing = await prisma.project.findUnique({ where: { id } });
  if (!existing) throw notFound('Project not found');
  if (input.categoryId !== undefined) await assertCategory(input.categoryId);

  const { gallery, publishedAt, ...rest } = input;
  const data: Prisma.ProjectUncheckedUpdateInput = { ...rest };
  if (publishedAt !== undefined) data.publishedAt = publishedAt ? new Date(publishedAt) : null;
  if (input.published === true && existing.publishedAt === null && publishedAt === undefined) {
    data.publishedAt = new Date();
  }
  if (input.slug !== undefined) data.slug = input.slug;

  const updated = await prisma.$transaction(async (tx) => {
    await tx.project.update({ where: { id }, data });
    if (gallery !== undefined) {
      await tx.projectImage.deleteMany({ where: { projectId: id } });
      if (gallery.length > 0) {
        await tx.projectImage.createMany({
          data: gallery.map((url, index) => ({ projectId: id, url, sortOrder: index })),
        });
      }
    }
    return tx.project.findUniqueOrThrow({ where: { id }, include: includeRelations });
  });
  return toProjectDto(updated);
}

export async function adminSoftDeleteProject(id: string) {
  const existing = await prisma.project.findUnique({ where: { id } });
  if (!existing) throw notFound('Project not found');
  await prisma.project.update({ where: { id }, data: { deletedAt: new Date(), published: false } });
}

export async function adminRestoreProject(id: string) {
  const existing = await prisma.project.findUnique({ where: { id } });
  if (!existing) throw notFound('Project not found');
  const restored = await prisma.project.update({ where: { id }, data: { deletedAt: null }, include: includeRelations });
  return toProjectDto(restored);
}

export async function adminPermanentDeleteProject(id: string) {
  const existing = await prisma.project.findUnique({ where: { id } });
  if (!existing) throw notFound('Project not found');
  if (!existing.deletedAt) throw conflict('Move the project to trash before deleting it permanently');
  await prisma.project.delete({ where: { id } });
}

/* ----------------------------- public ----------------------------- */

export interface PublicProjectQuery {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  featured?: boolean;
  sort?: string;
}

function publicWhere(query: PublicProjectQuery): Prisma.ProjectWhereInput {
  const search = cleanSearch(query.search);
  return {
    published: true,
    deletedAt: null,
    ...(query.featured !== undefined ? { featured: query.featured } : {}),
    ...(query.category ? { category: { slug: query.category, kind: 'PROJECT' } } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { shortDescription: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
            { technologies: { has: search } },
          ],
        }
      : {}),
  };
}

function publicOrderBy(sort: string | undefined): Prisma.ProjectOrderByWithRelationInput[] {
  switch (sort) {
    case 'newest':
      return [{ publishedAt: 'desc' }];
    case 'oldest':
      return [{ publishedAt: 'asc' }];
    case 'popular':
      return [{ views: 'desc' }, { publishedAt: 'desc' }];
    case 'title':
      return [{ title: 'asc' }];
    default:
      return [{ sortOrder: 'asc' }, { publishedAt: 'desc' }];
  }
}

export async function publicListProjects(query: PublicProjectQuery) {
  const { page, limit, skip, take } = parsePagination(query, 12, 48);
  const where = publicWhere(query);
  const [items, total] = await Promise.all([
    prisma.project.findMany({ where, include: includeRelations, orderBy: publicOrderBy(query.sort), skip, take }),
    prisma.project.count({ where }),
  ]);
  return { items: items.map(toProjectDto), pagination: paginationMeta(total, page, limit) };
}

export async function publicGetProject(slug: string) {
  const project = await prisma.project.findFirst({
    where: { slug, published: true, deletedAt: null },
    include: includeRelations,
  });
  if (!project) throw notFound('Project not found');

  await prisma.project.update({ where: { id: project.id }, data: { views: { increment: 1 } } }).catch(() => undefined);

  const related = await prisma.project.findMany({
    where: {
      published: true,
      deletedAt: null,
      id: { not: project.id },
      ...(project.categoryId ? { categoryId: project.categoryId } : {}),
    },
    include: includeRelations,
    orderBy: [{ publishedAt: 'desc' }],
    take: 3,
  });

  return { ...toProjectDto(project), views: project.views + 1, related: related.map(toProjectDto) };
}
