# E2E Test Suite Contract Analysis: Milestone 2 (Continuous Canvas, Ache-Swift Styling, 14 Sections & Left Navigation Rail)

**Agent**: `explorer_m2_suite` (E2E Contract Explorer)  
**Date**: 2026-09-04T17:30:00-07:00  
**Target Suites**:  
- `scripts/test-e2e-hc-ache-suite.mjs` (202 test cases, 413 assertions)  
- `scripts/test-e2e-suite.mjs` (63 test cases, Module M02, M04, M15)  
**Authoritative References**:  
- `.agents/ORIGINAL_REQUEST.md` (§R1, §R2, §R3, §R4)  
- `PROJECT.md` (Milestone 2 Architecture & Specifications)  
- Reference Application: `c:\Users\Jose\OneDrive\Desktop\ache-swift\index.html`

---

## 1. Executive Summary & Test Evaluation Engine

### 1.1 Test Suite Architecture & Evaluation Mechanics
The primary test suite for the continuous clinical document experience is **`scripts/test-e2e-hc-ache-suite.mjs`**. It executes with zero external test runners (`node scripts/test-e2e-hc-ache-suite.mjs`) in ~0.25 seconds, organizing tests into 5 rigorous tiers:
- **Tier 1 (Feature Coverage)**: 17 Features × 5 tests = 85 tests
- **Tier 2 (Boundary & Corner Cases)**: 17 Features × 5 tests = 85 tests
- **Tier 3 (Pairwise Cross-Feature Interactions)**: 17 integration tests
- **Tier 4 (Real-World Clinical Workloads)**: 5 complex multi-specialty workflows
- **Tier 5 (Adversarial Edge Cases & Hardening)**: 10 stress/security tests
- **Total**: **202 / 202 tests currently PASSING (100% success rate)**.

### 1.2 How `test-e2e-hc-ache-suite.mjs` Evaluates Source Code
The suite evaluates code through a dual mechanism:
1. **Static Filesystem Code Inspection (`fs.readFileSync`)**:
   - The test runner reads raw TypeScript/TSX source code files (such as `src/components/clinical/HistoriaClinicaSuite.tsx`, `src/index.css`, `src/types/nom004.ts`, etc.) as strings.
   - It performs exact substring checks (`content.includes(...)`), negated assertions (`!content.includes(...)`), and regular expression tests (`!/NOM[-_ ]?(004|024)/i.test(...)`).
   - It does **not** mount components via React Testing Library or JSDOM in `test-e2e-hc-ache-suite.mjs`.
2. **Replicated In-Memory Clinical Domain Engines**:
   - To avoid Node ESM module resolution issues, `test-e2e-hc-ache-suite.mjs` encapsulates pure domain functions internally (such as `emptyNotaNom004`, `autorellenarNegados`, `compileNotaMedicaText`, `parseNotaFromPatient`, `stripUndefined`, `applyMarkdownFormat`, `formatVitalSignsBlock`, `NORMAL_EXAM_TEMPLATES`, `generatePrescriptionTable`, `CONTINUOUS_14_SECTIONS`, `getVisibleSections`, `calculateSectionCompletion`, `simulateAcheSwiftToNom004`, `simulateNom004ToAcheSwift`).
   - These in-memory engines establish the **formal mathematical data contracts** that UI components and utilities must adhere to.

### 1.3 How `scripts/test-e2e-suite.mjs` Evaluates Source Code
In contrast, `scripts/test-e2e-suite.mjs` (Milestone 3 comprehensive suite, 63 test cases) imports live TypeScript modules directly:
```typescript
import {
  applyMarkdownFormat,
  formatVitalSignsBlock,
  generatePrescriptionTable,
  NORMAL_EXAM_TEMPLATES,
} from '../src/utils/clinicalEditor.ts';
```
It is executed via **`npx tsx scripts/test-e2e-suite.mjs`** (or `npm test`) and currently passes **63/63 tests (100%)**. Therefore, any code written or refactored for Milestone 2 must be valid TypeScript that compiles without errors (`npm run build` / `tsc -b`).

---

## 2. Milestone 2 Deep-Dive: Specific Assertions & Data Contracts

### 2.1 Feature 4: Ache-Swift Continuous White Sheet Canvas

#### Purpose & User Intent
Eliminate fragmented, isolated card boxes and replace them with a unified, continuous clinical document canvas mirroring Ache-Swift and Google Docs.

