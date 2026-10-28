# Reporte Integral de Auditoría Técnica: Motores de Impresión Clínica y Cumplimiento NOM-004 / NOM-024

**Investigador:** `explorer_survey_print_nom004`  
**Fecha:** 28 de Octubre de 2026  
**Repositorios analizados:**  
1. `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\` (MediSwift HIS / React + Vite + TypeScript)  
2. `c:\Users\Jose\OneDrive\Desktop\ache-swift\` (AcheSwift EMR Standalone / HTML5 + Vanilla JS) y su réplica en `public/ache-swift/`

---

## 1. Resumen Ejecutivo

Se realizó una investigación exhaustiva, minuciosa y comparativa de los motores de generación de formatos médicos impresos, estilos visuales en hoja blanca (`LetterSheetCanvas`), reglas CSS de paginación (`@media print`), políticas institucionales de marca (Zero-Box Policy), normativa de expediente clínico mexicano (NOM-004-SSA3-2012 y NOM-024-SSA3-2012) y cumplimiento estricto de la política de controles interactivos (Zero-Emoji en botones).

### Principales Hallazgos:
1. **Motores de Impresión Activos:** Existen 12 generadores de impresión especializados en MediSwift y 5 subsistemas en AcheSwift. MediSwift cuenta con `printNativeAcheSwiftSheet` (clonación y sanitización en vivo del DOM del lienzo `.as-doc`), además de generadores estáticos dedicados para Historia Clínica General (`printAcheSwiftHc.ts`), Nota de Evolución (`printAcheSwiftEvol.ts`), Pediatría (`printAcheSwiftHcPed.ts`), Recién Nacido (`printAcheSwiftHcRn.ts`), Interconsulta (`printAcheSwiftInterconsulta.ts`), Laboratorio paramétrico (`printLaboratorioResult.ts`), Interpretación de Imagenología (`printInterpretacionImagenologia.ts`), y plantillas universales (`printOfficialClinical.ts`).
2. **Deficiencias Críticas de Paginación (`@media print`):** Mientras que AcheSwift standalone (`index.html`) implementó salvaguardas de salto de página (`break-after: avoid;` en `.sec`, `break-inside: avoid;` en `.field` y `.firma-box`), los generadores dedicados de MediSwift (`printAcheSwiftHc.ts`, `printAcheSwiftEvol.ts`, `printAcheSwiftHcPed.ts`, `printAcheSwiftHcRn.ts`, `printAcheSwiftInterconsulta.ts`, `printOfficialClinical.ts`) **carecen de reglas de prevención de corte y orfandad de encabezados**. Esto genera que títulos de sección queden huérfanos al final de página y que cuadros de firma o tablas de signos se dividan horizontalmente al imprimir o generar PDF.
3. **Cumplimiento NOM-004 / NOM-024:**
   - **CLUES:** Presente en `printConfig.ts` (`buildConfigurableHeaderHtml` y `buildConfigurableFooterHtml`) y en `printAcheSwiftEvol.ts`. Sin embargo, **está ausente** en el encabezado y en la Sección 14 de `printAcheSwiftHc.ts`, así como en `Section14Firma.tsx` y `printInsuranceSheet.ts`.
   - **Firma y Cédula:** `printAcheSwiftHc.ts` incluye línea de firma física y cédula. Por el contrario, `printAcheSwiftEvol.ts`, `printAcheSwiftHcPed.ts`, `printAcheSwiftHcRn.ts` y `printAcheSwiftInterconsulta.ts` renderizan nombre y cédula en texto plano **sin línea ni espacio para firma autógrafa física**.
   - **Auditoría e Inmutabilidad:** Se cuenta con el temporizador reglamentario de 15 minutos (NOM-004) en `clinical-print-suite.js` y `print.ts`, además del sello criptográfico simulado NOM-024 con QR de validación en `buildConfigurableFooterHtml`.
4. **Zero-Box Policy (Membrete Institucional):** Los logotipos institucionales cumplen la política de no llevar tarjetas, píldoras o cajas blancas artificiales (`background: transparent; object-fit: contain;`).
5. **Infracciones de Política Zero-Emoji:** Se detectaron múltiples violaciones con emojis Unicode embebidos en botones y controles dinámicos en `src/utils/print.ts` (`🔒`, `✏️`, `💾`, `✕`), `ClinicalEditorToolbar.tsx` (`⬆`, `⬇`, `↺`, `↻`), `LetterSheetCanvas.tsx` (`📄`, `📱`), y en AcheSwift standalone (`index.html`: `⚡`, `📋`, `📌`, `✓`, `✕`, `☰`).

---

## 2. Catálogo Exhaustivo de Generadores de Impresión

### 2.1 Repositorio MediSwift (`c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\`)

| Archivo | Función / Export | Tipo de Salida | Propósito y Formatos Manejados |
| :--- | :--- | :--- | :--- |
| `src/utils/printAcheSwiftHc.ts` | `printNativeAcheSwiftSheet`<br>`printAcheSwiftHistoriaClinica` | Ventana emergente / Iframe | **Modo 1:** Clona el lienzo `.as-doc` en pantalla, sanitiza controles interactivos (quita buscadores CIE, botones, convierte `<select>` a texto plano) y abre diálogo.<br>**Modo 2:** Genera de cero las 14 secciones completas de la Historia Clínica Adulto con estilos nativos AcheSwift. |
| `src/utils/printAcheSwiftEvol.ts` | `printAcheSwiftNotaEvolucion` | Ventana emergente | Nota de Evolución oficial: Identificación, Signos Vitales, Cuadro clínico, Laboratorios, Diagnóstico, Plan, Pronóstico y Médico Tratante. |
| `src/utils/printAcheSwiftHcPed.ts` | `printAcheSwiftHcPed` | Ventana emergente | Historia Clínica Pediátrica completa: Ficha, Tutor responsable, Motivo, Padecimiento, Perinatales, Alimentación/Hitos, Vacunas, AHF, APP, Somatometría/Percentiles, Diagnósticos, Plan y Firma. |
| `src/utils/printAcheSwiftHcRn.ts` | `printAcheSwiftHcRn` | Ventana emergente | Historia Clínica y Atención de Recién Nacido (NOM-007): APGAR 1/5 min, Silverman-Anderson, Somatometría neonatal, Tamiz metabólico/auditivo/cardiaco, Exploración y Plan. |
| `src/utils/printAcheSwiftInterconsulta.ts` | `printAcheSwiftNotaInterconsulta` | Ventana emergente | Solicitud y Nota Formal de Interconsulta: Servicio consultado, Resumen clínico, Nivel de urgencia/programada, Médico solicitante y bloque de recepción/programación. |
| `src/utils/printOfficialClinical.ts` | `printOfficialByEventType`<br>`printOfficialByTemplateId`<br>`printAcheMirror` | Ventana emergente | Despachador universal clínico por tipo de evento o plantilla. Maneja: `sol_lab`, `sol_imagen`, `sol_indicaciones`, `sol_interconsulta`, `sol_consentimiento`, `sol_enfermeria`, `nota_hc`, `nota_hc_ped`, `nota_hc_rn`, `nota_evolucion`, `nota_ingreso`, `nota_egreso`, `nota_triage`, `nota_quirurgica`, `nota_receta`, `nota_resumen`. |
| `src/utils/printDocumentPopup.ts` | `openPrintableClinicalPopup` | Ventana emergente / Iframe | Visor emergente para documentos generales con bitácora de auditoría (revisiones/huella), addendums, sello NOM-024 y membrete configurable. |
| `src/utils/printLaboratorioResult.ts` | `printLaboratorioResult` | Ventana emergente | Reporte analítico de Laboratorio Clínico con tabla paramétrica de resultados, valores de referencia, unidades, banderas de alerta fuera de rango y firmas duales (QFB + Médico). |
| `src/utils/printInterpretacionImagenologia.ts` | `printInterpretacionImagenologia` | Ventana emergente | Reporte oficial de Imagenología y Gabinete con técnica, hallazgos radiológicos, conclusión diagnóstica, categorización BI-RADS (si aplica) y firma de radiólogo. |
| `src/utils/printInsuranceSheet.ts` | `printMappedInsuranceSheet` | Iframe oculto | Impresión de campos dinámicamente mapeados para aseguradoras. |
| `src/utils/print.ts` | Múltiples funciones `print*` | Ventana / Iframe | Generadores legados: Triage, Hoja de Enfermería, Indicaciones, Consentimiento, Receta médica, Resumen de derechohabiencia, Estados de cuenta y Recibos. |
| `src/utils/printWindowHelper.ts` | `openHtmlInPrintWindow`<br>`printViaHiddenIframe` | Infraestructura | Gestor de cascada de impresión (Popup estándar $\rightarrow$ Pestaña completa $\rightarrow$ Iframe oculto) para evasión de bloqueadores de popups y sandboxing PWA. |
| `src/utils/clinicalPdfEngine.ts` | `ClinicalPdfEngine.generateExpedientePdf` | Vectorial `pdf-lib` | Generación directa en memoria de archivo binario PDF del expediente clínico completo bajo NOM-004. |
| `src/services/PdfExportService.ts` | `PdfExportService.generateAndOpenPdf` | AcroForm `pdf-lib` | Inyección de datos clínicos sobre plantillas oficiales PDF de aseguradoras (Quálitas, Chubb) y estampado de firma digital/táctil. |

### 2.2 Repositorio AcheSwift Standalone (`c:\Users\Jose\OneDrive\Desktop\ache-swift\`)

| Archivo | Componente / Función | Propósito y Comportamiento |
| :--- | :--- | :--- |
| `clinical-print-suite.js` | `AchePrintLab`<br>`AchePrintImaging`<br>`AchePrintSolicitudLab`<br>`AchePrintSolicitudImagen`<br>`buildPrintToolbarHtml` | Suite modular de impresión con barra superior oscura de control, temporizador interactivo NOM-004 de 15 minutos, edición en vivo en la vista previa y guardado bidireccional. |
| `index.html` | `vistaPreviaHC(opts)` | Motor central de vista previa: clona el panel de documento activo (`#doc_hc`, `#doc_evol`, `#doc_inter`, `#doc_receta`, `#doc_hc_ped`, `#doc_hc_rn`), poda elementos de edición (`#cie_search`, botones) e inyecta barra de herramientas y estilos print. |
| `index.html` | `imprimirPreviewInforme()` | Imprime el reporte prellenado de aseguradora. |
| `hc-ped-rn.js` | `AchePedRN.ensurePanels()` | Inyecta en el DOM de `#print-area` las estructuras completas de Historia Clínica Pediátrica (`#doc_hc_ped`) y Recién Nacido (`#doc_hc_rn`). |
| `expediente-hub.js` | `printDoc(id)` | Despacha la impresión de notas y documentos históricos desde el hub del paciente. |
| `resumen-engine.js` | `vistaPreviaResumenDesdeEditor()` | Genera la vista de impresión del resumen clínico de derechohabiencia. |

