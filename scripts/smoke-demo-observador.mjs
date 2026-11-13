/**
 * Smoke en navegador del MODO OBSERVADOR sobre un build local (nunca toca producción:
 * toda petición fuera de 127.0.0.1 se aborta y se cuenta).
 *
 *   VITE_ENABLE_DEMO_LOGIN=true npx vite build --outDir /tmp/ms-demo-dist
 *   NODE_PATH=/ruta/node_modules(puppeteer-core) node scripts/smoke-demo-observador.mjs /tmp/ms-demo-dist
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const root = path.resolve(process.argv[2] || 'dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(root)) { res.statusCode = 403; return res.end(); }
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) {
    const idx = path.join(p, 'index.html');
    p = fs.existsSync(idx) ? idx : path.join(root, 'index.html');
  }
  res.setHeader('Content-Type', types[path.extname(p)] || 'application/octet-stream');
  fs.createReadStream(p).pipe(res);
});
const CLOUD = /(firestore|firebasestorage|identitytoolkit|securetoken|firebaseinstallations|firebase)\.googleapis\.com|firebaseio\.com|cloudfunctions\.net|run\.app/;

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const results = [];
  const check = (name, ok, extra) => results.push({ name, ok: !!ok, extra });
  const cloudHits = [];
  try {
    const page = await browser.newPage();
    await page.setRequestInterception(true);
    page.on('request', (r) => {
      const u = r.url();
      if (u.startsWith(base) || u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
      if (CLOUD.test(u) && cloudHits.length >= 0) cloudHits.push({ phase: page.__phase, url: u.slice(0, 120) });
      return r.abort();
    });
    page.on('dialog', (d) => d.dismiss().catch(() => {}));

    // 1) Antes del demo: simular caché real de otro usuario en este navegador.
    page.__phase = 'login';
    await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      localStorage.setItem('ache_historial', JSON.stringify([{ id: 1, nombre: 'PACIENTE REAL' }]));
      localStorage.setItem('seed_real_cache', 'REAL');
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    const btn = await page.waitForFunction(
      () => [...document.querySelectorAll('button')].find((b) => /modo observador/i.test(b.textContent || '')),
      { timeout: 30000 },
    );
    check('login muestra el botón «modo observador»', !!btn);
    page.__phase = 'demo';
    const hitsBefore = cloudHits.length;
    await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded' }), btn.asElement().click()]);
    await page.waitForFunction(() => /Modo observador/.test(document.body.innerText || ''), { timeout: 30000 });
    await new Promise((r) => setTimeout(r, 4000));

    const st = await page.evaluate(() => ({
      demo: window.__MEDISWIFT_DEMO__ === true,
      seed: localStorage.getItem('seed_real_cache'),
      hist: localStorage.getItem('ache_historial'),
      text: document.body.innerText,
      fetchBlocked: null,
    }));
    check('modo observador activo (guarda instalada)', st.demo);
    check('no ve la caché local real (localStorage temporal vacío)', st.seed === null && st.hist === null, { seed: st.seed, hist: st.hist });
    check('banner de modo observador visible', /Modo observador/.test(st.text));
    check('sin menú Usuarios / Configuración / Apariencia', !/\bUsuarios\b|\bConfiguraci[oó]n\b|\bApariencia\b/.test(st.text.split('\n').slice(0, 80).join('\n')));
    const fetchRes = await page.evaluate(async () => {
      try { await fetch('https://firestore.googleapis.com/v1/projects/x/databases/(default)/documents/patients'); return 'salio'; }
      catch (e) { return String(e.message || e); }
    });
    check('fetch a Firestore bloqueado dentro de la página', /Modo observador/.test(fetchRes), fetchRes);
    check('ninguna petición a Firebase/Google Cloud salió del navegador en demo', cloudHits.length === hitsBefore, cloudHits.slice(hitsBefore, hitsBefore + 5));

    // AcheSwift dentro de la misma pestaña en modo observador.
    await page.goto(base + '/ache-swift/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof window.ensureFirebase === 'function', { timeout: 60000 });
    await new Promise((r) => setTimeout(r, 1500));
    const ache = await page.evaluate(async () => {
      const fb = await window.ensureFirebase();
      let modal = false;
      try { window.abrirGestorInstituciones && window.abrirGestorInstituciones(); modal = !!document.querySelector('#ache_format_modal_backdrop[style*="flex"], #ache_format_modal_backdrop.open'); } catch (e) {}
      return {
        demo: window.__MEDISWIFT_DEMO__ === true,
        hist: localStorage.getItem('ache_historial'),
        fb: fb === null,
        admin: typeof isCloudAdminUnlocked === 'function' ? isCloudAdminUnlocked() : null,
        modal,
      };
    });
    check('AcheSwift: modo observador activo', ache.demo, ache);
    check('AcheSwift: no ve el historial local real', ache.hist === null, ache);
    check('AcheSwift: sin nube (ensureFirebase → null)', ache.fb, ache);
    check('AcheSwift: sin admin de nube ni modal de membrete', ache.admin === false && !ache.modal, ache);
    check('AcheSwift: ninguna petición a Firebase salió', cloudHits.length === hitsBefore, cloudHits.slice(hitsBefore, hitsBefore + 5));
    await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => /Modo observador/.test(document.body.innerText || ''), { timeout: 30000 });

    // Escribir algo "en demo" y verificar que no persiste al salir.
    await page.evaluate(() => localStorage.setItem('escrito_en_demo', '1'));

    // 2) Cerrar sesión: borra todo y vuelve al almacenamiento real.
    page.__phase = 'logout';
    await page.click('button[aria-label^="Menú de cuenta"]');
    const salir = await page.waitForFunction(
      () => [...document.querySelectorAll('button,[role="menuitem"]')].find((b) => /cerrar sesi[oó]n/i.test(b.textContent || '')),
      { timeout: 10000 },
    );
    await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 20000 }), salir.asElement().click()]);
    await new Promise((r) => setTimeout(r, 1500));
    const after = await page.evaluate(() => ({
      demo: window.__MEDISWIFT_DEMO__ === true,
      seed: localStorage.getItem('seed_real_cache'),
      escrito: localStorage.getItem('escrito_en_demo'),
      ss: sessionStorage.length,
    }));
    check('al salir: lo escrito en demo no existe en el almacenamiento real', after.escrito === null, after);
    check('al salir: la caché real quedó intacta', after.seed === 'REAL', after);
    check('al salir: ya no está en modo observador', !after.demo, after);
  } catch (err) {
    check('smoke sin errores', false, String(err && err.stack || err));
  } finally {
    await browser.close();
    server.close();
  }
  let failed = 0;
  for (const r of results) {
    if (!r.ok) failed += 1;
    console.log(`  ${r.ok ? 'ok  ' : 'FAIL'} ${r.name}${r.ok ? '' : '  ' + JSON.stringify(r.extra)}`);
  }
  console.log(`\n${results.length - failed} ok, ${failed} fallidas`);
  process.exit(failed ? 1 : 0);
})();