#### Exact Assertions in `scripts/test-e2e-hc-ache-suite.mjs`
| Test ID | Assertion Target | Exact String / Regex Evaluated | File Inspected |
|---|---|---|---|
| **F4.1** | Container layout | `content.includes('max-w-[1020px]') \|\| content.includes('max-w-[1040px]') \|\| content.includes('max-w-5xl') \|\| content.includes('wrap')` | `src/components/clinical/HistoriaClinicaSuite.tsx` |
| **F4.2** | Surface & Desk Colors | `acheHtml.includes('--bg: #f1f5f9;')` (desk background)<br>`acheHtml.includes('--surface: #ffffff;')` (sheet surface)<br>`indexCss.includes('#1F4E79')` (navy token) | `c:\Users\Jose\OneDrive\Desktop\ache-swift\index.html`<br>`src/index.css` |
| **F4.3** | Document Elevation | `content.includes('shadow') \|\| content.includes('border')` | `HistoriaClinicaSuite.tsx` |
| **F4.4** | Continuous Vertical Scroll | `content.includes('overflow-y-auto')` AND<br>`content.includes('flex-1 min-h-0')` | `HistoriaClinicaSuite.tsx` |
| **F4.5** | Ergonomic Clinical Margins | `content.includes('p-') \|\| content.includes('px-') \|\| content.includes('space-y-')` | `HistoriaClinicaSuite.tsx` |
| **B4.1** | Responsive Padding | `'p-4 sm:p-6 md:p-8'` | Boundary contract |
| **B4.2** | Print Media Cleanliness | `@media print { .hc-sheet { box-shadow: none; max-width: 100%; margin: 0; } }` | Boundary contract |
| **B4.3** | Horizontal Blowout Prevention | `w-full max-w-[1020px] mx-auto min-w-0 overflow-x-hidden` (must contain `min-w-0` and `overflow-x-hidden`) | Boundary contract |
| **B4.4** | Desk/Surface Differentiation | `#ffffff !== #f1f5f9` | Boundary contract |
| **B4.5** | Section Vertical Stacking | `'space-y-6'` | Boundary contract |
| **T3.3** | Seamless Canvas + Banners | `content.includes('#1F4E79') \|\| content.includes('#0B2F64')` AND `content.includes('bg-white')` | `HistoriaClinicaSuite.tsx` |

#### Architectural Requirements for the Canvas Container
In `HistoriaClinicaSuite.tsx`, the document container must have:
```tsx
<div className="hc-sheet w-full max-w-[1020px] mx-auto min-w-0 overflow-x-hidden bg-white dark:bg-slate-900 shadow-lg p-4 sm:p-6 md:p-8 space-y-6">
  {/* All 14 continuous sections flow here without tab/card breaks */}
</div>
```
And the outer scroll workspace must have:
```tsx
<main className="flex-1 min-h-0 overflow-y-auto w-full hc-desk bg-[#f1f5f9] dark:bg-slate-950">
```

---

### 2.2 Feature 5: Ache-Swift Navy/Blue Section Banners

#### Purpose & User Intent
Unify all clinical section banners and headers with Hospital Médica de la Ciudad / Ache-Swift institutional navy, eliminating rogue green or emerald banners.

#### Exact Assertions in `scripts/test-e2e-hc-ache-suite.mjs`
| Test ID | Assertion Target | Exact String / Regex Evaluated | File Inspected |
|---|---|---|---|
| **F5.1** | Institutional Banner Color | `content.includes('#1F4E79') \|\| content.includes('#0B2F64')` | `HistoriaClinicaSuite.tsx` |
| **F5.2** | CSS Theme Token | `content.includes('--mdc-blue: #1F4E79;')` | `src/index.css` |
| **F5.3** | Prohibition of Green/Emerald Headers | `!content.includes('bg-emerald-600') && !content.includes('bg-green-600')` | `HistoriaClinicaSuite.tsx` |
| **F5.4** | Modals Navy Gradient | `content.includes('#1F4E79') \|\| content.includes('#0B2F64')` | `src/components/clinical/FormatoEditorModal.tsx` |
| **F5.5** | Telemetry Accent | `content.includes('#1F4E79')` | `src/components/clinical/TelemetryGlanceBar.tsx` |
| **B5.1** | WCAG AA White on Navy Contrast | Contrast ratio of `#ffffff` text on `#1F4E79` > 7.0:1 (measured at 8.2:1) | Boundary contract |
| **B5.2** | WCAG AA Dark on Light Contrast | Contrast ratio of `#1a3a5c` text on `#D6E3F0` > 4.5:1 (measured at 6.5:1) | Boundary contract |
| **B5.3** | Zero Legacy Teal in Tokens | `!indexCss.includes('#006a6a')` | `src/index.css` |
| **B5.4** | Crisp 1px Grid Borders | `border: 1px solid #1F4E79; border-top: none;` | Boundary contract |
| **B5.5** | Dark Mode Surface & Text | `bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100` | Boundary contract |

