import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { TEST_SETUP_TOKEN } from './testEnv.js';
import {
  TEST_PASSWORD,
  bearer,
  cleanupTestAdmins,
  createAdmin,
  loginAs,
  uniqueEmail,
} from './helpers.js';

const app = createApp();

afterAll(async () => {
  await cleanupTestAdmins();
});

describe('auth: login, session rotation, logout', () => {
  it('logs in with valid credentials, sets an HttpOnly refresh cookie and issues an access token', async () => {
    const admin = await createAdmin({ role: 'ADMIN' });
    const res = await request(app).post('/api/v1/auth/login').send({ email: admin.email, password: TEST_PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTypeOf('string');
    expect(res.body.admin).toMatchObject({ id: admin.id, email: admin.email, role: 'ADMIN' });
    expect(res.body.admin.passwordHash).toBeUndefined();
    expect(res.body.refreshToken).toBeUndefined();

    const cookies = (res.headers['set-cookie'] ?? []) as unknown as string[];
    const refreshCookie = cookies.find((c) => c.startsWith('pv_refresh='));
    const csrfCookie = cookies.find((c) => c.startsWith('pv_csrf='));
    expect(refreshCookie).toContain('HttpOnly');
    expect(refreshCookie).toContain('SameSite=Strict');
    expect(refreshCookie).toContain('Path=/api/v1/auth');
    expect(csrfCookie).toBeDefined();
    expect(csrfCookie).not.toContain('HttpOnly');

    const me = await request(app).get('/api/v1/auth/me').set(bearer(res.body.accessToken));
    expect(me.status).toBe(200);
    expect(me.body.admin.email).toBe(admin.email);
  });

  it('rejects wrong passwords and unknown emails without leaking which was wrong', async () => {
    const admin = await createAdmin({ role: 'EDITOR' });
    const wrong = await request(app).post('/api/v1/auth/login').send({ email: admin.email, password: 'WrongPassw0rd!23' });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.message).toBe('Invalid email or password');

    const unknown = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: uniqueEmail('nobody'), password: 'WrongPassw0rd!23' });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error.message).toBe('Invalid email or password');

    const failedAudit = await prisma.adminAuditLog.findFirst({
      where: { adminId: admin.id, action: 'auth.login_failed' },
    });
    expect(failedAudit).not.toBeNull();
  });

  it('validates the login payload', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'not-an-email', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.fieldErrors).toHaveProperty('email');
    expect(res.body.error.details.fieldErrors).toHaveProperty('password');
  });

  it('blocks inactive accounts', async () => {
    const admin = await createAdmin({ role: 'EDITOR', isActive: false });
    const res = await request(app).post('/api/v1/auth/login').send({ email: admin.email, password: TEST_PASSWORD });
    expect(res.status).toBe(403);
  });

  it('requires the CSRF header for refresh and rotates the refresh token', async () => {
    const session = await loginAs(app, { role: 'EDITOR' });

    const noCsrf = await session.agent.post('/api/v1/auth/refresh');
    expect(noCsrf.status).toBe(403);
    expect(noCsrf.body.error.code).toBe('FORBIDDEN');

    const refreshed = await session.agent.post('/api/v1/auth/refresh').set('X-CSRF-Token', session.csrf);
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.accessToken).toBeTypeOf('string');
    expect(refreshed.body.accessToken).not.toBe(session.token);

    const me = await request(app).get('/api/v1/auth/me').set(bearer(refreshed.body.accessToken));
    expect(me.status).toBe(200);

    // The old access token belonged to the rotated (revoked) session.
    const oldAccess = await request(app).get('/api/v1/auth/me').set(bearer(session.token));
    expect(oldAccess.status).toBe(401);
  });

  it('detects refresh token reuse and revokes the whole session family', async () => {
    const session = await loginAs(app, { role: 'EDITOR' });
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: session.admin.email, password: TEST_PASSWORD });
    const cookies = (loginRes.headers['set-cookie'] ?? []) as unknown as string[];
    const refreshPair = cookies.find((c) => c.startsWith('pv_refresh='))!.split(';')[0]!;
    const csrfPair = cookies.find((c) => c.startsWith('pv_csrf='))!.split(';')[0]!;
    const csrf = decodeURIComponent(csrfPair.split('=')[1]!);

    const first = await request(app).post('/api/v1/auth/refresh').set('Cookie', [refreshPair, csrfPair]).set('X-CSRF-Token', csrf);
    expect(first.status).toBe(200);

    const replay = await request(app).post('/api/v1/auth/refresh').set('Cookie', [refreshPair, csrfPair]).set('X-CSRF-Token', csrf);
    expect(replay.status).toBe(401);

    // The legitimately issued token from the first refresh is now revoked too.
    const rotatedCookies = (first.headers['set-cookie'] ?? []) as unknown as string[];
    const rotatedRefresh = rotatedCookies.find((c) => c.startsWith('pv_refresh='))!.split(';')[0]!;
    const rotatedCsrf = rotatedCookies.find((c) => c.startsWith('pv_csrf='))!.split(';')[0]!;
    const afterReuse = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [rotatedRefresh, rotatedCsrf])
      .set('X-CSRF-Token', decodeURIComponent(rotatedCsrf.split('=')[1]!));
    expect(afterReuse.status).toBe(401);
  });

  it('logs out, clears cookies and revokes the session', async () => {
    const session = await loginAs(app, { role: 'EDITOR' });
    const noCsrf = await session.agent.post('/api/v1/auth/logout');
    expect(noCsrf.status).toBe(403);

    const out = await session.agent.post('/api/v1/auth/logout').set('X-CSRF-Token', session.csrf);
    expect(out.status).toBe(200);
    expect(out.body).toEqual({ ok: true });

    const afterLogout = await request(app).get('/api/v1/auth/me').set(bearer(session.token));
    expect(afterLogout.status).toBe(401);
  });

  it('rate limits repeated failed logins per IP + email', async () => {
    const email = uniqueEmail('ratelimit');
    let lastStatus = 0;
    for (let i = 0; i < 11; i += 1) {
      const res = await request(app).post('/api/v1/auth/login').send({ email, password: 'WrongPassw0rd!23' });
      lastStatus = res.status;
    }
    expect(lastStatus).toBe(429);
  });
});

