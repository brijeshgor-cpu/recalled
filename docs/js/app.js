import { makeItem, cleanDate, cleanRating, ratingWord } from './model.js';
import * as L from './library.js';
import * as store from './store.js';
import { longDate, pickedDate, today } from './dates.js';
import { readBackup, toBackup, toCsv } from './backup.js';
import { shareImage, shareText } from './share.js';
import { yearOf } from './insights.js';
import { VERSION } from './version.js';
import { SYNC_URL } from './config.js';
import { keysFrom, newCode, readCode, showCode } from './code.js';
import { call, newLink, sync, SyncError } from './sync.js';
import { canPasskey, readPasskey, savePasskey } from './passkey.js';
import { canSync } from './views/sync.js';
import { fill, html, icon } from './ui.js';
import { emptyDraft, find, named, S } from './state.js';
import { home, results } from './views/home.js';
import { item } from './views/item.js';
import { add, canSave, sameNote, yearNote } from './views/add.js';
import { chosen, many, options, recommend, tips, wishlist, wishPool, year } from './views/pages.js';
const $ = (q) => document.querySelector(q);
const view = $('#view'), sheet = $('#add'), toastBox = $('#toast');
/** True inside the hosted preview, which blocks downloads. */
const preview = !!document.querySelector('meta[name="recalled-preview"]');
let undo = null, toastTimer = 0, shown = '';
const places = {};
let trail = [];
const route = () => location.hash.slice(1) || 'home';
const openId = () => (route().startsWith('item-') ? route().slice(5) : '');
const go = (r) => { location.hash = r; };
function draw() {
    waiting = false;
    S.twins = L.twins(S.items);
    const r = route(), i = openId() ? find(openId()) : undefined;
    const same = r === shown, focus = same ? document.activeElement : null;
    const key = focus instanceof HTMLElement && view.contains(focus) ? (focus.id ? '#' + focus.id : focus.dataset.do ? `[data-do="${focus.dataset.do}"]${focus.dataset.v !== undefined ? `[data-v="${CSS.escape(focus.dataset.v)}"]` : ''}${focus.dataset.id ? `[data-id="${focus.dataset.id}"]` : ''}` : '') : '';
    const sideways = same ? [...view.querySelectorAll('.tabs')].map((t) => t.scrollLeft) : [];
    view.innerHTML = String(i ? item(i) : r === 'wishlist' ? wishlist() : r === 'tips' ? tips() : r === 'recommend' ? recommend() : r === 'year' ? year() : r === 'many' ? many() : r === 'options' ? options() : home()) + `<p class="version">Recalled ${VERSION}</p>`;
    view.querySelectorAll('.tabs').forEach((t, n) => { t.scrollLeft = sideways[n] ?? 0; });
    const tab = r === 'recommend' ? 'year' : ['wishlist', 'tips', 'year'].includes(r) ? r : 'home';
    document.querySelectorAll('#nav a').forEach((a) => a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + tab));
    document.title = i ? `${i.title}, Recalled` : 'Recalled';
    view.querySelectorAll('textarea').forEach(grow);
    tint();
    if (!same) {
        trail = r === trail.at(-2) ? trail.slice(0, -1) : [...trail, r].slice(-50);
        shown = r;
        window.scrollTo(0, places[r] ?? 0);
    }
    else if (key)
        view.querySelector(key)?.focus({ preventScroll: true });
}
/** Carries the colour at the top of the screen into the phone's own status bar. */
function tint() {
    const top = sheet.open ? sheet : view.querySelector('.banner') ?? document.body, c = getComputedStyle(top).backgroundColor;
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { m.content = c; });
}
/** Redraws for news from another device, but never under someone's fingers. */
let waiting = false;
const typing = () => { const a = document.activeElement; return !!a && view.contains(a) && a.matches('input, textarea, select'); };
function refresh() { if (typing())
    waiting = true;
else
    draw(); }
document.addEventListener('focusout', () => setTimeout(() => { if (waiting && !typing())
    draw(); }, 400));
