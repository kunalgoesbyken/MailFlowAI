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

const settle = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const createStores = (db: IDBDatabase, stores: readonly IdbStoreSchema[]): void => {
  for (const { name, keyPath, indexes = [] } of stores) {
    if (db.objectStoreNames.contains(name)) continue;
    const store = db.createObjectStore(name, { keyPath });
    for (const index of indexes) store.createIndex(index, index);
  }
};

export const openIdb = (name: string, version: number, stores: readonly IdbStoreSchema[]): IdbDatabase => {
  let dbPromise: Promise<IDBDatabase> | null = null;

  const open = (): Promise<IDBDatabase> => {
    dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB is not available in this browser'));
        return;
      }
      const request = indexedDB.open(name, version);
      request.onupgradeneeded = () => createStores(request.result, stores);
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      request.onerror = () => reject(request.error);
    }).catch((error) => {
      dbPromise = null;
      throw error;
    });
    return dbPromise;
  };

  const read = async <T>(store: string, action: (objectStore: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
    const db = await open();
    return settle(action(db.transaction(store, 'readonly').objectStore(store)));
  };

  const write = async (store: string, action: (objectStore: IDBObjectStore) => void): Promise<void> => {
    const db = await open();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(store, 'readwrite');
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
      action(transaction.objectStore(store));
    });
  };

  const deleteWhere = (store: string, matches: (record: unknown) => boolean): Promise<void> =>
    write(store, (objectStore) => {
      const cursorRequest = objectStore.openCursor();
      cursorRequest.onsuccess = () => {
        const cursor = cursorRequest.result;
        if (!cursor) return;
        if (matches(cursor.value)) cursor.delete();
        cursor.continue();
      };
    });

  return { read, write, deleteWhere };
};

export const belongsTo =
  (account: string) =>
  (record: unknown): boolean =>
    typeof record === 'object' && record !== null && (record as { account?: unknown }).account === account;

const deleteDatabase = (name: string): Promise<void> =>
  new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onblocked = () => resolve();
    request.onerror = () => reject(request.error);
  });

export const deleteIdbDatabases = async (matches: (name: string) => boolean): Promise<void> => {
  if (typeof indexedDB?.databases !== 'function') return;
  const names = (await indexedDB.databases()).flatMap(({ name }) => (name && matches(name) ? [name] : []));
  await Promise.all(names.map(deleteDatabase));
};
