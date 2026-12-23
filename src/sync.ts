import { type Finish, type Item, makeItem } from './model.js';
import { addPeople, sameKey, yearFor } from './library.js';
import { type Keys, keysFrom } from './code.js';

/** What this device knows about the synced copy. `seen` holds each title's server number and the `updated` it had there. */
export interface Link { code: string; cursor: number; seen: Record<string, [seq: number, updated: number, gone?: 1]>; gone: Record<string, number>; at: number; passkey?: 1 }
export const newLink = (code: string): Link => ({ code, cursor: 0, seen: {}, gone: {}, at: 0 });

export interface Host { url: string; link: Link; items: () => Item[]; apply: (put: Item[], drop: string[]) => Promise<void>; save: () => void; fetch?: typeof fetch }
export class SyncError extends Error { constructor(readonly why: 'offline' | 'unknown' | 'full' | 'server') { super(why); } }
interface Row { k: string; seq: number; v: string }
interface Gone { id: string; gone: true; updated: number }

export async function call<T>(host: Pick<Host, 'url' | 'fetch'>, keys: Keys, path: string, body: unknown = {}, again = true): Promise<T> {
  let r: Response;
  try { r = await (host.fetch ?? fetch)(`${host.url}/v1/${path}`, { method: 'POST', headers: { authorization: `Bearer ${keys.token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw new SyncError('offline'); }
  const data = await r.json().catch(() => ({})) as T & { error?: string };
  if (r.ok) return data;
  if (r.status === 503 && data.error === 'retry' && again) return call(host, keys, path, body, false);
  throw new SyncError(data.error === 'unknown' || data.error === 'full' ? data.error : 'server');
}

const text = (i: Item): string => JSON.stringify(makeItem({ ...i }));
const sameTitle = (i: Item): string => `${sameKey(i)} (${yearFor(i)})`;

/** Joins one title that was added on two devices. Both devices get the same answer whichever way round they do it. */
export function combine(a: Item, b: Item): Item {
  const [n, o] = a.updated > b.updated || (a.updated === b.updated && a.id < b.id) ? [a, b] : [b, a];
  const dates = new Map<string, Finish>();
  for (const f of [...o.finishes, ...n.finishes]) { const k = `${f.date} ${f.season ?? ''}`; dates.set(k, { ...dates.get(k), ...f }); }
  // "Date not known" adds nothing once there is a real date for the same season.
  const known = [...dates.values()], finishes = known.filter((f) => f.date || !known.some((x) => x.date && x.season === f.season));
  const note = !o.note || n.note.includes(o.note) ? n.note : o.note.includes(n.note) ? o.note : `${o.note}\n${n.note}`;
  const lead = n.status === 'want' && o.status !== 'want' ? o : n;
  return makeItem({
    ...n, id: a.id < b.id ? a.id : b.id, by: n.by || o.by, year: n.year || o.year, where: n.where || o.where, from: addPeople(o.from, n.from), note, finishes,
    rating: n.rating ?? o.rating, tags: [...o.tags, ...n.tags], recommend: n.recommend || o.recommend, spoiler: n.spoiler || o.spoiler,
    status: lead.status, season: lead.season, episode: lead.episode, episodes: lead.episodes || n.episodes || o.episodes, page: lead.page, pages: n.pages || o.pages, percent: lead.percent,
    created: Math.min(a.created, b.created), updated: Math.max(a.updated, b.updated) + 1
  });
}

/** Works out what a page of news from the server changes here. Changes `link`, but not the items. */
export function merge(link: Link, items: Item[], news: { seq: number; data: Item | Gone }[]): { put: Item[]; drop: string[] } {
  const here = new Map(items.map((i) => [i.id, i])), twins = new Map(items.map((i) => [sameTitle(i), i.id]));
  const put = new Map<string, Item>(), drop = new Set<string>();
  const keep = (i: Item): void => { here.set(i.id, i); twins.set(sameTitle(i), i.id); put.set(i.id, i); drop.delete(i.id); };
  const lose = (id: string): void => { const i = here.get(id); if (i && twins.get(sameTitle(i)) === id) twins.delete(sameTitle(i)); here.delete(id); put.delete(id); drop.add(id); };
  for (const { seq, data } of news) {
    const id = data.id, mine = here.get(id);
    if ('gone' in data) {
      if (mine && mine.updated <= data.updated) lose(id);
      if (!here.has(id)) delete link.gone[id];
      link.seen[id] = [seq, data.updated, 1];
      continue;
    }
    link.seen[id] = [seq, data.updated];
    if (mine) {
      if (data.updated > mine.updated) keep(data);
      else if (data.updated === mine.updated && text(data) !== text(mine)) { if (text(data) > text(mine)) keep(data); else link.seen[id] = [seq, data.updated - 1]; }
      continue;
    }
    if ((link.gone[id] ?? -1) >= data.updated) continue; // deleted here since, and about to be sent
    delete link.gone[id];
    const twin = here.get(twins.get(sameTitle(data)) ?? '');
    if (!twin) { keep(data); continue; }
    const one = combine(data, twin), spare = one.id === data.id ? twin.id : data.id;
    if (spare === twin.id) lose(spare);
    if (link.seen[spare]) link.gone[spare] = one.updated;
    keep(one);
  }
  return { put: [...put.values()], drop: [...drop] };
}

/** Brings this device and the synced copy level. Safe to stop at any point and run again. */
export async function sync(host: Host): Promise<void> {
  const { link } = host, keys = await keysFrom(link.code);
  const mine = (): Item[] => host.items().filter((i) => !i.example);
  const now = new Map(mine().map((i) => [i.id, i]));
  for (const id of Object.keys(link.gone)) if (now.has(id)) delete link.gone[id];
  // Missing or old here without being deleted means this device lost data. Fetch it again; never tell the others to delete it.
  for (const [id, [, updated, gone]] of Object.entries(link.seen)) if (!gone && link.gone[id] === undefined && (now.get(id)?.updated ?? -1) < updated) { delete link.seen[id]; link.cursor = 0; }

  for (let round = 0; round < 8; round++) {
    for (let more = true; more;) {
      const page = await call<{ items: Row[]; more: boolean }>(host, keys, 'pull', { since: link.cursor });
      const known = new Set(Object.values(link.seen).map((s) => s[0]));
      const news = (await Promise.all(page.items.filter((r) => !known.has(r.seq)).map(async (r) => {
        const d = await keys.open(r.k, r.v) as Partial<Item> & Partial<Gone>;
        if (typeof d.id !== 'string' || typeof d.updated !== 'number') return [];
        if (d.gone) return [{ seq: r.seq, data: { id: d.id, gone: true, updated: d.updated } as Gone }];
        const i = makeItem(d); return i.id === d.id && i.title ? [{ seq: r.seq, data: i }] : [];
      }))).flat();
      const { put, drop } = merge(link, mine(), news);
      if (put.length || drop.length) await host.apply(put, drop);
      link.cursor = page.items.at(-1)?.seq ?? link.cursor; more = page.more; host.save();
    }
    const out: { id: string; updated: number; gone?: 1; data: Item | Gone }[] = [
      ...mine().filter((i) => { const s = link.seen[i.id]; return !s || i.updated > s[1]; }).map((i) => ({ id: i.id, updated: i.updated, data: i })),
      ...Object.entries(link.gone).map(([id, updated]) => ({ id, updated, gone: 1 as const, data: { id, gone: true as const, updated } }))
    ];
    if (!out.length) { link.at = Date.now(); host.save(); return; }
    while (out.length) {
      const batch = new Map<string, (typeof out)[number]>(), put: { k: string; base: number; v: string }[] = [];
      for (let size = 0; out.length && put.length < 100 && size < 400000;) { const o = out.shift()!, k = await keys.name(o.id), v = await keys.seal(k, o.data); batch.set(k, o); put.push({ k, base: link.seen[o.id]?.[0] ?? 0, v }); size += v.length; }
      const { done } = await call<{ done: { k: string; seq: number }[] }>(host, keys, 'push', { put });
      for (const { k, seq } of done) {
        const o = batch.get(k)!; link.seen[o.id] = o.gone ? [seq, o.updated, 1] : [seq, o.updated];
        if (o.gone && link.gone[o.id] === o.updated) delete link.gone[o.id];
      }
      host.save();
    }
  }
  throw new SyncError('server');
}
