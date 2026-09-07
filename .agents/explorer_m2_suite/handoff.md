# Handoff Report: Milestone 2 Test Suite Contract Exploration

**Agent**: `explorer_m2_suite` (E2E Contract Explorer)  
**Target Milestone**: Milestone 2 (Continuous Canvas, Ache-Swift Styling, 14 Sections & Left Navigation Rail)  
**Handoff Type**: Hard (Task Complete)  
**Working Directory**: `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_m2_suite`

---

## 1. Observation

1. **Test Suite Execution Results**:
   - Running `node scripts/test-e2e-hc-ache-suite.mjs` resulted in:
     ```
     Total Assertions Evaluated: 413
      ALL 202 TESTS PASSED WITH 100% SUCCESS RATE in 0.25s
     ```
   - Running `npx tsx scripts/test-e2e-suite.mjs` resulted in:
     ```
     Total Test Cases:    63
     Passed:              63
     Failed:              0
     Success Rate:        100.0%
     ```
   - Running `node --experimental-strip-types scripts/test-e2e-suite.mjs` failed with `ERR_MODULE_NOT_FOUND` at `src/utils/print.ts` importing `../types/nom004` without extension, proving that `npx tsx scripts/test-e2e-suite.mjs` (the `npm test` script in `package.json:8`) is the intended execution command.

2. **Test Evaluation Method in `scripts/test-e2e-hc-ache-suite.mjs`**:
   - The runner uses `fs.readFileSync(path.join(rootDir, ...), 'utf-8')` to read source code files directly as raw strings.
   - It executes regexes and substring checks without mounting React components in JSDOM:
     - `runner.assert(content.includes('...'))`
     - `runner.assert(!content.includes('...'))`
     - `runner.assert(!/NOM[-_ ]?(004|024)/i.test(...))`
   - Pure domain logic (completion calculations, Markdown formatting, section filtering, data mapping) is replicated in-memory inside the test runner script (lines 225–596).

3. **Exact Assertions for Feature 4 (Ache-Swift Continuous White Sheet Canvas)**:
   - Line 739: `runner.assert(content.includes('max-w-[1020px]') || content.includes('max-w-[1040px]') || content.includes('max-w-5xl') || content.includes('wrap'), 'Continuous canvas must use centered wide sheet layout');`
   - Lines 744–747: `acheHtml.includes('--bg: #f1f5f9;')`, `acheHtml.includes('--surface: #ffffff;')`, `indexCss.includes('#1F4E79')`.
   - Line 752: `runner.assert(content.includes('shadow') || content.includes('border'), 'Canvas must feature elevation shadow or crisp border');`
   - Lines 757–758: `runner.assert(content.includes('overflow-y-auto'), 'Main view must have smooth vertical scrolling');` and `runner.assert(content.includes('flex-1 min-h-0'), 'Must maintain unconstrained flex layout');`
   - Line 763: `runner.assert(content.includes('p-') || content.includes('px-') || content.includes('space-y-'), 'Canvas must feature ample comfortable padding');`
   - Line 1469: `w-full max-w-[1020px] mx-auto min-w-0 overflow-x-hidden` (checked in B4.3 for flex blowout protection).

4. **Exact Assertions for Feature 5 (Ache-Swift Navy/Blue Section Banners)**:
   - Line 773: `runner.assert(content.includes('#1F4E79') || content.includes('#0B2F64'), 'Must use institutional navy banner palette');`
   - Line 778: `runner.assert(content.includes('--mdc-blue: #1F4E79;'), 'Must define --mdc-blue: #1F4E79');` in `src/index.css`.
   - Line 783: `runner.assert(!content.includes('bg-emerald-600') && !content.includes('bg-green-600'), 'Must not use green section banners');` in `HistoriaClinicaSuite.tsx`.
   - Line 788: `runner.assert(content.includes('#1F4E79') || content.includes('#0B2F64'), 'Modales must use official navy header gradient');` in `FormatoEditorModal.tsx`.
   - Line 793: `runner.assert(content.includes('#1F4E79'), 'Telemetry bar must use #1F4E79 accent');` in `TelemetryGlanceBar.tsx`.
   - Line 1502: `!indexCss.includes('#006a6a')` (no rogue teal).

