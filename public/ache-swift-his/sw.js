/* Ache-Swift PWA service worker - Lightweight Clinic-Isolated Build */
const CACHE = 'ache-swift-v202';
const PRECACHE = [
  './',
  './index.html',
  './swifts-clinical-core.js',
  './ache-clinical-format.js',
  './ache-custom-dialogs.js',
  './his-system.js',
  './resumen-engine.js',
  './consulta-flow.js',
  './session-profile.js',
  './hc-ped-rn.js',
  './medicos-catalog.js',
  './expediente-hub.js',
  './instituciones-manager.js',
  './ache-agent-bridge.js',
  './farmacia-rx-engine.js',
  './ipas-engine.js',
  './clinical-print-suite.js',
  './boot-idle.js',
  './mobile-portrait.css',
  './manifest.webmanifest',
  './favicon.png',
  './logo-mediswift.png',
  './assets/chubb_informe.pdf',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-192-maskable.png',
  './icons/icon-512-maskable.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/data/') !== -1) return;

  if (req.mode === 'navigate' || req.destination === 'document') {
    event.respondWith(
      fetch(req)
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
  event.respondWith(
    fetch(req)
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
