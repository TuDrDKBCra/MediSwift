# Handoff Report: Milestone 1 Strategy — AcheSwift HIS Iframe & Shell CSS Optimization

**Agent**: `explorer_m1_1`  
**Working Directory**: `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_m1_1`  
**Date**: 2026-09-27  
**Mission**: Formulate the exact, line-by-line strategy for `public/ache-swift-his/index.html` and `public/ache-swift-his/shell.css` to:
1. Accept both `embed=1` and `embedded=1` in query parameters.
2. Hide redundant legacy UI elements in embed mode.
3. Reset `.app-shell` to remove the 220px left margin and 288px right column grid, delivering 100% document width.
4. Disable the internal vertical scrollbar on `.app-main` and `body`/`html` so the document flows naturally and reports its real height.
5. Preserve letter-sheet canvas `#print-area` styling adhering strictly to `GEMINI.md`.

---

## 1. Observation

### 1.1 Query Parameter Disconnect (`embed` vs `embedded`)
- **File**: `public/ache-swift-his/index.html`
  - Lines 93–99:
    ```javascript
    try {
      if (new URLSearchParams(location.search).get('embed') === '1') {
        document.documentElement.classList.add('embed-hc');
        document.addEventListener('DOMContentLoaded', function () {
          document.body.classList.add('embed-hc');
        });
      }
    } catch (e) {}
    ```
  - Lines 2471–2478:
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
- **File**: `src/components/clinical/AcheSwiftIframe.tsx`
  - Line 106:
    ```tsx
    src="/ache-swift-his/index.html?doc=hc&embedded=1"
    ```
- **Direct Observation**: The React wrapper passes `embedded=1`, whereas `index.html` exclusively queries `get('embed') === '1'`. Consequently, the embedded mode class `embed-hc` is never attached to `<html>` or `<body>` upon initialization.

---

### 1.2 Redundant Elements Escaping Embed Suppression
Inside `public/ache-swift-his/index.html`, lines 42–66 currently define:
```css
  html.embed-hc .app-left-rail,
  html.embed-hc #his_patient_bar,
  html.embed-hc .top-nav-return-bar,
  html.embed-hc .rail-reopen-fab,
  html.embed-hc #btn_rail_reopen,
  html.embed-hc #historial_panel,
  html.embed-hc #recepcion_panel,
  html.embed-hc #config_panel,
  html.embed-hc #fab_quick,
  html.embed-hc .fab-quick,
  html.embed-hc header.toolbar,
  html.embed-hc .skip-link,
  html.embed-hc #cmd_palette,
  html.embed-hc #papelera_panel,
  html.embed-hc #hospital_security_gate_modal,
  html.embed-hc .doc-context-bar,
  html.embed-hc .doc-sidebar,
  html.embed-hc #doc_sidebar,
  html.embed-hc #his_work_panel,
  html.embed-hc .his-work-panel,
  html.embed-hc [data-menu-section="pendientes"],
  html.embed-hc #toast,
  html.embed-hc .toast {
    display: none !important;
  }
```
Inspection of the DOM in `public/ache-swift-his/index.html` reveals several critical redundant elements that are **missing** from this selector:
1. **`.as-clinical-quick-nav` / `#as_clinical_quick_nav`** (Lines 1237–1246):
   `<nav class="as-clinical-quick-nav no-print" id="as_clinical_quick_nav">` renders a sticky bar with buttons `Alt+1 Ficha`, `Alt+2 Motivo`, etc. Directly duplicates MediSwift's `ClinicalSectionNavRail`.
2. **`.tools-rail-open` / `#tools_rail_open`** (Lines 2191–2194):
   `<button type="button" class="tools-rail-open no-print" id="tools_rail_open">` renders a floating tab labeled "Tools".
3. **`#doc_context_bar`** (Lines 1219–1234):
   Only the class `.doc-context-bar` is targeted; the ID selector `#doc_context_bar` must be included for CSS specificity parity.
