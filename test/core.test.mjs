import test from 'node:test';
import assert from 'node:assert/strict';
import { makeItem, cleanDate } from '../docs/js/model.js';
import * as L from '../docs/js/library.js';
import { yearOf, years } from '../docs/js/insights.js';
import { toBackup, readBackup, toCsv } from '../docs/js/backup.js';
import { shareText } from '../docs/js/share.js';
import { longDate, shortDate } from '../docs/js/dates.js';

const I = (o) => makeItem({ kind: 'film', title: 'X', ...o });

test('only a title is needed, and ratings stay optional', () => {
  const i = makeItem({ title: ' Parasite ' });
  assert.equal(i.title, 'Parasite'); assert.equal(i.rating, null); assert.deepEqual(i.finishes, []);
});
test('ratings are 1 to 10 in half points', () => {
  assert.equal(I({ rating: 7.5 }).rating, 7.5); assert.equal(I({ rating: 7.3 }).rating, 7.5);
  assert.equal(I({ rating: 11 }).rating, null); assert.equal(I({ rating: 0 }).rating, null); assert.equal(I({ rating: '' }).rating, null);
});
test('dates can be exact, a month, a year or unknown, and are never invented', () => {
  assert.equal(cleanDate('2026-12-18'), '2026-12-18'); assert.equal(cleanDate('2026'), '2026'); assert.equal(cleanDate('soon'), ''); assert.equal(cleanDate('2026-02-31'), '2026-02');
  assert.equal(longDate('2026-12'), 'December 2026'); assert.equal(longDate(''), 'Date not known'); assert.equal(shortDate('2026-12-08'), '8 Dec'); assert.equal(shortDate('2026-12'), '');
});
test('duplicates are found despite case, accents, punctuation and "The"', () => {
  const xs = [I({ title: 'The Bear', kind: 'tv' }), I({ title: 'Amélie' })];
  assert.ok(L.findSame(xs, 'bear', 'tv')); assert.ok(L.findSame(xs, 'AMELIE', 'film')); assert.ok(!L.findSame(xs, 'The Bear', 'film')); assert.ok(!L.findSame(xs, '', 'film'));
});
test('watching again adds to the same record', () => {
  let i = L.finish(I({ rating: 8.5 }), '2023-07'); i = L.finish(i, '2026-12-18', 9);
  assert.equal(i.finishes.length, 2); assert.equal(i.rating, 9); assert.equal(i.finishes[0].rating, 8.5); assert.equal(L.lastFinish(i).date, '2026-12-18');
});
test('episodes stop at the end of the season, then the next season starts clean', () => {
  let i = makeItem({ kind: 'tv', title: 'Slow Horses', status: 'now', season: 3, episode: 5, episodes: 6 });
  i = L.nextEpisode(L.nextEpisode(i)); assert.equal(i.episode, 6);
  i = L.finish(i, '2026-12-21'); assert.equal(i.status, 'done'); assert.equal(i.finishes[0].season, 3);
  i = L.start(i); assert.deepEqual([i.season, i.episode, i.episodes, i.status], [4, 0, 0, 'now']); assert.equal(i.finishes.length, 1);
});
test('resuming something on hold keeps your place', () => {
  const i = L.start(makeItem({ kind: 'tv', title: 'T', status: 'hold', season: 2, episode: 3 })); assert.deepEqual([i.season, i.episode, i.status], [2, 3, 'now']);
});
test('book progress works from pages or a percentage', () => {
  assert.equal(L.bookPercent(makeItem({ kind: 'book', title: 'B', page: 214, pages: 476 })), 45);
  assert.equal(L.bookPercent(makeItem({ kind: 'book', title: 'B', percent: 30 })), 30);
  assert.equal(L.bookPercent(L.finish(makeItem({ kind: 'book', title: 'B', page: 2, pages: 10 }), '')), 100);
});
test('wishlist moves keep one record', () => {
  const w = I({ status: 'want', note: 'n' }), n = L.start(w), d = L.finish(n, '2026'); assert.equal(d.id, w.id); assert.equal(d.note, 'n');
});
test('search covers notes, people, places, tags, typos and ratings', () => {
  const i = I({ title: 'Slow Horses', kind: 'tv', by: 'Gary Oldman', note: 'Excellent ending', where: 'Netflix', from: 'Priya', tags: ['British', 'crime'], rating: 9 });
  for (const q of ['slow', 'british crime', 'gary', 'excellent ending', 'netflix 9', 'priya', 'hrses', 'horsse', 'SLOW tv']) assert.ok(L.matches(i, q), q);
  for (const q of ['netflix 10', 'spanish crime', 'zzz']) assert.ok(!L.matches(i, q), q);
});
test('filters combine', () => {
  const xs = [I({ title: 'A', rating: 9, recommend: true }), I({ title: 'B', rating: 9 }), I({ title: 'C', kind: 'book', rating: 9, recommend: true })];
  assert.deepEqual(L.select(xs, { kind: 'film', best: true, recommended: true }).map((i) => i.title), ['A']);
});
test('timeline is newest first with vague and unknown dates in the right place', () => {
  const f = (t, d) => I({ title: t, finishes: [{ date: d }] });
  assert.deepEqual(L.timeline([f('u', ''), f('y', '2026'), f('d', '2026-12-18'), f('j', '2026-01-03'), f('o', '2025-12-30')]).map((g) => g.key), ['2026-12', '2026-01', '2026', '2025-12', '']);
});
test('adding many reads ratings, keeps commas and numbers in titles, and skips repeats', () => {
  const r = L.parseLines('Oppenheimer, 9\nThe Good, the Bad and the Ugly\n\n1917\nBlade Runner 2049\noppenheimer\nHeat, 7.5\nApollo, 13', 'film', []);
  assert.deepEqual(r.fresh.map((i) => [i.title, i.rating]), [['Oppenheimer', 9], ['The Good, the Bad and the Ugly', null], ['1917', null], ['Blade Runner 2049', null], ['Heat', 7.5], ['Apollo, 13', null]]);
  assert.deepEqual(r.known, ['oppenheimer']); assert.equal(r.fresh[0].finishes[0].date, '');
});
test('year totals count each finish once and leave out undated ones', () => {
  const xs = [I({ title: 'A', rating: 8, finishes: [{ date: '2025-01-01' }, { date: '2026-12-01', rating: 9 }] }), I({ title: 'B', finishes: [{ date: '2026' }] }), I({ title: 'C', finishes: [{ date: '' }] }),
    makeItem({ kind: 'tv', title: 'T', rating: 7, finishes: [{ date: '2026-03', season: 1 }, { date: '2026-04', season: 2 }] })];
  const y = yearOf(xs, '2026');
  assert.deepEqual(y.counts, { film: 2, tv: 2, book: 0 }); assert.equal(y.noMonth, 1); assert.equal(y.months[11], 1); assert.equal(y.again, 1); assert.equal(y.average, 7.7);
  assert.deepEqual(years(xs, 2026), ['2026', '2025']);
});
test('a backup restores everything and never overwrites', () => {
  const xs = [L.finish(I({ title: 'A', rating: 9, note: 'line 1\nline 2', tags: ['t'] }), '2026-12')];
  const t = toBackup(xs); const r = readBackup(t, []);
  assert.deepEqual(r.add[0], xs[0]); assert.equal(readBackup(t, xs).add.length, 0); assert.equal(readBackup(t, xs).same.length, 1);
  assert.throws(() => readBackup('hello', []), /Recalled backup/); assert.throws(() => readBackup('{"app":"Other","items":[]}', []), /Recalled backup/); assert.throws(() => readBackup('{"app":"Recalled","version":99,"items":[]}', []), /newer/);
});
test('a damaged or hostile backup is made safe', () => {
  const r = readBackup(JSON.stringify({ app: 'Recalled', version: 1, items: [null, 5, {}, { title: 'Ok', id: '"><img>', kind: 'virus', rating: 'x', finishes: 'no', tags: 3 }] }), []);
  assert.equal(r.add.length, 1); assert.match(r.add[0].id, /^[a-z0-9]+$/); assert.equal(r.add[0].kind, 'film');
});
test('examples stay out of backups', () => { assert.equal(JSON.parse(toBackup([I({ example: true })])).items.length, 0); });
test('CSV quotes text and disarms formulas', () => {
  const c = toCsv([I({ title: 'A, "B"', note: '=1+1' })]); assert.match(c, /"A, ""B"""/); assert.match(c, /'=1\+1/);
});
test('notes are shared only when chosen, and spoilers never', () => {
  const xs = [I({ title: 'A', rating: 9, note: 'secret', where: 'BBC' }), I({ title: 'B', note: 'twist', spoiler: true })];
  assert.equal(shareText('My list', xs, { ratings: true, where: false, notes: false }), 'My list\n1. A, 9/10\n2. B');
  const t = shareText('My list', xs, { ratings: false, where: true, notes: true }); assert.match(t, /BBC\. secret/); assert.doesNotMatch(t, /twist/);
});
test('search stays fast with 5,000 titles', () => {
  const xs = Array.from({ length: 5000 }, (_, i) => I({ title: 'Title number ' + i, note: 'some words about it', tags: ['crime'] })); L.select(xs, { query: 'warm' });
  const t = performance.now(); L.select(xs, { query: 'numbr 4999' }); assert.ok(performance.now() - t < 150);
});