5. **Exact Assertions for Feature 6 (14 Continuous Section Flow)**:
   - Lines 471–486: `CONTINUOUS_14_SECTIONS` defines exact IDs:
     1. `sec-identificacion`
     2. `sec-motivo`
     3. `sec-padecimiento`
     4. `sec-ahf`
     5. `sec-apnp`
     6. `sec-app`
     7. `sec-ago` (conditional: adult female only `isFemale && !isPedOrRn`)
     8. `sec-pediatria` (conditional: pediatric or neonatal `isPedOrRn`)
     9. `sec-ipas`
     10. `sec-exploracion`
     11. `sec-gabinete`
     12. `sec-cie10`
     13. `sec-plan`
     14. `sec-firma`
   - Lines 802–805: Exactly 14 sections; section 1 must be `sec-identificacion`, section 14 must be `sec-firma`.
   - Lines 504–550: Section completion logic (`calculateSectionCompletion`). Note that `sec-app` requires both `antecedentesPersonalesPatologicos` AND `alergias`; `sec-plan` requires both `tratamientoPlan` AND `pronostico`; `sec-cie10` requires `diagnostico` OR `codigoCie10`.
   - Lines 1871 & 1926 in `src/components/clinical/HistoriaClinicaSuite.tsx`: `sec-cie10` is currently rendered in JSX before `sec-gabinete`, which inverts the canonical order.

6. **Exact Assertions for Feature 7 (Left Vertical Navigation Rail & Scroll Spy)**:
   - Line 860: `runner.assert(content.includes('sectionNavList') || content.includes('activeNavItems'), 'Suite must compute dynamic section navigation list');`
   - Lines 865–867: `runner.assert(content.includes('CheckCircle'))`, `runner.assert(content.includes('sec.num'))`, `runner.assert(content.includes('sec.shortLabel'))`.
   - Line 872: `runner.assert(content.includes('completionPercentage'))`.
   - Lines 877–879: `runner.assert(content.includes('scrollToSection'))`, `runner.assert(content.includes('id="sec-identificacion"'))`, `runner.assert(content.includes('id="sec-motivo"'))`.
   - Line 884: `runner.assert(content.includes('scroll-mt-') || content.includes('scroll-margin-top'))`.
   - Line 889 in `HistoriaClinicaSuite.tsx`: Navigation is currently rendered as a horizontal ribbon (`<nav className="flex items-center gap-1.5 overflow-x-auto py-1 px-1...">`) rather than as a left sidebar.

---

## 2. Logic Chain

1. **Test Runner Mechanics**:
   - Observation 2 demonstrates that `test-e2e-hc-ache-suite.mjs` validates `HistoriaClinicaSuite.tsx` by scanning the file for string literals and regex patterns.
   - Therefore, any refactoring of `HistoriaClinicaSuite.tsx` (such as extracting navigation into a subcomponent `ClinicalSectionNavRail.tsx`) must ensure that the parent file retains all required string tokens (`sectionNavList`, `activeNavItems`, `CheckCircle`, `sec.num`, `sec.shortLabel`, `completionPercentage`, `scrollToSection`, `scroll-mt-`, anchor IDs), or else tests F7.1–F7.5 will fail.

2. **Milestone 2 Visual Parity Requirements**:
   - Observations 3 and 4 link the canvas styling directly to Ache-Swift's design tokens: `.wrap` / `.hc-sheet` centered with `max-w-[1020px]`, background `#ffffff`, desk backdrop `#f1f5f9`, and elevation `shadow-lg`.
   - Section headers must strictly use institutional navy `#1F4E79` (or secondary `#0B2F64`), and must never contain `bg-emerald-600` or `bg-green-600`.
   - Therefore, the continuous canvas in `HistoriaClinicaSuite.tsx` must maintain the CSS class structure `w-full max-w-[1020px] mx-auto min-w-0 overflow-x-hidden bg-white dark:bg-slate-900 shadow-lg p-4 sm:p-6 md:p-8 space-y-6`.

3. **14 Continuous Section Sequencing**:
   - Observation 5 establishes that `test-e2e-hc-ache-suite.mjs` requires 14 continuous sections in canonical order.
   - Observation 5 also reveals a sequence inversion in the current DOM: `sec-cie10` appears at line 1871 and `sec-gabinete` at line 1926.
   - Therefore, Milestone 2 implementation must swap this JSX order so `sec-gabinete` (num: 11) precedes `sec-cie10` (num: 12), ensuring visual and DOM alignment with `sectionNavList` and `CONTINUOUS_14_SECTIONS`.

