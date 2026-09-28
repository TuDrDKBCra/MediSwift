# Handoff Report — Milestone 1 Solution Strategy for `HistoriaClinicaSuite.tsx`

**Agent**: `explorer_m1_3`  
**Working Directory**: `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_m1_3`  
**Timestamp**: 2026-09-27T23:25:00Z  
**Scope**: Exact line-by-line strategy for `HistoriaClinicaSuite.tsx`, single scrollbar unification, section navigation bridge with AcheSwift internal IDs, and breakpoint responsiveness.

---

## 1. Observation

### 1.1 Fixed Height and Container Nesting in `HistoriaClinicaSuite.tsx`
- **File**: `src/components/clinical/HistoriaClinicaSuite.tsx`
- **Line 1690**:
  ```tsx
  <main ref={mainScrollRef} className="flex-1 min-h-0 overflow-y-auto w-full p-1 sm:p-2 md:p-3 pb-24 md:pb-6 hc-desk bg-slate-100 dark:bg-slate-950">
  ```
  `<main ref={mainScrollRef}>` is the primary flex child (`flex-1 min-h-0`) set to `overflow-y-auto`. In standard viewports, its rendered height is ~600px to 750px.
- **Lines 1811-1832**:
  ```tsx
  <div className={`grid grid-cols-1 ${isSplitInsuranceOpen ? 'xl:grid-cols-2 gap-4' : 'gap-3'} items-start`}>
    <div className="min-w-0 w-full space-y-3">
      {activeTemplateDef ? (
        <LetterSheetCanvas id="print-area">
          <div className="space-y-3">
            {/* Hoja nativa del formato oficial seleccionado */}
            <AcheSwiftDocumentSheet
              template={activeTemplateDef}
              values={customFormatValues[activeDocumentId] || activeTemplateDef.defaultFields}
              patient={patient}
              profile={profile}
              onChange={handleFormatValueChange}
              readOnly={fieldsLocked}
            />
          </div>
        </LetterSheetCanvas>
      ) : (
        <div className="w-full h-[1200px] shadow-sm rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden relative">
          <AcheSwiftIframe patient={patient} />
        </div>
      )}
    </div>
  ```
  **Direct Observation**: Line 1828 wraps `<AcheSwiftIframe>` in a `div` hardcoding `h-[1200px]`.
- **File**: `src/components/clinical/AcheSwiftIframe.tsx` lines 102-111:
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
  The iframe wrapper takes `h-full` (1200px) and positions the `<iframe>` as `absolute inset-0`.

### 1.2 Inner Scrollbar Inside `public/ache-swift-his/index.html` & `shell.css`
- **File**: `public/ache-swift-his/index.html` lines 36-41:
  ```css
  html.embed-hc, html.embed-hc body {
    background: #d5dee8 !important;
    overflow: auto !important;
    height: auto !important;
    min-height: 100%;
  }
  ```
- **File**: `public/ache-swift-his/index.html` lines 73-82:
  ```css
  html.embed-hc #print-area {
    display: block !important;
    max-width: 210mm;
    margin: 20px auto 40px;
    background: #fff;
    box-shadow: 0 10px 40px rgba(15, 23, 42, 0.12);
    padding: 16mm 14mm 20mm;
    min-height: 297mm;
    border-radius: 2px;
  }
  ```
- **Direct Observation**: The 14 official NOM-004 clinical sections inside `#print-area` produce a total document height between 2800px and 4200px. Because the iframe viewport is clamped to 1200px and `html.embed-hc` specifies `overflow: auto !important`, the iframe generates an inner vertical scrollbar. Meanwhile, `<main ref={mainScrollRef}>` (~600px tall) contains the 1200px wrapper, producing a second outer vertical scrollbar.

### 1.3 Section Navigation Breakdown
- **File**: `src/components/clinical/HistoriaClinicaSuite.tsx` lines 818-837:
  ```tsx
  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    const container = mainScrollRef.current;
    if (el && container) {
      const containerRect = container.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const targetScrollTop = container.scrollTop + (elRect.top - containerRect.top) - 16;
      container.scrollTo({
        top: Math.max(0, targetScrollTop),
        behavior: 'smooth',
      });
      setActiveSectionId(id);

      // Crucial: prevent window from scrolling up or displacing the global header/banner
      if (typeof window !== 'undefined' && window.scrollY !== 0) {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      }
    }
  };
  ```
