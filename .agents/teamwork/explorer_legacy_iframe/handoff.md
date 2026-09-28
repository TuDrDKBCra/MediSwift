# Handoff Report: AcheSwift Legacy Iframe Investigation

**Agent**: `explorer_legacy_iframe`  
**Working Directory**: `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_legacy_iframe`  
**Date**: 2026-09-27  
**Scope**: Legacy AcheSwift application (`public/ache-swift-his`, `c:\Users\Jose\OneDrive\Desktop\ache-swift`), HTML/CSS/JS served in iframe, redundant UI elements, scrollbar mechanics, style injection options, and GEMINI.md compliance.

---

## 1. Observation

### 1.1 Source Files and Mount Location
- **Iframe Component in MediSwift**:
  - File: `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\components\clinical\AcheSwiftIframe.tsx`
  - Lines 104–109:
    ```tsx
    <iframe
      ref={iframeRef}
      src="/ache-swift-his/index.html?doc=hc&embedded=1"
      className="w-full h-full border-0 absolute inset-0"
      title="Ache-Swift Historia Clínica"
    />
    ```
- **Parent Container in HistoriaClinicaSuite**:
  - File: `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\components\clinical\HistoriaClinicaSuite.tsx`
  - Lines 1690:
    ```tsx
    <main ref={mainScrollRef} className="flex-1 min-h-0 overflow-y-auto w-full p-1 sm:p-2 md:p-3 pb-24 md:pb-6 hc-desk bg-slate-100 dark:bg-slate-950">
    ```
  - Lines 1827–1831:
    ```tsx
    ) : (
      <div className="w-full h-[1200px] shadow-sm rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden relative">
        <AcheSwiftIframe patient={patient} />
      </div>
    )}
    ```
- **Filesystem Locations of AcheSwift**:
  - Primary integration clone: `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\public\ache-swift-his/`
    - Documented in `CLONE.md`: *"Esta carpeta es el clon de integración con MediSwift. El original intacto está en `public/ache-swift/` y en https://ache-swift.web.app. Los cambios para el HIS y el iframe de MediSwift se hacen aquí. `npm run build` no vuelve a copiar el original encima de este clon."*
    - Documented in `scripts/build-ache-mirror.mjs`: *"Ya no pisa el clon con el original. Solo asegura que exista public/ache-swift-his y el puente HIS."*
  - Intact mirror: `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\public\ache-swift/`
  - Standalone Git repository: `c:\Users\Jose\OneDrive\Desktop\ache-swift/` (Remote `https://github.com/TuDrDKBCra/ache-swift.git`, branch `main`, clean).
  - Server configuration in `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\firebase.json` (lines 106–117):
    Configures `/ache-swift-his/**` with `X-Frame-Options: SAMEORIGIN` and `frame-ancestors: 'self'`.

### 1.2 Served HTML, CSS, and JS
- **Served Entrypoint**: `public/ache-swift-his/index.html` (645,995 bytes).
- **Scripts Loaded**:
  - `his-system.js` (line 111)
  - `resumen-engine.js` (line 112)
  - `consulta-flow.js` (line 113)
  - `session-profile.js` (line 114)
  - `hc-ped-rn.js` (line 115)
  - `medicos-catalog.js` (line 116)
  - `expediente-hub.js` (line 117)
  - `quality-suite.js` (line 118, defer)
  - `boot-idle.js` (line 119, defer)
  - `his-bridge.js` (line 130)
- **Styles Loaded**:
  - Inline stylesheet in `<head>` (lines 26–91) defining `#hospital_security_gate_modal` suppression and `html.embed-hc` rules.
  - `shell.css` (line 125, 133,374 bytes).
  - `mobile-portrait.css` (line 127, 5,992 bytes).

### 1.3 URL Parameter Bug (`embed` vs `embedded`)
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
  - Line 2471–2474:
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
- In `src/components/clinical/AcheSwiftIframe.tsx` line 106:
  `src="/ache-swift-his/index.html?doc=hc&embedded=1"`
  - Observation: `AcheSwiftIframe.tsx` passes `embedded=1`, while `index.html` tests for `embed === '1'`. Consequently, `embed-hc` is never added automatically upon initialization.

### 1.4 Redundant UI Elements in the Iframe
Inside `public/ache-swift-his/index.html`:
1. **Left Navigation Rail / Patient Bar**:
   - Lines 139–233: `<aside class="his-patient-bar app-left-rail no-print" id="his_patient_bar">` containing "Ache-Swift", "Historia clínica", user label, and tabs for "Pacientes", "Historia clínica", "Recepción", "Configuración".
   - Line 234: `<button type="button" class="rail-reopen-fab no-print" id="btn_rail_reopen">☰</button>`.
   - Redundancy: MediSwift already has its global navigation bar, sidebar, and patient management.
