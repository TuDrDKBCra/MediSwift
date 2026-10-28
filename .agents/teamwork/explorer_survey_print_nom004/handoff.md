# Handoff Report: Auditoría de Motores de Impresión Clínica y Cumplimiento NOM-004 / NOM-024

**Agente:** `explorer_survey_print_nom004`  
**Directorio de trabajo:** `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_survey_print_nom004\`  
**Destinatario:** `orchestrator_4` (ID: `73746b7e-366f-427b-964a-d0bf4ac2c304`)  
**Fecha:** 28 de Octubre de 2026  

---

## 1. Observation

Durante la inspección de ambos repositorios (`MedicaCiudad` y `ache-swift`), se observó directamente lo siguiente:

1. **Motores de Impresión:**
   - En `MedicaCiudad`:
     - `src/utils/printAcheSwiftHc.ts`: Líneas 313–555 (`printNativeAcheSwiftSheet`) clona el lienzo reactivo `.as-doc`, sanitiza inputs/selects y abre popup mediante `openHtmlInPrintWindow()`. Líneas 591–1024 (`printAcheSwiftHistoriaClinica`) sintetiza las 14 secciones completas de la HC.
     - `src/utils/printAcheSwiftEvol.ts`: Línea 200 (`printAcheSwiftNotaEvolucion`) genera la nota SOAP con signos vitales y bloques.
     - `src/utils/printAcheSwiftHcPed.ts`: Línea 200 (`printAcheSwiftHcPed`) genera la HC pediátrica completa.
     - `src/utils/printAcheSwiftHcRn.ts`: Línea 170 (`printAcheSwiftHcRn`) genera la HC de recién nacido con APGAR y tamiz.
     - `src/utils/printAcheSwiftInterconsulta.ts`: Línea 190 (`printAcheSwiftNotaInterconsulta`) genera la solicitud formal.
     - `src/utils/printOfficialClinical.ts`: Líneas 121 y 568 (`printOfficialByEventType`, `printOfficialByTemplateId`) despachan 16 plantillas clínicas.
     - `src/utils/printLaboratorioResult.ts` y `src/utils/printInterpretacionImagenologia.ts`: Reportes analíticos especializados con firmas de químico y radiólogo.
     - `src/utils/clinicalPdfEngine.ts`: Línea 65 define `let page = pdfDoc.addPage([595.28, 841.89]);` (formato A4 europeo).
   - En `ache-swift`:
     - `clinical-print-suite.js`: Líneas 62–230 (`buildPrintToolbarHtml`) generan la barra de herramientas oscura con temporizador NOM-004 de 15 minutos y modo de edición selectiva.
     - `index.html`: Líneas 17107–17323 (`vistaPreviaHC`) clona los paneles clínicos activos `#doc_hc`, `#doc_evol`, `#doc_inter`, `#doc_receta`, `#doc_hc_ped`, `#doc_hc_rn`.

2. **Paginación y CSS `@media print`:**
   - En `ache-swift/index.html`: Líneas 17268–17269 y 17292 contienen explícitamente:
     ```css
     .sec { break-after: avoid; page-break-after: avoid; }
     .field, .firma-box, .header { break-inside: avoid; page-break-inside: avoid; }
     ```
   - En `MedicaCiudad` (`printAcheSwiftHc.ts`, `printAcheSwiftEvol.ts`, `printAcheSwiftHcPed.ts`, `printAcheSwiftHcRn.ts`, `printAcheSwiftInterconsulta.ts`, `printOfficialClinical.ts`):
     - **Cero** reglas `break-after: avoid;` en `.sec`, `.sub`, `.as-sec`, `.as-sub`, `.as-block-label`.
     - **Cero** reglas `break-inside: avoid;` en `.grid`, `.as-grid`, `.row-sys`, `.field`, `.as-field`, `.firma-box`, `.as-firma-box`.

3. **Cumplimiento NOM-004 / NOM-024:**
   - **CLUES:** Ausente en el encabezado de `printAcheSwiftHc.ts` (Línea 725 solo muestra nombre y subtítulo) y en la Sección 14 (Líneas 1000–1007 solo muestra Establecimiento y Domicilio). Ausente en `Section14Firma.tsx` (Líneas 168–178).
   - **Línea de Firma Autógrafa:** Presente en `printAcheSwiftHc.ts` (Líneas 989–992 con `border-bottom: 1px solid #94a3b8; width: 180px`). **Ausente** en `printAcheSwiftEvol.ts` (Líneas 307–313), `printAcheSwiftHcPed.ts` (Líneas 369–375), `printAcheSwiftHcRn.ts` (Líneas 314–320), y `printAcheSwiftInterconsulta.ts` (Línea 266: etiqueta dice "Nombre completo y firma" pero solo inyecta texto de nombre sin línea).

