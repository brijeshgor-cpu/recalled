import { byRating, people as names } from './library.js';
export function years(items, now = new Date().getFullYear()) {
    const s = new Set([String(now)]);
    for (const i of items)
        for (const f of i.finishes)
            if (f.date)
                s.add(f.date.slice(0, 4));
    return [...s].sort().reverse();
}
export function yearOf(items, year) {
    const counts = { film: 0, tv: 0, book: 0 };
    const months = new Array(12).fill(0);
    const none = () => new Array(12).fill(0), split = { film: none(), tv: none(), book: none() };
    let noMonth = 0, again = 0, pages = 0, pagesKnown = 0;
    const ratings = [], seen = [];
    const places = new Map(), people = new Map();
    for (const i of items) {
        const here = i.finishes.filter((f) => f.date.startsWith(year));
        if (!here.length)
            continue;
        seen.push(i);
        const keys = new Set();
        const earlier = i.finishes.filter((f) => f.date && f.date.slice(0, 4) < year);
        for (const f of earlier)
            keys.add(f.season ?? 0);
        for (const f of here) {
            counts[i.kind]++;
            const m = +f.date.slice(5, 7);
            if (m) {
                months[m - 1]++;
                split[i.kind][m - 1]++;
            }
            else
                noMonth++;
            if (keys.has(f.season ?? 0))
                again++;
            else
                keys.add(f.season ?? 0);
            const r = f.rating ?? i.rating;
            if (r)
                ratings.push(r);
            if (i.kind === 'book' && i.pages) {
                pages += i.pages;
                pagesKnown++;
            }
            if (i.where)
                places.set(i.where, (places.get(i.where) ?? 0) + 1);
        }
        for (const n of names(i.from))
            people.set(n, (people.get(n) ?? 0) + 1);
    }
    const best = seen.filter((i) => i.rating !== null).sort(byRating);
    const top = {};
    for (const i of best)
        top[i.kind] ??= i;
    const rank = (m) => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 4);
    return { year, counts, months, split, noMonth, again, pages, pagesKnown, best, top, places: rank(places), people: rank(people), average: ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 : null };
}
