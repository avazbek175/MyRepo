import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';

function envNumber(name: string, fallback: number): number {
  const parsed = Number(process.env[name]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const json = (message: string) => ({
  error: { code: 'RATE_LIMITED', message },
});

/**
 * Failed logins only (skipSuccessfulRequests) so legitimate sessions never
 * exhaust the quota. Keyed by IP + email so one attacker cannot lock out
 * every account from a shared IP.
 */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: envNumber('LOGIN_RATE_LIMIT_MAX', 10),
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 120) : 'unknown';
    return `${req.ip ?? '0.0.0.0'}:${email}`;
  },
  handler: (_req, res) => {
    res.status(429).json(json('Too many failed login attempts. Please try again in 15 minutes.'));
  },
});

export const contactLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: envNumber('CONTACT_RATE_LIMIT_MAX', 5),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.isTest && process.env.RATE_LIMIT_TESTS !== 'true',
  handler: (_req, res) => {
    res.status(429).json(json('You have sent several messages recently. Please try again a bit later.'));
  },
});

export const publicApiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: envNumber('PUBLIC_RATE_LIMIT_MAX', 600),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.isTest,
  handler: (_req, res) => {
    res.status(429).json(json('Too many requests. Please slow down.'));
  },
});

export const analyticsLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: envNumber('ANALYTICS_RATE_LIMIT_MAX', 120),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.isTest,
  handler: (_req, res) => {
    res.status(429).json(json('Too many analytics events.'));
  },
});

export const downloadLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: envNumber('DOWNLOAD_RATE_LIMIT_MAX', 60),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.isTest,
  handler: (_req, res) => {
    res.status(429).json(json('Too many download requests. Please wait a moment.'));
  },
});
