import { Router } from 'express';
import { adminListQuerySchema, idParamSchema, projectSchema, projectUpdateSchema } from '@portfolio/shared';
import { requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  adminCreateProject,
  adminGetProject,
  adminListProjects,
  adminPermanentDeleteProject,
  adminRestoreProject,
  adminSoftDeleteProject,
  adminUpdateProject,
} from '../../services/projects.service.js';
import { auditFromReq } from '../../services/audit.service.js';
import { asyncHandler } from '../../utils/http.js';

export const projectsAdminRouter = Router();

projectsAdminRouter.get(
  '/projects',
  requirePermission('content.read'),
  validate(adminListQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    res.json(await adminListProjects(req.query as unknown as Parameters<typeof adminListProjects>[0]));
  }),
);

projectsAdminRouter.get(
  '/projects/:id',
  requirePermission('content.read'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    res.json(await adminGetProject(req.params.id as string));
  }),
);

projectsAdminRouter.post(
  '/projects',
  requirePermission('content.write'),
  validate(projectSchema),
  asyncHandler(async (req, res) => {
    const project = await adminCreateProject(req.body);
    await auditFromReq(req, {
      action: 'create',
      entityType: 'project',
      entityId: project.id,
      summary: `Created project "${project.title}"`,
    });
    res.status(201).json(project);
  }),
);

projectsAdminRouter.put(
  '/projects/:id',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  validate(projectUpdateSchema),
  asyncHandler(async (req, res) => {
    const id = req.params.id as string;
    const project = await adminUpdateProject(id, req.body);
    await auditFromReq(req, {
      action: 'update',
      entityType: 'project',
      entityId: id,
      summary: `Updated project "${project.title}"`,
    });
    res.json(project);
  }),
);

projectsAdminRouter.delete(
  '/projects/:id',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const id = req.params.id as string;
    await adminSoftDeleteProject(id);
    await auditFromReq(req, {
      action: 'delete',
      entityType: 'project',
      entityId: id,
      summary: 'Moved project to trash',
    });
    res.json({ ok: true });
  }),
);

projectsAdminRouter.post(
  '/projects/:id/restore',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const id = req.params.id as string;
    const project = await adminRestoreProject(id);
    await auditFromReq(req, {
      action: 'restore',
      entityType: 'project',
      entityId: id,
      summary: `Restored project "${project.title}"`,
    });
    res.json(project);
  }),
);

projectsAdminRouter.delete(
  '/projects/:id/permanent',
  requirePermission('content.delete'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const id = req.params.id as string;
    await adminPermanentDeleteProject(id);
    await auditFromReq(req, {
      action: 'delete',
      entityType: 'project',
      entityId: id,
      summary: 'Permanently deleted a trashed project',
    });
    res.json({ ok: true });
  }),
);
