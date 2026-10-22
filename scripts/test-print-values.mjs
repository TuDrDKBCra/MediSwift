import { chromium } from 'file:///C:/Users/Jose/OneDrive/Desktop/ache-swift/node_modules/@playwright/test/index.mjs';
import path from 'path';

async function runTest() {
  console.log('--- Iniciando prueba de impresión y preservación de datos ---');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  const htmlPath = path.resolve('c:/Users/Jose/OneDrive/Desktop/ache-swift/index.html');
  await page.goto(`file://${htmlPath}`);
  await page.waitForTimeout(1000);

  // 1. Simular captura de datos por el médico usando nombres reales de Ache-Swift
  console.log('1. Llenando campos clínicos...');
  await page.evaluate(() => {
    const setVal = (selector, val) => {
      const el = document.querySelector(selector);
      if (el) {
        el.value = val;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
    };
    setVal('input[name="nombre"]', 'CARLOS MENDOZA LOPEZ');
    setVal('input[name="edad"]', '45');
    setVal('input[name="fc"]', '78');
    setVal('input[name="ta"]', '120/80');
    setVal('textarea[name="motivo"]', 'Dolor abdominal agudo y fiebre');
    setVal('textarea[name="padecimiento"]', 'Paciente masculino de 45 anos que inicia padecimiento hace 24 horas con dolor en fosa iliaca derecha');
    setVal('textarea[name="plan"]', 'Apendicectomia laparoscopica urgente, Paracetamol 1g IV');
  });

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
  console.log('3. Validando contenido en la ventana de impresión...');
  const results = await popup.evaluate(() => {
    const nombreInp = document.querySelector('input[name="nombre"]');
    const edadInp = document.querySelector('input[name="edad"]');
    const fcInp = document.querySelector('input[name="fc"]');
    const motivoTa = document.querySelector('textarea[name="motivo"]');
    const padTa = document.querySelector('textarea[name="padecimiento"]');
    const planTa = document.querySelector('textarea[name="plan"]');

    const timerContainer = document.getElementById('nom004TimerContainer');
    const timerEl = document.getElementById('countdownTimer');
    const editBtn = document.getElementById('toggleEditBtn');

    return {
      nombreVal: nombreInp ? nombreInp.value : null,
      nombreAttr: nombreInp ? nombreInp.getAttribute('value') : null,
      edadVal: edadInp ? edadInp.value : null,
      fcVal: fcInp ? fcInp.value : null,
      motivoVal: motivoTa ? (motivoTa.value || motivoTa.textContent) : null,
      padVal: padTa ? (padTa.value || padTa.textContent) : null,
      planVal: planTa ? (planTa.value || planTa.textContent) : null,
      timerText: timerEl ? timerEl.innerText : null,
      containerHtml: timerContainer ? timerContainer.innerHTML : null,
      btnText: editBtn ? editBtn.innerText : null,
      btnDisabled: editBtn ? editBtn.disabled : null,
    };
  });

  console.log('Resultados obtenidos de la vista previa:');
  console.log(JSON.stringify(results, null, 2));

  // Aserciones
  let passed = true;
  if (!results.nombreVal || !results.nombreVal.includes('CARLOS MENDOZA LOPEZ')) {
    console.error('FAIL: Nombre del paciente está vacío o incorrecto en vista previa!');
    passed = false;
  }
  if (!results.padVal || !results.padVal.includes('fosa iliaca derecha')) {
    console.error('FAIL: Padecimiento actual está vacío en vista previa!');
    passed = false;
  }
  if (!results.planVal || !results.planVal.includes('Apendicectomia')) {
    console.error('FAIL: Plan y tratamiento está vacío en vista previa!');
    passed = false;
  }
  if (results.containerHtml && results.containerHtml.includes('Bloqueado (>15 min NOM-004)')) {
    console.error('FAIL: El temporizador NOM-004 se bloqueó inmediatamente con >15 min!');
    passed = false;
  }
  if (results.btnText && results.btnText.includes('Bloqueado (>15m)')) {
    console.error('FAIL: El botón de edición está bloqueado (>15m)!');
    passed = false;
  }
  if (results.btnDisabled) {
    console.error('FAIL: El botón de edición está disabled!');
    passed = false;
  }

  // 4. Probar "Desbloquear y Editar" en la vista previa
  console.log('4. Probando modo Desbloquear y Editar en la ventana de impresión...');
  await popup.evaluate(() => {
    const editBtn = document.getElementById('toggleEditBtn');
    if (editBtn) editBtn.click();
  });
  await popup.waitForTimeout(200);

  const editState = await popup.evaluate(() => {
    const isEditingActive = document.body.classList.contains('editing-active');
    const alertBox = document.getElementById('editAlert');
    const editBtn = document.getElementById('toggleEditBtn');
    return {
      isEditingActive,
      alertVisible: alertBox ? alertBox.style.display !== 'none' : false,
      btnText: editBtn ? editBtn.innerText : ''
    };
  });
  console.log('Estado de edición:', editState);

  if (!editState.isEditingActive || editState.btnText !== 'Guardar y Finalizar') {
    console.error('FAIL: Modo de edición no se activó correctamente!');
    passed = false;
  }

  // 5. Guardar edición
  await popup.evaluate(() => {
    const editBtn = document.getElementById('toggleEditBtn');
    if (editBtn) editBtn.click();
  });
  await popup.waitForTimeout(200);

  const savedState = await popup.evaluate(() => {
    const saveSuccess = document.getElementById('saveSuccessAlert');
    const editBtn = document.getElementById('toggleEditBtn');
    return {
      successVisible: saveSuccess ? saveSuccess.style.display !== 'none' : false,
      btnText: editBtn ? editBtn.innerText : ''
    };
  });
  console.log('Estado tras guardar:', savedState);

  await browser.close();

  if (passed) {
    console.log('\n>>> TODAS LAS PRUEBAS PASARON EXITOSAMENTE. Vista previa, valores y temporizador NOM-004 100% operativos. <<<');
    process.exit(0);
  } else {
    console.error('\n>>> HUBO FALLOS EN LA PRUEBA <<<');
    process.exit(1);
  }
}

runTest().catch(err => {
  console.error('Error durante la ejecución del test:', err);
  process.exit(1);
});
