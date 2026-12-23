import { type Item, KIND_NAME, KIND_PLURAL, KINDS, statusName } from '../model.js';
import { bookPercent, lastFinish, progressText, select, timeline } from '../library.js';
import { longDate, shortDate } from '../dates.js';
import { entry, html, icon, type Safe, tabs } from '../ui.js';
import { canSync } from './sync.js';
import { named, S } from '../state.js';

export const kindTabs = (name: string, on: string): Safe => tabs(name, 'Type', [['', 'All'], ...KINDS.map((k): [string, string] => [k, KIND_PLURAL[k]])], on);

export function stepLabel(i: Item): string {
  if (i.kind === 'film') return 'Finished';
  if (i.kind === 'book') return 'Update';
  return i.episodes && i.episode >= i.episodes ? 'Finish season' : `Watched episode ${i.episode + 1}`;
}
export function stepButton(i: Item, big = false): Safe {
  const label = `${named(i)}: ${stepLabel(i).toLowerCase()}`;
  return i.kind === 'book'
    ? html`<a class="round ${big ? 'main' : ''}" href="#item-${i.id}" aria-label="${label}">${icon('plus')}</a>`
    : html`<button class="round ${big ? 'main' : ''}" data-do="step" data-id="${i.id}" aria-label="${label}">${icon('check')}</button>`;
}
export function bar(i: Item): Safe | '' {
  if (i.kind === 'tv' && i.episodes && i.episodes <= 30) return html`<div class="segs" aria-hidden="true">${Array.from({ length: i.episodes }, (_, n) => html`<i class="${n < i.episode ? 'on' : ''}"></i>`)}</div>`;
  if (i.kind === 'film' || (i.kind === 'tv' && !i.episodes)) return '';
  const p = i.kind === 'book' ? bookPercent(i) : Math.round((i.episode / i.episodes) * 100);
  return html`<div class="segs" aria-hidden="true"><i class="on" style="flex:${p}"></i><i style="flex:${100 - p}"></i></div>`;
}

function current(items: Item[]): Safe | '' {
  const [first, ...rest] = [...items].sort((a, b) => b.updated - a.updated);
  if (!first) return '';
  return html`<section class="current" aria-label="In progress">
    <div class="block on-k k-${first.kind}"><div class="row lead-row"><a class="grow lead" href="#item-${first.id}"><b>${named(first)}</b><span>${progressText(first)}</span>${first.where && html`<span>${first.where}</span>`}</a>${stepButton(first, true)}</div>
    ${bar(first)}</div>
    ${rest.slice(0, 6).map((i) => html`<div class="row k-${i.kind}"><a class="grow" href="#item-${i.id}"><b>${named(i)}</b><span>${progressText(i)}</span></a>${stepButton(i)}</div>`)}
  </section>`;
}

export function results(): Safe {
  const filter = { kind: S.kind || undefined, query: S.query, best: S.chip === 'best', recommended: S.chip === 'recommended', status: S.chip === 'hold' || S.chip === 'dropped' ? S.chip : undefined } as const;
  const looking = S.searching && (S.query.trim() || S.chip);
  const all = select(S.items, filter);
  if (looking) {
    return all.length
      ? html`<p class="quiet count" role="status">${all.length} ${all.length === 1 ? 'title' : 'titles'}</p><div class="list">${all.slice(0, S.shown).map((i) => entry(i, i.status === 'done' ? '' : statusName(i.status, i.kind)))}</div>${more(all.length)}`
      : html`<div class="empty"><b>Nothing matches</b><p>Try fewer words, or add it now.</p>${S.query.trim() && html`<button class="soft" data-do="add-this">Add “${S.query.trim()}”</button>`}</div>`;
  }
  const done = all.filter((i) => i.status === 'done');
  let left = S.shown;
  const groups = timeline(done).map((g) => { const items = g.items.slice(0, Math.max(0, left)); left -= items.length; return { key: g.key, items }; }).filter((g) => g.items.length);
  return html`${groups.map((g) => html`<section class="month"><h2>${g.key ? longDate(g.key) : 'Some time ago'}</h2><div class="list">${g.items.map((i) => { const f = lastFinish(i); return entry(i, [i.kind === 'tv' && f?.season ? `season ${f.season}` : '', shortDate(f?.date ?? '')].filter(Boolean).join(', ')); })}</div></section>`)}
    ${more(done.length)}
    ${!done.length && html`<p class="quiet pad">${S.kind ? `No ${KIND_NAME[S.kind] === 'TV' ? 'TV shows' : KIND_PLURAL[S.kind].toLowerCase()} finished yet.` : 'Finished titles will appear here.'}</p>`}`;
}
const more = (n: number): Safe | '' => (n > S.shown ? html`<button class="soft wide" data-do="more">Show more</button>` : '');

/** Only Apple's phones and tablets report this. False means a browser tab, not the installed app. */
const inBrowserTab = (): boolean => (navigator as Navigator & { standalone?: boolean }).standalone === false;

export function home(): Safe {
  if (!S.items.length) {
    return html`<header class="top"><h1 class="brand">Recalled</h1><a class="ico" href="#options" aria-label="Settings">${icon('options')}</a></header>
      <div class="welcome"><h2>What did you last watch or read?</h2>${inBrowserTab() && html`<p class="tip"><b>Using an iPhone or iPad? Install Recalled first.</b> Tap Share, then Add to Home Screen, and open it from there. Titles you add in this browser may not appear in the installed app.</p>`}<div class="picks">${KINDS.map((k) => html`<button class="on-k k-${k}" data-do="add" data-v="${k}" aria-label="Add a ${k === 'tv' ? 'TV show' : k}">${icon(k)}<span>${KIND_NAME[k]}</span></button>`)}</div><a class="text" href="#many">Add several at once</a>${canSync() && html`<a class="text" href="#options">Use my diary from another device</a>`}</div>`;
  }
  const now = S.items.filter((i) => i.status === 'now' && (!S.kind || i.kind === S.kind));
  return html`<header class="top"><h1 class="brand">Recalled</h1><div><button class="ico" data-do="search" aria-label="${S.searching ? 'Close search' : 'Search'}" aria-expanded="${S.searching}">${icon(S.searching ? 'close' : 'search')}</button><a class="ico" href="#options" aria-label="Settings">${icon('options')}</a></div></header>
    ${S.searching && html`<label class="search">${icon('search')}<input type="search" id="q" value="${S.query}" placeholder="Titles, people, notes" aria-label="Search your library" autocomplete="off" enterkeyhint="search"></label>`}
    ${kindTabs('kind', S.kind)}
    ${S.searching && tabs('chip', 'Filter', [['best', 'Rated 8 and up'], ['recommended', 'Recommended'], ['hold', 'On hold'], ['dropped', 'Gave up']], S.chip)}
    ${!S.searching && current(now)}
    <div id="results">${results()}</div>`;
}