describe('auth: profile, password and sessions', () => {
  it('updates the profile and refuses duplicate emails', async () => {
    const session = await loginAs(app, { role: 'ADMIN' });
    const other = await createAdmin({ role: 'EDITOR' });

    const updated = await request(app)
      .put('/api/v1/auth/me')
      .set(bearer(session.token))
      .send({ name: 'Renamed Admin', email: session.admin.email, avatarUrl: null });
    expect(updated.status).toBe(200);
    expect(updated.body.admin.name).toBe('Renamed Admin');

    const duplicate = await request(app)
      .put('/api/v1/auth/me')
      .set(bearer(session.token))
      .send({ name: 'Renamed Admin', email: other.email, avatarUrl: null });
    expect(duplicate.status).toBe(409);
  });

  it('rejects unsafe avatar URLs', async () => {
    const session = await loginAs(app, { role: 'EDITOR' });
    const res = await request(app)
      .put('/api/v1/auth/me')
      .set(bearer(session.token))
      .send({ name: 'X', email: session.admin.email, avatarUrl: 'javascript:alert(1)' });
    expect(res.status).toBe(400);
  });

  it('changes the password, revokes other sessions and allows login with the new password', async () => {
    const session = await loginAs(app, { role: 'ADMIN' });
    const otherSession = await loginAs(app, { admin: session.admin });

    const wrong = await request(app)
      .post('/api/v1/auth/me/password')
      .set(bearer(session.token))
      .send({ currentPassword: 'WrongPassw0rd!23', newPassword: 'NewPassw0rd!45', confirmPassword: 'NewPassw0rd!45' });
    expect(wrong.status).toBe(401);

    const mismatch = await request(app)
      .post('/api/v1/auth/me/password')
      .set(bearer(session.token))
      .send({ currentPassword: TEST_PASSWORD, newPassword: 'NewPassw0rd!45', confirmPassword: 'Different!45' });
    expect(mismatch.status).toBe(400);

    const changed = await request(app)
      .post('/api/v1/auth/me/password')
      .set(bearer(session.token))
      .send({ currentPassword: TEST_PASSWORD, newPassword: 'NewPassw0rd!45', confirmPassword: 'NewPassw0rd!45' });
    expect(changed.status).toBe(200);

    // Current session still works; the other session was revoked.
    expect((await request(app).get('/api/v1/auth/me').set(bearer(session.token))).status).toBe(200);
    expect((await request(app).get('/api/v1/auth/me').set(bearer(otherSession.token))).status).toBe(401);

    const oldLogin = await request(app).post('/api/v1/auth/login').send({ email: session.admin.email, password: TEST_PASSWORD });
    expect(oldLogin.status).toBe(401);
    const newLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: session.admin.email, password: 'NewPassw0rd!45' });
    expect(newLogin.status).toBe(200);
  });

  it('lists and revokes sessions', async () => {
    const first = await loginAs(app, { role: 'ADMIN' });
    const second = await loginAs(app, { admin: first.admin });

    const list = await request(app).get('/api/v1/auth/me/sessions').set(bearer(second.token));
    expect(list.status).toBe(200);
    expect(list.body.items.length).toBeGreaterThanOrEqual(2);
    const current = list.body.items.filter((s: { isCurrent: boolean }) => s.isCurrent);
    expect(current).toHaveLength(1);
    const target = list.body.items.find((s: { isCurrent: boolean }) => !s.isCurrent);

    const revoked = await request(app).delete(`/api/v1/auth/me/sessions/${target.id}`).set(bearer(second.token));
    expect(revoked.status).toBe(200);

    // One of the two tokens was revoked; the second (current) session stays valid.
    const statuses = [
      (await request(app).get('/api/v1/auth/me').set(bearer(first.token))).status,
      (await request(app).get('/api/v1/auth/me').set(bearer(second.token))).status,
    ];
    expect(statuses).toContain(401);
    expect(statuses).toContain(200);
  });
});

