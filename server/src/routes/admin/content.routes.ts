import { Router } from 'express';
import { z } from 'zod';
import {
  LOCALES,
  navigationItemSchema,
  navigationItemUpdateSchema,
  pageSeoSchema,
  pageSeoUpdateSchema,
  socialLinkSchema,
  socialLinkUpdateSchema,
  translationBulkSchema,
  translationSchema,
  translationUpdateSchema,
} from '@portfolio/shared';
import { prisma } from '../../config/prisma.js';
import { requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { getDashboardStats } from '../../services/dashboard.service.js';
import {
  deleteContentBlock,
  getContentBlocks,
  getPageSeoList,
  getSettingsRow,
  toSettingsDto,
  updateContentBlock,
  updateSettings,
} from '../../services/content.service.js';
import { siteSettingsSchema } from '@portfolio/shared';
import { createCrud } from '../../services/crud.service.js';
import { auditFromReq } from '../../services/audit.service.js';
import { asyncHandler, paginationMeta, parsePagination } from '../../utils/http.js';
import { badRequest, notFound } from '../../utils/errors.js';

export const contentAdminRouter = Router();

/* ----------------------------- dashboard ----------------------------- */

contentAdminRouter.get(
  '/dashboard',
  requirePermission('dashboard.view'),
  asyncHandler(async (_req, res) => {
    res.json(await getDashboardStats());
  }),
);

/* ------------------------------ content ------------------------------ */

const contentKeyParams = z.object({
  key: z.string().trim().min(2).max(60).regex(/^[a-z][a-z0-9_.-]*$/),
});

contentAdminRouter.get(
  '/content',
  requirePermission('content.read'),
  asyncHandler(async (_req, res) => {
    res.json({ items: await getContentBlocks() });
  }),
);

contentAdminRouter.put(
  '/content/:key',
  requirePermission('content.write'),
  validate(contentKeyParams, 'params'),
  validate(z.object({ value: z.record(z.unknown()) })),
  asyncHandler(async (req, res) => {
    const { key } = req.params as unknown as z.infer<typeof contentKeyParams>;
    const { value } = req.body as { value: Record<string, unknown> };
    const block = await updateContentBlock(key, value);
    await auditFromReq(req, {
      action: 'update',
      entityType: 'content',
      entityId: key,
      summary: `Updated content block "${key}"`,
    });
    res.json(block);
  }),
);

contentAdminRouter.delete(
  '/content/:key',
  requirePermission('content.delete'),
  validate(contentKeyParams, 'params'),
  asyncHandler(async (req, res) => {
    const { key } = req.params as unknown as z.infer<typeof contentKeyParams>;
    if (key === 'hero' || key === 'home') throw badRequest('Core homepage content blocks cannot be deleted');
    await deleteContentBlock(key);
    await auditFromReq(req, {
      action: 'delete',
      entityType: 'content',
      entityId: key,
      summary: `Deleted content block "${key}"`,
    });
    res.json({ ok: true });
  }),
);

/* ------------------------------ settings ------------------------------ */

contentAdminRouter.get(
  '/settings',
  requirePermission('content.read'),
  asyncHandler(async (_req, res) => {
    res.json(toSettingsDto(await getSettingsRow()));
  }),
);

contentAdminRouter.put(
  '/settings',
  requirePermission('settings.manage'),
  validate(siteSettingsSchema),
  asyncHandler(async (req, res) => {
    const settings = await updateSettings(req.body);
    await auditFromReq(req, {
      action: 'update',
      entityType: 'settings',
      entityId: 'singleton',
      summary: 'Updated site settings',
    });
    res.json(settings);
  }),
);

/* -------------------------------- SEO -------------------------------- */

const idParams = z.object({ id: z.string().uuid() });

contentAdminRouter.get(
  '/seo',
  requirePermission('content.read'),
  asyncHandler(async (_req, res) => {
    res.json({ items: await getPageSeoList() });
  }),
);

contentAdminRouter.post(
  '/seo',
  requirePermission('content.write'),
  validate(pageSeoSchema),
  asyncHandler(async (req, res) => {
    const created = await prisma.pageSeo.create({ data: req.body });
    await auditFromReq(req, {
      action: 'create',
      entityType: 'seo',
      entityId: created.id,
      summary: `Created SEO entry for ${created.route}`,
    });
    res.status(201).json(created);
  }),
);

contentAdminRouter.put(
  '/seo/:id',
  requirePermission('content.write'),
  validate(idParams, 'params'),
  validate(pageSeoUpdateSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.params as unknown as z.infer<typeof idParams>;
    const updated = await prisma.pageSeo.update({ where: { id }, data: req.body });
    await auditFromReq(req, {
      action: 'update',
      entityType: 'seo',
      entityId: id,
      summary: `Updated SEO entry for ${updated.route}`,
    });
    res.json(updated);
  }),
);

contentAdminRouter.delete(
  '/seo/:id',
  requirePermission('content.delete'),
  validate(idParams, 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.params as unknown as z.infer<typeof idParams>;
    const existing = await prisma.pageSeo.findUnique({ where: { id } });
    if (!existing) throw notFound('SEO entry not found');
    await prisma.pageSeo.delete({ where: { id } });
    await auditFromReq(req, {
      action: 'delete',
      entityType: 'seo',
      entityId: id,
      summary: `Deleted SEO entry for ${existing.route}`,
    });
    res.json({ ok: true });
  }),
);

/* ----------------------------- navigation ----------------------------- */

const navigationCrud = createCrud({
  entity: 'navigation',
  delegate: prisma.navigationItem,
  labelField: 'label',
  defaultOrderBy: [{ location: 'asc' }, { sortOrder: 'asc' }],
});

