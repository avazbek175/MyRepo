import { Router } from 'express';
import { adminListQuerySchema, blogPostSchema, blogPostUpdateSchema, idParamSchema } from '@portfolio/shared';
import { requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  adminCreatePost,
  adminGetPost,
  adminListPosts,
  adminPermanentDeletePost,
  adminRestorePost,
  adminSoftDeletePost,
  adminUpdatePost,
} from '../../services/blog.service.js';
import { auditFromReq } from '../../services/audit.service.js';
import { asyncHandler } from '../../utils/http.js';

export const blogAdminRouter = Router();

blogAdminRouter.get(
  '/blog',
  requirePermission('content.read'),
  validate(adminListQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    res.json(await adminListPosts(req.query as unknown as Parameters<typeof adminListPosts>[0]));
  }),
);

blogAdminRouter.get(
  '/blog/:id',
  requirePermission('content.read'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    res.json(await adminGetPost(req.params.id as string));
  }),
);

blogAdminRouter.post(
  '/blog',
  requirePermission('content.write'),
  validate(blogPostSchema),
  asyncHandler(async (req, res) => {
    const post = await adminCreatePost(req.body);
    await auditFromReq(req, {
      action: 'create',
      entityType: 'blog-post',
      entityId: post.id,
      summary: `Created article "${post.title}"`,
    });
    res.status(201).json(post);
  }),
);

blogAdminRouter.put(
  '/blog/:id',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  validate(blogPostUpdateSchema),
  asyncHandler(async (req, res) => {
    const id = req.params.id as string;
    const post = await adminUpdatePost(id, req.body);
    await auditFromReq(req, {
      action: 'update',
      entityType: 'blog-post',
      entityId: id,
      summary: `Updated article "${post.title}"`,
    });
    res.json(post);
  }),
);

blogAdminRouter.delete(
  '/blog/:id',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const id = req.params.id as string;
    await adminSoftDeletePost(id);
    await auditFromReq(req, {
      action: 'delete',
      entityType: 'blog-post',
      entityId: id,
      summary: 'Moved article to trash',
    });
    res.json({ ok: true });
  }),
);

blogAdminRouter.post(
  '/blog/:id/restore',
  requirePermission('content.write'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const id = req.params.id as string;
    const post = await adminRestorePost(id);
    await auditFromReq(req, {
      action: 'restore',
      entityType: 'blog-post',
      entityId: id,
      summary: `Restored article "${post.title}"`,
    });
    res.json(post);
  }),
);

blogAdminRouter.delete(
  '/blog/:id/permanent',
  requirePermission('content.delete'),
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const id = req.params.id as string;
    await adminPermanentDeletePost(id);
    await auditFromReq(req, {
      action: 'delete',
      entityType: 'blog-post',
      entityId: id,
      summary: 'Permanently deleted a trashed article',
    });
    res.json({ ok: true });
  }),
);
