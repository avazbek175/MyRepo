import { Router } from 'express';
import {
  certificateSchema,
  certificateUpdateSchema,
  categorySchema,
  categoryUpdateSchema,
  CATEGORY_KINDS,
  educationSchema,
  educationUpdateSchema,
  experienceSchema,
  experienceUpdateSchema,
  idParamSchema,
  skillSchema,
  skillUpdateSchema,
} from '@portfolio/shared';
import { prisma } from '../../config/prisma.js';
import { requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createCrud } from '../../services/crud.service.js';
import { asyncHandler, toDate } from '../../utils/http.js';

export const taxonomyAdminRouter = Router();

const dateFields =
  (fields: string[]) =>
  (data: Record<string, unknown>): Record<string, unknown> => {
    const out: Record<string, unknown> = { ...data };
    for (const field of fields) {
      if (field in out) out[field] = toDate(out[field] as string | null | undefined);
    }
    return out;
  };

/* ------------------------------ categories ------------------------------ */

const categoriesCrud = createCrud({
  entity: 'category',
  delegate: prisma.category,
  labelField: 'name',
  searchFields: ['name', 'slug'],
  allowedOrderFields: ['name', 'slug', 'sortOrder', 'createdAt'],
  defaultOrderBy: [{ kind: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }],
  listWhere: (req) => {
    const kind = req.query.kind;
    if (typeof kind === 'string' && (CATEGORY_KINDS as readonly string[]).includes(kind)) {
      return { kind };
    }
    return {};
  },
  include: { _count: { select: { projects: true, applications: true, blogPosts: true } } },
});

taxonomyAdminRouter.get(
  '/categories',
  requirePermission('content.read'),
  asyncHandler(async (req, res) => {
    res.json(await categoriesCrud.list(req));
  }),
);

taxonomyAdminRouter.get(
  '/categories/:id',
  requirePermission('content.read'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    res.json(await categoriesCrud.get(req));
  }),
);

taxonomyAdminRouter.post(
  '/categories',
  requirePermission('content.write'),
  validate(categorySchema),
  asyncHandler(async (req, res) => {
    res.status(201).json(await categoriesCrud.create(req));
  }),
);

taxonomyAdminRouter.put(
  '/categories/:id',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  validate(categoryUpdateSchema),
  asyncHandler(async (req, res) => {
    res.json(await categoriesCrud.update(req));
  }),
);

taxonomyAdminRouter.delete(
  '/categories/:id',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    await categoriesCrud.destroy(req);
    res.json({ ok: true });
  }),
);

/* -------------------------------- skills -------------------------------- */

const skillsCrud = createCrud({
  entity: 'skill',
  delegate: prisma.skill,
  labelField: 'name',
  searchFields: ['name', 'category'],
  allowedOrderFields: ['name', 'category', 'level', 'sortOrder'],
  defaultOrderBy: [{ category: 'asc' }, { sortOrder: 'asc' }],
});

taxonomyAdminRouter.get(
  '/skills',
  requirePermission('content.read'),
  asyncHandler(async (req, res) => {
    res.json(await skillsCrud.list(req));
  }),
);

taxonomyAdminRouter.post(
  '/skills',
  requirePermission('content.write'),
  validate(skillSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json(await skillsCrud.create(req));
  }),
);

taxonomyAdminRouter.put(
  '/skills/:id',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  validate(skillUpdateSchema),
  asyncHandler(async (req, res) => {
    res.json(await skillsCrud.update(req));
  }),
);

taxonomyAdminRouter.delete(
  '/skills/:id',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    await skillsCrud.destroy(req);
    res.json({ ok: true });
  }),
);

/* ------------------------------ experience ------------------------------ */

const experienceCrud = createCrud({
  entity: 'experience',
  delegate: prisma.experience,
  labelField: 'company',
  searchFields: ['company', 'role', 'location'],
  allowedOrderFields: ['company', 'startDate', 'sortOrder'],
  defaultOrderBy: [{ sortOrder: 'asc' }, { startDate: 'desc' }],
  mapCreate: dateFields(['startDate', 'endDate']),
  mapUpdate: dateFields(['startDate', 'endDate']),
});

taxonomyAdminRouter.get(
  '/experience',
  requirePermission('content.read'),
  asyncHandler(async (req, res) => {
    res.json(await experienceCrud.list(req));
  }),
);

taxonomyAdminRouter.post(
  '/experience',
  requirePermission('content.write'),
  validate(experienceSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json(await experienceCrud.create(req));
  }),
);

taxonomyAdminRouter.put(
  '/experience/:id',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  validate(experienceUpdateSchema),
  asyncHandler(async (req, res) => {
    res.json(await experienceCrud.update(req));
  }),
);

taxonomyAdminRouter.delete(
  '/experience/:id',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    await experienceCrud.destroy(req);
    res.json({ ok: true });
  }),
);

/* ------------------------------- education ------------------------------- */

const educationCrud = createCrud({
  entity: 'education',
  delegate: prisma.education,
  labelField: 'institution',
  searchFields: ['institution', 'degree', 'fieldOfStudy'],
  allowedOrderFields: ['institution', 'startDate', 'sortOrder'],
  defaultOrderBy: [{ sortOrder: 'asc' }, { startDate: 'desc' }],
  mapCreate: dateFields(['startDate', 'endDate']),
  mapUpdate: dateFields(['startDate', 'endDate']),
});

taxonomyAdminRouter.get(
  '/education',
  requirePermission('content.read'),
  asyncHandler(async (req, res) => {
    res.json(await educationCrud.list(req));
  }),
);

taxonomyAdminRouter.post(
  '/education',
  requirePermission('content.write'),
  validate(educationSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json(await educationCrud.create(req));
  }),
);

taxonomyAdminRouter.put(
  '/education/:id',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  validate(educationUpdateSchema),
  asyncHandler(async (req, res) => {
    res.json(await educationCrud.update(req));
  }),
);

taxonomyAdminRouter.delete(
  '/education/:id',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    await educationCrud.destroy(req);
    res.json({ ok: true });
  }),
);

/* ------------------------------ certificates ------------------------------ */

const certificatesCrud = createCrud({
  entity: 'certificate',
  delegate: prisma.certificate,
  labelField: 'title',
  searchFields: ['title', 'issuer', 'credentialId'],
  allowedOrderFields: ['title', 'issuer', 'issueDate', 'sortOrder'],
  defaultOrderBy: [{ sortOrder: 'asc' }, { issueDate: 'desc' }],
  mapCreate: dateFields(['issueDate', 'expiryDate']),
  mapUpdate: dateFields(['issueDate', 'expiryDate']),
});

taxonomyAdminRouter.get(
  '/certificates',
  requirePermission('content.read'),
  asyncHandler(async (req, res) => {
    res.json(await certificatesCrud.list(req));
  }),
);

taxonomyAdminRouter.post(
  '/certificates',
  requirePermission('content.write'),
  validate(certificateSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json(await certificatesCrud.create(req));
  }),
);

taxonomyAdminRouter.put(
  '/certificates/:id',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  validate(certificateUpdateSchema),
  asyncHandler(async (req, res) => {
    res.json(await certificatesCrud.update(req));
  }),
);

taxonomyAdminRouter.delete(
  '/certificates/:id',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    await certificatesCrud.destroy(req);
    res.json({ ok: true });
  }),
);
