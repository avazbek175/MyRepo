import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { bearer, cleanupTestAdmins, loginAs, type TestSession } from './helpers.js';

const app = createApp();
let editor: TestSession;

beforeAll(async () => {
  editor = await loginAs(app, { role: 'EDITOR' });
});

afterAll(async () => {
  await prisma.contactMessage.deleteMany({ where: { subject: { startsWith: '[test]' } } });
  await cleanupTestAdmins();
});

describe('public contact form', () => {
  it('stores a valid message and validates input', async () => {
    const subject = `[test] Hello ${randomUUID().slice(0, 8)}`;
    const valid = await request(app).post('/api/v1/public/contact').send({
      name: 'Visitor Name',
      email: 'Visitor@Example.com',
      subject,
      message: 'Hello! I would like to talk about a new project with you.',
      website: '',
      elapsedMs: 5000,
    });
    expect(valid.status).toBe(201);
    expect(valid.body.ok).toBe(true);
    expect(valid.body.id).toBeTypeOf('string');

    const stored = await prisma.contactMessage.findUnique({ where: { id: valid.body.id } });
    expect(stored).toMatchObject({ name: 'Visitor Name', email: 'visitor@example.com', subject, isRead: false });
    expect(stored!.ipHash).not.toBeNull();

    const invalid = await request(app).post('/api/v1/public/contact').send({
      name: 'A',
      email: 'not-an-email',
      subject: 'Hi',
      message: 'short',
    });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.details.fieldErrors).toHaveProperty('email');
    expect(invalid.body.error.details.fieldErrors).toHaveProperty('message');
  });

  it('silently drops honeypot submissions without storing them', async () => {
    const subject = `[test] Honeypot ${randomUUID().slice(0, 8)}`;
    const before = await prisma.contactMessage.count();
    const res = await request(app).post('/api/v1/public/contact').send({
      name: 'Spam Bot',
      email: 'bot@example.com',
      subject,
      message: 'Buy cheap things at https://spam.example right now please.',
      website: 'https://spam.example',
      elapsedMs: 5000,
    });
    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(await prisma.contactMessage.count()).toBe(before);
    expect(await prisma.contactMessage.findFirst({ where: { subject } })).toBeNull();
  });

  it('rejects impossibly fast submissions and link spam', async () => {
    const fast = await request(app).post('/api/v1/public/contact').send({
      name: 'Fast Bot',
      email: 'fast@example.com',
      subject: '[test] Too fast',
      message: 'This message was submitted much too quickly by a bot.',
      website: '',
      elapsedMs: 120,
    });
    expect(fast.status).toBe(400);

    const spam = await request(app).post('/api/v1/public/contact').send({
      name: 'Link Spammer',
      email: 'spam@example.com',
      subject: '[test] Too many links',
      message: 'Check https://a.example and https://b.example and https://c.example and https://d.example now.',
      website: '',
      elapsedMs: 4000,
    });
    expect(spam.status).toBe(400);
    expect(spam.body.error.message).toContain('links');
  });
});

describe('admin messages', () => {
  it('lists, searches, marks read/unread and deletes messages with audit logging', async () => {
    const subject = `[test] Managed ${randomUUID().slice(0, 8)}`;
    const created = await request(app).post('/api/v1/public/contact').send({
      name: 'Managed Visitor',
      email: 'managed.visitor@example.com',
      subject,
      message: 'A message that the admin will manage through the CMS.',
      website: '',
      elapsedMs: 3000,
    });
    expect(created.status).toBe(201);
    const id = created.body.id as string;

    const list = await request(app)
      .get(`/api/v1/admin/messages?filter=unread&search=${encodeURIComponent(subject)}`)
      .set(bearer(editor.token));
    expect(list.status).toBe(200);
    expect(list.body.items.map((m: { id: string }) => m.id)).toContain(id);
    expect(list.body.unread).toBeGreaterThanOrEqual(1);

    const read = await request(app)
      .patch(`/api/v1/admin/messages/${id}`)
      .set(bearer(editor.token))
      .send({ isRead: true });
    expect(read.status).toBe(200);
    expect(read.body.isRead).toBe(true);
    expect(read.body.readAt).not.toBeNull();

    const unreadList = await request(app)
      .get(`/api/v1/admin/messages?filter=unread&search=${encodeURIComponent(subject)}`)
      .set(bearer(editor.token));
    expect(unreadList.body.items).toHaveLength(0);

    const unread = await request(app)
      .patch(`/api/v1/admin/messages/${id}`)
      .set(bearer(editor.token))
      .send({ isRead: false });
    expect(unread.body.isRead).toBe(false);
    expect(unread.body.readAt).toBeNull();

    const single = await request(app).get(`/api/v1/admin/messages/${id}`).set(bearer(editor.token));
    expect(single.status).toBe(200);
    expect(single.body.subject).toBe(subject);

    const removed = await request(app).delete(`/api/v1/admin/messages/${id}`).set(bearer(editor.token));
    expect(removed.status).toBe(200);
    expect((await request(app).get(`/api/v1/admin/messages/${id}`).set(bearer(editor.token))).status).toBe(404);

    expect((await request(app).get('/api/v1/admin/messages')).status).toBe(401);
  });
});

