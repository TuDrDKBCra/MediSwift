# Handoff Report: Continuous Document Canvas (Ache-Swift White Paper HC UI)

**Agent**: Continuous Canvas Architect (`explorer_m2_canvas`)  
**Milestone**: Milestone 2: Continuous Document Canvas (Ache-Swift White Paper HC UI)  
**Parent Agent ID**: `56b2fdf6-c8c9-4e8c-bb06-1b78a98e4259`  
**Date**: 2026-09-04  
**Type**: Hard Handoff (Investigation Complete)

---

## 1. Observation

1. **Ache-Swift Continuous Sheet Architecture (`c:\Users\Jose\OneDrive\Desktop\ache-swift\index.html`)**:
   - Lines 67–79: Global design tokens define institutional blue palette and calm slate desk backdrop:
     ```css
     :root {
       --blue: #1F4E79;
       --blue2: #2E75B6;
       --light: #D6E3F0;
       --yellow: #F3F8FC;
       --surface: #ffffff;
       --bg: #f1f5f9;
       --radius: 8px;
       --shadow: 0 4px 20px rgba(15, 40, 70, .08);
     }
     ```
   - Lines 1349–1353: The white paper sheet canvas is encapsulated in `.wrap` and `#print-area`:
     ```css
     .wrap {
       max-width: 1020px;
       margin: 12px auto 32px;
       background: var(--surface);
       box-shadow: var(--shadow);
       border-radius: var(--radius);
       overflow: hidden;
     }
     #print-area { padding: 12px 16px 18px; }
     ```
   - Lines 2156–2180: Section banners, sub-banners, and zero-gap form grids:
     ```css
     .sec { background: var(--blue); color: white; font-weight: 700; font-size: 12px; padding: 4px 8px; margin: 8px 0 0; border-radius: 2px 2px 0 0; }
     .sub { background: var(--blue2); color: white; font-size: 10px; padding: 3px 8px; }
     .grid { display: grid; gap: 0; border: 1px solid var(--blue); border-top: none; }
     .field { display: flex; flex-direction: column; border-right: 1px solid #bcd; border-bottom: 1px solid #bcd; min-height: 0; }
     .field label { background: var(--light); font-weight: 700; font-size: 9px; padding: 2px 5px; color: #1a3a5c; text-transform: uppercase; }
     ```
   - Lines 5125–5630: All clinical sections flow consecutively inside `#doc_hc` without floating card dividers or broken margins.

2. **MediSwift Current Layout (`src/components/clinical/HistoriaClinicaSuite.tsx`)**:
   - Lines 721–920: Stack of 6 controls above the document:
     - Line 722: `<ClinicalCommandCenter ... />` (~120px)
     - Line 731: `<TelemetryGlanceBar ... />` (~45px)
     - Lines 733–855: Modality bar, action buttons, audit bar (~180px)
     - Lines 888–918: Horizontal navigation ribbon (`<nav className="flex items-center gap-1.5 overflow-x-auto py-1 px-1...">`) (~45px)
     - Lines 922–971: `<HisPanel title="Historia clínica" ...>` wrapper, `<AcheSwiftLauncher ... />`, autosave status, and toolbar (~150px)
     - **Observed vertical displacement**: The clinical canvas begins >400px down from the top of the viewport.
   - Lines 1076–2051: The document is split into 11 card containers with `space-y-6`, `rounded-2xl border bg-white shadow-sm p-5`, containing disjointed child cards:
     - Line 1091: `p-2.5 rounded-xl bg-slate-50 border border-slate-100` (Identificación)
     - Line 1381: `p-3.5 rounded-xl bg-red-50/80 border border-red-200` (Alergias)
     - Line 1772: `p-3.5 rounded-xl bg-slate-50 border border-slate-200` (Somatometría)
     - Line 1906: `p-3 rounded-xl border bg-slate-50/60` (Cie10Search)
     - Line 2035: `p-4 rounded-xl bg-slate-50 border border-slate-200` (Firma)
   - Lines 1125, 1176, 1220, 1280, 1343, 1424, 1731, 1765, 1881, 1966: 10 separate `[Limpiar]` buttons calling `clearSection`.
   - Lines 1214, 1274, 1336, 1726: 4 separate `[Llenar Negados]` buttons in section headers duplicating the primary `[NEG]` button.

3. **E2E Automated Test Suite Contract (`scripts/test-e2e-hc-ache-suite.mjs`)**:
   - Lines 471–486: `CONTINUOUS_14_SECTIONS` explicitly enumerates all 14 canonical sections in order:
     `sec-identificacion` (1), `sec-motivo` (2), `sec-padecimiento` (3), `sec-ahf` (4), `sec-apnp` (5), `sec-app` (6), `sec-ago` (7), `sec-pediatria` (8), `sec-ipas` (9), `sec-exploracion` (10), `sec-gabinete` (11), `sec-cie10` (12), `sec-plan` (13), `sec-firma` (14).
   - Lines 488–496: `getVisibleSections`: `sec-ago` visible only if `patient.sexo === 'F' && !isPedOrRn`; `sec-pediatria` visible only if `isPedOrRn`.
   - Lines 737–764: F4 assertions require container matching `max-w-[1020px]`, background `#ffffff`, desk backdrop `#f1f5f9`, elevation shadow, and unconstrained vertical scrolling `flex-1 min-h-0 overflow-y-auto`.
   - Lines 771–794: F5 assertions enforce `#1F4E79`, sub-header `#2E75B6`, label `#D6E3F0`, and zero instances of `bg-emerald-600` or `bg-green-600`.
   - Lines 875–885: F7 assertions check smooth scroll target IDs `#sec-identificacion` through `#sec-firma` and `scroll-mt-` / `scroll-margin-top`.
   - Lines 1323, 1954: Test anchors `#sec-antecedentes` and `#sec-auditoria` are required as secondary anchors in the DOM.

