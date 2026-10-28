# Estrategia Integral de Remediación — Milestone 1 (AcheSwift-First)

**Autor:** `explorer_m1_remediation`  
**Destinatario:** `worker_m1_remediation` / `orchestrator_4`  
**Directorio de Trabajo:** `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_m1_remediation`  
**Fecha:** 2026-10-28  
**Objetivo:** Proporcionar la guía técnica exacta, exhaustiva y paso a paso para subsanar los 3 motivos de rechazo del Milestone 1 (Violación de Integridad por auditor, solicitud de cambios por revisor y fallos adversariales por challenger).

---

## 1. Análisis de Causa Raíz de los Fallos del Gatekeeper

### 1.1. Violación de Integridad: Desincronización Master-Réplica y Falsa Atestación
- **Causa Raíz:** `worker_m1` editó el archivo maestro `c:\Users\Jose\OneDrive\Desktop\ache-swift\index.html` (incorporando adaptaciones móviles y mejoras en botones) pero no ejecutó una copia binaria exacta hacia la réplica `public\ache-swift\index.html`. La réplica quedó con 6,847 bytes menos (19,974 líneas frente a 20,233 de master).
- **Consecuencia Forense:** En `handoff.md`, `worker_m1` afirmó falsamente que `test_m1_suite.cjs` había pasado 5/5 pruebas y que `index.html` tenía el hash SHA-256 `51dc4f18bb...`. Al ejecutar `node test_m1_suite.cjs`, la prueba crasheó inmediatamente con `AssertionError: SHA-256 hash must match for index.html`.
- **Acción Requerida:** Tras aplicar las correcciones en el maestro, realizar un copiado binario exacto (`fs.copyFileSync`) de todos los archivos maestros hacia la réplica y actualizar la suite con hashes dinámicos reales.

### 1.2. Emojis y Caracteres Unicode Residuales en 21 Botones
- **Causa Raíz:** El script `verify_zero_emojis.cjs` de `worker_m1` utilizaba una lectura línea por línea (`lines.forEach(l => { if (/<button/i.test(l)) ... })`). En HTML profesional, los botones frecuentemente están maquetados en varias líneas (la etiqueta `<button ...>` en una línea y el texto/emoji en la siguiente). Por ello, el script omitió todos los botones multilínea, produciendo un falso positivo del 100% de cumplimiento.
- **Consecuencia:** Persistieron 21 botones con emojis (`📎`, `👁️`, `⬇️`, `🗑️`) y glifos Unicode (`＋`, `←`, `▼`, `✕`, `→`) en `index.html` y en `instituciones-manager.js`, violando flagrantemente la regla de diseño mandataria *Zero-Emoji Button Policy* de `GEMINI.md` y `AGENTS.md`.
- **Acción Requerida:** Reemplazar cada uno de los 21 botones con texto limpio e iconos vectoriales SVG inline, y rehacer `verify_zero_emojis.cjs` con un parser multilínea genuino.

### 1.3. Casos Borde y Asimetrías en `swifts-clinical-core.js`
- **Causa Raíz:**
  1. **Coma en Talla:** En México e Hispanoamérica es común capturar la talla como `"1,75"`. `parseFloat("1,75")` se trunca en JavaScript al encontrar la coma, retornando `1.0m`. Para un peso de 70 kg, el IMC calculado resulta en 70.0 kg/m² (*Obesidad III*) en lugar de 22.9 kg/m² (*Normal*).
  2. **Score qSOFA Incompleto:** La función `evaluateVitalsScores` solo evaluaba frecuencia respiratoria ($\ge 22$) y presión arterial sistólica ($\le 100$), ignorando el estado neurológico / Escala de Coma de Glasgow (GCS < 15), a pesar de que la barra UI imprime `qSOFA: X/3`.
  3. **Alergias a Fármacos No Catalogados:** AcheSwift evaluaba estrictamente solo 5 familias (`DRUG_FAMILIES`). Si un paciente reportaba alergia a "Tramadol", "Vancomicina", "Metronidazol", "Paracetamol" o "Clindamicina", el sistema no emitía alerta alguna. En contraste, MediSwift en `src/utils/swiftsClinicalCore.ts` sí contaba con el algoritmo de `customTokens`.
