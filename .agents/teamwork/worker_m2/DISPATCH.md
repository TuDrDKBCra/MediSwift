# Dispatch - Worker Milestone 2: Perfeccionamiento de Formatos Finales e Impresión Oficial NOM-004 / NOM-024

## Objective
Perfeccionar los motores de impresión clínica, reglas CSS de paginación `@media print`, cumplimiento estricto de NOM-004 / NOM-024 (CLUES y línea de firma autógrafa), Zero-Box en logotipos, erradicación de emojis en toolbar de impresión y controles de lienzo, y corrección a tamaño Carta en PDF.

## Authoritative Inputs
- `c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/.agents/teamwork/explorer_survey_print_nom004/survey_report.md`
- `c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/.agents/teamwork/explorer_survey_print_nom004/handoff.md`
- `c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/.agents/teamwork/orchestrator_4/PROJECT.md`
- `c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/.agents/teamwork/ORIGINAL_REQUEST.md` (sección `## 2026-10-28T11:02:11Z`)
- Project Rules: `GEMINI.md` and `AGENTS.md` (Zero-Emoji in Buttons, Zero-Box Logo, NOM-004).

## Mandatory Integrity Warning
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

## Tasks to Implement
1. **Reglas CSS de Paginación Estricta y Anti-Corte en Impresión**:
   - En `src/utils/printAcheSwiftHc.ts`, `src/utils/printAcheSwiftEvol.ts`, `src/utils/printAcheSwiftHcPed.ts`, `src/utils/printAcheSwiftHcRn.ts`, `src/utils/printAcheSwiftInterconsulta.ts`, y `src/utils/printOfficialClinical.ts`:
     - Agregar a los bloques `@media print` las directivas CSS anti-ruptura:
       ```css
       .sec, .as-sec, .as-block-label, h3, h4 {
         break-after: avoid !important;
         page-break-after: avoid !important;
       }
       .grid, .as-grid, .row-sys, .field, .as-field, .firma-box, .as-firma-box, table, tr {
         break-inside: avoid !important;
         page-break-inside: avoid !important;
       }
       ```
2. **Cumplimiento Normativo NOM-004 / NOM-024 (CLUES y Línea de Firma Autógrafa)**:
   - Incorporar la clave CLUES institucional en el encabezado y Sección 14 de `printAcheSwiftHc.ts` y en `src/components/clinical/historia-clinica/Section14Firma.tsx`.
   - Incorporar la línea física de firma autógrafa (`border-bottom: 1px solid #94a3b8; width: 180px; margin: 0 auto;`) y bloque de cédula profesional en:
     - `src/utils/printAcheSwiftEvol.ts`
     - `src/utils/printAcheSwiftHcPed.ts`
     - `src/utils/printAcheSwiftHcRn.ts`
     - `src/utils/printAcheSwiftInterconsulta.ts`
3. **Política Zero-Box en Logotipos**:
   - Verificar y asegurar que en todos los generadores de impresión (`printAcheSwift*.ts`, `printOfficialClinical.ts`, `printConfig.ts`) el logotipo institucional se renderice con fondo transparente (`background: transparent; object-fit: contain;`) sin cajas blancas artificiales ni tarjetas redondeadas.
4. **Erradicación de Emojis en Toolbars y Controles Clínicos (Zero-Emoji in Buttons Policy)**:
   - En `src/utils/print.ts`:
     - Línea 246: `editBtn.innerHTML = 'Bloqueado (>15m)';` (sin emoji)
     - Línea 289: `editBtn.innerHTML = 'Desbloquear y Editar';` (sin emoji)
     - Línea 323: `editBtn.innerHTML = 'Guardar y Finalizar';` (sin emoji)
     - Reemplazar caracteres `✕` en botones de eliminación de estudios por SVG de cruz limpia.
   - En `src/components/clinical/LetterSheetCanvas.tsx`:
     - Sustituir emojis `📄` y `📱`/`📟` (líneas 102, 105) por iconos Lucide React (`FileText`, `Smartphone`).
   - En `src/components/clinical/ClinicalEditorToolbar.tsx`:
     - Sustituir `✏️` (línea 133), flechas `⬆`/`⬇` (líneas 152, 410) y `↺`/`↻` (líneas 204, 214) por componentes Lucide React (`Edit3`, `ArrowUp`, `ArrowDown`, `Undo2`, `Redo2`).
5. **Corrección de Tamaño de Hoja en Generador PDF (`clinicalPdfEngine.ts`)**:
   - En `src/utils/clinicalPdfEngine.ts` (línea 65): Cambiar tamaño de página A4 europeo `[595.28, 841.89]` a tamaño Carta estándar mexicano `[612, 792]`.
6. **Verificación y Build**:
   - Crear un script de pruebas automatizado para validar la presencia de las reglas CSS de paginación, la presencia de CLUES y firmas, la ausencia de emojis en botones de impresión, y la dimensión correcta en `clinicalPdfEngine.ts`.
   - Ejecutar `npx tsc -b` y asegurar 0 errores.
   - Escribir `changes.md` y `handoff.md` en tu directorio de trabajo.

Comunica tu finalización a `orchestrator_4`.


## 2026-10-28T13:18:11Z
You are worker_m2.
Your working directory is: c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/.agents/teamwork/worker_m2
Read your dispatch instructions in: c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/.agents/teamwork/worker_m2/DISPATCH.md
Read authoritative survey inputs in:
- c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/.agents/teamwork/explorer_survey_print_nom004/survey_report.md
- c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/.agents/teamwork/explorer_survey_print_nom004/handoff.md
- c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/.agents/teamwork/ORIGINAL_REQUEST.md

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Execute Milestone 2:
1. Homologate strict CSS print rules (break-after: avoid; break-inside: avoid;) in printAcheSwift*.ts and printOfficialClinical.ts.
2. Add CLUES and physical signature lines to print generators and Section14Firma.tsx.
3. Enforce Zero-Box logo rendering with transparent background.
4. Clean up all button emojis in print.ts, LetterSheetCanvas.tsx, and ClinicalEditorToolbar.tsx replacing with Lucide icons / SVGs.
5. Correct clinicalPdfEngine.ts page dimension to Letter size [612, 792].
6. Verify with an automated test script and verify clean npx tsc -b compilation.
7. Write changes.md and handoff.md.

Communicate completion back to orchestrator_4 (conversation ID 73746b7e-366f-427b-964a-d0bf4ac2c304).

## 2026-10-28T16:16:29Z
**Context**: Milestone 2 Print & NOM-004 Implementation
**Content**: Please report your current status, recent actions, and progress on Milestone 2 tasks.
**Action**: Update your progress.md and reply with your current status.