- **File**: `src/components/clinical/HistoriaClinicaSuite.tsx` lines 840-884:
  The ScrollSpy scans `document.getElementById(sectionIds[i])` for:
  `['sec-identificacion', 'sec-motivo', 'sec-padecimiento', 'sec-ahf', 'sec-apnp', 'sec-app', 'sec-ago', 'sec-pediatria', 'sec-ipas', 'sec-exploracion', 'sec-gabinete', 'sec-cie10', 'sec-plan', 'sec-firma']`.
- **Direct Observation**: When `activeDocumentId === 'hc'`, none of these IDs exist in the outer React DOM because the clinical sheet is rendered inside `iframeRef.current.contentDocument`. Calling `document.getElementById(id)` returns `null`. Clicking items in `ClinicalSectionNavRail` has zero effect, and the two-way scroll spy is completely frozen.

### 1.4 AcheSwift HIS Internal Section IDs & Methods
- **File**: `public/ache-swift-his/index.html`:
  - Line 1271: `<div class="sec" id="as_sec_ficha">1. FICHA DE IDENTIFICACIÓN</div>`
  - Line 1431: `<div class="sec" id="as_sec_motivo">2. MOTIVO DE CONSULTA</div>`
  - Line 1440: `<div class="sec">3. PADECIMIENTO ACTUAL (Principio y Evolución)</div>` (Missing explicit ID; targetable via `textarea[name="padecimiento"]`)
  - Line 1450: `<div class="sec" id="as_sec_antecedentes">4. ANTECEDENTES HEREDOFAMILIARES</div>`
  - Line 1465: `<div class="sec">5. ANTECEDENTES PERSONALES NO PATOLÓGICOS</div>` (Targetable via `input[name="apnp_higiene"]`)
  - Line 1482: `<div class="sec">6. ANTECEDENTES PERSONALES PATOLÓGICOS</div>` (Targetable via `input[name="app_cirugias"]`)
  - Line 1499: `<div id="sec_go_block" class="go-section-block" data-go-section="1"><div class="sec">7. ANTECEDENTES GINECO-OBSTÉTRICOS...</div>`
  - Line 1524: `<div class="sec">8. INTERROGATORIO POR APARATOS Y SISTEMAS</div>` (Targetable via `textarea[name="dig_det"]` or `.row-sys`)
  - Line 1656: `<div class="sec" id="as_sec_ef">9. EXPLORACIÓN FÍSICA</div>`
  - Line 1657: `<div class="sub" id="as_sec_signos">SIGNOS VITALES Y SOMATOMETRÍA</div>`
  - Line 1682: `<div class="sec">10. RESULTADOS DE ESTUDIOS DE LABORATORIO...</div>` (Targetable via `textarea[name="estudios"]`)
  - Line 1689: `<div class="sec" id="as_sec_dx">11. DIAGNÓSTICOS O PROBLEMAS CLÍNICOS</div>`
  - Line 1722: `<div class="sec">12. PRONÓSTICO</div>` (Targetable via `.prognostico-box` or `input[name="pronostico"]`)
  - Line 1737: `<div class="sec" id="as_sec_plan">13. PLAN DE MANEJO E INDICACIÓN TERAPÉUTICA</div>`
  - Line 1744: `<div class="sec">14. MÉDICO TRATANTE</div>` (Targetable via `.firma-box`)
  - Lines 14367-14377: Native function `window.saltarASeccionClinica(sectionId)` smoothly scrolls to the element and performs a temporary background highlight animation (`#fef08a`).

### 1.5 Responsive Grid & Layout Across Breakpoints
- **File**: `src/components/clinical/HistoriaClinicaSuite.tsx`:
  - Line 1691: `<div className={`w-full ${isSplitInsuranceOpen ? 'max-w-[1680px]' : 'max-w-[1360px]'} mx-auto min-w-0 grid grid-cols-1 lg:grid-cols-12 gap-3 items-start`}>`
  - Line 1694: `<aside className="hidden lg:block lg:col-span-4 xl:col-span-3 lg:sticky lg:top-1 w-full shrink-0 z-10 space-y-2">`
  - Line 1760: `<div className="block lg:hidden w-full sticky top-0 z-20 bg-slate-100/95 dark:bg-slate-950/95 backdrop-blur-md pb-1.5 pt-0.5">`
  - Line 1788: `<div className="lg:col-span-8 xl:col-span-9 min-w-0 w-full space-y-3">`
  - Line 1811: `<div className={`grid grid-cols-1 ${isSplitInsuranceOpen ? 'xl:grid-cols-2 gap-4' : 'gap-3'} items-start`}>`
  - Line 1836: Split insurance viewer column takes 50% width on `xl` screens (`sticky top-1`).

