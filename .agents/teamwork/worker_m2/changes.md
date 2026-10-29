# Changes Summary — Milestone 2: Perfeccionamiento de Formatos Finales e Impresión Oficial NOM-004 / NOM-024

## 1. Homologación de Reglas CSS de Paginación Estricta y Anti-Corte (`@media print`)
Incorporación de reglas `@media print` en todos los motores de impresión oficiales para evitar corte transversal de tablas, cuadros de firma y títulos huérfanos:
```css
.sec, .as-sec, .as-block-label, h3, h4 {
  break-after: avoid !important;
  page-break-after: avoid !important;
}
.grid, .as-grid, .row-sys, .field, .as-field, .firma-box, .as-firma-box, .prognostico-box, .ne-sv-grid, .ne-block-body, table, tr {
  break-inside: avoid !important;
  page-break-inside: avoid !important;
}
```
Archivos modificados:
- `src/utils/printAcheSwiftHc.ts`: en `ACHE_SWIFT_HC_CSS` y en `printNativeAcheSwiftSheet`.
- `src/utils/printAcheSwiftEvol.ts`: en `ACHE_SWIFT_EVOL_CSS`.
- `src/utils/printAcheSwiftHcPed.ts`: en `ACHE_SWIFT_PED_CSS`.
- `src/utils/printAcheSwiftHcRn.ts`: en `ACHE_SWIFT_RN_CSS`.
- `src/utils/printAcheSwiftInterconsulta.ts`: en `ACHE_SWIFT_INTER_CSS`.
- `src/utils/printOfficialClinical.ts`: en `AS_PRINT_CSS`.

## 2. Cumplimiento Normativo NOM-004-SSA3-2012 y NOM-024-SSA3-2012
- **Clave CLUES:**
  - `src/utils/printAcheSwiftHc.ts`: recuperación dinámica de `instClues` e inyección en encabezado (`${instName} · CLUES: ${instClues}`) y en Sección 14 (DATOS DEL ESTABLECIMIENTO).
  - `src/components/clinical/historia-clinica/Section14Firma.tsx`: adición del campo `med_clues` / `estabClues` en la sección interactiva/previsualización y renderizado en pie institucional con leyenda oficial NOM-004 / NOM-024.
- **Línea Física de Firma Autógrafa y Cédula Profesional:**
  - `src/utils/printAcheSwiftHc.ts`: estandarización de línea de firma física centrada (`border-bottom: 1px solid #94a3b8; width: 180px; height: 24px; margin: 8px auto 0;`).
  - `src/utils/printAcheSwiftEvol.ts`: sustitución de la cuadrícula plana por bloque `.firma-box` con línea de firma física autógrafa, cédula, nombre y datos del establecimiento con CLUES.
  - `src/utils/printAcheSwiftHcPed.ts`: sustitución por `.firma-box` con línea de firma física, cédula y CLUES.
  - `src/utils/printAcheSwiftHcRn.ts`: sustitución por `.firma-box` con línea de firma física, cédula y CLUES.
  - `src/utils/printAcheSwiftInterconsulta.ts`: adición de cuadro de firma física autógrafa en Sección 4 para el médico interconsultante.

## 3. Política Zero-Box en Logotipos Institucionales
- Aplicación de `background: transparent; object-fit: contain;` sin cajas blancas artificiales, bordes redondeados ni píldoras en:
  - `src/utils/printAcheSwiftHc.ts`
  - `src/utils/printAcheSwiftEvol.ts`
  - `src/utils/printAcheSwiftHcPed.ts`
  - `src/utils/printAcheSwiftHcRn.ts`
  - `src/utils/printAcheSwiftInterconsulta.ts`
  - `src/utils/printOfficialClinical.ts`

## 4. Erradicación de Emojis en Botones y Controles Interactivos (Zero-Emoji in Buttons Policy)
- `src/utils/print.ts`:
  - Eliminado emoji de candado (`🔒`) en contenedor de expiración y botón `editBtn` -> texto limpio `'Bloqueado (>15m)'`.
  - Eliminado emoji de lápiz (`✏️`) en botón `editBtn` -> texto limpio `'Desbloquear y Editar'`.
  - Eliminado emoji de disquete (`💾`) en botón `editBtn` -> texto limpio `'Guardar y Finalizar'`.
  - Sustituidos caracteres Unicode `✕` en botones de eliminación (`.btn-del-study`) por iconos vectoriales SVG limpios.
- `src/components/clinical/LetterSheetCanvas.tsx`:
  - Eliminados emojis `📄`, `📱`, `📟` -> sustituidos por componentes Lucide React (`FileText`, `Smartphone`, `Tablet`).
- `src/components/clinical/ClinicalEditorToolbar.tsx`:
  - Eliminado emoji `✏️` -> sustituido por icono Lucide `Edit3`.
  - Eliminadas flechas `⬆ Arriba` y `⬇ Al fondo` en botones de anclaje -> sustituidas por iconos Lucide `ArrowUp` y `ArrowDown`.
  - Eliminados caracteres `↺` y `↻` en botones de deshacer y rehacer -> sustituidos por iconos Lucide `Undo2` y `Redo2`.

## 5. Corrección de Tamaño de Hoja en `clinicalPdfEngine.ts`
- Modificada la llamada `pdfDoc.addPage([595.28, 841.89])` (formato europeo A4) por `pdfDoc.addPage([612, 792])` (formato estándar mexicano Carta / Letter 8.5" x 11").

## 6. Verificación Automatizada y Compilación TypeScript
- Script automatizado creado: `scripts/test-milestone2-print-nom004.mjs`.
  - 53/53 pruebas unitarias y de aserción pasadas exitosamente (0 fallas).
- `npx tsc -b` ejecutado: 0 errores de compilación TypeScript.