---

## 3. Inspección de Diseño, Lienzo y Reglas CSS de Impresión

### 3.1 Lienzo Carta `LetterSheetCanvas.tsx`
- **Dimensiones:** Simula en pantalla una hoja de papel bond blanco tamaño Carta (8.5" $\times$ 11", equivalente a 816px $\times$ 1056px a 96 DPI).
- **Márgenes configurables:**
  - `compacto`: `p-2 sm:p-4 md:p-5` (~8mm – 12mm de margen físico).
  - `normal`: `p-3 sm:p-5 md:p-8` (~12mm – 20mm de margen físico).
  - `amplio`: `p-4 sm:p-8 md:p-11` (~15mm – 25mm de margen físico).
- **Adaptabilidad táctil:** Detecta dispositivos móviles y tablets en orientación vertical activando `hc-touch-adaptive` para facilitar la escritura con el teclado en pantalla sin alterar la proporción de impresión.

### 3.2 Reglas `@page` y Dimensiones Físicas
- En `printAcheSwiftHc.ts`:
  ```css
  @page {
    size: letter portrait;
    margin: 10mm 12mm 12mm 12mm;
  }
  ```
  En la vista previa clonada:
  ```css
  @page {
    size: letter portrait;
    margin: ${b.isCompact ? '6mm 8mm' : '8mm 10mm 10mm 10mm'};
  }
  ```
