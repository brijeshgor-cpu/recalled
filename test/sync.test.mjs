import test from 'node:test';
import assert from 'node:assert/strict';
import { keysFrom, newCode, readCode, showCode } from '../docs/js/code.js';
import { call, combine, newLink, sync } from '../docs/js/sync.js';
import { makeItem } from '../docs/js/model.js';
import { service } from './d1.mjs';

let clock = 1e12; const T = () => (clock += 1000);
const I = (title, v = {}) => makeItem({ title, created: T(), updated: clock, ...v });
class Device {
  constructor(s, code, items = []) { this.map = new Map(items.map((i) => [i.id, i])); this.link = newLink(code); this.s = s; this.calls = 0; }
  get host() { return { url: 'https://sync.test', link: this.link, items: () => [...this.map.values()], save: () => { this.saved = JSON.stringify(this.link); }, fetch: async (...a) => { this.calls++; if (this.offline) throw new TypeError('x'); await this.before?.(a[0]); return this.s.fetch(...a); }, apply: async (put, drop) => { for (const i of put) this.map.set(i.id, i); for (const id of drop) this.map.delete(id); } }; }
  sync() { return sync(this.host); }
  add(...items) { for (const i of items) this.map.set(i.id, i); return items[0]; }
  edit(id, v) { const i = this.map.get(id); this.map.set(id, { ...i, ...v, updated: T() }); }
  del(id) { this.map.delete(id); this.link.gone[id] = T(); }
  get titles() { return [...this.map.values()].map((i) => i.title).sort(); }
  get all() { return [...this.map.values()].sort((a, b) => (a.id < b.id ? -1 : 1)); }
}
async function pair(a = [], b = []) {
  const s = service('https://x'), code = await newCode();
  await call({ url: 'https://sync.test', fetch: s.fetch }, await keysFrom(code), 'create');
  return { s, code, A: new Device(s, code, a), B: new Device(s, code, b) };
}
const level = (A, B) => assert.deepEqual(A.all, B.all);

