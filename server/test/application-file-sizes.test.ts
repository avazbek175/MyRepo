import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { bearer, buildApplicationInput, cleanupTestAdmins, loginAs, type TestSession } from './helpers.js';

const app = createApp();
const GB = 1024 ** 3;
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

describe('application file-size metadata above 2 GB', () => {
  it('accepts and persists 2, 5, 10 and 100 GB for the main file', async () => {
    for (const gb of [2, 5, 10, 100]) {
      const created = await createApplication({ fileSizeBytes: gb * GB });
      expect(created.fileSizeBytes).toBe(gb * GB);

      const stored = await prisma.application.findUnique({ where: { id: created.id }, select: { fileSizeBytes: true } });
      expect(stored?.fileSizeBytes).toBe(BigInt(gb * GB));

      const pub = await request(app).get(`/api/v1/public/applications/${created.slug}`);
      expect(pub.status).toBe(200);
      expect(pub.body.fileSizeBytes).toBe(gb * GB);
      expect(() => JSON.stringify(pub.body)).not.toThrow();
    }
  });

  it('accepts large sizes for versions and mirrors and returns JSON-safe numbers', async () => {
    const created = await createApplication();

    const version = await request(app)
      .post(`/api/v1/admin/applications/${created.id}/versions`)
      .set(bearer(session.token))
      .send({ version: '2.0.0', fileSizeBytes: 10 * GB, isLatest: false });
    expect(version.status).toBe(201);
    expect(version.body.fileSizeBytes).toBe(10 * GB);
    expect(() => JSON.stringify(version.body)).not.toThrow();

    const sizes = [5 * GB, 10 * GB, 100 * GB];
    for (const [i, size] of sizes.entries()) {
      const source = await request(app)
        .post(`/api/v1/admin/applications/${created.id}/sources`)
        .set(bearer(session.token))
        .send({
          label: `Mirror ${i}`,
          provider: 'CUSTOM_URL',
          url: `https://cdn.example.com/file-${i}.exe`,
          platform: 'WINDOWS',
          versionId: null,
          isActive: true,
          isPrimary: i === 0,
          fileSizeBytes: size,
          sortOrder: i,
        });
      expect(source.status).toBe(201);
      expect(source.body.fileSizeBytes).toBe(size);
      expect(() => JSON.stringify(source.body)).not.toThrow();
    }

    const versions = await request(app).get(`/api/v1/admin/applications/${created.id}/versions`).set(bearer(session.token));
    expect(versions.body.items.find((v: { version: string }) => v.version === '2.0.0').fileSizeBytes).toBe(10 * GB);
    expect(() => JSON.stringify(versions.body)).not.toThrow();

    const sources = await request(app).get(`/api/v1/admin/applications/${created.id}/sources`).set(bearer(session.token));
    expect(sources.body.items.map((s: { fileSizeBytes: number }) => s.fileSizeBytes)).toEqual(sizes);
    expect(() => JSON.stringify(sources.body)).not.toThrow();

    const pub = await request(app).get(`/api/v1/public/applications/${created.slug}`);
    expect(pub.body.downloadSources.map((s: { fileSizeBytes: number }) => s.fileSizeBytes)).toEqual(sizes);
    expect(pub.body.versions.find((v: { version: string }) => v.version === '2.0.0').fileSizeBytes).toBe(10 * GB);
  });

  it('rejects values above 100 GB and negative values', async () => {
    for (const bad of [100 * GB + 1, 101 * GB, -1]) {
      const res = await request(app)
        .post('/api/v1/admin/applications')
        .set(bearer(session.token))
        .send(buildApplicationInput({ fileSizeBytes: bad }));
      expect(res.status).toBe(400);
      expect(res.body.error.details.fieldErrors).toHaveProperty('fileSizeBytes');
    }
  });

  it('preserves an existing 2 GB record when other fields are edited', async () => {
    const created = await createApplication({ fileSizeBytes: 2 * GB });
    const updated = await request(app)
      .put(`/api/v1/admin/applications/${created.id}`)
      .set(bearer(session.token))
      .send({ name: 'Renamed only' });
    expect(updated.status).toBe(200);
    expect(updated.body.fileSizeBytes).toBe(2 * GB);
  });
});
