# Handoff Report — React Container Investigation (`HistoriaClinicaSuite.tsx` & `AcheSwiftIframe.tsx`)

**Explorer**: explorer_react_container  
**Timestamp**: 2026-09-27T23:18:00Z  
**Scope**: React layout hierarchy, scroll container analysis, double scrollbar origin, props/event bridge, and responsiveness.

---

## 1. Observation

### 1.1 Complete Layout & Scroll Hierarchy (Top to Bottom)
1. **Window / Root (`src/index.css` lines 6-13)**:
   ```css
   html, body {
     margin: 0;
     padding: 0;
     overflow: hidden;
     position: fixed;
     width: 100%;
     height: 100%;
   }
   ```
   *Verified*: The global window and body are locked to `overflow: hidden; position: fixed`. The browser window never scrolls.

2. **App Shell (`src/App.tsx` lines 537, 608, 630)**:
   - Line 537: `<div className="fixed inset-0 w-screen ... flex flex-col overflow-hidden has-mobile-nav">`
   - Line 608: `<div id="contenido-principal" className="flex-1 flex overflow-hidden min-h-0" tabIndex={-1}>`
   - Line 630: `<div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">`
   *Verified*: Root layout has zero scrollbars; all containers are flex columns with `overflow: hidden`.

3. **Workspace Router (`src/components/layout/AppMainContent.tsx` line 235, 259)**:
   - Line 235: `<div className="flex-1 flex flex-col overflow-hidden min-h-0 min-w-0">`
   - Line 259: `<UrgenciasWorkspace ... />`

4. **Urgencias Workspace (`src/components/layout/UrgenciasWorkspace.tsx` lines 202-298)**:
   - Line 202: `<div className="flex-1 flex flex-col overflow-hidden min-w-0">`
   - Line 204: `<div className="flex flex-col flex-1 overflow-hidden min-h-0">`
   - Line 217: `<PatientBanner ... compact={true} />` (Header with patient demographics)
   - Line 243: `<HisModuleNav ... strip />` (Navigation pills: Hub, Signos, Nota, etc.)
   - Lines 256-265:
     ```tsx
     <main
       id={`panel-${activeTab}`}
       role="tabpanel"
       aria-labelledby={`tab-${activeTab}`}
       className={`flex-1 min-h-0 min-w-0 ${
         hcFocus
           ? 'overflow-hidden p-0 pb-16 md:pb-0'
           : 'overflow-y-auto overscroll-contain p-2 sm:p-3 lg:p-4 pb-20 md:pb-6'
       } ${theme.content}`}
     >
     ```
     *Verified*: When `activeTab === 'nota'` (`hcFocus = true`), `UrgenciasWorkspace` specifically applies `overflow-hidden p-0 pb-16 md:pb-0`.
   - Lines 286-298:
     ```tsx
     {activeTab === 'nota' && (
       <div className="w-full h-full min-h-0 flex flex-col overflow-hidden">
         <ClinicalErrorBoundary fallbackTitle="No se pudo cargar la Historia Clínica">
           <Suspense fallback={<div className="p-6 text-sm opacity-70">Cargando historia clínica…</div>}>
           <HistoriaClinicaSuite
             patient={activePatient}
             onSave={handleSavePatient}
             theme={theme}
             readOnly={tabReadOnly}
             profile={uiProfile}
           />
           </Suspense>
         </ClinicalErrorBoundary>
       </div>
     )}
     ```

