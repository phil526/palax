// PALAX offline copy (own web address only; see registerOffline in src/main.ts).
// Always asks the server first so a new build shows at once, and falls back to the saved copy
// when there is no connection. Only touches its own cache: other games on the same site keep theirs.
const CACHE = 'palax-v1';
const SCOPE = self.registration.scope;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './manifest.webmanifest', './icons/icon-192.png', './icons/apple-touch-icon.png'])).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('palax-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(SCOPE)) return;
  const page = req.mode === 'navigate';
  const key = page ? SCOPE : req.url.split('?')[0];
  e.respondWith(fetch(page ? SCOPE : req.url, { cache: 'no-cache' }).then((res) => {
    if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)).catch(() => {}); }
    return res;
  }).catch(() => caches.open(CACHE).then((c) => c.match(key)).then((r) => r || Response.error())));
});
