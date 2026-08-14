import type { Concert, IsoDate, ShowCandidate } from './types.js';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: unknown): value is IsoDate {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return false;
  // Reject calendar-invalid dates like 2019-02-31, which the regex allows.
  const [y, m, d] = value.split('-').map(Number) as [number, number, number];
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
  );
}

export function newConcertId(): string {
  // crypto.randomUUID is available in browsers, Node 19+, and React Native's
  // Hermes with a polyfill. Falling back keeps core environment-agnostic.
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export interface ValidationResult {
  ok: boolean;
  errors: Partial<Record<keyof Concert, string>>;
}

/** Artist, date, and city are the minimum that makes an entry meaningful. */
export function validate(draft: Partial<Concert>): ValidationResult {
  const errors: Partial<Record<keyof Concert, string>> = {};

  if (!draft.artist?.trim()) errors.artist = 'Artist is required.';
  if (!draft.date) errors.date = 'Date is required.';
  else if (!isIsoDate(draft.date)) errors.date = 'Date must be a real calendar date.';
  if (!draft.city?.trim()) errors.city = 'City is required.';

  if (
    draft.attendance !== null &&
    draft.attendance !== undefined &&
    (!Number.isFinite(draft.attendance) || draft.attendance < 0)
  ) {
    errors.attendance = 'Attendance must be a positive number.';
  }

  return { ok: Object.keys(errors).length === 0, errors };
}

export function emptyConcert(): Concert {
  return {
    id: newConcertId(),
    artist: '',
    tour: '',
    date: '',
    city: '',
    venue: '',
    attendance: null,
    soldOut: null,
    ticketImageId: null,
    setlist: [],
    source: null,
  };
}

/**
 * Build an archive entry from an accepted lookup candidate.
 *
 * Note what is *not* carried over: attendance and sold-out status. No free
 * non-LLM source publishes them (Pollstar/Billboard Boxscore are paid), so
 * they stay user-entered rather than guessed.
 */
export function fromCandidate(candidate: ShowCandidate): Concert {
  return {
    ...emptyConcert(),
    artist: candidate.artist,
    tour: candidate.tour,
    date: candidate.date ?? '',
    city: candidate.city,
    venue: candidate.venue,
    setlist: candidate.setlist,
    source: candidate.provenance,
  };
}

/** Parse a textarea's worth of setlist into trimmed, non-empty lines. */
export function parseSetlist(text: string): string[] {
  return text
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Attendance arrives from number inputs as a string; empty means unknown. */
export function parseAttendance(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed.replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}