- En `printOfficialClinical.ts`:
  ```css
  @page { margin: 1.1cm; size: letter; }
  ```
- En `printLaboratorioResult.ts`:
  ```css
  @page { size: letter portrait; margin: 12mm 14mm 14mm 14mm; }
  ```
- En `clinicalPdfEngine.ts`:
  ```typescript
  // Línea 65:
  let page = pdfDoc.addPage([595.28, 841.89]); // A4 (595.28 x 841.89 pt)
  ```
  > **Discrepancia Crítica:** `clinicalPdfEngine.ts` genera hojas en formato europeo **A4** (595.28 $\times$ 841.89 pt), en lugar del estándar mexicano **Carta / Letter** (612 $\times$ 792 pt). Esto provoca márgenes desproporcionados y compresión lateral al imprimirse en impresoras de oficina en México.

### 3.3 Auditoría de Saltos de Página y Paginación (Page Breaking)

#### En AcheSwift Standalone (`index.html`):
AcheSwift cuenta con reglas preventivas en líneas 17268–17269 y 17292:
```css
.sec { break-after: avoid; page-break-after: avoid; }
.field, .firma-box, .header { break-inside: avoid; page-break-inside: avoid; }
```

#### En MediSwift (`src/utils/printAcheSwift*.ts`):
Se detectó una **omisión sistemática** de reglas de salto de página en los archivos de MediSwift:
1. **Orfandad de Encabezados:** En `printAcheSwiftHc.ts`, `printAcheSwiftEvol.ts`, `printAcheSwiftHcPed.ts`, `printAcheSwiftHcRn.ts`, `printAcheSwiftInterconsulta.ts` y `printOfficialClinical.ts`, las clases `.sec`, `.sub`, `.as-sec`, `.as-sub`, `.as-block-label` y `.ne-block-label` **no tienen** `break-after: avoid;` ni `page-break-after: avoid;`.
   - *Impacto:* Si una sección (ej. "14. MÉDICO TRATANTE Y ESTABLECIMIENTO" o "SIGNOS VITALES") coincide cerca del borde inferior (~250 mm), el título queda impreso solo al final de la página y su contenido pasa a la siguiente.
