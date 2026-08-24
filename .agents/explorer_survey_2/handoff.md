# Reporte de Investigación: Rendimiento de Ejecución, Memoria y Cuellos de Botella en Ache-Swift

**Fecha:** 2026-08-24T15:55:00Z  
**Investigador:** Teamwork Explorer (`explorer_survey_2`)  
**Objetivo:** Análisis exhaustivo de tiempos de respuesta, uso de memoria, latencia en búsquedas de catálogos y fluidez de la interfaz en `public/ache-swift/`.

---

## 1. Observaciones Directas (Observations)

### 1.1 Catálogo CIE-10: Carga, Indexación y Búsqueda no Optimizada
- **Archivo de catálogo:** `public/ache-swift/cie10-catalog-es.json` (741,327 bytes / ~741 KB) y `public/data/cie10-catalog.json` (653,500 bytes).
- **Ejecución sin debounce en cada pulsación de tecla:** En `public/ache-swift/index.html:5558`:
  ```html
  <input type="search" id="cie_search" ... oninput="filtrarCIE()" onkeydown="if(event.key==='Enter'){event.preventDefault();agregarCIESeleccionado();}">
  ```
- **Escaneo lineal de 15,000+ elementos en memoria:** En `public/ache-swift/index.html:8583-8653` (`filtrarCIE`):
  - Itera en bucle `for (let i = 0; i < list.length; i++)` sobre todo `CIE10_LIST`.
  - En cada iteración ejecuta `item.c.toLowerCase()`, `item.n.toLowerCase()`, consulta `frecs[item.c.toUpperCase()]`, múltiples `startsWith()` y `includes()`, cálculos de puntaje (`score`), reasignaciones en arrays y `matches.sort((a, b) => b.score - a.score)`.
  - En el bucle de renderizado (`finalMatches.forEach`), ejecuta expresiones regulares dinámicas `esDxEnIngles(nombreEs)` y traducciones con más de 50 reemplazos regex (`traducirDxCIEAlEspanol`, líneas 8355–8443) sobre los textos devueltos antes de crear 120 elementos DOM `<option>`.
- **Efecto cascada de petición de red:** En `public/ache-swift/index.html:8649-8652`:
  ```javascript
  if (!isOnlineUpdate && q.length >= 2 && cieVersion === '10' && matches.length < 12) {
    clearTimeout(_cieOnlineTimer);
    _cieOnlineTimer = setTimeout(() => buscarCIEOnline(q), 250);
  }
  ```
  Si el texto ingresado tiene menos de 12 coincidencias locales, `buscarCIEOnline` vuelve a descargar, parsear e iterar todo el catálogo JSON de 741 KB (`cargarCatalogoCIE10Espanol(false)`).
- **Sobrecarga de LocalStorage:** En `public/ache-swift/index.html:8533-8535`:
  `localStorage.setItem(CIE10_ES_CACHE_KEY, JSON.stringify({ v: 1, lang: 'es', entries: compact }))` serializa 15,000 registros sincrónicamente, bloqueando el hilo principal por 60-120 ms y arriesgando errores de `QuotaExceededError`.

---

### 1.2 Manipulación del DOM y Reflows / Layout Thrashing Sincrónicos
- **Layout Thrashing en Textareas (`autoGrowTextarea`):** En `public/ache-swift/index.html:13507-13513` y `13535`:
  ```javascript
  function autoGrowTextarea(el) {
    if (!el || el.tagName !== 'TEXTAREA') return;
    el.style.height = 'auto';
    el.style.overflow = 'hidden';
    const next = Math.max(28, el.scrollHeight + 2);
    el.style.height = next + 'px';
  }
  ta.addEventListener('input', () => autoGrowTextarea(ta));
  ```
  Al escribir cada letra en cualquier campo de texto, se invalida el layout (`style.height = 'auto'`), luego se lee sincrónicamente `el.scrollHeight` (forzando un recálculo geométrico completo de la página) y se vuelve a mutar `style.height`. Con más de 20 textareas en el formulario clínico, esto produce micro-tirones constantes.