4. **Left Navigation Rail Architecture**:
   - Observation 6 indicates that navigation currently lives in a top horizontal ribbon (line 889).
   - The user request (§R2) and `PROJECT.md` mandate relocating this to a structured left vertical sidebar.
   - Test B7.4 verifies that the rail container supports responsive layout: `flex flex-row md:flex-col overflow-x-auto md:overflow-x-visible`.
   - Therefore, implementing a sticky left sidebar on desktop (`lg:w-64 lg:sticky lg:top-14`) alongside the centered `max-w-[1020px]` document sheet achieves complete requirements compliance without breaking any of the 202 tests.

---

## 3. Caveats

1. **No Source Code Modifications**: As a read-only investigation, no edits were made to project source files.
2. **Dual Suite Maintenance**: Older challenger test scripts (`scripts/test-challenger-2-ui-theme.mjs`) check for legacy 12-column layouts (`xl:grid-cols-12`). The authoritative contract is `scripts/test-e2e-hc-ache-suite.mjs` (202 tests) and `scripts/test-e2e-suite.mjs` (63 tests). Implementers should prioritize these two authoritative suites.
3. **No Caveats** regarding the completeness of the contract specification.

---

## 4. Conclusion

1. **M2 Contract Alignment**:
   - F4 (Canvas): Container requires `max-w-[1020px]`, `overflow-y-auto`, `flex-1 min-h-0`, `shadow`/`border`, `p-`/`space-y-`, desk `#f1f5f9`, surface `#ffffff`.
   - F5 (Navy Banners): Headers require `#1F4E79` (or `#0B2F64`), `--mdc-blue: #1F4E79;`, zero `bg-emerald-600` or `bg-green-600`.
   - F6 (14 Sections): Canonical sequence of 14 sections (`sec-identificacion` through `sec-firma`). Modality rules dictate 12 visible for adult male, 13 for adult female (with AGO), and 13 for pediatric/RN (with Pediatría). The JSX sequence in `HistoriaClinicaSuite.tsx` must be corrected so `sec-gabinete` (#11) precedes `sec-cie10` (#12).
   - F7 (Left Navigation Rail): Must display `sec.num`, `sec.shortLabel`, `CheckCircle` icon, total `completionPercentage`, smooth `scrollToSection`, and `scroll-mt-`.
2. **Guardrails for F8–F17**:
   - Any layout restructuring must preserve existing hooks: `1500` ms debounce, `autosaveStatus`, `mediswift_draft_hc_`, `handleSave`, `handleCancel`, `handleApplyFormatting`, `ClinicalCommandCenter`, `formatVitalSignsBlock`, `generatePrescriptionTable`, `NORMAL_EXAM_TEMPLATES`, `AcheSwiftSyncService.subscribe`, `ACHE_SWIFT_DATA_SAVED`, `ClinicalEngine.pdf.exportAndPreviewPdf`, and `isFullScreen`.

---

## 5. Verification Method

To verify these findings independently:

1. **Run Master E2E Continuous HC Suite**:
   ```bash
   node scripts/test-e2e-hc-ache-suite.mjs
   ```
   *Expected Output*: `ALL 202 TESTS PASSED WITH 100% SUCCESS RATE` (exit code 0).

2. **Run Master E2E Regression Suite**:
   ```bash
   npx tsx scripts/test-e2e-suite.mjs
   ```
   *Expected Output*: `Total Test Cases: 63, Passed: 63, Failed: 0, Success Rate: 100.0%` (exit code 0).

3. **Run Production Build & TypeScript Check**:
   ```bash
   npm run build
   ```
   *Expected Output*: `tsc -b && vite build` completes with exit code 0.

4. **Inspect Source File Anchors and Sequence**:
   - Inspect `src/components/clinical/HistoriaClinicaSuite.tsx` lines 562–706 to confirm `sectionNavList` 14-item array.
   - Inspect lines 1076–2035 to confirm all 14 `<section id="...">` anchors and verify positioning of `sec-gabinete` relative to `sec-cie10`.
