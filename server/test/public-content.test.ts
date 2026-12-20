import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';

const app: Express = createApp();

afterAll(async () => {
  // no test admins are created in this file
});

describe('public API: bootstrap and shared content', () => {
  it('returns everything the site needs on first load', async () => {
    const res = await request(app).get('/api/v1/public/bootstrap');
    expect(res.status).toBe(200);
    expect(res.body.settings).toMatchObject({ id: 'singleton', defaultLocale: 'UZ', defaultTheme: 'dark' });
    expect(Object.keys(res.body.content)).toEqual(expect.arrayContaining(['hero', 'about', 'home', 'contact', 'seoDefaults']));
    expect(res.body.content.hero.title.uz.length).toBeGreaterThan(0);
    expect(res.body.navigation.length).toBeGreaterThanOrEqual(4);
    expect(res.body.navigation.every((n: { isActive: boolean }) => n.isActive)).toBe(true);
    expect(res.body.socialLinks.length).toBeGreaterThanOrEqual(3);
    expect(res.body.pageSeo.length).toBeGreaterThanOrEqual(6);
    expect(res.body.pageSeo.find((p: { route: string }) => p.route === '/')).toBeDefined();
  });

  it('home, about, categories, skills, experiences, education, certificates are CMS-driven', async () => {
    const home = await request(app).get('/api/v1/public/home');
    expect(home.status).toBe(200);
    expect(home.body.featuredProjects.length).toBeGreaterThanOrEqual(1);
    expect(home.body.featuredProjects.every((p: { featured: boolean; published: boolean }) => p.featured && p.published)).toBe(true);
    expect(home.body.featuredApplications.length).toBeGreaterThanOrEqual(1);
    expect(home.body.skills.length).toBeGreaterThanOrEqual(5);
    expect(home.body.experiences.length).toBeGreaterThanOrEqual(1);
    expect(home.body.latestPosts.length).toBeGreaterThanOrEqual(1);

    const about = await request(app).get('/api/v1/public/about');
    expect(about.status).toBe(200);
    expect(about.body.experiences.length).toBeGreaterThanOrEqual(1);
    expect(about.body.education.length).toBeGreaterThanOrEqual(1);
    expect(about.body.certificates.length).toBeGreaterThanOrEqual(1);
    expect(about.body.skills.length).toBeGreaterThanOrEqual(5);
    expect(about.body.content.about).toBeDefined();

    const categories = await request(app).get('/api/v1/public/categories?kind=APPLICATION');
    expect(categories.status).toBe(200);
    expect(categories.body.items.length).toBeGreaterThanOrEqual(2);
    expect(categories.body.items.every((c: { kind: string }) => c.kind === 'APPLICATION')).toBe(true);
    expect((await request(app).get('/api/v1/public/categories?kind=NOPE')).status).toBe(400);

    expect((await request(app).get('/api/v1/public/social-links')).body.items.length).toBeGreaterThanOrEqual(3);
    expect((await request(app).get('/api/v1/public/navigation')).body.items.length).toBeGreaterThanOrEqual(4);
    expect((await request(app).get('/api/v1/public/seo')).body.items.length).toBeGreaterThanOrEqual(6);
    expect((await request(app).get('/api/v1/public/content')).body.content.hero).toBeDefined();
    expect((await request(app).get('/api/v1/public/content')).body.content.privacy).toBeDefined();
    expect((await request(app).get('/api/v1/public/content')).body.content.terms).toBeDefined();
    expect((await request(app).get('/api/v1/public/settings')).body.siteName.length).toBeGreaterThan(0);

    // UI translation overrides are exposed publicly for the i18n layer.
    const translations = await request(app).get('/api/v1/public/translations');
    expect(translations.status).toBe(200);
    expect(translations.body.translations).toEqual({ uz: {}, en: {}, ru: {} });
    await prisma.translation.create({ data: { locale: 'EN', key: 'nav.custom', value: 'Custom label' } });
    try {
      const withOverride = await request(app).get('/api/v1/public/translations');
      expect(withOverride.body.translations.en['nav.custom']).toBe('Custom label');
    } finally {
      await prisma.translation.deleteMany({ where: { key: 'nav.custom' } });
    }
  });
});