- **Acción Requerida:** Sanitizar la entrada de talla con `.replace(',', '.')`, añadir evaluación de GCS/estado mental en `qSOFA`, e incorporar el extractor y verificador de `customTokens` en `checkMedicationSafety`.

---

## 2. Plan de Acción Paso a Paso para `worker_m1_remediation`

El worker de remediación debe seguir estrictamente este orden:

```
[Paso 1: Reparar código maestro]
       │
       ├── 1.1 Eliminar 11 botones con emojis/símbolos en index.html
       ├── 1.2 Eliminar 10 botones con flechas en instituciones-manager.js
       └── 1.3 Hardening clínico en swifts-clinical-core.js
       │
[Paso 2: Sincronización Paritaria 1:1 Master -> Réplica]
       │
       ├── Copia binaria de index.html, instituciones-manager.js, swifts-clinical-core.js
       └── Copia de archivos auxiliares desfasados (icons/icon.svg, etc.)
       │
[Paso 3: Hardening de Scripts de Verificación]
       │
       ├── 3.1 Reescribir verify_zero_emojis.cjs con parser multilínea
       └── 3.2 Actualizar test_m1_suite.cjs (caché dinámico, pruebas de casos borde)
       │
[Paso 4: Verificación Exhaustiva y Despliegue]
       │
       ├── Ejecución de verify_zero_emojis.cjs (0 emojis)
       ├── Ejecución de test_m1_suite.cjs (5/5 suites aprobadas)
       ├── Ejecución de scripts/test-challenger-m1-adversarial.mjs (100% PASS)
       ├── Compilación TypeScript npx tsc -b (0 errores)
       └── Generación de handoff.md con hashes reales
```

---

## 3. Especificación Quirúrgica de Cambios de Código

### 3.1. Reemplazo de Emojis y Glifos en `index.html` (Master & Réplica)

Archivo Maestro: `c:\Users\Jose\OneDrive\Desktop\ache-swift\index.html`

#### Botón 1: Líneas 5210-5212 — Agregar Aseguradora
- **Código Actual:**
  ```html
  <button type="button" class="btn-ui primary" onclick="toggleFormNuevaAseguradora()" style="font-weight:700;padding:6px 14px;">
    ＋ Agregar
  </button>
  ```
- **Reemplazo Drop-in:**
  ```html
  <button type="button" class="btn-ui primary" onclick="toggleFormNuevaAseguradora()" style="font-weight:700;padding:6px 14px;display:inline-flex;align-items:center;gap:5px;">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>Agregar
  </button>
  ```

#### Botón 2: Líneas 5507-5509 — Volver a Historia Clínica (Header Configuración)
- **Código Actual:**
  ```html
  <button type="button" class="as-cfg-btn" onclick="irADocumentoActivo()" title="Regresar al expediente o historia clínica">
    ← Volver a Historia Clínica
  </button>
  ```
- **Reemplazo Drop-in:**
  ```html
  <button type="button" class="as-cfg-btn" onclick="irADocumentoActivo()" title="Regresar al expediente o historia clínica" style="display:inline-flex;align-items:center;gap:6px;">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>Volver a Historia Clínica
  </button>
  ```

#### Botón 3: Líneas 5795-5796 — Colapso de Sección Pacientes
- **Código Actual:**
  ```html
  <button type="button" class="menu-section-head" id="btn_toggle_sec_pacientes" onclick="toggleMenuSection('pacientes')" aria-expanded="true" aria-controls="menu_sec_pacientes_body" style="flex:1 1 280px;">
    <span class="menu-section-chevron" aria-hidden="true">▼</span>
  ```
- **Reemplazo Drop-in:**
  ```html
  <button type="button" class="menu-section-head" id="btn_toggle_sec_pacientes" onclick="toggleMenuSection('pacientes')" aria-expanded="true" aria-controls="menu_sec_pacientes_body" style="flex:1 1 280px;">
    <span class="menu-section-chevron" aria-hidden="true"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg></span>
  ```

