import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { PLATFORMS, contactMessageSchema, uuidSchema } from '@portfolio/shared';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { optionalAuth } from '../middleware/auth.js';
import { analyticsLimiter, contactLimiter, downloadLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import {
  getActiveSocialLinks,
  getBootstrap,
  getContentMap,
  getNavigation,
  getPageSeoList,
  getSettingsRow,
  toSettingsDto,
} from '../services/content.service.js';
import { publicGetProject, publicListProjects } from '../services/projects.service.js';
import {
  publicGetApplication,
  publicListApplications,
  resolvePublicDownload,
} from '../services/applications.service.js';
import { publicGetPost, publicListPosts } from '../services/blog.service.js';
import {
  publicGetCommand,
  publicListCommandCategories,
  publicListCommands,
} from '../services/commands.service.js';
import { generateVisitorId, trackPageView } from '../services/analytics.service.js';
import { asyncHandler } from '../utils/http.js';
import { badRequest } from '../utils/errors.js';
import { hashIp } from '../utils/crypto.js';

export const publicRouter = Router();

const VISITOR_COOKIE = 'pv_vid';
const VISITOR_COOKIE_MAX_AGE = 365 * 24 * 60 * 60 * 1000;

function ensureVisitorId(req: Request, res: Response): string {
  const existing = req.cookies?.[VISITOR_COOKIE];
  if (typeof existing === 'string' && /^[a-f0-9-]{16,64}$/i.test(existing)) return existing;
  const fresh = generateVisitorId();
  res.cookie(VISITOR_COOKIE, fresh, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProduction,
    maxAge: VISITOR_COOKIE_MAX_AGE,
    path: '/',
  });
  return fresh;
}

const optionalBoolean = z
  .union([z.enum(['true', 'false', '1', '0']), z.boolean()])
  .transform((v) => v === true || v === 'true' || v === '1')
  .optional();

const projectsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(80).optional(),
  featured: optionalBoolean,
  sort: z.enum(['featured', 'newest', 'oldest', 'popular', 'title']).optional(),
});

const applicationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(80).optional(),
  platform: z.enum(PLATFORMS).optional(),
  featured: optionalBoolean,
  sort: z.enum(['featured', 'newest', 'popular', 'downloads', 'name']).optional(),
});

const blogQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(36).default(9),
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(80).optional(),
  tag: z.string().trim().max(40).optional(),
  featured: optionalBoolean,
  sort: z.enum(['newest', 'oldest', 'popular']).optional(),
});

const categoriesQuerySchema = z.object({
  kind: z.enum(['PROJECT', 'APPLICATION', 'BLOG']).optional(),
});

const commandsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(60).default(24),
  search: z.string().trim().max(120).optional(),
  category: z.string().trim().max(80).optional(),
  featured: optionalBoolean,
});

const pageViewSchema = z.object({
  path: z.string().trim().min(1).max(300),
  title: z.string().trim().max(200).optional(),
  locale: z.string().trim().max(8).optional(),
});

const slugParams = z.object({ slug: z.string().trim().min(1).max(160) });
const downloadParams = z.object({ slug: z.string().trim().min(1).max(160), sourceId: uuidSchema });

publicRouter.get(
  '/bootstrap',
  asyncHandler(async (_req, res) => {
    res.json(await getBootstrap());
  }),
);

publicRouter.get(
  '/home',
  asyncHandler(async (_req, res) => {
    const [featuredProjects, featuredApplications, skills, experiences, latestPosts, settings] = await Promise.all([
      publicListProjects({ featured: true, limit: 3, page: 1 }),
      publicListApplications({ featured: true, limit: 3, page: 1 }),
      prisma.skill.findMany({ where: { isActive: true }, orderBy: [{ category: 'asc' }, { sortOrder: 'asc' }] }),
      prisma.experience.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: 'asc' }, { startDate: 'desc' }] }),
      publicListPosts({ limit: 3, page: 1 }),
      getSettingsRow(),
    ]);
    res.json({
      featuredProjects: featuredProjects.items,
      featuredApplications: featuredApplications.items,
      skills,
      experiences,
      latestPosts: latestPosts.items,
      settings: toSettingsDto(settings),
    });
  }),
);