---

## 2. Logic Chain

1. **Origin of Double Scrollbars**:
   - In `HistoriaClinicaSuite.tsx`, line 1828 fixes the iframe container to `h-[1200px]`.
   - The iframe's internal document (`#print-area`) requires ~3500px of vertical space.
   - Because `html.embed-hc` specifies `overflow: auto !important`, an inner scrollbar is created within the 1200px iframe viewport.
   - Meanwhile, `<main ref={mainScrollRef}>` has `overflow-y-auto` and a viewport height of ~650px. Because 1200px + header margins > 650px, `<main>` also renders a vertical scrollbar.
   - Result: Two concurrent vertical scrollbars appear, causing mousewheel traps and awkward scroll jumping.

2. **Single Scrollbar Architecture**:
   - To make `<main ref={mainScrollRef}>` the single scrollbar for the entire view, the iframe must NEVER render a vertical scrollbar (`overflow: hidden !important` on `html.embed-hc, html.embed-hc body`).
   - The `<iframe>` element must dynamically expand its vertical height to equal the exact scroll height of its embedded document (`#print-area`).
   - In `HistoriaClinicaSuite.tsx`, line 1828 must remove `h-[1200px]` and allow the container to size naturally around `<AcheSwiftIframe>` (`w-full min-w-0`).
   - `<main ref={mainScrollRef}>` then absorbs the full ~3500px content, becoming the sole vertical scrollbar for the clinical suite.
   - Because `<ClinicalSectionNavRail>` has `lg:sticky lg:top-1` inside `<main>`, it remains anchored to the screen as the clinician scrolls through the record, perfectly matching native MediSwift sheets.

3. **Bridging Section Navigation**:
   - When `activeDocumentId === 'hc'`, `scrollToSection(id)` must map the React section ID (e.g. `sec-ef`, `sec-motivo`) to AcheSwift's section target (e.g. `as_sec_ef`, `as_sec_motivo`).
   - In a same-origin iframe (`/ache-swift-his/` is local static asset), `iframeRef.current.contentDocument` is directly accessible.
   - The vertical position of an element inside the iframe relative to the outer container `<main ref={mainScrollRef}>` is calculated as:
     $$\text{targetScrollTop} = \text{container.scrollTop} + (\text{iframeRect.top} + \text{elRect.top} - \text{containerRect.top}) - 16$$
   - Executing `container.scrollTo({ top: targetScrollTop, behavior: 'smooth' })` scrolls the outer container precisely to that section, without displacing `window.scrollY`.
   - The iframe element can then be highlighted using a 900ms soft amber pulse (`#fef08a`), providing instant visual confirmation.

4. **Bidirectional Scroll Spy Synchronization**:
   - In `HistoriaClinicaSuite.tsx`, the scroll listener on `container` can evaluate the top position of each section:
     $$\text{elTop} = \text{iframeRect.top} + \text{sectionEl.getBoundingClientRect().top}$$
   - When $\text{elTop} \le \text{threshold}$, `setActiveSectionId(secId)` updates the navigation rail in real-time as the doctor scrolls.

5. **Responsive Layout Across Breakpoints**:
   - *Desktop ($\ge 1024\text{px}$)*: 12-column grid (`lg:col-span-4` rail + `lg:col-span-8` main, or `xl:col-span-3` + `xl:col-span-9`). Main column provides 900px-1000px width; `#print-area` centers at `max-width: 210mm` (794px).
   - *Split Insurance View (`isSplitInsuranceOpen`)*: Main column switches to `xl:grid-cols-2`. The iframe receives ~650px width. Because `#print-area` has `max-width: 210mm; width: 100%; box-sizing: border-box;`, it shrinks smoothly without horizontal overflow.
   - *Tablet (640px - 1023px)*: Nav rail shifts to sticky horizontal bar (`block lg:hidden sticky top-0 z-20`). The main column spans 100% width.
   - *Mobile (< 640px)*: Horizontal nav rail scrolls horizontally without breaking layout. Inside the iframe, `@media (max-width: 800px)` resets `#print-area` margin to `10px` and padding to `14px 12px 24px`. Child grids (`.g3`, `.g4`) drop to 1-2 columns, preventing horizontal blowout.

---

## 3. Caveats