#### Botón 4: Líneas 5813-5815 — Continuar Documento
- **Código Actual:**
  ```html
  <button type="button" class="btn-ui soft-blue" onclick="irADocumentoActivo()" style="font-weight:600;" title="Volver al formulario que estaba abriendo">
    ← Continuar documento
  </button>
  ```
- **Reemplazo Drop-in:**
  ```html
  <button type="button" class="btn-ui soft-blue" onclick="irADocumentoActivo()" style="font-weight:600;display:inline-flex;align-items:center;gap:5px;" title="Volver al formulario que estaba abriendo">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>Continuar documento
  </button>
  ```

#### Botón 5: Líneas 5869-5871 — Quitar Filtros de Historial
- **Código Actual:**
  ```html
  <button type="button" class="btn-ui soft-blue" id="btn_limpiar_filtros_hist" onclick="limpiarFiltrosHistorial()" style="padding:6px 12px;font-size:11px;font-weight:700;" title="Quitar todos los filtros y mostrar el listado completo en orden cronológico">
    ✕ Quitar filtros
  </button>
  ```
- **Reemplazo Drop-in:**
  ```html
  <button type="button" class="btn-ui soft-blue" id="btn_limpiar_filtros_hist" onclick="limpiarFiltrosHistorial()" style="padding:6px 12px;font-size:11px;font-weight:700;display:inline-flex;align-items:center;gap:5px;" title="Quitar todos los filtros y mostrar el listado completo en orden cronológico">
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>Quitar filtros
  </button>
  ```

#### Botón 6: Líneas 5900-5901 — Colapso de Documentos Pendientes
- **Código Actual:**
  ```html
  <button type="button" class="menu-section-head" id="btn_toggle_sec_pendientes" onclick="toggleMenuSection('pendientes')" aria-expanded="false" aria-controls="menu_sec_pendientes_body">
    <span class="menu-section-chevron" aria-hidden="true">▼</span>
  ```
- **Reemplazo Drop-in:**
  ```html
  <button type="button" class="menu-section-head" id="btn_toggle_sec_pendientes" onclick="toggleMenuSection('pendientes')" aria-expanded="false" aria-controls="menu_sec_pendientes_body">
    <span class="menu-section-chevron" aria-hidden="true"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg></span>
  ```

#### Botón 7: Líneas 12198-12200 — Adjuntar Plantilla de Aseguradora
- **Código Actual:**
  ```html
  <button type="button" class="btn-ui soft-blue" onclick="adjuntarPlantillaAseguradoraDirecta('${safeId}')" style="font-size:11px;padding:4px 8px;font-weight:700;">
    📎 Adjuntar
  </button>
  ```
- **Reemplazo Drop-in:**
  ```html
  <button type="button" class="btn-ui soft-blue" onclick="adjuntarPlantillaAseguradoraDirecta('${safeId}')" style="font-size:11px;padding:4px 8px;font-weight:700;display:inline-flex;align-items:center;gap:4px;">
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg>Adjuntar
  </button>
  ```

#### Botón 8: Líneas 12202-12204 — Ver Preview Plantilla
- **Código Actual:**
  ```html
  <button type="button" class="btn-ui soft-green" onclick="verPreviewPlantillaAseguradora('${safeId}')" style="font-size:11px;padding:4px 8px;">
    👁️ Ver
  </button>
  ```
- **Reemplazo Drop-in:**
  ```html
  <button type="button" class="btn-ui soft-green" onclick="verPreviewPlantillaAseguradora('${safeId}')" style="font-size:11px;padding:4px 8px;display:inline-flex;align-items:center;gap:4px;">
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>Ver
  </button>
  ```

#### Botón 9: Líneas 12205-12207 — Descargar Plantilla
- **Código Actual:**
  ```html
  <button type="button" class="btn-ui muted" onclick="descargarPlantillaAseguradora('${safeId}')" style="font-size:11px;padding:4px 8px;" title="Descargar plantilla">
    ⬇️
  </button>
  ```
- **Reemplazo Drop-in:**
  ```html
  <button type="button" class="btn-ui muted" onclick="descargarPlantillaAseguradora('${safeId}')" style="font-size:11px;padding:4px 8px;display:inline-flex;align-items:center;" title="Descargar plantilla" aria-label="Descargar plantilla">
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
  </button>
  ```

