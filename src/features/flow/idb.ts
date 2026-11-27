import { isDemoMode } from '@/features/demo/is-demo';

const DB_NAME = 'mailflow-flow';
const DB_VERSION = 1;

export const STORES = {
  snoozed: { name: 'snoozed', keyPath: 'id' },
  reminders: { name: 'reminders', keyPath: 'threadId' },
} as const;

export type StoreName = (typeof STORES)[keyof typeof STORES]['name'];

let dbPromise: Promise<IDBDatabase> | null = null;

const openDb = (): Promise<IDBDatabase> => {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this browser'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      for (const { name, keyPath } of Object.values(STORES)) {
        request.result.createObjectStore(name, { keyPath });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((error) => {
    dbPromise = null;
    throw error;
  });

  return dbPromise;
};

const run = async <T>(
  store: StoreName,
  mode: IDBTransactionMode,
  action: (objectStore: IDBObjectStore) => IDBRequest<T>
): Promise<T> => {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const request = action(db.transaction(store, mode).objectStore(store));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

type MemoryStores = Map<StoreName, Map<string, unknown>>;

let memoryPromise: Promise<MemoryStores> | null = null;

const openMemory = (): Promise<MemoryStores> => {
  memoryPromise ??= import('@/features/demo/demo-records').then(({ demoRecords }) => {
    const seeds = demoRecords(Date.now());
    return new Map(
      Object.values(STORES).map(({ name, keyPath }) => [
        name,
        new Map((seeds[name] ?? []).map((record) => [String(record[keyPath]), record])),
      ])
    );
  });
  return memoryPromise;
};

const memoryStore = async (store: StoreName): Promise<Map<string, unknown>> =>
  (await openMemory()).get(store) ?? new Map();

export const idbGetAll = async <T>(store: StoreName): Promise<T[]> => {
  if (isDemoMode()) return [...(await memoryStore(store)).values()] as T[];
  return run<T[]>(store, 'readonly', (s) => s.getAll());
};

export const idbPut = async <T extends object>(store: StoreName, value: T): Promise<void> => {
  if (isDemoMode()) {
    (await memoryStore(store)).set(String((value as Record<string, unknown>)[STORES[store].keyPath]), value);
    return;
  }
  await run(store, 'readwrite', (s) => s.put(value));
};

export const idbDelete = async (store: StoreName, key: string): Promise<void> => {
  if (isDemoMode()) {
    (await memoryStore(store)).delete(key);
    return;
  }
  await run(store, 'readwrite', (s) => s.delete(key));
};
