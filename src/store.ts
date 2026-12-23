import { type Item, makeItem } from './model.js';

/** Everything lives in this browser's own database. Nothing is ever sent anywhere. */
const NAME = 'recalled', VERSION = 1;
let db: IDBDatabase | null = null;
/** False when the browser refuses storage, so the app can say so. */
export let lasting = true;

function open(): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = indexedDB.open(NAME, VERSION);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('items')) r.result.createObjectStore('items', { keyPath: 'id' }); };
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); };
    r.onerror = () => no(r.error);
    r.onblocked = () => no(new Error('blocked'));
  });
}

export async function load(): Promise<Item[]> {
  try {
    db = await open();
    const rows = await new Promise<unknown[]>((ok, no) => { const r = db!.transaction('items').objectStore('items').getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    return rows.map((r) => makeItem(r as Record<string, unknown>));
  } catch { db = null; lasting = false; return []; }
}

function write(f: (s: IDBObjectStore) => void): Promise<void> {
  if (!db) return Promise.resolve();
  return new Promise((ok, no) => { const t = db!.transaction('items', 'readwrite'); f(t.objectStore('items')); t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error); });
}
export const put = (items: Item[]): Promise<void> => write((s) => { for (const i of items) s.put(i); });
export const remove = (ids: string[]): Promise<void> => write((s) => { for (const id of ids) s.delete(id); });
export const clear = (): Promise<void> => write((s) => { s.clear(); });

export function setting(key: string, value?: string): string {
  try { if (value !== undefined) localStorage.setItem('recalled-' + key, value); return localStorage.getItem('recalled-' + key) ?? ''; } catch { return value ?? ''; }
}