2. **Top Header Toolbar**:
   - Lines 237–255: `<header class="toolbar" role="banner" hidden aria-hidden="true">`.
   - Redundancy: MediSwift already provides the header.
3. **Floating Tools Reopen Button**:
   - Lines 2191–2194: `<button type="button" class="tools-rail-open no-print" id="tools_rail_open">Tools</button>`.
4. **Patient Context Bar**:
   - Lines 1219–1234: `<div class="doc-context-bar no-print" id="doc_context_bar">` displaying "Paciente en consulta", patient name, autosave indicator, and "Previa" button.
   - Redundancy: MediSwift's `HistoriaClinicaSuite.tsx` (lines 1381–1416) and `TelemetryGlanceBar` already display patient demographics, allergies, folio, and save indicators.
5. **Sticky Clinical Quick Nav Bar**:
   - Lines 1237–1246: `<nav class="as-clinical-quick-nav no-print" id="as_clinical_quick_nav">` displaying "Alt+1 Ficha", "Alt+2 Motivo", "Alt+3 Antecedentes", etc.
   - Redundancy: MediSwift already provides `ClinicalSectionNavRail` (line 1695 in `HistoriaClinicaSuite.tsx`) and the mobile section navigator (line 1760).
6. **Right Tools Sidebar**:
   - Lines 2077–2188: `<aside class="doc-sidebar no-print" id="doc_sidebar">` with tools for patient search, undo/redo, edit/view toggle, local save, prefill, insurance reports, publish, and print.
   - Redundancy: MediSwift's `ClinicalEditorToolbar` (lines 1791/1852) and `SectionLockActions` (line 1624) manage editing, saving to Firebase Firestore, and printing.
7. **Banners & Modals**:
   - Line 257: `<div class="prefill-banner" id="prefill_banner">`
   - Line 1214: `<div class="readonly-banner" id="readonly_banner">`
   - Line 2196: `<aside class="resumen-dual-panel no-print" id="resumen_dual_panel">`
   - Line 2247: `<div class="toast" id="toast">`
   - Redundancy: MediSwift handles toast notifications and banners natively in React.

### 1.5 Scrollbars and Overflow Geometry
1. **Double Scrollbar Phenomenon**:
   - **Outer Scrollbar**: `HistoriaClinicaSuite.tsx` (line 1690) wraps the suite in `<main ref={mainScrollRef} className="flex-1 min-h-0 overflow-y-auto ...">`.
     At line 1828, it gives the iframe container a fixed height of `h-[1200px]`. Because 1200px exceeds typical viewport heights (e.g., 700px–900px), `<main>` displays a vertical scrollbar.
   - **Inner Scrollbar**: In `public/ache-swift-his/shell.css`:
     - Lines 1679–1683:
       ```css
       body.app-view-documento {
         overflow: hidden;
         height: var(--app-vh, 100dvh);
         max-height: var(--app-vh, 100dvh);
       }
       ```
     - Lines 1824–1833:
       ```css
       body.app-view-documento .app-main {
         min-width: 0;
         min-height: 0;
         height: 100%;
         overflow-x: hidden;
         overflow-y: auto;
         padding: 6px 12px 20px;
         background: var(--bg);
         overscroll-behavior: contain;
       }
       ```
     Because the form content inside `#print-area` exceeds 1200px, `.app-main` triggers its own vertical scrollbar.
     Result: Two active vertical scrollbars appear simultaneously.
2. **Left/Right Margins and Padding Causing Lateral Offset**:
   - In `public/ache-swift-his/shell.css`:
     - Line 1320: `:root { --tools-w: 288px; --patient-w: 220px; }`
     - Lines 1684–1699:
       ```css
       body.app-view-documento .app-shell {
         display: grid;
         grid-template-columns: minmax(0, 1fr) var(--tools-w);
         margin: 0 0 0 var(--patient-w);
         height: var(--app-vh, 100dvh);
         ...
       }
       ```
     Even when `.his-patient-bar` is hidden via CSS, `.app-shell` still reserves a 220px margin on the left (`margin-left: var(--patient-w)`).
     Furthermore, `.app-shell` reserves 288px on the right (`grid-template-columns: minmax(0, 1fr) var(--tools-w)`).
     Inside `AcheSwiftIframe.tsx` lines 82–89:
     ```javascript
     style.innerHTML = `
       .his-patient-bar, .lr-nav, .sb-panel-head, .lr-brand, header { display: none !important; }
       .app-main { left: 0 !important; top: 0 !important; padding: 0 !important; }
       #print-area { margin-top: 0 !important; }
       body { background: transparent !important; }
     `;
     ```
     This injected CSS fails to reset `.app-shell`'s `margin-left` or `grid-template-columns`, causing a huge 220px blank void on the left and 288px void or sidebar on the right, squeezing the form into a narrow strip and causing layout breakage on smaller screens.

