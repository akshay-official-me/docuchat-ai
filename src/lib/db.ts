// Tiny IndexedDB wrapper: the library (documents) and chat history live only in this browser.
// Every call degrades to a no-op if IndexedDB is unavailable (private mode, old browsers).
import type { StoredDoc, Turn } from "./types";

const NAME = "docuchat", VERSION = 2;
let opened: Promise<IDBDatabase | null> | null = null;

function open(): Promise<IDBDatabase | null> {
  if (opened) return opened;
  opened = new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const req = indexedDB.open(NAME, VERSION);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains("docs")) req.result.createObjectStore("docs", { keyPath: "id" });
        if (!req.result.objectStoreNames.contains("chat")) req.result.createObjectStore("chat");
        if (!req.result.objectStoreNames.contains("vecs")) req.result.createObjectStore("vecs");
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
/** One transaction: the document and its saved embeddings go together (a reload right after Remove must not resurrect it). */
export function deleteDoc(id: string): Promise<void> {
  return open().then((db) => new Promise<void>((resolve) => {
    if (!db) return resolve();
    try {
      const tx = db.transaction(["docs", "vecs"], "readwrite");
      tx.objectStore("docs").delete(id);
      tx.objectStore("vecs").delete(IDBKeyRange.bound(`${id}:`, `${id}:\uffff`));
      tx.oncomplete = tx.onerror = tx.onabort = () => resolve();
    } catch { resolve(); }
  }));
}
export const loadChat = async (): Promise<Turn[]> => (await run<Turn[] | undefined>("chat", "readonly", (s) => s.get("main"), undefined)) ?? [];
export const saveChat = (turns: Turn[]) => run("chat", "readwrite", (s) => s.put(turns, "main"), undefined);
// Saved passage embeddings, keyed by chunk id. The value carries a hash of the text and the model name, so edited text or a model change is never served stale.
export const EMBED_MODEL = "all-MiniLM-L6-v2";
export const textHash = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return `${EMBED_MODEL}:${t.length}:${(h >>> 0).toString(36)}`; };
export type SavedVec = { h: string; v: Float32Array };
export function getVecs(ids: string[]): Promise<Map<string, SavedVec>> {
  return open().then((db) => new Promise<Map<string, SavedVec>>((resolve) => {
    const out = new Map<string, SavedVec>();
    if (!db || !ids.length) return resolve(out);
    try {
      const tx = db.transaction("vecs", "readonly"), st = tx.objectStore("vecs");
      for (const id of ids) { const r = st.get(id); r.onsuccess = () => { if (r.result) out.set(id, r.result as SavedVec); }; }
      tx.oncomplete = () => resolve(out);
      tx.onerror = tx.onabort = () => resolve(new Map());
    } catch { resolve(new Map()); }
  }));
}
export function putVecs(entries: { id: string; h: string; v: Float32Array }[]): Promise<void> {
  return open().then((db) => new Promise<void>((resolve) => {
    if (!db || !entries.length) return resolve();
    try {
      const tx = db.transaction("vecs", "readwrite"), st = tx.objectStore("vecs");
      for (const e of entries) st.put({ h: e.h, v: e.v }, e.id);
      tx.oncomplete = tx.onerror = tx.onabort = () => resolve();
    } catch { resolve(); }
  }));
}
export async function clearAll() {
  await run("vecs", "readwrite", (s) => s.clear(), undefined);
  await run("docs", "readwrite", (s) => s.clear(), undefined);
  await run("chat", "readwrite", (s) => s.clear(), undefined);
}