4. **Zero-Box Policy (Logotipos Institucionales):**
   - En `printConfig.ts` Línea 323: `style="max-height:52px;max-width:145px;object-fit:contain;background:transparent;"`.
   - En `printAcheSwiftHc.ts` Líneas 86–93: `.header .logo-box img` tiene `background: transparent; object-fit: contain;` sin tarjeta blanca.
   - En `AcheSwiftHistoriaClinicaSheet.tsx` Líneas 117–127: Renderiza la imagen directamente dentro de `.as-header`.

5. **Infracciones de Política Zero-Emoji:**
   - `src/utils/print.ts`:
     - Línea 246: `editBtn.innerHTML = '🔒 Bloqueado (>15m)';`
     - Línea 289: `editBtn.innerHTML = '✏️ Desbloquear y Editar';`
     - Línea 323: `editBtn.innerHTML = '💾 Guardar y Finalizar';`
     - Línea 345, 3035, 3043, 3140, 3148: `<button type="button" class="btn-del-study" ...>✕</button>`
   - `src/components/clinical/ClinicalEditorToolbar.tsx`:
     - Línea 133: `<span>✏️</span>`
     - Líneas 152 y 410: `<button ...><span>{dockPosition === 'bottom' ? '⬆ Arriba' : '⬇ Al fondo'}</span></button>`
     - Líneas 204 y 214: `<button ...>↺</button>` y `<button ...>↻</button>`
   - `src/components/clinical/ClinicalSectionNavRail.tsx`: Línea 152: `<span>💾</span>`
   - `src/components/clinical/LaboratorioCaptureModal.tsx`: Línea 656: `Referencia {isReferenceLocked && '🔒'}`
   - `src/components/clinical/LetterSheetCanvas.tsx`: Líneas 102 (`📄`) y 105 (`📱` / `📟`)
   - `ache-swift/index.html`: Línea 7670 (`⚡ Consulta rápida` / `📋 Completa`), Línea 9111 (`📌 Seleccionando…`), Líneas 4462 (`☰`), 4488 (`✓`), 4489 (`✕`).

6. **Compilación TypeScript:**
   - Se ejecutó `npx tsc -b` en `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad`. Salida: código de salida 0, 0 errores.

---

## 2. Logic Chain

1. **Premisa:** NOM-004-SSA3-2012 exige que las notas médicas cuenten con identificación institucional que incluya la clave CLUES (Numerales 5.4 y 6.1) y firma autógrafa del médico tratante cuando el formato se imprime en papel (Numeral 5.4.3).
   - *Evidencia:* `printAcheSwiftHc.ts` omite la clave CLUES en su encabezado y Sección 14. Además, las notas de evolución, pediatría, recién nacido e interconsulta no ofrecen línea física para estampar la firma autógrafa requerida en documentos impresos.
   - *Inferencia:* Para garantizar estricta validez médico-legal ante COFEPRIS y auditorías, dichos formatos deben normalizar la presencia de la clave CLUES y una línea de firma física homologada.

2. **Premisa:** Un documento clínico oficial impreso o exportado a PDF no debe sufrir divisiones artificiales de tablas ni dejar títulos huérfanos desvinculados de su contenido en hojas subsecuentes.
   - *Evidencia:* Mientras que AcheSwift standalone cuenta con `.sec { break-after: avoid; }` y `.firma-box { break-inside: avoid; }`, los módulos de MediSwift carecen de estas propiedades en sus estilos `@media print`.
   - *Inferencia:* La adaptación paritaria de AcheSwift hacia MediSwift omitió estas reglas CSS esenciales, provocando riesgo de mala paginación al imprimir o exportar a PDF en navegadores de escritorio.

3. **Premisa:** La regla maestra del proyecto prohíbe terminantemente el uso de emojis en botones y controles interactivos (Zero-Emoji in Buttons Policy), exigiendo iconos vectoriales SVG.
   - *Evidencia:* Se confirmaron emojis y caracteres Unicode en botones dinámicos en `print.ts` (`🔒`, `✏️`, `💾`, `✕`) y en `ClinicalEditorToolbar.tsx` (`⬆`, `⬇`, `↺`, `↻`).
   - *Inferencia:* Deben sustituirse por texto plano en los scripts de impresión de ventana emergente y por componentes de Lucide React (`ArrowUp`, `ArrowDown`, `Undo2`, `Redo2`, `X`, `Lock`) en las vistas React.