2. **Corte Transversal de Bloques:** Las clases `.grid`, `.as-grid`, `.row-sys`, `.firma-box`, `.as-firma-box`, `.as-block-body`, `.ne-block-body` y `.prognostico-box` **no tienen** `break-inside: avoid;` ni `page-break-inside: avoid;`.
   - *Impacto:* Un renglón de interrogatorio por aparatos y sistemas, o el cuadro de firmas y sellos institucionales, puede ser cortado a la mitad por la división de página física.
3. **Tablas de Laboratorio:** En `printLaboratorioResult.ts`, los elementos `table.lab-table tr` y el bloque `signaturesHtml` carecen de `page-break-inside: avoid;`.

---

## 4. Política Institucional de Marca (Zero-Box Policy)

La directriz técnica exige que ningún logotipo institucional sea enmarcado en cajas blancas, tarjetas con bordes artificiales ni contenedores tipo píldora sobre el fondo de la hoja o de la barra.

### Hallazgos de la Auditoría:
- **`printConfig.ts` (`buildConfigurableHeaderHtml`):**
  Línea 323:
  ```html
  <img src="${escHtml(b.logoUrl)}" alt="Logo" style="max-height:52px;max-width:145px;object-fit:contain;background:transparent;" onerror="this.style.display='none'" />
  ```
  Cumple 100% con la política Zero-Box (`background: transparent; border: none;`).
- **`printAcheSwiftHc.ts` (`ACHE_SWIFT_HC_CSS`):**
  Líneas 86–93:
  ```css
  .header .logo-box img {
    height: 98px; max-height: 105px; max-width: 380px; width: auto; object-fit: contain; display: inline-block;
  }
  ```
  Sin cajas de fondo; el logo se asienta directamente sobre la hoja blanca.
- **`AcheSwiftHistoriaClinicaSheet.tsx`:**
  Líneas 117–127: Renderiza la etiqueta `<img>` con `objectFit: 'contain'` directamente dentro de `.as-header`, sin contenedores decorativos adicionales.
- **AcheSwift Standalone (`index.html`):**
  Líneas 2431–2443: Los selectores `#doc_hc .logo-box img`, `#ne_logo_img`, `#ic_logo_img` aplican `object-fit: contain` de manera limpia.

