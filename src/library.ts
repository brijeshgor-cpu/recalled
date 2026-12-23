import { type Finish, type Item, type Kind, type Status, makeItem } from './model.js';

// Accents go, but the letters and vowel marks of every script stay.
const plain = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/['’]/g, '').replace(/[^\p{L}\p{M}\p{N}.]+/gu, ' ').trim();
const touch = (i: Item, v: Partial<Item>): Item => ({ ...i, ...v, updated: Date.now() });

// ---- telling titles apart

/** 'Dune (2021)' is Dune, from 2021. A year anywhere else is part of the title. */
export function splitYear(title: string): { title: string; year: string } {
  const m = /^(.*\S)\s*\((\d{4})\)$/.exec(title.trim());
  return m ? { title: m[1]!, year: m[2]! } : { title: title.trim(), year: '' };
}
const nameKey = (kind: Kind, title: string): string => { const t = splitYear(title).title; return `${kind} ${plain(t).replace(/^(the|a|an) /, '') || t}`; };
const keys = new WeakMap<Item, string>();
export function sameKey(i: Item): string { let k = keys.get(i); if (k === undefined) { k = nameKey(i.kind, i.title); keys.set(i, k); } return k; }
export const yearFor = (i: Item): string => i.year || splitYear(i.title).year;

export function findSame(items: Item[], title: string, kind: Kind): Item | undefined { return decide(items, { title, kind, match: '', year: '' }).same; }

export interface Decision { title: string; year: string; matches: Item[]; same: Item | undefined; ready: boolean }
/** Works out what a typed title refers to. `match` is the id you chose, 'new' for a different one, or '' if you haven't said. */
export function decide(items: Item[], d: { title: string; kind: Kind; match: string; year: string }): Decision {
  const typed = splitYear(d.title), key = nameKey(d.kind, d.title);
  const matches = typed.title ? items.filter((i) => sameKey(i) === key) : [];
  if (!matches.length) return { ...typed, matches, same: undefined, ready: !!typed.title };
  const exact = typed.year ? matches.find((i) => yearFor(i) === typed.year) ?? matches.find((i) => !yearFor(i)) : matches[0];
  const same = d.match === 'new' ? undefined : matches.find((i) => i.id === d.match) ?? exact;
  const year = d.year.trim() || typed.year;
  return { title: typed.title, year, matches, same, ready: !!same || (/^\d{4}$/.test(year) && !matches.some((i) => yearFor(i) === year)) };
}

/** The ids of titles that share a name with another of the same type, so lists can show their year. */
export function twins(items: Item[]): Set<string> {
  const first = new Map<string, string>(), out = new Set<string>();
  for (const i of items) { const k = sameKey(i), f = first.get(k); if (f === undefined) first.set(k, i.id); else { out.add(f); out.add(i.id); } }
  return out;
}

/** Answers "is this already here?" for long lists. A missing year on either side counts as a match. */
export function register(items: Item[]): { has: (i: Item) => boolean; add: (i: Item) => void } {
  const seen = new Map<string, string[]>();
  const add = (i: Item): void => { const k = sameKey(i), y = seen.get(k); if (y) y.push(yearFor(i)); else seen.set(k, [yearFor(i)]); };
  items.forEach(add);
  return { add, has: (i) => { const y = yearFor(i); return (seen.get(sameKey(i)) ?? []).some((o) => !o || !y || o === y); } };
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

// ---- who recommended it

/** The people in "Recommended by". Commas separate them. */
export const people = (from: string): string[] => from.split(',').map((n) => n.trim()).filter(Boolean);
const samePerson = (a: string, b: string): boolean => plain(a) === plain(b);
export const saidBy = (from: string, name: string): boolean => people(from).some((n) => samePerson(n, name));
/** Adds people without repeating anyone. */
export function addPeople(from: string, more: string): string {
  return people(more).reduce((all, n) => (saidBy(all, n) ? all : all ? `${all}, ${n}` : n), from);
}

export interface Person { name: string; items: Item[]; waiting: number; average: number | null }
/** Everything other people recommended, grouped by who said it. The latest tip comes first. */
export function byPerson(items: Item[]): Person[] {
  const groups = new Map<string, { name: string; items: Item[] }>();
  for (const i of [...items].sort((a, b) => b.created - a.created)) for (const n of people(addPeople('', i.from))) {
    const k = plain(n) || n, g = groups.get(k);
    if (g) g.items.push(i); else groups.set(k, { name: n, items: [i] });
  }
  return [...groups.values()].map((g) => {
    const rated = g.items.filter((i) => i.status === 'done' && i.rating !== null), waiting = g.items.filter((i) => i.status === 'want');
    return { name: g.name, items: [...waiting, ...g.items.filter((i) => i.status !== 'want')], waiting: waiting.length, average: rated.length ? Math.round((rated.reduce((a, i) => a + i.rating!, 0) / rated.length) * 10) / 10 : null };
  });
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
  if (!words.length) return i.title.includes(query.trim());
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

/** "Oppenheimer, 9", "Dune (2021), 9" or "Piranesi" per line. Reports what is new and what you already have. */
export function parseLines(textIn: string, kind: Kind, items: Item[]): { fresh: Item[]; known: string[] } {
  const fresh: Item[] = [], known: string[] = [], at = Date.now();
  const have = register(items);
  for (const line of textIn.split(/\r?\n/)) {
    const m = /^(.*?)(?:\s*[,\t]\s*(\d{1,2}(?:\.5)?)(?:\/10)?)?\s*$/.exec(line.trim());
    let title = m?.[1]?.trim() ?? '', rating: string | null = m?.[2] ?? null;
    if (rating && (+rating < 1 || +rating > 10)) { title = line.trim(); rating = null; }
    if (!title) continue;
    const i = makeItem({ kind, ...splitYear(title), rating, status: 'done', finishes: [{ date: '' }], created: at - fresh.length });
    if (have.has(i)) known.push(title);
    else { have.add(i); fresh.push(i); }
  }
  return { fresh, known };
}
