import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { bearer, cleanupTestAdmins, loginAs, type TestSession } from './helpers.js';

const app = createApp();
const suffix = Date.now().toString(36);
let session: TestSession;
let categoryId = '';
let categorySlug = '';
let commandId = '';
let commandSlug = '';

beforeAll(async () => {
  session = await loginAs(app, { role: 'SUPER_ADMIN' });

  const category = await request(app)
    .post('/api/v1/admin/command-categories')
    .set(bearer(session.token))
    .send({ slug: `test-cmd-cat-${suffix}`, name: `Test Category ${suffix}`, nameEn: 'Test category', nameRu: 'Тестовая категория', sortOrder: 1, isActive: true });
  expect(category.status).toBe(201);
  categoryId = category.body.id;
  categorySlug = category.body.slug;

  const command = await request(app)
    .post('/api/v1/admin/commands')
    .set(bearer(session.token))
    .send({
      categoryId,
      slug: `test-cmd-node-${suffix}`,
      title: 'Node versiyasini tekshirish',
      titleEn: 'Check Node version',
      titleRu: 'Проверить версию Node',
      description: 'Node.js versiyasini ko‘rsatadi.',
      descriptionEn: 'Shows the Node.js version.',
      descriptionRu: 'Показывает версию Node.js.',
      command: 'node --version\nnpm --version',
      instructions: 'Terminalda ishga tushiring.',
      instructionsEn: 'Run it in a terminal.',
      instructionsRu: 'Запустите в терминале.',
      prerequisites: 'Node.js o‘rnatilgan bo‘lishi kerak.',
      prerequisitesEn: 'Node.js must be installed.',
      prerequisitesRu: 'Node.js должен быть установлен.',
      warning: null,
      warningEn: null,
      warningRu: null,
      tags: ['node', 'npm'],
      seoTitle: 'Node version command',
      seoDescription: 'Check the installed Node.js and npm versions.',
      featured: true,
      published: false,
      sortOrder: 1,
    });
  expect(command.status).toBe(201);
  commandId = command.body.id;
  commandSlug = command.body.slug;
});

afterAll(async () => {
  await prisma.command.deleteMany({ where: { slug: { startsWith: 'test-cmd-' } } });
  await prisma.commandCategory.deleteMany({ where: { slug: { startsWith: 'test-cmd-' } } });
  await cleanupTestAdmins();
});

