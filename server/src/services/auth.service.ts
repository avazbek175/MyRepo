import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { Admin } from '@prisma/client';
import type { ChangePasswordInput, LoginInput, SetupInput, UpdateProfileInput } from '@portfolio/shared';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { conflict, forbidden, notFound, unauthorized } from '../utils/errors.js';
import { hashIp, randomToken, safeEqual, sha256 } from '../utils/crypto.js';
import { logAudit } from './audit.service.js';

const BCRYPT_ROUNDS = 12;
// Pre-computed hash used to equalise timing when an email does not exist.
const DUMMY_HASH = bcrypt.hashSync('timing-equalisation-placeholder', 10);

export interface AdminPublic {
  id: string;
  email: string;
  name: string;
  role: Admin['role'];
  avatarUrl: string | null;
  isActive: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
}

export interface SessionMeta {
  ip?: string;
  userAgent?: string;
}

export interface AuthResult {
  admin: AdminPublic;
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
  expiresIn: number;
}

export function toAdminPublic(
  admin: Pick<Admin, 'id' | 'email' | 'name' | 'role' | 'avatarUrl' | 'isActive' | 'lastLoginAt' | 'createdAt'>,
): AdminPublic {
  return {
    id: admin.id,
    email: admin.email,
    name: admin.name,
    role: admin.role,
    avatarUrl: admin.avatarUrl,
    isActive: admin.isActive,
    lastLoginAt: admin.lastLoginAt,
    createdAt: admin.createdAt,
  };
}

function signAccessToken(admin: Pick<Admin, 'id' | 'role'>, sessionId: string): string {
  return jwt.sign({ sub: admin.id, sid: sessionId, role: admin.role, type: 'access' }, env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
  });
}

async function createSession(admin: Admin, meta: SessionMeta): Promise<AuthResult> {
  const refreshToken = randomToken(48);
  const csrfToken = randomToken(24);
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
  const session = await prisma.adminSession.create({
    data: {
      adminId: admin.id,
      tokenHash: sha256(refreshToken),
      userAgent: meta.userAgent?.slice(0, 300) ?? null,
      ipHash: hashIp(meta.ip),
      expiresAt,
    },
  });
  return {
    admin: toAdminPublic(admin),
    accessToken: signAccessToken(admin, session.id),
    refreshToken,
    csrfToken,
    expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
  };
}

export async function login(input: LoginInput, meta: SessionMeta): Promise<AuthResult> {
  const admin = await prisma.admin.findUnique({ where: { email: input.email } });
  if (!admin) {
    await bcrypt.compare(input.password, DUMMY_HASH);
    await logAudit({
      action: 'auth.login_failed',
      entityType: 'admin',
      summary: 'Login failed: unknown email',
      metadata: { email: input.email },
      ip: meta.ip,
    });
    throw unauthorized('Invalid email or password');
  }

  const valid = await bcrypt.compare(input.password, admin.passwordHash);
  if (!valid) {
    await logAudit({
      adminId: admin.id,
      action: 'auth.login_failed',
      entityType: 'admin',
      entityId: admin.id,
      summary: 'Login failed: wrong password',
      ip: meta.ip,
    });
    throw unauthorized('Invalid email or password');
  }
  if (!admin.isActive) {
    throw forbidden('This account has been disabled');
  }

  const updated = await prisma.admin.update({ where: { id: admin.id }, data: { lastLoginAt: new Date() } });
  const result = await createSession(updated, meta);
  await logAudit({
    adminId: admin.id,
    action: 'auth.login',
    entityType: 'admin',
    entityId: admin.id,
    summary: 'Signed in to the admin panel',
    ip: meta.ip,
  });
  return result;
}

