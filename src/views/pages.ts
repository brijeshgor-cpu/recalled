import { type Item, KIND_NAME, KIND_PLURAL, KINDS, statusName } from '../model.js';
import { byPerson, byRating, select } from '../library.js';
import { yearOf, years } from '../insights.js';
import { detail } from '../share.js';
import { monthName } from '../dates.js';
import { entry, html, icon, type Safe, score, tabs, toggle } from '../ui.js';
import { find, named, S } from '../state.js';
import { lasting, setting } from '../store.js';
import { kindTabs } from './home.js';
import { canSync, syncSection } from './sync.js';

const why = (i: Item): string => (i.from ? `From ${i.from}` : i.note.split('\n')[0]!.slice(0, 60));

export function wishPool(): Item[] { return select(S.items, { kind: S.wishKind || undefined, status: 'want' }); }
export function wishlist(): Safe {
  const all = wishPool().sort((a, b) => b.created - a.created);
  const p = all.find((i) => i.id === S.pick) ?? all[0];
  return html`<header class="top"><h1>Wishlist</h1></header>${kindTabs('wish-kind', S.wishKind)}
    ${p ? html`<section class="panel block on-k k-${p.kind}"><div class="row"><a class="grow" href="#item-${p.id}"><b class="big">${named(p)}</b><span>${[KIND_NAME[p.kind], p.where || p.by].filter(Boolean).join(', ')}</span><span>${why(p)}</span></a></div><div class="row"><button class="main grow" data-do="start" data-id="${p.id}">Start this</button>${all.length > 1 && html`<button class="round light" data-do="pick" aria-label="Pick another">${icon('shuffle')}</button>`}</div></section>
      ${all.filter((i) => i !== p).map((i) => html`<div class="row k-${i.kind}"><a class="grow" href="#item-${i.id}"><b>${named(i)}</b><span>${[KIND_NAME[i.kind], i.where || i.by].filter(Boolean).join(', ')}</span><span>${why(i)}</span></a><button class="text" data-do="start" data-id="${i.id}" aria-label="Start ${named(i)}">Start</button></div>`)}`
      : html`<div class="empty"><b>Nothing waiting</b><p>Save things people tell you about.</p><button class="soft" data-do="add-want">Add to wishlist</button></div>`}`;
}

/** What other people told you to watch or read. The same records as everywhere else, grouped by who said it. */
export function tips(): Safe {
  const all = byPerson(select(S.items, { kind: S.tipKind || undefined }));
  const sum = (p: (typeof all)[number]): string => [p.waiting ? `${p.waiting} waiting` : '', p.average !== null ? `you rate their tips ${p.average} on average` : ''].filter(Boolean).join(', ');
  const side = (i: Item): string => (i.status === 'want' ? i.note.split('\n')[0]!.slice(0, 60) || 'waiting' : statusName(i.status, i.kind).toLowerCase());
  return html`<header class="top"><h1>Recommended to me</h1></header>${kindTabs('tip-kind', S.tipKind)}
    ${all.length ? html`<button class="main wide tipadd" data-do="add-tip">Add a recommendation</button>${all.map((p) => html`<section class="person"><h2>${p.name}</h2><p class="quiet">${sum(p)}</p><div class="list">${p.items.map((i) => entry(i, side(i)))}</div></section>`)}`
      : html`<div class="empty"><b>${S.tipKind ? 'None of these yet' : 'Has someone told you about something good?'}</b><p>Note it here with their name, so you remember who to thank.</p><button class="main" data-do="add-tip">Add a recommendation</button></div>`}`;
}

