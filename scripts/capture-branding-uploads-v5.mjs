import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'fs';
import { join } from 'path';

const outDir = '/workspace/branding-uploads-review/v5';
mkdirSync(outDir, { recursive: true });
const base = 'http://127.0.0.1:5173';

const sampleLogo = '/workspace/logos-propuestas/MS-A-cruz-teal.png';
const sampleLogo2 = '/workspace/logos-propuestas/AS-A-cruz-esmeralda.png';
const samplePng = '/workspace/ache-swift/icons/icon-192.png';

function fileToDataUrl(path) {
  return `data:image/png;base64,${readFileSync(path).toString('base64')}`;
}

function pendingItem(id, kind, path, alt, extra = {}) {
  const buf = readFileSync(path);
  return {
    id,
    kind,
    fileName: path.split('/').pop(),
    contentType: 'image/png',
    alt,
    dataUrl: fileToDataUrl(path),
    width: extra.w || 192,
    height: extra.h || 192,
    sizeBytes: buf.length,
    createdAt: new Date().toISOString(),
    hospitalId: extra.hospitalId,
    hospitalName: extra.hospitalName,
  };
}

function buildPendingQueue() {
  return [
    pendingItem('pend-logo1', 'logo', sampleLogo, 'Logo pendiente Hospital Médica', {
      hospitalId: 'hospital-medica-de-la-ciudad',
      hospitalName: 'Hospital Médica de la Ciudad',
      w: 1280,
      h: 720,
    }),
    pendingItem('pend-icon1', 'icon', samplePng, 'Ícono pendiente 192', { w: 192, h: 192 }),
    pendingItem('pend-thumb1', 'thumbnail', sampleLogo2, 'Miniatura pendiente', { w: 1280, h: 720 }),
  ];
}

/** Seed IndexedDB with real Blobs + localStorage dataUrls, then reload so React merges them. */
async function seedPendingAndReload(page, pending, theme, role) {
  await page.evaluate(async (items) => {
    const LS_KEY = 'mediswift_branding_pending_v1';
    localStorage.setItem(
      LS_KEY,
      JSON.stringify(items.map(({ dataUrl, id, kind, fileName, contentType, alt, width, height, sizeBytes, createdAt, hospitalId, hospitalName }) => ({
        dataUrl, id, kind, fileName, contentType, alt, width, height, sizeBytes, createdAt, hospitalId, hospitalName,
      }))),
    );

    const openDb = () =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open('mediswift_branding', 2);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('pending')) {
            db.createObjectStore('pending', { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });

    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('pending', 'readwrite');
      const store = tx.objectStore('pending');
      store.clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    for (const it of items) {
      const res = await fetch(it.dataUrl);
      const blob = await res.blob();
      await new Promise((resolve, reject) => {
        const tx = db.transaction('pending', 'readwrite');
        tx.objectStore('pending').put({ ...it, blob });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
  }, pending);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.evaluate(() => document.getElementById('boot-splash')?.remove());
  // Force theme/role via URL already set; wait for section
  await page.waitForSelector('[data-testid="branding-uploads-section"]', { timeout: 20000 });
  await page.waitForTimeout(800);

  // Assert pending previews are non-empty (naturalWidth > 0)
  const previewOk = await page.evaluate(async () => {
    const imgs = [...document.querySelectorAll('[data-testid="branding-uploads-section"] img')];
    const pendingLabels = [...document.querySelectorAll('[data-testid="branding-uploads-section"] li')].filter((li) =>
      /pendiente de subir/i.test(li.textContent || ''),
    );
    const results = [];
    for (const li of pendingLabels) {
      const img = li.querySelector('img');
      if (!img) {
        results.push({ ok: false, reason: 'no img' });
        continue;
      }
      if (!img.complete) {
        await new Promise((r) => {
          img.onload = r;
          img.onerror = r;
          setTimeout(r, 2000);
        });
      }
      results.push({
        ok: img.naturalWidth > 0,
        srcKind: img.src.startsWith('blob:') ? 'blob' : img.src.startsWith('data:') ? 'data' : 'other',
        w: img.naturalWidth,
        file: li.textContent?.slice(0, 40),
      });
    }
    return results;
  });
  console.log('preview check', theme, role, JSON.stringify(previewOk));
  return previewOk;
}

async function openPage(browser, { theme, width, height, role = 'administradora', pending }) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const q = `?brandingPreview=1&theme=${theme}&role=${role}`;
  await page.goto(`${base}/${q}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.evaluate(() => document.getElementById('boot-splash')?.remove());
  await page.waitForSelector('[data-testid="branding-uploads-section"]', { timeout: 20000 });
  if (pending?.length) {
    await seedPendingAndReload(page, pending, theme, role);
  } else {
    await page.waitForTimeout(400);
  }
  return page;
}

async function scrollBrandingToTop(page) {
  await page.evaluate(() => {
    const body = document.querySelector('[data-testid="hospital-branding-modal-body"]');
    const section = document.querySelector('[data-testid="branding-uploads-section"]');
    if (!body || !section) return;
    const br = body.getBoundingClientRect();
    const sr = section.getBoundingClientRect();
    body.scrollTop = Math.max(0, body.scrollTop + (sr.top - br.top) - 8);
  });
  await page.waitForTimeout(120);
}

const pending = buildPendingQueue();
const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

// Phone dark viewport (the reported empty thumbnail)
{
  const page = await openPage(browser, {
    theme: 'dark', width: 390, height: 844, role: 'administradora', pending,
  });
  await scrollBrandingToTop(page);
  await page.screenshot({ path: join(outDir, 'phone-390-dark-viewport.png'), fullPage: false });
  console.log('phone-390-dark-viewport ok');
  await page.close();
}

// Desktop dark pending viewport
{
  const page = await openPage(browser, {
    theme: 'dark', width: 1280, height: 800, role: 'administradora', pending,
  });
  await scrollBrandingToTop(page);
  await page.screenshot({ path: join(outDir, 'desktop-1280-dark-pending-viewport.png'), fullPage: false });
  console.log('desktop-1280-dark-pending-viewport ok');
  await page.close();
}

await browser.close();
console.log('v5 Done →', outDir);