---

## 5. Auditoría de Normatividad Médica NOM-004-SSA3-2012 y NOM-024-SSA3-2012

| Requisito Normativo | Descripción NOM-004 / NOM-024 | Estado en MediSwift | Estado en AcheSwift | Gaps Detectados |
| :--- | :--- | :--- | :--- | :--- |
| **Nombre y Domicilio de la Institución** | Razón social, domicilio completo y teléfono en encabezado o pie de página. | **Cumple** (`printConfig.ts`, `resolveActivePrintBranding`). | **Cumple** (`AcheInstituciones`, `instituciones-manager.js`). | `printInsuranceSheet.ts` aún usa constantes estáticas en lugar de la institución activa. |
| **Clave CLUES** | Clave Única de Establecimientos de Salud obligatoria en todo formato clínico oficial. | **Parcial** (Presente en `buildConfigurableHeaderHtml` y en `printAcheSwiftEvol.ts`). | **Cumple** (Inyectado en encabezados y pie por `clinical-print-suite.js`). | **Falta en `printAcheSwiftHc.ts`** (no se incluye en el encabezado ni en la Sección 14). **Falta en `Section14Firma.tsx`**. |
| **Ficha de Identificación del Paciente** | Nombre completo (paterno, materno, nombre), edad, sexo, fecha nacimiento, folio, fecha/hora atención. | **Cumple al 100%** en todas las vistas y generadores. | **Cumple al 100%**. | Ninguno. |
| **Signos Vitales y Somatometría** | TA, FC, FR, Temp, SpO2, Peso, Talla, IMC. | **Cumple al 100%** en HC, Evolución, Pediatría y Triage. | **Cumple al 100%**. | Ninguno. |
| **Datos del Médico Tratante** | Nombre completo y Cédula Profesional del médico. | **Cumple al 100%** (`medNombre`, `medCedula`, `profile`). | **Cumple al 100%**. | Ninguno. |
| **Línea de Firma Autógrafa / Espacio de Sello** | Obligatorio para validez legal al imprimir notas en papel físico. | **Parcial** (Solo `printAcheSwiftHc.ts` tiene línea de firma). | **Cumple** (Tiene `.firma-box` con línea de firma en `#doc_hc`). | **Falta línea de firma** en `printAcheSwiftEvol.ts`, `printAcheSwiftHcPed.ts`, `printAcheSwiftHcRn.ts` y `printAcheSwiftInterconsulta.ts`. |
| **Inmutabilidad y Ventana de Gracia (15 min)** | Ventana de 15 minutos para corrección de notas; bloqueo estricto posterior. | **Cumple** (Implementado en `print.ts` con cuenta regresiva y `toggleDocumentEditing`). | **Cumple** (Implementado en `clinical-print-suite.js`). | La versión en `print.ts` tiene emojis en los textos de botones del temporizador. |
| **Sello Digital y Trazabilidad (NOM-024)** | Huella digital criptográfica (SHA-256), bitácora de auditoría y código QR de validación. | **Cumple** (`buildConfigurableFooterHtml` genera sello pseudo-NOM024 y QR; `printDocumentPopup.ts` imprime revisiones). | **Cumple** (`clinical-print-suite.js` genera stampSeed y hash de validación). | Ninguno. |

---

## 6. Comportamiento de Impresión Nativa del Navegador vs Exportación PDF

### 6.1 Impresión Nativa del Navegador (`window.print()`)
1. **Activación:** Se realiza a través de `openHtmlInPrintWindow()` en `src/utils/printWindowHelper.ts`.
2. **Resiliencia PWA:** Si `window.open` es bloqueado por la PWA o políticas de popups del navegador, el sistema conmuta automáticamente:
   - Nivel 1: Ventana emergente con geometría de hoja carta (940 $\times$ 1100 px).
   - Nivel 2: Pestaña completa en segundo plano.
   - Nivel 3: Iframe invisible (`#mediswift-print-frame`), disparando directamente el cuadro de diálogo del sistema operativo sin necesidad de ventana visual.
3. **Fidelidad:** Al utilizar las capacidades nativas de Chromium / Edge / Safari, la opción "Guardar como PDF" produce documentos vectoriales nítidos con texto seleccionable, fuentes del sistema y colores exactos (`print-color-adjust: exact`).

