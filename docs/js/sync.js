import { makeItem } from './model.js';
import { addPeople, sameKey, yearFor } from './library.js';
import { keysFrom } from './code.js';
export const newLink = (code) => ({ code, cursor: 0, seen: {}, gone: {}, at: 0 });
export class SyncError extends Error {
    why;
    constructor(why) {
        super(why);
        this.why = why;
    }
}
export async function call(host, keys, path, body = {}, again = true) {
    let r;
    try {
        r = await (host.fetch ?? fetch)(`${host.url}/v1/${path}`, { method: 'POST', headers: { authorization: `Bearer ${keys.token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    }
    catch {
        throw new SyncError('offline');
    }
    const data = await r.json().catch(() => ({}));
    if (r.ok)
        return data;
    if (r.status === 503 && data.error === 'retry' && again)
        return call(host, keys, path, body, false);
    throw new SyncError(data.error === 'unknown' || data.error === 'full' ? data.error : 'server');
}
const text = (i) => JSON.stringify(makeItem({ ...i }));
const sameTitle = (i) => `${sameKey(i)} (${yearFor(i)})`;
/** Joins one title that was added on two devices. Both devices get the same answer whichever way round they do it. */
export function combine(a, b) {
    const [n, o] = a.updated > b.updated || (a.updated === b.updated && a.id < b.id) ? [a, b] : [b, a];
    const dates = new Map();
    for (const f of [...o.finishes, ...n.finishes]) {
        const k = `${f.date} ${f.season ?? ''}`;
        dates.set(k, { ...dates.get(k), ...f });
    }
    // "Date not known" adds nothing once there is a real date for the same season.
    const known = [...dates.values()], finishes = known.filter((f) => f.date || !known.some((x) => x.date && x.season === f.season));
    const note = !o.note || n.note.includes(o.note) ? n.note : o.note.includes(n.note) ? o.note : `${o.note}\n${n.note}`;
    const lead = n.status === 'want' && o.status !== 'want' ? o : n;
    return makeItem({
        ...n, id: a.id < b.id ? a.id : b.id, by: n.by || o.by, year: n.year || o.year, where: n.where || o.where, from: addPeople(o.from, n.from), note, finishes,
        rating: n.rating ?? o.rating, tags: [...o.tags, ...n.tags], recommend: n.recommend || o.recommend, spoiler: n.spoiler || o.spoiler,
        status: lead.status, season: lead.season, episode: lead.episode, episodes: lead.episodes || n.episodes || o.episodes, page: lead.page, pages: n.pages || o.pages, percent: lead.percent,
        created: Math.min(a.created, b.created), updated: Math.max(a.updated, b.updated) + 1
    });
}
/** Works out what a page of news from the server changes here. Changes `link`, but not the items. */
export function merge(link, items, news) {
    const here = new Map(items.map((i) => [i.id, i])), twins = new Map(items.map((i) => [sameTitle(i), i.id]));
    const put = new Map(), drop = new Set();
    const keep = (i) => { here.set(i.id, i); twins.set(sameTitle(i), i.id); put.set(i.id, i); drop.delete(i.id); };
    const lose = (id) => { const i = here.get(id); if (i && twins.get(sameTitle(i)) === id)
        twins.delete(sameTitle(i)); here.delete(id); put.delete(id); drop.add(id); };
    for (const { seq, data } of news) {
        const id = data.id, mine = here.get(id);
        if ('gone' in data) {
            if (mine && mine.updated <= data.updated)
                lose(id);
            if (!here.has(id))
                delete link.gone[id];
            link.seen[id] = [seq, data.updated, 1];
            continue;
        }
        link.seen[id] = [seq, data.updated];
        if (mine) {
            if (data.updated > mine.updated)
                keep(data);
            else if (data.updated === mine.updated && text(data) !== text(mine)) {
                if (text(data) > text(mine))
                    keep(data);
                else
                    link.seen[id] = [seq, data.updated - 1];
            }
            continue;
        }
        if ((link.gone[id] ?? -1) >= data.updated)
            continue; // deleted here since, and about to be sent
        delete link.gone[id];
        const twin = here.get(twins.get(sameTitle(data)) ?? '');
        if (!twin) {
            keep(data);
            continue;
        }
        const one = combine(data, twin), spare = one.id === data.id ? twin.id : data.id;
        if (spare === twin.id)
            lose(spare);
        if (link.seen[spare])
            link.gone[spare] = one.updated;
        keep(one);
    }
    return { put: [...put.values()], drop: [...drop] };
}
/** Brings this device and the synced copy level. Safe to stop at any point and run again. */
export async function sync(host) {
    const { link } = host, keys = await keysFrom(link.code);
    const mine = () => host.items().filter((i) => !i.example);
    const now = new Map(mine().map((i) => [i.id, i]));
    for (const id of Object.keys(link.gone))
        if (now.has(id))
            delete link.gone[id];
    // Missing or old here without being deleted means this device lost data. Fetch it again; never tell the others to delete it.
    for (const [id, [, updated, gone]] of Object.entries(link.seen))
        if (!gone && link.gone[id] === undefined && (now.get(id)?.updated ?? -1) < updated) {
            delete link.seen[id];
            link.cursor = 0;
        }
    for (let round = 0; round < 8; round++) {
        for (let more = true; more;) {
            const page = await call(host, keys, 'pull', { since: link.cursor });
            const known = new Set(Object.values(link.seen).map((s) => s[0]));
            const news = (await Promise.all(page.items.filter((r) => !known.has(r.seq)).map(async (r) => {
                const d = await keys.open(r.k, r.v);
                if (typeof d.id !== 'string' || typeof d.updated !== 'number')
                    return [];
                if (d.gone)
                    return [{ seq: r.seq, data: { id: d.id, gone: true, updated: d.updated } }];
                const i = makeItem(d);
                return i.id === d.id && i.title ? [{ seq: r.seq, data: i }] : [];
            }))).flat();
            const { put, drop } = merge(link, mine(), news);
            if (put.length || drop.length)
                await host.apply(put, drop);
            link.cursor = page.items.at(-1)?.seq ?? link.cursor;
            more = page.more;
            host.save();
        }
        const out = [
            ...mine().filter((i) => { const s = link.seen[i.id]; return !s || i.updated > s[1]; }).map((i) => ({ id: i.id, updated: i.updated, data: i })),
            ...Object.entries(link.gone).map(([id, updated]) => ({ id, updated, gone: 1, data: { id, gone: true, updated } }))
        ];
        if (!out.length) {
            link.at = Date.now();
            host.save();
            return;
        }
        while (out.length) {
            const batch = new Map(), put = [];
            for (let size = 0; out.length && put.length < 100 && size < 400000;) {
                const o = out.shift(), k = await keys.name(o.id), v = await keys.seal(k, o.data);
                batch.set(k, o);
                put.push({ k, base: link.seen[o.id]?.[0] ?? 0, v });
                size += v.length;
            }
            const { done } = await call(host, keys, 'push', { put });
            for (const { k, seq } of done) {
                const o = batch.get(k);
                link.seen[o.id] = o.gone ? [seq, o.updated, 1] : [seq, o.updated];
                if (o.gone && link.gone[o.id] === o.updated)
                    delete link.gone[o.id];
            }
            host.save();
        }
    }
    throw new SyncError('server');
}