### 1.6 Current Styling Injection Mechanisms
- `AcheSwiftIframe.tsx` lines 80–93 attempts two mechanisms on `iframeRef.current.onload`:
  1. `iframeWindow.postMessage({ type: 'INJECT_EMBEDDED_CSS' }, '*')` -> Note: No listener for `INJECT_EMBEDDED_CSS` exists in `index.html`!
  2. Direct DOM injection via `iframeWindow.document.head.appendChild(style)`. Because the iframe is served from `/ache-swift-his/index.html` on the same host origin (`SAMEORIGIN`), this synchronous DOM manipulation succeeds.
- In addition, styles can be applied directly in:
  1. `public/ache-swift-his/shell.css`
  2. `public/ache-swift-his/index.html` (improving `.embed-hc` or creating an embedded mode)
  3. A dedicated static file: `public/ache-swift-his/embedded.css` linked conditionally or unconditionally.

### 1.7 GEMINI.md Compliance
- `GEMINI.md` Rule 1 mandates:
  - *"Documentos Médicos: Todo componente que represente un documento oficial (Nota de evolución, Historia Clínica, Recetas) DEBE renderizarse simulando una hoja blanca de impresión. Usa SIEMPRE el contenedor LetterSheetCanvas y aplica fielmente las clases CSS nativas de AcheSwift: .as-doc, .as-header, .as-sec, .as-grid, .as-field, .as-val."*
- Currently:
  - Other formats (solicitudes, interconsultas) render via `LetterSheetCanvas` wrapping `AcheSwiftDocumentSheet.tsx`.
  - For `activeDocumentId === 'hc'`, `HistoriaClinicaSuite.tsx` switches to `<AcheSwiftIframe patient={patient} />` enclosed in `<div className="w-full h-[1200px] ...">`.
  - Inside the iframe, AcheSwift's own `#print-area` simulates a white sheet using `.doc-panel`, `.header`, `.sec`, `.grid`, `.field`.
  - In `embed-hc` mode (line 73–82 of `index.html`), `#print-area` is styled with `max-width: 210mm; margin: 20px auto 40px; background: #fff; box-shadow: 0 10px 40px rgba(15, 23, 42, 0.12); padding: 16mm 14mm 20mm; min-height: 297mm; border-radius: 2px;`, matching the physical print sheet dimensions.

---

## 2. Logic Chain

1. **Premise 1 (Source of Truth)**:
   The iframe content is served exclusively from `public/ache-swift-his/index.html` on the same origin (Observation 1.1). `CLONE.md` and `build-ache-mirror.mjs` explicitly establish that `public/ache-swift-his/` is the dedicated integration clone and is preserved during builds.
2. **Premise 2 (Cause of Redundant Elements)**:
   `index.html` has a built-in `.embed-hc` mechanism designed to hide the left rail, header, sidebar, and panels (Observation 1.2), but it is keyed to `?embed=1` (Observation 1.3). `AcheSwiftIframe.tsx` invokes `?embedded=1`, preventing `embed-hc` from ever triggering. Additionally, even if `.embed-hc` were applied, `.doc-context-bar`, `.as-clinical-quick-nav`, and `.tools-rail-open` were not included in `.embed-hc`'s display: none rules.
3. **Premise 3 (Cause of Double Scrollbars)**:
   In `HistoriaClinicaSuite.tsx`, the outer `<main>` has `overflow-y-auto` while the iframe wrapper has a hardcoded height of `1200px`. Inside the iframe, `shell.css` gives `.app-main` a fixed `height: 100%` with `overflow-y: auto`. This creates two independently scrolling containers in the same viewport direction (Observation 1.5).
4. **Premise 4 (Cause of Responsiveness Collapse and Lateral Offsets)**:
   In `shell.css`, `body.app-view-documento .app-shell` imposes `margin-left: var(--patient-w)` (220px) and `grid-template-columns: minmax(0, 1fr) var(--tools-w)` (288px) (Observation 1.5). When the left rail and sidebar headers are hidden without resetting `.app-shell`'s grid and margin, 508px of screen width is squandered, leaving the clinical sheet severely compressed and causing layout overflow on standard displays.
