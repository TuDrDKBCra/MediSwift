# Handoff Report: AcheSwift Iframe Integration & Architecture Survey

## Features Discovered
| # | Category | Feature | Description | Inputs | Outputs | Error Behavior | Discovered Via |
|---|----------|---------|-------------|--------|---------|----------------|----------------|
| 1 | Iframe Hosting | React Iframe Wrapper (`AcheSwiftIframe.tsx`) | Renders `<iframe>` embedding AcheSwift HIS clone, synchronizes patient via postMessage, intercepts saved data to persist into Firebase Firestore | `patient: Patient` | Embedded DOM iframe, Firestore write to `hc_pacientes_global` | Catches Firestore write errors in console | `src/components/clinical/AcheSwiftIframe.tsx:8-111` |
| 2 | Iframe Hosting | Fixed-Height Container (`HistoriaClinicaSuite.tsx`) | Wraps `AcheSwiftIframe` inside a fixed `h-[1200px]` box with `overflow-hidden` | `patient: Patient`, `activeDocumentId === 'hc'` | Rendered div container `h-[1200px]` | Fixed height conflicts with variable document length, forcing internal scrolling | `src/components/clinical/HistoriaClinicaSuite.tsx:1828` |
| 3 | Embedded Styling | Query Parameter Embedded Trigger | Activates `.embed-hc` class in `index.html` to hide left-rail, top return bar, cmd palette, and modals | URL param `embed=1` | Adds `embed-hc` to `document.documentElement` and `document.body` | Fails silently if query param is named `embedded=1` instead of `embed=1` | `public/ache-swift-his/index.html:94-99` |
| 4 | Embedded Styling | Built-in Embed CSS (`shell.css` / `index.html`) | Sets `#print-area` to A4/Letter white sheet (`max-width: 210mm`, margin auto, white bg, shadow) | `.embed-hc` class on `html` | Paper sheet layout simulation | Default `background: #d5dee8` clashing with React theme `#f1f5f9` / `#020617` | `public/ache-swift-his/index.html:36-91` |
| 5 | postMessage IPC | Patient Sync (`MEDISWIFT_PATIENT_UPDATED`) | Pushes demographics, vitals, somatometry, and NOM-004 fields from React into AcheSwift | `{ type: 'MEDISWIFT_PATIENT_UPDATED', payload: patientData }` | Triggers `cargarPayloadMediSwift()` inside iframe | Silently ignored if payload missing | `public/ache-swift-his/index.html:13066-13072`, `AcheSwiftIframe.tsx:63-66` |
| 6 | postMessage IPC | Document Type Selector (`ACHE_SWIFT_SET_DOC_TIPO`) | Switches active clinical form inside AcheSwift (e.g. `doc_hc`, `nota_evolucion`, `interconsulta`) | `{ type: 'ACHE_SWIFT_SET_DOC_TIPO', value: string }` | Calls `onLeftRailTipoDocChange(val)` | Silently ignored if `onLeftRailTipoDocChange` not defined | `public/ache-swift-his/index.html:13073-13075`, `AcheSwiftIframe.tsx:70-72` |
| 7 | postMessage IPC | Clinical Data Persistence (`ACHE_SWIFT_DATA_SAVED`) | Dispatches patient form state from iframe to parent window and BroadcastChannel when user saves or auto-syncs | Form submit / `emitirSincronizacionMediSwift()` | `{ type: 'ACHE_SWIFT_DATA_SAVED', patientId, payload, timestamp }` | Fails if parent listener is missing or unmounted | `public/ache-swift-his/index.html:13243-13264`, `AcheSwiftIframe.tsx:15-38` |
| 8 | postMessage IPC | Remote Print Command (`ACHE_SWIFT_PRINT`) | Triggers native browser print dialog for the clinical document rendered inside the iframe | `{ type: 'ACHE_SWIFT_PRINT' }` | Calls `window.print()` inside iframe context | Prints whole window if print CSS not isolated | `public/ache-swift-his/index.html:13079-13081` |
| 9 | postMessage IPC | Fill Negative Antecedents (`ACHE_SWIFT_RELLENAR_NEG`) | Autopopulates all empty personal/heredofamilial history fields with "Negados" | `{ type: 'ACHE_SWIFT_RELLENAR_NEG' }` | Calls `rellenarVacios()` inside iframe | Silently ignored if function missing | `public/ache-swift-his/index.html:13082-13084` |
| 10 | postMessage IPC | Open New Note (`ACHE_SWIFT_NEW_DOC`) | Resets active form fields to prepare a blank clinical note | `{ type: 'ACHE_SWIFT_NEW_DOC' }` | Calls `abrirNuevoDocumento()` | Silently ignored if function missing | `public/ache-swift-his/index.html:13076-13078` |
| 11 | Cross-Tab IPC | BroadcastChannel Bridge | Synchronizes patient data across browser tabs and popup windows | Channel `ache_swift_mediswift_bridge` | Propagates `ACHE_SWIFT_DATA_SAVED` and `MEDISWIFT_PATIENT_UPDATED` | Fallback to `localStorage` event if BroadcastChannel unsupported | `public/ache-swift-his/his-bridge.js:6-42`, `src/services/acheSwiftSyncService.ts:15-134` |
| 12 | Navigation | Section Nav Rail (`ClinicalSectionNavRail`) | React sidebar listing sections 1-13 with completion status | User clicks section pill | Calls `scrollToSection(id)` | `document.getElementById(id)` fails because target IDs are inside iframe DOM | `src/components/clinical/HistoriaClinicaSuite.tsx:819-837, 1695-1747` |
| 13 | Document Redundancy | Quick Nav Bar (`.as-clinical-quick-nav`) | Sticky navigation pills inside AcheSwift (Alt+1 Ficha, Alt+2 Motivo, etc.) | Rendered DOM inside iframe | Visual pill bar duplicating React's `ClinicalSectionNavRail` | Not hidden by `.embed-hc` styles | `public/ache-swift-his/index.html:1237-1246` |
| 14 | Document Redundancy | Patient Context Bar (`.doc-context-bar`) | Sub-header inside AcheSwift displaying "Paciente en consulta" and status | Rendered DOM inside iframe | Duplicate patient info already provided by React header | Hidden only when `.embed-hc` is active | `public/ache-swift-his/index.html:1218-1234` |
| 15 | Document Redundancy | Tools Sidebar (`.doc-sidebar` / `#doc_sidebar`) | Right-side panel with "Buscar paciente" and AI snippets | Rendered DOM inside iframe | 300px sidebar crowding the workspace | Hidden by `.embed-hc`, but leaves 300px blank grid column if `.app-shell` not un-gridded | `public/ache-swift-his/index.html:2077-2100`, `shell.css:1684-1702` |
| 16 | Same-Origin Access | Direct DOM & Style Access | Direct synchronous DOM manipulation, stylesheet injection, and bounding rect measurement | Same origin (`http://localhost:5173` or `mediswift-hospital.firebaseapp.com`) | `iframe.contentDocument`, `iframe.contentWindow` accessible with 0 CORS restrictions | Never throws DOMException as both share origin | `src/components/clinical/AcheSwiftIframe.tsx:82-89` |
| 17 | Build Automation | Mirror Builder Script (`build-ache-mirror.mjs`) | Verifies `public/ache-swift-his` exists, injects `his-bridge.js` and script tag into `index.html` | Executed during `npm run build` | Overwrites `public/ache-swift-his/his-bridge.js` | Overwrites custom code in `his-bridge.js` unless updated in script | `scripts/build-ache-mirror.mjs:21-79` |
| 18 | Build Automation | CIE-10 Catalog Builder (`build:cie10`) | Downloads and parses CIE-10 catalog into `public/data/cie10-catalog.json` (10,982 codes) | Executed during `npm run build` | Generates 628 KB JSON catalog | Network failure fallback to local cache | `scripts/build-cie10-catalog.mjs` |