5. **Historia Clínica Suite (`src/components/clinical/HistoriaClinicaSuite.tsx`)**:
   - Line 1372: Root container:
     ```tsx
     <div className={`flex flex-col w-full min-h-0 h-full ${
       isFullScreen ? `fixed inset-0 z-50 p-2 sm:p-3 overflow-hidden ${theme.bg}` : ''
     }`}>
     ```
   - Line 1381: `<header className="shrink-0 relative z-40 bg-white dark:bg-slate-900 border-b border-[#cbd5e1] dark:border-slate-800 px-2 py-1 space-y-1">`
   - Line 1690:
     ```tsx
     <main ref={mainScrollRef} className="flex-1 min-h-0 overflow-y-auto w-full p-1 sm:p-2 md:p-3 pb-24 md:pb-6 hc-desk bg-slate-100 dark:bg-slate-950">
     ```
     **[OUTER SCROLLBAR SOURCE]**: `<main ref={mainScrollRef}>` has `overflow-y-auto`.
   - Line 1691: Grid layout:
     ```tsx
     <div className={`w-full ${isSplitInsuranceOpen ? 'max-w-[1680px]' : 'max-w-[1360px]'} mx-auto min-w-0 grid grid-cols-1 lg:grid-cols-12 gap-3 items-start`}>
     ```
   - Line 1694: Left navigation rail (`ClinicalSectionNavRail`) taking `lg:col-span-4 xl:col-span-3 lg:sticky lg:top-1`.
   - Line 1760: Mobile horizontal section rail (`block lg:hidden sticky top-0`).
   - Line 1788: Right column taking `lg:col-span-8 xl:col-span-9 min-w-0 w-full space-y-3`.
   - Lines 1790-1809: `ClinicalEditorToolbar` (docked top, sticky).
   - Lines 1827-1831:
     ```tsx
     ) : (
       <div className="w-full h-[1200px] shadow-sm rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden relative">
         <AcheSwiftIframe patient={patient} />
       </div>
     )}
     ```
     **[HARDCODED HEIGHT]**: Line 1828 forces a fixed height of `1200px` on the iframe wrapper.

6. **Iframe Wrapper (`src/components/clinical/AcheSwiftIframe.tsx` lines 102-111)**:
   ```tsx
   return (
     <div className="w-full h-full bg-[#f1f5f9] dark:bg-slate-900 rounded-xl overflow-hidden relative shadow-inner">
       <iframe
         ref={iframeRef}
         src="/ache-swift-his/index.html?doc=hc&embedded=1"
         className="w-full h-full border-0 absolute inset-0"
         title="Ache-Swift Historia Clínica"
       />
     </div>
   );
   ```

7. **Inside Iframe Document (`public/ache-swift-his/index.html`)**:
   - Lines 36-41 (`shell.css` / embedded mode):
     ```css
     html.embed-hc, html.embed-hc body {
       background: #d5dee8 !important;
       overflow: auto !important;
       height: auto !important;
       min-height: 100%;
     }
     ```
   - Lines 73-80:
     ```css
     html.embed-hc #print-area {
       display: block !important;
       max-width: 210mm;
       margin: 20px auto 40px;
       background: #fff;
       box-shadow: 0 10px 40px rgba(15, 23, 42, 0.12);
       padding: 16mm 14mm 20mm;
       min-height: 297mm;
     }
     ```
   - Total content height inside `#print-area`: typically 2500px to 4200px.
   - **[INNER SCROLLBAR SOURCE]**: Because the iframe viewport is locked to 1200px, the ~3500px document overflows the iframe window, generating the inner vertical scrollbar.

---

### 1.2 URL Query Parameter & Embedded Mode Defect
- In `AcheSwiftIframe.tsx` line 106:
  `src="/ache-swift-his/index.html?doc=hc&embedded=1"`
- In `public/ache-swift-his/index.html`:
  - Line 94:
    ```javascript
    if (new URLSearchParams(location.search).get('embed') === '1') {
      document.documentElement.classList.add('embed-hc');
      document.addEventListener('DOMContentLoaded', function () {
        document.body.classList.add('embed-hc');
      });
    }
    ```
  - Line 2471-2475:
    ```javascript
    function isEmbedHc() {
      try {
        return document.documentElement.classList.contains('embed-hc') ||
          new URLSearchParams(location.search).get('embed') === '1';
      } catch (e) {
        return false;
      }
    }
    ```
  - Lines 13110-13115:
    ```javascript
    const params = new URLSearchParams(window.location.search);
    const folio = params.get('folio');
    const nombre = params.get('nombre');
    if (folio || nombre) {
      payload = { folio: folio || '', id: folio || '', nombre: nombre || '' };
    }
    ```
