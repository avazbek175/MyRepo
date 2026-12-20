import type { Locale as PrismaLocale, Prisma, SiteSetting } from '@prisma/client';
import {
  contentValueSchemas,
  type SiteSettingsInput,
} from '@portfolio/shared';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { AppError, badRequest, notFound } from '../utils/errors.js';

export async function getSettingsRow(): Promise<SiteSetting> {
  const row = await prisma.siteSetting.findUnique({ where: { id: 'singleton' } });
  if (!row) {
    throw new AppError(
      503,
      'NOT_INITIALIZED',
      'Site settings are missing. Run "npm run db:seed" to initialise default content.',
    );
  }
  return row;
}

export function toSettingsDto(row: SiteSetting) {
  const { createdAt: _createdAt, updatedAt, ...rest } = row;
  return { ...rest, updatedAt };
}

export async function updateSettings(input: SiteSettingsInput) {
  const data = {
    ...input,
    defaultLocale: input.defaultLocale.toUpperCase() as PrismaLocale,
  };
  const row = await prisma.siteSetting.upsert({
    where: { id: 'singleton' },
    update: data,
    create: { id: 'singleton', ...data },
  });
  return toSettingsDto(row);
}

export async function getContentBlocks() {
  const blocks = await prisma.contentBlock.findMany({ orderBy: { key: 'asc' } });
  return blocks.map((b) => ({ key: b.key, value: b.value, updatedAt: b.updatedAt }));
}

export async function getContentMap(): Promise<Record<string, unknown>> {
  const blocks = await prisma.contentBlock.findMany();
  return Object.fromEntries(blocks.map((b) => [b.key, b.value]));
}

const fallbackValueSchema = z.record(z.unknown());

export async function updateContentBlock(key: string, value: unknown) {
  const validator = contentValueSchemas[key] ?? fallbackValueSchema;
  const parsed = validator.safeParse(value);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const path = issue.path.join('.') || '_';
      (fieldErrors[path] ??= []).push(issue.message);
    }
    throw badRequest('Content validation failed', { fieldErrors });
  }
  const block = await prisma.contentBlock.upsert({
    where: { key },
    update: { value: parsed.data as Prisma.InputJsonValue },
    create: { key, value: parsed.data as Prisma.InputJsonValue },
  });
  return { key: block.key, value: block.value, updatedAt: block.updatedAt };
}

export async function deleteContentBlock(key: string) {
  const existing = await prisma.contentBlock.findUnique({ where: { key } });
  if (!existing) throw notFound('Content block not found');
  await prisma.contentBlock.delete({ where: { key } });
}

export async function getNavigation() {
  return prisma.navigationItem.findMany({ orderBy: [{ location: 'asc' }, { sortOrder: 'asc' }] });
}

export async function getActiveNavigation() {
  return prisma.navigationItem.findMany({
    where: { isActive: true },
    orderBy: [{ location: 'asc' }, { sortOrder: 'asc' }],
  });
}

export async function getActiveSocialLinks() {
  return prisma.socialLink.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: 'asc' },
  });
}

export async function getPageSeoList() {
  return prisma.pageSeo.findMany({ orderBy: { route: 'asc' } });
}

/**
 * Everything the public site needs on first load (settings, editable content,
 * navigation, social links, per-page SEO). One request keeps the UI fast and
 * guarantees no content is hardcoded in the frontend.
 */
export async function getBootstrap() {
  const [settings, content, navigation, socialLinks, pageSeo] = await Promise.all([
    getSettingsRow(),
    getContentMap(),
    getActiveNavigation(),
    getActiveSocialLinks(),
    getPageSeoList(),
  ]);
  let settingsDto = null;
  if (settings) {
    settingsDto = toSettingsDto(settings);
  }
  return {
    settings: settingsDto,
    content,
    navigation,
    socialLinks,
    pageSeo,
  };
}