## Edge Cases
| # | Feature | Input | Observed Behavior |
|---|---------|-------|-------------------|
| 1 | Query Param Discrepancy | `src="/ache-swift-his/index.html?doc=hc&embedded=1"` | `index.html` checks `location.search.get('embed') === '1'`. Because `embedded` has two extra letters, `embed-hc` is NEVER activated automatically on page load. |
| 2 | Double Scrollbars | Page viewport < 1400px with iframe `h-[1200px]` | React's `<main>` shows an outer scrollbar for the 1200px box; inside the iframe, `.app-main` shows an inner scrollbar for the 3000px clinical document. Nested scroll trap occurs. |
| 3 | Section Navigation Rail Failure | Clicking "Exploración" in `ClinicalSectionNavRail` | `scrollToSection('sec-ef')` calls `document.getElementById('sec-ef')` in the parent React DOM, which returns `null` because the elements are inside the iframe. |
| 4 | Left & Right Dead Margins | Iframe loaded without `.app-shell` reset | `shell.css` applies `margin: 0 0 0 var(--patient-w)` (260px blank space on left) and `grid-template-columns: minmax(0,1fr) var(--tools-w)` (300px blank space on right). |
| 5 | Background Color Clash | Loading iframe in Dark Mode or Slate theme | `index.html` specifies `background: #d5dee8 !important`, creating an abrupt gray-blue square inside MediSwift's dark/light workspace instead of blending seamlessly. |
| 6 | Dynamic Content Resize | User expands physical exam text or adds 10 medications | The content height changes from 2200px to 3500px. Fixed height iframe either cuts off content or forces inner scrollbar unless `ResizeObserver` dynamically resizes the iframe. |
| 7 | Windows Build ENOTEMPTY | Running `npm run build` (`vite build`) on Windows | Vite fails in `prepareOutDir` with `ENOTEMPTY: Directory not empty: dist\ache-swift-mirror` due to leftover `node_modules` inside `public/ache-swift-mirror` being copied into `dist/`. |

