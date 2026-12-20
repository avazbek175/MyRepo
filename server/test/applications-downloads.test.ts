import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import {
  bearer,
  buildApplicationInput,
  cleanupTestAdmins,
  loginAs,
  type TestSession,
} from './helpers.js';

const app = createApp();
let session: TestSession;

beforeAll(async () => {
  session = await loginAs(app, { role: 'SUPER_ADMIN' });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

afterAll(async () => {
  await prisma.application.deleteMany({ where: { slug: { startsWith: 'test-app-' } } });
  await cleanupTestAdmins();
});

async function createTestApplication(slug?: string) {
  const input = buildApplicationInput(slug ? { slug } : {});
  const res = await request(app).post('/api/v1/admin/applications').set(bearer(session.token)).send(input);
  expect(res.status).toBe(201);
  return res.body;
}

async function addSource(appId: string, overrides: Record<string, unknown> = {}) {
  const res = await request(app)
    .post(`/api/v1/admin/applications/${appId}/sources`)
    .set(bearer(session.token))
    .send({
      label: 'Direct mirror',
      provider: 'CUSTOM_URL',
      url: 'https://cdn.example.com/releases/setup-1.0.0.exe',
      platform: 'WINDOWS',
      versionId: null,
      isActive: true,
      isPrimary: false,
      fileSizeBytes: 1024,
      sortOrder: 0,
      ...overrides,
    });
  return res;
}

describe('admin: application lifecycle', () => {
  it('validates required fields (platforms, slug, URLs)', async () => {
    const res = await request(app)
      .post('/api/v1/admin/applications')
      .set(bearer(session.token))
      .send(buildApplicationInput({ platforms: [], slug: 'Bad Slug', githubUrl: 'ftp://nope' }));
    expect(res.status).toBe(400);
    const fields = res.body.error.details.fieldErrors;
    expect(fields).toHaveProperty('platforms');
    expect(fields).toHaveProperty('slug');
    expect(fields).toHaveProperty('githubUrl');
  });

  it('creates an application with an initial latest version and publishes it', async () => {
    const input = buildApplicationInput({ published: false });
    const created = await request(app).post('/api/v1/admin/applications').set(bearer(session.token)).send(input);
    expect(created.status).toBe(201);
    expect(created.body.versions).toHaveLength(1);
    expect(created.body.versions[0]).toMatchObject({ version: '1.0.0', isLatest: true });
    expect(created.body.published).toBe(false);
    expect(created.body.publishedAt).toBeNull();
    expect(created.body.platforms).toEqual(['WINDOWS', 'ANDROID']);
    expect(created.body.downloadSources).toEqual([]);

    const duplicate = await request(app).post('/api/v1/admin/applications').set(bearer(session.token)).send(input);
    expect(duplicate.status).toBe(409);

    const published = await request(app)
      .put(`/api/v1/admin/applications/${created.body.id}`)
      .set(bearer(session.token))
      .send({ published: true, featured: true });
    expect(published.status).toBe(200);
    expect(published.body.published).toBe(true);
    expect(published.body.publishedAt).not.toBeNull();

    const fetched = await request(app).get(`/api/v1/admin/applications/${created.body.id}`).set(bearer(session.token));
    expect(fetched.status).toBe(200);
    expect(fetched.body.featured).toBe(true);

    // Soft delete → trashed list → restore.
    expect((await request(app).delete(`/api/v1/admin/applications/${created.body.id}`).set(bearer(session.token))).status).toBe(200);
    const publicAfterDelete = await request(app).get(`/api/v1/public/applications/${input.slug}`);
    expect(publicAfterDelete.status).toBe(404);
    const trash = await request(app)
      .get(`/api/v1/admin/applications?status=trashed&search=${encodeURIComponent(input.slug)}`)
      .set(bearer(session.token));
    expect(trash.body.items.map((a: { id: string }) => a.id)).toContain(created.body.id);
    const restored = await request(app)
      .post(`/api/v1/admin/applications/${created.body.id}/restore`)
      .set(bearer(session.token));
    expect(restored.status).toBe(200);
    expect(restored.body.deletedAt).toBeNull();

    await prisma.application.delete({ where: { id: created.body.id } });
  });

  it('manages versions and keeps latestVersion in sync', async () => {
    const application = await createTestApplication();

    const v2 = await request(app)
      .post(`/api/v1/admin/applications/${application.id}/versions`)
      .set(bearer(session.token))
      .send({ version: '1.1.0', releaseNotes: 'New stuff', releaseDate: '2026-02-01', fileSizeBytes: 2048, isLatest: true });
    expect(v2.status).toBe(201);
    expect(v2.body.isLatest).toBe(true);

    const afterV2 = await request(app).get(`/api/v1/admin/applications/${application.id}`).set(bearer(session.token));
    expect(afterV2.body.latestVersion).toBe('1.1.0');
    const flags = afterV2.body.versions.map((v: { version: string; isLatest: boolean }) => [v.version, v.isLatest]);
    expect(flags).toEqual([
      ['1.1.0', true],
      ['1.0.0', false],
    ]);

    const dupVersion = await request(app)
      .post(`/api/v1/admin/applications/${application.id}/versions`)
      .set(bearer(session.token))
      .send({ version: '1.1.0' });
    expect(dupVersion.status).toBe(409);

    const old = afterV2.body.versions.find((v: { version: string }) => v.version === '1.0.0');
    const renamed = await request(app)
      .put(`/api/v1/admin/applications/${application.id}/versions/${old.id}`)
      .set(bearer(session.token))
      .send({ version: '1.0.1', releaseNotes: 'Patched' });
    expect(renamed.status).toBe(200);
    expect(renamed.body.version).toBe('1.0.1');

    // Deleting the latest version falls back to the next newest.
    await request(app).delete(`/api/v1/admin/applications/${application.id}/versions/${v2.body.id}`).set(bearer(session.token));
    const afterDelete = await request(app).get(`/api/v1/admin/applications/${application.id}`).set(bearer(session.token));
    expect(afterDelete.body.latestVersion).toBe('1.0.1');
    expect(afterDelete.body.versions).toHaveLength(1);
    expect(afterDelete.body.versions[0].isLatest).toBe(true);
  });

  it('manages download sources, validates provider URLs, enforces primary-per-platform and reorders', async () => {
    const application = await createTestApplication();
    const versionId = application.versions[0].id;

    const invalid = await addSource(application.id, { provider: 'GOOGLE_DRIVE', url: 'https://example.com/not-drive' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.details.fieldErrors).toHaveProperty('url');

    const invalidGithub = await addSource(application.id, { provider: 'GITHUB_RELEASES', url: 'https://example.com/owner/repo' });
    expect(invalidGithub.status).toBe(400);

    const first = await addSource(application.id, { label: 'Mirror A', isPrimary: true, versionId, sortOrder: 0 });
    expect(first.status).toBe(201);
    expect(first.body.isPrimary).toBe(true);

    const second = await addSource(application.id, {
      label: 'Mirror B',
      url: 'https://mirror.example.org/files/app.zip',
      isPrimary: true,
      sortOrder: 1,
      versionId,
    });
    expect(second.status).toBe(201);

    const listed = await request(app).get(`/api/v1/admin/applications/${application.id}/sources`).set(bearer(session.token));
    expect(listed.body.items).toHaveLength(2);
    const primary = listed.body.items.filter((s: { platform: string; isPrimary: boolean }) => s.platform === 'WINDOWS' && s.isPrimary);
    expect(primary).toHaveLength(1);
    expect(primary[0].id).toBe(second.body.id);

    // A different platform may have its own primary.
    const linux = await addSource(application.id, {
      label: 'Linux build',
      url: 'https://cdn.example.com/releases/app-1.0.0.AppImage',
      platform: 'LINUX',
      isPrimary: true,
      sortOrder: 2,
    });
    expect(linux.status).toBe(201);
    expect(linux.body.isPrimary).toBe(true);

    const updated = await request(app)
      .put(`/api/v1/admin/applications/${application.id}/sources/${second.body.id}`)
      .set(bearer(session.token))
      .send({
        label: 'Mirror B renamed',
        provider: 'CUSTOM_URL',
        url: 'https://mirror.example.org/files/app-v2.zip',
        platform: 'WINDOWS',
        versionId,
        isActive: true,
        isPrimary: false,
        fileSizeBytes: null,
        sortOrder: 5,
      });
    expect(updated.status).toBe(200);
    expect(updated.body.label).toBe('Mirror B renamed');
    expect(updated.body.lastCheckedAt).toBeNull();

    const reordered = await request(app)
      .put(`/api/v1/admin/applications/${application.id}/sources/reorder`)
      .set(bearer(session.token))
      .send({ items: [{ id: second.body.id, sortOrder: 0 }, { id: first.body.id, sortOrder: 1 }] });
    expect(reordered.status).toBe(200);
    const afterReorder = await request(app).get(`/api/v1/admin/applications/${application.id}/sources`).set(bearer(session.token));
    expect(afterReorder.body.items[0].id).toBe(second.body.id);

    // A version from another application is rejected.
    const otherApp = await createTestApplication();
    const crossVersion = await addSource(application.id, {
      label: 'Wrong version',
      url: 'https://cdn.example.com/x.zip',
      versionId: otherApp.versions[0].id,
    });
    expect(crossVersion.status).toBe(409);

    // Delete
    expect((await request(app).delete(`/api/v1/admin/applications/${application.id}/sources/${linux.body.id}`).set(bearer(session.token))).status).toBe(200);
    expect((await request(app).get(`/api/v1/admin/applications/${application.id}/sources`).set(bearer(session.token))).body.items).toHaveLength(2);
  });

  it('checks source health without pretending unknown states are OK', async () => {
    const application = await createTestApplication();
    const source = (await addSource(application.id, { url: 'https://cdn.example.com/check-me.zip' })).body;

    // Network failure → UNKNOWN
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('getaddrinfo ENOTFOUND'))));
    const unknown = await request(app)
      .post(`/api/v1/admin/applications/${application.id}/sources/${source.id}/check`)
      .set(bearer(session.token));
    expect(unknown.status).toBe(200);
    expect(unknown.body.status).toBe('UNKNOWN');
    expect(unknown.body.source.lastCheckStatus).toBe('UNKNOWN');

    // HTML landing page → UNKNOWN
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('<html>landing</html>', { status: 200, headers: { 'content-type': 'text/html' } })),
    );
    const html = await request(app)
      .post(`/api/v1/admin/applications/${application.id}/sources/${source.id}/check`)
      .set(bearer(session.token));
    expect(html.body.status).toBe('UNKNOWN');

    // Real file response → OK
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('binary', { status: 200, headers: { 'content-type': 'application/octet-stream' } })),
    );
    const ok = await request(app)
      .post(`/api/v1/admin/applications/${application.id}/sources/${source.id}/check`)
      .set(bearer(session.token));
    expect(ok.body.status).toBe('OK');
    expect(ok.body.source.lastCheckedAt).not.toBeNull();

    // 404 → ERROR
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 404 })));
    const missing = await request(app)
      .post(`/api/v1/admin/applications/${application.id}/sources/${source.id}/check`)
      .set(bearer(session.token));
    expect(missing.body.status).toBe('ERROR');

    // Google Drive unreachable → UNKNOWN, private/HTML page → ERROR
    const drive = (
      await addSource(application.id, {
        label: 'Drive mirror',
        provider: 'GOOGLE_DRIVE',
        url: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view?usp=sharing',
      })
    ).body;
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('network down'))));
    const driveUnknown = await request(app)
      .post(`/api/v1/admin/applications/${application.id}/sources/${drive.id}/check`)
      .set(bearer(session.token));
    expect(driveUnknown.body.status).toBe('UNKNOWN');

    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>Request access</html>', { status: 200, headers: { 'content-type': 'text/html' } })));
    const drivePrivate = await request(app)
      .post(`/api/v1/admin/applications/${application.id}/sources/${drive.id}/check`)
      .set(bearer(session.token));
    expect(drivePrivate.body.status).toBe('ERROR');
    expect(drivePrivate.body.message).toContain('not shared publicly');
  });

  it('R2 health checks report an error when R2 is not configured', async () => {
    const application = await createTestApplication();
    const r2 = await addSource(application.id, { label: 'R2 build', provider: 'R2', url: 'apps/test/setup.exe' });
    expect(r2.status).toBe(201);
    const checked = await request(app)
      .post(`/api/v1/admin/applications/${application.id}/sources/${r2.body.id}/check`)
      .set(bearer(session.token));
    expect(checked.status).toBe(200);
    expect(checked.body.status).toBe('ERROR');
    expect(checked.body.message).toContain('R2');
  });
});

