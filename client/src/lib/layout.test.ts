import { describe, expect, it } from 'vitest';
import { listingGridClass } from './layout';

describe('listingGridClass', () => {
  it('centers a single card instead of leaving an empty three-column grid', () => {
    const classes = listingGridClass(1);
    expect(classes).toContain('mx-auto');
    expect(classes).toContain('max-w-md');
    expect(classes).not.toContain('lg:grid-cols-3');
  });

  it('centers a pair of cards', () => {
    const classes = listingGridClass(2);
    expect(classes).toContain('mx-auto');
    expect(classes).toContain('sm:grid-cols-2');
    expect(classes).not.toContain('lg:grid-cols-3');
  });

  it('uses the full responsive grid for three or more cards', () => {
    for (const count of [3, 6, 12]) {
      const classes = listingGridClass(count);
      expect(classes).toContain('sm:grid-cols-2');
      expect(classes).toContain('lg:grid-cols-3');
      expect(classes).not.toContain('mx-auto');
    }
  });

  it('falls back to the base grid for an empty list', () => {
    expect(listingGridClass(0)).toBe('grid gap-5 sm:grid-cols-2 lg:grid-cols-3');
  });
});