describe('command library', () => {
  it('hides unpublished commands from the public API', async () => {
    const list = await request(app).get('/api/v1/public/commands');
    expect(list.status).toBe(200);
    expect(list.body.items.some((item: { slug: string }) => item.slug === commandSlug)).toBe(false);

    const detail = await request(app).get(`/api/v1/public/commands/${commandSlug}`);
    expect(detail.status).toBe(404);
  });

  it('publishes a command and returns it with all fields', async () => {
    const publish = await request(app)
      .put(`/api/v1/admin/commands/${commandId}`)
      .set(bearer(session.token))
      .send({ published: true });
    expect(publish.status).toBe(200);
    expect(publish.body.published).toBe(true);
    expect(publish.body.publishedAt).toBeTruthy();

    const detail = await request(app).get(`/api/v1/public/commands/${commandSlug}`);
    expect(detail.status).toBe(200);
    expect(detail.body.command).toBe('node --version\nnpm --version');
    expect(detail.body.titleEn).toBe('Check Node version');
    expect(detail.body.tags).toEqual(['node', 'npm']);
    expect(detail.body.category.slug).toBe(categorySlug);
    expect(detail.body.published).toBeUndefined();
  });

  it('searches by title, command text and tag', async () => {
    const byTitle = await request(app).get('/api/v1/public/commands?search=Node%20versiyasini');
    expect(byTitle.body.items.map((i: { slug: string }) => i.slug)).toContain(commandSlug);

    const byCommand = await request(app).get('/api/v1/public/commands?search=npm%20--version');
    expect(byCommand.body.items.map((i: { slug: string }) => i.slug)).toContain(commandSlug);

    const byTag = await request(app).get('/api/v1/public/commands?search=node');
    expect(byTag.body.items.map((i: { slug: string }) => i.slug)).toContain(commandSlug);

    const none = await request(app).get('/api/v1/public/commands?search=definitely-not-a-command-xyz');
    expect(none.body.items).toHaveLength(0);
  });

  it('filters by category and exposes category counts', async () => {
    const filtered = await request(app).get(`/api/v1/public/commands?category=${categorySlug}`);
    expect(filtered.status).toBe(200);
    expect(filtered.body.items.every((i: { category: { slug: string } }) => i.category.slug === categorySlug)).toBe(true);

    const categories = await request(app).get('/api/v1/public/command-categories');
    const category = categories.body.items.find((c: { slug: string }) => c.slug === categorySlug);
    expect(category).toBeTruthy();
    expect(category.commandCount).toBeGreaterThanOrEqual(1);
  });

  it('supports admin search, update and unpublish', async () => {
    const adminList = await request(app).get(`/api/v1/admin/commands?search=${suffix}`).set(bearer(session.token));
    expect(adminList.status).toBe(200);
    expect(adminList.body.items.some((i: { id: string }) => i.id === commandId)).toBe(true);

    const update = await request(app)
      .put(`/api/v1/admin/commands/${commandId}`)
      .set(bearer(session.token))
      .send({ titleEn: 'Node version check', published: false });
    expect(update.status).toBe(200);
    expect(update.body.titleEn).toBe('Node version check');

    const detail = await request(app).get(`/api/v1/public/commands/${commandSlug}`);
    expect(detail.status).toBe(404);
  });

  it('validates required command fields', async () => {
    const invalid = await request(app)
      .post('/api/v1/admin/commands')
      .set(bearer(session.token))
      .send({ slug: 'bad slug', title: '', description: 'x', command: '' });
    expect(invalid.status).toBe(400);
    const fields = invalid.body.error.details.fieldErrors;
    expect(fields).toHaveProperty('slug');
    expect(fields).toHaveProperty('title');
    expect(fields).toHaveProperty('command');
  });

  it('normalizes optional YouTube tutorial URLs and rejects untrusted ones', async () => {
    const id = 'dQw4w9WgXcQ';
    const inputs = [
      `https://www.youtube.com/watch?v=${id}`,
      `https://youtu.be/${id}`,
      `https://www.youtube.com/shorts/${id}`,
      `https://www.youtube.com/embed/${id}`,
    ];
    for (const [index, input] of inputs.entries()) {
      const res = await request(app)
        .post('/api/v1/admin/commands')
        .set(bearer(session.token))
        .send({
          slug: `test-cmd-video-${suffix}-${index}`,
          title: 'Video command',
          description: 'Command with a tutorial video.',
          command: 'echo hi',
          tutorialVideoUrl: input,
          tags: [],
          published: true,
          sortOrder: 10 + index,
        });
      expect(res.status).toBe(201);
      expect(res.body.tutorialVideoUrl).toBe(`https://www.youtube.com/watch?v=${id}`);

      const pub = await request(app).get(`/api/v1/public/commands/${res.body.slug}`);
      expect(pub.body.tutorialVideoUrl).toBe(`https://www.youtube.com/watch?v=${id}`);
    }

    const invalid = await request(app)
      .post('/api/v1/admin/commands')
      .set(bearer(session.token))
      .send({
        slug: `test-cmd-video-bad-${suffix}`,
        title: 'Bad video',
        description: 'Command with an invalid tutorial video.',
        command: 'echo hi',
        tutorialVideoUrl: 'https://evil.example/embed/dQw4w9WgXcQ',
      });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.details.fieldErrors).toHaveProperty('tutorialVideoUrl');

    const empty = await request(app)
      .post('/api/v1/admin/commands')
      .set(bearer(session.token))
      .send({
        slug: `test-cmd-video-empty-${suffix}`,
        title: 'No video',
        description: 'Command without a tutorial video.',
        command: 'echo hi',
        tutorialVideoUrl: '',
      });
    expect(empty.status).toBe(201);
    expect(empty.body.tutorialVideoUrl).toBeNull();
  });

  it('blocks deleting a category that still has commands, then allows deletion', async () => {
    const blocked = await request(app).delete(`/api/v1/admin/command-categories/${categoryId}`).set(bearer(session.token));
    expect(blocked.status).toBe(409);

    const del = await request(app).delete(`/api/v1/admin/commands/${commandId}`).set(bearer(session.token));
    expect(del.status).toBe(200);

    const gone = await request(app).get(`/api/v1/public/commands/${commandSlug}`);
    expect(gone.status).toBe(404);

    const categoryDelete = await request(app).delete(`/api/v1/admin/command-categories/${categoryId}`).set(bearer(session.token));
    expect(categoryDelete.status).toBe(200);
  });

  it('includes published command pages in the sitemap', async () => {
    const created = await request(app)
      .post('/api/v1/admin/commands')
      .set(bearer(session.token))
      .send({
        slug: `test-cmd-sitemap-${suffix}`,
        title: 'Sitemap test command',
        description: 'Temporary command for the sitemap regression test.',
        command: 'echo hello',
        tags: [],
        published: true,
        sortOrder: 50,
      });
    expect(created.status).toBe(201);

    const sitemap = await request(app).get('/sitemap.xml');
    expect(sitemap.status).toBe(200);
    expect(sitemap.text).toContain(`/commands/test-cmd-sitemap-${suffix}`);
    expect(sitemap.text).toContain('/commands');
  });
});
