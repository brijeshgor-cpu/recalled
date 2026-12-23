import { type Item, KIND_NAME, ratingWord, STATUSES, statusName } from '../model.js';
import { bookPercent } from '../library.js';
import { longDate } from '../dates.js';
import { html, icon, type Safe, score, slider } from '../ui.js';
import { named, S } from '../state.js';

const field = (k: string, label: string, v: string | number, o: { mode?: string; list?: string; hint?: string } = {}): Safe =>
  html`<label class="field"><span>${label}</span><input data-field="${k}" id="f-${k}" value="${v}" placeholder="${o.hint ?? 'Add'}" inputmode="${o.mode ?? 'text'}" autocomplete="off" ${o.list ? html`list="${o.list}"` : ''}></label>`;

function progress(i: Item): Safe | '' {
  if (i.kind === 'film') return i.status === 'now' ? html`<button class="main wide" data-do="ask-finish">Finished</button>` : '';
  if (i.kind === 'book') {
    const p = bookPercent(i);
    return html`<section class="meter"><output class="huge" id="p-out">${p}%</output><p class="quiet" id="p-sub">${i.pages ? `Page ${i.page} of ${i.pages}` : 'How far through you are'}</p>${slider('progress', i.pages ? i.page : p, 0, i.pages || 100, 1, 'Reading progress')}<button class="main wide" data-do="ask-finish">Finished</button></section>`;
  }
  const full = i.episodes > 0 && i.episode >= i.episodes;
  return html`<section class="tv">${full ? html`<button class="main wide" data-do="ask-finish">Finish season ${i.season}</button>` : html`<button class="main wide" data-do="step" data-id="${i.id}">Watched episode ${i.episode + 1}</button>`}
    <div class="between"><b>Season ${i.season}</b><span class="quiet">${i.episodes ? `${i.episode} of ${i.episodes} watched` : `${i.episode} watched`}</span></div>
    ${i.episodes > 0 && i.episodes <= 40 && html`<div class="eps" role="group" aria-label="Episodes">${Array.from({ length: i.episodes }, (_, n) => html`<button data-do="episode" data-v="${n + 1}" aria-pressed="${n < i.episode}" aria-label="Episode ${n + 1}">${n + 1}</button>`)}</div>`}
    ${!full && html`<button class="text" data-do="ask-finish">Finish season ${i.season} now</button>`}</section>`;
}

export function finishForm(): Safe {
  return html`<section class="ask"><b>When did you finish?</b><div class="tabs">${([['today', 'Today'], ['month', 'This month'], ['year', 'This year'], ['none', 'Not sure']] as const).map(([v, l]) => html`<button data-do="finish" data-v="${v}">${l}</button>`)}</div><label class="field"><span>Another date</span><input type="date" id="finish-date"></label><button class="text" data-do="ask-finish">Cancel</button></section>`;
}

export function item(i: Item): Safe {
  const active = i.status === 'now';
  const meta = [i.by, i.year, i.where].filter(Boolean).join(', ') || KIND_NAME[i.kind];
  return html`<div class="banner on-k k-${i.kind}"><header class="top detail"><button class="ico" data-do="back" aria-label="Back">${icon('back')}</button></header>
  <div class="hero"><h1>${i.title}</h1><p>${meta}</p></div></div><article class="item k-${i.kind}">
    ${S.asking === i.id ? finishForm() : active ? progress(i) : i.status === 'want' || i.status === 'hold' || i.status === 'dropped'
      ? html`<div class="pair"><button class="main" data-do="start" data-id="${i.id}">${i.status === 'want' ? 'Start' : 'Pick up again'}</button><button class="soft" data-do="ask-finish">Finished</button></div>` : ''}
    ${i.status !== 'want' && html`<section class="meter"><output class="huge ${i.rating ? '' : 'none'}" id="r-out">${i.rating ?? '–'}</output><p class="quiet" id="r-sub">${i.rating ? ratingWord(i.rating) : 'Slide to rate'}</p>${slider('rating', i.rating ?? 1, 1, 10, 0.5, 'Your rating')}
      <button class="soft wide" data-do="recommend" aria-pressed="${i.recommend}">${i.recommend ? html`${icon('check')}Recommended` : 'Recommend'}</button>${i.rating && html`<button class="text quiet" data-do="unrate">Clear rating</button>`}</section>`}
    <section><h2><label for="f-note">Notes</label></h2>${i.spoiler && !S.reveal && i.note
      ? html`<button class="text left" data-do="reveal">Show note, contains spoilers</button>`
      : html`<textarea data-field="note" id="f-note" rows="2" placeholder="What do you want to remember?">${i.note}</textarea>${i.note && html`<button class="text left quiet" data-do="spoiler">${i.spoiler ? 'Not a spoiler' : 'Hide as a spoiler'}</button>`}`}</section>
    ${i.finishes.length > 0 && html`<section><h2>${i.kind === 'book' ? 'Read' : 'Watched'}</h2>${i.finishes.map((f, n) => html`<div class="past"><span>${f.season ? `Season ${f.season}, ` : ''}${f.season && !f.date ? 'date not known' : longDate(f.date)}</span>${score(f.rating)}<button class="ico" data-do="unfinish" data-v="${n}" aria-label="Remove this date">${icon('close')}</button></div>`).reverse()}</section>`}
    ${i.status === 'done' && S.asking !== i.id && html`<div class="pair">${i.kind === 'tv' && html`<button class="soft" data-do="start" data-id="${i.id}">Start season ${i.season + 1}</button>`}<button class="soft" data-do="ask-finish">${i.kind === 'book' ? 'Read again' : 'Watched again'}</button></div>`}
    <section class="fields"><h2>Details</h2>
      ${field('title', 'Title', i.title)}
      <label class="field"><span>Status</span><select data-field="status" id="f-status">${STATUSES.map((s) => html`<option value="${s}" ${s === i.status ? html`selected` : ''}>${statusName(s, i.kind)}</option>`)}</select></label>
      ${i.kind === 'tv' && html`${field('season', 'Season', i.season, { mode: 'numeric' })}${field('episodes', 'Episodes in season', i.episodes || '', { mode: 'numeric' })}`}
      ${i.kind === 'book' && field('pages', 'Pages', i.pages || '', { mode: 'numeric' })}
      ${field('by', i.kind === 'book' ? 'Author' : i.kind === 'film' ? 'Director or cast' : 'Cast', i.by)}
      ${field('year', 'Year', i.year, { mode: 'numeric' })}
      ${field('where', i.kind === 'book' ? 'Format' : 'Watched on', i.where, { list: i.kind === 'book' ? 'formats' : 'places' })}
      ${field('from', 'Recommended by', i.from, { list: 'people' })}
      ${field('tags', 'Tags', i.tags.join(', '), { hint: 'crime, British' })}
    </section>
    ${S.confirm === i.id ? html`<section class="ask"><b>Delete ${named(i)}?</b><p class="quiet">Its rating, notes and dates go too.</p><div class="pair"><button class="soft danger" data-do="delete">Delete</button><button class="soft" data-do="confirm" data-v="">Keep it</button></div></section>` : html`<button class="text danger" data-do="confirm" data-v="${i.id}">Delete</button>`}
  </article>`;
}