4. **Premisa:** El estándar de impresión hospitalaria en México es papel tamaño Carta (Letter: 8.5" $\times$ 11" / 215.9 $\times$ 279.4 mm / 612 $\times$ 792 pt).
   - *Evidencia:* `clinicalPdfEngine.ts` genera páginas con dimensiones `[595.28, 841.89]` (A4).
   - *Inferencia:* Esta discrepancia altera la proporción de impresión al exportar PDFs directos, requiriendo su corrección a `[612, 792]`.

---

## 3. Caveats

- **Ambiente de Ejecución:** La investigación se realizó en modo de solo lectura (análisis e inspección) sin aplicar cambios en el código fuente de los repositorios.
- **Pruebas de Impresora Física:** La evaluación de saltos de página se basó en el análisis estático de las hojas de estilo `@media print` y en el comportamiento del motor de renderizado Chromium; no se realizaron impresiones en hardware físico.
- **Alcance de Aseguradoras:** Las plantillas de aseguradoras en formato PDF (Quálitas y Chubb) dependen de coordenadas fijas en AcroForm preestablecidas; no fueron modificadas durante esta revisión.
- **Script de Pruebas Unitarias:** El archivo `scripts/test-print-formatos.mjs` arrojó un error en tiempo de ejecución debido a la falta de mocking de `window.addEventListener` antes de importar `clinicalInstitutionService.ts`. No obstante, `npx tsc -b` demostró que todo el código TypeScript compila limpiamente al 100%.

---

## 4. Conclusion

1. La arquitectura de impresión de MediSwift y AcheSwift es sumamente robusta, ofreciendo un lienzo proporcional de alta fidelidad (`LetterSheetCanvas`), múltiples formatos clínicos (HC general, pediatría, neonatología, SOAP, interconsulta, laboratorio e imagenología), auditoría temporal de 15 minutos conforme a NOM-004 y compatibilidad Zero-Box en sus logotipos.
2. Existen cuatro áreas concretas que requieren remediación por parte del equipo de implementación:
   - **CSS Paginación:** Homologar las reglas `break-after: avoid !important;` y `break-inside: avoid !important;` en todos los generadores `printAcheSwift*.ts` y `printOfficialClinical.ts`.
   - **CLUES & Firmas NOM-004:** Incorporar la clave CLUES en el encabezado y Sección 14 de `printAcheSwiftHc.ts`, y añadir la línea formal de firma física en las notas de evolución, pediatría, recién nacido e interconsulta.
   - **Política Zero-Emoji:** Erradicar los emojis y caracteres Unicode en botones de `src/utils/print.ts`, `ClinicalEditorToolbar.tsx`, `LetterSheetCanvas.tsx` y en el `index.html` de AcheSwift.
   - **Dimensiones PDF:** Ajustar el tamaño de hoja de A4 a Carta en `clinicalPdfEngine.ts`.
3. El reporte técnico detallado con rutas de archivos, números de línea y propuestas de código ha quedado completamente redactado en `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_survey_print_nom004\survey_report.md`.

---

## 5. Verification Method

Para verificar de forma independiente los hallazgos de este reporte:

1. **Verificación de Reglas CSS de Salto de Página:**
   Inspeccionar los archivos mediante:
   ```powershell
   Select-String -Path "src/utils/printAcheSwift*.ts" -Pattern "break-inside|page-break"
   ```
   *Condición de fallo:* Si el comando no devuelve ninguna regla `break-inside: avoid` en los generadores dedicados, se confirma la ausencia de salvaguardas de paginación.

2. **Verificación de Emojis en Botones:**
   Inspeccionar las líneas señaladas en `src/utils/print.ts`:
   ```powershell
   Get-Content "src/utils/print.ts" | Select-String "editBtn.innerHTML"
   ```
   *Condición de fallo:* Confirma la presencia de los strings `'🔒 Bloqueado (>15m)'`, `'✏️ Desbloquear y Editar'` y `'💾 Guardar y Finalizar'`.

3. **Verificación de Tamaño de Página en Generador PDF:**
   Inspeccionar la línea 65 de `src/utils/clinicalPdfEngine.ts`:
   ```powershell
   Get-Content "src/utils/clinicalPdfEngine.ts" | Select-String "addPage"
   ```
   *Condición de fallo:* Confirma que utiliza `[595.28, 841.89]` correspondiente a A4.

4. **Compilación de TypeScript:**
   Ejecutar en la raíz del proyecto `MedicaCiudad`:
   ```powershell
   npx tsc -b
   ```
   *Condición de éxito:* Debe terminar con código 0 y sin errores.