// ---- ideas for a field: places, people and tags to tap instead of type
const usual = { film: ['Netflix', 'BBC iPlayer', 'Prime Video', 'Disney+', 'Apple TV+', 'NOW', 'ITVX', 'Channel 4', 'Cinema'], tv: ['Netflix', 'BBC iPlayer', 'Prime Video', 'Disney+', 'Apple TV+', 'NOW', 'ITVX', 'Channel 4'], book: ['Paper', 'Kindle', 'Audiobook', 'E-book'] };
function ideas(t) {
    document.querySelectorAll('.ideas').forEach((e) => e.remove());
    if (!(t instanceof HTMLInputElement) || !t.dataset.ideas)
        return;
    const k = t.dataset.ideas, kind = sheet.contains(t) ? S.draft.kind : current().kind, book = kind === 'book';
    const mine = S.items.flatMap((x) => (k === 'where' ? ((x.kind === 'book') === book ? [x.where] : []) : k === 'from' ? L.people(x.from) : x.tags)).filter(Boolean);
    const often = new Map();
    for (const v of mine)
        often.set(v, (often.get(v) ?? 0) + 1);
    const all = [...new Set([...[...often].sort((a, b) => b[1] - a[1]).map(([v]) => v), ...(k === 'where' ? usual[kind] : [])])];
    const parts = (k === 'where' ? [t.value] : t.value.split(',')).map((v) => v.trim().toLowerCase()), typed = parts.at(-1);
    const rest = all.filter((v) => !parts.includes(v.toLowerCase())), near = rest.filter((v) => v.toLowerCase().includes(typed)), show = (near.length ? near : all.some((v) => v.toLowerCase() === typed) ? rest : []).slice(0, 24);
    if (show.length)
        t.closest('.field').insertAdjacentHTML('afterend', String(html `<div class="chips ideas" role="group" aria-label="Suggestions">${show.map((v) => html `<button type="button" data-do="idea" data-v="${v}">${v}</button>`)}</div>`));
}
function useIdea(v) {
    const t = $('.ideas')?.previousElementSibling?.querySelector('input');
    if (!t)
        return;
    if (t.dataset.ideas === 'where')
        t.value = v;
    else {
        const list = t.value.split(',').map((x) => x.trim()).filter(Boolean), last = list.at(-1)?.toLowerCase() ?? '';
        // Half a name typed: the idea finishes it. Otherwise it is added to the list.
        if (last && v.toLowerCase() !== last && v.toLowerCase().includes(last) && !t.value.trim().endsWith(','))
            list.pop();
        t.value = [...list, v].join(', ');
    }
    t.dispatchEvent(new Event('input', { bubbles: true }));
    t.dispatchEvent(new Event('change', { bubbles: true }));
    document.activeElement?.blur();
    document.querySelectorAll('.ideas').forEach((e) => e.remove());
}
// Keep the field focused while an idea is tapped, so leaving it doesn't redraw the button away.
document.addEventListener('mousedown', (e) => { if (e.target.closest('.ideas'))
    e.preventDefault(); });
document.addEventListener('focusin', (e) => { const t = e.target; if (t.matches('input, textarea, select'))
    ideas(t); });
// ---- rating by touch: tap a block, or slide along them. A swipe up or down still scrolls.
let rating = null;
function rateAt(x) {
    const { box, input } = rating, r = box.getBoundingClientRect(), v = String(Math.min(10, Math.max(1, Math.ceil(((x - r.left) / r.width) * 20) / 2)));
    if (v !== input.value || input.classList.contains('unset')) {
        input.value = v;
        input.dispatchEvent(new Event('input', { bubbles: true }));
    }
}
document.addEventListener('pointerdown', (e) => {
    const box = e.target.closest('.rate');
    if (!box || !e.isPrimary)
        return;
    const input = box.querySelector('input');
    rating = { box, input, from: input.classList.contains('unset') ? '' : input.value, x: e.clientX, on: false };
});
document.addEventListener('pointermove', (e) => { if (rating && (rating.on ||= Math.abs(e.clientX - rating.x) > 6))
    rateAt(e.clientX); });
document.addEventListener('pointerup', (e) => { if (!rating)
    return; const { input } = rating; rateAt(e.clientX); rating = null; input.dispatchEvent(new Event('change', { bubbles: true })); });
document.addEventListener('pointercancel', () => { if (!rating)
    return; const { on, from } = rating; rating = null; if (on) {
    if (sheet.open) {
        S.draft.rating = from ? +from : null;
        drawSheet();
    }
    else
        draw();
} });
function grow(t) { if (t.classList.contains('boxed'))
    return; t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }
