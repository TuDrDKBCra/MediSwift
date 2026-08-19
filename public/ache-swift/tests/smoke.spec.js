/**
 * Smoke E2E opcional (Playwright) — Oferta E
 * No escribe datos clínicos reales en producción de forma agresiva:
 * valida shell, scripts, suite AcheQuality y navegación de vistas.
 *
 *   npm install
 *   npm run smoke:install
 *   npm run smoke
 *   ACHE_BASE_URL=http://127.0.0.1:5000 npm run smoke   # local
 */
const { test, expect } = require('@playwright/test');

/** Desbloquea el gate PIN hospitalario si está visible (default HMC2026). */
async function unlockHospitalGate(page) {
  await page.evaluate(() => {
    try { sessionStorage.setItem('hc_staff_authenticated', 'true'); } catch (e) {}
    const modal = document.getElementById('hospital_security_gate_modal');
    if (modal) modal.style.display = 'none';
  });
  const pinVisible = await page.locator('#hospital_security_gate_modal').evaluate((el) => {
    return el && getComputedStyle(el).display !== 'none';
  }).catch(() => false);
  if (pinVisible) {
    await page.fill('#hospital_access_pin_input', process.env.ACHE_PIN || 'HMC2026');
    await page.evaluate(() => {
      if (typeof window.verificarPINHospital === 'function') window.verificarPINHospital();
    });
    await page.waitForTimeout(300);
  }
}

test.describe('Ache-Swift Oferta E smoke', () => {
  test('carga app + scripts críticos + suite sin fail', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e.message || e)));

    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await page.waitForTimeout(1200);
    await unlockHospitalGate(page);

    // Shell básico
    await expect(page.locator('#historial_panel, #print-area').first()).toBeAttached();
    await expect(page.locator('html')).toHaveAttribute('lang', /es/i);

    // Módulos en window
    const apis = await page.evaluate(() => ({
      AcheQuality: typeof window.AcheQuality === 'object' && typeof window.AcheQuality.runFull === 'function',
      version: window.AcheQuality && window.AcheQuality.version,
      irAMenuPrincipal: typeof window.irAMenuPrincipal === 'function',
      guardarLocal: typeof window.guardarLocal === 'function',
      nuevaAtencionMismoPaciente: typeof window.nuevaAtencionMismoPaciente === 'function',
      mejorarRedaccionDiscreta: typeof window.mejorarRedaccionDiscreta === 'function',
      abrirPapelera: typeof window.abrirPapelera === 'function',
      getHistorial: typeof window.getHistorial === 'function'
    }));

    expect(apis.AcheQuality, 'quality-suite.js / AcheQuality').toBeTruthy();
    expect(apis.irAMenuPrincipal, 'irAMenuPrincipal').toBeTruthy();
    expect(apis.guardarLocal, 'guardarLocal').toBeTruthy();
    expect(apis.getHistorial, 'getHistorial').toBeTruthy();

    // Suite in-app (misma lógica que el médico usa en Config)
    const summary = await page.evaluate(async () => {
      return await window.AcheQuality.runFull();
    });

    expect(summary, 'summary').toBeTruthy();
    expect(summary.fail, 'fail count: ' + JSON.stringify(
      (summary.results || []).filter((r) => r.status === 'fail').map((r) => r.id + ': ' + r.label)
    )).toBe(0);

    // Navegación de vistas (si existe API)
    const nav = await page.evaluate(() => {
      const steps = [];
      try {
        if (typeof window.irAConfiguracion === 'function') {
          window.irAConfiguracion();
          steps.push(window.currentAppView || document.body.className);
        }
        if (typeof window.irAMenuPrincipal === 'function') {
          window.irAMenuPrincipal();
          steps.push(window.currentAppView || 'menu');
        }
      } catch (e) {
        steps.push('error:' + (e && e.message));
      }
      return steps;
    });
    expect(nav.join(' ')).not.toMatch(/error:/);

    // No errores JS fatales de nuestra app (ignorar ruido de extensiones)
    const appErrors = errors.filter((m) =>
      !/ResizeObserver|Script error|chrome-extension/i.test(m)
    );
    expect(appErrors, appErrors.join('\n')).toEqual([]);
  });

  test('modal suite de calidad abre y cierra', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await page.waitForTimeout(800);
    await unlockHospitalGate(page);

    await page.evaluate(() => {
      if (typeof window.abrirQualitySuite === 'function') window.abrirQualitySuite();
    });
    await expect(page.locator('#qsuite_backdrop')).toHaveClass(/show/);

    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    const stillOpen = await page.locator('#qsuite_backdrop').evaluate((el) => el.classList.contains('show'));
    expect(stillOpen).toBe(false);
  });
});
