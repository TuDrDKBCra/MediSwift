# MediSwift React Architecture & Historia Clínica Investigation

**Author**: `explorer_react_suite` (MediSwift React Explorer)  
**Date**: 2026-09-28  
**Scope**: Exploration and mapping of MediSwift React architecture related to the Historia Clínica module, LetterSheetCanvas, AcheSwift CSS classes, state management, printing/previewing, and build setup.

---

## 1. Survey of Key Clinical Components

### 1.1 `HistoriaClinicaSuite.tsx` (`src/components/clinical/HistoriaClinicaSuite.tsx`)
- **Role**: Main workspace container for clinical documentation in MediSwift. Mounted in `UrgenciasWorkspace.tsx` (lines 285–299) when `activeTab === 'nota'`.
- **Props**:
  - `patient: Patient`
  - `onSave: (patient: Partial<Patient> & { id: string }) => void | Promise<void>`
  - `theme: Theme`
  - `readOnly?: boolean`
  - `profile?: UserProfile | null`
  - `triggerNotification?: (...)`
- **Internal State & Document Switching**:
  - `nota: NotaMedicaNom004`: Parsed from `patient.historiaClinicaNom004` (using `parseNotaFromPatient`).
  - `activeDocumentId: 'hc' | string`: Defaults to `'hc'`. If not `'hc'`, refers to an official sub-template from `ALL_CLINICAL_TEMPLATES` (e.g. `sol_lab`, `sol_imagen`, `sol_interconsulta`, `nota_evolucion`, etc.).
  - `activeTemplateDef`: Looked up in `ALL_CLINICAL_TEMPLATES` when `activeDocumentId !== 'hc'`.
  - `customFormatValues: Record<string, Record<string, string>>`: Keyed by template ID.
- **Current Rendering Architecture (Lines 1850–1876)**:
  - When `activeTemplateDef` exists (`activeDocumentId !== 'hc'`), it renders inside `<LetterSheetCanvas id="print-area">` using `<AcheSwiftDocumentSheet>`.
  - **Crucial Finding**: When `activeDocumentId === 'hc'` (the primary Historia Clínica), it currently falls back to rendering `<AcheSwiftIframe>` (line 1868):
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
  - This is the exact root cause of the iframe dependency, duplicate scrollbars, and lack of visual continuity identified in the user request.

### 1.2 `AcheSwiftIframe.tsx` (`src/components/clinical/AcheSwiftIframe.tsx`)
- **Role**: Wraps an `<iframe>` loading `/ache-swift-his/index.html?doc=hc&embed=1&folio=${folio}&nombre=${nombre}`.
- **Mechanisms**:
  - Bidirectional communication via `window.postMessage` (`MEDISWIFT_PATIENT_UPDATED`, `ACHE_SWIFT_DATA_SAVED`, `ACHE_SWIFT_HEIGHT_SYNC`).
  - Height measurement using `ResizeObserver` observing `#print-area` or `doc.body` with 4px hysteresis to prevent expansion jitter loops.
  - Injects defense styles (`#mediswift-embed-defense-styles`) into iframe document.
  - Exposes imperative methods via `AcheSwiftIframeHandle`: `scrollToSection`, `getSectionElement`, `getIframeElement`, `getContentDocument`, `highlightSection`, `syncHeight`.
  - Contains section map `ACHE_SWIFT_SECTION_MAP` translating MediSwift rail section IDs to DOM selectors in the iframe (`#as_sec_ficha`, `#as_sec_motivo`, `#as_sec_antecedentes`, `#as_sec_ef`, etc.).
- **Impact of Replacement**:
  - By replacing `<AcheSwiftIframe>` with a 100% native React component rendered inside `<LetterSheetCanvas id="print-area">`, all iframe resizing logic, postMessage serialization, duplicate headers/scrollbars, and cross-document DOM querying can be completely eliminated.

