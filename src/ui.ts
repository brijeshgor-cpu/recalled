import { type Item, KIND_NAME } from './model.js';
import { named } from './state.js';
import { pickedDate, today } from './dates.js';

export class Safe { constructor(readonly s: string) {} toString(): string { return this.s; } }
export const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const one = (v: unknown): string => (v instanceof Safe ? v.s : Array.isArray(v) ? v.map(one).join('') : v === false || v === null || v === undefined ? '' : esc(v));
/** Every value is escaped unless it is already Safe, so typed text can never become markup. */
export function html(t: TemplateStringsArray, ...v: unknown[]): Safe { return new Safe(t.reduce((a, s, i) => a + s + (i < v.length ? one(v[i]) : ''), '')); }

const P: Record<string, string> = {
  home: 'M4 11l8-7 8 7v9h-5.500v-6h-5v6H4z', wish: 'M7 4h10v16l-5-4-5 4z', plus: 'M12 5v14M5 12h14', send: 'M20 4L11 13M20 4l-6 16-3-7-7-3z', year: 'M5 20v-7M12 20V4M19 20v-11',
  search: 'M11 4.500a6.500 6.500 0 1 0 0 13a6.500 6.500 0 0 0 0-13zM16 16l4.500 4.500', close: 'M6 6l12 12M18 6L6 18', back: 'M15 5l-7 7 7 7', check: 'M5 12.500l4.500 4.500L19 7.500',
  options: 'M4 8h9M19 8h1M4 16h1M11 16h9M16 5.400a2.600 2.600 0 1 0 0 5.200a2.600 2.600 0 0 0 0-5.200zM8 13.400a2.600 2.600 0 1 0 0 5.200a2.600 2.600 0 0 0 0-5.200z',
  shuffle: 'M4 7h3l9 10h4M4 17h3l3-3.300M13 10.300L16 7h4M18 5l2 2-2 2M18 15l2 2-2 2', prev: 'M14 6l-6 6 6 6', tips: 'M4 5h16v11h-9l-4.500 4v-4H4z', film: 'M4 5h16v14H4zM4 9.500h16M9 5l-2 4.500M15 5l-2 4.500', tv: 'M4 7h16v11H4zM8 3l4 4 4-4M9 21h6', book: 'M12 7c-2-1.700-5-2-8-1.500v12.500c3-.5 6-.2 8 1.500 2-1.700 5-2 8-1.500V5.500c-3-.5-6-.2-8 1.500zM12 7v12.500', next: 'M10 6l6 6-6 6', minus: 'M5 12h14'
};
export const icon = (n: string): Safe => new Safe(`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`);
export const score = (r: number | null | undefined): Safe | '' => (r ? html`<span class="score"><span class="sr">Rated </span>${r}</span>` : '');

/** A row of plain text choices. */
export function tabs(name: string, label: string, opts: [string, string][], on: string): Safe {
  return html`<div class="tabs" role="group" aria-label="${label}">${opts.map(([v, l]) => html`<button type="button" class="${v in KIND_NAME ? `k-${v}` : ''}" data-do="${name}" data-v="${v}" aria-pressed="${v === on}">${l}</button>`)}</div>`;
}
/** Quick answers to "when", then Date. The real date field lies over the word Date, so one tap opens the phone's own calendar. */
export function whenTabs(name: string, id: string, opts: [string, string][], on: string, date = ''): Safe {
  return html`<div class="tabs when" role="group" aria-label="When">${opts.map(([v, l]) => html`<button type="button" data-do="${name}" data-v="${v}" aria-pressed="${v === on}">${l}</button>`)}<label class="day ${on === 'pick' ? 'on' : ''}"><span>${pickedDate(date)}</span><input type="date" id="${id}" max="${today()}" value="${date.length === 10 ? date : ''}" aria-label="Choose a date"></label></div>`;
}
/** One title in a list: its name, a line about it, and your rating. */
export function entry(i: Item, side = '', date: Safe | '' = ''): Safe {
  return html`<a class="entry k-${i.kind}" href="#item-${i.id}">${date}<span class="grow"><b>${named(i)}</b><span>${[KIND_NAME[i.kind], side].filter(Boolean).join(', ')}</span></span>${score(i.rating)}</a>`;
}
export function slider(id: string, value: number, min: number, max: number, step: number, label: string, cls = ''): Safe {
  return html`<input type="range" id="${id}" class="${cls}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${label}" style="--f:${fill(value, min, max)}">`;
}
/** Ten blocks to rate with. The slider inside does the work for keyboards and VoiceOver; app.ts handles touch. */
export function rate(id: string, value: number | null): Safe {
  return html`<div class="rate"><input type="range" id="${id}" class="${value ? '' : 'unset'}" min="1" max="10" step="0.5" value="${value ?? 1}" aria-label="Your rating" style="--f:${(value ?? 0) * 10}%"></div>`;
}
/** Overlapping cards with one open. Tapping another opens it in place. */
export function stack(cards: Item[], open: string, side: (i: Item) => string, inside: (i: Item) => Safe, cls = ''): Safe {
  return html`<div class="stack">${cards.map((i) => i.id === open
    ? html`<div class="cd open ${cls} on-k k-${i.kind}">${inside(i)}</div>`
    : html`<button class="cd on-k k-${i.kind}" data-do="open" data-id="${i.id}" aria-expanded="false"><b>${named(i)}</b><span>${side(i)}</span></button>`)}</div>`;
}
/** The length of the longest word, so big titles shrink before a word has to break. */
export const fit = (t: string): string => `--w:${Math.max(...t.split(/[\s-]+/).map((w) => w.length))}`;
export const fill = (v: number, a: number, b: number): string => `${b > a ? ((v - a) / (b - a)) * 100 : 0}%`;
export function toggle(name: string, v: string, label: string, on: boolean): Safe {
  return html`<button type="button" class="toggle" role="switch" aria-checked="${on}" data-do="${name}" data-v="${v}"><span>${label}</span><i></i></button>`;
}
