/**
 * Core domain types.
 *
 * Nothing in `src/core` may import a UI framework or touch the DOM.
 * See `src/core/architecture.test.ts`, which enforces this mechanically.
 */

/** An ISO date, `YYYY-MM-DD`. Deliberately not a `Date` — shows are calendar
 *  days, not instants, and `new Date('2019-06-01')` parses as UTC midnight,
 *  which shifts the day backwards in every timezone west of Greenwich. */
export type IsoDate = string;

export interface Concert {
  id: string;
  artist: string;
  /** Empty string means "not recorded"; never null, to keep form binding simple. */
  tour: string;
  date: IsoDate;
  city: string;
  venue: string;
  /** Venue capacity / reported attendance. `null` when unknown — note this is a
   *  number, unlike v1 which stored a string and coerced at every read site. */
  attendance: number | null;
  /** `null` means unknown, which is distinct from a confirmed `false`. */
  soldOut: boolean | null;
  /** Local reference to a user-supplied image (see storage/images).
   *  v1 stored a remote URL discovered by an LLM; that path is gone. */
  ticketImageId: string | null;
  setlist: string[];
  /** Where this record came from, for provenance display. */
  source: ConcertProvenance | null;
}

export interface ConcertProvenance {
  /** `ConcertSource.id` of the adapter that supplied it, e.g. `"setlistfm"`. */
  sourceId: string;
  /** Human-readable, e.g. `"setlist.fm"`. */
  sourceName: string;
  /** Canonical page for the record. Must be validated before rendering as a
   *  link — see `core/url.ts`. */
  sourceUrl: string | null;
  /** When we fetched it. */
  retrievedAt: string;
}

/* ------------------------------------------------------------------ */
/* Lookup                                                              */
/* ------------------------------------------------------------------ */

export interface ShowQuery {
  artist?: string;
  city?: string;
  venue?: string;
  /** Two-letter subdivision code where the source supports it, e.g. `"OH"`. */
  stateCode?: string;
  year?: number;
  date?: IsoDate;
}

/**
 * A candidate match from a lookup source. Deliberately *not* a `Concert`:
 * candidates are unverified, may be partial, and must be explicitly accepted
 * by the user before becoming an archive entry.
 */
export interface ShowCandidate {
  date: IsoDate | null;
  artist: string;
  tour: string;
  venue: string;
  city: string;
  setlist: string[];
  provenance: ConcertProvenance;
}

/**
 * A pluggable lookup backend.
 *
 * The whole point of this interface is that the licensing question is a
 * configuration decision rather than a rewrite: setlist.fm has the best
 * coverage but is non-commercial-only, MusicBrainz is CC0 but far sparser.
 * Swapping between them must never touch UI or storage code.
 */
export interface ConcertSource {
  readonly id: string;
  readonly name: string;
  /** Whether this source's terms permit use in a revenue-generating product. */
  readonly commercialUseAllowed: boolean;
  search(query: ShowQuery, signal?: AbortSignal): Promise<ShowCandidate[]>;
}

/** Raised by sources so the UI can distinguish "no results" from "broken". */
export class SourceError extends Error {
  override readonly cause?: unknown;

  constructor(message: string, readonly sourceId: string, cause?: unknown) {
    super(message);
    this.name = 'SourceError';
    this.cause = cause;
  }
}
