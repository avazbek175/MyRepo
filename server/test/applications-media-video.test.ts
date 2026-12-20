import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { bearer, buildApplicationInput, cleanupTestAdmins, loginAs, type TestSession } from './helpers.js';

const app = createApp();
let session: TestSession;

beforeAll(async () => {
  session = await loginAs(app, { role: 'SUPER_ADMIN' });
});

afterAll(async () => {
  await prisma.application.deleteMany({ where: { slug: { startsWith: 'test-app-' } } });
  await cleanupTestAdmins();
});

async function createApplication(overrides: Record<string, unknown> = {}) {
  const res = await request(app)
    .post('/api/v1/admin/applications')
    .set(bearer(session.token))
    .send(buildApplicationInput(overrides));
  expect(res.status).toBe(201);
  return res.body;
}

async function publicDetail(slug: string) {
  return request(app).get(`/api/v1/public/applications/${slug}`);
}

describe('application screenshots, installation video and mirror sizes', () => {
  it('persists multiple screenshots in order and preserves a new order on edit', async () => {
    const shots = ['/api/v1/media/aaa/raw', 'https://cdn.example.com/b.png', '/api/v1/media/ccc/raw'];
    const created = await createApplication({ screenshots: shots });
    expect(created.screenshots).toEqual(shots);

    const first = await publicDetail(created.slug);
    expect(first.status).toBe(200);
    expect(first.body.screenshots).toEqual(shots);

    const reordered = [shots[2], shots[0], shots[1]];
    const update = await request(app)
      .put(`/api/v1/admin/applications/${created.id}`)
      .set(bearer(session.token))
      .send({ screenshots: reordered });
    expect(update.status).toBe(200);

    const second = await publicDetail(created.slug);
    expect(second.body.screenshots).toEqual(reordered);
  });

  it('accepts up to 30 screenshots and rejects more', async () => {
    const thirty = Array.from({ length: 30 }, (_, i) => `https://cdn.example.com/shot-${i}.png`);
    const ok = await createApplication({ screenshots: thirty });
    expect(ok.screenshots).toHaveLength(30);

    const tooMany = await request(app)
      .post('/api/v1/admin/applications')
      .set(bearer(session.token))
      .send(buildApplicationInput({ screenshots: [...thirty, 'https://cdn.example.com/extra.png'] }));
    expect(tooMany.status).toBe(400);
    expect(tooMany.body.error.details.fieldErrors).toHaveProperty('screenshots');
  });

  it('normalizes supported YouTube URLs and rejects unsafe ones', async () => {
    const id = 'dQw4w9WgXcQ';
    for (const input of [
      `https://www.youtube.com/watch?v=${id}&t=30`,
      `https://youtu.be/${id}?si=abc`,
      `https://www.youtube.com/embed/${id}`,
      `https://m.youtube.com/shorts/${id}`,
    ]) {
      const created = await createApplication({ installationVideoUrl: input });
      expect(created.installationVideoUrl).toBe(`https://www.youtube.com/watch?v=${id}`);
      const pub = await publicDetail(created.slug);
      expect(pub.body.installationVideoUrl).toBe(`https://www.youtube.com/watch?v=${id}`);
    }

    for (const bad of ['https://evil.example/embed/dQw4w9WgXcQ', 'javascript:alert(1)', 'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ']) {
      const res = await request(app)
        .post('/api/v1/admin/applications')
        .set(bearer(session.token))
        .send(buildApplicationInput({ installationVideoUrl: bad }));
      expect(res.status).toBe(400);
      expect(res.body.error.details.fieldErrors).toHaveProperty('installationVideoUrl');
    }
  });

  it('keeps each mirror file size independent and unchanged for other mirrors on edit', async () => {
    const created = await createApplication();
    const sizes = [512000, 4718592, 1610612736];
    const sourceIds: string[] = [];
    for (let i = 0; i < sizes.length; i += 1) {
      const res = await request(app)
        .post(`/api/v1/admin/applications/${created.id}/sources`)
        .set(bearer(session.token))
        .send({
          label: `Mirror ${i}`,
          provider: 'CUSTOM_URL',
          url: `https://cdn.example.com/setup-${i}.exe`,
          platform: 'WINDOWS',
          versionId: null,
          isActive: true,
          isPrimary: i === 0,
          fileSizeBytes: sizes[i],
          sortOrder: i,
        });
      expect(res.status).toBe(201);
      sourceIds.push(res.body.id);
    }

    const pub = await publicDetail(created.slug);
    const byLabel = Object.fromEntries(pub.body.downloadSources.map((s: { label: string; fileSizeBytes: number }) => [s.label, s.fileSizeBytes]));
    expect(byLabel).toEqual({ 'Mirror 0': 512000, 'Mirror 1': 4718592, 'Mirror 2': 1610612736 });

    // Editing one mirror must not touch the others.
    const edit = await request(app)
      .put(`/api/v1/admin/applications/${created.id}/sources/${sourceIds[1]}`)
      .set(bearer(session.token))
      .send({
        label: 'Mirror 1',
        provider: 'CUSTOM_URL',
        url: 'https://cdn.example.com/setup-1.exe',
        platform: 'WINDOWS',
        versionId: null,
        isActive: true,
        isPrimary: false,
        fileSizeBytes: 1048576,
        sortOrder: 1,
      });
    expect(edit.status).toBe(200);

    const after = await publicDetail(created.slug);
    const afterByLabel = Object.fromEntries(after.body.downloadSources.map((s: { label: string; fileSizeBytes: number }) => [s.label, s.fileSizeBytes]));
    expect(afterByLabel).toEqual({ 'Mirror 0': 512000, 'Mirror 1': 1048576, 'Mirror 2': 1610612736 });
  });

  it('stores version file sizes without reinterpreting them', async () => {
    const created = await createApplication();
    const version = await request(app)
      .post(`/api/v1/admin/applications/${created.id}/versions`)
      .set(bearer(session.token))
      .send({ version: '2.0.0', fileSizeBytes: 1610612736, isLatest: false, releaseNotes: 'Big release' });
    expect(version.status).toBe(201);
    expect(version.body.fileSizeBytes).toBe(1610612736);

    const versions = await request(app)
      .get(`/api/v1/admin/applications/${created.id}/versions`)
      .set(bearer(session.token));
    const stored = versions.body.items.find((v: { version: string }) => v.version === '2.0.0');
    expect(stored.fileSizeBytes).toBe(1610612736);
  });

  it('is backward compatible when no video or screenshots are configured', async () => {
    const created = await createApplication({ screenshots: [] });
    expect(created.installationVideoUrl).toBeNull();
    expect(created.screenshots).toEqual([]);

    const pub = await publicDetail(created.slug);
    expect(pub.body.installationVideoUrl).toBeNull();
    expect(pub.body.screenshots).toEqual([]);
    expect(pub.body.downloadSources).toEqual([]);
  });
});
