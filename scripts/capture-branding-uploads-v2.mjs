import { chromium } from 'playwright';
import { readFileSync, mkdirSync, writeFileSync, unlinkSync, existsSync } from 'fs';
import { join } from 'path';

const outDir = '/workspace/branding-uploads-review/v2';
mkdirSync(outDir, { recursive: true });
const base = 'http://127.0.0.1:4173';

const sampleLogo = '/workspace/logos-propuestas/MS-A-cruz-teal.png';
const sampleLogo2 = '/workspace/logos-propuestas/AS-A-cruz-esmeralda.png';
const samplePng = '/workspace/ache-swift/icons/icon-192.png';
const samplePng2 = '/workspace/ache-swift/icons/icon-128.png';
const samplePng3 = '/workspace/ache-swift/icons/icon-256.png';

function fileToDataUrl(path) {
  return `data:image/png;base64,${readFileSync(path).toString('base64')}`;
}
function asset(id, kind, path, alt, wh) {
  const buf = readFileSync(path);
  return {
    id, kind, fileName: path.split('/').pop(), contentType: 'image/png',
    url: fileToDataUrl(path), alt, width: wh[0], height: wh[1], sizeBytes: buf.length,
    source: 'local', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
}
function buildCatalog() {
  return {
    hospitalLogos: [
      { hospitalId: 'hospital-medica-de-la-ciudad', hospitalName: 'Hospital Médica de la Ciudad',
        logo: asset('logo1','logo',sampleLogo,'Logo oficial Hospital Médica de la Ciudad',[1280,720]) },
      { hospitalId: 'hospital-norte-uche', hospitalName: 'Hospital Norte UCHE',
        logo: asset('logo2','logo',sampleLogo2,'Logo Hospital Norte UCHE',[1280,720]) },
    ],
    icons: [
      asset('icon1','icon',samplePng,'Ícono app 192',[192,192]),
      asset('icon2','icon',samplePng2,'Ícono app 128',[128,128]),
      asset('icon3','icon',samplePng3,'Ícono app 256',[256,256]),
    ],
    thumbnails: [
      asset('thumb1','thumbnail',sampleLogo,'Miniatura MS cruz teal',[1280,720]),
      asset('thumb2','thumbnail',sampleLogo2,'Miniatura AS cruz esmeralda',[1280,720]),
    ],
    updatedAt: new Date().toISOString(),
  };
}

async function prepare(page) {
  await page.evaluate(() => document.getElementById('boot-splash')?.remove());
}

async function openPage(browser, { theme, width, height, catalog }) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.addInitScript((cat) => {
    localStorage.setItem('mediswift_branding_catalog_v1', JSON.stringify(cat));
  }, catalog);
  await page.goto(`${base}/?brandingPreview=1&theme=${theme}`, { waitUntil: 'domcontentloaded' });
  await prepare(page);
  await page.waitForSelector('[data-testid="branding-uploads-section"]');
  return page;
}

async function scrollBrandingToTop(page) {
  await page.evaluate(() => {
    const body = document.querySelector('[data-testid="a11y-modal-body"]');
    const section = document.querySelector('[data-testid="branding-uploads-section"]');
    if (!body || !section) return;
    const br = body.getBoundingClientRect();
    const sr = section.getBoundingClientRect();
    body.scrollTop = Math.max(0, body.scrollTop + (sr.top - br.top) - 8);
  });
  await page.waitForTimeout(120);
}

async function fillWebPreview(page) {
  await scrollBrandingToTop(page);
  const section = page.locator('[data-testid="branding-uploads-section"]');
  await section.getByText('Traer desde la web').scrollIntoViewIfNeeded();
  await section.getByPlaceholder('https://ejemplo.com/logo.png').fill(
    'https://www.google.com/s2/favicons?domain=hospital.com&sz=128',
  );
  const alt = section.locator('input[placeholder="Descripción"]');
  if (await alt.count()) await alt.first().fill('Favicon hospital.com');
  await section.getByRole('button', { name: 'Vista previa' }).click({ force: true });
  await page.waitForTimeout(1200);
}

/**
 * Move the live section node into a fixed host outside overflow:hidden ancestors,
 * screenshot it, then restore.
 */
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
    section.dataset._shotMoved = '1';
  });
  await page.waitForTimeout(200);
  await page.locator('#branding-shot-host [data-testid="branding-uploads-section"]').screenshot({
    path: join(outDir, `${stem}-section.png`),
  });
  // restore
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

const catalog = buildCatalog();
const combos = [
  { theme: 'light', width: 1280, height: 800, label: 'desktop-1280-light' },
  { theme: 'dark', width: 1280, height: 800, label: 'desktop-1280-dark' },
  { theme: 'light', width: 390, height: 844, label: 'phone-390-light' },
  { theme: 'dark', width: 390, height: 844, label: 'phone-390-dark' },
];

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

// Re-do samples section (+ refresh viewport with web preview)
for (const c of combos) {
  const page = await openPage(browser, { ...c, catalog });
  await fillWebPreview(page);
  await scrollBrandingToTop(page);
  await page.screenshot({ path: join(outDir, `${c.label}-samples-viewport.png`), fullPage: false });
  await captureSectionViaHost(page, `${c.label}-samples`);
  console.log('samples', c.label);
  await page.close();
}

// Error sections + viewports
const bad = join(outDir, '_bad.txt');
writeFileSync(bad, 'not-an-image');
for (const c of combos) {
  const page = await openPage(browser, { ...c, catalog });
  await scrollBrandingToTop(page);
  await page.locator('#branding-icons-drop').setInputFiles(bad);
  await page.waitForTimeout(400);
  await scrollBrandingToTop(page);
  await page.screenshot({ path: join(outDir, `${c.label}-error-viewport.png`), fullPage: false });
  await captureSectionViaHost(page, `${c.label}-error`);
  console.log('error', c.label);
  await page.close();
}

// Focus
for (const c of combos) {
  const page = await openPage(browser, { ...c, catalog });
  await page.evaluate(() => {
    const body = document.querySelector('[data-testid="a11y-modal-body"]');
    const input = document.querySelector('#branding-icons-drop');
    const zone = input?.closest('.rounded-xl');
    if (!body || !zone) return;
    const br = body.getBoundingClientRect();
    const zr = zone.getBoundingClientRect();
    body.scrollTop = Math.max(0, body.scrollTop + (zr.top - br.top) - 16);
  });
  await page.waitForTimeout(150);
  const btn = page.locator('div:has(> #branding-icons-drop)').getByRole('button', { name: /Elegir archivo/ }).first();
  // structure: DropZone root contains input#id then label then div>button
  const choose = page.locator('#branding-icons-drop + label + div button, div:has(> #branding-icons-drop) button').first();
  await choose.focus();
  await page.waitForTimeout(200);
  await page.screenshot({ path: join(outDir, `${c.label}-focus-viewport.png`), fullPage: false });
  await captureSectionViaHost(page, `${c.label}-focus`);
  console.log('focus', c.label);
  await page.close();
}

await browser.close();
if (existsSync(bad)) unlinkSync(bad);
console.log('Done');
