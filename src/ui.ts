import { type Item, KIND_NAME } from './model.js';
import { named } from './state.js';

export class Safe { constructor(readonly s: string) {} toString(): string { return this.s; } }
export const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const one = (v: unknown): string => (v instanceof Safe ? v.s : Array.isArray(v) ? v.map(one).join('') : v === false || v === null || v === undefined ? '' : esc(v));
/** Every value is escaped unless it is already Safe, so typed text can never become markup. */
export function html(t: TemplateStringsArray, ...v: unknown[]): Safe { return new Safe(t.reduce((a, s, i) => a + s + (i < v.length ? one(v[i]) : ''), '')); }

const P: Record<string, string> = {
  home: 'M4 11l8-7 8 7v9h-5.500v-6h-5v6H4z', wish: 'M7 4h10v16l-5-4-5 4z', plus: 'M12 5v14M5 12h14', send: 'M20 4L11 13M20 4l-6 16-3-7-7-3z', year: 'M5 20v-7M12 20V4M19 20v-11',
  search: 'M11 4.500a6.500 6.500 0 1 0 0 13a6.500 6.500 0 0 0 0-13zM16 16l4.500 4.500', close: 'M6 6l12 12M18 6L6 18', back: 'M15 5l-7 7 7 7', check: 'M5 12.500l4.500 4.500L19 7.500',
  options: 'M4 8h9M19 8h1M4 16h1M11 16h9M16 5.400a2.600 2.600 0 1 0 0 5.200a2.600 2.600 0 0 0 0-5.200zM8 13.400a2.600 2.600 0 1 0 0 5.200a2.600 2.600 0 0 0 0-5.200z',
  shuffle: 'M4 7h3l9 10h4M4 17h3l3-3.300M13 10.300L16 7h4M18 5l2 2-2 2M18 15l2 2-2 2', prev: 'M14 6l-6 6 6 6', next: 'M10 6l6 6-6 6', minus: 'M5 12h14'
};
export const icon = (n: string): Safe => new Safe(`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`);
export const star = new Safe('<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.500l2.900 6.200 6.700.800-5 4.600 1.400 6.700-6-3.400-6 3.400 1.400-6.700-5-4.600 6.700-.800z"/></svg>');
export const score = (r: number | null | undefined): Safe | '' => (r ? html`<span class="score"><span class="sr">Rated </span>${r}${star}</span>` : '');

/** A row of plain text choices. */
export function tabs(name: string, label: string, opts: [string, string][], on: string): Safe {
  return html`<div class="tabs" role="group" aria-label="${label}">${opts.map(([v, l]) => html`<button type="button" data-do="${name}" data-v="${v}" aria-pressed="${v === on}">${l}</button>`)}</div>`;
}
/** One title in a list: its name, a line about it, and your rating. */
export function entry(i: Item, side = ''): Safe {
  return html`<a class="entry" href="#item-${i.id}"><span class="grow"><b>${named(i)}</b><span>${[KIND_NAME[i.kind], side].filter(Boolean).join(', ')}</span></span>${score(i.rating)}</a>`;
}
export function slider(id: string, value: number, min: number, max: number, step: number, label: string, cls = ''): Safe {
  return html`<input type="range" id="${id}" class="${cls}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${label}" style="--f:${fill(value, min, max)}">`;
}
export const fill = (v: number, a: number, b: number): string => `${b > a ? ((v - a) / (b - a)) * 100 : 0}%`;
export function toggle(name: string, v: string, label: string, on: boolean): Safe {
  return html`<button type="button" class="toggle" role="switch" aria-checked="${on}" data-do="${name}" data-v="${v}"><span>${label}</span><i></i></button>`;
}