### 6.2 Exportación PDF
1. **Aseguradoras (Quálitas / Chubb):** Administrado por `PdfExportService.ts`. Carga archivos PDF oficiales de `/public/pdfs/`, rellena campos AcroForm con `pdf-lib` y estampa firmas táctiles en formato PNG mediante coordenadas absolutas.
2. **Expediente Directo:** Administrado por `clinicalPdfEngine.ts`. Compila texto e infografías vectoriales usando `pdf-lib`.
   - *Hallazgo técnico:* Configurado erróneamente en formato A4 (`[595.28, 841.89]`), cuando el estándar clínico es Carta (`[612, 792]`).

---

## 7. Escaneo Exhaustivo de Violaciones a la Política Zero-Emoji

La directriz maestra de MediSwift prohíbe de forma terminante el uso de emojis Unicode en botones y controles interactivos, exigiendo iconos vectoriales (Lucide React / SVG).

### 7.1 Violaciones en MediSwift (`src/`)

1. **`src/utils/print.ts`:**
   - **Línea 246:** `editBtn.innerHTML = '🔒 Bloqueado (>15m)';` $\rightarrow$ Emoji en botón interactivo.
   - **Línea 289:** `editBtn.innerHTML = '✏️ Desbloquear y Editar';` $\rightarrow$ Emoji en botón interactivo.
   - **Línea 323:** `editBtn.innerHTML = '💾 Guardar y Finalizar';` $\rightarrow$ Emoji en botón interactivo.
   - **Líneas 345, 3035, 3043, 3140, 3148:** `<button type="button" class="btn-del-study" ...>✕</button>` $\rightarrow$ Carácter Unicode en lugar de icono SVG.
   - **Líneas 209, 213, 217, 240:** Banners de alerta con emojis `💡`, `➕`, `💾`, `✅`, `🔒`.
2. **`src/components/clinical/ClinicalEditorToolbar.tsx`:**
   - **Línea 133:** `<span>✏️</span>` en título colapsado.
   - **Línea 152 & Línea 410:** `<button ...><span>{dockPosition === 'bottom' ? '⬆ Arriba' : '⬇ Al fondo'}</span></button>` $\rightarrow$ Flechas Unicode `⬆` y `⬇` en botón en lugar de `ChevronUp` / `ChevronDown` o `ArrowUp` / `ArrowDown`.
   - **Línea 204:** `<button ...>↺</button>` $\rightarrow$ Unicode `↺` en lugar de `Undo2`.
   - **Línea 214:** `<button ...>↻</button>` $\rightarrow$ Unicode `↻` en lugar de `Redo2`.
3. **`src/components/clinical/ClinicalSectionNavRail.tsx`:**
   - **Línea 152:** `<span>💾</span> Borrador seguro` $\rightarrow$ Emoji en indicador.
4. **`src/components/clinical/LaboratorioCaptureModal.tsx`:**
   - **Línea 656:** `Referencia {isReferenceLocked && '🔒'}` $\rightarrow$ Emoji en cabecera de columna.
5. **`src/components/clinical/FormatoEditorModal.tsx`:**
   - **Línea 466:** `<span>📄 Generación de Notas Clínicas</span>` $\rightarrow$ Emoji en título de categoría.
6. **`src/components/clinical/LetterSheetCanvas.tsx`:**
   - **Línea 102:** `<span>📄 Hoja Clínica Blanca</span>` $\rightarrow$ Emoji en barra de herramientas del lienzo.
   - **Línea 105:** `{device.isMobile ? '📱 Adaptada a Móvil' : '📟 Adaptada a Tablet'}` $\rightarrow$ Emojis en badge de dispositivo.

### 7.2 Violaciones en AcheSwift Standalone (`c:\Users\Jose\OneDrive\Desktop\ache-swift\`)