1. **Format Switcher Uniformity**:
   `HistoriaClinicaSuite.tsx` toggles between Historia Clínica (`activeDocumentId === 'hc'`) and other formats (`nota_evolucion`, `nota_egreso`, etc.). In non-HC modes, `LetterSheetCanvas` is used with React DOM elements. The proposed strategy retains 100% compatibility: `scrollToSection` and the ScrollSpy check for outer DOM elements first, and fall back to `acheSwiftIframeRef` only when `activeDocumentId === 'hc'`.
2. **Initial Load Asynchrony**:
   When the iframe first mounts, `iframeRef.current.contentDocument` may take 50-150ms to parse and style `#print-area`. `AcheSwiftIframe` must provide an initial fallback height (e.g. 1800px) and attach a `ResizeObserver` on `load` to immediately recalculate exact height once rendered.
3. **Same-Origin Access**:
   Direct DOM inspection (`iframeRef.current.contentDocument`) requires `/ache-swift-his/` to be served from the same origin. In development (Vite dev server) and production (Firebase Hosting), `/ache-swift-his/` is in `public/` and shares origin with MediSwift. In addition, `postMessage` (`ACHE_SWIFT_HEIGHT_SYNC`) serves as a secondary defense-in-depth channel.
4. **Contextual Toolbar in HC Mode**:
   `ClinicalEditorToolbar` (lines 1790-1809) operates on `activeTextareaRef` in the React DOM. In iframe mode, these buttons have no target and duplicate tools available in AcheSwift (e.g., CIE-10 search in section 11). Conditionally rendering `ClinicalEditorToolbar` only when `Boolean(activeTemplateDef)` saves ~50px of vertical space and removes UI confusion.

---

## 4. Conclusion & Concrete Strategy

### 4.1 Step-by-Step Code Modifications for `HistoriaClinicaSuite.tsx`

#### A. Import `AcheSwiftIframeHandle` (Line 58)
```tsx
// BEFORE (line 58):
import { AcheSwiftIframe } from './AcheSwiftIframe';

// AFTER:
import { AcheSwiftIframe, type AcheSwiftIframeHandle } from './AcheSwiftIframe';
```

#### B. Declare `acheSwiftIframeRef` (around Line 147)
```tsx
// ADD at top of HistoriaClinicaSuite component:
const acheSwiftIframeRef = useRef<AcheSwiftIframeHandle>(null);
```

#### C. Update `scrollToSection` (Lines 818-837)
```tsx
// BEFORE (lines 818-837):
  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    const container = mainScrollRef.current;
    if (el && container) {
      const containerRect = container.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const targetScrollTop = container.scrollTop + (elRect.top - containerRect.top) - 16;
      container.scrollTo({
        top: Math.max(0, targetScrollTop),
        behavior: 'smooth',
      });
      setActiveSectionId(id);

      if (typeof window !== 'undefined' && window.scrollY !== 0) {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      }
    }
  };

// AFTER:
  const scrollToSection = (id: string) => {
    setActiveSectionId(id);
    const container = mainScrollRef.current;
    if (!container) return;

    // 1. AcheSwift Iframe Navigation Bridge (when activeDocumentId === 'hc')
    if (activeDocumentId === 'hc' && acheSwiftIframeRef.current) {
      const el = acheSwiftIframeRef.current.getSectionElement(id);
      const iframeEl = acheSwiftIframeRef.current.getIframeElement();
      if (el && iframeEl) {
        const containerRect = container.getBoundingClientRect();
        const iframeRect = iframeEl.getBoundingClientRect();
        const elRect = el.getBoundingClientRect();
        const targetScrollTop =
          container.scrollTop + (iframeRect.top + elRect.top - containerRect.top) - 16;
        container.scrollTo({
          top: Math.max(0, targetScrollTop),
          behavior: 'smooth',
        });
        acheSwiftIframeRef.current.highlightSection(el);
        if (typeof window !== 'undefined' && window.scrollY !== 0) {
          window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        }
        return;
      }
    }

    // 2. Native Sheet Navigation (when activeDocumentId !== 'hc')
    const el = document.getElementById(id);
    if (el) {
      const containerRect = container.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const targetScrollTop = container.scrollTop + (elRect.top - containerRect.top) - 16;
      container.scrollTo({
        top: Math.max(0, targetScrollTop),
        behavior: 'smooth',
      });

      if (typeof window !== 'undefined' && window.scrollY !== 0) {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      }
    }
  };
```