4. **`.prefill-banner` / `#prefill_banner`** (Lines 257–263):
   `<div class="prefill-banner" id="prefill_banner">`
5. **`.readonly-banner` / `#readonly_banner`** (Line 1214):
   `<div class="readonly-banner" id="readonly_banner">`
6. **`.resumen-dual-panel` / `#resumen_dual_panel`** (Lines 2196–2243):
   `<aside class="resumen-dual-panel no-print" id="resumen_dual_panel">`
7. **`.his-patient-bar`** (Line 139):
   `<aside class="his-patient-bar app-left-rail no-print" id="his_patient_bar">`
8. **`.toolbar` / `header`** (Line 237):
   `<header class="toolbar" role="banner">`

---

### 1.3 Shell Layout Grid & Margins Imposing 508px Lateral Dead Space
- **File**: `public/ache-swift-his/shell.css`
  - Line 1320:
    ```css
    :root { --chrome-h: 72px; --tools-w: 288px; --patient-w: 220px; --patient-w-collapsed: 56px; }
    ```
  - Lines 1684–1699:
    ```css
    body.app-view-documento .app-shell {
      display: grid;
      grid-template-columns: minmax(0, 1fr) var(--tools-w);
      grid-template-rows: 1fr;
      align-items: stretch;
      gap: 0;
      max-width: none;
      width: auto;
      margin: 0 0 0 var(--patient-w);
      padding: 0;
      height: var(--app-vh, 100dvh);
      max-height: var(--app-vh, 100dvh);
      min-height: 0;
      transition: grid-template-columns .2s ease;
      box-sizing: border-box;
    }
    ```
- **Direct Observation**:
  - `margin: 0 0 0 var(--patient-w)` forces a `220px` blank margin on the left side of the screen even when `#his_patient_bar` is hidden.
  - `grid-template-columns: minmax(0, 1fr) var(--tools-w)` allocates a `288px` empty right column for the sidebar even when `#doc_sidebar` is hidden.
  - Total wasted horizontal space: `220px + 288px = 508px`, crushing `#print-area` into an off-center strip and causing severe overflow on displays under 1400px.

---

### 1.4 Internal Vertical Scrollbars and JavaScript Viewport Traps
- **File**: `public/ache-swift-his/shell.css`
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
- **File**: `public/ache-swift-his/index.html`
  - Lines 2353–2373:
    ```javascript
    function updateAppViewportHeight() {
      try {
        let h = window.innerHeight || document.documentElement.clientHeight || 800;
        if (window.visualViewport && window.visualViewport.height) {
          h = Math.round(window.visualViewport.height);
        }
        if (h < 320) h = 320;
        document.documentElement.style.setProperty('--app-vh', h + 'px');
        const rail = document.getElementById('his_patient_bar');
        if (rail) {
          rail.style.height = h + 'px';
          rail.style.maxHeight = h + 'px';
        }
        const shell = document.getElementById('app_shell');
        if (shell && document.body.classList.contains('app-view-documento')) {
          shell.style.height = h + 'px';
          shell.style.maxHeight = h + 'px';
        }
      } catch (e) {}
    }
    ```
- **Direct Observation**:
  - `shell.css` clamps `body` to `100dvh` and forces `.app-main` to `overflow-y: auto`.
  - Concurrently, `updateAppViewportHeight()` continuously overrides `#app_shell` with inline styles: `shell.style.height = h + 'px'; shell.style.maxHeight = h + 'px'`.
  - Together with the outer scroll container in MediSwift's React shell (`HistoriaClinicaSuite.tsx:1690` `<main className="overflow-y-auto">`), this causes a persistent **double scrollbar** and scroll trap.

---

