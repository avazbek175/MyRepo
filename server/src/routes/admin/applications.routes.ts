import { Router } from 'express';
import {
  adminListQuerySchema,
  applicationSchema,
  applicationUpdateSchema,
  applicationVersionSchema,
  downloadSourceSchema,
  idParamSchema,
  reorderSchema,
} from '@portfolio/shared';
import { requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  adminCreateApplication,
  adminGetApplication,
  adminListApplications,
  adminRestoreApplication,
  adminSoftDeleteApplication,
  adminUpdateApplication,
  checkSource,
  createSource,
  createVersion,
  deleteSource,
  deleteVersion,
  listSources,
  listVersions,
  reorderSources,
  updateSource,
  updateVersion,
} from '../../services/applications.service.js';
import { auditFromReq } from '../../services/audit.service.js';
import { asyncHandler } from '../../utils/http.js';
import { z } from 'zod';

export const applicationsAdminRouter = Router();

const versionParams = z.object({ id: z.string().uuid(), versionId: z.string().uuid() });
const sourceParams = z.object({ id: z.string().uuid(), sourceId: z.string().uuid() });

/* --------------------------- applications --------------------------- */

applicationsAdminRouter.get(
  '/applications',
  requirePermission('content.read'),
  validate(adminListQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    res.json(await adminListApplications(req.query as unknown as Parameters<typeof adminListApplications>[0]));
  }),
);

applicationsAdminRouter.get(
  '/applications/:id',
  requirePermission('content.read'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    res.json(await adminGetApplication(req.params.id as string));
  }),
);

applicationsAdminRouter.post(
  '/applications',
  requirePermission('content.write'),
  validate(applicationSchema),
  asyncHandler(async (req, res) => {
    const app = await adminCreateApplication(req.body);
    await auditFromReq(req, {
      action: 'create',
      entityType: 'application',
      entityId: app.id,
      summary: `Created application "${app.name}"`,
    });
    res.status(201).json(app);
  }),
);

applicationsAdminRouter.put(
  '/applications/:id',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  validate(applicationUpdateSchema),
  asyncHandler(async (req, res) => {
    const id = req.params.id as string;
    const app = await adminUpdateApplication(id, req.body);
    await auditFromReq(req, {
      action: 'update',
      entityType: 'application',
      entityId: id,
      summary: `Updated application "${app.name}"`,
    });
    res.json(app);
  }),
);

applicationsAdminRouter.delete(
  '/applications/:id',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const id = req.params.id as string;
    await adminSoftDeleteApplication(id);
    await auditFromReq(req, {
      action: 'delete',
      entityType: 'application',
      entityId: id,
      summary: 'Moved application to trash',
    });
    res.json({ ok: true });
  }),
);

applicationsAdminRouter.post(
  '/applications/:id/restore',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const id = req.params.id as string;
    const app = await adminRestoreApplication(id);
    await auditFromReq(req, {
      action: 'restore',
      entityType: 'application',
      entityId: id,
      summary: `Restored application "${app.name}"`,
    });
    res.json(app);
  }),
);

/* ------------------------------ versions ------------------------------ */

applicationsAdminRouter.get(
  '/applications/:id/versions',
  requirePermission('content.read'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    res.json({ items: await listVersions(req.params.id as string) });
  }),
);

applicationsAdminRouter.post(
  '/applications/:id/versions',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  validate(applicationVersionSchema),
  asyncHandler(async (req, res) => {
    const version = await createVersion(req.params.id as string, req.body);
    await auditFromReq(req, {
      action: 'create',
      entityType: 'application-version',
      entityId: version.id,
      summary: `Added version ${version.version}`,
    });
    res.status(201).json(version);
  }),
);

applicationsAdminRouter.put(
  '/applications/:id/versions/:versionId',
  requirePermission('content.write'),
  validate(versionParams, 'params'),
  validate(applicationVersionSchema.partial()),
  asyncHandler(async (req, res) => {
    const { id, versionId } = req.params as unknown as z.infer<typeof versionParams>;
    const version = await updateVersion(id, versionId, req.body);
    await auditFromReq(req, {
      action: 'update',
      entityType: 'application-version',
      entityId: versionId,
      summary: `Updated version ${version.version}`,
    });
    res.json(version);
  }),
);

applicationsAdminRouter.delete(
  '/applications/:id/versions/:versionId',
  requirePermission('content.write'),
  validate(versionParams, 'params'),
  asyncHandler(async (req, res) => {
    const { id, versionId } = req.params as unknown as z.infer<typeof versionParams>;
    await deleteVersion(id, versionId);
    await auditFromReq(req, {
      action: 'delete',
      entityType: 'application-version',
      entityId: versionId,
      summary: 'Deleted an application version',
    });
    res.json({ ok: true });
  }),
);

/* --------------------------- download sources --------------------------- */

applicationsAdminRouter.get(
  '/applications/:id/sources',
  requirePermission('content.read'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    res.json({ items: await listSources(req.params.id as string) });
  }),
);

applicationsAdminRouter.post(
  '/applications/:id/sources',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  validate(downloadSourceSchema),
  asyncHandler(async (req, res) => {
    const source = await createSource(req.params.id as string, req.body);
    await auditFromReq(req, {
      action: 'create',
      entityType: 'download-source',
      entityId: source.id,
      summary: `Added download mirror "${source.label}" (${source.provider})`,
    });
    res.status(201).json(source);
  }),
);

applicationsAdminRouter.put(
  '/applications/:id/sources/reorder',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  validate(reorderSchema),
  asyncHandler(async (req, res) => {
    await reorderSources(req.params.id as string, req.body.items);
    res.json({ ok: true });
  }),
);

applicationsAdminRouter.put(
  '/applications/:id/sources/:sourceId',
  requirePermission('content.write'),
  validate(sourceParams, 'params'),
  validate(downloadSourceSchema),
  asyncHandler(async (req, res) => {
    const { id, sourceId } = req.params as unknown as z.infer<typeof sourceParams>;
    const source = await updateSource(id, sourceId, req.body);
    await auditFromReq(req, {
      action: 'update',
      entityType: 'download-source',
      entityId: sourceId,
      summary: `Updated download mirror "${source.label}"`,
    });
    res.json(source);
  }),
);

applicationsAdminRouter.delete(
  '/applications/:id/sources/:sourceId',
  requirePermission('content.write'),
  validate(sourceParams, 'params'),
  asyncHandler(async (req, res) => {
    const { id, sourceId } = req.params as unknown as z.infer<typeof sourceParams>;
    await deleteSource(id, sourceId);
    await auditFromReq(req, {
      action: 'delete',
      entityType: 'download-source',
      entityId: sourceId,
      summary: 'Deleted a download mirror',
    });
    res.json({ ok: true });
  }),
);

applicationsAdminRouter.post(
  '/applications/:id/sources/:sourceId/check',
  requirePermission('content.write'),
  validate(sourceParams, 'params'),
  asyncHandler(async (req, res) => {
    const { id, sourceId } = req.params as unknown as z.infer<typeof sourceParams>;
    const result = await checkSource(id, sourceId);
    await auditFromReq(req, {
      action: 'update',
      entityType: 'download-source',
      entityId: sourceId,
      summary: `Health check for mirror: ${result.status}`,
    });
    res.json(result);
  }),
);
