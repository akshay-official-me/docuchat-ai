// Tiny IndexedDB wrapper: the library (documents) and chat history live only in this browser.
// Every call degrades to a no-op if IndexedDB is unavailable (private mode, old browsers).
import type { StoredDoc, Turn } from "./types";

const NAME = "docuchat", VERSION = 1;
let opened: Promise<IDBDatabase | null> | null = null;

function open(): Promise<IDBDatabase | null> {
  if (opened) return opened;
  opened = new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const req = indexedDB.open(NAME, VERSION);
      req.onupgradeneeded = () => {
        req.result.createObjectStore("docs", { keyPath: "id" });
        req.result.createObjectStore("chat");
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
  return opened;
}
/** Test helper: forget the cached connection. */
export function resetDb() { opened = null; }

function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest | void, fallback: T): Promise<T> {
  return open().then((db) => new Promise<T>((resolve) => {
    if (!db) return resolve(fallback);
    try {
      const tx = db.transaction(store, mode);
      const req = fn(tx.objectStore(store));
      tx.oncomplete = () => resolve(req ? (req.result as T) : fallback);
      tx.onerror = tx.onabort = () => resolve(fallback);
    } catch { resolve(fallback); }
  }));
}

export const listDocs = async (): Promise<StoredDoc[]> =>
  ((await run<StoredDoc[]>("docs", "readonly", (s) => s.getAll(), [])) ?? []).sort((a, b) => a.addedAt - b.addedAt);
export const putDoc = (d: StoredDoc) => run("docs", "readwrite", (s) => s.put(d), undefined);
export const deleteDoc = (id: string) => run("docs", "readwrite", (s) => s.delete(id), undefined);
export const loadChat = async (): Promise<Turn[]> => (await run<Turn[] | undefined>("chat", "readonly", (s) => s.get("main"), undefined)) ?? [];
export const saveChat = (turns: Turn[]) => run("chat", "readwrite", (s) => s.put(turns, "main"), undefined);
export async function clearAll() {
  await run("docs", "readwrite", (s) => s.clear(), undefined);
  await run("chat", "readwrite", (s) => s.clear(), undefined);
}
