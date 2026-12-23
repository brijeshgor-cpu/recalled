import test from 'node:test';
import assert from 'node:assert/strict';
import { addPeople, byPerson } from '../docs/js/library.js';
import { yearOf } from '../docs/js/insights.js';
import { makeItem } from '../docs/js/model.js';
let at = 1000; const I = (title, from, v = {}) => makeItem({ title, from, status: 'want', created: at++, ...v });

test('people are added once, whatever the capitals or accents', () => {
  assert.equal(addPeople('', 'Tom'), 'Tom'); assert.equal(addPeople('Tom', 'Priya'), 'Tom, Priya'); assert.equal(addPeople('Zoë, Tom', 'zoe'), 'Zoë, Tom'); assert.equal(addPeople('Tom', ' , '), 'Tom');
});
test('tips are grouped by person, latest first, with waiting ones on top', () => {
  const g = byPerson([I('A', 'Tom', { status: 'done', rating: 9 }), I('B', 'priya'), I('C', 'Tom, Priya'), I('D', ''), I('E', 'Tom', { status: 'done', rating: 6 }), I('F', 'Tom', { status: 'done' })]);
  assert.deepEqual(g.map((p) => [p.name, p.items.map((i) => i.title).join(''), p.waiting, p.average]), [['Tom', 'CFEA', 1, 7.5], ['Priya', 'CB', 2, null]]);
});
test('someone listed twice on one title counts once', () => { assert.equal(byPerson([I('A', 'Tom, tom')])[0].items.length, 1); });
test('names in any script stay separate', () => { assert.equal(byPerson([I('A', 'Анна'), I('B', '健')]).length, 2); });
test('your year credits each person', () => { assert.deepEqual(yearOf([I('A', 'Tom, Priya', { status: 'done', finishes: [{ date: '2026-01' }] })], '2026').people, [['Priya', 1], ['Tom', 1]]); });
