export const emptyDraft = (kind = 'film') => ({ open: false, title: '', kind, status: 'done', when: 'today', date: '', rating: null, more: false, by: '', where: '', from: '', note: '', recommend: false });
export const S = {
    items: [],
    kind: '', query: '', searching: false, chip: '', shown: 90,
    wishKind: '', pick: '',
    recKind: '', chosen: [], ratings: true, where: true, notes: false, image: '',
    year: String(new Date().getFullYear()), month: new Date().getMonth(),
    asking: '', confirm: '', reveal: false, many: '', manyKind: 'film', restore: null, message: '', backupText: '',
    draft: emptyDraft()
};
export const find = (id) => S.items.find((i) => i.id === id);
