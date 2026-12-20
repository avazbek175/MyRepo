import type { Response } from 'express';
import { env } from '../config/env.js';

export const REFRESH_COOKIE = 'pv_refresh';
export const CSRF_COOKIE = 'pv_csrf';

const refreshMaxAge = () => env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;

export function setAuthCookies(res: Response, refreshToken: string, csrfToken: string): void {
  const base = {
    secure: env.isProduction,
    sameSite: 'strict' as const,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
  res.cookie(REFRESH_COOKIE, refreshToken, {
    ...base,
    httpOnly: true,
    path: '/api/v1/auth',
    maxAge: refreshMaxAge(),
  });
  res.cookie(CSRF_COOKIE, csrfToken, {
    ...base,
    httpOnly: false,
    path: '/',
    maxAge: refreshMaxAge(),
  });
}

export function clearAuthCookies(res: Response): void {
  const base = {
    secure: env.isProduction,
    sameSite: 'strict' as const,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
  res.clearCookie(REFRESH_COOKIE, { ...base, httpOnly: true, path: '/api/v1/auth' });
  res.clearCookie(CSRF_COOKIE, { ...base, httpOnly: false, path: '/' });
}
