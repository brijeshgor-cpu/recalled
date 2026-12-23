// Writes the service worker with a version made from the files' contents, so an update always reaches people.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const files = readdirSync('docs', { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && f.name !== 'sw.js' && !f.name.startsWith('.')).map((f) => `${f.parentPath}/${f.name}`.replace(/^docs\//, '')).sort();
const h = createHash('sha256'); for (const f of files) h.update(readFileSync('docs/' + f));
writeFileSync('docs/sw.js', `const CACHE = 'recalled-${h.digest('hex').slice(0, 10)}';
const FILES = ${JSON.stringify(['./', ...files])};
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('recalled-') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r ?? fetch(e.request)));
});
`);
