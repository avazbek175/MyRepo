import crypto from 'node:crypto';
import { env } from '../config/env.js';

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function randomToken(bytes = 48): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

/** Keyed hash for IP addresses — we never store raw IPs. */
export function hashIp(ip: string | undefined | null): string | null {
  if (!ip) return null;
  const normalized = ip.replace(/^::ffff:/, '').trim();
  if (!normalized) return null;
  return crypto.createHmac('sha256', env.JWT_ACCESS_SECRET).update(`ip:${normalized}`).digest('hex').slice(0, 32);
}

/** Random, rotating visitor identifier used for unique-visitor analytics. */
export function dailyVisitorHash(visitorId: string, date = new Date()): string {
  const day = date.toISOString().slice(0, 10);
  return sha256(`${visitorId}:${day}:${env.JWT_ACCESS_SECRET}`).slice(0, 40);
}

export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