---

# 5-Component Handoff Report

## 1. Observation
1. **Iframe Mount & Props**:
   - In `src/components/clinical/HistoriaClinicaSuite.tsx:1828-1830`:
     ```tsx
     <div className="w-full h-[1200px] shadow-sm rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden relative">
       <AcheSwiftIframe patient={patient} />
     </div>
     ```
   - In `src/components/clinical/AcheSwiftIframe.tsx:103-110`:
     ```tsx
     <div className="w-full h-full bg-[#f1f5f9] dark:bg-slate-900 rounded-xl overflow-hidden relative shadow-inner">
       <iframe
         ref={iframeRef}
         src="/ache-swift-his/index.html?doc=hc&embedded=1"
         className="w-full h-full border-0 absolute inset-0"
         title="Ache-Swift Historia Clínica"
       />
     </div>
     ```
2. **Query Parameter Discrepancy**:
   - `AcheSwiftIframe.tsx:106` passes `embedded=1`.
   - `public/ache-swift-his/index.html:94` and `:2473` evaluate:
     ```javascript
     if (new URLSearchParams(location.search).get('embed') === '1') {
       document.documentElement.classList.add('embed-hc');
       ...
     ```
   - Verbatim check in `:2473-2474`:
     ```javascript
     return document.documentElement.classList.contains('embed-hc') ||
       new URLSearchParams(location.search).get('embed') === '1';
     ```
     `embedded=1` does not match `embed=1`.