*Critical Discrepancy*:
`AcheSwiftIframe.tsx` passes `embedded=1`, but `index.html` strictly checks `embed=1`!
Because of this mismatch:
1. `document.documentElement.classList.contains('embed-hc')` is `false`.
2. `isEmbedHc()` returns `false`.
3. The embedded CSS rules (`html.embed-hc .app-left-rail, #his_patient_bar, header.toolbar { display: none !important; }`) are never activated on page load.
4. `setAppView` doesn't lock to `'documento'`, risking returning to `'menu'`.
5. Folio and patient name are not passed in query params (`folio=${patient.id}&nombre=${encodeURIComponent(patient.nombre)}`).

---

### 1.3 Communication & Event Bridge in `AcheSwiftIframe.tsx`
- **Props accepted**:
  ```ts
  interface Props {
    patient: Patient;
  }
  ```
  `onSave`, `theme`, `isDark`, `readOnly`, `profile`, `triggerNotification` are not accepted or forwarded.
- **Message Listener (lines 12-42)**:
  - Listens for `event.data.type === 'ACHE_SWIFT_DATA_SAVED'`.
  - Directly writes `event.data.payload` to Firestore collection `hc_pacientes_global` (`await setDoc(doc(db, 'hc_pacientes_global', patientId), { data: event.data.payload, updatedAt: ... }, { merge: true })`).
  - Does NOT call `props.onSave` on MediSwift patient model.
  - Does NOT update `/patients` collection directly or notify the parent component that patient data changed.
- **Outbound Sync to Iframe (lines 53-73)**:
  - Dispatches `iframeWindow.postMessage({ type: 'MEDISWIFT_PATIENT_UPDATED', payload }, '*')`.
  - Only populates: `{ id, folio, nombre, edad, sexo, fechaNacimiento, data }`.
  - OMITTED from payload: `historiaClinicaNom004` (vital medical fields: motivo, padecimiento, antecedentes, IPAS, exploracion, diagnostico, plan), `signosVitales`, `aseguradora`, `alergias`.
  - Dispatches `ACHE_SWIFT_SET_DOC_TIPO` (`value: 'doc_hc'`).
- **Onload Fallback CSS Injection (lines 79-93)**:
  - Injects ad-hoc style tag:
    ```css
    .his-patient-bar, .lr-nav, .sb-panel-head, .lr-brand, header { display: none !important; }
    .app-main { left: 0 !important; top: 0 !important; padding: 0 !important; }
    #print-area { margin-top: 0 !important; }
    body { background: transparent !important; }
    ```
  - Misses `.rail-reopen-fab`, `#btn_rail_reopen`, `.top-nav-return-bar`, `.doc-context-bar`, `#cmd_palette`, etc.

---

### 1.4 Redundant UI Elements & Broken Section Navigation
- **Duplicate Elements**:
  1. Patient Header: MediSwift already renders `PatientBanner` (name, age, sex, bed, insurance) and `ClinicalSectionNavRail` (allergies, vitals). Inside the iframe, AcheSwift renders `#his_patient_bar` and `.doc-context-bar` unless properly hidden.
  2. Redundant Toolbar: `HistoriaClinicaSuite.tsx` renders `ClinicalEditorToolbar` (lines 1790-1809) with buttons (Bold, Italic, Signs, CIE-10, Prescription). These buttons only affect `activeTextareaRef` in React (which is null when the iframe is mounted).
