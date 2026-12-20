import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import type { Express } from 'express';
import type { AdminRole } from '@portfolio/shared';
import { prisma } from '../src/config/prisma.js';

export const TEST_PASSWORD = 'TestPassw0rd!23';

export interface TestAdmin {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  password: string;
}

export interface TestSession {
  agent: ReturnType<typeof request.agent>;
  token: string;
  csrf: string;
  admin: TestAdmin;
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export function uniqueEmail(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, 8)}@test.local`;
}

export async function createAdmin(
  options: { role?: AdminRole; email?: string; name?: string; password?: string; isActive?: boolean } = {},
): Promise<TestAdmin> {
  const role = options.role ?? 'SUPER_ADMIN';
  const email = options.email ?? uniqueEmail(role.toLowerCase().replace('_', '-'));
  const password = options.password ?? TEST_PASSWORD;
  const name = options.name ?? `Test ${role}`;
  const passwordHash = await bcrypt.hash(password, 4);
  const admin = await prisma.admin.create({
    data: { email, name, role, passwordHash, isActive: options.isActive ?? true },
  });
  return { id: admin.id, email: admin.email, name: admin.name, role: admin.role, password };
}

function csrfFromResponse(setCookie: string[] | undefined): string {
  const cookie = (setCookie ?? []).find((c) => c.startsWith('pv_csrf='));
  return cookie ? decodeURIComponent(cookie.split(';')[0]!.slice('pv_csrf='.length)) : '';
}

/** Logs in through the API using an agent that keeps the refresh/CSRF cookies. */
export async function loginAs(
  app: Express,
  options: { role?: AdminRole; admin?: TestAdmin; password?: string } = {},
): Promise<TestSession> {
  const admin = options.admin ?? (await createAdmin({ role: options.role }));
  const agent = request.agent(app);
  const res = await agent.post('/api/v1/auth/login').send({ email: admin.email, password: options.password ?? admin.password });
  if (res.status !== 200) {
    throw new Error(`Login failed for ${admin.email}: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return {
    agent,
    token: res.body.accessToken as string,
    csrf: csrfFromResponse(Array.isArray(res.headers['set-cookie']) ? res.headers['set-cookie'] : [res.headers['set-cookie']]),
    admin,
  };
}

/** A minimal valid 1x1 transparent PNG buffer. */
export const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

/** A minimal valid PDF document. */
export const MINIMAL_PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'latin1');

/** Cleanup helper: removes test admins and everything created through them. */
export async function cleanupTestAdmins(): Promise<void> {
  await prisma.admin.deleteMany({ where: { email: { endsWith: '@test.local' } } });
}

/** Creates a complete application input payload for tests. */
export function buildApplicationInput(overrides: Record<string, unknown> = {}) {
  const suffix = randomUUID().slice(0, 8);
  return {
    slug: `test-app-${suffix}`,
    name: `Test App ${suffix}`,
    shortDescription: 'A helpful test application used by the automated test suite.',
    description: 'A helpful test application used by the automated test suite. It has a longer description.',
    platforms: ['WINDOWS', 'ANDROID'],
    latestVersion: '1.0.0',
    fileSizeBytes: 1024 * 1024 * 25,
    releaseDate: '2026-01-10T00:00:00.000Z',
    screenshots: [],
    featured: false,
    published: true,
    sortOrder: 0,
    ...overrides,
  };
}
