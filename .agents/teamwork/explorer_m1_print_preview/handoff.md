# Handoff Report: Previsualización de Impresión y Maquetación de Papel Carta (M1)

**Agente**: `explorer_m1_print_preview`  
**Destinatario**: `orchestrator_2` / `parent` (`bb88d377-8119-4182-a46f-443869051689`)  
**Directorio de trabajo**: `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_m1_print_preview`  
**Tipo de Handoff**: Hard (M1 Print Preview & Layout Investigation Complete)  

---

## 1. Observation

1. **`LetterSheetCanvas.tsx` (`src/components/clinical/LetterSheetCanvas.tsx`)**:
   - Línea 21-24: "LetterSheetCanvas — Lienzo de Papel Blanco Tamaño Carta Proporcional. Proporción 8.5 x 11 pulgadas (816px x 1056px estándar a 96 DPI)".
   - Línea 14-18: `MARGIN_CLASSES`: `compacto: 'p-2 sm:p-4 md:p-5'`, `normal: 'p-3 sm:p-5 md:p-8'`, `amplio: 'p-4 sm:p-8 md:p-11'`.
   - Línea 57: `const PAGE_HEIGHT_PX = 1056;`.
   - Línea 63-72: `ResizeObserver` calcula `pageCount = Math.max(1, Math.ceil(height / PAGE_HEIGHT_PX))`.
   - Línea 122-142: Dibuja marcadores visuales `top: (idx + 1) * 1056px` con clase `print:hidden` ("✂️ Límite de cuartilla · Fin de Página X / Inicio de Página Y").
   - Línea 112: Clase `.hc-sheet relative w-full max-w-full min-w-0 overflow-x-auto bg-white text-slate-900 shadow-xl rounded-md border border-slate-300 dark:border-slate-700 transition-all ${MARGIN_CLASSES[activeMargin]}`.

2. **`src/index.css` (`@media print` y clases `.as-*`)**:
   - Línea 1473-1513: Reglas `@media print`:
     - Línea 1474-1477: `@page { margin: 1.1cm; size: letter; }`.
     - Línea 1484-1486: `header, nav, aside, .print\:hidden, .no-print { display: none !important; }`.
     - Línea 1492-1498: `.hc-sheet { box-shadow: none !important; max-width: 100% !important; border: none !important; margin: 0 auto !important; padding: 0 !important; }`.
     - Línea 1499-1506:
       ```css
       .hc-sheet input,
       .hc-sheet textarea,
       .hc-sheet select {
         border-color: #cbd5e1 !important;
         background: transparent !important;
         color: #0f172a !important;
         resize: none !important;
       }
       ```
     - Línea 1507-1512: `.as-doc, .nom-sheet, .rx-edit-sheet { background: #ffffff !important; color: #0f172a !important; }`.
   - Líneas 1017-1216: Definición del sistema tipográfico AcheSwift `.as-doc`:
     - `.as-header`, `.as-sec`, `.as-sub`, `.as-grid`, `.as-g2`, `.as-g3`, `.as-g4`, `.as-g6`, `.as-field`, `.as-field label`, `.as-block-label`, `.as-block-body`, `.as-sv`, `.as-footer`.
     - Línea 1098-1110: `.as-doc .as-field input, textarea, select { border: none; background: #fff; padding: 4px 6px; font-size: 12.5px; }`.
     - Ausencia total de reglas `break-inside: avoid;` o `break-after: avoid;` en todo el archivo.

3. **`SmartTextarea.tsx` y `AutoExpandTextarea`**:
   - `SmartTextarea.tsx` (`src/components/clinical/SmartTextarea.tsx`) no implementa cálculo de auto-expansión (`scrollHeight`); es un textarea estándar con píldora flotante de sugerencias léxicas.
   - `AutoExpandTextarea.tsx` está definido en el contrato de `PROJECT.md` (Línea 51-59), pero aún no existe como archivo en el repositorio.

4. **Patrón de Impresión en AcheSwift original (`src/utils/printAcheSwiftHc.ts`)**:
   - Línea 148-155:
     ```css
     .field .val {
       padding: 4px 6px;
       font-size: 11.5px;
       min-height: 22px;
       white-space: pre-wrap;
       word-break: break-word;
       color: #0f172a;
     }
     ```
   - Línea 292-295: `renderField` no renderiza `<input>` ni `<textarea>`, sino `<div class="field"><label>...</label><div class="val">${escapeHtml(v)}</div></div>`.

5. **`HistoriaClinicaSuite.tsx` (`src/components/clinical/HistoriaClinicaSuite.tsx`)**:
   - Línea 1853: Utiliza `<LetterSheetCanvas id="print-area">` para envolver documentos clínicos (`AcheSwiftDocumentSheet`).
   - Línea 1131-1145: `handlePrintCurrentDocument` recurre a popups externos (`printOfficialByTemplateId` o `printAcheSwiftHistoriaClinica`) abriendo ventanas nuevas que los navegadores bloquean.
   - Línea 1588 y 1598: Los botones de la barra superior invocan métodos dispares (`handlePrintCurrentDocument()` y `ClinicalEngine.pdf.exportAndPreviewPdf()`).

---

## 2. Logic Chain

1. **Del problema de ventanas emergentes (Obs 5) a la solución nativa**:
   El usuario exige una integración fluida y moderna eliminando el iframe y dando paso a un entorno nativo (ORIGINAL_REQUEST R1, R2). Los métodos `window.open` externos crean pestañas separadas que duplican HTML, no reflejan los cambios en vivo del estado de React y sufren bloqueos por políticas de seguridad del navegador. La impresión debe ejecutarse directamente en la pestaña activa con `window.print()`, sobre un documento en lienzo ya previsualizado.