### 1.3 `LetterSheetCanvas.tsx` (`src/components/clinical/LetterSheetCanvas.tsx`)
- **Role**: Virtual white letter sheet canvas container, adhering strictly to Rule 1 of `GEMINI.md`:
  > "Todo componente que represente un documento oficial (Nota de evolución, Historia Clínica, Recetas) DEBE renderizarse simulando una hoja blanca de impresión. Usa SIEMPRE el contenedor LetterSheetCanvas y aplica fielmente las clases CSS nativas de AcheSwift: .as-doc, .as-header, .as-sec, .as-grid, .as-field, .as-val."
- **Key Features**:
  - Dimensions: Proportional 8.5" × 11" (Letter size), `max-w-[816px]`, `minHeight: 1056px` (`PAGE_HEIGHT_PX` at 96 DPI).
  - Dynamic Page Breaks: Uses `ResizeObserver` on the inner sheet (`.hc-sheet`) to calculate `pageCount = Math.ceil(height / PAGE_HEIGHT_PX)`.
  - Visual Soft Page Breaks: Renders dashed dividers (`Límite de cuartilla · Fin de Página X / Inicio de Página Y`) at multiples of 1056px with `print:hidden`.
  - Margins: Supports `compacto` (`p-2 sm:p-4 md:p-5`), `normal` (`p-3 sm:p-5 md:p-8`), and `amplio` (`p-4 sm:p-8 md:p-11`), persisted in `localStorage('mediswift_letter_margin')`.
  - Id: Default `id="print-area"`, directly compatible with window print workflows.

### 1.4 Native Sheets & Templates
- **`AcheSwiftDocumentSheet.tsx`** (1,127 lines):
  - Renders sub-templates (`sol_lab`, `sol_imagen`, `sol_interconsulta`, `sol_indicaciones`, `sol_enfermeria`, `nota_evolucion`, `nota_quirurgica`, etc.).
  - Uses native `.as-doc`, `.as-header`, `.as-sec`, `.as-grid`, `.as-field`, `.as-val`, `.as-block-label`, `.as-block-body`.
- **`AcheSwiftHistoriaClinicaSheet.tsx`** (199 lines):
  - An earlier minimal prototype rendering a simplified NOM-004 note. Lacks the granular fields of AcheSwift.
- **`HistoriaClinicaAcheSwift.tsx`** (563 lines):
  - Ported form containing all 14 granular sections of AcheSwift (AHF, APNP, APP, AGO, IPAS checkboxes + textareas, EF somatometry + segmentary, Studies, Dx CIE-10/CIE-11, Prognosis, Plan, Treating Physician).
  - Currently uses legacy `.ache-swift-theme` CSS rather than canonical `.as-*` classes and lacks `LetterSheetCanvas` wrapping and auto-expanding textareas.

---

## 2. AcheSwift CSS Classes & Print Styles

### 2.1 CSS Class Hierarchy in `src/index.css` (lines 1017–1217)
- **Root Document Container**: `.as-doc`
  - `background: #fff; color: #0f172a; font-size: 12.5px; line-height: 1.4; color-scheme: light;`
- **Header**: `.as-doc .as-header`
  - `border-bottom: 2px solid #1F4E79; text-align: center;`
  - `.as-header img`: `height: 72px;`
  - `.as-header h2`: `color: #1F4E79; font-size: 16px; font-weight: 800; letter-spacing: 1.5px; text-transform: uppercase;`
  - `.as-header p`: `color: #555; font-size: 11px; font-weight: 600;`
- **Section Dividers**:
  - `.as-doc .as-sec`: Navy ribbon banner (`background: #1F4E79; color: #fff; font-weight: 700; font-size: 11px; padding: 4px 8px; margin: 8px 0 0; text-transform: uppercase;`)
  - `.as-doc .as-sub`: Cerulean sub-banner (`background: #2E75B6; color: #fff; font-size: 10px; padding: 3px 8px;`)
- **Grid Layouts**: `.as-doc .as-grid`
  - `border: 1px solid #1F4E79; border-top: none; display: grid;`
  - `.as-g2`: `grid-template-columns: 1fr 1fr;`
  - `.as-g3`: `grid-template-columns: 1fr 1fr 1fr;`
  - `.as-g4`: `grid-template-columns: 1fr 1fr 1fr 1fr;`
  - `.as-g6`: `grid-template-columns: repeat(6, 1fr);`
  - Responsive breakpoints at 900px, 640px, 480px.
