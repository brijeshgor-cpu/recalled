// Runs the real Cloudflare Worker against SQLite, which is what D1 is.
import { DatabaseSync } from 'node:sqlite';
import worker from '../cloudflare/worker.js';
export function service(site) {
  const db = new DatabaseSync(':memory:');
  const statement = (sql, args = []) => ({ bind: (...a) => statement(sql, a), run: async () => exec(sql, args), all: async () => exec(sql, args), first: async () => exec(sql, args).results[0] ?? null, exec: () => exec(sql, args) });
  const exec = (sql, args) => { const s = db.prepare(sql), named = Object.fromEntries(args.map((a, i) => ['?' + (i + 1), a])); return { results: args.length ? s.all(named) : s.all() }; };
  const DB = { prepare: (sql) => statement(sql), batch: async (list) => { db.exec('BEGIN'); try { const r = list.map((s) => s.exec()); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
  return { db, fetch: (url, init) => worker.fetch(new Request(url, init), { DB, SITE: site }) };
}
