import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { bearer, cleanupTestAdmins, loginAs, uniqueEmail, type TestSession } from './helpers.js';

const app = createApp();
let session: TestSession;
const suffix = () => randomUUID().slice(0, 8);

beforeAll(async () => {
  session = await loginAs(app, { role: 'SUPER_ADMIN' });
});

afterAll(async () => {
  await cleanupTestAdmins();
});

describe('admin: projects', () => {
  const createdIds: string[] = [];
  const projectInput = () => {
    const s = suffix();
    return {
      slug: `test-project-${s}`,
      title: `Test Project ${s}`,
      titleEn: `Test Project ${s}`,
      titleRu: null,
      shortDescription: 'A short description for the test project.',
      shortDescriptionEn: null,
      shortDescriptionRu: null,
      description: 'A much longer project description used to exercise validation and storage in tests.',
      descriptionEn: null,
      descriptionRu: null,
      coverImageUrl: null,
      gallery: ['/api/v1/media/00000000-0000-0000-0000-000000000000/raw'],
      technologies: ['React', 'TypeScript'],
      categoryId: null,
      githubUrl: 'https://github.com/example/repo',
      liveUrl: null,
      featured: false,
      published: false,
      sortOrder: 0,
      publishedAt: null,
    };
  };

  it('validates input and rejects invalid slugs and URLs', async () => {
    const bad = await request(app)
      .post('/api/v1/admin/projects')
      .set(bearer(session.token))
      .send({ ...projectInput(), slug: 'Invalid Slug!', githubUrl: 'javascript:alert(1)' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');
    expect(bad.body.error.details.fieldErrors).toHaveProperty('slug');
    expect(bad.body.error.details.fieldErrors).toHaveProperty('githubUrl');
  });

  it('creates, reads, lists, updates, trashes, restores and permanently deletes a project', async () => {
    const input = projectInput();
    const created = await request(app).post('/api/v1/admin/projects').set(bearer(session.token)).send(input);
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ slug: input.slug, published: false, publishedAt: null });
    expect(created.body.gallery).toHaveLength(1);
    expect(created.body.category).toBeNull();
    createdIds.push(created.body.id);

    const duplicate = await request(app).post('/api/v1/admin/projects').set(bearer(session.token)).send(input);
    expect(duplicate.status).toBe(409);

    const fetched = await request(app).get(`/api/v1/admin/projects/${created.body.id}`).set(bearer(session.token));
    expect(fetched.status).toBe(200);
    expect(fetched.body.title).toBe(input.title);

    const list = await request(app)
      .get(`/api/v1/admin/projects?search=${encodeURIComponent(input.slug)}&status=draft`)
      .set(bearer(session.token));
    expect(list.status).toBe(200);
    expect(list.body.items.map((p: { id: string }) => p.id)).toContain(created.body.id);
    expect(list.body.pagination.total).toBe(1);

    // Updating to published sets publishedAt automatically.
    const updated = await request(app)
      .put(`/api/v1/admin/projects/${created.body.id}`)
      .set(bearer(session.token))
      .send({ published: true, gallery: ['/a.png', '/b.png'], title: 'Updated Title' });
    expect(updated.status).toBe(200);
    expect(updated.body.published).toBe(true);
    expect(updated.body.publishedAt).not.toBeNull();
    expect(updated.body.gallery).toEqual(['/a.png', '/b.png']);

    const active = await request(app)
      .get(`/api/v1/admin/projects?search=${encodeURIComponent(input.slug)}&status=published`)
      .set(bearer(session.token));
    expect(active.body.items).toHaveLength(1);

    // Must be trashed before a permanent delete is allowed.
    const permanentWhileActive = await request(app)
      .delete(`/api/v1/admin/projects/${created.body.id}/permanent`)
      .set(bearer(session.token));
    expect(permanentWhileActive.status).toBe(409);

    const trashed = await request(app).delete(`/api/v1/admin/projects/${created.body.id}`).set(bearer(session.token));
    expect(trashed.status).toBe(200);
    const trashList = await request(app)
      .get(`/api/v1/admin/projects?search=${encodeURIComponent(input.slug)}&status=trashed`)
      .set(bearer(session.token));
    expect(trashList.body.items).toHaveLength(1);
    expect(trashList.body.items[0].published).toBe(false);

    const restored = await request(app)
      .post(`/api/v1/admin/projects/${created.body.id}/restore`)
      .set(bearer(session.token));
    expect(restored.status).toBe(200);
    expect(restored.body.deletedAt).toBeNull();

    await request(app).delete(`/api/v1/admin/projects/${created.body.id}`).set(bearer(session.token));
    const permanent = await request(app)
      .delete(`/api/v1/admin/projects/${created.body.id}/permanent`)
      .set(bearer(session.token));
    expect(permanent.status).toBe(200);
    expect(await prisma.project.findUnique({ where: { id: created.body.id } })).toBeNull();
    createdIds.pop();
  });

  it('rejects a category of the wrong kind', async () => {
    const category = await prisma.category.findFirst({ where: { kind: 'BLOG' } });
    const res = await request(app)
      .post('/api/v1/admin/projects')
      .set(bearer(session.token))
      .send({ ...projectInput(), categoryId: category!.id });
    expect(res.status).toBe(409);
  });
});