- **Fields**: `.as-doc .as-field`
  - `display: flex; flex-direction: column; border-right: 1px solid #bcd; border-bottom: 1px solid #bcd; min-width: 0;`
  - `label`: `background: #D6E3F0; font-weight: 700; font-size: 9px; padding: 2px 5px; color: #1a3a5c; text-transform: uppercase;`
  - `input, textarea, select`: `border: none; background: #fff; padding: 4px 6px; font-size: 12.5px; width: 100%; outline: none; resize: none; color: #0f172a;`
  - Focus state: `background: #e8f1fa;`
- **Block Textareas**: `.as-doc .as-block-label`, `.as-doc .as-block-body`
  - `.as-block-label`: `background: #2E75B6; color: #fff; font-size: 10px; font-weight: 700; text-transform: uppercase; padding: 3px 8px; margin-top: 6px;`
  - `.as-block-body`: `border: 1px solid #1F4E79; border-top: none;`
- **Vital Signs Row**: `.as-doc .as-sv`
  - `display: grid; grid-template-columns: repeat(4, 1fr); border: 1px solid #1F4E79; border-top: none;`

### 2.2 Print Styles (`@media print` in `src/index.css` lines 1473–1513)
- Page size: `@page { margin: 1.1cm; size: letter; }`
- Hiding non-printable elements: `header, nav, aside, .print:hidden, .no-print { display: none !important; }`
- Resetting canvas:
  ```css
  .hc-sheet {
    box-shadow: none !important;
    max-width: 100% !important;
    border: none !important;
    margin: 0 auto !important;
    padding: 0 !important;
  }
  .hc-sheet input,
  .hc-sheet textarea,
  .hc-sheet select {
    border-color: #cbd5e1 !important;
    background: transparent !important;
    color: #0f172a !important;
    resize: none !important;
  }
  .as-doc, .nom-sheet, .rx-edit-sheet {
    background: #ffffff !important;
    color: #0f172a !important;
  }
  ```

---

## 3. State Management & Data Flow

### 3.1 Patient & Expediente Context
- `Patient` entity defined in `src/types.ts`:
  - Contains demographic data, `historiaClinicaNom004?: NotaMedicaNom004`, `signosVitales`, `solicitudes`, `receta`, `bitacora`, `acheSwift?: { data, rev, savedAt, source }`.
- `usePatients` (`src/hooks/usePatients.ts`):
  - Subscribes via Firestore `onSnapshot` to `collection(db, 'patients')`.
  - `savePatient(updatedPatient, audit)`: Persists changes to `doc(db, 'patients', updatedPatient.id)` using `setDoc(..., { merge: true })` and writes audit trail to `bitacora` (satisfying NOM-004 and NOM-024).

### 3.2 Note State in `HistoriaClinicaSuite.tsx`
- Initialized via `parseNotaFromPatient(patient.historiaClinicaNom004, patient.notaMedica)`.
- Has auto-save debounced at 1200ms:
  - Stores local draft in `localStorage.getItem('mediswift_draft_hc_${patient.id}')`.
  - Stores mirror payload in `ache_swift_patient_payload`.
  - Upserts draft in `clinicalNotes` collection via `upsertDraftNote`.
- Manual save via `handleSave()`:
  - Validates note with `faltaNotaClinica()`.
  - Compiles note text with `compileNotaMedicaText(nota)`.
  - Invokes `onSavePatient({ id: patient.id, historiaClinicaNom004: payload, notaMedica: compiled, historiaClinicaCompleta: true })`.
  - Emits success notification and locks section if configured.

---

## 4. UI/UX: Auto-Expanding Textareas & Autollenado Negativo

