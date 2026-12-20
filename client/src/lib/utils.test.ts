import { describe, expect, it } from 'vitest';
import {
  absoluteUrl,
  decorativeGradient,
  excerpt,
  formatBytes,
  groupBy,
  hexToRgbTriplet,
  initials,
  pick,
  pickField,
  platformLabel,
  providerLabel,
  replaceYear,
  slugify,
  toDateInput,
} from './utils';

describe('pickField', () => {
  const row = { title: 'Salom', titleEn: 'Hello', titleRu: 'Привет' };

  it('returns the base value for Uzbek', () => {
    expect(pickField(row, 'title', 'uz')).toBe('Salom');
  });

  it('returns the localized value for English and Russian', () => {
    expect(pickField(row, 'title', 'en')).toBe('Hello');
    expect(pickField(row, 'title', 'ru')).toBe('Привет');
  });

  it('falls back to the base value when the translation is missing or blank', () => {
    expect(pickField({ title: 'Salom', titleEn: null }, 'title', 'en')).toBe('Salom');
    expect(pickField({ title: 'Salom', titleRu: '   ' }, 'title', 'ru')).toBe('Salom');
  });

  it('returns an empty string for missing fields', () => {
    expect(pickField({}, 'title', 'en')).toBe('');
  });
});

describe('pick', () => {
  it('falls back through uz, en and ru', () => {
    expect(pick({ uz: '', en: 'Hello', ru: 'Привет' }, 'en')).toBe('Hello');
    expect(pick({ uz: '', en: '', ru: 'Привет' }, 'uz')).toBe('Привет');
    expect(pick(null, 'en')).toBe('');
  });
});

describe('hexToRgbTriplet', () => {
  it('converts valid hex colours', () => {
    expect(hexToRgbTriplet('#C6F24E')).toBe('198 242 78');
    expect(hexToRgbTriplet('08090A')).toBe('8 9 10');
  });

  it('rejects malformed values', () => {
    expect(hexToRgbTriplet('#fff')).toBeNull();
    expect(hexToRgbTriplet('not-a-colour')).toBeNull();
  });
});

describe('slugify', () => {
  it('normalises titles and strips unsupported characters', () => {
    expect(slugify('  Hello, World!  ')).toBe('hello-world');
    expect(slugify("Don't Panic — 2026")).toBe('dont-panic-2026');
  });

  it('caps the slug length', () => {
    expect(slugify('a'.repeat(200))).toHaveLength(100);
  });
});

describe('formatting helpers', () => {
  it('formats bytes with sensible units', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1024)).toBe('1 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5 MB');
    expect(formatBytes(null)).toBe('—');
  });

  it('returns human readable labels for platforms and providers', () => {
    expect(platformLabel('ANDROID')).toBe('Android');
    expect(platformLabel('UNKNOWN')).toBe('UNKNOWN');
    expect(providerLabel('GITHUB_RELEASES')).toBe('GitHub Releases');
    expect(providerLabel('CUSTOM_URL')).toBe('Direct link');
  });

  it('derives initials and dates', () => {
    expect(initials('Avazbek Karimov')).toBe('AK');
    expect(initials('Avazbek')).toBe('A');
    expect(toDateInput('2025-03-04T10:20:30.000Z')).toBe('2025-03-04');
    expect(toDateInput(null)).toBe('');
    expect(toDateInput('not-a-date')).toBe('');
  });

  it('replaces the year placeholder', () => {
    expect(replaceYear('© {year} Studio', 2030)).toBe('© 2030 Studio');
    expect(replaceYear('No placeholder', 2030)).toBe('No placeholder');
  });

  it('truncates long excerpts', () => {
    expect(excerpt('short')).toBe('short');
    expect(excerpt('word '.repeat(100), 20).length).toBeLessThanOrEqual(20);
  });

  it('builds absolute URLs against the current origin', () => {
    expect(absoluteUrl('https://example.com/x.png')).toBe('https://example.com/x.png');
    expect(absoluteUrl('/api/v1/media/abc/raw')).toBe(`${window.location.origin}/api/v1/media/abc/raw`);
    expect(absoluteUrl(null)).toBeUndefined();
  });

  it('groups items by key', () => {
    const grouped = groupBy([{ k: 'a', v: 1 }, { k: 'b', v: 2 }, { k: 'a', v: 3 }] as const, (item) => item.k);
    expect(grouped.a.map((entry) => entry.v)).toEqual([1, 3]);
    expect(grouped.b).toHaveLength(1);
  });

  it('produces a deterministic decorative gradient', () => {
    expect(decorativeGradient('seed')).toBe(decorativeGradient('seed'));
    expect(decorativeGradient('seed')).not.toBe(decorativeGradient('other'));
  });
});