describe('public API: projects', () => {
  it('lists only published, non-deleted projects with pagination', async () => {
    const res = await request(app).get('/api/v1/public/projects?limit=2&page=1');
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(2);
    expect(res.body.pagination).toMatchObject({ page: 1, limit: 2 });
    expect(res.body.pagination.total).toBeGreaterThanOrEqual(6);
    expect(res.body.items.every((p: { published: boolean; deletedAt: null }) => p.published && p.deletedAt === null)).toBe(true);

    const page2 = await request(app).get('/api/v1/public/projects?limit=2&page=2');
    expect(page2.body.items[0].id).not.toBe(res.body.items[0].id);

    expect((await request(app).get('/api/v1/public/projects?limit=100')).status).toBe(400);
    expect((await request(app).get('/api/v1/public/projects?page=0')).status).toBe(400);
  });

  it('supports search, category filter, featured filter and sorting', async () => {
    const search = await request(app).get('/api/v1/public/projects?search=nexus');
    expect(search.status).toBe(200);
    expect(search.body.items.length).toBeGreaterThanOrEqual(1);
    expect(search.body.items[0].title.toLowerCase()).toContain('nexus');

    const category = await request(app).get('/api/v1/public/projects?category=web-apps');
    expect(category.status).toBe(200);
    expect(category.body.items.length).toBeGreaterThanOrEqual(1);
    expect(category.body.items.every((p: { category: { slug: string } }) => p.category.slug === 'web-apps')).toBe(true);

    const featured = await request(app).get('/api/v1/public/projects?featured=true');
    expect(featured.body.items.every((p: { featured: boolean }) => p.featured)).toBe(true);
    expect(featured.body.items.length).toBeGreaterThanOrEqual(1);

    const sorted = await request(app).get('/api/v1/public/projects?sort=title&limit=48');
    const titles = sorted.body.items.map((p: { title: string }) => p.title);
    expect(titles).toEqual([...titles].sort((a, b) => a.localeCompare(b)));
  });

  it('returns project details with gallery, related projects and increments views', async () => {
    const before = await prisma.project.findUnique({ where: { slug: 'nexus-analytics' } });
    const first = await request(app).get('/api/v1/public/projects/nexus-analytics');
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ slug: 'nexus-analytics' });
    expect(Array.isArray(first.body.gallery)).toBe(true);
    expect(first.body.category).toMatchObject({ slug: 'web-apps' });
    expect(first.body.views).toBe((before?.views ?? 0) + 1);
    expect(Array.isArray(first.body.related)).toBe(true);

    const second = await request(app).get('/api/v1/public/projects/nexus-analytics');
    expect(second.body.views).toBe(first.body.views + 1);

    const after = await prisma.project.findUnique({ where: { slug: 'nexus-analytics' } });
    expect(after!.views).toBe((before?.views ?? 0) + 2);

    expect((await request(app).get('/api/v1/public/projects/does-not-exist')).status).toBe(404);
  });

  it('hides drafts and trashed projects from the public API', async () => {
    const project = await prisma.project.create({
      data: {
        slug: 'hidden-test-project',
        title: 'Hidden Test Project',
        shortDescription: 'This project should never be visible publicly.',
        description: 'This project should never be visible publicly. It exists only for tests.',
        published: false,
      },
    });
    try {
      expect((await request(app).get('/api/v1/public/projects/hidden-test-project')).status).toBe(404);
      const list = await request(app).get('/api/v1/public/projects?search=hidden-test-project');
      expect(list.body.items).toHaveLength(0);

      await prisma.project.update({ where: { id: project.id }, data: { published: true, deletedAt: new Date() } });
      expect((await request(app).get('/api/v1/public/projects/hidden-test-project')).status).toBe(404);
    } finally {
      await prisma.project.delete({ where: { id: project.id } });
    }
  });
});