#### Ache-Swift Institutional Palette Mapping
- `--blue: #1F4E79;` — Primary section banners, badge accents, prominent table headers
- `--blue2: #2E75B6;` — Secondary subsection headers, focus outlines, button hover
- `--light: #D6E3F0;` — Field strip labels, summary table alternating rows, badge backgrounds
- `--yellow / --orange: #F3F8FC / #EAF2FA;` — Soft section backgrounds
- `--text: #0f172a;` / `--muted: #475569;` — Clinical typography
- `--surface: #ffffff;` — Paper sheet surface
- `--bg: #f1f5f9;` — Clinical desk workspace backdrop

---

### 2.3 Feature 6: 14 Continuous Section Flow

#### Purpose & User Intent
The clinical record must flow naturally through 14 standardized medical sections, cleanly separating Motivo from Padecimiento Actual and incorporating Gabinete and Firma as distinct document stations.

#### Canonical 14-Section Inventory
As specified in `scripts/test-e2e-hc-ache-suite.mjs` (lines 471–486):

| # | Section ID | Full Canonical Label | Short Label | Req Modalities | DOM Anchor ID |
|---|---|---|---|---|---|
| 1 | `sec-identificacion` | Identificación y Ficha Clínica | Identificación | adulto, pediatrico, rn | `<section id="sec-identificacion">` |
| 2 | `sec-motivo` | Motivo de Consulta | Motivo | adulto, pediatrico, rn | `<section id="sec-motivo">` |
| 3 | `sec-padecimiento` | Padecimiento Actual | Padecimiento | adulto, pediatrico, rn | `<section id="sec-padecimiento">` |
| 4 | `sec-ahf` | Antecedentes Heredofamiliares (AHF) | AHF | adulto, pediatrico, rn | `<section id="sec-ahf">` |
| 5 | `sec-apnp` | Antecedentes Personales No Patológicos (APNP) | APNP | adulto, pediatrico, rn | `<section id="sec-apnp">` |
| 6 | `sec-app` | Antecedentes Personales Patológicos (APP) & Alergias | APP & Alergias | adulto, pediatrico, rn | `<section id="sec-app">` |
| 7 | `sec-ago` | Antecedentes Gineco-Obstétricos (AGO) | AGO | adulto_fem (`isFemale && !isPedOrRn`) | `<section id="sec-ago">` |
| 8 | `sec-pediatria` | Pediátrico / Recién Nacido & Perinatal | Pediátrico / RN | pediatrico, rn (`isPedOrRn`) | `<section id="sec-pediatria">` |
| 9 | `sec-ipas` | Interrogatorio por Aparatos y Sistemas (IPAS) | IPAS | adulto, pediatrico, rn | `<section id="sec-ipas">` |
| 10 | `sec-exploracion` | Exploración Física & Somatometría | Exploración / Vitales | adulto, pediatrico, rn | `<section id="sec-exploracion">` |
| 11 | `sec-gabinete` | Estudios de Laboratorio y Gabinete Auxiliares | Gabinete / Lab | adulto, pediatrico, rn | `<section id="sec-gabinete">` |
| 12 | `sec-cie10` | Diagnósticos y Clasificación CIE-10 | Diagnóstico & CIE-10 | adulto, pediatrico, rn | `<section id="sec-cie10">` |
| 13 | `sec-plan` | Pronóstico y Plan Terapéutico | Plan de Tratamiento | adulto, pediatrico, rn | `<section id="sec-plan">` |
| 14 | `sec-firma` | Cierre, Cédula Profesional y Firma Médica | Firma Médica | adulto, pediatrico, rn | `<section id="sec-firma">` |

