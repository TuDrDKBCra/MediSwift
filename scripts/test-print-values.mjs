import { chromium } from 'file:///C:/Users/Jose/OneDrive/Desktop/ache-swift/node_modules/@playwright/test/index.mjs';
import path from 'path';

async function runTest() {
  console.log('--- Iniciando prueba de impresión con barra de stock montada ---');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  const htmlPath = path.resolve('c:/Users/Jose/OneDrive/Desktop/ache-swift/index.html');
  await page.goto(`file://${htmlPath}`);
  await page.waitForTimeout(1000);

  // 1. Simular captura de datos y forzar inserción de la barra rápida de medicamentos en el DOM de trabajo
  console.log('1. Llenando campos clínicos y montando barra de farmacia...');
  const mounted = await page.evaluate(() => {
    const setVal = (selector, val) => {
      const el = document.querySelector(selector);
      if (el) {
        el.value = val;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
    };
    setVal('input[name="nombre"]', 'CARLOS MENDOZA LOPEZ');
    setVal('textarea[name="plan"]', 'Cartiafen tabletas VO cada 8 h tomar 1 por 5 dias\nKetoprofeno 100 mg VO capsula tomar 1 cada 12 por 7 dias');
    
    // Si la barra no estaba aún, la creamos exactamente igual para verificar remoción al imprimir
    const ta = document.querySelector('#doc_hc [name="plan"]');
    if (ta && !document.querySelector('.ache-rx-bar-quick')) {
      const bar = document.createElement('div');
      bar.className = 'ache-rx-bar-quick no-print';
      bar.innerHTML = '<div class="arb-search-box"><input type="text" class="arb-quick-input" placeholder="🔍 Escriba nombre de medicamento..."></div><button type="button" class="arb-btn-drawer">Ver Stock</button>';
      ta.parentElement.insertBefore(bar, ta);
    }
    return !!document.querySelector('.ache-rx-bar-quick');
  });
  console.log('¿Barra montada en formulario de trabajo?:', mounted);

  // 2. Ejecutar vistaPreviaHC y capturar la ventana emergente
  console.log('2. Invocando vistaPreviaHC()...');
  const [popup] = await Promise.all([
    context.waitForEvent('page'),
    page.evaluate(() => {
      window.vistaPreviaHC();
    })
  ]);

  await popup.waitForLoadState('domcontentloaded');
  await popup.waitForTimeout(500);

  // 3. Inspeccionar el contenido de la ventana de vista previa
  console.log('3. Validando que el buscador de medicamentos NO exista en la vista previa...');
  const inspection = await popup.evaluate(() => {
    const rxQuickBar = document.querySelector('.ache-rx-bar-quick');
    const rxQuickInput = document.querySelector('.arb-quick-input');
    const rxDrawerBtn = document.querySelector('.arb-btn-drawer');
    const planTa = document.querySelector('textarea[name="plan"]');

    return {
      hasRxQuickBar: !!rxQuickBar,
      hasRxQuickInput: !!rxQuickInput,
      hasRxDrawerBtn: !!rxDrawerBtn,
      planVal: planTa ? planTa.value : null
    };
  });

  console.log('Resultado de inspección con barra originalmente montada:');
  console.log(JSON.stringify(inspection, null, 2));

  let passed = true;
  if (inspection.hasRxQuickBar || inspection.hasRxQuickInput || inspection.hasRxDrawerBtn) {
    console.error('FAIL: El buscador de medicamentos se coló en la impresión!');
    passed = false;
  }
  if (!inspection.planVal || !inspection.planVal.includes('Cartiafen')) {
    console.error('FAIL: El texto del plan se perdió!');
    passed = false;
  }

  await browser.close();

  if (passed) {
    console.log('\n>>> PRUEBA SUPERADA CON ÉXITO: El buscador interactivo de farmacia queda 100% excluido del documento de impresión mientras el tratamiento se conserva intacto. <<<');
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runTest().catch(err => {
  console.error(err);
  process.exit(1);
});
