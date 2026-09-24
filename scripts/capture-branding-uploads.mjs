import { chromium } from 'playwright';
import { existsSync, mkdirSync, writeFileSync } from 'fs';

const outDir = '/workspace/branding-uploads-review';
mkdirSync(outDir, { recursive: true });
const base = process.argv[2] || 'http://127.0.0.1:4173';
const samplePng = '/workspace/ache-swift/icons/icon-192.png';
const sampleLogo = '/workspace/logos-propuestas/MS-A-cruz-teal.png';
const sampleSvg = '/workspace/MedicaCiudad/public/favicon.svg';

async function prepare(page) {
  await page.evaluate(() => {
    document.getElementById('boot-splash')?.remove();
  });
}

async function open(browser, theme, w, h) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto(`${base}/?brandingPreview=1&theme=${theme}`, {
    waitUntil: 'domcontentloaded',
    timeout: 20000,
  });
  await prepare(page);
  await page.waitForSelector('[data-testid="branding-uploads-section"]', { timeout: 15000 });
  await page.evaluate(() => localStorage.removeItem('mediswift_branding_catalog_v1'));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await prepare(page);
  await page.waitForSelector('[data-testid="branding-uploads-section"]', { timeout: 15000 });
  if (!(await page.locator('[role="dialog"]').count())) {
    await page.getByTestId('open-a11y').click({ force: true });
  }
  return page;
}

async function seed(page) {
  const section = page.locator('[data-testid="branding-uploads-section"]');
  await section.scrollIntoViewIfNeeded();
  await section.getByPlaceholder(/Hospital|hospital/i).first().fill('Hospital Médica de la Ciudad');
  await section.getByRole('button', { name: 'Agregar hospital' }).click({ force: true });
  await page.waitForTimeout(500);
  await section.getByPlaceholder(/^Logo de/).first().fill('Logo oficial Hospital Médica de la Ciudad');
  await section.locator('input[type="file"][id^="logo-drop-"]').first().setInputFiles(sampleLogo);
  await page.waitForTimeout(1000);
  const iconFiles = [samplePng, sampleSvg].filter((f) => existsSync(f));
  await section.locator('#branding-icons-drop').setInputFiles(iconFiles);
  await page.waitForTimeout(1000);
  await section.locator('#branding-thumbs-drop').setInputFiles(samplePng);
  await page.waitForTimeout(800);
}

async function shot(page, name) {
  await prepare(page);
  await page.locator('[data-testid="branding-uploads-section"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  const dialog = page.locator('[role="dialog"] > div').first();
  await dialog.screenshot({ path: `${outDir}/${name}` });
  console.log('Wrote', name);
}

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

{
  const page = await open(browser, 'light', 1280, 900);
  await seed(page);
  await shot(page, 'desktop-1280-light-with-samples.png');
  await page.close();
}
{
  const page = await open(browser, 'dark', 1280, 900);
  await seed(page);
  await shot(page, 'desktop-1280-dark-with-samples.png');
  await page.close();
}
{
  const page = await open(browser, 'light', 390, 844);
  await seed(page);
  await shot(page, 'phone-390-light-with-samples.png');
  await page.close();
}
{
  const page = await open(browser, 'dark', 390, 844);
  await seed(page);
  await shot(page, 'phone-390-dark-with-samples.png');
  await page.close();
}
{
  const page = await open(browser, 'light', 1280, 900);
  writeFileSync(`${outDir}/bad-file.txt`, 'not-an-image');
  await page.locator('#branding-icons-drop').setInputFiles(`${outDir}/bad-file.txt`);
  await page.waitForTimeout(700);
  await shot(page, 'desktop-1280-light-error-state.png');
  await page.close();
}
{
  const page = await open(browser, 'light', 1280, 900);
  await shot(page, 'desktop-1280-light-empty.png');
  await page.close();
}

await browser.close();
console.log('Done. Screenshots in', outDir);
