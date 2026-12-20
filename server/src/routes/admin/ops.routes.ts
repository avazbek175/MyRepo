import { Router } from 'express';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { z } from 'zod';
import {
  createUserSchema,
  idParamSchema,
  messageUpdateSchema,
  updateUserSchema,
} from '@portfolio/shared';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { auditFromReq } from '../../services/audit.service.js';
import { getAnalyticsOverview } from '../../services/analytics.service.js';
import { toAdminPublic } from '../../services/auth.service.js';
import { deleteMedia, toMediaDto, uploadMedia } from '../../services/media.service.js';
import { storageInfo } from '../../services/storage.service.js';
import { asyncHandler, cleanSearch, paginationMeta, parsePagination } from '../../utils/http.js';
import { badRequest, conflict, forbidden, notFound } from '../../utils/errors.js';

export const opsAdminRouter = Router();

/* -------------------------------- media -------------------------------- */

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_SIZE_MB * 1024 * 1024, files: 1, fields: 10 },
});

const mediaListQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
  search: z.string().trim().max(120).optional(),
  folder: z.string().trim().max(60).optional(),
  kind: z.enum(['all', 'image', 'video', 'document']).default('all'),
  sort: z.enum(['newest', 'oldest', 'name', 'size']).default('newest'),
});

const mediaUpdateSchema = z.object({
  altText: z.string().trim().max(300).nullable().optional(),
  title: z.string().trim().max(200).nullable().optional(),
  folder: z.string().trim().max(60).nullable().optional(),
});

const uploadMetaSchema = z.object({
  altText: z.string().trim().max(300).optional(),
  title: z.string().trim().max(200).optional(),
  folder: z
    .string()
    .trim()
    .max(60)
    .regex(/^[a-z0-9/_-]*$/i, 'Folder may only use letters, numbers, dashes and slashes')
    .optional(),
});

opsAdminRouter.get(
  '/media',
  requirePermission('content.read'),
  validate(mediaListQuery, 'query'),
  asyncHandler(async (req, res) => {
    const query = req.query as unknown as z.infer<typeof mediaListQuery>;
    const { page, limit, skip, take } = parsePagination(query, 24, 100);
    const search = cleanSearch(query.search);
    const where: Record<string, unknown> = {};
    if (query.folder) where.folder = query.folder;
    if (query.kind === 'image') where.mimeType = { startsWith: 'image/' };
    else if (query.kind === 'video') where.mimeType = { startsWith: 'video/' };
    else if (query.kind === 'document') where.mimeType = { not: { startsWith: 'image/' } };
    if (search) {
      where.OR = [
        { originalName: { contains: search, mode: 'insensitive' } },
        { altText: { contains: search, mode: 'insensitive' } },
        { title: { contains: search, mode: 'insensitive' } },
      ];
    }
    const orderBy =
      query.sort === 'oldest'
        ? { createdAt: 'asc' as const }
        : query.sort === 'name'
          ? { originalName: 'asc' as const }
          : query.sort === 'size'
            ? { size: 'desc' as const }
            : { createdAt: 'desc' as const };

    const [items, total, folders, usage] = await Promise.all([
      prisma.mediaFile.findMany({ where, orderBy, skip, take }),
      prisma.mediaFile.count({ where }),
      prisma.mediaFile.findMany({ where: { folder: { not: null } }, distinct: ['folder'], select: { folder: true }, orderBy: { folder: 'asc' } }),
      prisma.mediaFile.aggregate({ _sum: { size: true }, _count: { _all: true } }),
    ]);
    res.json({
      items: items.map(toMediaDto),
      pagination: paginationMeta(total, page, limit),
      folders: folders.map((f) => f.folder).filter(Boolean),
      usage: { totalBytes: usage._sum.size ?? 0, totalFiles: usage._count._all },
      storage: storageInfo(),
    });
  }),
);

opsAdminRouter.post(
  '/media',
  requirePermission('media.upload'),
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw badRequest('Choose a file to upload (multipart field name: "file")');
    const meta = uploadMetaSchema.safeParse(req.body ?? {});
    if (!meta.success) throw badRequest(meta.error.issues[0]?.message ?? 'Invalid upload metadata');
    const created = await uploadMedia(req.file, meta.data, req.admin!.id);
    await auditFromReq(req, {
      action: 'upload',
      entityType: 'media',
      entityId: created.id,
      summary: `Uploaded "${created.originalName}" (${Math.round(created.size / 1024)} KB)`,
    });
    res.status(201).json(created);
  }),
);

