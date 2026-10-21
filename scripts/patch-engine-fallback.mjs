import fs from 'fs';

const enginePath = 'c:/Users/Jose/OneDrive/Desktop/ache-swift/farmacia-rx-engine.js';
const jsonPath = 'c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/src/data/pharmacy-inventory.json';

const inv = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
let engineCode = fs.readFileSync(enginePath, 'utf8');

const defaultInvStr = '  var _defaultInventory = ' + JSON.stringify(inv) + ';\n';

// Reemplazar loadFallbackCatalog
const targetFn = `  async function loadFallbackCatalog() {
    try {
      var localStr = localStorage.getItem('ache_farmacia_catalog');
      if (localStr) {
        var parsed = JSON.parse(localStr);
        if (Array.isArray(parsed) && parsed.length) {
          _stockCache = parsed;
          updateCategoryList();
          return;
        }
      }
    } catch (e) {}

    try {
      var res = await fetch('./data/pharmacy-inventory.json');
      if (res.ok) {
        var items = await res.json();
        if (Array.isArray(items)) {
          _stockCache = items.map(function (it) { return normalizeMed(it.id, it); });
          updateCategoryList();
          renderDrawerCatalog();
        }
      }
    } catch (errFetch) {
      console.warn('[FarmaciaRxEngine] Fallback local pharmacy-inventory no cargó:', errFetch);
    }
  }`;

const replacementFn = `  var _defaultInventory = ` + JSON.stringify(inv) + `;

  async function loadFallbackCatalog() {
    // 1. Usar inventario preempaquetado de alta disponibilidad
    if (Array.isArray(_defaultInventory) && _defaultInventory.length) {
      _stockCache = _defaultInventory.map(function (it) { return normalizeMed(it.id, it); });
      updateCategoryList();
    }

    // 2. Caché local más reciente si existe
    try {
      var localStr = localStorage.getItem('ache_farmacia_catalog');
      if (localStr) {
        var parsed = JSON.parse(localStr);
        if (Array.isArray(parsed) && parsed.length) {
          _stockCache = parsed;
          updateCategoryList();
          return;
        }
      }
    } catch (e) {}

    // 3. Intento de fetch remoto si no es file://
    if (typeof location !== 'undefined' && location.protocol !== 'file:') {
      try {
        var res = await fetch('./data/pharmacy-inventory.json');
        if (res.ok) {
          var items = await res.json();
          if (Array.isArray(items)) {
            _stockCache = items.map(function (it) { return normalizeMed(it.id, it); });
            updateCategoryList();
            renderDrawerCatalog();
          }
        }
      } catch (errFetch) {}
    }
  }`;

// Normalizar CRLF
const targetCRLF = targetFn.replace(/\n/g, '\r\n');
const replacementCRLF = replacementFn.replace(/\n/g, '\r\n');

if (engineCode.includes(targetCRLF)) {
  engineCode = engineCode.replace(targetCRLF, replacementCRLF);
  fs.writeFileSync(enginePath, engineCode, 'utf8');
  console.log('✓ farmacia-rx-engine.js actualizado con inventario offline preempaquetado (CRLF)');
} else if (engineCode.includes(targetFn)) {
  engineCode = engineCode.replace(targetFn, replacementFn);
  fs.writeFileSync(enginePath, engineCode, 'utf8');
  console.log('✓ farmacia-rx-engine.js actualizado con inventario offline preempaquetado (LF)');
} else {
  console.error('Target not found in farmacia-rx-engine.js');
  process.exit(1);
}