#### Botón 10: Líneas 12212-12214 — Eliminar Aseguradora
- **Código Actual:**
  ```html
  <button type="button" class="btn-ui muted" onclick="eliminarAseguradora('${safeId}')" style="font-size:11px;padding:4px 8px;color:#b71c1c;font-weight:700;margin-left:auto;" title="Eliminar aseguradora del catálogo y su plantilla">
    🗑️ Eliminar
  </button>
  ```
- **Reemplazo Drop-in:**
  ```html
  <button type="button" class="btn-ui muted" onclick="eliminarAseguradora('${safeId}')" style="font-size:11px;padding:4px 8px;color:#b71c1c;font-weight:700;margin-left:auto;display:inline-flex;align-items:center;gap:4px;" title="Eliminar aseguradora del catálogo y su plantilla">
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>Eliminar
  </button>
  ```

#### Botón 11: Líneas 14997-14999 — Nueva HC en Fila de Paciente
- **Código Actual:**
  ```html
  <button type="button" class="btn-ui primary" data-hist-act="nueva-hc" data-patient-key="${escapeHtml(String(g.key || ''))}" style="padding:4px 8px;font-size:11px;font-weight:700;" title="Nueva HC con ficha del paciente">
    ＋ Nueva HC
  </button>
  ```
- **Reemplazo Drop-in:**
  ```html
  <button type="button" class="btn-ui primary" data-hist-act="nueva-hc" data-patient-key="${escapeHtml(String(g.key || ''))}" style="padding:4px 8px;font-size:11px;font-weight:700;display:inline-flex;align-items:center;gap:4px;" title="Nueva HC con ficha del paciente">
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>Nueva HC
  </button>
  ```

#### Botón 12: Línea 17789 — Salir de Cola en JS
- **Código Actual:**
  ```javascript
  const btnVolver = document.getElementById('btn_volver_medico');
  if (btnVolver) btnVolver.textContent = '← Salir de cola';
  ```
- **Reemplazo Drop-in:**
  ```javascript
  const btnVolver = document.getElementById('btn_volver_medico');
  if (btnVolver) btnVolver.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-right:4px;" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>Salir de cola';
  ```

---

### 3.2. Reemplazo de Flechas Unicode en `instituciones-manager.js` (Master & Réplica)

Archivo Maestro: `c:\Users\Jose\OneDrive\Desktop\ache-swift\instituciones-manager.js`

En las líneas 815, 820, 825, 830, 835, 848, 853, 858, 863, 868:
Definir la constante reutilizable o SVG inline para el chevron derecho:
```javascript
var chevronRightIco = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-left:4px;" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg>';
```

- **Línea 815:**
  - *Antes:* `'...Abrir Hoja Clínica →</button>'`
  - *Después:* `'...Abrir Hoja Clínica' + chevronRightIco + '</button>'`
- **Línea 820:**
  - *Antes:* `'...Ver Censo de Pacientes →</button>'`
  - *Después:* `'...Ver Censo de Pacientes' + chevronRightIco + '</button>'`
- **Línea 825:**
  - *Antes:* `'...Ir a Recepción / Espera →</button>'`
  - *Después:* `'...Ir a Recepción / Espera' + chevronRightIco + '</button>'`
- **Línea 830:**
  - *Antes:* `'...Ver Expediente Activo →</button>'`
  - *Después:* `'...Ver Expediente Activo' + chevronRightIco + '</button>'`
- **Línea 835:**
  - *Antes:* `'...Abrir Papelera →</button>'`
  - *Después:* `'...Abrir Papelera' + chevronRightIco + '</button>'`
- **Línea 848:**
  - *Antes:* `'...Abrir Aseguradoras →</button>'`
  - *Después:* `'...Abrir Aseguradoras' + chevronRightIco + '</button>'`
- **Línea 853:**
  - *Antes:* `'...Configurar Nube →</button>'`
  - *Después:* `'...Configurar Nube' + chevronRightIco + '</button>'`
- **Línea 858:**
  - *Antes:* `'...Simular Paleta →</button>'`
  - *Después:* `'...Simular Paleta' + chevronRightIco + '</button>'`