publicRouter.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    res.json(toSettingsDto(await getSettingsRow()));
  }),
);

publicRouter.get(
  '/navigation',
  asyncHandler(async (_req, res) => {
    res.json({ items: await getNavigation() });
  }),
);

publicRouter.get(
  '/social-links',
  asyncHandler(async (_req, res) => {
    res.json({ items: await getActiveSocialLinks() });
  }),
);

publicRouter.get(
  '/content',
  asyncHandler(async (_req, res) => {
    res.json({ content: await getContentMap() });
  }),
);

publicRouter.get(
  '/seo',
  asyncHandler(async (_req, res) => {
    res.json({ items: await getPageSeoList() });
  }),
);

publicRouter.get(
  '/translations',
  asyncHandler(async (_req, res) => {
    const rows = await prisma.translation.findMany({ select: { locale: true, key: true, value: true } });
    const translations: Record<string, Record<string, string>> = { uz: {}, en: {}, ru: {} };
    for (const row of rows) {
      const locale = row.locale.toLowerCase();
      (translations[locale] ??= {})[row.key] = row.value;
    }
    res.setHeader('Cache-Control', 'public, max-age=30');
    res.json({ translations });
  }),
);

publicRouter.get(
  '/categories',
  validate(categoriesQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const { kind } = req.query as unknown as z.infer<typeof categoriesQuerySchema>;
    const items = await prisma.category.findMany({
      where: kind ? { kind } : {},
      orderBy: [{ kind: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }],
    });
    res.json({ items });
  }),
);

publicRouter.get(
  '/projects',
  validate(projectsQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    res.json(await publicListProjects(req.query as unknown as z.infer<typeof projectsQuerySchema>));
  }),
);

publicRouter.get(
  '/projects/:slug',
  validate(slugParams, 'params'),
  asyncHandler(async (req, res) => {
    const { slug } = req.params as unknown as z.infer<typeof slugParams>;
    res.json(await publicGetProject(slug));
  }),
);

publicRouter.get(
  '/applications',
  validate(applicationsQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    res.json(await publicListApplications(req.query as unknown as z.infer<typeof applicationsQuerySchema>));
  }),
);

publicRouter.get(
  '/applications/:slug',
  validate(slugParams, 'params'),
  asyncHandler(async (req, res) => {
    const { slug } = req.params as unknown as z.infer<typeof slugParams>;
    res.json(await publicGetApplication(slug));
  }),
);

publicRouter.get(
  '/applications/:slug/download/:sourceId',
  optionalAuth,
  downloadLimiter,
  validate(downloadParams, 'params'),
  asyncHandler(async (req, res) => {
    const { slug, sourceId } = req.params as unknown as z.infer<typeof downloadParams>;
    const visitorId = ensureVisitorId(req, res);
    const previewRequested = req.query.preview === '1' || req.query.preview === 'true';
    const preview = previewRequested && Boolean(req.admin);
    const referer = req.get('referer');
    const result = await resolvePublicDownload(slug, sourceId, {
      preview,
      visitorId,
      ip: req.ip,
      referrer: referer,
      userAgent: req.get('user-agent'),
    });
    res.setHeader('Cache-Control', 'no-store');
    res.json(result);
  }),
);

publicRouter.get(
  '/commands',
  validate(commandsQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    res.json(await publicListCommands(req.query as unknown as z.infer<typeof commandsQuerySchema>));
  }),
);

publicRouter.get(
  '/commands/:slug',
  validate(slugParams, 'params'),
  asyncHandler(async (req, res) => {
    const { slug } = req.params as unknown as z.infer<typeof slugParams>;
    res.json(await publicGetCommand(slug));
  }),
);

