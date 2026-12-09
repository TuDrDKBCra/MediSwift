/* MediSwift HIS — app-shell service worker + Live OTA Firebase Hosting.
 * Cachea solo estáticos del origen. Nunca intercepta Firebase/Auth/PHI. */

const CACHE = 'mediswift-shell-v230';
const PWA_CACHE = 'mediswift-hospital-pwa-v1';
const PRECACHE = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/vendor/pdfjs/pdf.min.js',
  '/vendor/pdfjs/pdf.worker.min.js',
  '/vendor/tesseract/worker.min.js',
  '/pdfs/chubb_informe.pdf',
  '/pdfs/qualitas_informe.pdf',
  '/logo-mediswift.png',
  '/mediswift-logo.png',
  '/mediswift-logo-white.png',
  '/mediswift-logo-dark.png',
  '/mediswift-app-icon.png',
  '/mediswift-app-icon-dark.png',
  '/favicon.svg',
  '/favicon.png',
  '/apple-touch-icon.png',
  '/icons/icon-16.png',
  '/icons/icon-32.png',
  '/icons/icon-48.png',
  '/icons/icon-72.png',
  '/icons/icon-96.png',
  '/icons/icon-128.png',
  '/icons/icon-144.png',
  '/icons/icon-152.png',
  '/icons/icon-180.png',
  '/icons/icon-192.png',
  '/icons/icon-192-maskable.png',
  '/icons/icon-256.png',
  '/icons/icon-384.png',
  '/icons/icon-512.png',
  '/icons/icon-512-maskable.png',
  '/icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        Promise.all(
          PRECACHE.map((asset) =>
            fetch(new Request(asset, { cache: 'reload' }))
              .then((res) => (res && res.ok ? cache.put(asset, res) : undefined))
              .catch(() => cache.add(asset).catch(() => undefined)),
          ),
        ),
      )
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== PWA_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

function isSensitive(url) {
  const host = url.hostname;
  if (host === self.location.hostname) return false;
  return (
    host.endsWith('googleapis.com') ||
    host.endsWith('firebaseio.com') ||
    host.endsWith('firebaseapp.com') ||
    host.endsWith('firebasestorage.app') ||
    host.endsWith('cloudfunctions.net') ||
    host === 'www.google.com' ||
    host === 'www.gstatic.com' ||
    host.endsWith('google.com')
  );
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (isSensitive(url)) return;
  if (url.origin === self.location.origin && url.pathname.startsWith('/__hospital_pwa/')) {
    event.respondWith(
      caches
        .open(PWA_CACHE)
        .then((c) => c.match(url.pathname, { ignoreSearch: true }))
        .then((m) => m || new Response('Not found', { status: 404 })),
    );
    return;
  }
  // Nunca interceptar APIs de Cloudflare Agents / Edge ni DNS-over-HTTPS
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/agents/') || url.hostname === 'cloudflare-dns.com') return;
  // HOTFIX: nunca interceptar ni cachear respaldos de AcheSwift (/data/ de ache-swift*)
  if (/recovered-hc-backup/.test(url.pathname) || /^\/ache-swift[^/]*\/data\//.test(url.pathname)) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res.ok && (url.pathname === '/' || url.pathname === '/index.html')) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put('/index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((m) => m || caches.match('/index.html'))),
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Network-first con no-cache para archivos de AcheSwift (/ache-swift*) para reflejar actualizaciones al instante
  if (url.pathname.startsWith('/ache-swift')) {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req)),
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      const networked = fetch(req)
        .then((res) => {
          if (res.ok && (url.pathname.startsWith('/assets/') || /\.(js|css|png|svg|woff2|webmanifest|ico)$/.test(url.pathname))) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networked;
    }),
  );
});