- **Broken Section Navigation**:
  - `ClinicalSectionNavRail` (and the mobile horizontal section bar) has items targeting IDs: `'sec-identificacion'`, `'sec-motivo'`, `'sec-padecimiento'`, `'sec-ahf'`, `'sec-apnp'`, `'sec-app'`, `'sec-alergias'`, `'sec-ago'`, `'sec-somatometria'`, `'sec-ipas'`, `'sec-ef'`, `'sec-auxiliares'`, `'sec-diagnostico'`, `'sec-pronostico-plan'`, `'sec-firma'`.
  - `scrollToSection` (lines 819-836) executes `document.getElementById(id)` in the React DOM.
  - When `activeDocumentId === 'hc'`, none of those IDs exist in the React DOM. They are inside the iframe document under AcheSwift section IDs (`as_sec_ficha`, `as_sec_motivo`, `as_sec_antecedentes`, `as_sec_signos`, `as_sec_ef`, `as_sec_dx`, `as_sec_plan`). Clicking section buttons in the React nav rail has zero effect!

---

### 1.5 Responsiveness Breakdown
- **Desktop (>= 1024px, `lg+`)**:
  - Grid: `lg:grid-cols-12`. Left rail takes 3-4 columns; main column takes 8-9 columns.
  - Outer `<main>` height is ~600px, but right column child has `h-[1200px]`, causing an outer scrollbar.
  - Iframe has 1200px height, but content is ~3500px, causing an inner scrollbar.
- **Mobile & Tablet (< 1024px)**:
  - Left rail is hidden (`hidden lg:block`).
  - Mobile section rail is displayed (`block lg:hidden sticky top-0`), but buttons are non-functional.
  - Container maintains fixed `h-[1200px]`. On a mobile screen with viewport height ~650px, this results in an awkward scroll trap: touch swipes inside the iframe scroll the inner document, but swiping the edges scrolls the outer `<main>`.

---

## 2. Logic Chain

1. **Premise 1**: MediSwift's global architecture (`src/index.css`, `App.tsx`, `UrgenciasWorkspace.tsx`) is a fixed viewport application shell (`overflow: hidden; position: fixed; inset: 0`).
2. **Premise 2**: In `HistoriaClinicaSuite.tsx` line 1690, `<main ref={mainScrollRef}>` has `overflow-y-auto` and a dynamic height (`flex-1 min-h-0`) of approximately 500px to 650px.
3. **Premise 3**: Inside `<main>`, line 1828 wraps `<AcheSwiftIframe>` in a `div` with explicit class `h-[1200px]`.
4. **Deduction 1 (Outer Scrollbar)**: Because content height (1200px + toolbar + margins > 1300px) exceeds available height (~600px), `<main>` is forced to render a vertical scrollbar.
5. **Premise 4**: Inside `AcheSwiftIframe`, the `<iframe>` is styled with `w-full h-full border-0 absolute inset-0`, giving it an effective viewport of 1200px height.
6. **Premise 5**: Inside `public/ache-swift-his/index.html`, the clinical document `#print-area` contains 15 detailed NOM-004 sections that cumulatively measure ~2500px to 4200px.
7. **Deduction 2 (Inner Scrollbar)**: Because document content (~3500px) exceeds the iframe viewport (1200px), the iframe's internal document renders a vertical scrollbar.
8. **Conclusion on Double Scrollbar**: Two independent scroll containers (`<main>` at ~600px containing a 1200px element, and `<iframe>` at 1200px containing a 3500px element) are stacked, generating two concurrent vertical scrollbars.
9. **Deduction 3 (Single Scrollbar Solution)**:
   - To achieve a single scrollbar in MediSwift's fixed-shell layout, `<main>` must not scroll when displaying the iframe (`overflow-hidden`, `h-full flex flex-col`).
   - The iframe container must be given `flex-1 min-h-0 h-full w-full` (replacing `h-[1200px]`).
   - The iframe becomes the SOLE scroll container, filling the entire viewport below the React header and scrolling naturally without double scrollbars or nested scroll traps.