describe('public API: applications', () => {
  it('lists published applications with filters and never exposes raw provider URLs', async () => {
    const res = await request(app).get('/api/v1/public/applications');
    expect(res.status).toBe(200);
    expect(res.body.items.length).toBeGreaterThanOrEqual(4);
    expect(res.body.items.every((a: { publishedAt: string | null }) => a.publishedAt !== null)).toBe(true);

    const android = await request(app).get('/api/v1/public/applications?platform=ANDROID');
    expect(android.status).toBe(200);
    expect(android.body.items.length).toBeGreaterThanOrEqual(1);
    expect(android.body.items.every((a: { platforms: string[] }) => a.platforms.includes('ANDROID'))).toBe(true);

    const category = await request(app).get('/api/v1/public/applications?category=productivity');
    expect(category.status).toBe(200);
    expect(category.body.items.every((a: { category: { slug: string } }) => a.category.slug === 'productivity')).toBe(true);

    const search = await request(app).get('/api/v1/public/applications?search=focus');
    expect(search.body.items.length).toBeGreaterThanOrEqual(1);

    const sorted = await request(app).get('/api/v1/public/applications?sort=name&limit=48');
    const names = sorted.body.items.map((a: { name: string }) => a.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));

    expect((await request(app).get('/api/v1/public/applications?platform=SOLARIS')).status).toBe(400);

    for (const item of res.body.items) {
      for (const source of item.downloadSources) {
        expect(source).not.toHaveProperty('url');
      }
    }
  });

  it('returns application details with versions and increments views', async () => {
    const seeded = await prisma.application.findUnique({ where: { slug: 'focus-flow' } });
    const res = await request(app).get('/api/v1/public/applications/focus-flow');
    expect(res.status).toBe(200);
    expect(res.body.slug).toBe('focus-flow');
    expect(res.body.versions.length).toBeGreaterThanOrEqual(2);
    expect(res.body.versions.filter((v: { isLatest: boolean }) => v.isLatest)).toHaveLength(1);
    expect(res.body.versions[0].isLatest).toBe(true);
    expect(res.body.views).toBe((seeded?.views ?? 0) + 1);
    expect(res.body.downloadSources).toEqual([]);
    expect(Array.isArray(res.body.related)).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain('storageKey');

    expect((await request(app).get('/api/v1/public/applications/nope')).status).toBe(404);
  });
});

describe('public API: blog', () => {
  it('lists published posts with search, category and tag filters', async () => {
    const res = await request(app).get('/api/v1/public/blog');
    expect(res.status).toBe(200);
    expect(res.body.items.length).toBeGreaterThanOrEqual(3);
    expect(res.body.items.every((p: { published: boolean; tags: string[] }) => p.published && Array.isArray(p.tags))).toBe(true);

    const search = await request(app).get('/api/v1/public/blog?search=typescript');
    expect(search.status).toBe(200);

    const first = res.body.items[0];
    const detail = await request(app).get(`/api/v1/public/blog/${first.slug}`);
    expect(detail.status).toBe(200);
    expect(detail.body.content.length).toBeGreaterThan(50);
    expect(detail.body.readingMinutes).toBeGreaterThanOrEqual(1);
    expect(detail.body.views).toBe(first.views + 1);
    expect(Array.isArray(detail.body.related)).toBe(true);

    if (first.tags[0]) {
      const byTag = await request(app).get(`/api/v1/public/blog?tag=${encodeURIComponent(first.tags[0])}`);
      expect(byTag.body.items.map((p: { id: string }) => p.id)).toContain(first.id);
    }

    expect((await request(app).get('/api/v1/public/blog/does-not-exist')).status).toBe(404);
  });
});

describe('public API: SEO endpoints and errors', () => {
  it('serves a sitemap with static and dynamic routes, and robots.txt', async () => {
    const sitemap = await request(app).get('/sitemap.xml');
    expect(sitemap.status).toBe(200);
    expect(sitemap.headers['content-type']).toContain('application/xml');
    expect(sitemap.text).toContain('<urlset');
    expect(sitemap.text).toContain('/projects/nexus-analytics');
    expect(sitemap.text).toContain('/applications/focus-flow');
    expect(sitemap.text).toContain('/blog/');

    const robots = await request(app).get('/robots.txt');
    expect(robots.status).toBe(200);
    expect(robots.text).toContain('Disallow: /admin');
    expect(robots.text).toContain('Sitemap:');
  });

  it('returns JSON 404 for unknown routes and 405-safe error shapes', async () => {
    const res = await request(app).get('/api/v1/public/definitely-not-a-route');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('sets security headers and allows only allowlisted CORS origins', async () => {
    const allowed = await request(app).get('/api/v1/public/settings').set('Origin', 'http://localhost:5173');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(allowed.headers['x-content-type-options']).toBe('nosniff');
    expect(allowed.headers['x-powered-by']).toBeUndefined();

    const blocked = await request(app).get('/api/v1/public/settings').set('Origin', 'https://evil.example');
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });
});