test('a code survives being retyped badly, and catches a wrong letter', async () => {
  const c = await newCode(); assert.equal(c.length, 28); assert.equal(await readCode(showCode(c).toLowerCase().replace(/0/g, 'o').replace(/1/g, 'l').replace(/ /g, '-')), c);
  assert.equal(await readCode((c[0] === 'A' ? 'B' : 'A') + c.slice(1)), ''); assert.equal(await readCode('hello'), ''); assert.notEqual(c, await newCode());
});
test('two devices end up the same', async () => {
  const { A, B } = await pair([I('Heat'), I('Emma', { kind: 'book' })], [I('Orbital', { kind: 'book' })]);
  await A.sync(); await B.sync(); await A.sync(); assert.deepEqual(A.titles, ['Emma', 'Heat', 'Orbital']); level(A, B);
  const n = A.calls; await A.sync(); assert.equal(A.calls - n, 1, 'nothing to do takes one request');
});
test('the server cannot read anything', async () => {
  const { s, A, code } = await pair([I('Secret Title', { note: 'private words', from: 'Priya' })]); await A.sync();
  const all = JSON.stringify([s.db.prepare('SELECT * FROM record').all(), s.db.prepare('SELECT * FROM vault').all()]);
  for (const w of ['Secret', 'private', 'Priya', A.all[0].id, code, (await keysFrom(code)).token]) assert.ok(!all.includes(w), w);
});
test('the later edit wins, in either order of syncing', async () => {
  for (const first of ['A', 'B']) {
    const { A, B } = await pair([I('Heat')]); await A.sync(); await B.sync(); const id = A.all[0].id;
    A.edit(id, { rating: 5 }); B.edit(id, { rating: 9 });
    for (const d of first === 'A' ? [A, B, A] : [B, A, B]) await d.sync();
    level(A, B); assert.equal(A.all[0].rating, 9);
  }
});
test('edits to different titles are both kept', async () => {
  const { A, B } = await pair([I('Heat'), I('Dune')]); await A.sync(); await B.sync();
  A.edit(A.all[0].id, { rating: 4 }); B.edit(B.all[1].id, { rating: 8 }); await A.sync(); await B.sync(); await A.sync(); level(A, B); assert.deepEqual(A.all.map((i) => i.rating), [4, 8]);
});
test('two devices saving at the same moment lose nothing', async () => {
  const { A, B } = await pair([I('Heat')]); await A.sync(); await B.sync(); const id = A.all[0].id;
  A.edit(id, { rating: 5 }); B.edit(id, { rating: 9 });
  let once = true; A.before = async (u) => { if (once && u.endsWith('push')) { once = false; await B.sync(); } };
  await A.sync(); await B.sync(); level(A, B); assert.equal(A.all[0].rating, 9);
});
test('a change made while a sync is running is sent too', async () => {
  const { A, B } = await pair([I('Heat')]); let once = true; A.before = async (u) => { if (once && u.endsWith('push')) { once = false; A.edit(A.all[0].id, { rating: 7 }); } };
  await A.sync(); await B.sync(); assert.equal(B.all[0].rating, 7);
});
test('deleting carries across, a later edit elsewhere brings it back, and undo works', async () => {
  const { A, B } = await pair([I('Heat')]); await A.sync(); await B.sync(); const i = A.all[0];
  A.del(i.id); await A.sync(); await B.sync(); assert.deepEqual(B.titles, []);
  A.add({ ...i, updated: T() }); await A.sync(); await B.sync(); assert.deepEqual(B.titles, ['Heat']);
  A.del(i.id); B.edit(i.id, { rating: 10 }); await A.sync(); await B.sync(); await A.sync(); level(A, B); assert.deepEqual(A.titles, ['Heat']);
  B.edit(i.id, { rating: 2 }); A.del(i.id); await B.sync(); await A.sync(); await B.sync(); level(A, B); assert.deepEqual(A.titles, []);
});
test('losing this device’s data brings it back, and never deletes it elsewhere', async () => {
  const { A, B } = await pair([I('Heat'), I('Dune')]); await A.sync(); await B.sync();
  A.map.clear(); await A.sync(); await B.sync(); assert.deepEqual(B.titles, ['Dune', 'Heat']); level(A, B);
});
test('an out of date copy never overwrites newer titles', async () => {
  const { A, B } = await pair([I('Heat')]); await A.sync(); await B.sync(); const old = A.all[0];
  A.edit(old.id, { rating: 9 }); await A.sync(); A.map.set(old.id, old); await A.sync(); await B.sync(); assert.equal(B.all[0].rating, 9); level(A, B);
});
test('the same title added on both devices becomes one, with everything kept', async () => {
  const { A, B } = await pair([I('Heat', { note: 'Loud', rating: 8, status: 'done', finishes: [{ date: '2024-01-02', rating: 8 }] })], [I('heat', { from: 'Tom', status: 'want' }), I('Dune', { year: '1984' })]);
  A.add(I('Dune', { year: '2021' })); for (const d of [A, B, A, B]) await d.sync(); level(A, B);
  assert.equal(A.map.size, 3); const h = A.all.find((i) => /heat/i.test(i.title)); assert.deepEqual([h.note, h.from, h.rating, h.status, h.finishes.length], ['Loud', 'Tom', 8, 'done', 1]);
});
test('joining gives the same answer both ways round', () => {
  const a = I('Heat', { note: 'one', tags: ['x'], finishes: [{ date: '' }, { date: '2024' }] }), b = I('Heat', { note: 'two', tags: ['y'], rating: 7, finishes: [{ date: '2025', rating: 7 }] });
  assert.deepEqual(combine(a, b), combine(b, a)); assert.deepEqual(combine(a, b).finishes.map((f) => f.date), ['2024', '2025']); assert.equal(combine(a, b).note, 'one\ntwo');
});
test('the same backup on both devices does not double up', async () => {
  const items = [I('Heat'), I('Dune')], { A, B } = await pair(items, items.map((i) => ({ ...i }))); await A.sync(); await B.sync(); assert.equal(B.map.size, 2); level(A, B);
});
test('a big library syncs in pages', async () => {
  const { A, B } = await pair(Array.from({ length: 450 }, (_, n) => I('Title ' + n))); await A.sync(); await B.sync(); assert.equal(B.map.size, 450); level(A, B);
});
test('being cut off part way, or offline, leaves nothing broken', async () => {
  const { A, B } = await pair(Array.from({ length: 250 }, (_, n) => I('Title ' + n))); let n = 0;
  A.before = async () => { if (++n === 3) { A.before = null; throw new TypeError('cut'); } };
  await assert.rejects(A.sync(), { why: 'offline' }); A.link = JSON.parse(A.saved); await A.sync(); await B.sync(); assert.equal(B.map.size, 250); level(A, B);
  A.offline = true; await assert.rejects(A.sync(), { why: 'offline' });
});
test('random edits on three devices always settle to the same thing', async () => {
  for (let run = 0; run < 12; run++) {
    const { s, code, A, B } = await pair(), C = new Device(s, code), D = [A, B, C], R = (n) => Math.floor(Math.random() * n);
    for (let n = 0; n < 60; n++) { const d = D[R(3)], ids = [...d.map.keys()], id = ids[R(ids.length)]; const what = R(5); if (what === 0 || !id) d.add(I('T' + R(8), { kind: ['film', 'tv', 'book'][R(3)] })); else if (what === 1) d.del(id); else if (what === 2) await d.sync(); else d.edit(id, { rating: R(10) + 1 }); }
    for (let k = 0; k < 4; k++) for (const d of D) await d.sync(); level(A, B); level(B, C);
  }
});
test('a wrong or erased code is turned away, and strangers get nothing', async () => {
  const { s, A, code } = await pair([I('Heat')]); await A.sync(); await assert.rejects(new Device(s, await newCode()).sync(), { why: 'unknown' });
  const post = (path, h = {}, body = '{}') => s.fetch('https://sync.test/v1/' + path, { method: 'POST', headers: h, body }); assert.equal((await post('pull')).status, 401);
  const auth = { authorization: 'Bearer ' + (await keysFrom(code)).token }; for (const bad of ['x', '{}', '{"put":[]}', '{"put":[{"k":"a","base":0,"v":"x"}]}']) assert.equal((await post('push', auth, bad)).status, 400, bad); assert.equal((await post('pull', auth, '{"since":"1 OR 1"}')).status, 400);
  await call(A.host, await keysFrom(code), 'erase'); await assert.rejects(A.sync(), { why: 'unknown' }); assert.equal(s.db.prepare('SELECT count(*) n FROM record').get().n, 0); assert.deepEqual(A.titles, ['Heat']);
});
test('a stranger cannot fill the database', async () => {
  const s = service('https://x'), h = { url: 'https://sync.test', fetch: s.fetch }; for (let n = 0; n < 20; n++) await call(h, await keysFrom('c' + n), 'create');
  await assert.rejects(keysFrom('extra').then((k) => call(h, k, 'create')), { why: 'full' }); await call(h, await keysFrom('c3'), 'create');
});
test('a swapped or altered record is refused', async () => { const k = await keysFrom(await newCode()), v = await k.seal('a', { id: 'x' }); assert.deepEqual(await k.open('a', v), { id: 'x' }); await assert.rejects(k.open('b', v)); });