export const chosen = (): Item[] => S.chosen.map(find).filter((i): i is Item => !!i);
export function recommend(): Safe {
  const pool = select(S.items, { kind: S.recKind || undefined }).filter((i) => i.status !== 'want' && (i.recommend || (i.rating ?? 0) >= 8)).sort((a, b) => Number(b.recommend) - Number(a.recommend) || byRating(a, b));
  const list = chosen(), o = { ratings: S.ratings, where: S.where, notes: S.notes };
  return html`<header class="top detail"><button class="ico" data-do="back" aria-label="Back">${icon('back')}</button></header><h1 class="pagehead">What should I recommend?</h1>${kindTabs('rec-kind', S.recKind)}
    ${pool.length ? html`<div class="list">${pool.slice(0, 100).map((i) => { const on = S.chosen.includes(i.id); return html`<button class="entry k-${i.kind}" data-do="choose" data-id="${i.id}" aria-pressed="${on}"><i class="tick">${on && icon('check')}</i><span class="grow"><b>${named(i)}</b><span>${[KIND_NAME[i.kind], i.where || i.by].filter(Boolean).join(', ')}</span></span>${score(i.rating)}</button>`; })}</div>`
      : html`<div class="empty"><b>Nothing to pass on yet</b><p>Titles you rate 8 or more, or mark as recommended, appear here.</p></div>`}
    ${list.length > 0 && html`<section class="share"><h2>Your list</h2><div class="card"><h3>My recommendations</h3><ol>${list.map((i) => html`<li class="on-k k-${i.kind}"><span><b>${named(i)}</b>${detail(i, o) && html`<span>${detail(i, o)}</span>`}</span>${S.ratings && i.rating && html`<b>${i.rating}</b>`}</li>`)}</ol></div>
      ${toggle('opt', 'ratings', 'Ratings', S.ratings)}${toggle('opt', 'where', 'Where, or who wrote it', S.where)}${toggle('opt', 'notes', 'My notes', S.notes)}
      ${S.notes && html`<p class="quiet">Anyone you send this to can read your notes. Spoiler notes are left out.</p>`}
      ${shareButtons('list')}</section>`}`;
}
const shareButtons = (what: string): Safe => html`<button class="main wide" data-do="share-image" data-v="${what}">Share picture</button><button class="text" data-do="share-text" data-v="${what}">Share as text</button>${S.image && html`<figure><img src="${S.image}" alt="Your picture, ready to share"><figcaption class="quiet">Press and hold the picture to save or share it.</figcaption></figure>`}`;

export function year(): Safe {
  const all = years(S.items), y = yearOf(S.items, S.year), at = all.indexOf(S.year), max = Math.max(1, ...y.months), n = y.months[S.month]!;
  const total = y.counts.film + y.counts.tv + y.counts.book;
  const facts: [string, string][] = [];
  if (y.average) facts.push(['Average rating', String(y.average)]);
  if (y.again) facts.push(['Watched or read again', String(y.again)]);
  if (y.pages) facts.push(['Pages read', y.pages.toLocaleString('en-GB')]);
  if (y.places[0]) facts.push(['Mostly on', y.places[0][0]]);
  if (y.people[0]) facts.push(['Best source of tips', y.people[0][0]]);
  const missing = y.counts.book - y.pagesKnown;
  return html`<header class="top"><h1>${S.year}</h1><div><button class="ico" data-do="year" data-v="${all[at + 1] ?? ''}" aria-label="Earlier year" ${all[at + 1] ? '' : html`disabled`}>${icon('prev')}</button><button class="ico" data-do="year" data-v="${all[at - 1] ?? ''}" aria-label="Later year" ${all[at - 1] ? '' : html`disabled`}>${icon('next')}</button></div></header>
    <dl class="totals">${([['film', 'films'], ['tv', 'seasons'], ['book', 'books']] as const).map(([k, l]) => html`<div class="on-k k-${k}"><dd>${y.counts[k]}</dd><dt>${y.counts[k] === 1 ? l.slice(0, -1) : l}</dt></div>`)}</dl>
    ${total ? html`<section><div class="months">${y.months.map((v, i) => html`<button data-do="month" data-v="${i}" aria-pressed="${i === S.month}" aria-label="${monthName(i)}: ${v} finished"><span class="col" style="height:${(v / max) * 100}%">${KINDS.map((k) => y.split[k][i]! > 0 && html`<i class="k-${k}" style="flex:${y.split[k][i]}"></i>`)}</span><span>${monthName(i)[0]}</span></button>`)}</div><p class="quiet">${monthName(S.month)}: ${n || 'nothing'} finished${y.noMonth ? `. ${y.noMonth} more this year with no month.` : ''}</p></section>
      ${y.best.length > 0 && html`<section><h2>Your favourites</h2><div class="list">${y.best.slice(0, 5).map((i) => entry(i))}</div></section>`}
      ${facts.length > 0 && html`<section><dl class="facts">${facts.map(([a, b]) => html`<div><dt>${a}</dt><dd>${b}</dd></div>`)}</dl>${y.pages > 0 && missing > 0 && html`<p class="quiet">Pages leave out ${missing} ${missing === 1 ? 'book' : 'books'} with no page count.</p>`}</section>`}
      ${y.best.length > 0 && html`<section>${shareButtons('year')}</section>`}` : html`<div class="empty"><b>Nothing dated ${S.year} yet</b><p>Finish something and your year starts to fill in.</p></div>`}
    <section><a class="line" href="#recommend">Share a list of my recommendations</a></section>`;
}