function toast(text, back = null) {
    undo = back;
    clearTimeout(toastTimer);
    toastBox.innerHTML = String(html `<span>${text}</span>${back && html `<button data-do="undo">Undo</button>`}`);
    toastBox.classList.add('on');
    toastTimer = window.setTimeout(() => toastBox.classList.remove('on'), back ? 6000 : 3000);
}
// Other open tabs reload when this one saves, so none of them works from an old copy.
const tabs = 'BroadcastChannel' in window ? new BroadcastChannel('recalled') : null;
async function saved(p) { await safely(p.then(() => tabs?.postMessage(0))); queueSync(); }
let saving = Promise.resolve();
async function safely(p) { saving = Promise.allSettled([saving, p]); try {
    await p;
}
catch {
    toast('That didn’t save. Your device may be out of space.');
} }
/** Marks a change as later than anything known about the title, so it wins on every device. Undo counts as a change. */
function stamp(i) {
    const was = Math.max(i.updated, find(i.id)?.updated ?? 0, S.link?.seen[i.id]?.[1] ?? 0, S.link?.gone[i.id] ?? 0);
    return { ...i, updated: Math.max(Date.now(), was + 1) };
}
function put(item, redraw = true) {
    const i = stamp(item), at = S.items.findIndex((x) => x.id === i.id);
    if (at < 0)
        S.items.unshift(i);
    else
        S.items[at] = i;
    void saved(store.put([i]));
    if (redraw)
        draw();
}
function change(i, next, text) {
    put(next);
    toast(text, () => { put({ ...i }); });
}
function drop(ids) { if (S.link) {
    for (const id of ids)
        S.link.gone[id] = Math.max(Date.now(), (find(id)?.updated ?? 0) + 1);
    saveLink(S.link);
} S.items = S.items.filter((i) => !ids.includes(i.id)); S.chosen = S.chosen.filter((c) => !ids.includes(c)); void saved(store.remove(ids)); }
// ---- adding
function saveDraft() { try {
    sessionStorage.setItem('recalled-draft', JSON.stringify(S.draft));
}
catch { /* the draft just won't survive a reload */ } }
function drawSheet(focus = false) {
    const id = document.activeElement?.id, act = document.activeElement?.dataset;
    sheet.className = `on-k k-${S.draft.kind}`;
    sheet.innerHTML = String(add());
    saveDraft();
    tint();
    sheet.querySelectorAll('textarea').forEach(grow);
    if (focus)
        $('#d-title')?.focus();
    else if (id && sheet.querySelector('#' + CSS.escape(id)))
        $('#' + CSS.escape(id))?.focus();
    else if (act?.do)
        sheet.querySelector(`[data-do="${act.do}"][data-v="${act.v ?? ''}"]`)?.focus();
}
function openSheet(v = {}) {
    if (!S.draft.open)
        S.draft = { ...S.draft, ...v, open: true };
    if (!sheet.open)
        sheet.showModal();
    drawSheet(true);
}
function closeSheet(keep = false) { S.draft = keep ? { ...S.draft, open: false } : emptyDraft(S.draft.kind); saveDraft(); if (sheet.open)
    sheet.close(); tint(); }
