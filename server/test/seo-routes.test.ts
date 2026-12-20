import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

const app = createApp();

describe('SEO routes served through the API handler', () => {
  it('GET /robots.txt returns 200 text/plain with the sitemap reference', async () => {
    const res = await request(app).get('/robots.txt');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/^text\/plain/);
    expect(res.text).toContain('User-agent: *');
    expect(res.text).toContain('Disallow: /admin');
    expect(res.text).toMatch(/Sitemap: https?:\/\/.+\/sitemap\.xml/);
  });

  it('GET /sitemap.xml returns 200 application/xml with a valid urlset', async () => {
    const res = await request(app).get('/sitemap.xml');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/^application\/xml/);
    expect(res.text).toContain('<urlset');
    expect(res.text).toContain('<loc>');
    // URLs come from CLIENT_ORIGIN, never from a hardcoded production domain.
    expect(res.text).toContain('http://localhost:5173');
  });
});