export function many(): Safe {
  return html`<header class="top detail"><button class="ico" data-do="back" aria-label="Back">${icon('back')}</button></header><h1 class="pagehead">Add several</h1><p class="quiet">One title per line. Put a rating after a comma if you like, and a year in brackets if two share a name.</p>
    ${tabs('many-kind', 'Type', KINDS.map((k): [string, string] => [k, KIND_PLURAL[k]]), S.manyKind)}
    <textarea id="many" class="boxed" rows="10" placeholder="${S.manyKind === 'book' ? 'Piranesi, 9\nOrbital' : S.manyKind === 'tv' ? 'Happy Valley, 9.5\nBroadchurch' : 'Paddington 2, 9\nHot Fuzz'}" aria-label="Titles, one per line">${S.many}</textarea>
    <button class="main wide" data-do="save-many">Add them</button><p class="quiet" role="status">${S.message}</p>`;
}

export function options(): Safe {
  const theme = setting('theme') || 'system', at = setting('backup'), mine = S.items.filter((i) => !i.example).length;
  const days = at ? Math.floor((Date.now() - Number(at)) / 864e5) : -1;
  return html`<header class="top detail"><button class="ico" data-do="back" aria-label="Back">${icon('back')}</button></header><h1 class="pagehead">Settings</h1>
    <section><h2>Appearance</h2>${tabs('theme', 'Appearance', [['system', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']], theme)}</section>
    <section><h2>Your library</h2><p class="quiet">${lasting ? S.link ? 'Kept on this device and in your synced copy. Save a backup now and then as well: sync copies mistakes and deletions too.' : 'Kept only on this device. If you clear your browser data or delete the app, it goes too, so save a backup now and then.' : 'This browser won’t let Recalled save anything. Titles you add will be lost when you close it.'}</p>
      <p>${mine} ${mine === 1 ? 'title' : 'titles'}. ${days < 0 ? 'No backup yet.' : days === 0 ? 'Backed up today.' : `Last backup ${days} ${days === 1 ? 'day' : 'days'} ago.`}</p>
      <div class="pair"><button class="soft" data-do="backup" ${mine ? '' : html`disabled`}>Save a backup</button><label class="soft" for="file">Restore</label><input type="file" id="file" class="sr" accept=".json,application/json"></div>
      ${S.backupText && html`<textarea class="boxed" rows="5" readonly id="backup-text" aria-label="Backup">${S.backupText}</textarea><button class="text" data-do="copy-backup">Copy it</button>`}
      ${S.restore && html`<div class="ask"><b>${S.restore.add.length} new ${S.restore.add.length === 1 ? 'title' : 'titles'} in this backup</b><p class="quiet">${S.restore.same ? `${S.restore.same} you already have will be left as they are.` : 'Nothing you have now will change.'}</p><div class="pair"><button class="soft" data-do="restore" ${S.restore.add.length ? '' : html`disabled`}>Add them</button><button class="soft" data-do="restore-cancel">Cancel</button></div></div>`}
      <p class="quiet" role="status">${S.message}</p>
      <a class="line" href="#many">Add several titles</a><button class="line" data-do="csv" ${mine ? '' : html`disabled`}>Export a spreadsheet (CSV)</button></section>
    ${syncSection()}
    <section>${S.confirm === 'all' ? html`<div class="ask"><b>Delete everything?</b><p class="quiet">${S.link ? 'It goes from your other devices too, and can’t be undone without a backup.' : 'This can’t be undone without a backup.'}</p><div class="pair"><button class="soft danger" data-do="delete-all">Delete everything</button><button class="soft" data-do="confirm" data-v="">Cancel</button></div></div>` : html`<button class="line danger" data-do="confirm" data-v="all">Delete everything</button>`}</section>
    <p class="quiet">${S.link ? 'Your titles are scrambled before they leave this device. Only someone with your code can read them.' : `Nothing you enter leaves this device unless you share it${canSync() ? ' or turn on sync' : ''}.`}</p>`;
}
