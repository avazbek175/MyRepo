import { Router } from 'express';
import { z } from 'zod';
import {
  commandCategorySchema,
  commandCategoryUpdateSchema,
  commandSchema,
  commandUpdateSchema,
  idParamSchema,
} from '@portfolio/shared';
import { requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { auditFromReq } from '../../services/audit.service.js';
import {
  adminCreateCommand,
  adminCreateCommandCategory,
  adminDeleteCommand,
  adminDeleteCommandCategory,
  adminGetCommand,
  adminListCommandCategories,
  adminListCommands,
  adminUpdateCommand,
  adminUpdateCommandCategory,
} from '../../services/commands.service.js';
import { asyncHandler } from '../../utils/http.js';

export const commandsAdminRouter = Router();

const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  status: z.enum(['all', 'published', 'draft', 'featured']).default('all'),
  categoryId: z.string().uuid().optional(),
});

/* ------------------------------- commands ------------------------------- */

commandsAdminRouter.get(
  '/commands',
  requirePermission('content.read'),
  validate(listQuery, 'query'),
  asyncHandler(async (req, res) => {
    res.json(await adminListCommands(req.query as unknown as z.infer<typeof listQuery>));
  }),
);

commandsAdminRouter.get(
  '/commands/:id',
  requirePermission('content.read'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    res.json(await adminGetCommand(req.params.id as string));
  }),
);

commandsAdminRouter.post(
  '/commands',
  requirePermission('content.write'),
  validate(commandSchema),
  asyncHandler(async (req, res) => {
    const created = await adminCreateCommand(req.body);
    await auditFromReq(req, {
      action: 'create',
      entityType: 'command',
      entityId: created.id,
      summary: `Created command "${created.title}"`,
    });
    res.status(201).json(created);
  }),
);

commandsAdminRouter.put(
  '/commands/:id',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  validate(commandUpdateSchema),
  asyncHandler(async (req, res) => {
    const updated = await adminUpdateCommand(req.params.id as string, req.body);
    await auditFromReq(req, {
      action: 'update',
      entityType: 'command',
      entityId: updated.id,
      summary: `Updated command "${updated.title}"`,
    });
    res.json(updated);
  }),
);

commandsAdminRouter.delete(
  '/commands/:id',
  requirePermission('content.delete'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const id = req.params.id as string;
    await adminDeleteCommand(id);
    await auditFromReq(req, { action: 'delete', entityType: 'command', entityId: id, summary: 'Deleted a command' });
    res.json({ ok: true });
  }),
);

/* ------------------------------ categories ------------------------------ */

commandsAdminRouter.get(
  '/command-categories',
  requirePermission('content.read'),
  asyncHandler(async (_req, res) => {
    res.json({ items: await adminListCommandCategories() });
  }),
);

commandsAdminRouter.post(
  '/command-categories',
  requirePermission('content.write'),
  validate(commandCategorySchema),
  asyncHandler(async (req, res) => {
    const created = await adminCreateCommandCategory(req.body);
    await auditFromReq(req, {
      action: 'create',
      entityType: 'command-category',
      entityId: created.id,
      summary: `Created command category "${created.name}"`,
    });
    res.status(201).json(created);
  }),
);

commandsAdminRouter.put(
  '/command-categories/:id',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  validate(commandCategoryUpdateSchema),
  asyncHandler(async (req, res) => {
    const updated = await adminUpdateCommandCategory(req.params.id as string, req.body);
    await auditFromReq(req, {
      action: 'update',
      entityType: 'command-category',
      entityId: updated.id,
      summary: `Updated command category "${updated.name}"`,
    });
    res.json(updated);
  }),
);

commandsAdminRouter.delete(
  '/command-categories/:id',
  requirePermission('content.delete'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const id = req.params.id as string;
    await adminDeleteCommandCategory(id);
    await auditFromReq(req, { action: 'delete', entityType: 'command-category', entityId: id, summary: 'Deleted a command category' });
    res.json({ ok: true });
  }),
);