### 1.5 LetterSheetCanvas Proportions and GEMINI.md Compliance
- **File**: `GEMINI.md` Rule 1 mandates:
  > "Documentos Médicos: Todo componente que represente un documento oficial (Nota de evolución, Historia Clínica, Recetas) DEBE renderizarse simulando una hoja blanca de impresión. Usa SIEMPRE el contenedor LetterSheetCanvas y aplica fielmente las clases CSS nativas de AcheSwift: .as-doc, .as-header, .as-sec, .as-grid, .as-field, .as-val."
- **File**: `src/components/clinical/LetterSheetCanvas.tsx`:
  - Lines 21–22: Proporción 8.5" × 11" (816px × 1056px a 96 DPI estándar).
  - Lines 108–118: `max-w-[816px]`, `minHeight: 1056px`, `bg-white`, `text-slate-900`, `shadow-xl`, `rounded-md`, `border border-slate-300 dark:border-slate-700`.
- **File**: `public/ache-swift-his/index.html`:
  - Lines 1248–1320: `#print-area` contains `#doc_hc`, `.header` (with logo), `.sec#as_sec_ficha`, `.sec#as_sec_motivo`, etc., using native `.grid`, `.field`, `label`, `input`, and `textarea`.
  - Lines 1252–1260: `.print-running-header` and `.print-running-footer` for physical page printing.

---

## 2. Logic Chain

1. **Premise 1 (Query Parameter Ingestion)**:
   By updating both the bootstrap script (`index.html:94`) and `isEmbedHc()` (`index.html:2471`) to evaluate `sp.get('embed') === '1' || sp.get('embedded') === '1'`, the embedded styling activates seamlessly regardless of whether the host passes `embed=1` or `embedded=1`.
2. **Premise 2 (Cascade & Specificity for Redundancies)**:
   Adding `.as-clinical-quick-nav`, `#as_clinical_quick_nav`, `.tools-rail-open`, `#tools_rail_open`, `.doc-context-bar`, `#doc_context_bar`, `.prefill-banner`, `.readonly-banner`, and `.toast` to the `display: none !important; visibility: hidden !important; pointer-events: none !important;` rule eliminates all duplicate UI elements that clash with MediSwift's React header and navigation rail.
3. **Premise 3 (Margin & Grid Elimination)**:
   By resetting `.app-shell` and `#app_shell` with `margin: 0 !important; width: 100% !important; max-width: 100% !important; display: block !important; grid-template-columns: 1fr !important; height: auto !important; max-height: none !important;`, the 220px left margin and 288px right column disappear completely. The document sheet receives 100% of the available width.
4. **Premise 4 (Scrollbar Elimination & Real Height Reporting)**:
   Setting `overflow: hidden !important; height: auto !important; max-height: none !important;` on `html` and `body`, combined with `overflow: visible !important; height: auto !important; max-height: none !important;` on `.app-main` and `.wrap`, dismantles all inner scrollbars.
   Adding `if (typeof isEmbedHc === 'function' && isEmbedHc()) return;` in `updateAppViewportHeight()` prevents JavaScript from applying inline heights to `#app_shell`.
   As a direct consequence, `#print-area` expands naturally to its true height, allowing React's `ResizeObserver` to read accurate dimensions and eliminating the inner scrollbar entirely.
5. **Premise 5 (LetterSheetCanvas Paper Realism)**:
   Setting `#print-area` to `max-width: 816px !important; min-height: 1056px !important; margin: 16px auto 32px !important; background: #ffffff !important; border: 1px solid #cbd5e1 !important; border-radius: 6px !important; box-shadow: 0 4px 24px -2px rgba(15, 23, 42, 0.12), 0 2px 6px -1px rgba(15, 23, 42, 0.08) !important;` renders a faithful LetterSheetCanvas simulation conforming 100% to GEMINI.md Rule 1.
   Setting `html` and `body` background to `transparent !important` blends the iframe smoothly into MediSwift's theme (`bg-slate-100 dark:bg-slate-950`).

---

## 3. Concrete Line-by-Line Implementation Strategy

### 3.1 Changes in `public/ache-swift-his/index.html`

