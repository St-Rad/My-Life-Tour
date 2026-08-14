import type { IsoDate } from './types.js';

/**
 * v1 did `new Date(d + 'T00:00:00')` then `toLocaleDateString`, which is
 * timezone-dependent and produced off-by-one days. These parse the calendar
 * parts directly and never construct a `Date` for display.
 */
const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

function parts(date: IsoDate): [number, number, number] | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** `Jun 01, 2019` */
export function formatLong(date: IsoDate): string {
  const p = parts(date);
  if (!p) return '';
  const [y, mo, d] = p;
  return `${MONTHS[mo - 1]} ${String(d).padStart(2, '0')}, ${y}`;
}

/** `06.01.19` — the compact form used on merch. */
export function formatShort(date: IsoDate): string {
  const p = parts(date);
  if (!p) return '';
  const [y, mo, d] = p;
  return `${String(mo).padStart(2, '0')}.${String(d).padStart(2, '0')}.${String(y).slice(2)}`;
}

export function yearOf(date: IsoDate): number | null {
  const p = parts(date);
  return p ? p[0] : null;
}

/** Sorts ISO dates lexicographically, which is chronological by construction. */
export function compareByDate(a: IsoDate, b: IsoDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}
