// Recalled sync. Holds records it cannot read, for devices that share a code.
// Needs one D1 database bound as DB. It creates its own tables.
const SITE = 'https://brijeshgor-cpu.github.io';
const MAX_VAULTS = 20, MAX_RECORDS = 20000, PAGE = 200, MAX_PUT = 100, MAX_BODY = 2_000_000;

const TABLES = [
  'CREATE TABLE IF NOT EXISTS vault (id TEXT PRIMARY KEY, seq INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS record (vault TEXT NOT NULL, k TEXT NOT NULL, seq INTEGER NOT NULL, v TEXT NOT NULL, PRIMARY KEY (vault, k)) WITHOUT ROWID',
  'CREATE INDEX IF NOT EXISTS record_seq ON record (vault, seq)'
];

export default {
  async fetch(request, env) {
    const site = env.SITE ?? SITE;
    const headers = { 'access-control-allow-origin': site, 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'POST', 'access-control-max-age': '86400', 'cache-control': 'no-store', vary: 'origin' };
    const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...headers, 'content-type': 'application/json' } });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return reply(404, { error: 'not-found' });
    try { return reply(...await handle(request, env.DB)); } catch (e) {
      if (!/no such table/.test(String(e))) { console.error(e); return reply(500, { error: 'server' }); }
    }
    try { await env.DB.batch(TABLES.map((t) => env.DB.prepare(t))); return reply(503, { error: 'retry' }); } catch (e) { console.error(e); return reply(500, { error: 'server' }); }
  }
};

async function handle(request, db) {
  const token = /^Bearer ([0-9a-f]{64})$/.exec(request.headers.get('authorization') ?? '')?.[1];
  if (!token) return [401, { error: 'token' }];
  // Only a hash is stored, so a copy of the database cannot be used to sign in.
  const vault = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const path = new URL(request.url).pathname;

  if (path === '/v1/create') {
    await db.prepare('INSERT INTO vault (id, created) SELECT ?1, ?2 WHERE (SELECT count(*) FROM vault) < ?3 ON CONFLICT (id) DO NOTHING').bind(vault, Date.now(), MAX_VAULTS).run();
    return await db.prepare('SELECT id FROM vault WHERE id = ?1').bind(vault).first() ? [200, {}] : [403, { error: 'full' }];
  }
  if (!await db.prepare('SELECT id FROM vault WHERE id = ?1').bind(vault).first()) return [404, { error: 'unknown' }];
  if (path === '/v1/erase') {
    await db.batch([db.prepare('DELETE FROM record WHERE vault = ?1').bind(vault), db.prepare('DELETE FROM vault WHERE id = ?1').bind(vault)]);
    return [200, {}];
  }

  const text = await request.text();
  if (text.length > MAX_BODY) return [413, { error: 'size' }];
  let body; try { body = JSON.parse(text); } catch { return [400, { error: 'body' }]; }

  if (path === '/v1/pull') {
    if (!Number.isSafeInteger(body?.since) || body.since < 0) return [400, { error: 'body' }];
    const { results } = await db.prepare('SELECT k, seq, v FROM record WHERE vault = ?1 AND seq > ?2 ORDER BY seq LIMIT ?3').bind(vault, body.since, PAGE + 1).all();
    return [200, { items: results.slice(0, PAGE), more: results.length > PAGE }];
  }
  if (path === '/v1/push') {
    const put = body?.put;
    const fine = (p) => typeof p?.k === 'string' && /^[\w-]{20,60}$/.test(p.k) && Number.isSafeInteger(p.base) && p.base >= 0 && typeof p.v === 'string' && p.v.length <= 300_000;
    if (!Array.isArray(put) || !put.length || put.length > MAX_PUT || !put.every(fine) || new Set(put.map((p) => p.k)).size !== put.length) return [400, { error: 'body' }];
    if (put.some((p) => !p.base) && (await db.prepare('SELECT count(*) AS n FROM record WHERE vault = ?1').bind(vault).first()).n + put.length > MAX_RECORDS) return [403, { error: 'full' }];
    // One transaction. A record changes only if it is still the version this device last saw.
    const [, saved] = await db.batch([
      db.prepare('UPDATE vault SET seq = seq + ?2 WHERE id = ?1').bind(vault, put.length),
      db.prepare(`INSERT INTO record (vault, k, seq, v)
        SELECT ?1, json_extract(j.value, '$.k'), (SELECT seq FROM vault WHERE id = ?1) - ?3 + j.key + 1, json_extract(j.value, '$.v') FROM json_each(?2) AS j
        WHERE EXISTS (SELECT 1 FROM vault WHERE id = ?1) AND coalesce((SELECT r.seq FROM record AS r WHERE r.vault = ?1 AND r.k = json_extract(j.value, '$.k')), 0) = json_extract(j.value, '$.base')
        ON CONFLICT (vault, k) DO UPDATE SET seq = excluded.seq, v = excluded.v RETURNING k, seq`).bind(vault, JSON.stringify(put.map(({ k, base, v }) => ({ k, base, v }))), put.length)
    ]);
    return [200, { done: saved.results }];
  }
  return [404, { error: 'not-found' }];
}