#### Edit 1: Query Parameter Bootstrap in `<head>` (Lines 93–100)
- **Target Lines**: 93–100
- **Replacement Content**:
```javascript
  try {
    const searchParams = new URLSearchParams(location.search);
    if (searchParams.get('embed') === '1' || searchParams.get('embedded') === '1') {
      document.documentElement.classList.add('embed-hc');
      document.addEventListener('DOMContentLoaded', function () {
        document.body.classList.add('embed-hc');
      });
    }
  } catch (e) {}
```

#### Edit 2: Complete Embed Stylesheet in `<head>` (Lines 35–91)
- **Target Lines**: 35–91
- **Replacement Content**:
```css
  /* Editor embebido en MediSwift: solo la hoja clínica LetterSheetCanvas */
  html.embed-hc,
  html.embed-hc body,
  body.embed-hc,
  html.embed-hc body.app-view-documento,
  body.embed-hc.app-view-documento {
    background: transparent !important;
    overflow: hidden !important;
    overflow-x: hidden !important;
    overflow-y: hidden !important;
    height: auto !important;
    max-height: none !important;
    min-height: 100% !important;
  }

  /* Supresión estricta de elementos redundantes legacy */
  html.embed-hc .his-patient-bar,
  html.embed-hc #his_patient_bar,
  html.embed-hc .app-left-rail,
  html.embed-hc .top-nav-return-bar,
  html.embed-hc .rail-reopen-fab,
  html.embed-hc #btn_rail_reopen,
  html.embed-hc .toolbar,
  html.embed-hc header,
  html.embed-hc header.toolbar,
  html.embed-hc .doc-context-bar,
  html.embed-hc #doc_context_bar,
  html.embed-hc .as-clinical-quick-nav,
  html.embed-hc #as_clinical_quick_nav,
  html.embed-hc .doc-sidebar,
  html.embed-hc #doc_sidebar,
  html.embed-hc .tools-rail-open,
  html.embed-hc #tools_rail_open,
  html.embed-hc .prefill-banner,
  html.embed-hc #prefill_banner,
  html.embed-hc .readonly-banner,
  html.embed-hc #readonly_banner,
  html.embed-hc .toast,
  html.embed-hc #toast,
  html.embed-hc #historial_panel,
  html.embed-hc #recepcion_panel,
  html.embed-hc #config_panel,
  html.embed-hc #fab_quick,
  html.embed-hc .fab-quick,
  html.embed-hc .skip-link,
  html.embed-hc #cmd_palette,
  html.embed-hc #papelera_panel,
  html.embed-hc #hospital_security_gate_modal,
  html.embed-hc #his_work_panel,
  html.embed-hc .his-work-panel,
  html.embed-hc [data-menu-section="pendientes"],
  html.embed-hc .resumen-dual-panel,
  html.embed-hc #resumen_dual_panel {
    display: none !important;
    visibility: hidden !important;
    pointer-events: none !important;
  }

  /* Reset completo del shell: remueve margen 220px y columna 288px */
  html.embed-hc .app-shell,
  html.embed-hc #app_shell,
  html.embed-hc body.app-view-documento .app-shell,
  html.embed-hc body.app-view-menu .app-shell,
  body.embed-hc .app-shell,
  body.embed-hc #app_shell,
  body.embed-hc.app-view-documento .app-shell {
    display: block !important;
    grid-template-columns: 1fr !important;
    grid-template-rows: auto !important;
    margin: 0 !important;
    padding: 0 !important;
    width: 100% !important;
    max-width: 100% !important;
    height: auto !important;
    max-height: none !important;
    min-height: 100% !important;
    box-sizing: border-box !important;
    transition: none !important;
  }

  /* Reset completo de .app-main: sin scroll interno, flujo natural */
  html.embed-hc .app-main,
  html.embed-hc body.app-view-documento .app-main,
  body.embed-hc .app-main,
  body.embed-hc.app-view-documento .app-main {
    display: block !important;
    position: static !important;
    left: 0 !important;
    top: 0 !important;
    width: 100% !important;
    max-width: 100% !important;
    height: auto !important;
    min-height: 0 !important;
    max-height: none !important;
    margin: 0 !important;
    padding: 0 !important;
    overflow: visible !important;
    overflow-x: hidden !important;
    overflow-y: visible !important;
    background: transparent !important;
    overscroll-behavior: auto !important;
  }

  /* Reset de .wrap: contenedor transparente y neutro */
  html.embed-hc .wrap,
  html.embed-hc body.app-view-documento .app-main .wrap,
  body.embed-hc .wrap,
  body.embed-hc.app-view-documento .app-main .wrap {
    display: block !important;
    width: 100% !important;
    max-width: 100% !important;
    height: auto !important;
    margin: 0 !important;
    padding: 0 !important;
    background: transparent !important;
    box-shadow: none !important;
    border: none !important;
    border-radius: 0 !important;
    overflow: visible !important;
  }

  /* Lienzo LetterSheetCanvas: proporción tamaño carta estándar (GEMINI.md) */
  html.embed-hc #print-area {
    display: block !important;
    width: 100% !important;
    max-width: 816px !important;
    min-height: 1056px !important;
    margin: 16px auto 32px !important;
    background: #ffffff !important;
    color: #0f172a !important;
    box-shadow: 0 4px 24px -2px rgba(15, 23, 42, 0.12), 0 2px 6px -1px rgba(15, 23, 42, 0.08) !important;
    border: 1px solid #cbd5e1 !important;
    border-radius: 6px !important;
    padding: 24px 32px 36px !important;
    box-sizing: border-box !important;
  }

  @media (max-width: 860px) {
    html.embed-hc #print-area {
      max-width: 100% !important;
      margin: 8px auto 16px !important;
      padding: 16px 12px 24px !important;
      border-radius: 4px !important;
      box-shadow: 0 1px 4px rgba(15, 23, 42, 0.08) !important;
    }
  }

  @media print {
    html.embed-hc, html.embed-hc body, body.embed-hc {
      background: #ffffff !important;
      overflow: visible !important;
      height: auto !important;
    }
    html.embed-hc .app-shell,
    html.embed-hc .app-main,
    html.embed-hc .wrap {
      margin: 0 !important;
      padding: 0 !important;
      width: 100% !important;
      overflow: visible !important;
    }
    html.embed-hc #print-area {
      max-width: 100% !important;
      margin: 0 !important;
      padding: 0 !important;
      box-shadow: none !important;
      border: none !important;
      min-height: auto !important;
    }
    html.embed-hc .print-running-header,
    html.embed-hc .print-running-footer {
      display: block !important;
    }
  }
```

