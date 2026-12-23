import { type Item, KIND_NAME, KINDS, ratingWord, statusName } from '../model.js';
import { byPerson, decide, saidBy, yearFor } from '../library.js';
import { html, icon, rate, type Safe, tabs, toggle, whenTabs } from '../ui.js';
import { S } from '../state.js';

export function sameNote(): Safe | '' {
  const d = S.draft, { matches, same, year } = decide(S.items, d);
  if (!matches.length) return '';
  const again = (i: Item): string => {
    const what = d.status === 'done' && i.finishes.length ? (i.kind === 'book' ? 'Read again' : 'Watched again') : 'Same one';
    return matches.length > 1 ? `${what}, ${yearFor(i) || 'no year'}` : what;
  };
  return html`<p class="notice"><span>${matches[0]!.title} is already in Recalled.</span>${same && html`<button type="button" data-do="open-same" data-id="${same.id}">Open it</button>`}</p>
    <div class="chips" role="group" aria-label="Which one is it?">${matches.map((i) => html`<button type="button" data-do="d-match" data-v="${i.id}" aria-pressed="${i === same}">${again(i)}</button>`)}<button type="button" data-do="d-match" data-v="new" aria-pressed="${!same}">It’s a different one</button></div>
    ${!same && html`<label class="field"><span>Year it came out</span><input id="d-made" inputmode="numeric" maxlength="4" placeholder="Add" value="${year}" aria-describedby="d-made-note"></label><p class="quiet" id="d-made-note" role="status">${yearNote()}</p>`}`;
}
/** Why a different one can't be saved yet. */
export function yearNote(): string {
  const { ready, year, matches } = decide(S.items, S.draft);
  return ready ? '' : year.length === 4 && matches.some((i) => yearFor(i) === year) ? `You already have the one from ${year}.` : 'Add the year so you can tell them apart.';
}
/** A tip also needs to know who it came from. */
export const canSave = (): boolean => decide(S.items, S.draft).ready && (!S.draft.tip || !!S.draft.from.trim());

function tipFields(): Safe {
  const d = S.draft, known = byPerson(S.items).slice(0, 8);
  return html`<div class="who"><b>Who recommended it?</b>${known.length > 0 && html`<div class="chips" role="group" aria-label="People">${known.map((p) => html`<button type="button" data-do="d-who" data-v="${p.name}" aria-pressed="${saidBy(d.from, p.name)}">${p.name}</button>`)}</div>`}
      <label class="field"><span>Name</span><input id="d-from" value="${d.from}" placeholder="Add" autocapitalize="words"></label></div>
    <div><label for="d-note"><b>Why they liked it</b></label><textarea id="d-note" class="why" rows="2" placeholder="Optional">${d.note}</textarea></div>`;
}
/** Only the title is needed. Everything else is a tap, or hidden until asked for. */
export function add(): Safe {
  const d = S.draft, book = d.kind === 'book';
  return html`<form id="add-form" autocomplete="off"><header class="top"><button type="button" class="ico" data-do="close-add" aria-label="Close">${icon('close')}</button></header>
    <div class="sheet"><label class="sr" for="d-title">Title</label><textarea id="d-title" class="bigtype" rows="1" enterkeyhint="done" placeholder="${d.tip ? 'What did they recommend?' : 'What did you watch or read?'}">${d.title}</textarea>
    <div id="same">${sameNote()}</div>
    ${tabs('d-kind', 'Type', KINDS.map((k): [string, string] => [k, KIND_NAME[k]]), d.kind)}
    ${d.tip ? html`${tipFields()}<div><label class="field"><span>${book ? 'Format' : 'Watched on'}</span><input id="d-where" value="${d.where}" placeholder="Add" data-ideas="where"></label></div>` : html`<div class="chips" role="group" aria-label="Status">${(['done', 'now', 'want'] as const).map((s) => html`<button type="button" data-do="d-status" data-v="${s}" aria-pressed="${s === d.status}">${statusName(s, d.kind)}</button>`)}</div>
    ${d.status === 'done' && html`<div><b>When</b>${whenTabs('d-when', 'd-date', [['today', 'Today'], ['month', 'This month'], ['none', 'Not sure']], d.when, d.date)}
      <label class="field" id="d-year-row" ${d.when === 'pick' ? '' : html`hidden`}><span>Or just a year</span><input id="d-year" inputmode="numeric" maxlength="4" placeholder="Add" value="${d.date.length === 4 ? d.date : ''}"></label></div>`}
    ${d.status !== 'want' && html`<div><div class="between"><b>Rating</b><span class="quiet" id="d-r-out">${d.rating ? `${d.rating}, ${ratingWord(d.rating).toLowerCase()}` : 'Optional'}</span></div>${rate('d-rating', d.rating)}</div>`}
    <div><label class="field"><span>${book ? 'Format' : 'Watched on'}</span><input id="d-where" value="${d.where}" placeholder="Add" data-ideas="where"></label></div>
    ${d.more ? html`<div class="fields">
      <label class="field"><span>${book ? 'Author' : 'Director or cast'}</span><input id="d-by" value="${d.by}" placeholder="Add"></label>
      <label class="field"><span>Recommended by</span><input id="d-from" value="${d.from}" placeholder="Add" data-ideas="from"></label>
      <textarea id="d-note" rows="2" placeholder="Notes" aria-label="Notes">${d.note}</textarea>
      ${d.status !== 'want' && toggle('d-recommend', '', 'I’d recommend it', d.recommend)}</div>` : html`<button type="button" class="text left" data-do="d-more">Add a note or details</button>`}`}
    <button type="submit" class="main wide" id="d-save" data-do="save-new" ${canSave() ? '' : html`disabled`}>Save</button></div></form>`;
}
