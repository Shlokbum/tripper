// Files kept on the phone.
//
// A boarding pass is needed at the gate, which is where signal is worst. Every
// file is stored here when it's uploaded or first viewed, and every file of the
// trip is fetched here in the background whenever the app opens online — so
// once you've opened the app with signal, your documents open without it.
//
// IndexedDB, because files are too big for localStorage. Every call fails soft:
// a private window or full disk means files load from the network instead.

const DB = "tripper";
const STORE = "files";

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") return resolve(null);
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T | undefined> {
  const db = await open();
  if (!db) return undefined;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      req.onsuccess = () => resolve(req.result as T);
      req.onerror = () => resolve(undefined);
      tx.oncomplete = () => db.close();
    } catch {
      resolve(undefined);
    }
  });
}

export const docCache = {
  get: (id: string) => run<Blob>("readonly", (s) => s.get(id)),
  put: (id: string, blob: Blob) => run<IDBValidKey>("readwrite", (s) => s.put(blob, id)),
  del: (id: string) => run<undefined>("readwrite", (s) => s.delete(id)),
  has: async (id: string) => (await run<number>("readonly", (s) => s.count(id))) === 1,
};