describe('auth: RBAC', () => {
  it('enforces the permission matrix per role', async () => {
    const editor = await loginAs(app, { role: 'EDITOR' });
    const admin = await loginAs(app, { role: 'ADMIN' });
    const superAdmin = await loginAs(app, { role: 'SUPER_ADMIN' });

    // Editor: can read and write content, cannot view analytics, change settings or manage users.
    expect((await request(app).get('/api/v1/admin/projects').set(bearer(editor.token))).status).toBe(200);
    expect((await request(app).get('/api/v1/admin/dashboard').set(bearer(editor.token))).status).toBe(200);
    expect((await request(app).get('/api/v1/admin/analytics/overview').set(bearer(editor.token))).status).toBe(403);
    expect((await request(app).get('/api/v1/admin/users').set(bearer(editor.token))).status).toBe(403);

    const settingsPayload = {
      siteName: 'RBAC Test',
      siteTagline: 'Tagline',
      siteDescription: 'A description that is long enough to pass validation.',
      logoUrl: null,
      faviconUrl: null,
      profileName: 'Tester',
      profileTitle: 'Developer',
      profileImageUrl: null,
      email: 'tester@example.com',
      phone: null,
      location: null,
      resumeUrl: null,
      availabilityStatus: 'AVAILABLE',
      availabilityLabel: 'Available',
      accentColor: '#C6F24E',
      fontFamily: 'Manrope',
      defaultTheme: 'dark',
      defaultLocale: 'uz',
      seoTitle: 'Title',
      seoDescription: 'A long enough SEO description for tests.',
      seoKeywords: null,
      ogImageUrl: null,
      twitterHandle: null,
      footerText: 'Footer text',
      copyrightText: 'Copyright',
    };
    expect(
      (await request(app).put('/api/v1/admin/settings').set(bearer(editor.token)).send(settingsPayload)).status,
    ).toBe(403);
    const editorCreate = await request(app)
      .post('/api/v1/admin/categories')
      .set(bearer(editor.token))
      .send({ kind: 'PROJECT', slug: `editor-cat-${Date.now()}`, name: 'Editor Category' });
    expect(editorCreate.status).toBe(201);
    await request(app).delete(`/api/v1/admin/categories/${editorCreate.body.id}`).set(bearer(editor.token));

    // Admin: analytics + settings + users listing forbidden; users management still forbidden.
    expect((await request(app).get('/api/v1/admin/analytics/overview').set(bearer(admin.token))).status).toBe(200);
    expect((await request(app).get('/api/v1/admin/users').set(bearer(admin.token))).status).toBe(403);
    const adminSettings = await request(app)
      .put('/api/v1/admin/settings')
      .set(bearer(admin.token))
      .send(settingsPayload);
    expect(adminSettings.status).toBe(200);

    // Super admin: full access.
    expect((await request(app).get('/api/v1/admin/users').set(bearer(superAdmin.token))).status).toBe(200);
    expect((await request(app).get('/api/v1/admin/analytics/overview').set(bearer(superAdmin.token))).status).toBe(200);

    // No token → 401; garbage token → 401.
    expect((await request(app).get('/api/v1/admin/dashboard')).status).toBe(401);
    expect((await request(app).get('/api/v1/admin/dashboard').set(bearer('not-a-jwt'))).status).toBe(401);
  });
});