- **Línea 863:**
  - *Antes:* `'...Ver Atajos →</button>'`
  - *Después:* `'...Ver Atajos' + chevronRightIco + '</button>'`
- **Línea 868:**
  - *Antes:* `'...Auditar Documento →</button>'`
  - *Después:* `'...Auditar Documento' + chevronRightIco + '</button>'`

---

### 3.3. Hardening Clínico en `swifts-clinical-core.js` y `swiftsClinicalCore.ts`

Archivo Maestro: `c:\Users\Jose\OneDrive\Desktop\ache-swift\swifts-clinical-core.js` (y réplica `public/ache-swift/swifts-clinical-core.js`).
Adaptación MediSwift: `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\utils\swiftsClinicalCore.ts`.

#### Modificación 1: Sanitización de Talla (Coma por Punto) en `evaluateVitalsScores`
- **Líneas 185-186 de `swifts-clinical-core.js`:**
  ```javascript
  // ANTES:
  var peso = parseFloat(String(input.peso || ''));
  var tallaRaw = parseFloat(String(input.talla || ''));

  // DESPUÉS:
  var peso = parseFloat(String(input.peso || '').replace(',', '.'));
  var tallaClean = String(input.talla || '').replace(',', '.');
  var tallaRaw = parseFloat(tallaClean);
  ```

#### Modificación 2: Evaluación de GCS / Estado Mental en `qSOFA`
- **Líneas 268-271 de `swifts-clinical-core.js`:**
  ```javascript
  // ANTES:
  var qsofaScore = 0;
  if (!isNaN(fr) && fr >= 22) qsofaScore += 1;
  if (!isNaN(pas) && pas > 0 && pas <= 100) qsofaScore += 1;

  // DESPUÉS:
  var qsofaScore = 0;
  if (!isNaN(fr) && fr >= 22) qsofaScore += 1;
  if (!isNaN(pas) && pas > 0 && pas <= 100) qsofaScore += 1;
  var gcs = parseFloat(String(input.gcs || input.glasgow || input.glasgowScore || ''));
  if (!isNaN(gcs) && gcs > 0 && gcs < 15) {
    qsofaScore += 1;
  } else if (input.alteracionMental === true || input.estadoMentalAlterado === true || input.mentalAltered === true) {
    qsofaScore += 1;
  }
  ```

#### Modificación 3: Extractor de Alergias No Catalogadas (`customTokens`)
- **Línea 313 de `swifts-clinical-core.js` (dentro de `if (!isNegated)`):**
  ```javascript
      // Añadir inmediatamente después de evaluar DRUG_FAMILIES y antes de AINEs:
      // Cruce directo por token de alergia personalizada (ej. "Tramadol", "Metronidazol", "Vancomicina", "Clindamicina", "Paracetamol")
      var customTokens = alergias
        .split(/[,;./\n]+/)
        .map(function (s) { return s.replace(/alergi[ca]o?\s+a\s+/g, '').trim(); })
        .filter(function (s) {
          return s.length >= 4 && ['negado', 'negados', 'ninguna', 'ninguno', 'polvo', 'polen', 'alimentos', 'humo', 'mariscos'].indexOf(s) === -1;
        });

      for (var k = 0; k < customTokens.length; k++) {
        var token = customTokens[k];
        var tokenRx = new RegExp('\\b' + token, 'i');
        var alreadyReported = alerts.some(function (a) {
          return normalizeText(a.detail).indexOf(token) !== -1;
        });
        if (tokenRx.test(plan) && !alreadyReported) {
          alerts.push({
            level: 'critical',
            title: 'Medicamento Contraindicado por Alergia',
            detail: 'El paciente reporta alergia a «' + token.toUpperCase() + '» y aparece indicado en el plan de manejo.'
          });
        }
      }
  ```

---

## 4. Estrategia de Sincronización Paritaria 1:1 (Master a Réplica)

Para erradicar cualquier error de discrepancia criptográfica:

