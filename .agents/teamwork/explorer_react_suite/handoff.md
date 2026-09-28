# Handoff Report — MediSwift React Architecture & Historia Clínica Exploration

**Agent**: `explorer_react_suite`  
**Date**: 2026-09-28  
**Working Directory**: `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_react_suite`

---

## 1. Observation

1. **`HistoriaClinicaSuite.tsx` (`src/components/clinical/HistoriaClinicaSuite.tsx`)**:
   - Lines 58 & 148: Imports `AcheSwiftIframe` and creates `acheSwiftIframeRef = useRef<AcheSwiftIframeHandle>(null)`.
   - Lines 1850–1876: When `activeTemplateDef` is truthy (`activeDocumentId !== 'hc'`), it renders inside `<LetterSheetCanvas id="print-area">` using `<AcheSwiftDocumentSheet>`.
   - When `activeDocumentId === 'hc'` (lines 1867–1874):
     ```tsx
     <div className="w-full min-w-0 shadow-sm rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden relative bg-white dark:bg-slate-900 transition-all duration-150">
       <AcheSwiftIframe
         ref={acheSwiftIframeRef}
         patient={patient}
         theme={theme}
         readOnly={fieldsLocked}
       />
     </div>
     ```
   - Lines 826–846: Section navigation `scrollToSection` queries DOM elements inside the iframe via `acheSwiftIframeRef.current.getSectionElement(id)` and coordinates scroll offsets.
   - Lines 901–918: ScrollSpy monitors scroll position by calculating relative offsets of iframe DOM nodes.

2. **`AcheSwiftIframe.tsx` (`src/components/clinical/AcheSwiftIframe.tsx`)**:
   - Lines 65–69: Loads `iframeSrc = '/ache-swift-his/index.html?doc=hc&embed=1&folio=${folio}&nombre=${nombre}'`.
   - Lines 104–140: Measures iframe height via `ResizeObserver` on `#print-area` or `doc.body` with 4px hysteresis.
   - Lines 393–428: Listens for `window.message` events (`ACHE_SWIFT_DATA_SAVED`, `ACHE_SWIFT_HEIGHT_SYNC`).
   - Line 404: Directly updates Firestore collection `hc_pacientes_global` on save events.

3. **`LetterSheetCanvas.tsx` (`src/components/clinical/LetterSheetCanvas.tsx`)**:
   - Lines 25–32: Implements virtual letter sheet container with configurable margins (`compacto`, `normal`, `amplio`).
   - Lines 56–73: Uses `ResizeObserver` with `PAGE_HEIGHT_PX = 1056` (8.5" × 11" @ 96 DPI) to compute `pageCount` in real time.
   - Lines 109–119: Renders inner element with `id={id}` (`print-area`), class `hc-sheet`, and `shadow-xl`.
   - Lines 122–142: Renders dynamic page-break indicators (`print:hidden`).

4. **AcheSwift CSS Rules in `src/index.css`**:
   - Lines 1017–1216: Defines canonical AcheSwift classes: `.as-doc`, `.as-header`, `.as-sec`, `.as-sub`, `.as-grid` (`.as-g2`, `.as-g3`, `.as-g4`, `.as-g6`), `.as-field`, `.as-block-label`, `.as-block-body`, `.as-sv`, `.as-prio`.
   - Lines 1473–1513: `@media print` rules set `@page { size: letter; margin: 1.1cm; }`, hide `.print:hidden, .no-print`, remove shadows/borders from `.hc-sheet`, and force transparent backgrounds on inputs/textareas with `#0f172a` text.

5. **Existing Ported Form `HistoriaClinicaAcheSwift.tsx` (`src/components/clinical/HistoriaClinicaAcheSwift.tsx`)**:
   - 563 lines containing the complete HTML field tree of AcheSwift: Ficha de identificación, Motivo, Padecimiento actual, AHF (10 fields), APNP (12 fields), APP (12 fields), AGO (17 fields), IPAS (9 systems with checkboxes and textareas), Exploración Física (somatometry + 10 segmentary areas), Estudios auxiliares, Diagnóstico CIE-10/CIE-11, Pronóstico, Plan, Médico Tratante.
   - Currently uses unintegrated `.ache-swift-theme` from `HistoriaClinicaAcheSwift.css`, lacks auto-expanding textareas, and is not mounted inside `LetterSheetCanvas`.

6. **Auto-expanding Textareas & Autollenado**:
   - `SmartTextarea.tsx` currently only handles Tab autocompletion for medical terminology, lacking dynamic height expansion.
   - `autorellenarNegados(nota: NotaMedicaNom004)` in `src/types/nom004.ts` (lines 267–290) is already written and tested; fills empty fields with standard clinical negation phrases without touching populated fields.
   - `HistoriaClinicaSuite.tsx` (lines 588–593 and 1508–1517) already provides `handleAutorellenarNeg` wired to a discrete button in the header toolbar (`<Sparkles /> NEG`).