10. **Deduction 4 (Embedded Mode Repair)**:
    - Changing `src="/ache-swift-his/index.html?doc=hc&embedded=1"` to `src="/ache-swift-his/index.html?doc=hc&embed=1&folio=${patient.id}&nombre=${encodeURIComponent(patient.nombre || '')}"` immediately satisfies `new URLSearchParams(location.search).get('embed') === '1'`.
    - This activates `html.embed-hc`, which automatically removes the redundant left rail, return bar, floating hamburger button, and patient bar.

---

## 3. Caveats

1. **Format Switcher (`activeDocumentId`)**:
   `HistoriaClinicaSuite.tsx` supports multiple formats (Historia Clínica `hc`, Nota de evolución `nota_evolucion`, etc.). When `activeDocumentId !== 'hc'`, it renders `AcheSwiftDocumentSheet` inside `LetterSheetCanvas` (native React). That native React view relies on `<main>` having `overflow-y-auto`.
   *Actionable implication*: The removal of `overflow-y-auto` (or setting `overflow-hidden`) on `<main>` should be conditional:
   `isIframeActive = activeDocumentId === 'hc'` -> apply `overflow-hidden h-full flex flex-col`; otherwise keep `overflow-y-auto`.
2. **AcheSwift Clone vs Original**:
   `public/ache-swift-his/` is a mirror managed by `scripts/build-ache-mirror.mjs`. Edits directly in `public/ache-swift-his/` are preserved unless a full fresh snapshot is taken, but styling adjustments can also be injected via `AcheSwiftIframe.tsx` or clean CSS in `ache-swift-his`.
3. **Split Insurance Viewer (`isSplitInsuranceOpen`)**:
   When split view is open, the grid switches to `xl:grid-cols-2`. The iframe container must adapt responsively to 50% width on `xl` screens while retaining full height.

---

## 4. Conclusion

The double scrollbar and UI redundancies stem from three specific root causes:
1. **Double Scroll Container**: `<main ref={mainScrollRef}>` has `overflow-y-auto`, and line 1828 hardcodes `h-[1200px]`. This forces `<main>` to scroll at ~600px while the iframe simultaneously scrolls at 1200px for its ~3500px content.
2. **Query Parameter Typo (`embedded=1` vs `embed=1`)**: `AcheSwiftIframe.tsx` passes `?doc=hc&embedded=1`, while `ache-swift-his/index.html` line 94 checks for `?embed=1`. This prevents AcheSwift's native `embed-hc` stylesheet from hiding redundant bars and menus.
3. **Incomplete Data & Event Pipeline**: `AcheSwiftIframe.tsx` sends partial patient data (omitting NOM-004 fields and vitals) via `postMessage`, and saves to `hc_pacientes_global` without triggering `props.onSave` or syncing to the `/patients` collection. Additionally, the React toolbar and section nav rail are disconnected from the iframe's internal DOM.

---

## 5. Verification Method

### 5.1 Independent Code Verification
1. Inspect `src/components/clinical/HistoriaClinicaSuite.tsx`:
   - Line 1690: verify `<main ref={mainScrollRef} className="flex-1 min-h-0 overflow-y-auto ...">`.
   - Line 1828: verify `<div className="w-full h-[1200px] ...">`.
2. Inspect `src/components/clinical/AcheSwiftIframe.tsx`:
   - Line 106: verify `src="/ache-swift-his/index.html?doc=hc&embedded=1"`.
   - Lines 81-89: verify injected style selector list.
3. Inspect `public/ache-swift-his/index.html`:
   - Line 94: verify `new URLSearchParams(location.search).get('embed') === '1'`.
   - Line 36-65: verify `html.embed-hc` selectors.

### 5.2 Build Verification Command
Run TypeScript check and project build to ensure complete stability:
```bash
npm run build
```
Expected output:
- `Firebase bundle created successfully`
- `CIE-10 catalog ready`
- `tsc -b` passes with 0 errors
- `vite build` generates production bundle in `dist/`.
