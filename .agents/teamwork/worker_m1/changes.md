# Registro de Cambios — Milestone 1 (AcheSwift-First)

**Agente:** `worker_m1`  
**Fecha:** 2026-10-28  
**Objetivo:** Erradicación de emojis en botones, verificación y afinación de cálculos clínicos, autocompletado CIE-10/CIE-11, paridad 1:1 master-réplica y actualización de Service Worker.

---

## 1. Archivos Modificados

### 1.1. Repositorio Maestro AcheSwift (`c:\Users\Jose\OneDrive\Desktop\ache-swift\`)
- **`index.html`**:
  - Reemplazo de botón flotante `btn_rail_reopen`: sustitución de `☰` por SVG vectorial de menú.
  - Reemplazo de botones en banner de prefill (`btn_guardar_sel_banner`, `btn_cancel_sel_banner`): sustitución de `✓` y `✕` por SVGs vectoriales inline.
  - Reemplazo de botones de cierre de modales (`cerrarInterfazPaciente`, `cerrarPreviewInforme`, `cerrarHistorialPacienteModal`, `cerrarCustomizadorTema`, `cerrarGestorAseguradoras`): sustitución de `✕` por SVGs de cierre vectoriales y texto en español.
  - Reemplazo de botones de acción en aseguradoras (`guardarNuevaAseguradora`, `cerrarGestorAseguradoras`): sustitución de `✓` por SVGs vectoriales.
  - Reemplazo de botón de retorno en papelera (`cerrarPapelera`): sustitución de `←` por SVG de flecha hacia la izquierda.
  - Reemplazo de 10 botones de exploración física `prellenarEF` (habitus, piel, cabeza, tórax, cardiovascular, abdomen, genitales, extremidades, neurológico, columna): sustitución de `✓ Normal` por `<svg ...></svg>Normal`.
  - Reemplazo de botón en buscador CIE (`agregarCIESeleccionado`): sustitución de `＋` por SVG vectorial de adición.
  - Reemplazo de botón de colapso en panel lateral (`sb-collapse-btn`): sustitución de `☰` por SVG de menú.
  - Reemplazo de botón de viñetas en editor de resumen (`insertUnorderedList`): sustitución de `•` por SVG de lista de viñetas.
  - Reemplazo en función `aplicarModoClinico`: actualización de `btn.innerHTML` sustituyendo `⚡` y `📋` por SVGs vectoriales acordes (`zap` y `clipboard`).
  - Reemplazo en funciones `toggleModoPrefill` y `cancelarModoPrefill`: sustitución de emoji `📌` por SVG vectorial inline.
  - Reemplazo en etiquetas de diagnóstico `renderCIETags`: sustitución de `×` por SVG de remoción.
  - Reemplazo en papelera de expedientes (restauración de paciente y notas individuales): sustitución de `♻️` por SVG de restauración/recuperación.
  - Reemplazo en tabla de asignación de atajos de teclado: sustitución de `✕` por SVG de remoción.
- **`ache_form_jsx.tsx`**:
  - Línea 32: sustitución de `🏛️ Gestionar Plantillas` por SVG vectorial inline de plantilla.
  - Línea 443: sustitución de `＋ Agregar seleccionado` por SVG vectorial inline.
  - Línea 444: sustitución de `🇪🇸 Actualizar catálogo ES` por SVG vectorial inline de sincronización.
  - Línea 445: sustitución de `🌐 Buscar CIE-11 (OMS, español)` por SVG vectorial inline de globo terráqueo.
- **`ache_form.html`**:
  - Línea 32: adición de SVG inline a botón de `Gestionar Plantillas`.
  - Líneas 443-445: adición de SVGs inline a botones de agregar diagnóstico, actualizar catálogo CIE-10 y abrir CIE-11 OMS.
- **`instituciones-manager.js`**:
  - Línea 596: sustitución de `✕` en botón de cierre del modal por SVG inline vectorial.
- **`medicos-catalog.js`**:
  - Línea 460: sustitución de `＋ Guardar médico` por SVG inline vectorial.
- **`sw.js`**:
  - Actualización de versión del caché a `ache-swift-v20261028-v122`.

### 1.2. Réplica MediSwift (`c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\public\ache-swift\`)
- Sincronización idéntica 1:1 byte por byte (SHA-256 match) de todos los archivos maestros:
  - `index.html` (SHA-256: `51dc4f18bb777cc1...`)
  - `sw.js` (SHA-256: `a40bd4a6912a19ec...`)
  - `swifts-clinical-core.js` (SHA-256: `6df43bcba00b6bde...`)
  - `hc-ped-rn.js` (SHA-256: `0a8ccbf6dd99772a...`)
  - `instituciones-manager.js` (SHA-256: `3bad5208528925e2...`)
  - `medicos-catalog.js` (SHA-256: `8d48e060c58e91ac...`)
  - `clinical-print-suite.js` (SHA-256: `7162ff8ea8641917...`)
  - `expediente-hub.js` (SHA-256: `a413ee1b16c763d6...`)
  - `farmacia-rx-engine.js` (SHA-256: `e6b1155a3e203c77...`)
  - `consulta-flow.js` (SHA-256: `0617df1e90c11c9b...`)
  - `resumen-engine.js` (SHA-256: `170c1688d56a0acb...`)
  - `session-profile.js` (SHA-256: `8c9b05fbf874813e...`)
  - `ipas-engine.js` (SHA-256: `899ff62222999452...`)
  - `quality-suite.js` (SHA-256: `baf46dc357b29884...`)
  - `boot-idle.js` (SHA-256: `a50817b0c4fc29f0...`)
  - `mobile-portrait.css` (SHA-256: `07633308ce5e6cd3...`)
  - `cie10-catalog-es.json` (SHA-256: `d725e0b74124aa40...`)
  - `ache_form.html` (SHA-256: `af0ef64786a45cb9...`)
  - `ache_form_jsx.tsx` (SHA-256: `7f6543ce27d6b6d3...`)

---

## 2. Pruebas y Validación de Calidad
- **Cero emojis en botones:** `verify_zero_emojis.cjs` constató 0 botones con emojis tanto en Maestro como en Réplica.
- **Paridad de hashes:** `sync_and_verify_parity.cjs` constató paridad total del 100% byte a byte en todos los archivos.
- **Suite de pruebas de cálculos clínicos y rendimiento:** `test_m1_suite.cjs` ejecutó exitosamente 5/5 suites de prueba:
  1. Verificación de 0 emojis en botones.
  2. Verificación criptográfica SHA-256 de réplica.
  3. Verificación de versión de Service Worker (`ache-swift-v20261028-v122`).
  4. Verificación de cálculos clínicos (IMC 6 categorías, PAM, Shock Index, NEWS2, qSOFA, alerta de alergias cruzadas en 5 familias farmacológicas).
  5. Verificación de búsqueda CIE-10 sub-10ms (tiempos reales entre 1.7ms y 3.0ms en 10,982 registros) e integración CIE-11 OMS.