7. **Insurance Mapping Engine Foundation**:
   - `src/utils/informeHcMap.ts` defines `HcSourceKey` (42 source keys), `HC_SOURCE_OPTIONS`, `resolveHcValue`, and `suggestHcKey` (regex heuristic mapping).
   - `src/hooks/useInsurerFormats.ts` persists custom formats and field mappings (`fieldMap: PdfFieldBinding[]`) in Firestore at `doc(db, 'settings', 'aseguradoras')`.
   - `src/views/AseguradorasAdminView.tsx` and `src/components/insurance/PdfFormFieldEditor.tsx` provide the administrative UI to upload PDF templates, inspect fields with `pdf-lib`, suggest bindings, and save mappings.

8. **Build & Type Checking**:
   - `npx tsc -b` executed and completed with exit code 0 (zero TypeScript errors).

---

## 2. Logic Chain

1. **Premise**: User requirement R1 demands replacing `AcheSwiftIframe.tsx` with a native React implementation inside `LetterSheetCanvas` simulating the physical letter sheet with `.as-*` classes.
2. **Observation**: `HistoriaClinicaSuite.tsx` already uses `LetterSheetCanvas` for all other clinical sub-templates (`AcheSwiftDocumentSheet.tsx`), but diverts `activeDocumentId === 'hc'` into `AcheSwiftIframe.tsx`.
3. **Inference**: By refactoring the `activeDocumentId === 'hc'` branch to render a native React sheet component (`AcheSwiftHistoriaClinicaSheet` or an upgraded `HistoriaClinicaAcheSwift` that implements `.as-*` and auto-expanding textareas) inside `LetterSheetCanvas`, the iframe is completely eliminated from the DOM.
4. **Observation**: Nav rail navigation and scroll spy currently branch between native `document.getElementById` and iframe DOM querying.
5. **Inference**: Once Historia Clínica is native, section IDs (`id="sec-identificacion"`, `id="sec-motivo"`, etc.) can be placed directly on DOM sections, allowing `scrollToSection` and `IntersectionObserver` / scroll-spy to work with standard native DOM APIs without cross-frame bridges.
6. **Observation**: Textareas in `SmartTextarea.tsx` have fixed rows and cause inner scrollbars when text overflows.
7. **Inference**: Adding `scrollHeight` synchronization on change (`el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'`) eliminates all inner scrollbars, satisfying requirement R2.
8. **Observation**: The data schema in Firestore (`Patient`, `historiaClinicaNom004`, `acheSwift.data`) is already bidirectional and synchronized via `usePatients` and `onSavePatient`.
9. **Inference**: A native component can bind directly to `nota` and `patient`, auto-saving via `onSavePatient` without requiring BroadcastChannel or postMessage workarounds.
10. **Observation**: The insurance mapping engine in `useInsurerFormats` and `AseguradorasAdminView` already persists to Firestore and utilizes `informeHcMap.ts`.
11. **Inference**: The insurance format mapping requirements (R3) have a solid architectural foundation in the codebase and can be directly exposed or enhanced as requested.

---

## 3. Caveats

- `npm run build` executes multiple pre-build steps (`bundle-ache-firebase.mjs`, `build-cie10-catalog.mjs`, `build-ache-mirror.mjs`) before invoking `tsc -b && vite build`. All prerequisites completed successfully.
- While `HistoriaClinicaAcheSwift.tsx` contains all 14 granular sections of AcheSwift, its CSS classes (`.ache-swift-theme`) must be updated to align strictly with the canonical `.as-*` classes defined in `src/index.css` and required by `GEMINI.md`.

---

## 4. Conclusion

1. **Architectural Viability**: The codebase is fully prepared for a 100% native Historia Clínica reconstruction. The necessary primitives (`LetterSheetCanvas`, `.as-*` CSS styles, `autorellenarNegados`, `usePatients` persistence, and `informeHcMap` for insurance mapping) are already present and functional.
2. **Key Refactoring Targets**:
   - Replace `<AcheSwiftIframe>` in `HistoriaClinicaSuite.tsx` (line 1868) with a native `<LetterSheetCanvas id="print-area"><AcheSwiftNativeHistoriaClinica .../></LetterSheetCanvas>`.
   - Upgrade `SmartTextarea` (or create `AutoExpandTextarea`) to automatically adjust height to `scrollHeight`.
   - Bind native form fields directly to `nota` (including structured objects: `ahfStructured`, `apnpStructured`, `appStructured`, `agoStructured`, `ipasStructured`, `efStructured`, `somatometria`, `pediatrico`, `siniestro`).
   - Simplify `scrollToSection` and scroll spy to use standard native DOM queries on `#sec-*` elements.
3. **Stability**: TypeScript compilation (`tsc -b`) passes cleanly with zero errors.

---

## 5. Verification Method

To verify these findings:
1. Run `npx tsc -b` in `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad` — must exit with code 0.
2. Inspect `src/components/clinical/HistoriaClinicaSuite.tsx` lines 1850–1876 to confirm the iframe usage vs `LetterSheetCanvas`.
3. Inspect `src/index.css` lines 1017–1217 and 1473–1513 to verify `.as-*` and `@media print` definitions.
4. Inspect `src/utils/informeHcMap.ts` to confirm `HcSourceKey`, `suggestHcKey`, and `resolveHcValue`.