3. **Scrollbar Root Cause in CSS**:
   - Parent container in `HistoriaClinicaSuite.tsx:1690`:
     ```tsx
     <main ref={mainScrollRef} className="flex-1 min-h-0 overflow-y-auto w-full p-1 sm:p-2 md:p-3 pb-24 md:pb-6 hc-desk bg-slate-100 dark:bg-slate-950">
     ```
   - Iframe document in `public/ache-swift-his/shell.css:1680-1683`:
     ```css
     body.app-view-documento {
       overflow: hidden;
       height: var(--app-vh, 100dvh);
       max-height: var(--app-vh, 100dvh);
     }
     ```
   - And in `shell.css:1824-1833`:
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
4. **postMessage IPC Contracts**:
   - In `public/ache-swift-his/index.html:13066-13086`:
     Listens for:
     - `MEDISWIFT_PATIENT_UPDATED` -> `cargarPayloadMediSwift(data.payload)`
     - `ACHE_SWIFT_SET_DOC_TIPO` -> `onLeftRailTipoDocChange(data.value)`
     - `ACHE_SWIFT_NEW_DOC` -> `abrirNuevoDocumento()`
     - `ACHE_SWIFT_PRINT` -> `window.print()`
     - `ACHE_SWIFT_RELLENAR_NEG` -> `rellenarVacios()`
   - In `public/ache-swift-his/index.html:13256-13258`:
     Dispatches:
     - `window.parent.postMessage({ type: 'ACHE_SWIFT_DATA_SAVED', patientId: folio, payload: formData, timestamp: Date.now() }, '*')`
5. **Redundant Elements in DOM**:
   - `public/ache-swift-his/index.html:1237-1246`: `<nav class="as-clinical-quick-nav no-print" id="as_clinical_quick_nav">` renders pills `<button class="as-quick-nav-pill">... Ficha, Motivo, Antecedentes, Signos, Exploración, Diagnóstico, Plan</button>`. This is NOT hidden by `html.embed-hc` in lines 42-66.
   - `shell.css:1684-1699`: `body.app-view-documento .app-shell` sets `margin: 0 0 0 var(--patient-w)` and `grid-template-columns: minmax(0, 1fr) var(--tools-w)`. Even when the left rail and sidebar are `display: none`, the grid layout reserves empty margins on both sides.
6. **Build Verification**:
   - `npx tsc -b` exited with code 0.
   - `npm run test:ache-swift` executed 54 tests across modules M01-M12: 54/54 passed (100%).
   - `npm run test` executed 65 E2E tests across modules M01-M18: 65/65 passed (100%).
   - `npm run build` failed during `emptyDir` in `vite build` due to `ENOTEMPTY: \\?\C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\dist\ache-swift-mirror` caused by `node_modules` inside `public/ache-swift-mirror`.
   - `npx vite build --emptyOutDir=false` built successfully in 8.63s with exit code 0.

## 2. Logic Chain
1. **Origin Analysis**: Both the React host application and the iframe target (`/ache-swift-his/index.html`) are served from the exact same protocol, hostname, and port (`window.location.origin`). Because they share the identical origin, the browser enforces ZERO cross-origin restrictions: `iframe.contentDocument` and `iframe.contentWindow` are fully readable and writable by React synchronously upon load.
2. **Failure of Embed Styles**: In `AcheSwiftIframe.tsx`, line 106 requested `src="/ache-swift-his/index.html?doc=hc&embedded=1"`. Inside `index.html`, lines 94 and 2473 specifically check `new URLSearchParams(location.search).get('embed') === '1'`. Because of the `embed` vs `embedded` typo, `document.documentElement.classList.add('embed-hc')` never ran. The fallback style injection attempted in `AcheSwiftIframe.tsx:82-89` was incomplete: it hid `.sb-panel-head` but not `#doc_sidebar`, `#as_clinical_quick_nav`, or `.doc-context-bar`, and it did not override the CSS grid columns and margins on `.app-shell`.
3. **Double Scrollbar Derivation**:
   - React's `<main>` container has `overflow-y-auto`.
   - The wrapper around the iframe has fixed height `h-[1200px]`.
   - Inside the iframe, `shell.css` locks `body` to `100dvh` and gives `.app-main` `overflow-y: auto`.
   - An average clinical history requires between 2000px and 3500px of vertical space.
   - Because 3500px > 1200px, `.app-main` inside the iframe scrolls vertically.
   - Because 1200px + React headers > user screen height (typically 768px-900px), React's `<main>` also scrolls vertically.
   - Result: Two active vertical scrollbars simultaneously visible and fighting for mouse-wheel focus.
