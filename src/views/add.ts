import { KIND_NAME, KINDS, ratingWord, statusName } from '../model.js';
import { findSame } from '../library.js';
import { html, icon, type Safe, slider, tabs, toggle } from '../ui.js';
import { S } from '../state.js';

export function sameNote(): Safe | '' {
  const same = findSame(S.items, S.draft.title, S.draft.kind);
  return same ? html`<p class="notice"><span>${same.title} is already in Recalled.</span><button data-do="open-same" data-id="${same.id}">Open it</button></p>` : '';
}
/** Only the title is needed. Everything else is a tap, or hidden until asked for. */
export function add(): Safe {
  const d = S.draft, book = d.kind === 'book';
  return html`<form id="add-form" autocomplete="off"><header class="top"><button type="button" class="ico" data-do="close-add" aria-label="Close">${icon('close')}</button></header>
    <div class="sheet"><label class="sr" for="d-title">Title</label><textarea id="d-title" class="bigtype" rows="1" enterkeyhint="done" placeholder="What did you watch or read?">${d.title}</textarea>
    <div id="same">${sameNote()}</div>
    ${tabs('d-kind', 'Type', KINDS.map((k): [string, string] => [k, KIND_NAME[k]]), d.kind)}
    <div class="chips" role="group" aria-label="Status">${(['done', 'now', 'want'] as const).map((s) => html`<button type="button" data-do="d-status" data-v="${s}" aria-pressed="${s === d.status}">${statusName(s, d.kind)}</button>`)}</div>
    ${d.status === 'done' && html`<div><b>When</b>${tabs('d-when', 'When', [['today', 'Today'], ['month', 'This month'], ['none', 'Not sure'], ['pick', 'Date']], d.when)}
      ${d.when === 'pick' && html`<div class="pick"><label class="field"><span>Day</span><input type="date" id="d-date" value="${d.date.length === 10 ? d.date : ''}"></label><label class="field"><span>Or just a year</span><input id="d-year" inputmode="numeric" maxlength="4" placeholder="2019" value="${d.date.length === 4 ? d.date : ''}"></label></div>`}</div>`}
    ${d.status !== 'want' && html`<div><div class="between"><b>Rating</b><span class="quiet" id="d-r-out">${d.rating ? `${d.rating}, ${ratingWord(d.rating).toLowerCase()}` : 'Optional'}</span></div>${slider('d-rating', d.rating ?? 1, 1, 10, 0.5, 'Your rating', d.rating ? '' : 'unset')}</div>`}
    ${d.more ? html`<div class="fields">
      <label class="field"><span>${book ? 'Author' : 'Director or cast'}</span><input id="d-by" value="${d.by}" placeholder="Add"></label>
      <label class="field"><span>${book ? 'Format' : 'Watched on'}</span><input id="d-where" value="${d.where}" placeholder="Add" list="${book ? 'formats' : 'places'}"></label>
      <label class="field"><span>Recommended by</span><input id="d-from" value="${d.from}" placeholder="Add" list="people"></label>
      <textarea id="d-note" rows="2" placeholder="Notes" aria-label="Notes">${d.note}</textarea>
      ${d.status !== 'want' && toggle('d-recommend', '', 'I’d recommend it', d.recommend)}</div>` : html`<button type="button" class="text left" data-do="d-more">Add a note or details</button>`}
    <button type="button" class="main wide" id="d-save" data-do="save-new" ${d.title.trim() ? '' : html`disabled`}>Save</button></div></form>`;
}