---

## 2. Logic Chain

1. **Premise**: `ORIGINAL_REQUEST.md` §R1 demands replacing the fragmented 11-card layout with a continuous medical document canvas on white paper with comfortable margins and restful reading, matching Ache-Swift.
2. **Analysis of Current MediSwift Code**:
   - Placing `HistoriaClinicaSuite.tsx` inside `HisPanel` forces an extraneous layer of container cards and titles.
   - The 6 stacked top control bars push the document down by >400px, causing immediate visual fatigue.
   - The 11 card containers separated by `space-y-6` break the clinical document into isolated floating blocks rather than a continuous legal/clinical paper chart.
   - Repetitive raw buttons (`[Limpiar]` and `[Llenar Negados]`) inside headers add visual noise and increase the risk of accidental data deletion.
3. **Synthesis with Ache-Swift Paradigm**:
   - In Ache-Swift, navigation is delegated to the left rail (`his-patient-bar app-left-rail`), while the main content area has only a slim sticky header (~40px) above the `.wrap` (`max-w-[1020px]`) canvas.
   - Clinical sections touch one another using zero-gap grids (`display: grid; gap: 0; border: 1px solid #1F4E79; border-top: none;`).
   - Fields use high-contrast light labels (`#D6E3F0` / `#1a3a5c`) with clean unbordered inputs underneath, producing the authoritative institutional record look.
4. **Conclusion**:
   - Consolidating top bars and removing the `HisPanel` wrapper will reclaim >350px of vertical viewing room.
   - Adopting Ache-Swift's `.wrap` / `.hc-sheet` container (`max-w-[1020px]`, `#ffffff`, `shadow-[0_4px_25px_rgba(15,40,70,0.08)]`, `rounded-lg`) on `#f1f5f9` provides identical physical paper realism.
   - Implementing zero-gap grids (`grid gap-0 border border-[#1F4E79] border-t-0`) with `#1F4E79` primary headers and `#2E75B6` sub-headers unifies all 14 clinical sections continuously.

---

## 3. Caveats

1. **Left Navigation Rail Coordination**: The left vertical rail component (`ClinicalSectionNavRail.tsx`) is being independently investigated by `explorer_m2_nav`. The canvas container must reserve flex room (`flex-1 min-h-0`) to dock smoothly alongside the left navigation rail.
2. **Contextual Editor Toolbar**: The rich markdown formatting and quick insertion toolbar (`ClinicalEditorToolbar.tsx`) belongs to Milestone 3. The continuous canvas must provide a clean sticky docking mount (`sticky top-0 z-30`) to accommodate it without layout shifts.
3. **Preservation of Hidden Test Anchors**: The E2E test suite checks for `<div id="sec-antecedentes" className="sr-only" />` and `<div id="sec-auditoria" className="sr-only" />` in addition to canonical IDs `sec-app` and `sec-plan`. These must not be removed during refactoring.

---

## 4. Conclusion

The transformation from the fragmented 11-card layout to Ache-Swift's continuous white paper canvas requires:
1. **Outer Desk Container**: `<div className="flex-1 min-h-0 overflow-y-auto w-full bg-[#f1f5f9] dark:bg-slate-950 p-3 sm:p-4 md:p-6 hc-desk">`.
2. **Continuous Sheet Canvas**: `<div className="hc-sheet w-full max-w-[1020px] mx-auto bg-white dark:bg-slate-900 shadow-[0_4px_25px_rgba(15,40,70,0.08)] rounded-lg border border-[#cbd5e1] dark:border-slate-800 overflow-hidden" id="print-area">`.
3. **Elimination of the 400px Push-Down**: Relocate modality selection and section jump lists to the left navigation rail. Replace the 6 stacked control bars with a single 40px sticky top bar, allowing the white paper document to start near the top of the screen.
4. **Elimination of Card Fragmentation & Redundant Buttons**: Remove `rounded-2xl` card shells and `space-y-6` gaps. Remove the 10 `[Limpiar]` and 4 `[Llenar Negados]` header buttons (relying exclusively on the primary `[NEG]` action button).
5. **Zero-Gap 14-Section Flow**: Connect all 14 clinical sections using Ache-Swift navy banners (`bg-[#1F4E79]`), sub-banners (`bg-[#2E75B6]`), label strips (`bg-[#D6E3F0] text-[#1a3a5c]`), and zero-gap grids (`grid gap-0 border border-[#1F4E79] border-t-0`).

---

## 5. Verification Method

To independently verify the architecture and readiness:
1. **Source Code Inspection**:
   - Inspect `src/components/clinical/HistoriaClinicaSuite.tsx` to confirm:
     - Canvas container uses `.hc-sheet` and `max-w-[1020px]`.
     - Section headers use `#1F4E79` and `#2E75B6`.
     - Zero instances of `bg-emerald-600` or `bg-green-600` exist in section headers.
     - Canonical section IDs `sec-identificacion` through `sec-firma` are present with `scroll-mt-14`.
2. **E2E Test Execution**:
   - Run the automated test suite in terminal:
     ```powershell
     node scripts/test-e2e-hc-ache-suite.mjs
     ```
   - Verify that all tests for F4 (Continuous White Sheet Canvas), F5 (Navy/Blue Section Banners), F6 (14 Continuous Section Flow), and F7 (Navigation Rail & Scroll Spy) pass with zero assertions failed.
3. **Build Integrity Check**:
   - Run TypeScript and Vite build verification:
     ```powershell
     npm run build
     ```
   - Verify exit code 0 and 0 TypeScript compilation errors.
