import { type Finish, type Item, type Kind } from './model.js';
import { byRating, people as names } from './library.js';

export interface Year {
  year: string; counts: Record<Kind, number>; months: number[]; split: Record<Kind, number[]>; noMonth: number;
  average: number | null; again: number; pages: number; pagesKnown: number;
  best: Item[]; top: Partial<Record<Kind, Item>>; places: [string, number][]; people: [string, number][];
}

export function years(items: Item[], now = new Date().getFullYear()): string[] {
  const s = new Set<string>([String(now)]);
  for (const i of items) for (const f of i.finishes) if (f.date) s.add(f.date.slice(0, 4));
  return [...s].sort().reverse();
}

export function yearOf(items: Item[], year: string): Year {
  const counts: Record<Kind, number> = { film: 0, tv: 0, book: 0 };
  const months: number[] = new Array(12).fill(0);
  const none = (): number[] => new Array(12).fill(0), split: Record<Kind, number[]> = { film: none(), tv: none(), book: none() };
  let noMonth = 0, again = 0, pages = 0, pagesKnown = 0;
  const ratings: number[] = [], seen: Item[] = [];
  const places = new Map<string, number>(), people = new Map<string, number>();
  for (const i of items) {
    const here: Finish[] = i.finishes.filter((f) => f.date.startsWith(year));
    if (!here.length) continue;
    seen.push(i);
    const keys = new Set<number>();
    const earlier = i.finishes.filter((f) => f.date && f.date.slice(0, 4) < year);
    for (const f of earlier) keys.add(f.season ?? 0);
    for (const f of here) {
      counts[i.kind]++;
      const m = +f.date.slice(5, 7);
      if (m) { months[m - 1]!++; split[i.kind][m - 1]!++; } else noMonth++;
      if (keys.has(f.season ?? 0)) again++; else keys.add(f.season ?? 0);
      const r = f.rating ?? i.rating;
      if (r) ratings.push(r);
      if (i.kind === 'book' && i.pages) { pages += i.pages; pagesKnown++; }
      if (i.where) places.set(i.where, (places.get(i.where) ?? 0) + 1);
    }
    for (const n of names(i.from)) people.set(n, (people.get(n) ?? 0) + 1);
  }
  const best = seen.filter((i) => i.rating !== null).sort(byRating);
  const top: Partial<Record<Kind, Item>> = {};
  for (const i of best) top[i.kind] ??= i;
  const rank = (m: Map<string, number>): [string, number][] => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 4);
  return { year, counts, months, split, noMonth, again, pages, pagesKnown, best, top, places: rank(places), people: rank(people), average: ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 : null };
}