#### Edit 3: Guard in `updateAppViewportHeight()` (Lines 2353–2356)
- **Target Lines**: 2353–2356
- **Replacement Content**:
```javascript
function updateAppViewportHeight() {
  try {
    if (typeof isEmbedHc === 'function' && isEmbedHc()) return;
```

#### Edit 4: URL Search Parameters Guard in `isEmbedHc()` (Lines 2471–2478)
- **Target Lines**: 2471–2478
- **Replacement Content**:
```javascript
function isEmbedHc() {
  try {
    const sp = new URLSearchParams(location.search);
    return document.documentElement.classList.contains('embed-hc') ||
      document.body.classList.contains('embed-hc') ||
      sp.get('embed') === '1' ||
      sp.get('embedded') === '1';
  } catch (e) {
    return false;
  }
}
```

---

### 3.2 Changes in `public/ache-swift-his/shell.css`

#### Edit 5: Append Integration Overrides at End of `shell.css` (After Line 4097)
Append the following block to `shell.css` to guarantee cascade priority over all existing desktop view definitions:
```css
/* ==========================================================================
   ACHE-SWIFT HIS · REGLAS DE INTEGRACIÓN EMBEBIDA (embed=1 / embedded=1)
   ========================================================================== */
html.embed-hc,
html.embed-hc body,
body.embed-hc,
html.embed-hc body.app-view-documento,
body.embed-hc.app-view-documento {
  background: transparent !important;
  overflow: hidden !important;
  overflow-x: hidden !important;
  overflow-y: hidden !important;
  height: auto !important;
  max-height: none !important;
  min-height: 100% !important;
}

html.embed-hc .his-patient-bar,
html.embed-hc #his_patient_bar,
html.embed-hc .app-left-rail,
html.embed-hc .top-nav-return-bar,
html.embed-hc .rail-reopen-fab,
html.embed-hc #btn_rail_reopen,
html.embed-hc .toolbar,
html.embed-hc header,
html.embed-hc header.toolbar,
html.embed-hc .doc-context-bar,
html.embed-hc #doc_context_bar,
html.embed-hc .as-clinical-quick-nav,
html.embed-hc #as_clinical_quick_nav,
html.embed-hc .doc-sidebar,
html.embed-hc #doc_sidebar,
html.embed-hc .tools-rail-open,
html.embed-hc #tools_rail_open,
html.embed-hc .prefill-banner,
html.embed-hc #prefill_banner,
html.embed-hc .readonly-banner,
html.embed-hc #readonly_banner,
html.embed-hc .toast,
html.embed-hc #toast,
html.embed-hc #historial_panel,
html.embed-hc #recepcion_panel,
html.embed-hc #config_panel,
html.embed-hc #fab_quick,
html.embed-hc .fab-quick,
html.embed-hc .skip-link,
html.embed-hc #cmd_palette,
html.embed-hc #papelera_panel,
html.embed-hc #hospital_security_gate_modal,
html.embed-hc #his_work_panel,
html.embed-hc .his-work-panel,
html.embed-hc [data-menu-section="pendientes"],
html.embed-hc .resumen-dual-panel,
html.embed-hc #resumen_dual_panel {
  display: none !important;
  visibility: hidden !important;
  pointer-events: none !important;
}

html.embed-hc .app-shell,
html.embed-hc #app_shell,
html.embed-hc body.app-view-documento .app-shell,
html.embed-hc body.app-view-menu .app-shell,
body.embed-hc .app-shell,
body.embed-hc #app_shell,
body.embed-hc.app-view-documento .app-shell {
  display: block !important;
  grid-template-columns: 1fr !important;
  grid-template-rows: auto !important;
  margin: 0 !important;
  padding: 0 !important;
  width: 100% !important;
  max-width: 100% !important;
  height: auto !important;
  max-height: none !important;
  min-height: 100% !important;
  box-sizing: border-box !important;
  transition: none !important;
}

html.embed-hc .app-main,
html.embed-hc body.app-view-documento .app-main,
body.embed-hc .app-main,
body.embed-hc.app-view-documento .app-main {
  display: block !important;
  position: static !important;
  left: 0 !important;
  top: 0 !important;
  width: 100% !important;
  max-width: 100% !important;
  height: auto !important;
  min-height: 0 !important;
  max-height: none !important;
  margin: 0 !important;
  padding: 0 !important;
  overflow: visible !important;
  overflow-x: hidden !important;
  overflow-y: visible !important;
  background: transparent !important;
  overscroll-behavior: auto !important;
}

html.embed-hc .wrap,
html.embed-hc body.app-view-documento .app-main .wrap,
body.embed-hc .wrap,
body.embed-hc.app-view-documento .app-main .wrap {
  display: block !important;
  width: 100% !important;
  max-width: 100% !important;
  height: auto !important;
  margin: 0 !important;
  padding: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
  border: none !important;
  border-radius: 0 !important;
  overflow: visible !important;
}

html.embed-hc #print-area {
  display: block !important;
  width: 100% !important;
  max-width: 816px !important;
  min-height: 1056px !important;
  margin: 16px auto 32px !important;
  background: #ffffff !important;
  color: #0f172a !important;
  box-shadow: 0 4px 24px -2px rgba(15, 23, 42, 0.12), 0 2px 6px -1px rgba(15, 23, 42, 0.08) !important;
  border: 1px solid #cbd5e1 !important;
  border-radius: 6px !important;
  padding: 24px 32px 36px !important;
  box-sizing: border-box !important;
}

@media (max-width: 860px) {
  html.embed-hc #print-area {
    max-width: 100% !important;
    margin: 8px auto 16px !important;
    padding: 16px 12px 24px !important;
    border-radius: 4px !important;
    box-shadow: 0 1px 4px rgba(15, 23, 42, 0.08) !important;
  }
}
```