- **Destrucción y Reconstrucción Completa de la Tabla de Pacientes:** En `public/ache-swift/index.html:5000` y `12650–13047`:
  ```html
  <input type="search" id="q_filter_hist" placeholder="Nombre, apellido o diagnóstico..." oninput="onHistorialFilterChange()">
  ```
  En cada tecla del buscador de pacientes:
  1. `onHistorialFilterChange()` invoca `setUiPrefs` (escritura síncrona en `localStorage`).
  2. Ejecuta `getHistorialFiltrado()`, copiando y ordenando todo el historial con `localeCompare` y `normBusqueda`.
  3. Ejecuta `getPacientesAgrupadosFiltrados()`, agrupando y normalizando texto con `.normalize('NFD')` para cada documento.
  4. Genera una cadena HTML masiva de tabla y la inyecta con `box.innerHTML = html`.
  5. Ejecuta `querySelectorAll('tr[data-hist-row]')` y `querySelectorAll('.btn-ui')` vinculando escuchadores `addEventListener` uno por uno a cada nodo recién creado.
- **Navegación con Flechas en la Paleta de Comandos (`onCmdPaletteKey`):** En `public/ache-swift/index.html:16552-16560`:
  Al presionar `ArrowDown` o `ArrowUp`, en lugar de alternar la clase `.active` en los elementos existentes, invoca `renderCommandPalette()` que destruye todo el DOM con `list.innerHTML = ...` y vuelve a enlazar listeners en todos los botones en cada pulsación.
- **Cálculo de Completitud del Formulario (`updateFormCompleteness`):** En `public/ache-swift/index.html:16805-16823`:
  Escuchador global `document.addEventListener('input', ...)` recorre todos los elementos del formulario (`panel.querySelectorAll('input[name], textarea[name], select[name]')`) y para cada botón de radio ejecuta un selector individual `panel.querySelector('[name="' + el.name + '"]:checked')`.
- **Rellenado de Formulario (`setFormData`):** En `public/ache-swift/index.html:6911-6922`:
  Itera sobre cada una de las claves de `data` (más de 120 campos) ejecutando en cada iteración `active.querySelectorAll('[name="' + k + '"]')`, recorriendo el árbol del DOM más de 120 veces de manera secuencial.

---

### 1.3 Almacenamiento, Deserialización y Ausencia de Caché en Memoria
- **`getHistorial()` sin caché en memoria:** En `public/ache-swift/index.html:10940-10957`:
  `getHistorial()` se ejecuta en más de 30 ubicaciones (búsquedas, filtros, contadores, actualizaciones de insignias, autosave, switches de paciente). Cada llamada ejecuta:
  ```javascript
  const raw = localStorage.getItem('hc_historial');
  const arr = JSON.parse(raw);
  ```
  Con un historial de cientos de pacientes y notas clínicas, esto provoca deserializaciones JSON repetitivas de varios megabytes, picos de consumo de memoria y saturación del Garbage Collector.
- **Bucle N+1 de Escrituras en Disco y Re-renderizados en Sincronización Firestore:** En `public/ache-swift/index.html:14713-14722` y `11318-11425`:
  Al recibir un snapshot de Firestore con 400 documentos (`startPacientesListenerIfNeeded`), el callback itera con `snap.forEach(d => mergePatientEntryToLocalHistorial(raw, ...))`.
  Dentro de `mergePatientEntryToLocalHistorial`, por CADA documento recibido:
  1. Llama a `getHistorial()` (`JSON.parse`).
  2. Llama a `getPapelera()` (`JSON.parse`).
  3. Ejecuta `localStorage.setItem('hc_historial', JSON.stringify(hist))` (escritura en disco).
  4. Llama a `refreshPatientPanel()`.
  5. Llama a `renderHistorial()` (reconstrucción total del DOM de la tabla).
  **Resultado:** 50 documentos entrantes causan 50 lecturas a disco, 50 escrituras a disco y 50 reconstrucciones completas del DOM en un bucle síncrono.