opsAdminRouter.patch(
  '/media/:id',
  requirePermission('media.upload'),
  validate(idParamSchema, 'params'),
  validate(mediaUpdateSchema),
  asyncHandler(async (req, res) => {
    const id = req.params.id as string;
    const existing = await prisma.mediaFile.findUnique({ where: { id } });
    if (!existing) throw notFound('Media file not found');
    const updated = await prisma.mediaFile.update({ where: { id }, data: req.body });
    await auditFromReq(req, {
      action: 'update',
      entityType: 'media',
      entityId: id,
      summary: `Updated media details for "${existing.originalName}"`,
    });
    res.json(toMediaDto(updated));
  }),
);

opsAdminRouter.delete(
  '/media/:id',
  requirePermission('media.delete'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const id = req.params.id as string;
    const existing = await prisma.mediaFile.findUnique({ where: { id } });
    if (!existing) throw notFound('Media file not found');
    const force = req.query.force === 'true' || req.query.force === '1';
    await deleteMedia(id, force);
    await auditFromReq(req, {
      action: 'delete',
      entityType: 'media',
      entityId: id,
      summary: `Deleted media "${existing.originalName}"${force ? ' (forced)' : ''}`,
    });
    res.json({ ok: true });
  }),
);

/* ------------------------------- messages ------------------------------- */

const messagesQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  filter: z.enum(['all', 'unread', 'read']).default('all'),
});

opsAdminRouter.get(
  '/messages',
  requirePermission('messages.manage'),
  validate(messagesQuery, 'query'),
  asyncHandler(async (req, res) => {
    const query = req.query as unknown as z.infer<typeof messagesQuery>;
    const { page, limit, skip, take } = parsePagination(query, 20, 100);
    const search = cleanSearch(query.search);
    const where: Record<string, unknown> = {};
    if (query.filter === 'unread') where.isRead = false;
    if (query.filter === 'read') where.isRead = true;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { subject: { contains: search, mode: 'insensitive' } },
        { message: { contains: search, mode: 'insensitive' } },
      ];
    }
    const [items, total, unread] = await Promise.all([
      prisma.contactMessage.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take }),
      prisma.contactMessage.count({ where }),
      prisma.contactMessage.count({ where: { isRead: false } }),
    ]);
    res.json({ items, pagination: paginationMeta(total, page, limit), unread });
  }),
);

opsAdminRouter.get(
  '/messages/:id',
  requirePermission('messages.manage'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const message = await prisma.contactMessage.findUnique({ where: { id: req.params.id as string } });
    if (!message) throw notFound('Message not found');
    res.json(message);
  }),
);

opsAdminRouter.patch(
  '/messages/:id',
  requirePermission('messages.manage'),
  validate(idParamSchema, 'params'),
  validate(messageUpdateSchema),
  asyncHandler(async (req, res) => {
    const id = req.params.id as string;
    const { isRead } = req.body as z.infer<typeof messageUpdateSchema>;
    const existing = await prisma.contactMessage.findUnique({ where: { id } });
    if (!existing) throw notFound('Message not found');
    const updated = await prisma.contactMessage.update({
      where: { id },
      data: { isRead, readAt: isRead ? existing.readAt ?? new Date() : null },
    });
    res.json(updated);
  }),
);

opsAdminRouter.delete(
  '/messages/:id',
  requirePermission('messages.manage'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const id = req.params.id as string;
    const existing = await prisma.contactMessage.findUnique({ where: { id } });
    if (!existing) throw notFound('Message not found');
    await prisma.contactMessage.delete({ where: { id } });
    await auditFromReq(req, {
      action: 'delete',
      entityType: 'message',
      entityId: id,
      summary: `Deleted message "${existing.subject}" from ${existing.name}`,
    });
    res.json({ ok: true });
  }),
);

/* ------------------------------- analytics ------------------------------- */

const analyticsQuery = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30),
});

opsAdminRouter.get(
  '/analytics/overview',
  requirePermission('analytics.view'),
  validate(analyticsQuery, 'query'),
  asyncHandler(async (req, res) => {
    const { days } = req.query as unknown as z.infer<typeof analyticsQuery>;
    res.json(await getAnalyticsOverview(days));
  }),
);

/* --------------------------------- users --------------------------------- */

const userSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  avatarUrl: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { sessions: true } },
} as const;

const usersQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  role: z.enum(['SUPER_ADMIN', 'ADMIN', 'EDITOR']).optional(),
});