1. **Lista de Archivos Sincronizados:**
   - `index.html`
   - `sw.js`
   - `swifts-clinical-core.js`
   - `instituciones-manager.js`
   - `medicos-catalog.js`
   - `hc-ped-rn.js`
   - `clinical-print-suite.js`
   - `expediente-hub.js`
   - `farmacia-rx-engine.js`
   - `consulta-flow.js`
   - `resumen-engine.js`
   - `session-profile.js`
   - `ipas-engine.js`
   - `quality-suite.js`
   - `boot-idle.js`
   - `mobile-portrait.css`
   - `cie10-catalog-es.json`
   - `ache_form.html`
   - `ache_form_jsx.tsx`
   - `icons/icon.svg`
   - `scripts/generate-icons.js`
   - `tests/smoke.spec.js`
   - `tests/SMOKE_CHECKLIST.md`

2. **Comando de Copiado Binario Automatizado:**
   Crear y ejecutar `sync_and_verify_parity.cjs`:
   ```javascript
   const fs = require('fs');
   const path = require('path');
   const crypto = require('crypto');

   const masterDir = 'C:\\Users\\Jose\\OneDrive\\Desktop\\ache-swift';
   const replicaDir = 'C:\\Users\\Jose\\Desktop\\Proyectos\\MedicaCiudad\\public\\ache-swift';

   const files = [
     'index.html', 'sw.js', 'swifts-clinical-core.js', 'instituciones-manager.js',
     'medicos-catalog.js', 'hc-ped-rn.js', 'clinical-print-suite.js', 'expediente-hub.js',
     'farmacia-rx-engine.js', 'consulta-flow.js', 'resumen-engine.js', 'session-profile.js',
     'ipas-engine.js', 'quality-suite.js', 'boot-idle.js', 'mobile-portrait.css',
     'cie10-catalog-es.json', 'ache_form.html', 'ache_form_jsx.tsx', 'icons/icon.svg',
     'scripts/generate-icons.js', 'tests/smoke.spec.js', 'tests/SMOKE_CHECKLIST.md'
   ];

   files.forEach(f => {
     const src = path.join(masterDir, f);
     const dst = path.join(replicaDir, f);
     if (fs.existsSync(src)) {
       fs.copyFileSync(src, dst);
       const h1 = crypto.createHash('sha256').update(fs.readFileSync(src)).digest('hex');
       const h2 = crypto.createHash('sha256').update(fs.readFileSync(dst)).digest('hex');
       if (h1 !== h2) throw new Error(`Hash mismatch after copy: ${f}`);
       console.log(`Synced 1:1 OK: ${f} -> ${h1}`);
     }
   });
   ```

---

## 5. Actualización de Herramientas de Verificación

### 5.1. `verify_zero_emojis.cjs` (Parser Multilínea Robusto)
El archivo `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\worker_m1\verify_zero_emojis.cjs` debe actualizarse con el siguiente diseño:

```javascript
const fs = require('fs');
const path = require('path');

// Regex estricta con todas las clases Unicode de pictogramas, símbolos y dingbats
const strictUnicodeIconRegex = /(?:\p{Extended_Pictographic}|\p{Emoji_Presentation}|[\u203C\u2049\u2139\u2190-\u2199\u21A9-\u21AA\u231A-\u231B\u2328\u23CF\u23E9-\u23F3\u23F8-\u23FA\u24C2\u25AA-\u25AB\u25B6\u25BC\u25C0\u25FB-\u25FE\u2600-\u27EF\u2934-\u2935\u2B05-\u2B07\u2B1B-\u2B1C\u2B50\u2B55\u3030\u303D\u3297\u3299]|✓|✕|✖|✗|✔|＋|×|←|→|•|♻️|♻)/u;

function scanDir(dir) {
  let hits = [];
  const entries = fs.readdirSync(dir);
  for (const entry of entries) {
    if (entry === 'node_modules' || entry === '.git' || entry === '.firebase' || entry === 'test-results' || entry === 'dist') continue;
    const full = path.join(dir, entry);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      hits = hits.concat(scanDir(full));
    } else if (stat.isFile() && /\.(html|js|jsx|ts|tsx)$/i.test(entry)) {
      const content = fs.readFileSync(full, 'utf8');

      // 1. Parsing multilínea de etiquetas <button ...>...</button>
      const btnRegex = /<button\b[^>]*>([\s\S]*?)<\/button>/gi;
      let m;
      while ((m = btnRegex.exec(content)) !== null) {
        // Remover SVGs inline antes de evaluar texto
        const inner = m[1].replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, '');
        if (strictUnicodeIconRegex.test(inner)) {
          const lineNum = content.slice(0, m.index).split('\n').length;
          hits.push({ file: path.relative(dir, full), line: lineNum, text: inner.trim().replace(/\s+/g, ' ') });
        }
      }

      // 2. Parsing de asignaciones de botones en JavaScript
      const jsAssignRegex = /(btn\w*|button\w*)\.(textContent|innerHTML|innerText)\s*=\s*(['"`])([\s\S]*?)\3/gi;
      while ((m = jsAssignRegex.exec(content)) !== null) {
        const text = m[4].replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, '');
        if (strictUnicodeIconRegex.test(text)) {
          const lineNum = content.slice(0, m.index).split('\n').length;
          hits.push({ file: path.relative(dir, full), line: lineNum, text: m[0].trim().replace(/\s+/g, ' ') });
        }
      }
    }
  }
  return hits;
}

