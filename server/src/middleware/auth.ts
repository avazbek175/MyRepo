import type { NextFunction, Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { roleHasPermission, type Permission } from '@portfolio/shared';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { forbidden, unauthorized } from '../utils/errors.js';
import type { AuthAdmin } from '../types/express.js';

interface AccessTokenPayload {
  sub: string;
  sid: string;
  role: string;
  type: 'access';
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

/**
 * Resolves the admin from a Bearer access token and verifies that the
 * backing session still exists, is active and has not been revoked.
 */
async function resolveAdmin(token: string): Promise<AuthAdmin | null> {
  let payload: AccessTokenPayload;
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
    if (typeof decoded !== 'object' || decoded === null) return null;
    payload = decoded as AccessTokenPayload;
  } catch {
    return null;
  }
  if (payload.type !== 'access' || !payload.sub || !payload.sid) return null;

  const session = await prisma.adminSession.findUnique({
    where: { id: payload.sid },
    include: { admin: true },
  });
  if (!session) return null;
  if (session.revokedAt) return null;
  if (session.expiresAt.getTime() <= Date.now()) return null;
  if (session.adminId !== payload.sub || !session.admin.isActive) return null;

  return {
    id: session.admin.id,
    email: session.admin.email,
    name: session.admin.name,
    role: session.admin.role,
    sessionId: session.id,
  };
}

/** Requires a valid admin access token. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const token = extractBearer(req);
  if (!token) return next(unauthorized('Authentication required'));
  resolveAdmin(token)
    .then((admin) => {
      if (!admin) return next(unauthorized('Session is invalid or has expired'));
      req.admin = admin;
      next();
    })
    .catch(next);
};

/** Attaches req.admin when a valid token is present; never rejects the request. */
export const optionalAuth: RequestHandler = (req, _res, next) => {
  const token = extractBearer(req);
  if (!token) return next();
  resolveAdmin(token)
    .then((admin) => {
      if (admin) req.admin = admin;
      next();
    })
    .catch(() => next());
};

/** Requires a specific permission for the authenticated admin's role. */
export function requirePermission(permission: Permission): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.admin) return next(unauthorized('Authentication required'));
    if (!roleHasPermission(req.admin.role, permission)) {
      return next(forbidden('Your role does not allow this action'));
    }
    next();
  };
}
