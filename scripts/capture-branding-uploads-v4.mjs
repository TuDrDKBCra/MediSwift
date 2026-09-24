import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'fs';
import { join } from 'path';

const outDir = '/workspace/branding-uploads-review/v4';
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

async function prepare(page) {
  await page.evaluate(() => document.getElementById('boot-splash')?.remove());
}

async function openPage(browser, { theme, width, height, role = 'administradora', pending }) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.addInitScript((items) => {
    // Prefer localStorage fallback so we don't race IndexedDB; also seed IDB if available.
    localStorage.setItem('mediswift_branding_pending_v1', JSON.stringify(items));
    try {
      const req = indexedDB.open('mediswift_branding', 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('pending')) db.createObjectStore('pending', { keyPath: 'id' });
      };
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction('pending', 'readwrite');
        const store = tx.objectStore('pending');
        store.clear();
        for (const it of items) store.put(it);
      };
    } catch {
      /* ignore */
    }
  }, pending);
  const q = `?brandingPreview=1&theme=${theme}&role=${role}`;
  await page.goto(`${base}/${q}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await prepare(page);
  await page.waitForSelector('[data-testid="branding-uploads-section"]', { timeout: 20000 });
  // Give hook time to merge pending
  await page.waitForTimeout(600);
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

async function captureSectionViaHost(page, stem) {
  await page.evaluate(() => {
    document.getElementById('branding-shot-host')?.remove();
    const section = document.querySelector('[data-testid="branding-uploads-section"]');
    if (!section) throw new Error('section missing');
    const placeholder = document.createElement('div');
    placeholder.id = 'branding-shot-placeholder';
    placeholder.style.minHeight = '8px';
    section.parentElement.insertBefore(placeholder, section);

    const host = document.createElement('div');
    host.id = 'branding-shot-host';
    const isDark = document.documentElement.classList.contains('dark');
    host.style.cssText = [
      'position:fixed', 'left:0', 'top:0', 'z-index:2147483647',
      `background:${isDark ? '#0f172a' : '#ffffff'}`,
      'width:min(720px, 100vw)', 'max-width:100vw',
      'padding:16px', 'overflow:visible', 'box-sizing:border-box',
    ].join(';');
    host.appendChild(section);
    document.body.appendChild(host);
  });
  await page.waitForTimeout(200);
  await page.locator('#branding-shot-host [data-testid="branding-uploads-section"]').screenshot({
    path: join(outDir, `${stem}-section.png`),
  });
  await page.evaluate(() => {
    const section = document.querySelector('#branding-shot-host [data-testid="branding-uploads-section"]');
    const placeholder = document.getElementById('branding-shot-placeholder');
    const host = document.getElementById('branding-shot-host');
    if (section && placeholder?.parentElement) {
      placeholder.parentElement.insertBefore(section, placeholder);
      placeholder.remove();
    }
    host?.remove();
  });
}

const pending = buildPendingQueue();

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

// 1) Desktop light — new location (admin + pending for samples look)
{
  const page = await openPage(browser, {
    theme: 'light', width: 1280, height: 800, role: 'administradora', pending,
  });
  await scrollBrandingToTop(page);
  await page.screenshot({ path: join(outDir, 'desktop-1280-light-viewport.png'), fullPage: false });
  await captureSectionViaHost(page, 'desktop-1280-light');
  console.log('desktop light ok');
  await page.close();
}

// 2) Phone dark — new location
{
  const page = await openPage(browser, {
    theme: 'dark', width: 390, height: 844, role: 'administradora', pending,
  });
  await scrollBrandingToTop(page);
  await page.screenshot({ path: join(outDir, 'phone-390-dark-viewport.png'), fullPage: false });
  await captureSectionViaHost(page, 'phone-390-dark');
  console.log('phone dark ok');
  await page.close();
}

// 3) Non-admin read-only (desktop light)
{
  const page = await openPage(browser, {
    theme: 'light', width: 1280, height: 800, role: 'medico', pending: [],
  });
  await scrollBrandingToTop(page);
  await page.waitForSelector('[data-testid="branding-readonly-note"]');
  await page.screenshot({ path: join(outDir, 'desktop-1280-light-readonly-viewport.png'), fullPage: false });
  await captureSectionViaHost(page, 'desktop-1280-light-readonly');
  console.log('readonly ok');
  await page.close();
}

// 4) Pending-queue state explicit (desktop dark for contrast of banner)
{
  const page = await openPage(browser, {
    theme: 'dark', width: 1280, height: 800, role: 'administradora', pending,
  });
  await scrollBrandingToTop(page);
  // Ensure pending badge / banner visible
  await page.waitForTimeout(400);
  const hasPending = await page.evaluate(() => {
    const text = document.body.innerText || '';
    return /pendiente/i.test(text);
  });
  console.log('pending text visible:', hasPending);
  await page.screenshot({ path: join(outDir, 'desktop-1280-dark-pending-viewport.png'), fullPage: false });
  await captureSectionViaHost(page, 'desktop-1280-dark-pending');
  console.log('pending ok');
  await page.close();
}

await browser.close();
console.log('v4 Done →', outDir);