4. **Resolution Strategy**:
   - By leveraging same-origin access, the iframe's height can be made **seamless**:
     - Remove `h-[1200px]` from React; set iframe height dynamically via state `style={{ height: contentHeight }}`.
     - In the iframe document, set `html, body, .app-shell, .app-main { overflow: hidden !important; height: auto !important; }`.
     - Attach a `ResizeObserver` in React to `iframe.contentDocument.getElementById('print-area')` (or `body`) to update `contentHeight` smoothly whenever fields expand or collapse.
     - React's `<main ref={mainScrollRef} className="overflow-y-auto">` becomes the sole, natural scrollbar.
     - The left rail (`ClinicalSectionNavRail`) stays `sticky top-1` throughout the entire scroll.

## 3. Caveats
1. `public/ache-swift` must remain completely untouched ("El original no se toca"). All enhancements must target `public/ache-swift-his/` and React components.
2. `scripts/build-ache-mirror.mjs` overwrites `public/ache-swift-his/his-bridge.js` on build if run from fresh snapshot. Any modifications to `his-bridge.js` must also be kept in sync inside `scripts/build-ache-mirror.mjs`.
3. `public/ache-swift-mirror` is an obsolete directory containing an old `node_modules` folder that causes Windows `ENOTEMPTY` errors when Vite tries to wipe `dist/`. Cleaning or excluding this directory from Vite public copy is recommended.
4. In extreme cases where `ResizeObserver` is unsupported (very old browsers), a fallback polling or postMessage height reporter (`window.parent.postMessage({ type: 'ACHE_SWIFT_RESIZE', height })`) ensures robustness.

## 4. Conclusion
The integration between MediSwift React and AcheSwift can be made 100% unified, seamless, and free of double scrollbars by implementing:
1. **Parameter Unification**: Update `AcheSwiftIframe.tsx` to pass `?doc=hc&embed=1` (and update `index.html` to accept both `embed=1` and `embedded=1` for backward compatibility).
2. **Seamless Height Architecture (Single Parent Scrollbar)**:
   - Make `AcheSwiftIframe` dynamically set its height to `contentHeight` using a `ResizeObserver` on the iframe's `#print-area`.
   - Set `overflow: hidden !important; height: auto !important;` on `html.embed-hc, body.embed-hc, .app-shell, .app-main`.
   - Remove `h-[1200px]` fixed constraint in `HistoriaClinicaSuite.tsx`.
3. **Visual Cleanup in Embed Mode**:
   - Hide redundant elements: `.as-clinical-quick-nav`, `.doc-context-bar`, `.app-left-rail`, `#doc_sidebar`, `#readonly_banner`.
   - Reset `.app-shell` to `margin: 0 !important; grid-template-columns: 1fr !important; width: 100% !important;`.
   - Set iframe background to `transparent !important`.
4. **Bidirectional Scroll & Navigation Integration**:
   - Enable React's `ClinicalSectionNavRail` to scroll into view elements inside `iframe.contentDocument` by calculating their relative offset.
5. **IPC Expansion**:
   - Support `ACHE_SWIFT_PRINT`, `ACHE_SWIFT_RELLENAR_NEG`, and `ACHE_SWIFT_HEIGHT_SYNC` events across the bridge.

## 5. Verification Method
1. **TypeScript Verification**:
   ```bash
   npx tsc -b
   ```
   Must exit with code 0 and 0 diagnostics.
2. **Automated E2E Test Suites**:
   ```bash
   npm run test:ache-swift
   npm run test
   ```
   Must pass all 54/54 and 65/65 unit and integration tests.
3. **Production Bundle Verification**:
   ```bash
   npm run build
   ```
   Must generate production assets in `dist/` without errors.
4. **Visual & Scrollbar Inspection**:
   - Mount `HistoriaClinicaSuite` in a browser window.
   - Inspect computed styles: verify only ONE vertical scrollbar exists on the parent window/`<main>`.
   - Verify the iframe document has NO inner vertical scrollbar (`overflow-y: hidden`).
   - Scroll from top to bottom: verify smooth continuous scrolling and sticky behavior of `ClinicalSectionNavRail`.
   - Verify left rail, context bar, and right tools panel inside the iframe are cleanly hidden without blank margin dead space.