describe('admin: blog posts', () => {
  it('creates, updates and soft-deletes a post with auto reading time', async () => {
    const s = suffix();
    const input = {
      slug: `test-post-${s}`,
      title: `Test Post ${s}`,
      shortDescription: 'unused',
      excerpt: 'A short excerpt for an automatically generated test article.',
      content: Array.from({ length: 400 }, (_, i) => `word${i}`).join(' '),
      contentEn: null,
      contentRu: null,
      coverImageUrl: null,
      categoryId: null,
      tags: ['testing', 'typescript'],
      readingMinutes: null,
      featured: false,
      published: false,
      publishedAt: null,
    };
    const created = await request(app).post('/api/v1/admin/blog').set(bearer(session.token)).send(input);
    expect(created.status).toBe(201);
    expect(created.body.readingMinutes).toBe(2);
    expect(created.body.tags).toEqual(['testing', 'typescript']);

    const pub = await request(app)
      .put(`/api/v1/admin/blog/${created.body.id}`)
      .set(bearer(session.token))
      .send({ published: true, featured: true });
    expect(pub.status).toBe(200);
    expect(pub.body.published).toBe(true);
    expect(pub.body.publishedAt).not.toBeNull();

    const trashed = await request(app).delete(`/api/v1/admin/blog/${created.body.id}`).set(bearer(session.token));
    expect(trashed.status).toBe(200);
    const restored = await request(app).post(`/api/v1/admin/blog/${created.body.id}/restore`).set(bearer(session.token));
    expect(restored.body.deletedAt).toBeNull();

    await request(app).delete(`/api/v1/admin/blog/${created.body.id}`).set(bearer(session.token));
    const permanent = await request(app)
      .delete(`/api/v1/admin/blog/${created.body.id}/permanent`)
      .set(bearer(session.token));
    expect(permanent.status).toBe(200);
  });
});

