import { type Finish, type Item, type Kind, type Status, makeItem } from './model.js';

const plain = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9.]+/g, ' ').trim();
const titleKey = (s: string): string => plain(s).replace(/^(the|a|an) /, '');
export const sameKey = (i: Item): string => `${i.kind} ${titleKey(i.title) || i.title}`;
const touch = (i: Item, v: Partial<Item>): Item => ({ ...i, ...v, updated: Date.now() });

export function findSame(items: Item[], title: string, kind: Kind): Item | undefined {
  const k = titleKey(title);
  return k ? items.find((i) => i.kind === kind && titleKey(i.title) === k) : undefined;
}

export function lastFinish(i: Item): Finish | undefined {
  return i.finishes.reduce<Finish | undefined>((a, b) => (!a || b.date >= a.date ? b : a), undefined);
}

/** Records finishing something. A repeat adds to the same item, so nothing is duplicated. */
export function finish(i: Item, date: string, rating: number | null = i.rating): Item {
  const f: Finish = { date };
  if (i.kind === 'tv') f.season = i.season;
  if (rating !== null) f.rating = rating;
  return touch(i, {
    status: 'done', rating, finishes: [...i.finishes, f],
    episode: i.kind === 'tv' && i.episodes ? i.episodes : i.episode,
    page: i.pages || i.page, percent: i.kind === 'book' ? 100 : i.percent
  });
}

export function start(i: Item): Item {
  if (i.status === 'hold' || i.status === 'dropped') return touch(i, { status: 'now' });
  if (i.status === 'done' && i.kind === 'tv') return touch(i, { status: 'now', season: i.season + 1, episode: 0, episodes: 0 });
  if (i.status === 'done') return touch(i, { status: 'now', page: 0, percent: 0 });
  return touch(i, { status: 'now' });
}

export function setStatus(i: Item, s: Status): Item { return touch(i, { status: s }); }

export function nextEpisode(i: Item): Item {
  return touch(i, { episode: i.episodes ? Math.min(i.episodes, i.episode + 1) : i.episode + 1 });
}

export function bookPercent(i: Item): number {
  return i.pages ? Math.min(100, Math.round((i.page / i.pages) * 100)) : i.percent;
}

export function progressText(i: Item): string {
  if (i.kind === 'tv') return i.episodes ? `Season ${i.season}, ${i.episode} of ${i.episodes} watched` : i.episode ? `Season ${i.season}, episode ${i.episode}` : `Season ${i.season}`;
  if (i.kind === 'book') return `${bookPercent(i)}% read`;
  return 'Started';
}

// ---- search

function near(a: string, b: string): boolean {
  // One wrong, missing or extra letter, for words of five letters or more.
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

const KIND_WORDS: Record<Kind, string> = { film: 'film films movie', tv: 'tv show series', book: 'book books' };
const memo = new WeakMap<Item, string>();
function haystack(i: Item): string {
  let s = memo.get(i);
  if (s === undefined) { s = plain([i.title, i.by, i.year, i.note, i.where, i.from, i.tags.join(' '), KIND_WORDS[i.kind]].join(' ')); memo.set(i, s); }
  return s;
}

/** Every word must match. A bare number from 5 to 10 also means "rated this or higher". */
export function matches(i: Item, query: string): boolean {
  const words = plain(query).split(' ').filter(Boolean);
  const hay = haystack(i);
  let split: string[] | undefined;
  return words.every((w) => {
    if (hay.includes(w)) return true;
    if (/^\d+(\.5)?$/.test(w) && +w >= 5 && +w <= 10) return i.rating !== null && i.rating >= +w;
    return w.length >= 5 && (split ??= hay.split(' ')).some((h) => h.length >= 4 && near(w, h));
  });
}

export interface Filter { kind?: Kind | undefined; query?: string; status?: Status | undefined; best?: boolean; recommended?: boolean }

export function select(items: Item[], f: Filter): Item[] {
  return items.filter((i) => (!f.kind || i.kind === f.kind) && (!f.status || i.status === f.status) && (!f.best || (i.rating ?? 0) >= 8) && (!f.recommended || i.recommend) && (!f.query || matches(i, f.query)));
}

export function byRating(a: Item, b: Item): number { return (b.rating ?? 0) - (a.rating ?? 0) || a.title.localeCompare(b.title); }

/** History, newest first, in month groups. Year-only dates follow that year's months; unknown dates come last. */
export function timeline(items: Item[]): { key: string; items: Item[] }[] {
  const rows = items.map((i) => ({ i, d: lastFinish(i)?.date ?? '' }));
  const rank = (d: string): string => (d.length === 4 ? d + '-00' : d);
  rows.sort((a, b) => rank(b.d).localeCompare(rank(a.d)) || b.i.created - a.i.created);
  const out: { key: string; items: Item[] }[] = [];
  for (const { i, d } of rows) {
    const key = d.slice(0, 7);
    if (out.at(-1)?.key !== key) out.push({ key, items: [] });
    out.at(-1)!.items.push(i);
  }
  return out;
}

/** "Oppenheimer, 9" or "Piranesi" per line. Reports what is new and what you already have. */
export function parseLines(textIn: string, kind: Kind, items: Item[]): { fresh: Item[]; known: string[] } {
  const fresh: Item[] = [], known: string[] = [], at = Date.now();
  const have = new Set(items.filter((i) => i.kind === kind).map((i) => titleKey(i.title)));
  for (const line of textIn.split(/\r?\n/)) {
    const m = /^(.*?)(?:\s*[,\t]\s*(\d{1,2}(?:\.5)?)(?:\/10)?)?\s*$/.exec(line.trim());
    let title = m?.[1]?.trim() ?? '', rating: string | null = m?.[2] ?? null;
    if (rating && (+rating < 1 || +rating > 10)) { title = line.trim(); rating = null; }
    if (!title) continue;
    const key = titleKey(title) || title;
    if (have.has(key)) known.push(title);
    else { have.add(key); fresh.push(makeItem({ kind, title, rating, status: 'done', finishes: [{ date: '' }], created: at - fresh.length })); }
  }
  return { fresh, known };
}