function when(v, date = '') { const t = today(); return v === 'today' ? t : v === 'month' ? t.slice(0, 7) : v === 'year' ? t.slice(0, 4) : v === 'pick' ? cleanDate(date) : ''; }
function saveNew() {
    const d = S.draft, { title, year, same: before, } = L.decide(S.items, d);
    if (!canSave())
        return;
    const date = when(d.when, d.date);
    const extra = { by: d.by, where: d.where, from: d.from, note: d.note };
    let next, text;
    if (before) {
        // Already here: keep one record and add to it. Nothing you wrote before is replaced.
        const merged = { ...before, year: L.yearFor(before) || year, by: before.by || extra.by, where: before.where || extra.where, from: L.addPeople(before.from, extra.from), note: [before.note, extra.note].filter(Boolean).join('\n'), recommend: before.recommend || d.recommend };
        if (d.status === 'done') {
            next = L.finish(merged, date, d.rating ?? before.rating);
            text = before.finishes.length ? `Added another date to ${before.title}` : `${before.title} finished`;
        }
        else if (d.status === 'now') {
            next = { ...(before.status === 'now' ? merged : L.start(merged)), rating: d.rating ?? before.rating };
            text = `${before.title} started`;
        }
        else {
            next = merged;
            text = d.tip ? `${d.from.trim()} added to ${before.title}` : `${before.title} was already here`;
        }
    }
    else {
        const base = makeItem({ ...extra, kind: d.kind, title: title.replace(/\s+/g, ' '), year, status: d.status, rating: d.status === 'want' ? null : d.rating, recommend: d.recommend });
        next = d.status === 'done' ? { ...L.finish(base, date), page: 0 } : base;
        text = d.tip ? 'Saved, and added to your wishlist' : d.status === 'want' ? 'Added to your wishlist' : 'Saved';
    }
    closeSheet();
    S.searching = false;
    S.query = '';
    S.chip = '';
    if (S.kind && S.kind !== next.kind)
        S.kind = '';
    if (S.tipKind && S.tipKind !== next.kind)
        S.tipKind = '';
    put(next, false);
    const to = d.tip ? 'tips' : d.status === 'want' ? 'wishlist' : 'home';
    places[to] = 0;
    if (route() !== to)
        go(to);
    else {
        draw();
        window.scrollTo(0, 0);
    }
    toast(text, () => { if (before)
        put(before);
    else {
        drop([next.id]);
        draw();
    } });
    void navigator.storage?.persist?.().catch(() => false);
}
// ---- sharing and files
const titled = (i) => ({ ...i, title: named(i) });
function parcel(what) {
    if (what === 'year') {
        const y = yearOf(S.items, S.year), c = y.counts, n = (v, w) => `${v} ${w}${v === 1 ? '' : 's'}`;
        return { heading: `My ${S.year}`, sub: [n(c.film, 'film'), n(c.tv, 'season'), n(c.book, 'book')].join(', '), items: y.best.slice(0, 6).map(titled), o: { ratings: true, where: false, notes: false } };
    }
    return { heading: 'My recommendations', sub: '', items: chosen().map(titled), o: { ratings: S.ratings, where: S.where, notes: S.notes } };
}
async function copy(text, done) {
    try {
        await navigator.clipboard.writeText(text);
        toast(done);
    }
    catch {
        toast('Copying isn’t allowed here.');
    }
}
async function sendText(what) {
    const p = parcel(what), text = shareText(p.sub ? `${p.heading}: ${p.sub}` : p.heading, p.items, p.o);
    if (navigator.share && !preview) {
        try {
            await navigator.share({ text });
            return;
        }
        catch (e) {
            if (e.name === 'AbortError')
                return;
        }
    }
    await copy(text, 'Copied. Paste it into any message.');
}
async function sendImage(what) {
    const p = parcel(what);
    try {
        const blob = await shareImage(p.heading, p.sub, p.items, p.o), file = new File([blob], 'recalled.png', { type: 'image/png' });
        if (!preview && navigator.canShare?.({ files: [file] })) {
            try {
                await navigator.share({ files: [file] });
                return;
            }
            catch (e) {
                if (e.name === 'AbortError')
                    return;
            }
        }
        if (S.image)
            URL.revokeObjectURL(S.image);
        S.image = URL.createObjectURL(blob);
        draw();
        $('figure')?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
    catch {
        toast('The picture didn’t work. Try sharing as text.');
    }
}
async function save(text, name, type) {
    if (preview) {
        S.backupText = text;
        draw();
        return true;
    }
    const file = new File([text], name, { type });
    if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
        try {
            await navigator.share({ files: [file] });
            return true;
        }
        catch (e) {
            if (e.name === 'AbortError')
                return false;
        }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
    return true;
}
// ---- syncing
let running = false, again = false, syncTimer = 0;
function saveLink(l) { store.setting('sync', l ? JSON.stringify(l) : ''); }
function readLink() { try {
    const l = JSON.parse(store.setting('sync') || 'null');
    return l?.code && l.seen && l.gone ? l : null;
}
catch {
    return null;
} }
function showSync() { if (route() === 'options')
    refresh(); }
function queueSync(ms = 1500) { if (S.link) {
    clearTimeout(syncTimer);
    syncTimer = window.setTimeout(() => void runSync(), ms);
} }
function hostFor(link) {
    return {
        url: SYNC_URL, link, items: () => S.items, save: () => { if (S.link === link)
            saveLink(link); },
        apply: async (put, gone) => {
            if (S.link !== link)
                return;
            const next = new Map(S.items.map((i) => [i.id, i]));
            for (const id of gone)
                next.delete(id);
            for (const i of put)
                next.set(i.id, i);
            S.items = [...next.values()].sort((a, b) => b.created - a.created);
            S.chosen = S.chosen.filter((c) => next.has(c));
            await store.put(put);
            await store.remove(gone);
            tabs?.postMessage(0);
            refresh();
        }
    };
}
async function runSync() {
    const link = S.link;
    if (!link || !canSync())
        return;
    if (running) {
        again = true;
        return;
    }
    running = S.sync.busy = true;
    showSync();
    try {
        // One tab at a time.
        await (navigator.locks ? navigator.locks.request('recalled-sync', () => sync(hostFor(link))) : sync(hostFor(link)));
        S.sync.error = '';
    }
    catch (e) {
        const why = e instanceof SyncError ? e.why : 'server';
        if (S.link !== link) { /* stopped meanwhile */ }
        else if (why === 'unknown') {
            S.link = null;
            saveLink(null);
            S.sync.note = 'Syncing was stopped and the synced copy erased from another device. Your titles are still here.';
        }
        else {
            S.sync.error = why;
            if (why === 'server')
                queueSync(60000);
        }
    }
    running = S.sync.busy = false;
    showSync();
    if (again) {
        again = false;
        queueSync(200);
    }
}
/** Starts or stops syncing, and says what went wrong if it can't. */
async function setSync(work) {
    if (S.sync.busy)
        return;
    S.sync.busy = true;
    S.sync.note = '';
    showSync();
    try {
        S.sync.note = await work();
    }
    catch (e) {
        const why = e instanceof SyncError ? e.why : 'server';
        S.sync.note = why === 'offline' ? 'No connection. Try again when you’re online.' : why === 'unknown' ? 'No synced diary uses that code. It may have been stopped.' : why === 'full' ? 'No more diaries can be synced.' : 'That didn’t work. Try again in a minute.';
    }
    S.sync.busy = running;
    draw();
    queueSync(0);
}
function useLink(code, passkey = false) { S.link = newLink(code); if (passkey)
    S.link.passkey = 1; S.sync.byCode = false; saveLink(S.link); S.sync.error = ''; S.sync.typed = ''; S.confirm = ''; }
if (tabs)
    tabs.onmessage = async () => { S.items = (await store.load()).sort((a, b) => b.created - a.created); if (!running)
        S.link = readLink(); refresh(); };
window.addEventListener('online', () => queueSync(0));
document.addEventListener('visibilitychange', () => queueSync(0));
// While the app is open, look for changes from other devices.
setInterval(() => { if (!document.hidden && !running && !S.sync.error)
    void runSync(); }, 30000);
const current = () => find(openId());
const actions = {
    add: (v) => openSheet({ status: 'done', ...(v ? { kind: v } : {}) }),
    'add-want': () => openSheet({ status: 'want' }),
    'add-tip': () => openSheet({ status: 'want', tip: true, ...(S.tipKind ? { kind: S.tipKind } : {}) }),
    'd-who': (v) => { const d = S.draft; d.from = L.saidBy(d.from, v) ? L.people(d.from).filter((n) => !L.saidBy(v, n)).join(', ') : L.addPeople(d.from, v); drawSheet(); },
    'tip-kind': (v) => { S.tipKind = v; draw(); },
    'add-this': () => { S.draft.open = false; openSheet({ title: S.query.trim() }); },
    'close-add': () => closeSheet(),
    'open-same': (_, id) => { closeSheet(); go('item-' + id); },
    undo: () => { undo?.(); undo = null; toastBox.classList.remove('on'); },
    back: () => go(trail.at(-2) ?? 'home'),
    search: () => { S.searching = !S.searching; S.query = ''; S.chip = ''; draw(); if (S.searching)
        $('#q')?.focus(); },
    kind: (v) => { S.kind = v; S.shown = 90; draw(); },
    chip: (v) => { S.chip = S.chip === v ? '' : v; draw(); },
    more: () => { S.shown += 90; draw(); },
    step: (_, id) => {
        const i = find(id);
        if (i.kind === 'film')
            change(i, L.finish(i, today()), `${i.title} finished`);
        else if (i.episodes && i.episode >= i.episodes)
            change(i, L.finish(i, today()), `Season ${i.season} finished`);
        else
            change(i, L.nextEpisode(i), `Episode ${i.episode + 1} watched`);
    },
    episode: (v, id) => {
        const i = find(id), n = i.episode === +v ? +v - 1 : +v, next = { ...i, episode: n };
        S.front = id;
        if (openId())
            put(next);
        else
            change(i, next, n >= +v ? `Episode ${v} watched` : `Episode ${v} not watched`);
    },
    open: (_, id) => { if (route() === 'wishlist')
        S.pick = id;
    else
        S.front = id; draw(); view.querySelector('.cd.open .lead')?.focus({ preventScroll: true }); },
    idea: (v) => useIdea(v),
    'ask-finish': () => { S.asking = S.asking ? '' : openId(); draw(); if (S.asking)
        $('.ask')?.scrollIntoView({ block: 'center' }); },
    finish: (v) => { const i = current(); S.asking = ''; change(i, L.finish(i, when(v, $('#finish-date')?.value)), 'Finished'); },
    unfinish: (v) => { const i = current(); change(i, { ...i, finishes: i.finishes.filter((_, n) => n !== +v), updated: Date.now() }, 'Date removed'); },
    start: (_, id) => { const i = find(id); const n = L.start(i); change(i, n, i.kind === 'tv' && i.status === 'done' ? `Season ${n.season} started` : `${i.title} started`); },
    recommend: () => { const i = current(); put({ ...i, recommend: !i.recommend, updated: Date.now() }); },
    unrate: () => put({ ...current(), rating: null, updated: Date.now() }),
    reveal: () => { S.reveal = true; draw(); },
    spoiler: () => { const i = current(); S.reveal = false; put({ ...i, spoiler: !i.spoiler }); },
    confirm: (v) => { S.confirm = v; draw(); },
    delete: () => { const i = current(); S.confirm = ''; drop([i.id]); go('home'); toast(`${i.title} deleted`, () => put(i)); },
    'wish-kind': (v) => { S.wishKind = v; draw(); },
    pick: () => { const all = wishPool().sort((a, b) => b.created - a.created), now = S.pick || all[0]?.id, rest = all.filter((i) => i.id !== now); S.pick = rest[Math.floor(Math.random() * rest.length)]?.id ?? ''; draw(); $('.cd.open')?.scrollIntoView({ block: 'nearest' }); },
    'rec-kind': (v) => { S.recKind = v; draw(); },
    choose: (_, id) => { S.image = ''; S.chosen = S.chosen.includes(id) ? S.chosen.filter((c) => c !== id) : [...S.chosen, id]; draw(); },
    opt: (v) => { const k = v; S.image = ''; S[k] = !S[k]; draw(); },
    'share-image': (v) => void sendImage(v), 'share-text': (v) => void sendText(v),
    year: (v) => { if (v) {
        S.year = v;
        S.image = '';
        draw();
    } },
    month: (v) => { S.month = +v; draw(); },
    theme: (v) => { store.setting('theme', v); theme(); draw(); },
    'many-kind': (v) => { S.manyKind = v; S.message = ''; draw(); },
    'save-many': () => {
        const { fresh, known } = L.parseLines(S.many, S.manyKind, S.items), list = [...new Set(known)];
        if (!fresh.length && !known.length) {
            S.message = 'Type at least one title first.';
            draw();
            return;
        }
        const now = fresh.map(stamp);
        S.items.unshift(...now);
        void saved(store.put(now));
        S.many = '';
        S.message = `${fresh.length} added.${list.length ? ` Already here: ${list.slice(0, 5).join(', ')}${list.length > 5 ? ` and ${list.length - 5} more` : ''}.` : ''}`;
        draw();
    },
    backup: () => void save(toBackup(S.items), `recalled-${today()}.json`, 'application/json').then((ok) => { if (ok) {
        store.setting('backup', String(Date.now()));
        draw();
    } }),
    'copy-backup': () => void copy(S.backupText, 'Copied'),
    csv: () => void save(toCsv(S.items), `recalled-${today()}.csv`, 'text/csv'),
    restore: () => { const a = S.restore.add.map(stamp); S.items.push(...a); void saved(store.put(a)); S.restore = null; S.message = `${a.length} added.`; draw(); },
    'restore-cancel': () => { S.restore = null; draw(); },
    'delete-all': () => { drop(S.items.map((i) => i.id)); S.confirm = ''; store.setting('backup', ''); void safely(store.clear()); go('home'); toast('Everything deleted'); },
    'sync-start': () => void setSync(async () => { const code = await newCode(); await call({ url: SYNC_URL }, await keysFrom(code), 'create'); useLink(code); S.sync.show = true; return ''; }),
    'sync-join': () => void setSync(async () => {
        const code = await readCode(S.sync.typed);
        if (!code)
            return 'There’s a mistake in that code. Check it against your other device.';
        await call({ url: SYNC_URL }, await keysFrom(code), 'pull', { since: Number.MAX_SAFE_INTEGER });
        useLink(code);
        return 'This device is linked.';
    }),
    'passkey-new': () => void setSync(async () => {
        if (!navigator.onLine)
            return 'No connection. Try again when you’re online.';
        const code = await newCode();
        if (!await savePasskey(code))
            return 'Sync wasn’t set up. Try again, or use a code instead.';
        try {
            await call({ url: SYNC_URL }, await keysFrom(code), 'create');
        }
        catch (e) {
            if (e instanceof SyncError && e.why === 'full')
                throw e;
            return 'Nearly there, but the connection dropped. Tap the Link button to finish.';
        }
        useLink(code, true);
        return 'Sync is on. On your other device, open Settings and tap the Link button under Sync.';
    }),
    'passkey-link': () => void setSync(async () => {
        const code = await readPasskey();
        if (!code)
            return 'This device wasn’t linked. If you’ve only just set up the other one, wait a minute and try again.';
        if (code === S.link?.code)
            return 'That’s the diary this device already uses. Tap the same button on your other device instead.';
        await call({ url: SYNC_URL }, await keysFrom(code), 'create');
        useLink(code, true);
        return 'This device is linked.';
    }),
    'passkey-add': () => void setSync(async () => {
        const link = S.link;
        if (!await savePasskey(link.code))
            return 'That didn’t work. Your code still does.';
        if (S.link === link) {
            link.passkey = 1;
            saveLink(link);
        }
        return 'Done. On your other device, open Settings and tap the Link button under Sync.';
    }),
    'by-code': () => { S.sync.byCode = true; S.sync.note = ''; draw(); },
    'sync-now': () => void runSync(),
    'sync-show': () => { S.sync.show = !S.sync.show; draw(); },
    'sync-copy': () => void copy(showCode(S.link.code), 'Copied. Keep it somewhere safe.'),
    'sync-off': () => { S.link = null; saveLink(null); S.confirm = ''; S.sync.show = false; S.sync.note = 'This device has stopped syncing.'; draw(); },
    'sync-erase': () => void setSync(async () => { await call({ url: SYNC_URL }, await keysFrom(S.link.code), 'erase'); const key = S.link.passkey; S.link = null; saveLink(null); S.confirm = ''; S.sync.show = false; return `Syncing has stopped and the synced copy is erased.${key ? ' You can delete the Recalled passkey in your device’s passwords.' : ''}`; }),
    update: () => void (async () => {
        document.activeElement?.blur(); // a note being typed saves as you leave it
        await saving;
        location.reload();
    })(),
    'save-new': () => saveNew(),
    'd-kind': (v) => { if ((v === 'book') !== (S.draft.kind === 'book'))
        S.draft.where = ''; S.draft.kind = v; S.draft.match = S.draft.year = ''; drawSheet(); },
    'd-match': (v) => { S.draft.match = v; drawSheet(); if (v === 'new')
        $('#d-made')?.focus(); },
    'd-status': (v) => { S.draft.status = v; drawSheet(); },
    'd-when': (v) => { S.draft.when = v; S.draft.date = ''; drawSheet(); },
    'd-more': () => { S.draft.more = true; drawSheet(); $('#d-by')?.focus(); },
    'd-recommend': () => { S.draft.recommend = !S.draft.recommend; drawSheet(); }
};
document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-do]');
    if (!b || b.disabled)
        return;
    if (b.closest('form'))
        e.preventDefault();
    actions[b.dataset.do]?.(b.dataset.v ?? '', b.dataset.id ?? '');
});
// Choosing a date never redraws the screen: that would close the phone's calendar while it is open.
function mark(input, date, on = !!date) {
    const day = input.closest('.when').querySelector('.day');
    day.classList.toggle('on', on);
    day.querySelector('span').textContent = pickedDate(on ? date : '');
}
function pickWhen(t) {
    const d = S.draft, v = t.value.trim(), date = $('#d-date'), year = $('#d-year');
    if (t === year && v && !/^\d{4}$/.test(v))
        return; // still typing
    if (t === date)
        year.value = '';
    else
        date.value = '';
    // Nothing chosen goes back to Today, in plain sight, instead of saving an unknown date.
    d.date = v;
    d.when = v ? 'pick' : 'today';
    mark(date, v);
    sheet.querySelectorAll('[data-do="d-when"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === d.when)));
}
document.addEventListener('focusin', (e) => { if (e.target.id === 'd-date')
    $('#d-year-row').hidden = false; });
document.addEventListener('input', (e) => {
    const t = e.target, d = S.draft;
    if (t instanceof HTMLTextAreaElement)
        grow(t);
    if (t.type === 'range')
        t.style.setProperty('--f', t.closest('.rate') ? `${+t.value * 10}%` : fill(+t.value, +t.min, +t.max));
    if (t.dataset.ideas)
        ideas(t);
    const set = (id, v) => { const o = document.getElementById(id); if (o)
        o.textContent = v; };
    const ready = () => { $('#d-save').disabled = !canSave(); };
    if (t.id === 'q') {
        S.query = t.value;
        S.shown = 90;
        $('#results').innerHTML = String(results());
    }
    else if (t.id === 'rating') {
        t.classList.remove('unset');
        set('r-out', t.value);
        $('#r-out')?.classList.remove('none');
        set('r-sub', ratingWord(+t.value));
    }
    else if (t.id === 'progress') {
        const i = current();
        set('p-out', `${i.pages ? Math.round((+t.value / i.pages) * 100) : t.value}%`);
        if (i.pages)
            set('p-sub', `Page ${t.value} of ${i.pages}`);
    }
    else if (t.id === 'many')
        S.many = t.value;
    else if (t.id === 'sync-code') {
        const had = !!S.sync.typed.trim();
        S.sync.typed = t.value;
        if (had !== !!t.value.trim())
            draw();
    }
    else if (t.id === 'd-rating') {
        d.rating = cleanRating(t.value);
        t.classList.remove('unset');
        set('d-r-out', `${d.rating}, ${ratingWord(d.rating).toLowerCase()}`);
    }
    else if (t.id === 'd-title') {
        d.title = t.value.replace(/\n/g, ' ');
        d.match = d.year = '';
        ready();
        $('#same').innerHTML = String(sameNote());
    }
    else if (t.id === 'd-made') {
        d.year = t.value.trim();
        ready();
        set('d-made-note', yearNote());
    }
    else if (t.id === 'd-date' || t.id === 'd-year')
        pickWhen(t);
    else if (t.id === 'finish-date') {
        const go = $('#finish-on');
        mark(t, t.value);
        go.hidden = !t.value;
        go.textContent = `Finished ${longDate(t.value)}`;
    }
    else if (/^d-(by|where|from|note)$/.test(t.id)) {
        d[t.id.slice(2)] = t.value;
        ready();
        if (t.id === 'd-from')
            sheet.querySelectorAll('[data-do="d-who"]').forEach((b) => b.setAttribute('aria-pressed', String(L.saidBy(d.from, b.dataset.v))));
    }
    if (t.id.startsWith('d-'))
        saveDraft();
});
/** Details save as soon as you leave a field. There is no edit mode and no save button. */
document.addEventListener('change', (e) => {
    const t = e.target, i = openId() ? find(openId()) : undefined;
    if (t.id === 'file' && t.files?.[0]) {
        void t.files[0].text().then((x) => { try {
            const r = readBackup(x, S.items);
            S.restore = { add: r.add, same: r.same.length };
            S.message = '';
        }
        catch (err) {
            S.restore = null;
            S.message = err.message;
        } draw(); });
        return;
    }
    if (!i)
        return;
    if (t.id === 'rating') {
        const rating = cleanRating(t.value), f = [...i.finishes];
        // A new rating also belongs to the latest time you finished it.
        const at = f.length ? f.reduce((a, x, n) => (x.date >= f[a].date ? n : a), 0) : -1;
        if (at >= 0 && i.status === 'done')
            f[at] = { ...f[at], rating };
        put({ ...i, rating, finishes: f, updated: Date.now() });
    }
    else if (t.id === 'progress') {
        const v = +t.value;
        put({ ...i, ...(i.pages ? { page: v } : { percent: v }), updated: Date.now() });
    }
    else if (t.dataset.field) {
        const k = t.dataset.field, v = t.value;
        if (k === 'title' && !v.trim()) {
            t.value = i.title;
            return;
        }
        if (k === 'status') {
            change(i, L.setStatus(i, v), 'Status changed');
            return;
        }
        const next = makeItem({ ...i, [k]: k === 'tags' ? v.split(',') : v, updated: Date.now() });
        next.episode = next.episodes ? Math.min(next.episode, next.episodes) : next.episode;
        next.page = next.pages ? Math.min(next.page, next.pages) : next.page;
        put(next, k !== 'note' || !i.note !== !next.note);
    }
});
document.addEventListener('submit', (e) => { e.preventDefault(); saveNew(); });
document.addEventListener('keydown', (e) => {
    if (e.isComposing)
        return;
    const t = e.target;
    if (e.key === 'Enter' && t.id === 'd-title') {
        e.preventDefault();
        t.blur();
    }
    else if (e.key === 'Enter' && t instanceof HTMLInputElement && t.dataset.field)
        t.blur();
});
sheet.addEventListener('cancel', (e) => { e.preventDefault(); closeSheet(); });
window.addEventListener('scroll', () => { if (shown === route())
    places[shown] = window.scrollY; }, { passive: true });
window.addEventListener('hashchange', () => { S.asking = ''; S.confirm = ''; S.reveal = false; S.message = ''; S.restore = null; S.image = ''; S.backupText = ''; S.sync.note = ''; S.sync.show = false; S.sync.byCode = false; draw(); });
function theme() { const t = store.setting('theme'); if (t === 'light' || t === 'dark')
    document.documentElement.dataset.theme = t;
else if (t === 'system')
    delete document.documentElement.dataset.theme; }
$('#nav').innerHTML = String(html `<div>${[['home', 'home', 'Diary'], ['wishlist', 'wish', 'Wishlist'], ['tips', 'tips', 'Tips'], ['year', 'year', 'Year']].map(([h, i, l]) => html `<a href="#${h}">${icon(i)}<span>${l}</span></a>`)}</div><button data-do="add" aria-label="Add a title">${icon('plus')}</button>`);
theme();
S.items = (await store.load()).sort((a, b) => b.created - a.created);
S.link = canSync() ? readLink() : null;
// Versions before 0.2.1 could fill the app with made-up titles. Clear any that are left.
const madeUp = S.items.filter((i) => i.example).map((i) => i.id);
if (madeUp.length)
    drop(madeUp);
queueSync(0);
if (canSync())
    void canPasskey().then((yes) => { S.sync.passkey = yes; if (yes)
        showSync(); });
draw();
try {
    const d = JSON.parse(sessionStorage.getItem('recalled-draft') ?? 'null');
    if (d?.open && typeof d.title === 'string') {
        S.draft = { ...emptyDraft(), ...d };
        sheet.showModal();
        drawSheet(true);
    }
}
catch { /* no draft to bring back */ }
if (!preview && 'serviceWorker' in navigator && location.protocol.startsWith('http')) {
    // A new version takes over in the background. This page is still the old one until it reloads, so offer that.
    const sw = navigator.serviceWorker;
    let had = !!sw.controller;
    sw.addEventListener('controllerchange', () => { if (had)
        $('#update').hidden = false; had = true; });
    void sw.register('sw.js', { updateViaCache: 'none' }).then((r) => {
        const look = () => { if (!document.hidden)
            void r.update().catch(() => undefined); };
        document.addEventListener('visibilitychange', look);
        window.addEventListener('online', look);
        setInterval(look, 9e5);
    }).catch(() => undefined);
}