contentAdminRouter.get(
  '/navigation',
  requirePermission('content.read'),
  asyncHandler(async (req, res) => {
    res.json(await navigationCrud.list(req));
  }),
);

contentAdminRouter.post(
  '/navigation',
  requirePermission('content.write'),
  validate(navigationItemSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json(await navigationCrud.create(req));
  }),
);

contentAdminRouter.put(
  '/navigation/:id',
  requirePermission('content.write'),
  validate(idParams, 'params'),
  validate(navigationItemUpdateSchema),
  asyncHandler(async (req, res) => {
    res.json(await navigationCrud.update(req));
  }),
);

contentAdminRouter.delete(
  '/navigation/:id',
  requirePermission('content.write'),
  validate(idParams, 'params'),
  asyncHandler(async (req, res) => {
    await navigationCrud.destroy(req);
    res.json({ ok: true });
  }),
);

/* ---------------------------- social links ---------------------------- */

const socialCrud = createCrud({
  entity: 'social link',
  delegate: prisma.socialLink,
  labelField: 'label',
  defaultOrderBy: [{ sortOrder: 'asc' }],
});

contentAdminRouter.get(
  '/social-links',
  requirePermission('content.read'),
  asyncHandler(async (req, res) => {
    res.json(await socialCrud.list(req));
  }),
);

contentAdminRouter.post(
  '/social-links',
  requirePermission('content.write'),
  validate(socialLinkSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json(await socialCrud.create(req));
  }),
);

contentAdminRouter.put(
  '/social-links/:id',
  requirePermission('content.write'),
  validate(idParams, 'params'),
  validate(socialLinkUpdateSchema),
  asyncHandler(async (req, res) => {
    res.json(await socialCrud.update(req));
  }),
);

contentAdminRouter.delete(
  '/social-links/:id',
  requirePermission('content.write'),
  validate(idParams, 'params'),
  asyncHandler(async (req, res) => {
    await socialCrud.destroy(req);
    res.json({ ok: true });
  }),
);

/* ---------------------------- translations ---------------------------- */

const translationCrud = createCrud({
  entity: 'translation',
  delegate: prisma.translation,
  labelField: 'key',
  searchFields: ['key', 'value'],
  allowedOrderFields: ['key', 'locale', 'createdAt'],
  defaultOrderBy: [{ locale: 'asc' }, { key: 'asc' }],
  listWhere: (req) => {
    const locale = req.query.locale;
    if (typeof locale === 'string' && (LOCALES as readonly string[]).includes(locale.toLowerCase())) {
      return { locale: locale.toUpperCase() };
    }
    return {};
  },
  mapCreate: (data) => ({ ...data, locale: String(data.locale).toUpperCase() }),
  mapUpdate: (data) => ({
    ...data,
    ...(data.locale !== undefined ? { locale: String(data.locale).toUpperCase() } : {}),
  }),
});

contentAdminRouter.get(
  '/translations',
  requirePermission('content.read'),
  asyncHandler(async (req, res) => {
    res.json(await translationCrud.list(req));
  }),
);

contentAdminRouter.post(
  '/translations',
  requirePermission('content.write'),
  validate(translationSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json(await translationCrud.create(req));
  }),
);

contentAdminRouter.put(
  '/translations/:id',
  requirePermission('content.write'),
  validate(idParams, 'params'),
  validate(translationUpdateSchema),
  asyncHandler(async (req, res) => {
    res.json(await translationCrud.update(req));
  }),
);

contentAdminRouter.delete(
  '/translations/:id',
  requirePermission('content.write'),
  validate(idParams, 'params'),
  asyncHandler(async (req, res) => {
    await translationCrud.destroy(req);
    res.json({ ok: true });
  }),
);

/** Bulk upsert for the translation editor: creates or updates by (locale, key). */
contentAdminRouter.post(
  '/translations/bulk',
  requirePermission('content.write'),
  validate(translationBulkSchema),
  asyncHandler(async (req, res) => {
    const { items } = req.body as z.infer<typeof translationBulkSchema>;
    const saved = await prisma.$transaction(
      items.map((item) =>
        prisma.translation.upsert({
          where: { locale_key: { locale: item.locale.toUpperCase() as 'UZ' | 'EN' | 'RU', key: item.key } },
          update: { value: item.value },
          create: { locale: item.locale.toUpperCase() as 'UZ' | 'EN' | 'RU', key: item.key, value: item.value },
        }),
      ),
    );
    await auditFromReq(req, {
      action: 'update',
      entityType: 'translation',
      summary: `Bulk-saved ${saved.length} translation override(s)`,
    });
    res.json({ items: saved });
  }),
);

/* ------------------------------ audit log ------------------------------ */

contentAdminRouter.get(
  '/audit-logs',
  requirePermission('audit.view'),
  asyncHandler(async (req, res) => {
    const query = req.query as Record<string, unknown>;
    const { page, limit, skip, take } = parsePagination(query, 30, 100);
    const where: Record<string, unknown> = {};
    if (typeof query.action === 'string' && query.action) where.action = query.action;
    if (typeof query.entityType === 'string' && query.entityType) where.entityType = query.entityType;
    if (typeof query.adminId === 'string' && query.adminId) where.adminId = query.adminId;
    const [items, total] = await Promise.all([
      prisma.adminAuditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        include: { admin: { select: { id: true, name: true, email: true } } },
      }),
      prisma.adminAuditLog.count({ where }),
    ]);
    res.json({ items, pagination: paginationMeta(total, page, limit) });
  }),
);