1. **`index.html`:**
   - **Línea 7670:** `btn.textContent = isRapida ? '⚡ Consulta rápida' : '📋 Completa';` $\rightarrow$ Emojis asignados dinámicamente al botón `#btn_modo_clinico`.
   - **Línea 9111:** `btnM.textContent = '📌 Seleccionando… (clic otra vez para salir)';` $\rightarrow$ Emoji en botón de prellenado múltiple.
   - **Líneas 4462 y 6822:** `<button ...>☰</button>` $\rightarrow$ Icono hamburguesa Unicode en botón.
   - **Línea 4488:** `<button ...>✓ Guardar selección</button>` $\rightarrow$ Unicode `✓` en botón.
   - **Líneas 4489, 4616, 4686, 4740, 4759, 4960, 19054:** `<button ...>✕ Cerrar</button>` $\rightarrow$ Unicode `✕` en botones.
   - **Líneas 5003, 5016, 6148–6157:** `<button ...>✓ Normal</button>` $\rightarrow$ Unicode `✓` en botones de prellenado de exploración física.
2. **`ache_form.html`:**
   - **Línea 445:** `<button type="button" id="btn_cie11_oms" ...>🌐 Buscar CIE-11 (OMS, español)</button>` $\rightarrow$ Emoji en botón de búsqueda CIE-11.

---

## 8. Plan de Acción y Recomendaciones Técnicas

Para el posterior agente de implementación (`mediswift-clinica` / `mediswift-sync`), se establecen las siguientes acciones correctivas prioritarias:

1. **Inyección de Reglas de Salto de Página (`@media print`):**
   Agregar de manera uniforme en `printAcheSwiftHc.ts`, `printAcheSwiftEvol.ts`, `printAcheSwiftHcPed.ts`, `printAcheSwiftHcRn.ts`, `printAcheSwiftInterconsulta.ts` y `printOfficialClinical.ts` las siguientes directivas:
   ```css
   @media print {
     .sec, .sub, .as-sec, .as-sub, .as-block-label, .ne-block-label {
       break-after: avoid !important;
       page-break-after: avoid !important;
     }
     .grid, .as-grid, .row-sys, .field, .as-field, .firma-box, .as-firma-box,
     .prognostico-box, .ne-sv-grid, .ne-block-body, .doc-footer-static, .as-footer {
       break-inside: avoid !important;
       page-break-inside: avoid !important;
     }
     table tr {
       break-inside: avoid !important;
       page-break-inside: avoid !important;
     }
   }
   ```
2. **Normalización de CLUES en Historia Clínica:**
   - En `printAcheSwiftHc.ts`: agregar la clave CLUES al encabezado institucional (igual que en `printAcheSwiftEvol.ts`) y en la columna de DATOS DEL ESTABLECIMIENTO de la Sección 14.
   - En `Section14Firma.tsx`: incluir `CLUES: ${inst.clues}` en los datos del establecimiento y en el pie de página.
3. **Incorporación de Línea de Firma en Todos los Formatos:**
   - Agregar en `printAcheSwiftEvol.ts`, `printAcheSwiftHcPed.ts`, `printAcheSwiftHcRn.ts` y `printAcheSwiftInterconsulta.ts` una línea formal de firma autógrafa física de 180–220 px y espacio para sello, garantizando paridad total con la Sección 14 de la Historia Clínica.
4. **Erradicación de Emojis en Botones (Zero-Emoji Policy):**
   - En `src/utils/print.ts`: reemplazar los textos con emojis por texto plano (`Desbloquear y Editar`, `Guardar y Finalizar`, `Bloqueado (>15m)`) igual que en `clinical-print-suite.js`, y cambiar `✕` por SVG o texto "Eliminar".
   - En `ClinicalEditorToolbar.tsx`: reemplazar flechas Unicode `⬆`/`⬇` por iconos Lucide `ArrowUp`/`ArrowDown`, y los caracteres `↺`/`↻` por `Undo2`/`Redo2`.
   - En `LetterSheetCanvas.tsx` y `ClinicalSectionNavRail.tsx`: sustituir `📄` y `💾` por iconos vectoriales Lucide (`FileText`, `Save`).
   - En AcheSwift standalone (`index.html`): limpiar las cadenas dinámicas de `btn_modo_clinico` y botones de cierre.
5. **Corrección de Tamaño de Hoja en `clinicalPdfEngine.ts`:**
   - Cambiar `pdfDoc.addPage([595.28, 841.89]);` por `pdfDoc.addPage([612, 792]);` para garantizar formato Carta (Letter) exacto.
