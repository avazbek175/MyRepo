import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';
import { bearer, cleanupTestAdmins, loginAs, MINIMAL_PDF, PNG_1X1, type TestSession } from './helpers.js';

const app = createApp();
let session: TestSession;
const createdMediaIds: string[] = [];
const createdProjectIds: string[] = [];

beforeAll(async () => {
  session = await loginAs(app, { role: 'SUPER_ADMIN' });
});

afterAll(async () => {
  await prisma.project.deleteMany({ where: { id: { in: createdProjectIds } } });
  await prisma.mediaFile.deleteMany({ where: { id: { in: createdMediaIds } } });
  await cleanupTestAdmins();
});

async function upload(file: Buffer, filename: string, contentType: string, fields: Record<string, string> = {}) {
  let req = request(app).post('/api/v1/admin/media').set(bearer(session.token));
  for (const [key, value] of Object.entries(fields)) req = req.field(key, value);
  const res = await req.attach('file', file, { filename, contentType });
  if (res.status === 201) createdMediaIds.push(res.body.id);
  return res;
}

describe('media library', () => {
  it('uploads a valid PNG, reads dimensions and serves it from the storage driver', async () => {
    const folder = `test-folder-${randomUUID().slice(0, 6)}`;
    const res = await upload(PNG_1X1, 'pixel.png', 'image/png', { altText: 'A pixel', title: 'Pixel', folder });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      originalName: 'pixel.png',
      mimeType: 'image/png',
      size: PNG_1X1.length,
      width: 1,
      height: 1,
      storageProvider: 'LOCAL',
      altText: 'A pixel',
      title: 'Pixel',
      folder,
    });
    expect(res.body.url).toBe(`/api/v1/media/${res.body.id}/raw`);

    const stored = await prisma.mediaFile.findUnique({ where: { id: res.body.id } });
    expect(stored).not.toBeNull();
    expect(fs.existsSync(path.join(env.localUploadDir, stored!.storageKey))).toBe(true);

    const raw = await request(app).get(`/api/v1/media/${res.body.id}/raw`).buffer().parse((r, cb) => {
      const chunks: Buffer[] = [];
      r.on('data', (c: Buffer) => chunks.push(c));
      r.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    expect(raw.status).toBe(200);
    expect(raw.headers['content-type']).toContain('image/png');
    expect(raw.headers['content-disposition']).toContain('inline');
    expect(raw.headers['x-content-type-options']).toBe('nosniff');
    expect(Buffer.compare(raw.body as Buffer, PNG_1X1)).toBe(0);
  });

  it('accepts a text file and serves non-media as an attachment', async () => {
    const res = await upload(Buffer.from('hello notes\nsecond line\n', 'utf8'), 'notes.txt', 'text/plain');
    expect(res.status).toBe(201);
    expect(res.body.mimeType).toBe('text/plain');
    const raw = await request(app).get(`/api/v1/media/${res.body.id}/raw`).buffer().parse((r, cb) => {
      const chunks: Buffer[] = [];
      r.on('data', (c: Buffer) => chunks.push(c));
      r.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    expect(raw.status).toBe(200);
    expect(raw.headers['content-disposition']).toContain('attachment');
    expect((raw.body as Buffer).toString('utf8')).toContain('hello notes');
  });

  it('accepts PDFs and returns 404 for unknown media', async () => {
    const pdf = await upload(MINIMAL_PDF, 'document.pdf', 'application/pdf');
    expect(pdf.status).toBe(201);
    expect(pdf.body.mimeType).toBe('application/pdf');
    expect((await request(app).get(`/api/v1/media/${randomUUID()}/raw`)).status).toBe(404);
    expect((await request(app).get('/api/v1/media/not-a-uuid/raw')).status).toBe(400);
  });

  it('rejects dangerous, disguised and mismatched files', async () => {
    const svg = await upload(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 'x.svg', 'image/svg+xml');
    expect(svg.status).toBe(400);

    const exe = await upload(Buffer.from('MZ\x90\x00\x03\x00\x00\x00This is an executable'), 'payload.exe', 'application/octet-stream');
    expect(exe.status).toBe(400);

    const disguised = await upload(Buffer.from('MZ\x90\x00\x03\x00\x00\x00This is an executable'), 'photo.png', 'image/png');
    expect(disguised.status).toBe(400);
    expect(disguised.body.error.message).toMatch(/does not match|verify/i);

    const mismatched = await upload(PNG_1X1, 'photo.jpg', 'image/jpeg');
    expect(mismatched.status).toBe(400);

    const html = await upload(Buffer.from('<html><script>alert(1)</script></html>'), 'page.html', 'text/html');
    expect(html.status).toBe(400);

    const empty = await upload(Buffer.alloc(0), 'empty.txt', 'text/plain');
    expect(empty.status).toBe(400);

    const binaryAsText = await upload(Buffer.from([0x00, 0x01, 0x02, 0x03, 0x00]), 'fake.txt', 'text/plain');
    expect(binaryAsText.status).toBe(400);
  });

  it('requires a file and rejects oversized files', async () => {
    const noFile = await request(app).post('/api/v1/admin/media').set(bearer(session.token)).field('folder', 'x');
    expect(noFile.status).toBe(400);

    const big = Buffer.concat([PNG_1X1, Buffer.alloc(11 * 1024 * 1024)]);
    const tooBig = await upload(big, 'big.png', 'image/png');
    expect(tooBig.status).toBe(400);
    expect(tooBig.body.error.message).toMatch(/too large|Maximum/i);
  });

  it('lists, filters, searches and updates media metadata', async () => {
    const folder = `list-folder-${randomUUID().slice(0, 6)}`;
    const marker = `marker-${randomUUID().slice(0, 8)}`;
    const uploaded = await upload(PNG_1X1, `${marker}.png`, 'image/png', { folder });
    expect(uploaded.status).toBe(201);

    const list = await request(app)
      .get(`/api/v1/admin/media?search=${marker}&kind=image&folder=${folder}`)
      .set(bearer(session.token));
    expect(list.status).toBe(200);
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0].id).toBe(uploaded.body.id);
    expect(list.body.folders).toContain(folder);
    expect(list.body.storage).toMatchObject({ driver: 'local', r2Configured: false });
    expect(list.body.usage.totalFiles).toBeGreaterThanOrEqual(1);

    const documents = await request(app)
      .get(`/api/v1/admin/media?search=${marker}&kind=document`)
      .set(bearer(session.token));
    expect(documents.body.items).toHaveLength(0);

    const patched = await request(app)
      .patch(`/api/v1/admin/media/${uploaded.body.id}`)
      .set(bearer(session.token))
      .send({ altText: 'Updated alt', title: 'Updated title' });
    expect(patched.status).toBe(200);
    expect(patched.body.altText).toBe('Updated alt');
  });

  it('refuses to delete media that is still referenced unless forced, then removes the stored object', async () => {
    const uploaded = await upload(PNG_1X1, 'in-use.png', 'image/png');
    expect(uploaded.status).toBe(201);
    const media = await prisma.mediaFile.findUnique({ where: { id: uploaded.body.id } });

    const project = await prisma.project.create({
      data: {
        slug: `media-usage-${randomUUID().slice(0, 8)}`,
        title: 'Media usage project',
        shortDescription: 'Project that references a media file for deletion tests.',
        description: 'Project that references a media file for deletion tests.',
        coverImageUrl: uploaded.body.url,
      },
    });
    createdProjectIds.push(project.id);

    const blocked = await request(app).delete(`/api/v1/admin/media/${uploaded.body.id}`).set(bearer(session.token));
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.details.usages.join(' ')).toContain('projects');
    expect(await prisma.mediaFile.findUnique({ where: { id: uploaded.body.id } })).not.toBeNull();

    const forced = await request(app)
      .delete(`/api/v1/admin/media/${uploaded.body.id}?force=true`)
      .set(bearer(session.token));
    expect(forced.status).toBe(200);
    expect(await prisma.mediaFile.findUnique({ where: { id: uploaded.body.id } })).toBeNull();
    expect(fs.existsSync(path.join(env.localUploadDir, media!.storageKey))).toBe(false);
    createdMediaIds.splice(createdMediaIds.indexOf(uploaded.body.id), 1);
    expect((await request(app).get(`/api/v1/media/${uploaded.body.id}/raw`)).status).toBe(404);
  });

  it('requires authentication for uploads and the media permission for deletes', async () => {
    const anon = await request(app).post('/api/v1/admin/media').attach('file', PNG_1X1, { filename: 'a.png', contentType: 'image/png' });
    expect(anon.status).toBe(401);

    const anyMedia = await prisma.mediaFile.findFirst({ select: { id: true } });
    if (anyMedia) {
      const anonDelete = await request(app).delete(`/api/v1/admin/media/${anyMedia.id}`);
      expect(anonDelete.status).toBe(401);
    }
  });
});
