import test from 'node:test';
import assert from 'node:assert/strict';
import { decide, matches, parseLines, select, splitYear, twins } from '../docs/js/library.js';
import { makeItem } from '../docs/js/model.js';
import { readBackup, toBackup } from '../docs/js/backup.js';

const I = (v) => makeItem({ kind: 'film', ...v });
const old = I({ id: 'a', title: 'Dune', year: '1984' }), fresh = I({ id: 'b', title: 'Dune', year: '2021' }), bare = I({ id: 'c', title: 'Dune' });
const D = (items, v) => decide(items, { title: 'Dune', kind: 'film', match: '', year: '', ...v });

test('search works in any script', () => {
  const all = ['千と千尋の神隠し', 'ガラスの仮面', 'दंगल', 'Сталкер', '기생충', 'Amélie'].map((title) => I({ title }));
  for (const [q, want] of [['千と千尋', 0], ['ガラス', 1], ['दंगल', 2], ['сталкер', 3], ['기생충', 4], ['amelie', 5]]) assert.deepEqual(select(all, { query: q }).map((i) => i.title), [all[want].title], q);
});
test('a query of symbols does not match everything', () => { assert.equal(matches(old, '!!!'), false); assert.equal(matches(I({ title: '!!!' }), '!!!'), true); });
test('non-Latin titles are recognised as the same', () => { assert.equal(D([I({ id: 'j', title: 'もののけ姫' })], { title: 'もののけ姫' }).same?.id, 'j'); });

test('a year in brackets is read from the end of a title only', () => {
  assert.deepEqual(splitYear('Dune (2021)'), { title: 'Dune', year: '2021' });
  for (const t of ['1984', '(1984)', 'Blade Runner 2049']) assert.deepEqual(splitYear(t), { title: t, year: '' });
});
test('a match counts as the same one unless you say otherwise', () => { const d = D([old]); assert.equal(d.same, old); assert.ok(d.ready); });
test('a different one needs a year nobody else has', () => {
  const y = (year) => D([old], { match: 'new', year }).ready;
  assert.deepEqual([y(''), y('20'), y('1984'), y('2021')], [false, false, false, true]);
  assert.equal(D([old], { match: 'new', year: '2021' }).same, undefined);
});
test('typing the year picks the right one', () => {
  assert.equal(D([old, fresh], { title: 'Dune (2021)' }).same, fresh);
  const d = D([old], { title: 'Dune (2021)' });
  assert.deepEqual([d.same, d.title, d.year, d.ready], [undefined, 'Dune', '2021', true]);
  assert.equal(D([bare], { title: 'Dune (2021)' }).same, bare);
});
test('a new title is ready straight away, and an empty one never is', () => { assert.ok(D([], {}).ready); assert.ok(!D([], { title: '  ' }).ready); });
test('only names that clash need a year', () => {
  assert.deepEqual([...twins([old, fresh, I({ id: 'd', title: 'Heat' }), makeItem({ id: 'e', kind: 'book', title: 'Dune' })])].sort(), ['a', 'b']);
});

test('adding many reads years and keeps versions apart', () => {
  const r = parseLines('Dune (2021), 9\nDune (1984)\nDune (2021)\nDune', 'film', [old]);
  assert.deepEqual(r.fresh.map((i) => [i.title, i.year, i.rating]), [['Dune', '2021', 9]]);
  assert.equal(r.known.length, 3);
  assert.equal(parseLines('Dune (2021)', 'film', [I({ title: 'Dune (2021)' })]).fresh.length, 0);
});
test('restoring brings back one of two titles with the same name', () => {
  for (const first of [old, bare]) assert.deepEqual(readBackup(toBackup([first, fresh]), [first]).add.map((i) => i.id), ['b']);
  assert.equal(readBackup(toBackup([fresh]), [old]).add.length, 1);
  assert.equal(readBackup(toBackup([fresh]), [I({ id: 'z', title: 'Dune', year: '2021' })]).add.length, 0);
});
