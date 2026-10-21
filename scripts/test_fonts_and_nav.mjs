import { chromium, devices } from 'file:///C:/Users/Jose/OneDrive/Desktop/ache-swift/node_modules/@playwright/test/index.mjs';
import path from 'path';

async function testSuite() {
  console.log('--- Iniciando prueba de Fuentes y Navegación Tablet/PC ---');
  const browser = await chromium.launch({ headless: true });
  
  // 1. Simulación Tablet (iPad landscape)
  const tabletContext = await browser.newContext({
    ...devices['iPad Pro 11 landscape'],
    hasTouch: true,
  });
  const page = await tabletContext.newPage();

  const fileUrl = 'file:///' + path.resolve('C:/Users/Jose/OneDrive/Desktop/ache-swift/index.html').replace(/\\/g, '/');
  console.log('Cargando Ache-Swift:', fileUrl);
  await page.goto(fileUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);

  const consoleErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    consoleErrors.push(err.message);
  });

  // Abrir Modal de Formato
  await page.evaluate(() => {
    if (window.openFormatModal) window.openFormatModal('typo');
    else if (window.AcheFormatManager) window.AcheFormatManager.openModal('typo');
  });
  await page.waitForTimeout(500);

  const artifactDir = 'C:/Users/Jose/.gemini/antigravity/brain/8bb00176-4b66-4729-b6c6-ee38108243fc';

  // Probar fuentes y verificar que se reflejan
  const testFonts = ['Playfair Display', 'Roboto Mono', 'Merriweather', 'Outfit', 'Inter'];
  for (const fontName of testFonts) {
    console.log(`Probando selección de fuente: ${fontName}...`);
    const btn = page.locator(`.font-opt-btn[data-font="${fontName}"]`);
    await btn.click();
    await page.waitForTimeout(250);

    const activeBadge = await page.textContent('#ache_hub_active_font_badge');
    const indicator = await page.textContent('#ache_hub_font_indicator');
    const sampleBoxFont = await page.evaluate(() => {
      const box = document.getElementById('ache_hub_sample_box');
      return box ? box.style.fontFamily : '';
    });

    console.log(` -> Badge: "${activeBadge}", Indicador: "${indicator}", CSS FontFamily: "${sampleBoxFont}"`);
  }

  // Capturar screenshot con la demostración de fuente activa (Inter / Outfit / Playfair)
  await page.locator('.font-opt-btn[data-font="Playfair Display"]').click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(artifactDir, 'ache_font_demo_playfair.png') });
  console.log('Captura guardada: ache_font_demo_playfair.png');

  await page.locator('.font-opt-btn[data-font="Outfit"]').click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(artifactDir, 'ache_font_demo_outfit.png') });
  console.log('Captura guardada: ache_font_demo_outfit.png');

  // Guardar configuración de formato para comprobar persistencia
  await page.click('#ache_format_save_btn');
  await page.waitForTimeout(500);

  // Volver a abrir el modal
  await page.evaluate(() => window.AcheFormatManager.openModal('modules'));
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(artifactDir, 'ache_tablet_modules_tab.png') });
  console.log('Captura guardada: ache_tablet_modules_tab.png');

  // Probar botón de Navegación 1: Abrir Aseguradoras
  console.log('Probando botón: Gestor de Aseguradoras...');
  await page.click('.ache-nav-btn[data-nav-act="act-insurers"]');
  await page.waitForTimeout(600);

  const modalBackdropHidden = await page.evaluate(() => {
    const el = document.getElementById('ache_format_modal_backdrop');
    return !el || el.style.display === 'none' || el.hasAttribute('hidden');
  });
  console.log('¿Modal de formato cerrado tras clic en aseguradoras?', modalBackdropHidden);

  const insurersVisible = await page.evaluate(() => {
    const m = document.getElementById('gestor_aseguradoras_modal');
    return m ? (m.classList.contains('show') || !m.hasAttribute('hidden')) : false;
  });
  console.log('¿Gestor de aseguradoras abierto?', insurersVisible);

  // Probar botón de Navegación 2: Configurar Nube
  await page.evaluate(() => window.AcheFormatManager.openModal('modules'));
  await page.waitForTimeout(400);

  console.log('Probando botón: Configurar Nube...');
  await page.click('.ache-nav-btn[data-nav-act="act-cloud"]');
  await page.waitForTimeout(600);

  const cloudModalVisible = await page.evaluate(() => {
    const m = document.getElementById('cloud_modal');
    return m ? (m.classList.contains('show') || !m.hasAttribute('hidden')) : false;
  });
  console.log('¿Configuración de Nube abierta?', cloudModalVisible);

  // Probar botón de Navegación 3: Ver Censo de Pacientes (ir a menú)
  await page.evaluate(() => window.AcheFormatManager.openModal('modules'));
  await page.waitForTimeout(400);

  console.log('Probando botón: Ver Censo de Pacientes...');
  await page.click('.ache-nav-btn[data-nav-act="view-patients"]');
  await page.waitForTimeout(600);

  const currentView = await page.evaluate(() => {
    return document.body.classList.contains('app-view-menu') ? 'menu' : (document.body.getAttribute('data-app-view') || 'unknown');
  });
  console.log('Vista actual del sistema tras clic en censo:', currentView);

  // Probar botón de Navegación 4: Abrir Hoja Clínica
  await page.evaluate(() => window.AcheFormatManager.openModal('modules'));
  await page.waitForTimeout(400);

  console.log('Probando botón: Abrir Hoja Clínica...');
  await page.click('.ache-nav-btn[data-nav-act="view-doc"]');
  await page.waitForTimeout(600);

  const docView = await page.evaluate(() => {
    return document.body.classList.contains('app-view-documento') ? 'documento' : (document.body.getAttribute('data-app-view') || 'unknown');
  });
  console.log('Vista actual del sistema tras clic en hoja clínica:', docView);

  console.log('Errores en consola detectados durante la prueba:', consoleErrors.length);
  if (consoleErrors.length > 0) {
    console.log('Detalle de errores:', consoleErrors);
  }

  await browser.close();
  console.log('--- Prueba de Fuentes y Tablet finalizada con éxito ---');
}

testSuite().catch((err) => {
  console.error('Fallo en la prueba:', err);
  process.exit(1);
});
