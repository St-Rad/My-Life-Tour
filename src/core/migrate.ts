import type { Concert } from './types.js';
import { emptyConcert, isIsoDate, newConcertId } from './concert.js';

/**
 * Converts a v1 archive into v2 shape.
 *
 * v1 records looked like:
 *   { id, artist, tour, date, attendance: string, city, venue,
 *     ticketImageUrl: string, soldOut: boolean, setlist: string[] }
 *
 * Three things change:
 *  - `attendance` becomes `number | null` instead of a string coerced at
 *    every read site.
 *  - `soldOut` gains a third state: v1's `false` conflated "confirmed not
 *    sold out" with "never recorded". Unchecked v1 entries become `null`.
 *  - `ticketImageUrl` (a remote URL) has no v2 equivalent, since images are
 *    now user-uploaded. The URL is preserved under `legacyTicketImageUrl` so
 *    the UI can offer a one-time "import this image" action rather than
 *    silently dropping data.
 */

export interface MigratedConcert extends Concert {
  /** Present only on records carried over from v1 that had a remote image. */
  legacyTicketImageUrl?: string;
}

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function toAttendance(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const n = Number(trimmed.replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

export function migrateConcert(raw: unknown): MigratedConcert | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const v1 = raw as Record<string, unknown>;

  const artist = str(v1.artist);
  const date = str(v1.date);
  // Records missing the v1 required fields are unrecoverable; skip rather than
  // import something that will fail validation forever.
  if (!artist || !isIsoDate(date)) return null;

  const legacyUrl = str(v1.ticketImageUrl);

  const migrated: MigratedConcert = {
    ...emptyConcert(),
    id: str(v1.id) || newConcertId(),
    artist,
    tour: str(v1.tour),
    date,
    city: str(v1.city),
    venue: str(v1.venue),
    attendance: toAttendance(v1.attendance),
    // v1 had no "unknown" state, so an unchecked box tells us nothing.
    soldOut: v1.soldOut === true ? true : null,
    ticketImageId: null,
    setlist: Array.isArray(v1.setlist) ? v1.setlist.map(str).filter(Boolean) : [],
    source: null,
  };

  if (legacyUrl) migrated.legacyTicketImageUrl = legacyUrl;
  return migrated;
}

/** Migrates a whole v1 archive, dropping unrecoverable records. */
export function migrateArchive(raw: unknown): MigratedConcert[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(migrateConcert)
    .filter((c): c is MigratedConcert => c !== null);
}
