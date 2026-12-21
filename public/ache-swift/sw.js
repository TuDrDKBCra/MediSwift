/* Ache-Swift PWA service worker - Lightweight Clinic-Isolated Build + Live OTA */
const CACHE = 'ache-swift-v228';
const PRECACHE = [
  './',
  './index.html',
  './swifts-clinical-core.js',
  './mobile-portrait.css',
  './manifest.webmanifest',
  './favicon.png',
  './icons/icon.svg',
  './icons/icon-192.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(
        PRECACHE.map((asset) =>
          fetch(new Request(asset, { cache: 'reload' }))
            .then((res) => (res && res.ok ? cache.put(asset, res) : undefined))
            .catch(() => cache.add(asset).catch(() => undefined))
        )
      )
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/data/') !== -1) return;

  if (req.mode === 'navigate' || req.destination === 'document') {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((m) => m || caches.match('./index.html')))
    );
    return;
  }
  const forceRevalidate = /\.(js|css|html|webmanifest)$/i.test(url.pathname);
  event.respondWith(
    fetch(req, forceRevalidate ? { cache: 'no-cache' } : undefined)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