2. **De la limitación de `<textarea>` en impresión a la solución tipográfica `.as-val` (Obs 2, 3 y 4)**:
   En CSS de impresión, las etiquetas `<textarea>` son tratadas como cajas atómicas rígidas con scrollbars; el motor de renderizado no puede partir un `<textarea>` entre cuartillas. AcheSwift original resolvió esto en `printAcheSwiftHc.ts` renderizando `<div class="val">` con `white-space: pre-wrap; word-break: break-word;`. Al incorporar la prop `printPreviewMode` en `AcheSwiftHistoriaClinicaSheet` y `AcheSwiftDocumentSheet`, el componente conmuta en la previsualización e impresión de `<textarea>` a `<div className="as-val as-val-multiline">`, eliminando scrollbars y permitiendo saltos de página naturales.

3. **De los bordes de formulario en papel (Obs 2) a la limpieza documental**:
   La regla `src/index.css:1502` aplica `border-color: #cbd5e1 !important;`. Al reemplazarlo por `border: none !important; box-shadow: none !important; background: transparent !important;` y utilizar `.as-val`, los campos lucen como texto impreso limpio sobre papel blanco.

4. **De la fragmentación de secciones (Obs 2) a la prevención de cortes**:
   Sin `break-inside: avoid;` y `break-after: avoid;`, una cabecera `.as-sec` puede quedar huérfana en el pie de página de la cuartilla 1 y sus campos en la cuartilla 2; asimismo, un campo o tabla de signos vitales puede cortarse por la mitad. Añadir estas reglas a `src/index.css` garantiza que los bloques se mantengan íntegros.

5. **De la experiencia del médico (Obs 1 y 5) al diseño del Modo Previsualización**:
   Para cumplir el requerimiento de "previsualización antes de impresión" (ORIGINAL_REQUEST R2), el médico debe poder conmutar en la barra superior entre `[ ✏️ Edición ]` y `[ 👁️ Vista Previa ]`. Al activar la vista previa, se activa `printPreviewMode={true}`, se reemplazan los controles por `.as-val`, se despliega el conteo exacto de cuartillas y se habilita el botón `[ 🖨️ Mandar a Imprimir (Ctrl+P) ]`.

---

## 3. Caveats

1. **Ajuste fino de DPI en impresoras físicas**: La relación estándar web es 96 DPI (8.5" = 816px, 11" = 1056px). Si el usuario utiliza escalados de impresión personalizados en el cuadro de diálogo del sistema operativo (ej. 120% o "Ajustar al área de impresión"), las dimensiones físicas del papel se escalarán proporcionalmente.
2. **Impresión de fondos en navegadores**: Aunque `@media print` incluya `print-color-adjust: exact !important;`, algunos navegadores como Firefox respetan una configuración global del usuario en "Configuración de impresión -> Imprimir fondo". Se documenta esto en las notas técnicas.
3. **No Caveats adicionales**: Todas las secciones, archivos y flujos pertinentes fueron inspeccionados a fondo.

---

## 4. Conclusion

1. **Diseño de Previsualización Aprobado**:
   - `HistoriaClinicaSuite.tsx` debe incorporar el selector de modo `[ ✏️ Modo Edición | 👁️ Vista Previa ]` y la acción `[ 🖨️ Imprimir ]`.
   - Cuando `printPreviewMode` está activo, se muestra el Banner de Previsualización (`print:hidden`), se calcula el número de cuartillas y se brinda el botón directo para `window.print()`.
2. **Textareas e Inputs Resueltos**:
   - En edición: `AutoExpandTextarea` gestiona `scrollHeight` dinámico con `overflow-y: hidden; resize: none;`.
   - En previsualización/impresión: se renderiza `<div className="as-val">` con `white-space: pre-wrap; word-break: break-word;` y borde cero.
3. **Mapeo de Estilos CSS (`src/index.css`)**:
   - Añadir `.as-val`, `.as-val-multiline`, y `.as-val-empty`.
   - En `@media print`: forzar `print-color-adjust: exact`, eliminar overflow en ancestros, ocultar controles de pantalla y aplicar `break-inside: avoid;` a `.as-field`, `.as-grid`, `.as-sv`, `.firma-box`, `.as-footer`, y `break-after: avoid;` a `.as-sec`, `.as-sub`.
4. **Uniformidad con `AcheSwiftDocumentSheet.tsx`**:
   - Extender `AcheSwiftDocumentSheetProps` con `printPreviewMode?: boolean` para que todos los formatos del catálogo oficial compartan la misma previsualización e impresión limpia.

---

## 5. Verification Method

Para verificar independientemente la validez técnica de estas especificaciones:

1. **Inspección de Archivos de Análisis**:
   - Leer `analysis.md` en este mismo directorio:
     `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_m1_print_preview\analysis.md`
2. **Verificación de Reglas CSS**:
   - Inspeccionar `src/index.css` líneas 1473 a 1513 y comparar con el bloque CSS propuesto en la sección 7 de `analysis.md`.
3. **Verificación de Contrato de Interfaz**:
   - Comprobar que `PROJECT.md` línea 47 ya especifica `printPreviewMode?: boolean;` en `AcheSwiftHistoriaClinicaSheetProps`.
4. **Verificación de Compilación del Proyecto**:
   - Ejecutar en terminal:
     `npm run build`
   - Asegurarse de que el compilador TypeScript (`tsc -b`) termine con código de salida 0 sin emitir errores de tipos.