/** Rotates the refresh token. Re-use of a revoked token revokes every session. */
export async function refresh(rawRefreshToken: string | undefined, meta: SessionMeta): Promise<AuthResult> {
  if (!rawRefreshToken) throw unauthorized('No active session');
  const tokenHash = sha256(rawRefreshToken);
  const session = await prisma.adminSession.findUnique({ where: { tokenHash }, include: { admin: true } });
  if (!session) throw unauthorized('Invalid session');

  if (session.revokedAt) {
    await prisma.adminSession.updateMany({
      where: { adminId: session.adminId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw unauthorized('Session has already been used');
  }
  if (session.expiresAt.getTime() <= Date.now()) throw unauthorized('Session has expired');
  if (!session.admin.isActive) throw unauthorized('This account has been disabled');

  const newRefreshToken = randomToken(48);
  const csrfToken = randomToken(24);
  const newSession = await prisma.$transaction(async (tx) => {
    await tx.adminSession.update({
      where: { id: session.id },
      data: { revokedAt: new Date(), lastUsedAt: new Date() },
    });
    return tx.adminSession.create({
      data: {
        adminId: session.adminId,
        tokenHash: sha256(newRefreshToken),
        expiresAt: session.expiresAt,
        userAgent: meta.userAgent?.slice(0, 300) ?? session.userAgent,
        ipHash: hashIp(meta.ip),
      },
    });
  });

  return {
    admin: toAdminPublic(session.admin),
    accessToken: signAccessToken(session.admin, newSession.id),
    refreshToken: newRefreshToken,
    csrfToken,
    expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
  };
}

export async function logout(rawRefreshToken: string | undefined): Promise<void> {
  if (!rawRefreshToken) return;
  await prisma.adminSession.updateMany({
    where: { tokenHash: sha256(rawRefreshToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function setupStatus(): Promise<{ needsSetup: boolean; setupEnabled: boolean }> {
  const count = await prisma.admin.count();
  return { needsSetup: count === 0, setupEnabled: count === 0 && Boolean(env.SETUP_TOKEN) };
}

/** First-run owner creation. Only possible when zero admins exist AND the setup token matches. */
export async function setup(input: SetupInput, meta: SessionMeta): Promise<AuthResult> {
  const count = await prisma.admin.count();
  if (count > 0) throw forbidden('Setup has already been completed');
  if (!env.SETUP_TOKEN) throw forbidden('Browser setup is disabled. Create an admin from the CLI instead.');
  if (!safeEqual(input.setupToken, env.SETUP_TOKEN)) {
    await logAudit({ action: 'auth.setup', entityType: 'admin', summary: 'Setup failed: invalid setup token', ip: meta.ip });
    throw forbidden('Invalid setup token');
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const admin = await prisma.admin.create({
    data: { email: input.email, passwordHash, name: input.name, role: 'SUPER_ADMIN' },
  });
  await logAudit({
    adminId: admin.id,
    action: 'auth.setup',
    entityType: 'admin',
    entityId: admin.id,
    summary: 'First-time setup: SUPER_ADMIN account created',
    ip: meta.ip,
  });
  return createSession(admin, meta);
}

export async function changePassword(
  adminId: string,
  currentSessionId: string,
  input: ChangePasswordInput,
  ip?: string,
): Promise<void> {
  const admin = await prisma.admin.findUnique({ where: { id: adminId } });
  if (!admin) throw notFound('Account not found');
  const valid = await bcrypt.compare(input.currentPassword, admin.passwordHash);
  if (!valid) throw unauthorized('Current password is incorrect');

  const passwordHash = await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS);
  await prisma.$transaction([
    prisma.admin.update({ where: { id: adminId }, data: { passwordHash } }),
    prisma.adminSession.updateMany({
      where: { adminId, revokedAt: null, id: { not: currentSessionId } },
      data: { revokedAt: new Date() },
    }),
  ]);
  await logAudit({
    adminId,
    action: 'update',
    entityType: 'admin',
    entityId: adminId,
    summary: 'Password changed; other sessions revoked',
    ip,
  });
}

export async function updateProfile(adminId: string, input: UpdateProfileInput, ip?: string): Promise<AdminPublic> {
  const duplicate = await prisma.admin.findFirst({
    where: { email: input.email, id: { not: adminId } },
    select: { id: true },
  });
  if (duplicate) throw conflict('That email is already in use');
  const admin = await prisma.admin.update({
    where: { id: adminId },
    data: { name: input.name, email: input.email, avatarUrl: input.avatarUrl },
  });
  await logAudit({ adminId, action: 'update', entityType: 'admin', entityId: adminId, summary: 'Profile updated', ip });
  return toAdminPublic(admin);
}

export async function listSessions(adminId: string, currentSessionId: string) {
  const sessions = await prisma.adminSession.findMany({
    where: { adminId, revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
    select: { id: true, userAgent: true, createdAt: true, lastUsedAt: true, expiresAt: true, ipHash: true },
  });
  return sessions.map((s) => ({
    id: s.id,
    userAgent: s.userAgent,
    createdAt: s.createdAt,
    lastUsedAt: s.lastUsedAt,
    expiresAt: s.expiresAt,
    isCurrent: s.id === currentSessionId,
  }));
}

export async function revokeSession(adminId: string, sessionId: string): Promise<void> {
  const result = await prisma.adminSession.updateMany({
    where: { id: sessionId, adminId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (result.count === 0) throw notFound('Session not found');
}
