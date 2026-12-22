/**
 * Responsive grid classes for public listing sections (projects, applications).
 *
 * A single item is centered at a balanced width instead of sitting in the first
 * column of a three-column grid with two empty columns beside it. Two items are
 * centered as a pair. Three or more use the full responsive grid
 * (1 column mobile / 2 tablet / 3 desktop).
 */
export function listingGridClass(count: number): string {
  if (count === 1) return 'mx-auto grid w-full max-w-md gap-5';
  if (count === 2) return 'mx-auto grid w-full max-w-3xl gap-5 sm:grid-cols-2';
  return 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3';
}
