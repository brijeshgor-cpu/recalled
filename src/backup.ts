import { type Item, KIND_NAME, makeItem, statusName } from './model.js';
import { lastFinish, register } from './library.js';

const VERSION = 1;

export function toBackup(items: Item[]): string {
  return JSON.stringify({ app: 'Recalled', version: VERSION, saved: new Date().toISOString(), items: items.filter((i) => !i.example) }, null, 1);
}

export interface Preview { add: Item[]; same: Item[] }

/** Reads a backup without changing anything. `same` holds titles you already have. */
export function readBackup(text: string, items: Item[]): Preview {
  let data: unknown;
  try { data = JSON.parse(text); } catch { throw new Error('This isn’t a Recalled backup. Choose the .json file that Recalled saved.'); }
  const d = data as { app?: unknown; version?: unknown; items?: unknown };
  if (!d || d.app !== 'Recalled' || !Array.isArray(d.items)) throw new Error('This isn’t a Recalled backup. Choose the .json file that Recalled saved.');
  if (Number(d.version) > VERSION) throw new Error('This backup is from a newer version of Recalled. Update the app, then try again.');
  const add: Item[] = [], same: Item[] = [], ids = new Set(items.map((i) => i.id));
  // Something you have that is also in the backup was a separate title there, so it can't stand in for another one.
  const listed = new Set(d.items.map((r: { id?: unknown } | null) => r?.id)), have = register(items.filter((i) => !listed.has(i.id)));
  for (const raw of d.items) {
    if (!raw || typeof raw !== 'object') continue;
    const i = makeItem(raw as Record<string, unknown>);
    if (!i.title) continue;
    if (ids.has(i.id) || have.has(i)) same.push(i);
    else { ids.add(i.id); add.push(i); }
  }
  return { add, same };
}

export function toCsv(items: Item[]): string {
  // A leading = + - @ would run as a formula in a spreadsheet, so it gets a quote mark in front.
  const cell = (v: string | number | null): string => { let s = String(v ?? ''); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const head = ['Title', 'Type', 'By', 'Year', 'Status', 'Rating', 'Finished', 'Times', 'Where', 'Recommended by', 'Would recommend', 'Tags', 'Notes'];
  const rows = items.filter((i) => !i.example).map((i) => [i.title, KIND_NAME[i.kind], i.by, i.year, statusName(i.status, i.kind), i.rating, lastFinish(i)?.date ?? '', i.finishes.length, i.where, i.from, i.recommend ? 'Yes' : '', i.tags.join('; '), i.note]);
  return [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
}
