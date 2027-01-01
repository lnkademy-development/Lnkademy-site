/**
 * Shared limits for row lists.
 *
 * Every list that a person can scroll (or that a client can ask for) needs a
 * ceiling. Without one a single request can pull an unbounded table into
 * memory, and the size of the response is chosen by whoever calls the action.
 *
 * These are safety caps, not the product's page sizes: a caller may ask for
 * less, never for more.
 */

/** Default number of rows in a list. */
export const LIST_PAGE_SIZE = 20;

/** Hard ceiling for any single list response. */
export const MAX_LIST_ROWS = 200;

/** Clamp a caller-supplied row count to 1..max, falling back when it is absent or junk. */
export function clampLimit(
  requested?: number | null,
  fallback: number = LIST_PAGE_SIZE,
  max: number = MAX_LIST_ROWS
): number {
  const value = Number(requested);
  if (!Number.isFinite(value) || value < 1) return Math.min(fallback, max);
  return Math.min(Math.floor(value), max);
}

/** Clamp a caller-supplied page number to a positive integer. */
export function clampPage(requested?: number | null): number {
  const value = Number(requested);
  if (!Number.isFinite(value) || value < 1) return 1;
  return Math.floor(value);
}

/** Clamp a caller-supplied offset to a non-negative integer. */
export function clampOffset(requested?: number | null): number {
  const value = Number(requested);
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.floor(value);
}