describe('analytics', () => {
  it('tracks anonymous page views via a first-party visitor cookie and ignores bots/admin paths', async () => {
    const agent = request.agent(app);
    const path = `/projects/analytics-${randomUUID().slice(0, 8)}`;
    const res = await agent
      .post('/api/v1/public/analytics/pageview')
      .set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0 Safari/537.36')
      .send({ path, title: 'Analytics Test', locale: 'en' });
    expect(res.status).toBe(202);
    expect(res.body.tracked).toBe(true);
    const setCookie = (res.headers['set-cookie'] ?? []) as unknown as string[];
    expect(setCookie.find((c) => c.startsWith('pv_vid='))).toContain('HttpOnly');

    const second = await agent.post('/api/v1/public/analytics/pageview').send({ path, title: 'Analytics Test' });
    expect(second.status).toBe(202);

    const rows = await prisma.pageView.findMany({ where: { path }, orderBy: { createdAt: 'asc' } });
    expect(rows).toHaveLength(2);
    expect(rows[0]!.visitorHash).toBe(rows[1]!.visitorHash);
    expect(rows[0]).toMatchObject({ isAdminPreview: false, browser: 'Chrome', os: 'Windows', deviceType: 'desktop' });

    const bot = await request(app)
      .post('/api/v1/public/analytics/pageview')
      .set('User-Agent', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')
      .send({ path: `${path}-bot` });
    expect(bot.body.tracked).toBe(false);

    const adminPath = await request(app).post('/api/v1/public/analytics/pageview').send({ path: '/admin/dashboard' });
    expect(adminPath.body.tracked).toBe(false);
    expect(await prisma.pageView.count({ where: { path: { contains: '/admin' } } })).toBe(0);

    // Strip query strings and hash fragments.
    await request(app).post('/api/v1/public/analytics/pageview').send({ path: `${path}?utm=1#section` });
    const stripped = await prisma.pageView.findMany({ where: { path } });
    expect(stripped).toHaveLength(3);

    expect(
      (await request(app).post('/api/v1/public/analytics/pageview').send({ path: '' })).status,
    ).toBe(400);
  });

  it('marks page views from authenticated admins as previews and excludes them from reports', async () => {
    const path = `/projects/preview-${randomUUID().slice(0, 8)}`;
    const preview = await request(app)
      .post('/api/v1/public/analytics/pageview')
      .set('X-Admin-Preview', '1')
      .set(bearer(editor.token))
      .send({ path, title: 'Preview' });
    expect(preview.status).toBe(202);
    expect(preview.body.tracked).toBe(true);

    const row = await prisma.pageView.findFirst({ where: { path } });
    expect(row!.isAdminPreview).toBe(true);

    const overview = await request(app).get('/api/v1/admin/analytics/overview?days=7').set(bearer(editor.token));
    expect(overview.status).toBe(403); // editors cannot view analytics

    const admin = await loginAs(app, { role: 'ADMIN' });
    const report = await request(app).get('/api/v1/admin/analytics/overview?days=7').set(bearer(admin.token));
    expect(report.status).toBe(200);
    expect(report.body.topPages.map((p: { path: string }) => p.path)).not.toContain(path);
    expect(report.body.totals.pageViews).toBeGreaterThanOrEqual(0);
  });

  it('aggregates real page views and downloads into the analytics overview', async () => {
    const admin = await loginAs(app, { role: 'ADMIN' });
    const before = await request(app).get('/api/v1/admin/analytics/overview?days=7').set(bearer(admin.token));
    expect(before.status).toBe(200);
    expect(before.body.timeseries).toHaveLength(7);
    expect(before.body.range.days).toBe(7);

    const path = `/blog/metrics-${randomUUID().slice(0, 8)}`;
    await request(app).post('/api/v1/public/analytics/pageview').send({ path, title: 'Metrics' });
    await request(app)
      .post('/api/v1/public/analytics/pageview')
      .set('Referer', 'https://news.ycombinator.com/item?id=1')
      .send({ path, title: 'Metrics', locale: 'ru' });

    const after = await request(app).get('/api/v1/admin/analytics/overview?days=7').set(bearer(admin.token));
    expect(after.body.totals.pageViews).toBe(before.body.totals.pageViews + 2);
    expect(after.body.topPages.map((p: { path: string }) => p.path)).toContain(path);
    expect(after.body.referrers.map((r: { host: string }) => r.host)).toContain('news.ycombinator.com');

    const sum = after.body.timeseries.reduce((acc: number, d: { views: number }) => acc + d.views, 0);
    expect(sum).toBe(after.body.totals.pageViews);
    expect(after.body.totals).toHaveProperty('prevPageViews');
    expect(after.body.totals).toHaveProperty('prevDownloads');
    expect(Array.isArray(after.body.devices)).toBe(true);
    expect(Array.isArray(after.body.browsers)).toBe(true);
    expect(Array.isArray(after.body.recentDownloads)).toBe(true);
    expect(after.body.downloadTimeseries).toHaveLength(7);

    expect((await request(app).get('/api/v1/admin/analytics/overview?days=999').set(bearer(admin.token))).status).toBe(400);
  });
});
