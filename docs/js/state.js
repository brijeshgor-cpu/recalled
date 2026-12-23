import { yearFor } from './library.js';
export const emptyDraft = (kind = 'film') => ({ open: false, title: '', match: '', year: '', kind, status: 'done', when: 'today', date: '', rating: null, more: false, by: '', where: '', from: '', note: '', recommend: false, tip: false });
export const S = {
    items: [], twins: new Set(),
    kind: '', query: '', searching: false, chip: '', shown: 90,
    front: '', wishKind: '', pick: '',
    tipKind: '',
    recKind: '', chosen: [], ratings: true, where: true, notes: false, image: '',
    year: String(new Date().getFullYear()), month: new Date().getMonth(),
    asking: '', confirm: '', reveal: false, many: '', manyKind: 'film', restore: null, message: '', backupText: '',
    link: null, sync: { busy: false, error: '', note: '', show: false, typed: '', passkey: false, byCode: false },
    draft: emptyDraft()
};
/** The title, with its year when another title has the same name. */
export const named = (i) => (S.twins.has(i.id) && i.year && yearFor({ ...i, year: '' }) !== i.year ? `${i.title} (${i.year})` : i.title);
export const find = (id) => S.items.find((i) => i.id === id);
