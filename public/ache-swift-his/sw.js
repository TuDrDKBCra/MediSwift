/* Ache-Swift PWA service worker - Version Clean SSO */
const CACHE = 'ache-swift-v20261030-v134';
const PRECACHE = [
  './',
  './index.html',
  './swifts-clinical-core.js',
  './his-system.js',
  './resumen-engine.js',
  './consulta-flow.js',
  './session-profile.js',
  './hc-ped-rn.js',
  './medicos-catalog.js',
  './expediente-hub.js',
  './instituciones-manager.js',
  './farmacia-rx-engine.js',
  './ipas-engine.js',
  './clinical-print-suite.js',
  './quality-suite.js',
  './boot-idle.js',
  './mobile-portrait.css',
  './manifest.webmanifest',
  './favicon.png',
  './assets/logo-medicaciudad.svg',
  './assets/logo-medicaciudad-dark.svg',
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
    caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // HOTFIX: nunca interceptar ni cachear /data/ (respaldos)
  if (url.pathname.indexOf('/data/') !== -1) return;

  // Red primero para páginas HTML de navegación para que los cambios se reflejen inmediatamente
  if (req.mode === 'navigate' || req.destination === 'document') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((m) => m || caches.match('./index.html')))
    );
    return;
  }
  event.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      })
      .catch(() => caches.match(req))
  );
});