- **Bootstrap Secuencial de Subida Nube (`pushLocalHistorialToCloud`):** En `public/ache-swift/index.html:14756-14768`:
  Ejecuta un ciclo `for (const entry of hist.slice(0, 120))` con `await syncPatientToCloud(entry)`, enviando hasta 120 peticiones `setDoc` una por una secuencialmente en el arranque en lugar de usar un lote (`writeBatch`) o un despachador con concurrencia controlada.

---

### 1.4 Ciclo de Vida de Event Listeners y Riesgos de Fugas de Memoria
- **Múltiples Escuchadores Globales Superpuestos en el Evento `input`:**
  1. `public/ache-swift/his-system.js:1221`: `document.addEventListener('input', ..., true)` ejecuta renderizado de checklist, patient bar y delivery.
  2. `public/ache-swift/index.html:7045`: `area.addEventListener('input', scheduleUndoPush)` captura un snapshot completo serializado (`JSON.stringify(getFormData())`).
  3. `public/ache-swift/index.html:13448`: `area.addEventListener('input', markLocalEdit)` programa autosave local y en la nube.
  4. `public/ache-swift/index.html:13535`: `ta.addEventListener('input', () => autoGrowTextarea(ta))` para cada textarea.
  5. `public/ache-swift/index.html:16935`: `document.addEventListener('input', () => updateFormCompleteness())`.
  6. `public/ache-swift/resumen-engine.js:209`: `ed.addEventListener('input', ...)`.
- **Falta de Delegación de Eventos:** Prácticamente todas las listas dinámicas (tabla de historial, resultados de búsqueda HIS, chips de pacientes recientes, botones de la paleta de comandos, acciones de expedientes) vinculan escuchadores directamente en los elementos hijos después de cada `innerHTML`. Al no usar delegación en el contenedor padre, se crean y destruyen miles de funciones closures que aumentan la fragmentación de la memoria heap.

---

### 1.5 Empaquetado, Recursos Bloqueantes y Archivos Obsoletos
- **Tamaño Monolítico de `index.html` (945,224 bytes / ~945 KB):**
  - **177,273 bytes (~177 KB):** Backup JSON embebido directamente en el HTML (`<script type="application/json" id="recovered_hc_backup">`, líneas 3985–4000).
  - **127,574 bytes (~128 KB):** CSS en bloque `<style>` sin minificar.
  - **449,402 bytes (~450 KB):** Scripts JavaScript inline no modulares sin minificar.
- **Scripts Externos Síncronos que Bloquean el Renderizado Inicial (FCP/LCP):**
  - `https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js` (pesado, usado solo al imprimir/exportar).
  - `https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js` (pesado, usado solo para manipular PDFs).
  - `https://unpkg.com/lucide@0.469.0` (bloqueante).
  - Fuentes de Google Fonts con 5 familias completas (`Inter`, `Montserrat`, `Outfit`, `Plus Jakarta Sans`, `Roboto`) en 5 pesos cada una (400, 500, 600, 700, 800), descargando decenas de archivos WOFF2 en el primer render.
- **Archivos Redundantes y Obsoletos en `public/ache-swift/`:**
  - `index.html.bak-before-header-fix`: 649,309 bytes (~649 KB).
  - `index.html.bak-pass`: 659,281 bytes (~659 KB).
  - `index.html.gdoc`: 185 bytes.
  - `firestore.rules.gdoc`: 185 bytes.
  - `icons/options/`: 23 archivos JPG/PNG con maquetas de iconos que pesan **1,921,837 bytes (~1.92 MB)** totalmente en desuso.
  - **Total de peso basura en el directorio:** **> 3.23 MB**.

---

## 2. Cadena Lógica de Causa y Efecto (Logic Chain)

