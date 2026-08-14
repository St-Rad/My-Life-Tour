import type { Concert } from '../types.js';

/**
 * The one seam between the archive and wherever it physically lives.
 *
 * v1 scattered `IN_SANDBOX` checks through load and save. Here the decision is
 * made once, at construction. Adding a native adapter later (SQLite via
 * Capacitor, or a synced backend) means implementing this interface — not
 * editing any calling code.
 *
 * Async throughout, even for `localStorage`, because every other realistic
 * backend is.
 */
export interface ConcertStore {
  readonly id: string;
  list(): Promise<Concert[]>;
  save(concerts: Concert[]): Promise<void>;
}

/**
 * Ticket images are user-supplied photos of their own stubs.
 *
 * v1 stored a remote URL that an LLM claimed to have found. That was both the
 * app's main injection vector and the wrong product idea — it is your archive,
 * so it should be your stub. Binaries are kept out of `ConcertStore` because
 * they outgrow key/value storage quickly.
 */
export interface ImageStore {
  put(id: string, blob: Blob): Promise<void>;
  /** Returns a URL safe to use as an `<img src>`, or null if absent. */
  getUrl(id: string): Promise<string | null>;
  delete(id: string): Promise<void>;
}

export class StorageError extends Error {
  override readonly cause?: unknown;

  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = 'StorageError';
    this.cause = cause;
  }
}
