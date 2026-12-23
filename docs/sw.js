const CACHE = 'recalled-f862cb3f45';
const FILES = ["./","app.css","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","icons/icon.svg","index.html","js/app.js","js/backup.js","js/code.js","js/config.js","js/dates.js","js/insights.js","js/library.js","js/model.js","js/passkey.js","js/share.js","js/state.js","js/store.js","js/sync.js","js/ui.js","js/version.js","js/views/add.js","js/views/home.js","js/views/item.js","js/views/pages.js","js/views/sync.js","manifest.webmanifest"];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f + '?v=' + CACHE, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('recalled-') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r ?? fetch(e.request)));
});
