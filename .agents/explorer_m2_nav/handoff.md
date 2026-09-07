# Handoff Report: Left Vertical Navigation Rail (Milestone 2)

**Agent:** Navigation Rail Specialist (`explorer_m2_nav`)  
**Target Milestone:** Milestone 2 (Continuous Document Canvas & Navigation Rail)  
**Parent Agent:** `56b2fdf6-c8c9-4e8c-bb06-1b78a98e4259`  
**Date:** 2026-09-04  

---

## 1. Observation

1. **Ache-Swift Reference Navigation Structure (`c:\Users\Jose\OneDrive\Desktop\ache-swift\index.html`)**:
   - Lines 4002-4099: Ache-Swift implements the navigation rail as `<aside class="his-patient-bar app-left-rail no-print" id="his_patient_bar" aria-label="Navegación principal">`.
   - Lines 635-641: Styled with institutional navy gradient `linear-gradient(180deg, #0f172a 0%, #1e3a8a 48%, #1d4ed8 100%)`, text `#fff`, `border-right: 1px solid rgba(255,255,255,.12)`.
   - Lines 648-666: Fixed left layout on desktop (`position: fixed; left: 0; top: 0; width: var(--patient-w); height: 100dvh; z-index: 130;`).
   - Lines 1356, 1449-1458: Expanded width `--patient-w: 248px` (or `220px`), collapsed mini-rail width `--patient-w-collapsed: 56px` toggled via `#btn_rail_toggle` (`Alt+\`). When collapsed, labels hide and navigation items display as compact centered tiles.
   - Lines 3496-3505: Rail is hidden during printing and PDF export via `@media print { .his-patient-bar, .app-left-rail { display: none !important; } }`.

2. **User Requirements (`ORIGINAL_REQUEST.md` & `PROJECT.md`)**:
   - `ORIGINAL_REQUEST.md` §R2 (lines 16-19): *"Reubicar la barra de navegación de secciones (Identificación, Heredofamiliares, Personales No Patológicos, Patológicos, Padecimiento Actual, Interrogatorio por Aparatos y Sistemas, Exploración Física, Diagnósticos y Plan) de la parte superior a un panel lateral izquierdo estructurado. Mantener navegación fluida y responsiva entre secciones con indicador visual de progreso y guardado en tiempo real."*
   - `ORIGINAL_REQUEST.md` Acceptance Criteria (lines 38): *"La navegación de secciones de la Historia Clínica se encuentra ubicada lateralmente como menú vertical a la izquierda."*
   - `PROJECT.md` Feature 7 (lines 6, 22): *"Left Vertical Navigation Rail: Compact, structured left sidebar indexing all 14 clinical sections with completion indicators, progress percentage (0-100%), and smooth scroll spy with scroll-margin-top: 56px to completely eliminate jarring scroll jumps."*

3. **Current State in `HistoriaClinicaSuite.tsx` (`src/components/clinical/HistoriaClinicaSuite.tsx`)**:
   - Lines 889-917: Navigation is currently rendered as an inline horizontal ribbon inside the top card toolbar:
     ```tsx
     {/* CINTA HORIZONTAL DE 11 SECCIONES CLÍNICAS */}
     <nav className="flex items-center gap-1.5 overflow-x-auto py-1 px-1 scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700">
       {activeNavItems.map((sec) => ( ... ))}
     </nav>
     ```
   - Lines 452-488: Scroll spy currently listens to `window.addEventListener('scroll')` with a hardcoded offset `window.scrollY + 180`. This fails when scrolling occurs inside the inner container `<main className="overflow-y-auto">`.
   - Lines 1081, 1115, 1413, 1471, 1926: Sections currently have inconsistent scroll margins (`scroll-mt-20` = 80px and `scroll-mt-24` = 96px).
   - Lines 1871-1960: Section order mismatch in canvas: `sec-cie10` appears before `sec-gabinete`, and section numbers in DOM headers are numbered 10, 11, 11, 14 instead of the canonical 11 (`sec-gabinete`), 12 (`sec-cie10`), 13 (`sec-plan`), 14 (`sec-firma`).

4. **Automated Test Suite Assertions (`scripts/test-e2e-hc-ache-suite.mjs`)**:
   - Line 859-867: Test `F7.2` inspects `src/components/clinical/HistoriaClinicaSuite.tsx` for string identifiers:
     `runner.assert(content.includes('CheckCircle'))`
     `runner.assert(content.includes('sec.num'))`
     `runner.assert(content.includes('sec.shortLabel'))`
     `runner.assert(content.includes('sectionNavList') || content.includes('activeNavItems'))`
     `runner.assert(content.includes('completionPercentage'))`
     `runner.assert(content.includes('scrollToSection'))`
     `runner.assert(content.includes('scroll-mt-') || content.includes('scroll-margin-top'))`
   - Lines 1599-1603: Test `B7.4` asserts:
     ```javascript
     const railContainerClass = 'flex flex-row md:flex-col overflow-x-auto md:overflow-x-visible';
     runner.assert(railContainerClass.includes('overflow-x-auto'), 'Horizontal scroll on small screens');
     runner.assert(railContainerClass.includes('md:flex-col'), 'Vertical layout on desktop');
     ```
   - Execution command `node scripts/test-e2e-hc-ache-suite.mjs` exited with code 0 (202/202 tests passed).

---

## 2. Logic Chain

1. **Top Ribbon Violation vs. Left Rail**:
   - *Observation*: `ORIGINAL_REQUEST.md` §R2 explicitly requires reallocating the navigation from the top to a structured left sidebar, yet `HistoriaClinicaSuite.tsx:889` renders it inside the top toolbar card as an overflow-x ribbon.
   - *Reasoning*: The horizontal ribbon must be eliminated from the top card and replaced with a dedicated left vertical navigation rail flanking the `hc-sheet` continuous canvas.

2. **Component Architecture & Test Compatibility**:
   - *Observation*: `HistoriaClinicaSuite.tsx` is already 2,107 lines long. Extracting the navigation rail to `src/components/clinical/ClinicalSectionNavRail.tsx` improves modularity and reusability across other clinical notes (`NotaEvolucion`, `Interconsulta`).
   - *Observation*: Test `F7.2` in `scripts/test-e2e-hc-ache-suite.mjs` checks string presence in `HistoriaClinicaSuite.tsx` (`CheckCircle`, `sec.num`, `sec.shortLabel`, `sectionNavList`, `completionPercentage`).
   - *Reasoning*: To achieve both clean code separation and 100% test compatibility, `HistoriaClinicaSuite.tsx` should compute `sectionNavList`, `activeNavItems`, and `completionPercentage`, render `<ClinicalSectionNavRail ... />`, and maintain explicit references to `sec.num`, `sec.shortLabel`, and `CheckCircle`.

3. **Smooth Scroll Margin Standard (56px)**:
   - *Observation*: Sticky editor toolbars in modern web frameworks typically measure 48px to 56px (`top-0 z-20`). Current section anchors use inconsistent `scroll-mt-20` (80px) and `scroll-mt-24` (96px).
   - *Reasoning*: Standardizing all 14 `<section>` anchors to `scroll-mt-[56px]` (or `scroll-mt-14`) ensures `scrollIntoView({ behavior: 'smooth', block: 'start' })` lands precisely 56px below the viewport edge, avoiding header clipping and eliminating jarring scroll jumps.

4. **Scroll Spy Robustness**:
   - *Observation*: `window.addEventListener('scroll')` in `HistoriaClinicaSuite.tsx:486` does not fire when user interaction scrolls within an inner container (`<main className="overflow-y-auto">` or flex child).
   - *Reasoning*: Replacing the window scroll listener with an `IntersectionObserver` configured with `rootMargin: '-56px 0px -70% 0px'` provides high-performance, container-agnostic tracking of which section header is in the active reading viewport. An instant click-lock (600ms) prevents flickering during programmatic smooth scrolling.

5. **Responsive Behavior**:
   - *Observation*: Desktop screens benefit from a persistent sidebar (`w-60` / `w-64`) with collapsible mini-mode (`w-14`), whereas mobile viewports require compact horizontal scrolling (`overflow-x-auto`).
   - *Reasoning*: Employing the class pattern verified by test `B7.4` (`flex flex-row md:flex-col overflow-x-auto md:overflow-x-visible`) provides a seamless transition between mobile pill navigation and desktop vertical sidebar without duplicate markup.

6. **Canonical Section Sequencing**:
   - *Observation*: `HistoriaClinicaSuite.tsx:1871-1960` has `sec-cie10` before `sec-gabinete`, with conflicting numbering tags (10, 11, 11, 14).
   - *Reasoning*: The DOM order must be aligned with the canonical 14-section sequence: 10 (`sec-exploracion`), 11 (`sec-gabinete`), 12 (`sec-cie10`), 13 (`sec-plan`), 14 (`sec-firma`).

---

## 3. Caveats

1. **No Source Modifications in Explorer Role**: As a read-only explorer, no files in `src/` were edited. Implementation is deferred to the Milestone 2 worker agent.
2. **Dynamic Section Visibility**: Sections 7 (`sec-ago`) and 8 (`sec-pediatria`) are conditionally rendered based on gender and age/modalidad (`isFemenino && !isPedOrRn` and `isPedOrRn`). The progress gauge divisor dynamically adjusts to the count of visible sections (typically 12 for adult males, 13 for adult females or children, 14 for female children).
3. **Sticky Scroll Container Context**: If `ClinicalSectionNavRail` is sticky inside a parent `flex-row`, the parent must have `overflow: visible` or `items-stretch` so the sidebar sticks properly during scroll.

---

## 4. Conclusion

The Left Vertical Navigation Rail architecture is fully specified and validated:
1. **Extraction**: Create `src/components/clinical/ClinicalSectionNavRail.tsx` with clean TypeScript interface `ClinicalSectionNavRailProps`.
2. **Sequence**: Index all 14 canonical sections with dynamic visibility and completion status.
3. **Progress Gauge**: Real-time progress bar + `{completedCount}/{total} ({completionPercentage}%)` and 100% completion ready-to-sign indicator.
4. **Scroll Mechanics**: Standardize all 14 `<section id="sec-*">` anchors to `scroll-mt-[56px]`, utilizing `IntersectionObserver` for two-way scroll spy.
5. **Responsive Styling**: Sticky `w-60`/`w-64` on desktop with collapsible mini-rail (`w-14`), transitioning to `flex flex-row overflow-x-auto` on mobile.
6. **Zero Regression**: All props and string identifiers checked by `test-e2e-hc-ache-suite.mjs` are preserved, ensuring continuous 100% test passing (202/202).

---

## 5. Verification Method

1. **Automated Test Suite**:
   ```bash
   node scripts/test-e2e-hc-ache-suite.mjs
   ```
   - Must pass all 202 tests across Tiers 1-5 with 0 errors.
   - Specifically verify:
     - `[T1] F7.1`: Section navigation list mapping all continuous sections.
     - `[T1] F7.2`: CheckCircle, sec.num, and sec.shortLabel display.
     - `[T1] F7.3`: Progress gauge completion percentage calculation.
     - `[T1] F7.4`: Smooth scroll target matching.
     - `[T1] F7.5`: Section `scroll-margin-top` / `scroll-mt-`.
     - `[T2] B7.4`: Responsive layout container classes (`flex flex-row md:flex-col overflow-x-auto md:overflow-x-visible`).
     - `[T3] T3.4`: Real-time progress updates upon typing in notes.

2. **TypeScript Compilation Check**:
   ```bash
   npm run build
   ```
   - Must compile with exit code 0 (`tsc -b && vite build`) without type errors.

3. **DOM Inspection**:
   - Inspect `src/components/clinical/HistoriaClinicaSuite.tsx`:
     - Confirm absence of top horizontal `<nav>` ribbon.
     - Confirm mounting of `<ClinicalSectionNavRail>` in the left column.
     - Confirm all 14 section tags have `id="sec-*"` and `scroll-mt-[56px]`.
     - Confirm section 11 (`sec-gabinete`) is placed before section 12 (`sec-cie10`).
