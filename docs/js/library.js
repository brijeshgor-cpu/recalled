import { makeItem } from './model.js';
// Accents go, but the letters and vowel marks of every script stay.
const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/['’]/g, '').replace(/[^\p{L}\p{M}\p{N}.]+/gu, ' ').trim();
const touch = (i, v) => ({ ...i, ...v, updated: Date.now() });
// ---- telling titles apart
/** 'Dune (2021)' is Dune, from 2021. A year anywhere else is part of the title. */
export function splitYear(title) {
    const m = /^(.*\S)\s*\((\d{4})\)$/.exec(title.trim());
    return m ? { title: m[1], year: m[2] } : { title: title.trim(), year: '' };
}
const nameKey = (kind, title) => { const t = splitYear(title).title; return `${kind} ${plain(t).replace(/^(the|a|an) /, '') || t}`; };
const keys = new WeakMap();
export function sameKey(i) { let k = keys.get(i); if (k === undefined) {
    k = nameKey(i.kind, i.title);
    keys.set(i, k);
} return k; }
export const yearFor = (i) => i.year || splitYear(i.title).year;
export function findSame(items, title, kind) { return decide(items, { title, kind, match: '', year: '' }).same; }
/** Works out what a typed title refers to. `match` is the id you chose, 'new' for a different one, or '' if you haven't said. */
export function decide(items, d) {
    const typed = splitYear(d.title), key = nameKey(d.kind, d.title);
    const matches = typed.title ? items.filter((i) => sameKey(i) === key) : [];
    if (!matches.length)
        return { ...typed, matches, same: undefined, ready: !!typed.title };
    const exact = typed.year ? matches.find((i) => yearFor(i) === typed.year) ?? matches.find((i) => !yearFor(i)) : matches[0];
    const same = d.match === 'new' ? undefined : matches.find((i) => i.id === d.match) ?? exact;
    const year = d.year.trim() || typed.year;
    return { title: typed.title, year, matches, same, ready: !!same || (/^\d{4}$/.test(year) && !matches.some((i) => yearFor(i) === year)) };
}
/** The ids of titles that share a name with another of the same type, so lists can show their year. */
export function twins(items) {
    const first = new Map(), out = new Set();
    for (const i of items) {
        const k = sameKey(i), f = first.get(k);
        if (f === undefined)
            first.set(k, i.id);
        else {
            out.add(f);
            out.add(i.id);
        }
    }
    return out;
}
/** Answers "is this already here?" for long lists. A missing year on either side counts as a match. */
export function register(items) {
    const seen = new Map();
    const add = (i) => { const k = sameKey(i), y = seen.get(k); if (y)
        y.push(yearFor(i));
    else
        seen.set(k, [yearFor(i)]); };
    items.forEach(add);
    return { add, has: (i) => { const y = yearFor(i); return (seen.get(sameKey(i)) ?? []).some((o) => !o || !y || o === y); } };
}
export function lastFinish(i) {
    return i.finishes.reduce((a, b) => (!a || b.date >= a.date ? b : a), undefined);
}
/** Records finishing something. A repeat adds to the same item, so nothing is duplicated. */
export function finish(i, date, rating = i.rating) {
    const f = { date };
    if (i.kind === 'tv')
        f.season = i.season;
    if (rating !== null)
        f.rating = rating;
    return touch(i, {
        status: 'done', rating, finishes: [...i.finishes, f],
        episode: i.kind === 'tv' && i.episodes ? i.episodes : i.episode,
        page: i.pages || i.page, percent: i.kind === 'book' ? 100 : i.percent
    });
}
export function start(i) {
    if (i.status === 'hold' || i.status === 'dropped')
        return touch(i, { status: 'now' });
    if (i.status === 'done' && i.kind === 'tv')
        return touch(i, { status: 'now', season: i.season + 1, episode: 0, episodes: 0 });
    if (i.status === 'done')
        return touch(i, { status: 'now', page: 0, percent: 0 });
    return touch(i, { status: 'now' });
}
export function setStatus(i, s) { return touch(i, { status: s }); }
export function nextEpisode(i) {
    return touch(i, { episode: i.episodes ? Math.min(i.episodes, i.episode + 1) : i.episode + 1 });
}
export function bookPercent(i) {
    return i.pages ? Math.min(100, Math.round((i.page / i.pages) * 100)) : i.percent;
}
export function progressText(i) {
    if (i.kind === 'tv')
        return i.episodes ? `Season ${i.season}, ${i.episode} of ${i.episodes} watched` : i.episode ? `Season ${i.season}, episode ${i.episode}` : `Season ${i.season}`;
    if (i.kind === 'book')
        return `${bookPercent(i)}% read`;
    return 'Started';
}
// ---- who recommended it
/** The people in "Recommended by". Commas separate them. */
export const people = (from) => from.split(',').map((n) => n.trim()).filter(Boolean);
const samePerson = (a, b) => plain(a) === plain(b);
export const saidBy = (from, name) => people(from).some((n) => samePerson(n, name));
/** Adds people without repeating anyone. */
export function addPeople(from, more) {
    return people(more).reduce((all, n) => (saidBy(all, n) ? all : all ? `${all}, ${n}` : n), from);
}
/** Everything other people recommended, grouped by who said it. The latest tip comes first. */
export function byPerson(items) {
    const groups = new Map();
    for (const i of [...items].sort((a, b) => b.created - a.created))
        for (const n of people(addPeople('', i.from))) {
            const k = plain(n) || n, g = groups.get(k);
            if (g)
                g.items.push(i);
            else
                groups.set(k, { name: n, items: [i] });
        }
    return [...groups.values()].map((g) => {
        const rated = g.items.filter((i) => i.status === 'done' && i.rating !== null), waiting = g.items.filter((i) => i.status === 'want');
        return { name: g.name, items: [...waiting, ...g.items.filter((i) => i.status !== 'want')], waiting: waiting.length, average: rated.length ? Math.round((rated.reduce((a, i) => a + i.rating, 0) / rated.length) * 10) / 10 : null };
    });
}
// ---- search
function near(a, b) {
    // One wrong, missing or extra letter, for words of five letters or more.
    if (Math.abs(a.length - b.length) > 1)
        return false;
    let i = 0;
    while (i < a.length && a[i] === b[i])
        i++;
    const [x, y] = [a.slice(i), b.slice(i)];
    return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}
const KIND_WORDS = { film: 'film films movie', tv: 'tv show series', book: 'book books' };
const memo = new WeakMap();
function haystack(i) {
    let s = memo.get(i);
    if (s === undefined) {
        s = plain([i.title, i.by, i.year, i.note, i.where, i.from, i.tags.join(' '), KIND_WORDS[i.kind]].join(' '));
        memo.set(i, s);
    }
    return s;
}
/** Every word must match. A bare number from 5 to 10 also means "rated this or higher". */
export function matches(i, query) {
    const words = plain(query).split(' ').filter(Boolean);
    if (!words.length)
        return i.title.includes(query.trim());
    const hay = haystack(i);
    let split;
    return words.every((w) => {
        if (hay.includes(w))
            return true;
        if (/^\d+(\.5)?$/.test(w) && +w >= 5 && +w <= 10)
            return i.rating !== null && i.rating >= +w;
        return w.length >= 5 && (split ??= hay.split(' ')).some((h) => h.length >= 4 && near(w, h));
    });
}
export function select(items, f) {
    return items.filter((i) => (!f.kind || i.kind === f.kind) && (!f.status || i.status === f.status) && (!f.best || (i.rating ?? 0) >= 8) && (!f.recommended || i.recommend) && (!f.query || matches(i, f.query)));
}
export function byRating(a, b) { return (b.rating ?? 0) - (a.rating ?? 0) || a.title.localeCompare(b.title); }
/** History, newest first, in month groups. Year-only dates follow that year's months; unknown dates come last. */
export function timeline(items) {
    const rows = items.map((i) => ({ i, d: lastFinish(i)?.date ?? '' }));
    const rank = (d) => (d.length === 4 ? d + '-00' : d);
    rows.sort((a, b) => rank(b.d).localeCompare(rank(a.d)) || b.i.created - a.i.created);
    const out = [];
    for (const { i, d } of rows) {
        const key = d.slice(0, 7);
        if (out.at(-1)?.key !== key)
            out.push({ key, items: [] });
        out.at(-1).items.push(i);
    }
    return out;
}
/** "Oppenheimer, 9", "Dune (2021), 9" or "Piranesi" per line. Reports what is new and what you already have. */
export function parseLines(textIn, kind, items) {
    const fresh = [], known = [], at = Date.now();
    const have = register(items);
    for (const line of textIn.split(/\r?\n/)) {
        const m = /^(.*?)(?:\s*[,\t]\s*(\d{1,2}(?:\.5)?)(?:\/10)?)?\s*$/.exec(line.trim());
        let title = m?.[1]?.trim() ?? '', rating = m?.[2] ?? null;
        if (rating && (+rating < 1 || +rating > 10)) {
            title = line.trim();
            rating = null;
        }
        if (!title)
            continue;
        const i = makeItem({ kind, ...splitYear(title), rating, status: 'done', finishes: [{ date: '' }], created: at - fresh.length });
        if (have.has(i))
            known.push(title);
        else {
            have.add(i);
            fresh.push(i);
        }
    }
    return { fresh, known };
}