describe('public: download resolution and analytics', () => {
  it('resolves a download, records it once (dedupe within 10s) and hides raw source URLs publicly', async () => {
    const application = await createTestApplication();
    const source = (await addSource(application.id, { isPrimary: true })).body;

    const publicDetail = await request(app).get(`/api/v1/public/applications/${application.slug}`);
    expect(publicDetail.status).toBe(200);
    expect(publicDetail.body.downloadSources).toHaveLength(1);
    expect(publicDetail.body.downloadSources[0]).toMatchObject({ id: source.id, provider: 'CUSTOM_URL', platform: 'WINDOWS' });
    expect(publicDetail.body.downloadSources[0]).not.toHaveProperty('url');
    expect(JSON.stringify(publicDetail.body)).not.toContain('cdn.example.com');

    const before = await prisma.application.findUnique({ where: { id: application.id } });
    expect(before!.downloadsCount).toBe(0);

    const first = await request(app)
      .get(`/api/v1/public/applications/${application.slug}/download/${source.id}`)
      .set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36')
      .set('Referer', 'http://localhost:5173/applications');
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({
      url: 'https://cdn.example.com/releases/setup-1.0.0.exe',
      provider: 'CUSTOM_URL',
      recorded: true,
      duplicate: false,
      preview: false,
    });
    expect(first.headers['cache-control']).toBe('no-store');

    const afterFirst = await prisma.application.findUnique({ where: { id: application.id } });
    expect(afterFirst!.downloadsCount).toBe(1);
    const events = await prisma.downloadEvent.findMany({ where: { applicationId: application.id } });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ isAdminPreview: false, provider: 'CUSTOM_URL', platform: 'WINDOWS', deviceType: 'desktop' });
    expect(events[0]!.ipHash).not.toBeNull();
    expect(events[0]!.visitorHash).not.toBeNull();

    // Second click within 10 seconds is de-duplicated.
    const second = await request(app).get(`/api/v1/public/applications/${application.slug}/download/${source.id}`);
    expect(second.status).toBe(200);
    expect(second.body).toMatchObject({ recorded: false, duplicate: true });
    expect((await prisma.application.findUnique({ where: { id: application.id } }))!.downloadsCount).toBe(1);
  });

  it('never increments public download counters for authenticated admin previews', async () => {
    const application = await createTestApplication();
    const source = (await addSource(application.id, { isPrimary: true })).body;

    const preview = await request(app)
      .get(`/api/v1/public/applications/${application.slug}/download/${source.id}?preview=1`)
      .set(bearer(session.token));
    expect(preview.status).toBe(200);
    expect(preview.body).toMatchObject({ recorded: false, preview: true, url: source.url });

    const afterPreview = await prisma.application.findUnique({ where: { id: application.id } });
    expect(afterPreview!.downloadsCount).toBe(0);
    const events = await prisma.downloadEvent.findMany({ where: { applicationId: application.id } });
    expect(events).toHaveLength(1);
    expect(events[0]!.isAdminPreview).toBe(true);

    // Without an admin token the preview flag is ignored and the click counts.
    const anonymous = await request(app).get(
      `/api/v1/public/applications/${application.slug}/download/${source.id}?preview=1`,
    );
    expect(anonymous.status).toBe(200);
    expect(anonymous.body.preview).toBe(false);
    expect(anonymous.body.recorded).toBe(true);
    expect((await prisma.application.findUnique({ where: { id: application.id } }))!.downloadsCount).toBe(1);
  });

  it('rejects unknown applications, inactive sources and malformed ids', async () => {
    const application = await createTestApplication();
    const inactive = (await addSource(application.id, { isActive: false })).body;

    expect((await request(app).get(`/api/v1/public/applications/does-not-exist/download/${inactive.id}`)).status).toBe(404);
    expect((await request(app).get(`/api/v1/public/applications/${application.slug}/download/${inactive.id}`)).status).toBe(404);
    expect((await request(app).get(`/api/v1/public/applications/${application.slug}/download/not-a-uuid`)).status).toBe(400);

    const publicDetail = await request(app).get(`/api/v1/public/applications/${application.slug}`);
    expect(publicDetail.body.downloadSources).toHaveLength(0);
  });

  it('resolves Google Drive links to direct downloads and normalizes Dropbox links', async () => {
    const application = await createTestApplication();
    const fileId = '1AbCdEfGhIjKlMnOpQrStUvWxYz';
    const drive = (
      await addSource(application.id, {
        label: 'Drive',
        provider: 'GOOGLE_DRIVE',
        url: `https://drive.google.com/file/d/${fileId}/view?usp=sharing`,
      })
    ).body;
    const dropbox = (
      await addSource(application.id, {
        label: 'Dropbox',
        provider: 'DROPBOX',
        url: 'https://www.dropbox.com/s/abc123/app.zip?dl=0',
        platform: 'MACOS',
      })
    ).body;

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('binary', { status: 200, headers: { 'content-type': 'application/octet-stream' } })),
    );
    const driveResolve = await request(app).get(`/api/v1/public/applications/${application.slug}/download/${drive.id}`);
    expect(driveResolve.status).toBe(200);
    expect(driveResolve.body.url).toBe(`https://drive.google.com/uc?export=download&id=${fileId}`);

    const dropboxResolve = await request(app).get(`/api/v1/public/applications/${application.slug}/download/${dropbox.id}`);
    expect(dropboxResolve.status).toBe(200);
    expect(dropboxResolve.body.url).toBe('https://www.dropbox.com/s/abc123/app.zip?dl=1');
  });

  it('reports Google Drive quota/permission pages as errors instead of redirecting to HTML', async () => {
    const application = await createTestApplication();
    const drive = (
      await addSource(application.id, {
        label: 'Drive private',
        provider: 'GOOGLE_DRIVE',
        url: 'https://drive.google.com/file/d/1PrivateFileId1234567890/view',
      })
    ).body;

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('<html>You need permission to access this item</html>', { status: 200, headers: { 'content-type': 'text/html' } })),
    );
    const res = await request(app).get(`/api/v1/public/applications/${application.slug}/download/${drive.id}`);
    expect(res.status).toBe(422);
    expect(res.body.error.message).toContain('not shared publicly');

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('<html>Too many users have viewed or downloaded this file recently</html>', { status: 200, headers: { 'content-type': 'text/html' } })),
    );
    const quota = await request(app).get(`/api/v1/public/applications/${application.slug}/download/${drive.id}`);
    expect(quota.status).toBe(422);
    expect(quota.body.error.message).toContain('quota');
    expect((await prisma.application.findUnique({ where: { id: application.id } }))!.downloadsCount).toBe(0);
  });

  it('refuses R2 sources when R2 is not configured and handles network failure gracefully', async () => {
    const application = await createTestApplication();
    const r2 = (await addSource(application.id, { label: 'R2', provider: 'R2', url: 'apps/test/setup.exe' })).body;
    const r2Res = await request(app).get(`/api/v1/public/applications/${application.slug}/download/${r2.id}`);
    expect(r2Res.status).toBe(422);

    const drive = (
      await addSource(application.id, {
        label: 'Drive offline',
        provider: 'GOOGLE_DRIVE',
        url: 'https://drive.google.com/file/d/1OfflineFileId1234567890/view',
      })
    ).body;
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('connect ETIMEDOUT'))));
    const res = await request(app).get(`/api/v1/public/applications/${application.slug}/download/${drive.id}`);
    expect(res.status).toBe(200);
    expect(res.body.url).toBe('https://drive.google.com/uc?export=download&id=1OfflineFileId1234567890');
  });
});