### 4.1 Auto-Expanding Textareas (Requirement R2)
- Existing `SmartTextarea.tsx` handles medical term autocompletion (e.g. "dolor de cabeza" → "cefalea") upon pressing `Tab`.
- **Finding**: It currently lacks automatic vertical height expansion.
- **Solution Strategy**: An auto-expand `SmartTextarea` (or `AutoExpandTextarea`) component using a `useRef<HTMLTextAreaElement>` and `useEffect`:
  ```tsx
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, minHeight)}px`;
  }, [value]);
  ```
  With CSS `resize: none; overflow-y: hidden;`, this completely eliminates internal scrollbars as text expands vertically across the virtual sheet.

### 4.2 Autollenado Negativo (Requirement R2)
- Function `autorellenarNegados(nota: NotaMedicaNom004)` is already implemented in `src/types/nom004.ts`:
  - Fills empty fields (`antecedentesHeredofamiliares`, `antecedentesPersonalesNoPatologicos`, `antecedentesPersonalesPatologicos`, `alergias`, `interrogatorioAparatosSistemas`) with standard negative phrases ("interrogados y negados", "sin alteraciones").
  - Preserves already populated fields without overwriting.
- `HistoriaClinicaSuite.tsx` already has `handleAutorellenarNeg` triggered by a discrete button in the header toolbar (`<Sparkles /> NEG`).

---

## 5. Dynamic Insurance Mapping Engine (Requirement R3)

### 5.1 Existing Foundation
- **`src/utils/informeHcMap.ts`**:
  - Defines `HcSourceKey` (union of all 42 clinical source fields: `nombre`, `edad`, `sexo`, `siniestro`, `poliza`, `folio`, `fechaIngreso*`, `motivoConsulta`, `padecimientoActual`, `tratamientoPlan`, `diagnostico`, `codigoCie10`, `diagnosticoCie`, `pronostico`, `estudiosAuxiliares`, `exploracionFisica`, `signosVitales`, `medicoNombre`, `medicoCedula`, etc.).
  - `HC_SOURCE_OPTIONS`: Categorized dictionary of sources for UI select dropdowns.
  - `resolveHcValue(key, patient, profile)`: Extracts and formats clinical data for any bound field.
  - `suggestHcKey(pdfField)`: Heuristic regex matching that automatically predicts HC source fields from PDF field names (e.g., `text113` → `siniestro`, `diagnostico` → `diagnosticoCie`, etc.).
  - `suggestFieldMap(pdfFieldNames)`: Automatically generates a candidate mapping for an array of fields.

### 5.2 Firestore Persistence & Admin View
- **`useInsurerFormats.ts`** (`src/hooks/useInsurerFormats.ts`):
  - Manages insurer templates in Firestore at `doc(db, 'settings', 'aseguradoras')`.
  - Supports adding formats, uploading template files (PDF/Word) to Firebase Storage (`aseguradoras/${insurerId}/${formatId}/plantilla.pdf`), and updating the `fieldMap: PdfFieldBinding[]` patch.
- **`AseguradorasAdminView.tsx`** (`src/views/AseguradorasAdminView.tsx`):
  - Embedded in `GeneralSettingsView.tsx` (`#plantillas-aseguradoras`).
  - Allows admins to upload PDF formats and launches `PdfFormFieldEditor.tsx`.
- **`PdfFormFieldEditor.tsx`** (`src/components/insurance/PdfFormFieldEditor.tsx`):
  - Uses `pdf-lib` via `inspectPdfForm` to inspect all form fields in an uploaded PDF.
  - Generates intelligent mapping suggestions via `suggestHcKey`.
  - Provides dropdown interface to associate each PDF field with an HC source key.
  - Saves configurations directly to Firebase Firestore.

---

## 6. Build Setup & TypeScript Verification

- **Scripts in `package.json`**:
  - `"dev"`: `"vite"`
  - `"build"`: `"node scripts/bundle-ache-firebase.mjs && npm run build:cie10 && node scripts/build-ache-mirror.mjs && tsc -b && vite build"`
- **Verification Result**:
  - `npx tsc -b` executed and exited with code 0 (zero TypeScript errors).
