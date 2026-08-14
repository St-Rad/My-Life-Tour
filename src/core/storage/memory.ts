import type { Concert } from '../types.js';
import type { ConcertStore } from './types.js';

/**
 * In-memory adapter, used by tests and as a last-resort fallback when a browser
 * blocks persistent storage (private mode, hardened settings).
 *
 * Image stores are not implemented here: every real one needs `Blob` and
 * `URL.createObjectURL`, which are platform APIs. See `src/platform/web`.
 */
export class MemoryConcertStore implements ConcertStore {
  readonly id = 'memory';
  private concerts: Concert[] = [];

  constructor(seed: Concert[] = []) {
    this.concerts = [...seed];
  }

  async list(): Promise<Concert[]> {
    return [...this.concerts];
  }

  async save(concerts: Concert[]): Promise<void> {
    this.concerts = [...concerts];
  }
}