async function countOtherActiveSuperAdmins(excludeId: string): Promise<number> {
  return prisma.admin.count({
    where: { id: { not: excludeId }, role: 'SUPER_ADMIN', isActive: true },
  });
}

opsAdminRouter.get(
  '/users',
  requirePermission('users.manage'),
  validate(usersQuery, 'query'),
  asyncHandler(async (req, res) => {
    const query = req.query as unknown as z.infer<typeof usersQuery>;
    const { page, limit, skip, take } = parsePagination(query, 20, 100);
    const search = cleanSearch(query.search);
    const where: Record<string, unknown> = {};
    if (query.role) where.role = query.role;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }
    const [items, total] = await Promise.all([
      prisma.admin.findMany({ where, select: userSelect, orderBy: { createdAt: 'asc' }, skip, take }),
      prisma.admin.count({ where }),
    ]);
    res.json({
      items: items.map((u) => ({ ...toAdminPublic(u), activeSessions: u._count.sessions })),
      pagination: paginationMeta(total, page, limit),
    });
  }),
);

opsAdminRouter.post(
  '/users',
  requirePermission('users.manage'),
  validate(createUserSchema),
  asyncHandler(async (req, res) => {
    const input = req.body as z.infer<typeof createUserSchema>;
    const duplicate = await prisma.admin.findUnique({ where: { email: input.email }, select: { id: true } });
    if (duplicate) throw conflict('An account with this email already exists');
    const passwordHash = await bcrypt.hash(input.password, 12);
    const created = await prisma.admin.create({
      data: { name: input.name, email: input.email, passwordHash, role: input.role, isActive: input.isActive },
      select: userSelect,
    });
    await auditFromReq(req, {
      action: 'create',
      entityType: 'user',
      entityId: created.id,
      summary: `Created ${created.role} account for ${created.email}`,
    });
    res.status(201).json({ ...toAdminPublic(created), activeSessions: created._count.sessions });
  }),
);

opsAdminRouter.put(
  '/users/:id',
  requirePermission('users.manage'),
  validate(idParamSchema, 'params'),
  validate(updateUserSchema),
  asyncHandler(async (req, res) => {
    const id = req.params.id as string;
    const input = req.body as z.infer<typeof updateUserSchema>;
    const existing = await prisma.admin.findUnique({ where: { id } });
    if (!existing) throw notFound('User not found');
    const isSelf = req.admin!.id === id;

    if (isSelf && input.role !== existing.role) throw forbidden('You cannot change your own role');
    if (isSelf && !input.isActive) throw forbidden('You cannot deactivate your own account');

    if (existing.role === 'SUPER_ADMIN' && (input.role !== 'SUPER_ADMIN' || !input.isActive)) {
      const others = await countOtherActiveSuperAdmins(id);
      if (others === 0) throw conflict('At least one active Super Admin must remain');
    }

    if (input.email !== existing.email) {
      const duplicate = await prisma.admin.findUnique({ where: { email: input.email }, select: { id: true } });
      if (duplicate) throw conflict('An account with this email already exists');
    }

    const passwordHash = input.password ? await bcrypt.hash(input.password, 12) : undefined;
    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.admin.update({
        where: { id },
        data: {
          name: input.name,
          email: input.email,
          role: input.role,
          isActive: input.isActive,
          ...(passwordHash ? { passwordHash } : {}),
        },
        select: userSelect,
      });
      if (!input.isActive || passwordHash || input.role !== existing.role) {
        await tx.adminSession.updateMany({ where: { adminId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      }
      return row;
    });
    await auditFromReq(req, {
      action: 'update',
      entityType: 'user',
      entityId: id,
      summary: `Updated account ${updated.email} (${updated.role}${updated.isActive ? '' : ', disabled'})`,
    });
    res.json({ ...toAdminPublic(updated), activeSessions: updated._count.sessions });
  }),
);

opsAdminRouter.delete(
  '/users/:id',
  requirePermission('users.manage'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const id = req.params.id as string;
    if (req.admin!.id === id) throw forbidden('You cannot delete your own account');
    const existing = await prisma.admin.findUnique({ where: { id } });
    if (!existing) throw notFound('User not found');
    if (existing.role === 'SUPER_ADMIN' && existing.isActive) {
      const others = await countOtherActiveSuperAdmins(id);
      if (others === 0) throw conflict('At least one active Super Admin must remain');
    }
    await prisma.admin.delete({ where: { id } });
    await auditFromReq(req, {
      action: 'delete',
      entityType: 'user',
      entityId: id,
      summary: `Deleted account ${existing.email}`,
    });
    res.json({ ok: true });
  }),
);
