import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Locale } from '@portfolio/shared';
import type { Localized } from '@/types/api';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

const INTL_LOCALES: Record<Locale, string> = { uz: 'uz-UZ', en: 'en-US', ru: 'ru-RU' };

/** Picks a localized string, falling back to Uzbek and then English. */
export function pick(value: Partial<Localized> | null | undefined, locale: Locale): string {
  if (!value) return '';
  return value[locale]?.trim() || value.uz?.trim() || value.en?.trim() || value.ru?.trim() || '';
}

/** Picks a localized field stored as base + En/Ru columns. */
export function pickField(item: object, field: string, locale: Locale): string {
  const record = item as Record<string, unknown>;
  const base = record[field];
  if (typeof base !== 'string' && typeof base !== 'number') return '';
  if (locale === 'uz') return String(base);
  const suffix = locale === 'en' ? 'En' : 'Ru';
  const localized = record[`${field}${suffix}`];
  if (typeof localized === 'string' && localized.trim()) return localized;
  return String(base);
}

export function pickLocalizedRecord<T extends Record<string, unknown>>(
  record: T,
  fields: string[],
  locale: Locale,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const field of fields) out[field] = pickField(record, field, locale);
  return out;
}

export function formatBytes(bytes: number | null | undefined, locale: Locale = 'en'): string {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const formatted = new Intl.NumberFormat(INTL_LOCALES[locale], {
    maximumFractionDigits: value >= 10 ? 0 : 1,
  }).format(value);
  return `${formatted} ${units[unit]}`;
}

export function formatNumber(value: number | null | undefined, locale: Locale = 'en'): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '0';
  return new Intl.NumberFormat(INTL_LOCALES[locale]).format(value);
}

export function formatDate(
  value: string | Date | null | undefined,
  locale: Locale = 'en',
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' },
): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat(INTL_LOCALES[locale], options).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function formatMonthYear(value: string | Date | null | undefined, locale: Locale = 'en'): string {
  return formatDate(value, locale, { month: 'short', year: 'numeric' });
}

export function formatDateTime(value: string | Date | null | undefined, locale: Locale = 'en'): string {
  return formatDate(value, locale, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function formatRelative(value: string | Date | null | undefined, locale: Locale = 'en'): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  const diffSeconds = Math.round((date.getTime() - Date.now()) / 1000);
  const abs = Math.abs(diffSeconds);
  const rtf = new Intl.RelativeTimeFormat(INTL_LOCALES[locale], { numeric: 'auto' });
  if (abs < 60) return rtf.format(diffSeconds, 'second');
  if (abs < 3600) return rtf.format(Math.round(diffSeconds / 60), 'minute');
  if (abs < 86_400) return rtf.format(Math.round(diffSeconds / 3600), 'hour');
  if (abs < 2_592_000) return rtf.format(Math.round(diffSeconds / 86_400), 'day');
  return formatDate(date, locale);
}

/** "2024-03-12T..." → "2024-03-12" for <input type="date"> */
export function toDateInput(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function hexToRgbTriplet(hex: string): string | null {
  const match = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim());
  if (!match) return null;
  return `${parseInt(match[1]!, 16)} ${parseInt(match[2]!, 16)} ${parseInt(match[3]!, 16)}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[‘’'`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

export function replaceYear(text: string, year = new Date().getFullYear()): string {
  return text.replace(/\{year\}/g, String(year));
}

export function absoluteUrl(pathOrUrl: string | null | undefined): string | undefined {
  if (!pathOrUrl) return undefined;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  if (typeof window === 'undefined') return pathOrUrl;
  return `${window.location.origin}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

/** Stable string hash for deterministic decorative gradients. */
export function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

/** Deterministic decorative gradient (used only as a placeholder behind text). */
export function decorativeGradient(seed: string): string {
  const hash = hashString(seed || 'portfolio');
  const hueA = hash % 360;
  const hueB = (hueA + 48 + (hash % 60)) % 360;
  return `radial-gradient(120% 120% at 0% 0%, hsl(${hueA} 55% 28% / 0.85), transparent 60%), radial-gradient(100% 100% at 100% 100%, hsl(${hueB} 65% 22% / 0.9), transparent 55%), linear-gradient(135deg, #14181c, #0b0d0f)`;
}

export function excerpt(text: string, max = 140): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

export function groupBy<T, K extends string | number>(items: T[], key: (item: T) => K): Record<K, T[]> {
  const out = {} as Record<K, T[]>;
  for (const item of items) {
    const k = key(item);
    (out[k] ??= []).push(item);
  }
  return out;
}

export function platformLabel(platform: string): string {
  const labels: Record<string, string> = {
    WINDOWS: 'Windows',
    LINUX: 'Linux',
    ANDROID: 'Android',
    MACOS: 'macOS',
    WEB: 'Web',
    OTHER: 'Other',
  };
  return labels[platform] ?? platform;
}

export function providerLabel(provider: string): string {
  const labels: Record<string, string> = {
    R2: 'Cloudflare R2',
    GOOGLE_DRIVE: 'Google Drive',
    GITHUB_RELEASES: 'GitHub Releases',
    DROPBOX: 'Dropbox',
    CUSTOM_URL: 'Direct link',
  };
  return labels[provider] ?? provider;
}

export function readableMime(mime: string): string {
  if (mime.startsWith('image/')) return 'Image';
  if (mime.startsWith('video/')) return 'Video';
  if (mime === 'application/pdf') return 'PDF';
  if (mime.includes('zip')) return 'Archive';
  return 'Document';
}
