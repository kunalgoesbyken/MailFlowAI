import type { InsightsSnapshot } from './types';

const DB_NAME = 'mailflow-insights';
const DB_VERSION = 1;
const STORE = 'snapshots';
export const SNAPSHOT_VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;

const openDb = (): Promise<IDBDatabase> => {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this browser'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'account' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((error) => {
    dbPromise = null;
    throw error;
  });

  return dbPromise;
};

const run = async <T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const request = action(db.transaction(STORE, mode).objectStore(STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

export const readSnapshot = async (account: string): Promise<InsightsSnapshot | null> => {
  const stored = await run<InsightsSnapshot | undefined>('readonly', (store) => store.get(account));
  return stored && stored.version === SNAPSHOT_VERSION && Array.isArray(stored.records) ? stored : null;
};

export const writeSnapshot = async (snapshot: InsightsSnapshot): Promise<void> => {
  await run('readwrite', (store) => store.put(snapshot));
};

export const deleteSnapshot = async (account: string): Promise<void> => {
  await run('readwrite', (store) => store.delete(account));
};