describe('admin: taxonomy and profile content', () => {
  it('supports full CRUD for categories, skills, experience, education and certificates', async () => {
    const s = suffix();

    // Categories
    const cat = await request(app)
      .post('/api/v1/admin/categories')
      .set(bearer(session.token))
      .send({ kind: 'PROJECT', slug: `cat-${s}`, name: `Category ${s}`, sortOrder: 5 });
    expect(cat.status).toBe(201);
    const catDup = await request(app)
      .post('/api/v1/admin/categories')
      .set(bearer(session.token))
      .send({ kind: 'PROJECT', slug: `cat-${s}`, name: 'Duplicate' });
    expect(catDup.status).toBe(409);
    const catList = await request(app)
      .get(`/api/v1/admin/categories?kind=PROJECT&search=cat-${s}`)
      .set(bearer(session.token));
    expect(catList.body.items.map((c: { id: string }) => c.id)).toContain(cat.body.id);
    expect(catList.body.items[0]._count).toHaveProperty('projects');
    const catUpd = await request(app)
      .put(`/api/v1/admin/categories/${cat.body.id}`)
      .set(bearer(session.token))
      .send({ name: `Category ${s} Updated` });
    expect(catUpd.body.name).toBe(`Category ${s} Updated`);
    expect((await request(app).delete(`/api/v1/admin/categories/${cat.body.id}`).set(bearer(session.token))).status).toBe(200);

    // Skills
    const skill = await request(app)
      .post('/api/v1/admin/skills')
      .set(bearer(session.token))
      .send({ name: `Skill ${s}`, category: 'Testing', level: 90 });
    expect(skill.status).toBe(201);
    expect((await request(app).put(`/api/v1/admin/skills/${skill.body.id}`).set(bearer(session.token)).send({ level: 95 })).body.level).toBe(95);
    expect((await request(app).delete(`/api/v1/admin/skills/${skill.body.id}`).set(bearer(session.token))).status).toBe(200);

    // Experience
    const exp = await request(app)
      .post('/api/v1/admin/experience')
      .set(bearer(session.token))
      .send({
        company: `Company ${s}`,
        role: 'Engineer',
        startDate: '2023-01-01',
        endDate: null,
        isCurrent: true,
        description: 'Building software and testing it carefully.',
        highlights: ['Did things'],
      });
    expect(exp.status).toBe(201);
    expect(new Date(exp.body.startDate).getUTCFullYear()).toBe(2023);
    expect(exp.body.endDate).toBeNull();
    const expUpd = await request(app)
      .put(`/api/v1/admin/experience/${exp.body.id}`)
      .set(bearer(session.token))
      .send({ endDate: '2024-06-30', isCurrent: false });
    expect(new Date(expUpd.body.endDate).getUTCFullYear()).toBe(2024);
    expect(expUpd.body.isCurrent).toBe(false);
    expect((await request(app).delete(`/api/v1/admin/experience/${exp.body.id}`).set(bearer(session.token))).status).toBe(200);

    // Education
    const edu = await request(app)
      .post('/api/v1/admin/education')
      .set(bearer(session.token))
      .send({ institution: `University ${s}`, degree: 'BSc', startDate: '2019-09-01' });
    expect(edu.status).toBe(201);
    expect(new Date(edu.body.startDate).getUTCFullYear()).toBe(2019);
    expect((await request(app).delete(`/api/v1/admin/education/${edu.body.id}`).set(bearer(session.token))).status).toBe(200);

    // Certificates
    const badCert = await request(app)
      .post('/api/v1/admin/certificates')
      .set(bearer(session.token))
      .send({ title: 'Cert', issuer: 'Issuer', issueDate: 'not-a-date' });
    expect(badCert.status).toBe(400);
    const cert = await request(app)
      .post('/api/v1/admin/certificates')
      .set(bearer(session.token))
      .send({ title: `Cert ${s}`, issuer: 'Issuer', issueDate: '2024-02-02' });
    expect(cert.status).toBe(201);
    expect((await request(app).delete(`/api/v1/admin/certificates/${cert.body.id}`).set(bearer(session.token))).status).toBe(200);
  });

  it('manages navigation, social links, translations and SEO entries', async () => {
    const s = suffix();

    // Navigation
    const nav = await request(app)
      .post('/api/v1/admin/navigation')
      .set(bearer(session.token))
      .send({ label: `Nav ${s}`, labelEn: 'Nav', url: '/projects', location: 'HEADER', sortOrder: 99 });
    expect(nav.status).toBe(201);
    const navBad = await request(app)
      .post('/api/v1/admin/navigation')
      .set(bearer(session.token))
      .send({ label: 'Bad', url: 'javascript:alert(1)' });
    expect(navBad.status).toBe(400);
    expect((await request(app).put(`/api/v1/admin/navigation/${nav.body.id}`).set(bearer(session.token)).send({ isActive: false })).body.isActive).toBe(false);
    expect((await request(app).delete(`/api/v1/admin/navigation/${nav.body.id}`).set(bearer(session.token))).status).toBe(200);

    // Social links
    const social = await request(app)
      .post('/api/v1/admin/social-links')
      .set(bearer(session.token))
      .send({ label: 'Mastodon', url: 'https://mastodon.social/@tester', icon: 'globe', sortOrder: 10 });
    expect(social.status).toBe(201);
    expect((await request(app).put(`/api/v1/admin/social-links/${social.body.id}`).set(bearer(session.token)).send({ isActive: false })).body.isActive).toBe(false);
    expect((await request(app).delete(`/api/v1/admin/social-links/${social.body.id}`).set(bearer(session.token))).status).toBe(200);

    // Translations (bulk upsert + CRUD)
    const key = `test.translation.${s}`;
    const bulk = await request(app)
      .post('/api/v1/admin/translations/bulk')
      .set(bearer(session.token))
      .send({
        items: [
          { locale: 'en', key, value: 'Hello' },
          { locale: 'ru', key, value: 'Привет' },
        ],
      });
    expect(bulk.status).toBe(200);
    expect(bulk.body.items).toHaveLength(2);
    const bulk2 = await request(app)
      .post('/api/v1/admin/translations/bulk')
      .set(bearer(session.token))
      .send({ items: [{ locale: 'en', key, value: 'Hello again' }] });
    expect(bulk2.body.items[0].value).toBe('Hello again');
    const trList = await request(app)
      .get(`/api/v1/admin/translations?locale=en&search=${encodeURIComponent(key)}`)
      .set(bearer(session.token));
    expect(trList.body.items).toHaveLength(1);
    expect(trList.body.items[0].locale).toBe('EN');
    for (const item of bulk.body.items) {
      await request(app).delete(`/api/v1/admin/translations/${item.id}`).set(bearer(session.token));
    }

    // SEO
    const seoSuffix = `/test-page-${s}`;
    const seo = await request(app)
      .post('/api/v1/admin/seo')
      .set(bearer(session.token))
      .send({ route: seoSuffix, title: 'Test SEO', description: 'SEO description for the test page.' });
    expect(seo.status).toBe(201);
    const seoUpd = await request(app)
      .put(`/api/v1/admin/seo/${seo.body.id}`)
      .set(bearer(session.token))
      .send({ noIndex: true });
    expect(seoUpd.body.noIndex).toBe(true);
    expect((await request(app).delete(`/api/v1/admin/seo/${seo.body.id}`).set(bearer(session.token))).status).toBe(200);
  });

  it('updates localized content blocks with schema validation', async () => {
    const original = await request(app).get('/api/v1/admin/content').set(bearer(session.token));
    expect(original.status).toBe(200);
    const keys = original.body.items.map((b: { key: string }) => b.key);
    expect(keys).toEqual(expect.arrayContaining(['hero', 'about', 'home', 'contact', 'seoDefaults']));

    const hero = original.body.items.find((b: { key: string }) => b.key === 'hero').value;
    const invalid = await request(app)
      .put('/api/v1/admin/content/hero')
      .set(bearer(session.token))
      .send({ value: { title: 'missing localized fields' } });
    expect(invalid.status).toBe(400);

    const updatedValue = { ...hero, eyebrow: { uz: 'Test', en: 'Test', ru: 'Тест' } };
    const valid = await request(app)
      .put('/api/v1/admin/content/hero')
      .set(bearer(session.token))
      .send({ value: updatedValue });
    expect(valid.status).toBe(200);
    expect(valid.body.value.eyebrow.en).toBe('Test');

    // Restore original localized values.
    const restored = await request(app)
      .put('/api/v1/admin/content/hero')
      .set(bearer(session.token))
      .send({ value: hero });
    expect(restored.status).toBe(200);
    expect(restored.body.value.eyebrow).toEqual(hero.eyebrow);
  });

  it('keeps SEO defaults and settings consistent after an update', async () => {
    const before = await request(app).get('/api/v1/admin/settings').set(bearer(session.token));
    expect(before.status).toBe(200);
    const payload = {
      ...before.body,
      siteName: 'Test Portfolio',
      accentColor: '#ABCDEF',
      fontFamily: 'Inter',
      defaultLocale: 'en',
      availabilityStatus: 'OPEN_TO_WORK',
    };
    delete payload.updatedAt;
    const updated = await request(app).put('/api/v1/admin/settings').set(bearer(session.token)).send(payload);
    expect(updated.status).toBe(200);
    expect(updated.body.siteName).toBe('Test Portfolio');
    expect(updated.body.defaultLocale).toBe('EN');

    const pub = await request(app).get('/api/v1/public/settings');
    expect(pub.body.accentColor).toBe('#ABCDEF');

    const restore = { ...payload, siteName: before.body.siteName, accentColor: before.body.accentColor, fontFamily: before.body.fontFamily, defaultLocale: before.body.defaultLocale.toLowerCase(), availabilityStatus: before.body.availabilityStatus };
    const restored = await request(app).put('/api/v1/admin/settings').set(bearer(session.token)).send(restore);
    expect(restored.status).toBe(200);

    const invalid = await request(app)
      .put('/api/v1/admin/settings')
      .set(bearer(session.token))
      .send({ ...payload, accentColor: 'lime' });
    expect(invalid.status).toBe(400);
  });

  it('returns dashboard statistics and audit logs', async () => {
    const dash = await request(app).get('/api/v1/admin/dashboard').set(bearer(session.token));
    expect(dash.status).toBe(200);
    expect(dash.body.stats.totalProjects).toBeGreaterThanOrEqual(6);
    expect(dash.body.stats.publishedApplications).toBeGreaterThanOrEqual(4);
    expect(dash.body.traffic).toHaveLength(14);
    expect(Array.isArray(dash.body.recentActivity)).toBe(true);

    const audit = await request(app).get('/api/v1/admin/audit-logs').set(bearer(session.token));
    expect(audit.status).toBe(200);
    expect(audit.body.items.length).toBeGreaterThan(0);
    expect(audit.body.items[0]).toHaveProperty('action');
  });

  it('creates, protects and deletes admin users', async () => {
    const editorEmail = uniqueEmail('managed-editor');
    const created = await request(app)
      .post('/api/v1/admin/users')
      .set(bearer(session.token))
      .send({ name: 'Managed Editor', email: editorEmail, password: 'ManagedPassw0rd!23', role: 'EDITOR' });
    expect(created.status).toBe(201);
    expect(created.body.role).toBe('EDITOR');
    expect(created.body.passwordHash).toBeUndefined();

    const dup = await request(app)
      .post('/api/v1/admin/users')
      .set(bearer(session.token))
      .send({ name: 'Dup', email: editorEmail, password: 'ManagedPassw0rd!23', role: 'EDITOR' });
    expect(dup.status).toBe(409);

    const list = await request(app).get(`/api/v1/admin/users?search=${encodeURIComponent(editorEmail)}`).set(bearer(session.token));
    expect(list.body.items).toHaveLength(1);

    // Self-protection: cannot demote or deactivate yourself.
    const selfDemote = await request(app)
      .put(`/api/v1/admin/users/${session.admin.id}`)
      .set(bearer(session.token))
      .send({ name: session.admin.name, email: session.admin.email, role: 'ADMIN', isActive: true });
    expect(selfDemote.status).toBe(403);
    const selfDeactivate = await request(app)
      .put(`/api/v1/admin/users/${session.admin.id}`)
      .set(bearer(session.token))
      .send({ name: session.admin.name, email: session.admin.email, role: 'SUPER_ADMIN', isActive: false });
    expect(selfDeactivate.status).toBe(403);
    const selfDelete = await request(app).delete(`/api/v1/admin/users/${session.admin.id}`).set(bearer(session.token));
    expect(selfDelete.status).toBe(403);

    // Editing another user; deactivation revokes their sessions.
    const managedLogin = await request(app).post('/api/v1/auth/login').send({ email: editorEmail, password: 'ManagedPassw0rd!23' });
    expect(managedLogin.status).toBe(200);
    const deactivated = await request(app)
      .put(`/api/v1/admin/users/${created.body.id}`)
      .set(bearer(session.token))
      .send({ name: 'Managed Editor', email: editorEmail, role: 'ADMIN', isActive: false });
    expect(deactivated.status).toBe(200);
    expect(deactivated.body.role).toBe('ADMIN');
    expect(deactivated.body.isActive).toBe(false);
    expect((await request(app).get('/api/v1/auth/me').set(bearer(managedLogin.body.accessToken))).status).toBe(401);

    const removed = await request(app).delete(`/api/v1/admin/users/${created.body.id}`).set(bearer(session.token));
    expect(removed.status).toBe(200);
  });
});