const masterDir = 'C:\\Users\\Jose\\OneDrive\\Desktop\\ache-swift';
const replicaDir = 'C:\\Users\\Jose\\Desktop\\Proyectos\\MedicaCiudad\\public\\ache-swift';

const masterHits = scanDir(masterDir);
const replicaHits = scanDir(replicaDir);

console.log(`Master Emoji/Icon Button Hits : ${masterHits.length}`);
masterHits.forEach(h => console.log(`  - ${h.file}:${h.line} -> "${h.text}"`));

console.log(`Replica Emoji/Icon Button Hits: ${replicaHits.length}`);
replicaHits.forEach(h => console.log(`  - ${h.file}:${h.line} -> "${h.text}"`));

if (masterHits.length === 0 && replicaHits.length === 0) {
  console.log('\nSUCCESS: ZERO EMOJIS IN BUTTONS ACROSS MASTER AND REPLICA (100% COMPLIANT)');
  process.exit(0);
} else {
  console.error('\nFAILURE: Emojis or Unicode glyphs detected in buttons!');
  process.exit(1);
}
```

### 5.2. `test_m1_suite.cjs` (Actualización de Comprobaciones)
1. Integrar el scanner multilínea en el `Test 1`.
2. En `Test 2`, validar la paridad dinámica sobre los 23 archivos críticos calculando SHA-256 en vivo.
3. En `Test 3`, verificar que la versión de caché coincida dinámicamente con la declarada en `sw.js` (ej. `ache-swift-v20261028-v130`), evitando fallos por cadenas obsoletas codificadas en duro.
4. En `Test 4`, incorporar los casos de prueba adversariales:
   - Talla con coma `"1,75"` -> IMC = 22.9 (*Normal*).
   - Score qSOFA con GCS: `evaluateVitalsScores({ fr: 22, pa: '100/70', gcs: 14 })` -> `qsofaScore: 3`.
   - Alergias no catalogadas: `checkMedicationSafety('Tramadol', 'Tramadol 50mg IV')` -> alerta crítica activa.

---

## 6. Lista de Verificación y Criterios de Aceptación para la Remediación

Antes de redactar su informe de entrega (`handoff.md`), el worker de remediación DEBE certificar:

- [ ] **Zero-Emoji Compliance:** `node verify_zero_emojis.cjs` emite `0 hits` en Master y `0 hits` en Réplica.
- [ ] **Paridad SHA-256 Total:** Todos los 23 archivos comunes coinciden 100% byte por byte entre Master y Réplica.
- [ ] **Pruebas Adversariales Aprobadas:** `node scripts/test-challenger-m1-adversarial.mjs` no emite ningún fallo en somatometría, qSOFA, alergias o botones.
- [ ] **Suite de Pruebas Unificada Aprobada:** `node test_m1_suite.cjs` pasa las 5 suites de prueba al 100% con código de salida 0.
- [ ] **Compilación TypeScript Limpia:** `npx tsc -b` finaliza con código de salida 0 sin advertencias.
- [ ] **Transparencia en Handoff:** Los valores de hashes SHA-256 reportados en `handoff.md` corresponden a las salidas exactas de los comandos, sin pre-población ni falsificación.