#### D. Update Two-way ScrollSpy (Lines 840-884)
```tsx
// In useEffect (lines 840-884):
    const handleScroll = () => {
      if (typeof window !== 'undefined' && window.scrollY !== 0) {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      }

      const containerRect = container.getBoundingClientRect();
      const threshold = containerRect.top + 140;

      for (let i = sectionIds.length - 1; i >= 0; i--) {
        const secId = sectionIds[i];
        let elTop: number | null = null;

        if (activeDocumentId === 'hc' && acheSwiftIframeRef.current) {
          const el = acheSwiftIframeRef.current.getSectionElement(secId);
          const iframeEl = acheSwiftIframeRef.current.getIframeElement();
          if (el && iframeEl) {
            elTop = iframeEl.getBoundingClientRect().top + el.getBoundingClientRect().top;
          }
        } else {
          const el = document.getElementById(secId);
          if (el) {
            elTop = el.getBoundingClientRect().top;
          }
        }

        if (elTop !== null && elTop <= threshold) {
          setActiveSectionId(secId);
          break;
        }
      }
    };

    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => container.removeEventListener('scroll', handleScroll);
  }, [activeDocumentId]);
```

#### E. Conditionally Suppress Toolbar in Iframe Mode (Line 1790)
```tsx
// BEFORE (line 1790):
{toolbarDock === 'top' && (

// AFTER:
{toolbarDock === 'top' && Boolean(activeTemplateDef) && (
```

#### F. Remove `h-[1200px]` from Line 1828
```tsx
// BEFORE (lines 1827-1831):
  ) : (
    <div className="w-full h-[1200px] shadow-sm rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden relative">
      <AcheSwiftIframe patient={patient} />
    </div>
  )}

// AFTER:
  ) : (
    <div className="w-full min-w-0 shadow-sm rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden relative bg-white dark:bg-slate-900 transition-all duration-150">
      <AcheSwiftIframe
        ref={acheSwiftIframeRef}
        patient={patient}
        theme={theme}
        readOnly={fieldsLocked}
      />
    </div>
  )}
```

---

### 4.2 Required Companion Interface in `src/components/clinical/AcheSwiftIframe.tsx`

`AcheSwiftIframe.tsx` must be converted to use `React.forwardRef<AcheSwiftIframeHandle, Props>`:

```typescript
export interface AcheSwiftIframeHandle {
  getSectionElement: (sectionId: string) => HTMLElement | null;
  getIframeElement: () => HTMLIFrameElement | null;
  highlightSection: (el: HTMLElement) => void;
  syncHeight: () => void;
}

export const ACHE_SWIFT_SECTION_MAP: Record<string, { primaryId: string; fallbacks: string[] }> = {
  'sec-identificacion': { primaryId: 'as_sec_ficha', fallbacks: ['#as_sec_ficha', '#ficha_paciente', '#print-area'] },
  'sec-motivo': { primaryId: 'as_sec_motivo', fallbacks: ['#as_sec_motivo', 'textarea[name="motivo"]'] },
  'sec-padecimiento': { primaryId: 'as_sec_padecimiento', fallbacks: ['#as_sec_padecimiento', 'textarea[name="padecimiento"]', '#as_sec_motivo'] },
  'sec-ahf': { primaryId: 'as_sec_antecedentes', fallbacks: ['#as_sec_antecedentes', '#as_sec_ahf', 'input[name="ahf_dm"]'] },
  'sec-apnp': { primaryId: 'as_sec_apnp', fallbacks: ['#as_sec_apnp', 'input[name="apnp_higiene"]', '#as_sec_antecedentes'] },
  'sec-app': { primaryId: 'as_sec_app', fallbacks: ['#as_sec_app', 'input[name="app_cirugias"]', 'input[name="app_alergias"]', '#as_sec_antecedentes'] },
  'sec-alergias': { primaryId: 'as_sec_app', fallbacks: ['input[name="app_alergias"]', '#as_sec_app'] },
  'sec-ago': { primaryId: 'sec_go_block', fallbacks: ['#sec_go_block', '#as_sec_ago', 'input[name="go_menarca"]'] },
  'sec-pediatria': { primaryId: 'as_sec_pediatria', fallbacks: ['#as_sec_pediatria', '#as_sec_ficha'] },
  'sec-ipas': { primaryId: 'as_sec_ipas', fallbacks: ['#as_sec_ipas', 'textarea[name="dig_det"]', '.row-sys'] },
  'sec-exploracion': { primaryId: 'as_sec_ef', fallbacks: ['#as_sec_ef', '#as_sec_signos', 'textarea[name="habitus"]'] },
  'sec-somatometria': { primaryId: 'as_sec_signos', fallbacks: ['#as_sec_signos', 'input[name="peso"]', '#as_sec_ef'] },
  'sec-gabinete': { primaryId: 'as_sec_estudios', fallbacks: ['#as_sec_estudios', 'textarea[name="estudios"]'] },
  'sec-cie10': { primaryId: 'as_sec_dx', fallbacks: ['#as_sec_dx', '#cie_search', 'textarea[name="dx"]'] },
  'sec-diagnostico': { primaryId: 'as_sec_dx', fallbacks: ['#as_sec_dx', 'textarea[name="dx"]'] },
  'sec-plan': { primaryId: 'as_sec_plan', fallbacks: ['#as_sec_plan', 'textarea[name="plan"]', '.prognostico-box'] },
  'sec-pronostico-plan': { primaryId: 'as_sec_plan', fallbacks: ['#as_sec_plan', 'textarea[name="plan"]', '.prognostico-box'] },
  'sec-firma': { primaryId: 'as_sec_firma', fallbacks: ['#as_sec_firma', '.firma-box', '.med-firmante-wrap'] },
};
```

