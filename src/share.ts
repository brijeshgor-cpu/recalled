import { type Item } from './model.js';

export interface ShareOptions { ratings: boolean; where: boolean; notes: boolean }

/** A note goes out only when notes are switched on, and never when it is marked as a spoiler. */
export function detail(i: Item, o: ShareOptions): string {
  return [o.where ? i.where || i.by : '', o.notes && !i.spoiler ? i.note : ''].filter(Boolean).join('. ');
}

export function shareText(heading: string, items: Item[], o: ShareOptions): string {
  return [heading, ...items.map((i, n) => `${n + 1}. ${i.title}${o.ratings && i.rating ? `, ${i.rating}/10` : ''}${detail(i, o) ? `\n   ${detail(i, o)}` : ''}`)].join('\n');
}

/** Draws the picture you share. 1080 wide, as tall as the list needs. */
export function shareImage(heading: string, sub: string, items: Item[], o: ShareOptions): Promise<Blob> {
  const list = items.slice(0, 10), M = 84, rowH = (i: Item): number => (detail(i, o) ? 136 : 100);
  const h = 360 + (sub ? 56 : 0) + list.reduce((a, i) => a + rowH(i), 0) + 110;
  const c = document.createElement('canvas'); c.width = 1080; c.height = Math.max(1080, h);
  const g = c.getContext('2d');
  if (!g) throw new Error('no canvas');
  const font = (w: number, s: number): string => `${w} ${s}px -apple-system, "SF Pro Display", Inter, "Segoe UI", system-ui, sans-serif`;
  const fit = (t: string, w: number): string => { if (g.measureText(t).width <= w) return t; while (t && g.measureText(t + '…').width > w) t = t.slice(0, -1); return t.trimEnd() + '…'; };
  g.fillStyle = '#24382F'; g.fillRect(0, 0, c.width, c.height);
  let y = 170;
  g.fillStyle = '#F4F6F3'; g.font = font(700, 76); g.fillText(fit(heading, 1080 - M * 2), M, y);
  if (sub) { y += 56; g.fillStyle = '#B9CABF'; g.font = font(400, 34); g.fillText(fit(sub, 1080 - M * 2), M, y); }
  y += 120;
  for (const i of list) {
    const score = o.ratings && i.rating ? String(i.rating) : '';
    g.fillStyle = '#F4F6F3'; g.font = font(600, 48); g.fillText(fit(i.title, 1080 - M * 2 - (score ? 130 : 0)), M, y);
    if (score) { g.textAlign = 'right'; g.fillText(score, 1080 - M, y); g.textAlign = 'left'; }
    const d = detail(i, o).replace(/\s+/g, ' ');
    if (d) { g.fillStyle = '#B9CABF'; g.font = font(400, 31); g.fillText(fit(d, 1080 - M * 2), M, y + 48); }
    y += rowH(i);
  }
  g.fillStyle = '#B9CABF'; g.font = font(400, 30); g.fillText('Recalled', M, c.height - 64);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no image'))), 'image/png'));
}