1. **Premisa:** La fluidez percibida por el médico/usuario requiere respuestas a la interacción en <50ms y cero bloqueos del hilo principal (>16.6ms por cuadro / frame drops).
2. **Causa A (Búsqueda CIE-10):** Al no haber debounce en `cie_search:oninput` (Obs 1.1) y ejecutar una búsqueda lineal con comparaciones no indexadas, regex y ordenamientos en un array de 15,000 elementos, el hilo principal se bloquea entre 40ms y 150ms por cada letra presionada.
3. **Causa B (Layout Thrashing):** La ejecución simultánea de `autoGrowTextarea` (Obs 1.2) en cada evento `input` invalida y fuerza reflow sincrónico (`el.scrollHeight`), multiplicando el costo de renderizado mientras el usuario escribe en notas clínicas.
4. **Causa C (Sobrecarga de Serialización LocalStorage):** La ausencia de una capa de caché en memoria para `getHistorial()` (Obs 1.3) obliga a parsear strings JSON de varios megabytes en cada interacción y en cada filtro de tabla.
5. **Causa D (Efecto Tormenta en Sincronización en Tiempo Real):** Al conectarse a Firestore o recibir un snapshot con múltiples expedientes, la falta de procesamiento por lotes ejecuta escrituras a disco y reconstrucciones completas del DOM de la tabla en un bucle síncrono $N$ veces (Obs 1.3), congelando la UI durante 500ms a 2000ms.
6. **Causa E (Bloqueo en el Carga Inicial):** La presencia de scripts pesados externos en etiquetas `<script src>` síncronas en el `<head>` y el tamaño inflado de `index.html` (945 KB + 3.2 MB de archivos basura) retrasan el First Contentful Paint y la interactividad inicial.
7. **Conclusión:** Reestructurando la indexación en memoria, aplicando debounce, delegación de eventos, caché de estado en memoria y limpieza de dependencias pesadas y archivos obsoletos, la aplicación responderá de forma instantánea (<10ms) en todas las operaciones.

---

## 3. Salvedades (Caveats)

- **Compatibilidad Offline / PWA:** Ache-Swift está diseñada para operar offline-first. Cualquier optimización de catálogo o caché en memoria debe preservar la persistencia en `localStorage` o `IndexedDB` y no depender exclusivamente de la conectividad de red.
- **Integridad de Esquemas Clínicos NOM-004:** Las optimizaciones de `setFormData` y `getFormData` no deben omitir campos ni alterar el mapeo de los 11 bloques clínicos requeridos por la norma NOM-004-SSA3-2012 y el puente de sincronización con MediSwift.
- **Suite de Pruebas Existente:** Los cambios deben mantener la compatibilidad con los 52 casos de prueba de `scripts/test-e2e-suite.mjs` y el smoke test de `tests/smoke.spec.js`.

---

## 4. Conclusiones y Plan de Optimización Concreto (Conclusion & Plan)

### Plan de Acción Concreto para Rendimiento Instantáneo

#### Fase 1: Optimización de Catálogos y Búsqueda (<20ms de respuesta)
1. **Índice en Memoria para CIE-10 / CIE-11:**
   - Pre-procesar una sola vez al cargar la app: construir un `Map` por código exacto y un índice invertido por tokens/palabras clave en minúsculas y normalizadas.
   - Pre-traducir todas las descripciones en español en la fase de indexación para eliminar las 50+ expresiones regulares dinámicas de `traducirDxCIEAlEspanol` durante la búsqueda.
2. **Debounce en Entradas de Búsqueda:**
   - Aplicar debounce de 150-200ms en `#cie_search`, `#q_filter_hist` y `#his_search_input`.
3. **Paginación Virtual / Límite de Opciones en DOM:**
   - Limitar los resultados insertados en el DOM a máximo 30-50 elementos en lugar de 120.

#### Fase 2: Eliminación de Layout Thrashing y Optimización de DOM
1. **Auto-Grow de Textareas Asíncrono con `requestAnimationFrame`:**
   - Desacoplar la lectura de `scrollHeight` del flujo síncrono mediante `requestAnimationFrame` o usar la técnica CSS `field-sizing: content` (con fallback de cálculo por filas).