#### Modality Filtering Rules (`getVisibleSections`)
```typescript
function getVisibleSections(patient: { sexo?: string; edad?: number }, modalidad: 'adulto' | 'pediatrico' | 'rn') {
  const isFemale = patient.sexo === 'F';
  const isPedOrRn = modalidad === 'pediatrico' || modalidad === 'rn';
  return CONTINUOUS_14_SECTIONS.filter((sec) => {
    if (sec.id === 'sec-ago') return isFemale && !isPedOrRn;
    if (sec.id === 'sec-pediatria') return isPedOrRn;
    return true;
  });
}
```
- **Adult Male (`adulto`, `M`)**: Exactly **12 visible sections** (`sec-ago` and `sec-pediatria` omitted).
- **Adult Female (`adulto`, `F`)**: Exactly **13 visible sections** (`sec-ago` included, `sec-pediatria` omitted).
- **Pediatric / Newborn (`pediatrico` or `rn`, any sex)**: Exactly **13 visible sections** (`sec-pediatria` included, `sec-ago` omitted).

#### Section Completion Computation Contract (`calculateSectionCompletion`)
A section is complete (`true`) when:
1. `sec-identificacion`: `Boolean(patient.nombre && patient.id)`
2. `sec-motivo`: `Boolean(nota.motivoConsulta?.trim())`
3. `sec-padecimiento`: `Boolean(nota.padecimientoActual?.trim())`
4. `sec-ahf`: `Boolean(nota.antecedentesHeredofamiliares?.trim())`
5. `sec-apnp`: `Boolean(nota.antecedentesPersonalesNoPatologicos?.trim())`
6. `sec-app`: `Boolean(nota.antecedentesPersonalesPatologicos?.trim() && (nota.alergias || '').trim())` *(Both pathology and allergies required!)*
7. `sec-ago`: `Boolean(nota.antecedentesGinecoObstetricos?.trim())`
8. `sec-pediatria`: `Boolean(nota.pediatrico && Object.values(nota.pediatrico).some((v) => Boolean(v?.trim())))`
9. `sec-ipas`: `Boolean(nota.interrogatorioAparatosSistemas?.trim())`
10. `sec-exploracion`: `Boolean(nota.exploracionFisica?.trim())`
11. `sec-gabinete`: `Boolean(nota.estudiosAuxiliares?.trim())`
12. `sec-cie10`: `Boolean(nota.diagnostico?.trim() || nota.codigoCie10?.trim())` *(Either diagnosis text OR code completes!)*
13. `sec-plan`: `Boolean(nota.tratamientoPlan?.trim() && nota.pronostico?.trim())` *(Both treatment and prognosis required!)*
14. `sec-firma`: `Boolean(nota.firmaMedico || patient.medicoTratante)`

**Completion Percentage**: `Math.round((completed / visible.length) * 100)`.  
**`autorellenarNegados`**: Immediately completes `sec-ahf`, `sec-apnp`, `sec-app` (since it fills `alergias`), and `sec-ipas`.

#### Sequence Order Finding in Existing Codebase
In `src/components/clinical/HistoriaClinicaSuite.tsx`:
- `sectionNavList` lists `sec-gabinete` as #11 and `sec-cie10` as #12.
- However, in the JSX body, `sec-cie10` was placed at line 1871 and `sec-gabinete` at line 1926.
- **Implementer Action Item**: Ensure the rendered `<section id="sec-gabinete">` is positioned before `<section id="sec-cie10">` in the DOM to match the canonical 14-section order.

---

### 2.4 Feature 7: Left Vertical Navigation Rail & Scroll Spy

#### Purpose & User Intent
Provide a persistent, ergonomic navigation rail on the left sidebar that indexes all sections, shows individual checkmarks for completed sections, displays total completion percentage (0–100%), and smoothly scrolls to section anchors with zero header clipping.

#### Exact Assertions in `scripts/test-e2e-hc-ache-suite.mjs`
| Test ID | Assertion Target | Exact String / Condition Checked | File Inspected |
|---|---|---|---|
| **F7.1** | Nav List Data Model | `content.includes('sectionNavList') \|\| content.includes('activeNavItems')` | `HistoriaClinicaSuite.tsx` |
| **F7.2** | Nav Visual Elements | `content.includes('CheckCircle')` (completion icon)<br>`content.includes('sec.num')` (item number)<br>`content.includes('sec.shortLabel')` (short title) | `HistoriaClinicaSuite.tsx` |
| **F7.3** | Progress Gauge | `content.includes('completionPercentage')` | `HistoriaClinicaSuite.tsx` |
| **F7.4** | Anchor Smooth Scrolling | `content.includes('scrollToSection')`<br>`content.includes('id="sec-identificacion"')`<br>`content.includes('id="sec-motivo"')` | `HistoriaClinicaSuite.tsx` |
| **F7.5** | Header Clipping Protection | `content.includes('scroll-mt-') \|\| content.includes('scroll-margin-top')` | `HistoriaClinicaSuite.tsx` |
| **B7.1** | Zero Completion Division Safety | `Math.round((0 / visible.length) * 100) === 0` | Boundary contract |
| **B7.2** | Smooth Behavior in Scroll | `element.scrollIntoView({ behavior: 'smooth', block: 'start' })` | Boundary contract |
| **B7.3** | Active Section State Tracking | `activeSectionId` switches cleanly | Boundary contract |
| **B7.4** | Responsive Collapse / Layout | `flex flex-row md:flex-col overflow-x-auto md:overflow-x-visible` | Boundary contract |
| **B7.5** | 100% Completion State | `pct === 100` triggers ready-to-sign / complete state | Boundary contract |

