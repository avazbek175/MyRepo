import type { Command, CommandCategory, Prisma } from '@prisma/client';
import type { z } from 'zod';
import {
  commandCategorySchema,
  commandCategoryUpdateSchema,
  commandSchema,
  commandUpdateSchema,
} from '@portfolio/shared';
import { prisma } from '../config/prisma.js';
import { cleanSearch, compact, paginationMeta, parsePagination } from '../utils/http.js';
import { conflict, notFound } from '../utils/errors.js';

export type CommandCategoryInput = z.infer<typeof commandCategorySchema>;
export type CommandCategoryUpdateInput = z.infer<typeof commandCategoryUpdateSchema>;
export type CommandInput = z.infer<typeof commandSchema>;
export type CommandUpdateInput = z.infer<typeof commandUpdateSchema>;

type CommandWithCategory = Command & { category: CommandCategory | null };

/* ------------------------------- DTOs ------------------------------- */

function categoryDto(category: CommandCategory) {
  return {
    id: category.id,
    slug: category.slug,
    name: category.name,
    nameEn: category.nameEn,
    nameRu: category.nameRu,
    description: category.description,
    icon: category.icon,
    sortOrder: category.sortOrder,
  };
}

/** Public DTO: published fields only (never admin flags such as `published`). */
export function toPublicCommand(command: CommandWithCategory) {
  return {
    id: command.id,
    slug: command.slug,
    title: command.title,
    titleEn: command.titleEn,
    titleRu: command.titleRu,
    description: command.description,
    descriptionEn: command.descriptionEn,
    descriptionRu: command.descriptionRu,
    command: command.command,
    instructions: command.instructions,
    instructionsEn: command.instructionsEn,
    instructionsRu: command.instructionsRu,
    prerequisites: command.prerequisites,
    prerequisitesEn: command.prerequisitesEn,
    prerequisitesRu: command.prerequisitesRu,
    warning: command.warning,
    warningEn: command.warningEn,
    warningRu: command.warningRu,
    tutorialVideoUrl: command.tutorialVideoUrl,
    tags: command.tags ?? [],
    seoTitle: command.seoTitle,
    seoDescription: command.seoDescription,
    featured: command.featured,
    sortOrder: command.sortOrder,
    publishedAt: command.publishedAt,
    category: command.category ? categoryDto(command.category) : null,
  };
}

/* ---------------------------- public API ---------------------------- */

export interface PublicCommandQuery {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  featured?: boolean;
}

export async function publicListCommands(query: PublicCommandQuery) {
  const { page, limit, skip, take } = parsePagination(query, 24, 60);
  const search = cleanSearch(query.search);
  const where: Prisma.CommandWhereInput = {
    published: true,
    ...(query.category ? { category: { slug: query.category, isActive: true } } : {}),
    ...(query.featured !== undefined ? { featured: query.featured } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
            { command: { contains: search, mode: 'insensitive' } },
            { tags: { has: search } },
          ],
        }
      : {}),
  };
  const [items, total] = await Promise.all([
    prisma.command.findMany({
      where,
      include: { category: true },
      orderBy: [{ featured: 'desc' }, { sortOrder: 'asc' }, { title: 'asc' }],
      skip,
      take,
    }),
    prisma.command.count({ where }),
  ]);
  return { items: items.map(toPublicCommand), pagination: paginationMeta(total, page, limit) };
}

export async function publicGetCommand(slug: string) {
  const command = await prisma.command.findFirst({ where: { slug, published: true }, include: { category: true } });
  if (!command) throw notFound('Command not found');
  return toPublicCommand(command);
}

export async function publicListCommandCategories() {
  const items = await prisma.commandCategory.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: { _count: { select: { commands: { where: { published: true } } } } },
  });
  return items.map((category) => ({ ...categoryDto(category), commandCount: category._count.commands }));
}

/* ----------------------------- admin API ----------------------------- */

export interface AdminCommandQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'all' | 'published' | 'draft' | 'featured';
  categoryId?: string;
}

export async function adminListCommands(query: AdminCommandQuery) {
  const { page, limit, skip, take } = parsePagination(query, 20, 100);
  const search = cleanSearch(query.search);
  const where: Prisma.CommandWhereInput = {
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    ...(query.status === 'published'
      ? { published: true }
      : query.status === 'draft'
        ? { published: false }
        : query.status === 'featured'
          ? { featured: true }
          : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { slug: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
            { command: { contains: search, mode: 'insensitive' } },
            { tags: { has: search } },
          ],
        }
      : {}),
  };
  const [items, total] = await Promise.all([
    prisma.command.findMany({
      where,
      include: { category: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      skip,
      take,
    }),
    prisma.command.count({ where }),
  ]);
  return { items, pagination: paginationMeta(total, page, limit) };
}

export async function adminGetCommand(id: string) {
  const command = await prisma.command.findUnique({ where: { id }, include: { category: true } });
  if (!command) throw notFound('Command not found');
  return command;
}

export async function adminCreateCommand(input: CommandInput) {
  return prisma.command.create({
    data: {
      ...input,
      publishedAt: input.published ? new Date() : null,
    },
    include: { category: true },
  });
}

export async function adminUpdateCommand(id: string, input: CommandUpdateInput) {
  const existing = await prisma.command.findUnique({ where: { id } });
  if (!existing) throw notFound('Command not found');
  const data: Prisma.CommandUncheckedUpdateInput = compact({ ...input });
  if (input.published === true && existing.publishedAt === null) data.publishedAt = new Date();
  return prisma.command.update({ where: { id }, data, include: { category: true } });
}

export async function adminDeleteCommand(id: string) {
  const existing = await prisma.command.findUnique({ where: { id } });
  if (!existing) throw notFound('Command not found');
  await prisma.command.delete({ where: { id } });
}

/* ------------------------- admin categories ------------------------- */

export async function adminListCommandCategories() {
  const items = await prisma.commandCategory.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: { _count: { select: { commands: true } } },
  });
  return items.map((category) => ({ ...category, commandCount: category._count.commands }));
}

export async function adminCreateCommandCategory(input: CommandCategoryInput) {
  return prisma.commandCategory.create({ data: input });
}

export async function adminUpdateCommandCategory(id: string, input: CommandCategoryUpdateInput) {
  const existing = await prisma.commandCategory.findUnique({ where: { id } });
  if (!existing) throw notFound('Category not found');
  return prisma.commandCategory.update({ where: { id }, data: compact({ ...input }) });
}

export async function adminDeleteCommandCategory(id: string) {
  const category = await prisma.commandCategory.findUnique({ where: { id }, include: { _count: { select: { commands: true } } } });
  if (!category) throw notFound('Category not found');
  if (category._count.commands > 0) {
    throw conflict('This category still has commands. Move or delete them first.');
  }
  await prisma.commandCategory.delete({ where: { id } });
}