5. **Deduction & Action Plan**:
   To eliminate double scrollbars, eliminate redundant UI, and achieve full responsiveness:
   - Synchronize query parameters to pass `embed=1` (or accept both `embed=1` and `embedded=1`).
   - In `public/ache-swift-his/` (in `shell.css` or `index.html`), establish complete `.embed-hc` rules that:
     - Set `.his-patient-bar, .app-left-rail, #his_patient_bar, .rail-reopen-fab, #btn_rail_reopen, .tools-rail-open, #tools_rail_open, .toolbar, header, .doc-context-bar, #doc_context_bar, .as-clinical-quick-nav, #as_clinical_quick_nav, .doc-sidebar, #doc_sidebar, .prefill-banner, .readonly-banner, .toast` to `display: none !important`.
     - Reset `.app-shell` to `margin: 0 !important; width: 100% !important; max-width: 100% !important; display: block !important; height: auto !important; min-height: 100% !important; padding: 0 !important; grid-template-columns: none !important;`.
     - Reset `.app-main` to `margin: 0 !important; padding: 0 !important; width: 100% !important; max-width: 100% !important; height: auto !important; min-height: 100% !important; overflow: visible !important;`.
     - Center `#print-area` or `.wrap` as a responsive paper sheet (`max-width: 816px; margin: 16px auto 32px; box-shadow: 0 4px 24px rgba(15,23,42,0.12); background: #ffffff;`).
   - Decide between two scroll architectures:
     - **Option A (Iframe handles scroll, React delegates)**: The iframe takes `w-full h-[calc(100vh-...)]` (or flex-1 h-full), outer container has `overflow-hidden`, and the single vertical scrollbar is inside the iframe.
     - **Option B (React handles scroll, Iframe auto-resizes)**: The iframe dynamically matches the content height (`height: auto`), iframe has `overflow: hidden`, and the single vertical scrollbar is on MediSwift's outer `<main>`.
     *(Option A is generally the most robust and performant for large DOM documents like AcheSwift, avoiding layout thrashing across iframe boundaries).*
   - In `AcheSwiftIframe.tsx`, update the container styling from fixed `h-[1200px]` to flex/h-full without fixed pixel heights, and inject reinforced styles via `contentDocument` as defense-in-depth.

---

## 3. Caveats

- **No Caveats on Origin**: Verified that `/ache-swift-his/` is served from the same domain origin, allowing direct `contentDocument` interaction without cross-origin exceptions.
- **Standalone Repo Independence**: Changes should be made to `public/ache-swift-his/` and MediSwift React components, NOT to `c:\Users\Jose\OneDrive\Desktop\ache-swift` or `public/ache-swift/` (the intact mirror).
- **Print Styles**: Care must be taken so that hiding UI elements in embedded mode does not hide `.print-running-header` or printable contents when `window.print()` is triggered.

---

## 4. Conclusion

The legacy AcheSwift iframe integration suffers from three primary, solvable defects:
1. **Query Param & Embed Class Desynchronization**: `embedded=1` is sent instead of `embed=1`, causing built-in embed cleanup in `index.html` not to trigger.
2. **Double Scrollbars**: Caused by `h-[1200px]` on the React container inside an `overflow-y-auto` `<main>`, paired with `.app-main { height: 100%; overflow-y: auto; }` inside the iframe.
3. **Redundant Elements and Margin Distortion**: The left rail (220px) and right sidebar (288px) impose hardcoded CSS grid/margin structures on `.app-shell` that remain active even if the elements themselves are hidden, compressing the clinical sheet and leaving redundant bars visible (`.doc-context-bar`, `.as-clinical-quick-nav`, `#doc_sidebar`).

Remediation requires localized CSS and TSX updates in:
1. `public/ache-swift-his/index.html` & `public/ache-swift-his/shell.css`
2. `src/components/clinical/AcheSwiftIframe.tsx`
3. `src/components/clinical/HistoriaClinicaSuite.tsx`

---

## 5. Verification Method

1. **Codebase Inspection**:
   - Verify `public/ache-swift-his/index.html` line 94 and 2474 for `embed=1`.
   - Verify `src/components/clinical/AcheSwiftIframe.tsx` line 106 for iframe `src`.
   - Verify `src/components/clinical/HistoriaClinicaSuite.tsx` line 1828 for `h-[1200px]`.
2. **Build Verification**:
   - Run `npm run build` from `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad` to verify that `tsc -b` and `vite build` complete with zero errors.