---

## 4. Caveats

1. **Same-Origin Security Boundary**:
   The iframe is served from `/ache-swift-his/index.html` on the same domain with `SAMEORIGIN` header (`firebase.json:115`), allowing direct `contentDocument` inspection and style injection without CORS or security token violations.
2. **Persistence Across Builds**:
   Verified that `scripts/build-ache-mirror.mjs` line 14 checks `if (!fs.existsSync(path.join(cloneDir, 'index.html')))`. Edits made to `public/ache-swift-his/index.html` and `public/ache-swift-his/shell.css` will **not** be overwritten by `npm run build`.
3. **Physical Printing Preservation**:
   All print-related styles keep `.print-running-header` and `.print-running-footer` intact during `@media print`, while suppressing the interactive UI shell.
4. **Standalone Repository**:
   The standalone AcheSwift repository (`c:\Users\Jose\OneDrive\Desktop\ache-swift`) and the intact mirror (`public/ache-swift/`) remain completely untouched. All modifications are strictly scoped to the integration clone `public/ache-swift-his/`.

---

## 5. Conclusion

By implementing these line-by-line changes across `public/ache-swift-his/index.html` and `public/ache-swift-his/shell.css`:
- **Dual Query Param Activation**: Both `?embed=1` and `?embedded=1` trigger full embed mode reliably.
- **Visual Redundancy Elimination**: All legacy bars, tools rails, and banners are removed, leaving only the clinical sheet.
- **Grid & Margin Reset**: The 508px lateral void is eradicated, granting 100% width and perfect centering to `#print-area`.
- **Double Scrollbar Elimination**: Inner scrollbars on `.app-main` and `body` are replaced with natural document flow, allowing the true height to be measured by React.
- **GEMINI.md Adherence**: `#print-area` strictly mimics `LetterSheetCanvas` (816px max width, 1056px min height, crisp borders, realistic paper elevation, transparent backdrop).

---

## 6. Verification Method

1. **Static Inspection**:
   - Check `public/ache-swift-his/index.html`: verify lines 93–100, lines 35–91, line 2355, and lines 2471–2478.
   - Check `public/ache-swift-his/shell.css`: verify trailing block contains the `.embed-hc` reset rules.
2. **Build Verification**:
   - Run:
     ```pwsh
     npm run build
     ```
   - Must pass with 0 TypeScript (`tsc -b`) and 0 Vite bundle errors.
3. **DOM & Styling Verification in Browser**:
   - Navigate to `/ache-swift-his/index.html?doc=hc&embedded=1` and verify:
     - `document.documentElement.classList.contains('embed-hc') === true`
     - `#his_patient_bar`, `#btn_rail_reopen`, `#as_clinical_quick_nav`, `#doc_sidebar`, `#tools_rail_open` computed `display === 'none'`.
     - `#app_shell` computed `marginLeft === '0px'` and `gridTemplateColumns === 'none'` or `'1fr'`.
     - `.app-main` computed `overflowY === 'visible'`.
     - `#print-area` computed `maxWidth === '816px'` and `backgroundColor === 'rgb(255, 255, 255)'`.
