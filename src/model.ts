export type Kind = 'film' | 'tv' | 'book';
export type Status = 'want' | 'now' | 'done' | 'hold' | 'dropped';

/** One time you finished something. `date` is '2026-12-18', '2026-12', '2026' or '' when unknown. */
export interface Finish { date: string; season?: number; rating?: number | null }

export interface Item {
  id: string;
  kind: Kind;
  title: string;
  by: string;
  year: string;
  status: Status;
  rating: number | null;
  note: string;
  spoiler: boolean;
  recommend: boolean;
  where: string;
  from: string;
  tags: string[];
  season: number;
  episode: number;
  episodes: number;
  page: number;
  pages: number;
  percent: number;
  finishes: Finish[];
  example: boolean;
  created: number;
  updated: number;
}

export const KINDS: Kind[] = ['film', 'tv', 'book'];
export const STATUSES: Status[] = ['want', 'now', 'done', 'hold', 'dropped'];
export const KIND_NAME: Record<Kind, string> = { film: 'Film', tv: 'TV', book: 'Book' };
export const KIND_PLURAL: Record<Kind, string> = { film: 'Films', tv: 'TV', book: 'Books' };

export function statusName(s: Status, k: Kind): string {
  if (s === 'want') return k === 'book' ? 'Want to read' : 'Want to watch';
  if (s === 'now') return k === 'book' ? 'Reading' : 'Watching';
  return s === 'done' ? 'Finished' : s === 'hold' ? 'On hold' : 'Gave up';
}

export function ratingWord(r: number): string {
  return ['Terrible', 'Very poor', 'Poor', 'Disappointing', 'Average', 'Decent', 'Good', 'Very good', 'Excellent', 'Exceptional'][Math.floor(r) - 1] ?? '';
}

let last = 0;
export function newId(): string {
  last = Math.max(Date.now(), last + 1);
  return last.toString(36) + Math.floor(Math.random() * 46656).toString(36).padStart(3, '0');
}

const text = (v: unknown, max = 300): string => (typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, max) : '');
const whole = (v: unknown, max = 100000): number => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0; };
export function cleanRating(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Math.round(Number(v) * 2) / 2;
  return n >= 1 && n <= 10 ? n : null;
}
export function cleanDate(v: unknown): string {
  const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(text(v));
  if (!m) return '';
  if (m[2] && (+m[2] < 1 || +m[2] > 12)) return m[1]!;
  if (m[3]) {
    const d = new Date(+m[1]!, +m[2]! - 1, +m[3]);
    if (d.getMonth() !== +m[2]! - 1) return `${m[1]}-${m[2]}`;
  }
  return m[0];
}

/** Turns anything (a form, a backup, an older version's record) into a safe, complete item. */
export function makeItem(v: Partial<Record<keyof Item, unknown>>): Item {
  const now = Date.now();
  const id = text(v.id, 40);
  return {
    id: /^[a-z0-9]+$/i.test(id) ? id : newId(),
    kind: KINDS.includes(v.kind as Kind) ? (v.kind as Kind) : 'film',
    title: text(v.title),
    by: text(v.by), year: text(v.year, 4), where: text(v.where), from: text(v.from),
    status: STATUSES.includes(v.status as Status) ? (v.status as Status) : 'done',
    rating: cleanRating(v.rating),
    note: text(v.note, 20000),
    spoiler: v.spoiler === true, recommend: v.recommend === true, example: v.example === true,
    tags: Array.isArray(v.tags) ? [...new Set(v.tags.map((t) => text(t, 40)).filter(Boolean))].slice(0, 30) : [],
    season: whole(v.season, 200) || 1, episode: whole(v.episode, 5000), episodes: whole(v.episodes, 5000),
    page: whole(v.page), pages: whole(v.pages), percent: Math.min(100, whole(v.percent)),
    finishes: Array.isArray(v.finishes)
      ? v.finishes.filter((f) => f && typeof f === 'object').slice(0, 500).map((f: Record<string, unknown>) => {
          const out: Finish = { date: cleanDate(f.date) };
          if (whole(f.season)) out.season = whole(f.season, 200);
          const r = cleanRating(f.rating); if (r !== null) out.rating = r;
          return out;
        })
      : [],
    created: whole(v.created, 9e15) || now, updated: whole(v.updated, 9e15) || now
  };
}
