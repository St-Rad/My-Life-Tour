import type { Concert } from '../../core/types.js';
import type { ConcertStore, ImageStore } from '../../core/storage/types.js';
import { StorageError } from '../../core/storage/types.js';
import { migrateArchive } from '../../core/migrate.js';

/**
 * Web platform adapters.
 *
 * These are the only files that know `localStorage` and `indexedDB` exist.
 * A Capacitor/native build swaps this module for one backed by SQLite or the
 * native filesystem; nothing in `core` or the UI changes.
 */

const CONCERTS_KEY = 'mlt.concerts.v2';
/** v1's key. Read once on first load, then left alone as a safety net. */
const LEGACY_KEY = 'mlt_concerts';

export class LocalStorageConcertStore implements ConcertStore {
  readonly id = 'localstorage';

  async list(): Promise<Concert[]> {
    try {
      const raw = localStorage.getItem(CONCERTS_KEY);
      if (raw) return JSON.parse(raw) as Concert[];

      // No v2 archive yet — try to adopt a v1 one rather than start empty.
      const legacy = localStorage.getItem(LEGACY_KEY);
      if (!legacy) return [];
      const migrated = migrateArchive(JSON.parse(legacy));
      await this.save(migrated);
      return migrated;
    } catch (cause) {
      throw new StorageError('Could not read your archive.', cause);
    }
  }

  async save(concerts: Concert[]): Promise<void> {
    try {
      localStorage.setItem(CONCERTS_KEY, JSON.stringify(concerts));
    } catch (cause) {
      throw new StorageError('Could not save your archive.', cause);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Ticket images                                                       */
/* ------------------------------------------------------------------ */

const DB_NAME = 'mlt-images';
const DB_VERSION = 1;
const IMAGE_STORE = 'tickets';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IMAGE_STORE)) {
        db.createObjectStore(IMAGE_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function tx<T>(
  db: IDBDatabase,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(IMAGE_STORE, mode);
    const request = run(transaction.objectStore(IMAGE_STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Ticket photos live in IndexedDB, not localStorage — a few phone photos blow
 * straight through the ~5MB string quota that localStorage imposes.
 */
export class IndexedDbImageStore implements ImageStore {
  private urls = new Map<string, string>();

  async put(id: string, blob: Blob): Promise<void> {
    try {
      const db = await openDb();
      await tx(db, 'readwrite', (store) => store.put(blob, id));
      // Invalidate any object URL handed out for a previous version.
      this.revoke(id);
    } catch (cause) {
      throw new StorageError('Could not save that ticket image.', cause);
    }
  }

  async getUrl(id: string): Promise<string | null> {
    const cached = this.urls.get(id);
    if (cached) return cached;
    try {
      const db = await openDb();
      const blob = await tx<Blob | undefined>(db, 'readonly', (store) => store.get(id));
      if (!blob) return null;
      const url = URL.createObjectURL(blob);
      this.urls.set(id, url);
      return url;
    } catch {
      // A missing image should degrade to "no image", never break the archive.
      return null;
    }
  }

  async delete(id: string): Promise<void> {
    this.revoke(id);
    try {
      const db = await openDb();
      await tx(db, 'readwrite', (store) => store.delete(id));
    } catch (cause) {
      throw new StorageError('Could not remove that ticket image.', cause);
    }
  }

  private revoke(id: string): void {
    const url = this.urls.get(id);
    if (url) {
      URL.revokeObjectURL(url);
      this.urls.delete(id);
    }
  }
}
