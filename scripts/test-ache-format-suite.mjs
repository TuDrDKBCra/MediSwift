import { chromium } from '@playwright/test';
import path from 'path';

async function run() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await context.newPage();

  const fileUrl = 'file:///' + path.resolve('C:/Users/Jose/OneDrive/Desktop/ache-swift/index.html').replace(/\\/g, '/');
  console.log('Navigating to:', fileUrl);
  await page.goto(fileUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);

  // 1. Check unified top bar button
  const hubBtn = page.locator('#ache_btn_open_format_hub');
  console.log('Hub button count:', await hubBtn.count());
  await hubBtn.click();
  await page.waitForTimeout(500);

  // 2. Take screenshot of modal tab 1 (Logotipo)
  const artifactDir = 'C:/Users/Jose/.gemini/antigravity/brain/8bb00176-4b66-4729-b6c6-ee38108243fc';
  await page.screenshot({ path: path.join(artifactDir, 'format_modal_tab_logo.png') });
  console.log('Captured format_modal_tab_logo.png');

  // 3. Switch to tab 2 (Tipografía)
  await page.click('.ache-hub-tab[data-tab="typo"]');
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(artifactDir, 'format_modal_tab_typo.png') });
  console.log('Captured format_modal_tab_typo.png');

  // 4. Switch to tab 3 (Recuadros)
  await page.click('.ache-hub-tab[data-tab="boxes"]');
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(artifactDir, 'format_modal_tab_boxes.png') });
  console.log('Captured format_modal_tab_boxes.png');

  // 5. Switch to tab 4 (Módulos y Sistema)
  await page.click('.ache-hub-tab[data-tab="modules"]');
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(artifactDir, 'format_modal_tab_modules.png') });
  console.log('Captured format_modal_tab_modules.png');

  // 6. Test logo resize & save
  await page.click('.ache-hub-tab[data-tab="logo"]');
  await page.waitForTimeout(300);
  // Set slider to 110px
  await page.evaluate(() => {
    window.AcheFormatManager.setLogoSizePreset(110);
  });
  await page.waitForTimeout(300);
  await page.click('#ache_format_save_btn');
  await page.waitForTimeout(500);

  // Check root CSS var
  const logoH = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--as-logo-height'));
  console.log('Updated --as-logo-height:', logoH);

  // 7. Test floating toolbar on textarea
  const firstTextarea = page.locator('#doc_hc textarea').first();
  await firstTextarea.scrollIntoViewIfNeeded();
  await firstTextarea.fill('Paciente masculino que acude a valoración por cuadro de dolor abdominal.');
  await firstTextarea.focus();
  // Select "dolor abdominal"
  await page.evaluate(() => {
    const ta = document.querySelector('#doc_hc textarea');
    if (ta) {
      ta.selectionStart = 53;
      ta.selectionEnd = 68;
      ta.dispatchEvent(new Event('mouseup', { bubbles: true }));
      ta.dispatchEvent(new Event('selectionchange', { bubbles: true }));
    }
  });
  await page.waitForTimeout(500);

  const toolbarVisible = await page.evaluate(() => {
    const tb = document.getElementById('ache_floating_text_toolbar');
    return tb && tb.style.display !== 'none';
  });
  console.log('Floating toolbar visible:', toolbarVisible);

  // Click bold button on floating toolbar
  await page.click('#ache_rt_bold');
  await page.waitForTimeout(300);

  const newVal = await firstTextarea.inputValue();
  console.log('Value after bold click:', newVal);

  await page.screenshot({ path: path.join(artifactDir, 'clinical_floating_toolbar.png') });
  console.log('Captured clinical_floating_toolbar.png');

  await browser.close();
  console.log('Playwright test completed successfully!');
}

run().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