publicRouter.get(
  '/command-categories',
  asyncHandler(async (_req, res) => {
    res.json({ items: await publicListCommandCategories() });
  }),
);

publicRouter.get(
  '/blog',
  validate(blogQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    res.json(await publicListPosts(req.query as unknown as z.infer<typeof blogQuerySchema>));
  }),
);

publicRouter.get(
  '/blog/:slug',
  validate(slugParams, 'params'),
  asyncHandler(async (req, res) => {
    const { slug } = req.params as unknown as z.infer<typeof slugParams>;
    res.json(await publicGetPost(slug));
  }),
);

publicRouter.get(
  '/skills',
  asyncHandler(async (_req, res) => {
    const items = await prisma.skill.findMany({
      where: { isActive: true },
      orderBy: [{ category: 'asc' }, { sortOrder: 'asc' }],
    });
    res.json({ items });
  }),
);

publicRouter.get(
  '/experiences',
  asyncHandler(async (_req, res) => {
    const items = await prisma.experience.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { startDate: 'desc' }],
    });
    res.json({ items });
  }),
);

publicRouter.get(
  '/education',
  asyncHandler(async (_req, res) => {
    const items = await prisma.education.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { startDate: 'desc' }],
    });
    res.json({ items });
  }),
);

publicRouter.get(
  '/certificates',
  asyncHandler(async (_req, res) => {
    const items = await prisma.certificate.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { issueDate: 'desc' }],
    });
    res.json({ items });
  }),
);

publicRouter.get(
  '/about',
  asyncHandler(async (_req, res) => {
    const [experiences, education, certificates, skills, content] = await Promise.all([
      prisma.experience.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: 'asc' }, { startDate: 'desc' }] }),
      prisma.education.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: 'asc' }, { startDate: 'desc' }] }),
      prisma.certificate.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: 'asc' }, { issueDate: 'desc' }] }),
      prisma.skill.findMany({ where: { isActive: true }, orderBy: [{ category: 'asc' }, { sortOrder: 'asc' }] }),
      getContentMap(),
    ]);
    res.json({ experiences, education, certificates, skills, content });
  }),
);

/* ----------------------------- contact form ----------------------------- */

publicRouter.post(
  '/contact',
  contactLimiter,
  validate(contactMessageSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof contactMessageSchema>;

    // Honeypot field filled → silently pretend success without storing.
    if (body.website && body.website.trim().length > 0) {
      res.status(201).json({ ok: true });
      return;
    }
    // Submissions that arrive impossibly fast are almost certainly automated.
    if (body.elapsedMs !== undefined && body.elapsedMs < 600) {
      throw badRequest('The form was submitted too quickly. Please try again.');
    }
    // Reject obvious link spam.
    const linkCount = (body.message.match(/https?:\/\//gi) ?? []).length;
    if (linkCount > 3) {
      throw badRequest('Your message contains too many links. Please remove some and try again.');
    }

    const created = await prisma.contactMessage.create({
      data: {
        name: body.name,
        email: body.email,
        subject: body.subject,
        message: body.message,
        ipHash: hashIp(req.ip),
        userAgent: req.get('user-agent')?.slice(0, 300) ?? null,
      },
      select: { id: true, createdAt: true },
    });
    res.status(201).json({ ok: true, id: created.id, createdAt: created.createdAt });
  }),
);

/* ----------------------------- analytics ----------------------------- */

publicRouter.post(
  '/analytics/pageview',
  optionalAuth,
  analyticsLimiter,
  validate(pageViewSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof pageViewSchema>;
    const visitorId = ensureVisitorId(req, res);
    const result = await trackPageView({
      path: body.path,
      title: body.title,
      locale: body.locale,
      referrer: req.get('referer'),
      visitorId,
      userAgent: req.get('user-agent'),
      ip: req.ip,
      isAdminPreview: Boolean(req.admin),
    });
    res.status(202).json(result);
  }),
);
