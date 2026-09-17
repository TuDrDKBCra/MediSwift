const { test, expect } = require('@playwright/test');

test.use({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});

test('portrait: sheet is visible, rail is a drawer', async ({ page }) => {
  const t0 = Date.now();
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const toInteractive = Date.now() - t0;

  await page.waitForSelector('#his_patient_bar, #historial_panel', { timeout: 15000 });
  await page.waitForTimeout(400);

  await page.screenshot({ path: 'tests/mobile-portrait-menu.png', fullPage: false });

  await page.evaluate(() => {
    if (typeof setAppView === 'function') setAppView('documento', { force: true });
  });
  await page.waitForSelector('#print-area', { state: 'visible', timeout: 10000 });
  await page.waitForTimeout(400);

  const metrics = await page.evaluate(() => {
    const rail = document.getElementById('his_patient_bar');
    const sheet = document.getElementById('print-area');
    const reopen = document.getElementById('btn_rail_reopen');
    const rr = rail ? rail.getBoundingClientRect() : null;
    const sr = sheet ? sheet.getBoundingClientRect() : null;
    const tools = document.getElementById('doc_sidebar');
    return {
      vw: window.innerWidth,
      bodyOverflowX: document.documentElement.scrollWidth - window.innerWidth,
      railLeft: rr ? Math.round(rr.left) : null,
      sheetWidth: sr ? Math.round(sr.width) : 0,
      sheetTop: sr ? Math.round(sr.top) : 0,
      toolsDisplay: tools ? getComputedStyle(tools).display : 'none',
      reopenVisible: reopen ? getComputedStyle(reopen).display !== 'none' : false,
      html2pdfLoaded: typeof window.html2pdf === 'function',
    };
  });

  await page.screenshot({ path: 'tests/mobile-portrait.png', fullPage: false });

  expect(metrics.vw).toBe(390);
  expect(metrics.bodyOverflowX).toBeLessThan(48);
  expect(metrics.sheetWidth).toBeGreaterThan(300);
  expect(metrics.sheetWidth).toBeLessThanOrEqual(390);
  expect(metrics.toolsDisplay).toBe('none');
  expect(metrics.railLeft).toBeLessThan(0);
  expect(metrics.reopenVisible).toBe(true);
  expect(metrics.html2pdfLoaded).toBe(false);
  expect(toInteractive).toBeLessThan(12000);
});
