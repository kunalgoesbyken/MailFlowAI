import { deleteDB, openDB, unwrap, wrap, type IDBPDatabase } from 'idb';

export type IdbStoreSchema = {
  name: string;
  keyPath: string;
  indexes?: readonly string[];
};

export type IdbDatabase = {
  read: <T>(store: string, action: (objectStore: IDBObjectStore) => IDBRequest<T>) => Promise<T>;
  write: (store: string, action: (objectStore: IDBObjectStore) => void) => Promise<void>;
  deleteWhere: (store: string, matches: (record: unknown) => boolean) => Promise<void>;
};

const createStores = (db: IDBPDatabase, stores: readonly IdbStoreSchema[]): void => {
  for (const { name, keyPath, indexes = [] } of stores) {
    if (db.objectStoreNames.contains(name)) continue;
    const store = db.createObjectStore(name, { keyPath });
    for (const index of indexes) store.createIndex(index, index);
  }
};

export const openIdb = (name: string, version: number, stores: readonly IdbStoreSchema[]): IdbDatabase => {
  let dbPromise: Promise<IDBPDatabase> | null = null;

  const connect = async (): Promise<IDBPDatabase> => {
    if (typeof indexedDB === 'undefined') throw new Error('IndexedDB is not available in this browser');
    const db = await openDB(name, version, { upgrade: (upgrading) => createStores(upgrading, stores) });
    db.addEventListener('versionchange', () => {
      db.close();
      dbPromise = null;
    });
    return db;
  };

  const open = (): Promise<IDBPDatabase> => {
    dbPromise ??= connect().catch((error: unknown) => {
      dbPromise = null;
      throw error;
    });
    return dbPromise;
  };

  const read: IdbDatabase['read'] = async (store, action) => {
    const db = await open();
    const transaction = db.transaction(store, 'readonly');
    const [result] = await Promise.all([wrap(action(unwrap(transaction.objectStore(store)))), transaction.done]);
    return result;
  };

  const write: IdbDatabase['write'] = async (store, action) => {
    const db = await open();
    const transaction = db.transaction(store, 'readwrite');
    action(unwrap(transaction.objectStore(store)));
    await transaction.done;
  };

  const deleteWhere: IdbDatabase['deleteWhere'] = async (store, matches) => {
    const db = await open();
    const transaction = db.transaction(store, 'readwrite');
    for (let cursor = await transaction.store.openCursor(); cursor; cursor = await cursor.continue()) {
      if (matches(cursor.value)) await cursor.delete();
    }
    await transaction.done;
  };

  return { read, write, deleteWhere };
};

export const belongsTo =
  (account: string) =>
  (record: unknown): boolean =>
    typeof record === 'object' && record !== null && (record as { account?: unknown }).account === account;

const deleteDatabase = (name: string): Promise<void> =>
  new Promise<void>((resolve, reject) => {
    deleteDB(name, { blocked: () => resolve() }).then(resolve, reject);
  });

export const deleteIdbDatabases = async (matches: (name: string) => boolean): Promise<void> => {
  if (typeof indexedDB?.databases !== 'function') return;
  const names = (await indexedDB.databases()).flatMap(({ name }) => (name && matches(name) ? [name] : []));
  await Promise.all(names.map(deleteDatabase));
};
