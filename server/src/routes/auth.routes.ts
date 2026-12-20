import { Router } from 'express';
import {
  changePasswordSchema,
  loginSchema,
  setupSchema,
  updateProfileSchema,
} from '@portfolio/shared';
import { prisma } from '../config/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { loginLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import {
  changePassword,
  listSessions,
  login,
  logout,
  refresh,
  revokeSession,
  setup,
  setupStatus,
  toAdminPublic,
  updateProfile,
  type AdminPublic,
  type AuthResult,
} from '../services/auth.service.js';
import { auditFromReq } from '../services/audit.service.js';
import { clearAuthCookies, CSRF_COOKIE, REFRESH_COOKIE, setAuthCookies } from '../utils/cookies.js';
import { safeEqual } from '../utils/crypto.js';
import { asyncHandler } from '../utils/http.js';
import { forbidden } from '../utils/errors.js';

export const authRouter = Router();

function sessionMeta(req: { ip?: string; headers: Record<string, unknown> }) {
  return { ip: req.ip, userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined };
}

function respondWithSession(res: Parameters<Parameters<typeof asyncHandler>[0]>[1], result: AuthResult) {
  setAuthCookies(res, result.refreshToken, result.csrfToken);
  res.json({ admin: result.admin, accessToken: result.accessToken, expiresIn: result.expiresIn });
}

/** Double-submit cookie CSRF protection for cookie-authenticated endpoints. */
function verifyCsrf(req: Parameters<Parameters<typeof asyncHandler>[0]>[0], res: Parameters<Parameters<typeof asyncHandler>[0]>[1], next: (err?: unknown) => void) {
  const cookieToken = req.cookies?.[CSRF_COOKIE];
  const headerToken = req.get('x-csrf-token');
  if (typeof cookieToken !== 'string' || typeof headerToken !== 'string' || !safeEqual(cookieToken, headerToken)) {
    return next(forbidden('Invalid or missing CSRF token'));
  }
  next();
}

authRouter.get(
  '/setup-status',
  asyncHandler(async (_req, res) => {
    res.json(await setupStatus());
  }),
);

authRouter.post(
  '/setup',
  loginLimiter,
  validate(setupSchema),
  asyncHandler(async (req, res) => {
    const result = await setup(req.body, sessionMeta(req));
    respondWithSession(res, result);
  }),
);

authRouter.post(
  '/login',
  loginLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const result = await login(req.body, sessionMeta(req));
    respondWithSession(res, result);
  }),
);

authRouter.post(
  '/refresh',
  verifyCsrf,
  asyncHandler(async (req, res) => {
    try {
      const result = await refresh(req.cookies?.[REFRESH_COOKIE], sessionMeta(req));
      respondWithSession(res, result);
    } catch (error) {
      clearAuthCookies(res);
      throw error;
    }
  }),
);

authRouter.post(
  '/logout',
  verifyCsrf,
  asyncHandler(async (req, res) => {
    await logout(req.cookies?.[REFRESH_COOKIE]);
    clearAuthCookies(res);
    res.json({ ok: true });
  }),
);

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const admin = await prisma.admin.findUnique({ where: { id: req.admin!.id } });
    if (!admin) throw forbidden('Account no longer exists');
    res.json({ admin: toAdminPublic(admin) });
  }),
);

authRouter.put(
  '/me',
  requireAuth,
  validate(updateProfileSchema),
  asyncHandler(async (req, res) => {
    const admin = await updateProfile(req.admin!.id, req.body, req.ip);
    res.json({ admin });
  }),
);

authRouter.post(
  '/me/password',
  requireAuth,
  validate(changePasswordSchema),
  asyncHandler(async (req, res) => {
    await changePassword(req.admin!.id, req.admin!.sessionId, req.body, req.ip);
    res.json({ ok: true });
  }),
);

authRouter.get(
  '/me/sessions',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ items: await listSessions(req.admin!.id, req.admin!.sessionId) });
  }),
);

authRouter.delete(
  '/me/sessions/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = req.params.id as string;
    const isCurrent = id === req.admin!.sessionId;
    await revokeSession(req.admin!.id, id);
    await auditFromReq(req, { action: 'auth.logout', entityType: 'session', entityId: id, summary: 'Session revoked' });
    if (isCurrent) clearAuthCookies(res);
    res.json({ ok: true });
  }),
);

export type { AdminPublic };
