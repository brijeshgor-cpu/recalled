import { type Item, type Kind } from './model.js';
import { yearFor } from './library.js';
import { type Link } from './sync.js';

export interface Draft {
  open: boolean; title: string; match: string; year: string; kind: Kind; status: 'done' | 'now' | 'want'; when: 'today' | 'month' | 'year' | 'none' | 'pick';
  date: string; rating: number | null; more: boolean; by: string; where: string; from: string; note: string; recommend: boolean;
  /** Noting something another person recommended. */
  tip: boolean;
}
export const emptyDraft = (kind: Kind = 'film'): Draft => ({ open: false, title: '', match: '', year: '', kind, status: 'done', when: 'today', date: '', rating: null, more: false, by: '', where: '', from: '', note: '', recommend: false, tip: false });

export const S = {
  items: [] as Item[], twins: new Set<string>(),
  kind: '' as '' | Kind, query: '', searching: false, chip: '' as string, shown: 90,
  front: '', wishKind: '' as '' | Kind, pick: '',
  tipKind: '' as '' | Kind,
  recKind: '' as '' | Kind, chosen: [] as string[], ratings: true, where: true, notes: false, image: '',
  year: String(new Date().getFullYear()), month: new Date().getMonth(),
  asking: '', confirm: '', reveal: false, many: '', manyKind: 'film' as Kind, restore: null as null | { add: Item[]; same: number }, message: '', backupText: '',
  link: null as Link | null, sync: { busy: false, error: '', note: '', show: false, typed: '', passkey: false, byCode: false },
  draft: emptyDraft()
};
/** The title, with its year when another title has the same name. */
export const named = (i: Item): string => (S.twins.has(i.id) && i.year && yearFor({ ...i, year: '' }) !== i.year ? `${i.title} (${i.year})` : i.title);
export const find = (id: string): Item | undefined => S.items.find((i) => i.id === id);
