import { type Item, type Kind } from './model.js';

export interface Draft {
  open: boolean; title: string; kind: Kind; status: 'done' | 'now' | 'want'; when: 'today' | 'month' | 'year' | 'none' | 'pick';
  date: string; rating: number | null; more: boolean; by: string; where: string; from: string; note: string; recommend: boolean;
}
export const emptyDraft = (kind: Kind = 'film'): Draft => ({ open: false, title: '', kind, status: 'done', when: 'today', date: '', rating: null, more: false, by: '', where: '', from: '', note: '', recommend: false });

export const S = {
  items: [] as Item[],
  kind: '' as '' | Kind, query: '', searching: false, chip: '' as string, shown: 90,
  wishKind: '' as '' | Kind, pick: '',
  recKind: '' as '' | Kind, chosen: [] as string[], ratings: true, where: true, notes: false, image: '',
  year: String(new Date().getFullYear()), month: new Date().getMonth(),
  asking: '', confirm: '', reveal: false, many: '', manyKind: 'film' as Kind, restore: null as null | { add: Item[]; same: number }, message: '', backupText: '',
  draft: emptyDraft()
};
export const find = (id: string): Item | undefined => S.items.find((i) => i.id === id);