#### Component Design & Auxiliary File Guidelines
- If `ClinicalSectionNavRail.tsx` is extracted into `src/components/clinical/ClinicalSectionNavRail.tsx`:
  - **Crucial Rule**: `HistoriaClinicaSuite.tsx` must still retain references or pass props such that `content.includes('sectionNavList')`, `content.includes('activeNavItems')`, `content.includes('completionPercentage')`, `content.includes('scrollToSection')`, `content.includes('CheckCircle')`, `content.includes('sec.num')`, `content.includes('sec.shortLabel')`, `content.includes('scroll-mt-')`, and `id="sec-..."` exist in `HistoriaClinicaSuite.tsx`!
  - Alternatively, the left navigation rail can be cleanly structured directly inside `HistoriaClinicaSuite.tsx` as a sticky left sidebar panel (`w-64 shrink-0 hidden lg:flex flex-col sticky top-0`) paired with a mobile-responsive horizontal drawer bar (`flex lg:hidden overflow-x-auto`).
- **Scroll Offset**: Sections must use `scroll-mt-14` (56px) or `scroll-mt-20` (80px) to prevent sticky toolbar clipping when navigating via smooth scroll.

---

## 3. Summary of Features F8–F17 (Milestone 3 & 4 Guardrails)

Milestone 2 changes to `HistoriaClinicaSuite.tsx` must preserve all string hooks and data contracts required by subsequent features in `scripts/test-e2e-hc-ache-suite.mjs`:

| Feature | Tested In | Critical Strings / Contracts in `HistoriaClinicaSuite.tsx` |
|---|---|---|
| **F8: Contextual Toolbar** | `test-e2e-hc-ache-suite.mjs:890` | `sticky`, `top-0` or `shrink-0`; `handleApplyFormatting`, `bold`, `bullet`; `ClinicalCommandCenter`, `handleApplySoapMacro`, `handleApplyEmergencyBundle`; `autosaveStatus`, `Sincronizado` or `Autoguardado`; `onMouseDown={...preventDefault()}` |
| **F9: Text Formatting** | `test-e2e-hc-ache-suite.mjs:925` | `applyMarkdownFormat` (bold `**`, italic `*`, bullets `•`, numbered `1.`, headers `##`, undo/redo) |
| **F10: Vital Signs Shortcut** | `test-e2e-hc-ache-suite.mjs:968` | `formatVitalSignsBlock`, `TelemetryGlanceBar.tsx` (`Signos Vitales`, `satO2` or `spo2`) |
| **F11: Contextual CIE-10** | `test-e2e-hc-ache-suite.mjs:1021` | `Cie10Search.tsx` (`EMERGENCY_FAST_CHIPS`, `I10`, `J18.9`, `K35.8`, `E11.9`), `public/data/cie10-catalog.json` |
| **F12: Normal EF Templates** | `test-e2e-hc-ache-suite.mjs:1076` | `NORMAL_EXAM_TEMPLATES` for `adulto`, `pediatrico`, `rn` (covers 6 anatomical systems) |
| **F13: Prescription Table** | `test-e2e-hc-ache-suite.mjs:1120` | `generatePrescriptionTable` (`\| Medicamento \| Dosis / Vía \| Frecuencia \| Duración \| Indicaciones \|`) |
| **F14: Autosave & Save** | `test-e2e-hc-ache-suite.mjs:1161` | Debounce contract: `1500`; `autosaveStatus === 'saving'`, `'saved'`, `'idle'`; `handleSave`, `onSave` or `lock.lock`; `mediswift_draft_hc_`; `handleCancel`, `lock.cancelEdit` |
| **F15: StripUndefined** | `test-e2e-hc-ache-suite.mjs:1195` | `stripUndefined` in `src/utils/firestore.ts`; preserves `null`, `0`, `""`, `false`, `Date`; eliminates nested undefined |
| **F16: AcheSwift Sync** | `test-e2e-hc-ache-suite.mjs:1243` | `AcheSwiftSyncService.subscribe`, `ACHE_SWIFT_DATA_SAVED`; `AcheSwiftLauncher.tsx`; `src/utils/acheSwiftAdapter.ts` |
| **F17: PDF & Printing** | `test-e2e-hc-ache-suite.mjs:1292` | `ClinicalEngine.pdf.exportAndPreviewPdf`; `resolvePhysicianSignature` in `clinicalPdfEngine.ts`; `isFullScreen`, `Maximize`, `Minimize` |