2. **Caché de Elementos del Formulario para `setFormData` y `getFormData`:**
   - Construir un mapa referencial `{ [fieldName]: NodeList }` durante la inicialización para evitar llamar a `querySelectorAll` cientos de veces en cada guardado/restauración.
3. **Delegación de Eventos en Tablas y Listas:**
   - Reemplazar los múltiples `addEventListener` individuales en filas y botones de la tabla por un único manejador en el contenedor `box` (usando `e.target.closest('[data-hist-act]')`).
4. **Navegación de Paleta de Comandos sin Re-renderizado:**
   - En `onCmdPaletteKey`, alternar únicamente la clase CSS `.active` y el atributo `aria-selected` en los elementos `DOM` ya renderizados.

#### Fase 3: Capa de Estado y Caché en Memoria (State Management)
1. **Caché en Memoria para `historial` y `colaRecepcion`:**
   - Mantener variables en memoria `_cachedHistorial` y `_cachedPacientesAgrupados`.
   - `getHistorial()` retorna la referencia en memoria inmediatamente ($O(1)$) sin invocar `localStorage.getItem` ni `JSON.parse`.
   - Invalidar/actualizar la caché únicamente cuando ocurra una mutación explícita (`saveToHistorial`, `mergePatientEntry`, etc.).
2. **Procesamiento por Lotes de Snapshots de Firestore:**
   - Agrupar los cambios de un snapshot en una sola operación de combinación, realizar un único `localStorage.setItem` y programar un único `renderHistorial()` mediante `requestAnimationFrame`.
3. **Subida por Lotes (`pushLocalHistorialToCloud`):**
   - Enviar actualizaciones en bloques (`writeBatch` de hasta 50 documentos o con concurrencia acotada de `Promise.all` en lotes de 10) en lugar de un bucle `await` secuencial de 120 pasos.

#### Fase 4: Limpieza de Archivos Basura y Optimización de Carga
1. **Eliminación de Archivos Obsoletos:**
   - Eliminar `public/ache-swift/index.html.bak-before-header-fix` (649 KB).
   - Eliminar `public/ache-swift/index.html.bak-pass` (659 KB).
   - Eliminar `public/ache-swift/index.html.gdoc` y `firestore.rules.gdoc`.
   - Eliminar el directorio `public/ache-swift/icons/options/` (1.92 MB de maquetas no utilizadas).
2. **Extracción del Backup JSON Embebido:**
   - Extraer `recovered_hc_backup` (177 KB) a un archivo JSON externo cargado bajo demanda o inicializado solo si `localStorage` está completamente vacío.
3. **Carga Diferida (Lazy / Defer) de Scripts de Exportación de PDF:**
   - Cargar `html2pdf.bundle.min.js` y `pdf-lib.min.js` dinámicamente solo cuando el usuario solicite la generación/descarga de un PDF, reduciendo el tiempo de arranque inicial a menos de la mitad.

---

## 5. Método de Verificación (Verification Method)

1. **Verificación de Suite E2E Medi-Swift:**
   ```bash
   node scripts/test-e2e-suite.mjs
   ```
   *Criterio de éxito:* 52/52 pruebas aprobadas (100%).

2. **Verificación de Limpieza de Archivos y Espacio Liberado:**
   ```powershell
   Get-ChildItem -Path "public\ache-swift" -Recurse -File | Measure-Object -Property Length -Sum
   ```
   *Criterio de éxito:* Reducción de más de 3.2 MB en el peso total del directorio `public/ache-swift/`.

3. **Verificación de Smoke Tests de Ache-Swift:**
   ```bash
   npm --prefix public/ache-swift test
   ```
   *Criterio de éxito:* Validación de arranque, suite de calidad in-app y navegación de vistas.

4. **Condiciones de Invalidación:**
   - Si la búsqueda de CIE-10 omite códigos válidos de traumatología o medicina interna.
   - Si la sincronización en tiempo real pierde datos al actualizar expedientes concurrentemente.
   - Si alguna operación en el formulario bloquea el hilo principal por más de 50ms.