describe('auth: first-time setup', () => {
  it('creates the first SUPER_ADMIN only with the setup token and only when zero admins exist', async () => {
    await prisma.admin.deleteMany();

    const statusBefore = await request(app).get('/api/v1/auth/setup-status');
    expect(statusBefore.body).toEqual({ needsSetup: true, setupEnabled: true });

    const forbidden = await request(app).post('/api/v1/auth/setup').send({
      name: 'Owner',
      email: 'owner@test.local',
      password: 'OwnerPassw0rd!23',
      setupToken: 'wrong-token',
    });
    expect(forbidden.status).toBe(403);

    const weak = await request(app).post('/api/v1/auth/setup').send({
      name: 'Owner',
      email: 'owner@test.local',
      password: 'weak',
      setupToken: TEST_SETUP_TOKEN,
    });
    expect(weak.status).toBe(400);

    const created = await request(app).post('/api/v1/auth/setup').send({
      name: 'Owner',
      email: 'owner@test.local',
      password: 'OwnerPassw0rd!23',
      setupToken: TEST_SETUP_TOKEN,
    });
    expect(created.status).toBe(200);
    expect(created.body.admin.role).toBe('SUPER_ADMIN');
    expect(created.body.accessToken).toBeTypeOf('string');

    const me = await request(app).get('/api/v1/auth/me').set(bearer(created.body.accessToken));
    expect(me.status).toBe(200);
    expect(me.body.admin.email).toBe('owner@test.local');

    const statusAfter = await request(app).get('/api/v1/auth/setup-status');
    expect(statusAfter.body).toEqual({ needsSetup: false, setupEnabled: false });

    const second = await request(app).post('/api/v1/auth/setup').send({
      name: 'Intruder',
      email: 'intruder@test.local',
      password: 'IntruderPassw0rd!23',
      setupToken: TEST_SETUP_TOKEN,
    });
    expect(second.status).toBe(403);

    await prisma.admin.deleteMany();
  });
});