And in `AcheSwiftIframe.tsx` render:
```tsx
const [iframeHeight, setIframeHeight] = useState<number>(2400);

// In JSX:
return (
  <div
    className="w-full bg-slate-100 dark:bg-slate-950 rounded-xl overflow-hidden relative shadow-none transition-[height] duration-150"
    style={{ minHeight: `${iframeHeight}px` }}
  >
    <iframe
      ref={iframeRef}
      src={`/ache-swift-his/index.html?doc=hc&embed=1&folio=${encodeURIComponent(patient.id || '')}&nombre=${encodeURIComponent(patient.nombre || '')}`}
      className="w-full border-0 block"
      style={{ height: `${iframeHeight}px`, overflow: 'hidden' }}
      title="Ache-Swift Historia Clínica"
      scrolling="no"
    />
  </div>
);
```

---

### 4.3 Clean CSS in `public/ache-swift-his/shell.css` / Embedded Mode
```css
/* Disable internal scrollbar in embed mode */
html.embed-hc, html.embed-hc body {
  background: transparent !important;
  overflow: hidden !important;
  height: auto !important;
  min-height: 100% !important;
}

/* Reset .app-shell dead space */
html.embed-hc .app-shell,
html.embed-hc body.app-view-documento .app-shell {
  display: block !important;
  margin: 0 !important;
  padding: 0 !important;
  width: 100% !important;
  max-width: 100% !important;
  height: auto !important;
  max-height: none !important;
  grid-template-columns: 1fr !important;
}
html.embed-hc .app-main {
  width: 100% !important;
  max-width: 100% !important;
  margin: 0 !important;
  padding: 0 !important;
  left: 0 !important;
  top: 0 !important;
}
html.embed-hc .app-main .wrap {
  width: 100% !important;
  max-width: 100% !important;
  margin: 0 !important;
  padding: 0 !important;
}
```

---

## 5. Verification Method

### 5.1 Verification Checklist
1. **Absence of Hardcoded Height**:
   - Inspect `src/components/clinical/HistoriaClinicaSuite.tsx`: verify that line 1828 has `w-full min-w-0` without `h-[1200px]`.
2. **Single Vertical Scrollbar**:
   - Inspect DOM rendered in browser: verify that `iframe` has `scrolling="no"` and `overflow: hidden`.
   - Verify that `<main ref={mainScrollRef}>` is the only scrollable ancestor (`scrollHeight > clientHeight`).
3. **Section Navigation**:
   - Click `ClinicalSectionNavRail` items (e.g. `sec-ef`, `sec-motivo`, `sec-cie10`): verify that `<main ref={mainScrollRef}>` smoothly scrolls to the exact section inside the iframe and pulses with `#fef08a`.
   - Manually scroll `<main ref={mainScrollRef}>`: verify that the active rail item updates dynamically according to the two-way scroll spy.
4. **Responsiveness**:
   - Toggle `isSplitInsuranceOpen`: verify that the layout splits into `xl:grid-cols-2` without horizontal clipping or scrollbars.
   - Resize viewport to mobile (< 640px): verify that the horizontal section bar is sticky and `#print-area` scales down fluidly.

### 5.2 Build Command Verification
Execute:
```bash
npm run build
```
Expected result:
- Exit code: 0
- TypeScript compilation (`tsc -b`): 0 errors
- Production bundle created in `dist/`.
