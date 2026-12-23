import { type Item, type Kind } from './model.js';

export interface ShareOptions { ratings: boolean; where: boolean; notes: boolean }

/** A note goes out only when notes are switched on, and never when it is marked as a spoiler. */
export function detail(i: Item, o: ShareOptions): string {
  return [o.where ? i.where || i.by : '', o.notes && !i.spoiler ? i.note : ''].filter(Boolean).join('. ');
}

export function shareText(heading: string, items: Item[], o: ShareOptions): string {
  return [heading, ...items.map((i, n) => `${n + 1}. ${i.title}${o.ratings && i.rating ? `, ${i.rating}/10` : ''}${detail(i, o) ? `\n   ${detail(i, o)}` : ''}`)].join('\n');
}

// The same three colours as docs/app.css: fill, then text.
const COLOUR: Record<Kind, [string, string]> = { film: ['#FF5A47', '#14121A'], tv: ['#2B4DFF', '#FFFFFF'], book: ['#FFC720', '#14121A'] };

/** Draws the picture you share: one band of colour per title. 1080 wide, as tall as the list needs. */
export function shareImage(heading: string, sub: string, items: Item[], o: ShareOptions): Promise<Blob> {
  const list = items.slice(0, 10), M = 48, P = 40, W = 1080 - M * 2, rowH = (i: Item): number => (detail(i, o) ? 168 : 128);
  const top = sub ? 270 : 214;
  const c = document.createElement('canvas'); c.width = 1080; c.height = top + list.reduce((a, i) => a + rowH(i) + 14, 0) + 106;
  const g = c.getContext('2d');
  if (!g) throw new Error('no canvas');
  const font = (w: number, s: number): string => `${w} ${s}px -apple-system, "SF Pro Display", Inter, "Segoe UI", system-ui, sans-serif`;
  const fit = (t: string, w: number): string => { if (g.measureText(t).width <= w) return t; while (t && g.measureText(t + '…').width > w) t = t.slice(0, -1); return t.trimEnd() + '…'; };
  g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#14121A'; g.font = font(800, 92); g.letterSpacing = '-4px'; g.fillText(fit(heading, W - 16), M + 4, 150); g.letterSpacing = '0px';
  if (sub) { g.font = font(500, 36); g.fillText(fit(sub, W - 16), M + 8, 212); }
  let y = top;
  for (const i of list) {
    const [fill, ink] = COLOUR[i.kind], h = rowH(i), score = o.ratings && i.rating ? String(i.rating) : '', d = detail(i, o).replace(/\s+/g, ' ');
    g.fillStyle = fill; g.beginPath(); g.roundRect(M, y, W, h, 36); g.fill();
    g.fillStyle = ink; g.font = font(800, 54); g.letterSpacing = '-2px'; g.fillText(fit(i.title, W - P * 2 - (score ? 140 : 0)), M + P, y + (d ? 78 : 83));
    if (score) { g.textAlign = 'right'; g.fillText(score, M + W - P, y + h / 2 + 19); g.textAlign = 'left'; }
    g.letterSpacing = '0px';
    if (d) { g.font = font(500, 32); g.fillText(fit(d, W - P * 2 - (score ? 140 : 0)), M + P, y + 126); }
    y += h + 14;
  }
  g.fillStyle = '#14121A'; g.font = font(800, 34); g.letterSpacing = '-1px'; g.fillText('Recalled', M + 8, c.height - 46);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no image'))), 'image/png'));
}