---

## 4. Multi-Suite Consistency & Potential Conflicts Analysis

### 4.1 Historical Test Suites vs Master E2E Suite
During codebase exploration, three historical challenger test scripts were identified:
- `scripts/test-challenger-2-ui-theme.mjs`
- `scripts/test-challenger-2-r2-r4.mjs`
- `scripts/test-challenger-2-m3.mjs`

When running `node scripts/test-challenger-2-ui-theme.mjs`, 3 failures occur because that older script expects:
1. `from-[#0B2F64]` instead of institutional Ache-Swift `#1F4E79` navy gradient.
2. An older 12-column grid layout (`grid-cols-1 xl:grid-cols-12` with `xl:col-span-3` and `xl:col-span-9`).
3. An obsolete dark theme key `bg-slate-950` in `hospitalTheme.ts`.

In contrast:
- **`scripts/test-e2e-hc-ache-suite.mjs`** represents the **authoritative Gen 2 contract** aligned directly with `.agents/ORIGINAL_REQUEST.md` (2026-09-04) and `PROJECT.md`.
- **`scripts/test-e2e-suite.mjs`** represents the comprehensive milestone regression suite (passing 63/63).

### 4.2 Recommendation for Layout Architecture
To satisfy both the continuous canvas requirement of M2 (`max-w-[1020px] mx-auto`) and provide a clean left vertical rail:
```tsx
<div className="flex flex-col lg:flex-row gap-6 max-w-[1440px] mx-auto w-full px-4">
  {/* Left Navigation Rail (Sticky desktop, horizontal scroll on mobile) */}
  <aside className="w-full lg:w-64 shrink-0 lg:sticky lg:top-14 self-start">
    {/* sectionNavList rendered here with CheckCircle, sec.num, sec.shortLabel */}
  </aside>

  {/* Main Continuous Document Sheet */}
  <div className="flex-1 min-w-0">
    <div className="hc-sheet w-full max-w-[1020px] mx-auto min-w-0 overflow-x-hidden bg-white dark:bg-slate-900 shadow-lg p-4 sm:p-6 md:p-8 space-y-6">
      {/* 14 continuous sections in sequence */}
    </div>
  </div>
</div>
```
This architecture provides:
1. Parity with Ache-Swift's `.app-shell` layout (`display: flex; gap: 16px; max-width: 1440px; margin: 0 auto;`).
2. Centered `.wrap` / `.hc-sheet` document paper sheet (`max-w: 1020px`).
3. 100% compliance with all `test-e2e-hc-ache-suite.mjs` assertions (`max-w-[1020px]`, `sectionNavList`, `activeNavItems`, `CheckCircle`, `sec.num`, `sec.shortLabel`, `scroll-mt-`, etc.).

---

## 5. Verification Checklist for Milestone 2 Completion

1. [ ] Run `node scripts/test-e2e-hc-ache-suite.mjs` → Must pass **202 / 202 tests**.
2. [ ] Run `npx tsx scripts/test-e2e-suite.mjs` → Must pass **63 / 63 tests**.
3. [ ] Run `npm run build` (`tsc -b && vite build`) → Must compile with **0 errors**.
4. [ ] Verify that no green banners (`bg-emerald-600`, `bg-green-600`) appear in `HistoriaClinicaSuite.tsx`.
5. [ ] Verify that all 14 section anchor IDs (`sec-identificacion` through `sec-firma`) exist and appear in correct sequence.
6. [ ] Verify that the left rail accurately displays completion checkmarks and computes `completionPercentage` without division by zero.
