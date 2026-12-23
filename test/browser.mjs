// End-to-end checks in a real browser. Needs Playwright and Chrome: node test/browser.mjs
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { sample } from './sample.mjs';
import { toBackup } from '../docs/js/backup.js';
const { chromium } = createRequire(process.env.PW ?? import.meta.url)('playwright');
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json' };
let newer = ''; // stands in for a new release
const server = createServer(async (q, r) => { const p = q.url.split('?')[0].replace(/\/$/, '/index.html'); try { let b = await readFile('docs' + p); if (p === '/sw.js') b = b + newer; r.writeHead(200, { 'content-type': types[p.split('.').pop()] ?? 'text/plain' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, permissions: ['clipboard-read', 'clipboard-write'] });
const p = await ctx.newPage(); p.setDefaultTimeout(4000); const errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const shots = process.env.SHOTS; const shot = async (n, full = true) => { if (shots) { await p.evaluate(() => document.getElementById('toast').classList.remove('on')); await p.waitForTimeout(300); await p.screenshot({ path: `${shots}/${n}.png`, fullPage: full }); } };
const step = async (n, f) => { try { await f(); console.log('ok   ' + n); } catch (e) { console.log('FAIL ' + n + '\n     ' + String(e.message).split('\n').slice(0, 6).join('\n     ')); await browser.close(); process.exit(1); } }; // later steps build on earlier ones
const has = (t) => p.locator('#view').getByText(t, { exact: false }).first().waitFor({ timeout: 2000 });
const act = (d, v) => p.locator(`[data-do="${d}"]${v !== undefined ? `[data-v="${v}"]` : ''}`).first().click({ timeout: 2000 });
const slide = (s, v) => p.locator(s).evaluate((e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, v);
const nav = (h) => p.locator(`#nav a[href="#${h}"]`).click();
const card = async (t) => { await p.locator('.lead').waitFor(); const c = p.locator('button.cd', { hasText: t }); if (await c.count()) await c.first().click({ position: { x: 40, y: 20 } }); await p.locator('.lead', { hasText: t }).click(); };
const title = () => p.locator('#d-title');
await p.goto(url); await p.locator('#view h2').waitFor();
await step('starts empty and inviting', async () => { await has('What did you last watch'); await shot('0-welcome', false); });
await step('adds a film with just a title', async () => { await p.getByRole('button', { name: 'Add a film' }).click(); assert.ok(await p.locator('#d-save').isDisabled()); await title().fill('Paddington 2'); await shot('1-add', false); await p.locator('#d-save').click(); await has('Paddington 2'); assert.equal(await p.locator('.score').count(), 0); });
await step('adds a rated book with an unknown date', async () => { await act('add'); await title().fill('Piranesi'); await act('d-kind', 'book'); await act('d-when', 'none'); await slide('#d-rating', '9'); await act('d-more'); await p.fill('#d-by', 'Susanna Clarke'); await p.fill('#d-note', 'A house like no other'); await p.locator('#d-save').click(); await has('Some time ago'); });
await step('notices a duplicate and keeps one record', async () => { await act('add'); await title().fill('paddington 2'); await act('d-kind', 'film'); await p.getByText('already in Recalled').waitFor(); await p.locator('#d-save').click(); await p.waitForTimeout(100); assert.equal(await p.locator('.entry').count(), 2); await p.locator('.entry', { hasText: 'Paddington' }).click(); await p.locator('.past').first().waitFor(); assert.equal(await p.locator('.past').count(), 2); await act('back'); });
await step('keeps two titles with the same name apart', async () => {
  await p.goto(url + '#many'); await p.fill('#many', 'Dune (1984), 6'); await act('save-many'); await has('1 added'); await p.goto(url + '#home');
  await act('add'); await title().fill('Dune'); await p.getByText('already in Recalled').waitFor(); assert.ok(await p.locator('#d-save').isEnabled());
  await act('d-match', 'new'); assert.ok(await p.locator('#d-save').isDisabled()); assert.equal(await p.evaluate(() => document.activeElement.id), 'd-made');
  await p.keyboard.press('Enter'); assert.ok(await p.locator('#add').isVisible());
  await p.fill('#d-made', '1984'); await p.getByText('You already have the one from 1984').waitFor(); assert.ok(await p.locator('#d-save').isDisabled());
  await p.fill('#d-made', '2021'); assert.ok(await p.locator('#d-save').isEnabled()); await shot('1b-different', false);
  await act('d-kind', 'book'); assert.equal(await p.locator('#d-made').count(), 0); await act('d-kind', 'film'); assert.equal(await p.locator('#d-made').count(), 0);
  await title().fill('Dune (2021)'); assert.equal(await p.inputValue('#d-made'), '2021'); await p.locator('#d-save').click();
  await has('Dune (2021)'); await has('Dune (1984)');
  await act('undo'); assert.equal(await p.locator('.entry', { hasText: 'Dune' }).count(), 1); assert.equal(await p.locator('#view').getByText('(1984)').count(), 0);
  await p.locator('.entry', { hasText: 'Dune' }).click(); await act('confirm'); await act('delete'); });
await step('Enter in a detail saves, and never changes the type', async () => { await act('add'); await title().fill('Emma'); await act('d-kind', 'book'); await act('d-more'); await p.fill('#d-by', 'Jane Austen'); await p.keyboard.press('Enter'); await has('Emma'); assert.match(await p.locator('.entry', { hasText: 'Emma' }).textContent(), /Book/); await act('undo'); });
await step('Date opens the calendar in one tap', async () => {
  const opens = async () => p.evaluate(() => document.activeElement.type === 'date');
  await act('add'); await title().fill('Heat'); await act('d-kind', 'film'); await p.locator('#add .day').click(); assert.ok(await opens()); await p.keyboard.press('Escape'); if (!(await p.locator('#add').isVisible())) { await act('add'); await title().fill('Heat'); await p.locator('#d-date').focus(); }
  assert.equal(await p.locator('#add [data-do=d-when][data-v=today]').getAttribute('aria-pressed'), 'true'); assert.equal(await p.getByText('Day', { exact: true }).count(), 0);
  await p.evaluate(() => { window.kept = document.querySelector('#d-date'); });
  await p.fill('#d-date', '2024-03-05'); assert.equal(await p.locator('#add .day span').innerText(), '5 Mar 2024'); assert.ok(await p.evaluate(() => window.kept === document.querySelector('#d-date')), 'calendar stays open'); await shot('1c-date', false);
  await p.fill('#d-year', '20'); assert.equal(await p.locator('#add .day span').innerText(), '5 Mar 2024'); await p.fill('#d-year', '2019'); assert.equal(await p.locator('#add .day span').innerText(), '2019'); assert.equal(await p.inputValue('#d-date'), '');
  await p.fill('#d-date', '2024-03-05'); await p.locator('#d-save').click(); await has('March 2024');
  await p.locator('.entry', { hasText: 'Heat' }).click(); await act('ask-finish'); await p.locator('#view .day').click(); await p.keyboard.press('Escape'); await p.fill('#finish-date', '2025-07-09'); await shot('1d-finish', false); await p.getByRole('button', { name: 'Finished 9 July 2025' }).click(); await has('9 July 2025'); assert.equal(await p.locator('.past').count(), 2);
  await act('confirm'); await act('delete'); });
await step('Watched on, Recommended by and Tags have choices to tap', async () => {
  await act('add'); await title().fill('Lincoln Lawyer'); await act('d-kind', 'tv'); await act('d-status', 'now'); await p.locator('#d-where').tap(); await shot('1g-add-where', false); await p.locator('.ideas button', { hasText: 'Netflix' }).tap(); assert.equal(await p.inputValue('#d-where'), 'Netflix'); assert.equal(await p.locator('.ideas').count(), 0); await p.locator('#d-save').click();
  await p.locator('.lead', { hasText: 'Lincoln' }).click(); await has('Netflix'); await p.locator('#f-where').tap(); assert.ok((await p.locator('.ideas button').count()) > 5); await p.fill('#f-where', ''); await p.keyboard.type('pri'); assert.deepEqual(await p.locator('.ideas button').allInnerTexts(), ['Prime Video']); await shot('1e-ideas', false); await p.locator('.ideas button').tap(); await p.locator('.hero', { hasText: 'Prime Video' }).waitFor(); assert.equal(await p.inputValue('#f-where'), 'Prime Video'); assert.equal(await p.locator('.ideas').count(), 0);
  await p.fill('#f-where', 'Mubi'); await p.locator('#f-where').blur(); await p.locator('.hero', { hasText: 'Mubi' }).waitFor();
  await p.fill('#f-tags', 'crime, law'); await p.locator('#f-tags').blur(); await p.goto(url + '#home'); await p.locator('.entry').first().click(); await p.locator('#f-tags').tap(); await p.locator('.ideas button', { hasText: 'crime' }).tap(); await p.locator('#f-tags').tap(); await p.keyboard.press('End'); await p.keyboard.type(', la'); await p.locator('.ideas button', { hasText: 'law' }).tap(); assert.equal(await p.inputValue('#f-tags'), 'crime, law'); await p.goto(url + '#home'); await card('Lincoln'); await p.fill('#f-from', 'Tom'); await p.locator('#f-from').blur(); await p.waitForTimeout(200); await p.reload(); assert.equal(await p.inputValue('#f-from'), 'Tom'); assert.equal(await p.inputValue('#f-where'), 'Mubi'); });
await step('rates by tapping and sliding along the blocks', async () => {
  const box = p.locator('#view .rate'); await box.scrollIntoViewIfNeeded(); let b = await box.boundingBox(), y = b.y + b.height / 2; const at = (v) => b.x + (b.width * v) / 10 - 3;
  await p.touchscreen.tap(at(8), y); await p.waitForFunction(() => document.querySelector('#r-out').textContent === '8'); await has('Clear rating'); await box.scrollIntoViewIfNeeded(); b = await box.boundingBox(); y = b.y + b.height / 2;
  await p.mouse.move(at(8), y); await p.mouse.down(); await p.mouse.move(at(4), y, { steps: 4 }); await p.mouse.move(at(6.5), y); await p.mouse.up(); assert.equal(await p.locator('#r-out').innerText(), '6.5'); await p.waitForTimeout(200); await p.reload(); assert.equal(await p.locator('#r-out').innerText(), '6.5');
  await p.locator('#rating').focus(); await p.keyboard.press('ArrowRight'); await p.waitForFunction(() => document.querySelector('#r-out').textContent === '7'); await act('unrate'); assert.equal(await p.locator('#r-out').innerText(), '–'); await act('confirm'); await act('delete'); });
await step('undo takes back an add', async () => { await act('add'); await title().fill('Mistake'); await p.locator('#d-save').click(); await has('Mistake'); await act('undo'); assert.equal(await p.getByText('Mistake').count(), 0); });
await step('tracks a series episode by episode', async () => {
  await act('add'); await title().fill('Slow Horses'); await act('d-kind', 'tv'); await act('d-status', 'now'); await p.locator('#d-save').click();
  await p.locator('.lead').click(); await p.fill('#f-episodes', '3'); await p.locator('#f-episodes').blur(); await p.locator('.eps').waitFor();
  for (const n of [1, 2, 3]) await p.getByRole('button', { name: `Watched episode ${n}` }).click();
  await p.getByRole('button', { name: 'Finish season 1' }).click(); await act('finish', 'today'); await has('Start season 2'); await p.getByRole('button', { name: 'Start season 2' }).click(); await has('Season 2'); await act('back'); });
await step('cards open in place, and episodes tick off on the card', async () => {
  await card('Slow Horses'); await p.fill('#f-episodes', '3'); await p.locator('#f-episodes').blur(); await p.locator('.eps').waitFor(); await act('back');
  await act('add'); await title().fill('Emma'); await act('d-kind', 'book'); await act('d-status', 'now'); await p.locator('#d-save').click(); await p.locator('.cd.open', { hasText: 'Emma' }).waitFor();
  await p.locator('button.cd', { hasText: 'Slow Horses' }).click({ position: { x: 40, y: 20 } }); await p.locator('.cd.open', { hasText: 'Slow Horses' }).waitFor(); assert.equal(await p.locator('.cd.open').count(), 1); assert.match(await p.locator('.cd').first().innerText(), /Slow Horses/);
  await p.locator('.cd .eps button', { hasText: '2' }).click(); await p.locator('.cd.open', { hasText: '2 of 3 watched' }).waitFor(); await act('undo'); await p.locator('.cd.open', { hasText: '0 of 3 watched' }).waitFor(); await card('Emma'); await act('confirm'); await act('delete'); });
await step('updates book progress and rating', async () => { await act('add'); await title().fill('Orbital'); await act('d-kind', 'book'); await act('d-status', 'now'); await p.locator('#d-save').click(); await p.locator('.lead').click(); await p.fill('#f-pages', '144'); await p.locator('#f-pages').blur(); await slide('#progress', '72'); await has('50%'); await has('Page 72 of 144'); await slide('#rating', '7.5'); await has('Good'); await act('back'); });
await step('wishlist to finished without duplicating', async () => { await nav('wishlist'); await act('add-want'); await title().fill('Perfect Days'); await act('d-kind', 'film'); await p.locator('#d-save').click(); await has('Perfect Days'); await p.locator('.panel [data-do=start]').click(); await has('Nothing waiting'); await nav('home'); await p.locator('.lead').waitFor(); assert.equal(await p.locator('#view').getByText('Perfect Days').count(), 1); await p.getByRole('button', { name: /Perfect Days: finished/i }).click(); await p.waitForTimeout(80); assert.equal(await p.locator('.entry', { hasText: 'Perfect Days' }).count(), 1); });
await step('notes what other people recommend', async () => {
  const saved = p.locator('#d-save'); await nav('tips'); await has('Has someone told you'); await p.locator('#view [data-do=add-tip]').click();
  await title().fill('Past Lives'); assert.ok(await saved.isDisabled()); await p.fill('#d-from', 'Priya'); assert.ok(await saved.isEnabled()); await p.fill('#d-note', 'Made her cry'); await saved.click();
  await has('Made her cry'); await has('1 waiting');
  await act('add-tip'); await title().fill('past lives'); await p.fill('#d-from', 'Tom'); await saved.click(); await p.getByRole('heading', { name: 'Tom' }).waitFor(); assert.equal(await p.locator('.entry', { hasText: 'Past Lives' }).count(), 2);
  await act('add-tip'); await title().fill('Shogun'); await act('d-kind', 'tv'); await p.locator('#d-where').tap(); await p.locator('.ideas button', { hasText: 'Disney+' }).tap(); assert.equal(await p.inputValue('#d-where'), 'Disney+'); await act('d-kind', 'book'); assert.equal(await p.inputValue('#d-where'), ''); await act('d-kind', 'tv'); await p.fill('#d-where', 'Disney+'); await act('d-who', 'Priya'); assert.equal(await p.locator('[data-do=d-who][data-v=Priya]').getAttribute('aria-pressed'), 'true'); await shot('6c-addtip', false); await act('d-who', 'Priya'); assert.ok(await saved.isDisabled()); await act('d-who', 'Priya'); await saved.click(); await has('2 waiting');
  await nav('wishlist'); await has('Past Lives'); await has('From Priya, Tom'); assert.equal(await p.locator('#view').getByText('Past Lives').count(), 1);
  await nav('tips'); await p.locator('.entry', { hasText: 'Past Lives' }).first().click(); await act('ask-finish'); await act('finish', 'today'); await slide('#rating', '9'); await nav('tips'); await has('you rate their tips 9 on average'); await act('add'); assert.equal(await p.locator('[data-do=d-who]').count(), 0); await act('close-add');
  for (const t of ['Past Lives', 'Shogun']) { await nav('tips'); await p.locator('.entry', { hasText: t }).first().click(); if (t === 'Shogun') await p.waitForFunction(() => document.querySelector('#f-where')?.value === 'Disney+'); await act('confirm'); await act('delete'); } });
await step('adds many at once', async () => { await p.goto(url + '#many'); await p.fill('#many', 'Heat, 8.5\nHot Fuzz\nPaddington 2'); await act('save-many'); await has('2 added. Already here: Paddington 2.'); });
await step('text typed by people never becomes markup', async () => { await p.goto(url + '#home'); await act('add'); await title().fill('<img src=x onerror=alert(1)>"\''); await p.locator('#d-save').click(); await has('<img src=x'); await p.locator('.entry', { hasText: '<img' }).click(); assert.equal(await p.inputValue('#f-title'), '<img src=x onerror=alert(1)>"\''); await act('confirm'); await act('delete'); });
await step('everything is still there after a reload', async () => { await p.reload(); await has('Slow Horses'); await has('Piranesi'); });
await step('searches notes and people with a typo', async () => { await act('search'); await p.fill('#q', 'house like'); await has('1 title'); await p.fill('#q', 'susana'); await has('Piranesi'); await p.fill('#q', 'zzzz'); await has('Nothing matches'); await act('search'); });
let backup;
await step('saves a backup file', async () => { await p.goto(url + '#options'); await has('Settings'); const [d] = await Promise.all([p.waitForEvent('download'), act('backup')]); backup = await readFile(await d.path(), 'utf8'); assert.ok(JSON.parse(backup).items.length >= 7); await has('Backed up today'); });
await step('restores it after deleting everything', async () => { const n = JSON.parse(backup).items.length; await act('confirm', 'all'); await act('delete-all'); await has('What did you last watch'); await p.goto(url + '#options'); await p.setInputFiles('#file', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(backup) }); await has(`${n} new titles`); await act('restore'); await has(`${n} added`); await p.setInputFiles('#file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('nope') }); await has('isn’t a Recalled backup'); });
await step('works offline', async () => { await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(400); await ctx.setOffline(true); await p.goto(url); await has('Slow Horses'); await ctx.setOffline(false); });
await step('offers an update as soon as there is one, and keeps what you were typing', async () => {
  await p.goto(url + '#home'); await p.reload(); await card('Slow Horses'); assert.ok(await p.locator('#update').isHidden());
  const back = () => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await back(); await p.waitForTimeout(400); assert.ok(await p.locator('#update').isHidden(), 'no offer when nothing is new');
  newer = '\n// newer'; await back(); await p.locator('#update').waitFor(); await shot('1f-update', false);
  await p.fill('#f-note', 'Half a thought'); await Promise.all([p.waitForEvent('load'), act('update')]); await p.locator('#f-note').waitFor(); assert.equal(await p.inputValue('#f-note'), 'Half a thought'); assert.ok(await p.locator('#update').isHidden()); await act('back'); });
await step('an unfinished add survives a reload', async () => { await act('add'); await title().fill('Half typed'); await p.reload(); assert.equal(await title().inputValue(), 'Half typed'); await act('close-add'); });
await step('a full library looks right and shares', async () => {
  await p.goto(url + '#options'); await act('confirm', 'all'); await act('delete-all'); await has('What did you last watch'); await p.goto(url + '#options'); await p.setInputFiles('#file', { name: 's.json', mimeType: 'application/json', buffer: Buffer.from(toBackup(sample())) }); await act('restore'); await nav('home'); await has('Slow Horses'); await shot('2-home'); await p.locator('#nav').waitFor();
  await p.locator('.lead').click(); await shot('3-tv'); await act('back'); await p.locator('.entry', { hasText: 'Oppenheimer' }).click(); await p.locator('.hero', { hasText: 'Oppenheimer' }).waitFor(); const h = await p.locator('.hero h1').evaluate((e) => e.offsetHeight / parseFloat(getComputedStyle(e).lineHeight)); assert.ok(h < 1.5, 'one long word stays on one line'); await shot('4-film'); await act('back'); await card('Project'); await shot('5-book');
  await nav('tips'); await has('Priya'); await shot('6b-tips'); await nav('wishlist'); await shot('6-wishlist'); await act('pick'); assert.equal(await p.locator('.cd.open').count(), 1); await nav('year'); await p.locator('#view a[href="#recommend"]').click(); await has('What should I recommend'); for (const t of ['Parasite', 'Happy Valley', 'Piranesi']) await p.locator('.entry', { hasText: t }).click();
  await act('share-text', 'list'); await p.waitForTimeout(150); const t = await p.evaluate(() => navigator.clipboard.readText()); assert.match(t, /1\. Parasite, 9\.5\/10/); assert.doesNotMatch(t, /knowing nothing/);
  await act('opt', 'notes'); await shot('7-recommend'); await act('share-image', 'list'); await p.locator('figure img').waitFor(); if (shots) await p.locator('figure img').screenshot({ path: shots + '/8-share.png' });
  await nav('year'); const bars = p.locator('.months .col i'); await bars.first().waitFor(); assert.ok(await bars.count() > 3); for (const b of await bars.all()) assert.ok((await b.boundingBox()).height > 10 && (await b.boundingBox()).width > 10); await shot('9-year'); await p.goto(url + '#options'); await shot('10-settings'); await act('theme', 'dark'); await nav('home'); await shot('11-home-dark'); await p.locator('.lead').click(); await shot('12-tv-dark'); await nav('home'); await act('add'); await title().fill('Aftersun'); await shot('13-add-dark', false); await act('close-add');
  await p.setViewportSize({ width: 1180, height: 820 }); await shot('14-wide', false); await p.setViewportSize({ width: 390, height: 844 }); });
await step('nothing overflows at 320 pixels', async () => { await p.setViewportSize({ width: 320, height: 640 }); for (const h of ['home', 'wishlist', 'tips', 'recommend', 'year', 'options', 'many']) { await p.goto(url + '#' + h); await p.waitForTimeout(60); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), h); } });
await step('text is readable on every colour, light and dark', async () => {
  await p.setViewportSize({ width: 390, height: 844 });
  const faint = () => p.evaluate(() => {
    const g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
    const rgb = (c, on) => { g.fillStyle = on ? `rgb(${on})` : '#fff'; g.fillRect(0, 0, 1, 1); g.fillStyle = c; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const lum = (c) => { const [r, gr, b] = c.map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * gr + 0.0722 * b; };
    const root = document.querySelector('#add[open]') ?? document.body, out = [];
    for (const e of root.querySelectorAll('*')) {
      const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || (e.matches('input:not([type=range]), textarea') && e.value);
      if (!own || !e.checkVisibility() || e.closest('.sr, :disabled, .none, #toast, .rate, #nav a:not([aria-current]) span')) continue;
      const chain = []; for (let x = e; x; x = x.parentElement) chain.unshift(getComputedStyle(x).backgroundColor);
      const back = chain.reduce((a, c) => rgb(c, a), null), a = lum(back), b = lum(rgb(getComputedStyle(e).color, back)), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (ratio < 4.5) out.push(`${(e.value || e.textContent).trim().slice(0, 25)} ${ratio.toFixed(2)}`);
    }
    return out; });
  for (const mode of ['light', 'dark']) {
    await p.goto(url + '#options'); await act('theme', mode); assert.deepEqual(await faint(), [], mode + ' settings');
    for (const h of ['home', 'wishlist', 'tips', 'recommend', 'year', 'many']) { await p.goto(url + '#' + h); await p.waitForTimeout(60); assert.deepEqual(await faint(), [], `${mode} ${h}`); }
    for (const t of ['Slow Horses', 'Oppenheimer', 'Project Hail Mary']) { await p.goto(url + '#home'); if (t === 'Oppenheimer') await p.locator('.entry', { hasText: t }).first().click(); else await card(t); await p.locator('.hero').waitFor(); assert.deepEqual(await faint(), [], `${mode} ${t}`); assert.equal(await p.locator('meta[name=theme-color]').first().getAttribute('content'), await p.locator('.banner').evaluate((e) => getComputedStyle(e).backgroundColor)); }
    await act('add'); await title().fill('Dune'); await act('d-more'); await p.waitForTimeout(300); for (const k of ['film', 'tv', 'book']) { await act('d-kind', k); await act('d-recommend'); await p.waitForTimeout(220); if (await p.locator('.toggle').getAttribute('aria-checked') === 'true') assert.notEqual(...await p.locator('.toggle i').evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e, '::after').backgroundColor])); await act('d-recommend'); assert.deepEqual(await faint(), [], `${mode} add ${k}`); await shot(`20-add-${k}-${mode}`, false); } await act('close-add');
  }
  await p.goto(url + '#options'); await act('theme', 'system'); });
await step('shows the version at the bottom of every page', async () => { const { version } = JSON.parse(await readFile('package.json', 'utf8')); for (const h of ['home', 'wishlist', 'tips', 'recommend', 'year', 'options', 'many']) { await p.goto(url + '#' + h); await p.waitForTimeout(60); assert.equal(await p.locator('#view > :last-child').textContent(), 'Recalled ' + version, h); } });
await step('has no pictures on any title', async () => { await p.setViewportSize({ width: 390, height: 844 }); for (const h of ['home', 'wishlist', 'tips', 'recommend', 'year']) { await p.goto(url + '#' + h); await p.waitForTimeout(60); assert.equal(await p.locator('#view img, #view .cover, #view rect').count(), 0); } });
await step('has no examples, and clears old ones but nothing else', async () => {
  await p.goto(url + '#options'); await act('confirm', 'all'); await act('delete-all'); await has('What did you last watch'); assert.equal(await p.getByText('example').count(), 0);
  await p.goto(url + '#many'); await p.fill('#many', 'Mine'); await act('save-many'); await has('1 added');
  const rows = (add) => p.evaluate((x) => new Promise((ok) => { const r = indexedDB.open('recalled'); r.onsuccess = () => { const t = r.result.transaction('items', 'readwrite'), s = t.objectStore('items'); if (x) s.put(x); const g = s.getAll(); t.oncomplete = () => { r.result.close(); ok(g.result.map((i) => i.title)); }; }; }), add);
  assert.equal((await rows({ id: 'old1', kind: 'film', title: 'Made up', status: 'done', example: true, finishes: [] })).length, 2);
  await p.goto(url + '#home'); await p.reload(); await has('Mine'); assert.equal(await p.getByText('Made up').count(), 0); assert.deepEqual(await rows(), ['Mine']); });
await step('stays quick with 3,000 titles', async () => { await p.goto(url + '#options'); await act('confirm', 'all'); await act('delete-all'); await p.goto(url + '#many'); await p.fill('#many', Array.from({ length: 3000 }, (_, i) => `Title ${i}, ${(i % 10) + 1}`).join('\n'), { timeout: 30000 }); await act('save-many'); await has('3000 added'); const t = Date.now(); await nav('home'); await has('Title 0'); await act('search'); await p.fill('#q', 'title 2999'); await has('1 title'); const ms = Date.now() - t; console.log(`     ${ms} ms to open and search`); assert.ok(ms < 2500); });
await step('tells iPhone users to install before adding', async () => {
  for (const [value, n] of [[false, 1], [true, 0]]) { const c = await browser.newContext({ viewport: { width: 390, height: 844 } }); await c.addInitScript((v) => Object.defineProperty(navigator, 'standalone', { value: v }), value); const q = await c.newPage(); await q.goto(url); await q.locator('.welcome').waitFor(); assert.equal(await q.locator('.tip').count(), n); if (shots && n) await q.screenshot({ path: shots + '/0b-install.png' }); await c.close(); } });
await step('no errors in the console', async () => assert.deepEqual(errors, []));
await browser.close(); server.close();
