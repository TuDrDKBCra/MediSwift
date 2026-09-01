# Handoff Report: Clinical History Redesign & Parity Survey

**Agent**: Explorer Survey 1 (`explorer_survey_1`)  
**Parent**: Orchestrator (`5bbc463c-ce6c-4555-8198-76276a3c6596`)  
**Workspaces Analyzed**:  
1. MediSwift: `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad`  
2. AcheSwift: `c:\Users\Jose\OneDrive\Desktop\ache-swift`  
**Date**: 2026-08-31  

---

## 1. Observation

### 1.1 Architectural Mapping of Clinical History Components

#### MediSwift (`c:\Users\Jose\Desktop\Proyectos\MedicaCiudad`)
* **`src/components/clinical/HistoriaClinicaSuite.tsx`** (1,494 lines, 71 KB):
  - Primary NOM-004 clinical history editor with dual-pane layout, auto-save debounce (1.5s), Firestore sync, and AcheSwift live event listener (`AcheSwiftSyncService.subscribe`).
  - Contains sections: Motivo y Padecimiento (lines 771-824), Antecedentes AHF/APNP/APP/Alergias/AGO (lines 826-1036), Pediátrico/RN (lines 1040-1116), Exploración Física & Somatometría IMC (lines 1119-1209), Diagnóstico CIE-10 & Estudios (lines 1212-1264), Pronóstico & Plan (lines 1267-1324).
  - Navigation: Currently rendered as floating horizontal pills on top (lines 421-480) and a right-hand sidebar for audit/tools (lines 1329-1456).
* **`src/components/clinical/ClinicalCommandCenter.tsx`** (15 KB):
  - Sticky macro and regimen bar supporting 6 SOAP macros, 4 emergency bundles, and 5 prescription templates.
* **`src/components/clinical/TelemetryGlanceBar.tsx`** (13 KB):
  - Live vital signs summary bar pinned below the command center.
* **`src/components/clinical/AcheSwiftLauncher.tsx`** (4.7 KB):
  - Launcher button/banner to open AcheSwift standalone window/popup with synced payload.
* **`src/components/clinical/ClinicalCalculatorsModal.tsx`** (19.4 KB):
  - Interactive medical calculators (TFG MDRD/CKD-EPI, Alvarado, CURB-65, Parkland, CHA2DS2-VASc).
* **`src/components/pharmacy/VademecumViewerModal.tsx`**:
  - Pharmacological monograph viewer with renal dose adjustment tables.
* **`src/components/ResumenClinicoModal.tsx`** (9 KB):
  - Modal for interactive editing, preview, and generation of structured SOAP discharge summaries.
* **`src/components/PatientVisitHub.tsx`** (24.4 KB):
  - Main clinical encounter tab container (Historia Clínica, Notas Médicas, Signos Vitales, Solicitudes, Receta, Consentimientos, Aseguradoras, Finanzas).
* **`src/components/ReceptionModal.tsx`** (30.6 KB) & **`src/components/PatientEditModal.tsx`** (11.6 KB):
  - Modals handling patient registration, triage priority, and demographic data.
* **`src/types/nom004.ts`** (142 lines):
  - Core types: `NotaMedicaNom004`, `PediatricoInfo`, `SomatometriaInfo`, `emptyNotaNom004`, `compileNotaMedicaText`, `parseNotaFromPatient`.
* **`src/utils/acheSwiftAdapter.ts`** (828 lines):
  - Bidirectional mapper between MediSwift `Patient` / `NotaMedicaNom004` and AcheSwift `AcheSwiftFormData`.
* **`src/utils/historiaClinicaDocx.ts`**, **`src/utils/print.ts`**, **`src/utils/clinicalPrintViewer.ts`**:
  - Official Hospital Médica de la Ciudad PDF and Word document generators with institutional headers.

#### AcheSwift (`c:\Users\Jose\OneDrive\Desktop\ache-swift`)
* **`index.html`** (16,980 lines, 920 KB):
  - Native clinical application with 14 standardized sections (`#doc_hc`), top toolbar (`.toolbar`, line 118, 154), collapsible tools sidebar (`.doc-sidebar`, line 1796), and live sync.
* **`hc-ped-rn.js`** (405 lines, 29 KB):
  - Dedicated clinical forms for Pediatrics (`#doc_hc_ped`, line 118) and Newborn/Neonatal (`#doc_hc_rn`, line 203) with APGAR (1/5/10 min), Silverman-Andersen, Capurro/Ballard, Vitamin K, Ophthalmic prophylaxis, screening (tamiz metabólico/auditivo/cardiaco), and maternal data.
* **`resumen-engine.js`** (35 KB):
  - Dynamic SOAP synthesis engine extracting positive vs negative findings.
* **`expediente-hub.js`** (32 KB):
  - Patient history drawer and multi-document switcher.
* **`session-profile.js`** (20 KB) & **`medicos-catalog.js`** (24 KB):
  - Physician credentials, signatures, and institutional header configuration.

---

### 1.2 Color Identity & Palette Audit: Green/Teal vs Institutional Navy/Blue

#### Discrepant Green / Teal / Emerald Tokens in MediSwift
1. **`src/theme/hospitalTheme.ts`**:
   - Line 5: `teal: '#006a6a'`
   - Line 7: `blue: '#006a6a'`
   - Line 8: `blueDark: '#004f4f'`
   - Line 11: `m3Primary: '#006a6a'`
   - Line 22: `focus:border-teal-700 focus:ring-teal-700/25`
   - Line 25: `accent: 'bg-[#006a6a] hover:bg-[#004f4f]'`
   - Line 26: `accentGreen: 'bg-[#006a6a] hover:bg-[#004f4f]'`
   - Line 29: `textAccent: 'text-teal-800 font-bold'`
   - Line 41: `accent: 'bg-[#2dd4bf] hover:bg-[#5eead4]'` (Dark mode)
   - Line 45: `textAccent: 'text-teal-300 font-bold'`
   - Line 59: `Verde: 'bg-teal-600 dark:bg-teal-500'`
2. **`src/index.css`**:
   - Line 8: `--mdc-teal: #006a6a;`
   - Line 10: `--mdc-blue: #006a6a;`
   - Line 11: `--mdc-blue-dark: #004f4f;`
   - Line 21: `--md-sys-color-primary: #006a6a;`
   - Line 23: `--md-sys-color-primary-container: #9cf1f0;`
   - Line 25: `--md-sys-color-secondary: #4a6363;`
   - Line 45-50: `[data-theme-preset='clinical']` overrides navy to `#064e3b`, `#10b981`, `#059669`.
   - Line 261: `*:focus-visible { outline: 3px solid var(--mdc-teal); }`
   - Line 327: `.his-btn-primary { background: var(--md-sys-color-primary, var(--mdc-teal)); }`
3. **`src/components/clinical/HistoriaClinicaSuite.tsx`**:
   - Lines 431, 438, 454, 461, 468: Quick pills hover `hover:border-mdc-teal`.
   - Lines 446, 503: Pediatric modality badge `bg-mdc-teal` / `bg-teal-50 text-teal-700`.
   - Line 550: SOAP synthesis button `bg-gradient-to-r from-teal-600 to-emerald-600`.
   - Lines 773, 827, 1120, 1213, 1268: Section headers `text-mdc-blue dark:text-mdc-teal`.
   - Lines 843, 888, 933: Quick negation chips `text-emerald-600 dark:text-emerald-400`.
   - Line 1040: Pediatric block `border-teal-300/80 bg-teal-50/40 text-teal-800`.
   - Line 1446: Vademecum button `bg-teal-700 hover:bg-teal-600`.
4. **`src/components/LoginScreen.tsx`**:
   - Lines 87, 91, 104, 142, 177, 199, 209, 237, 243, 258: Gradient from `mdc-teal to teal-400`, `focus:ring-mdc-teal`, `text-teal-300`.

#### Official Institutional Navy / Blue Palette (AcheSwift & Hospital Médica de la Ciudad)
* **Institutional Brand Navy**: `#0B2F64` / `#0B1F3A` (Toolbar & print headers: `linear-gradient(135deg, #163a5f 0%, #1F4E79 55%, #2a6aa8 100%)`).
* **Medical Primary Blue**: `#1F4E79` / `#1e3a8a` / `#1e40af` (Headers, borders, primary action buttons).
* **Interactive Secondary Blue**: `#2E75B6` / `#2563eb` / `#3b82f6` (Active tabs, badges, links, hover states).
* **Clinical Surface & Backgrounds**:
  - Main background: `#f1f5f9` (Slate 100) / `#e2e8f0` (Slate 200)
  - Card / Panel background: `#ffffff` (Pure white) with `#cbd5e1` / `#94a3b8` borders.
  - Soft tinted panels: `#EAF2FA` / `#D6E3F0` / `#F3F8FC` (Soft hospital blue accents).
* **Focus Outline**: `#2563eb` / `#ffbf47` (High-contrast accessible focus ring).
* **Status Badges**:
  - Critical / Allergies / Urgencias: `#dc2626` (Red 600) / `#fee2e2` (Red 100)
  - Warning / Pendiente: `#d97706` (Amber 600) / `#fef3c7` (Amber 100)
  - Completed / Verified: `#15803d` / `#16a34a` (Standard green for clinical triage/success ONLY, never used as brand/chrome theme).

---

### 1.3 Navigation Layout Analysis: Current Top Pills vs Left Sidebar

| Aspect | Current MediSwift Layout | Target AcheSwift Parity & Modern Clinical UI |
|---|---|---|
| **Primary Location** | Horizontal scrollable bar at top (`overflow-x-auto`) | **Left vertical structured sidebar** (`w-64` / `w-72` sticky panel) |
| **Section Scope** | Only 6 grouped pills (Motivo, Antecedentes, Pediátrico, Exploración, CIE-10, Plan, Auditoría) | **Complete 11-section clinical index**: <br>1. Identificación<br>2. Motivo & Padecimiento Actual<br>3. Heredofamiliares (AHF)<br>4. No Patológicos (APNP)<br>5. Patológicos (APP) & Alergias<br>6. Gineco-Obstétricos (AGO, condicional)<br>7. Pediátrico / RN (condicional)<br>8. Interrogatorio Aparatos y Sistemas<br>9. Exploración Física & Somatometría<br>10. Diagnósticos & CIE-10<br>11. Pronóstico & Plan Terapéutico |
| **Progress & Completion** | Only a global NOM-004 percentage bar in the right audit card | **Individual section completion indicators** (checkmarks for filled sections, dot badges for pending), with an overarching progress gauge (e.g. `9/11 completas · 82%`) |
| **Desktop Layout** | 8-col form left, 4-col audit/tools right (`xl:grid-cols-12`) | **3-Pane or 2-Pane Ergonometric Grid**: <br>• **Left Pane (3 cols)**: Section Navigation Sidebar + Completion tracker + Subtype switcher + 1-Click NEG button.<br>• **Center/Main Pane (6-7 cols)**: Spacious clinical card forms.<br>• **Right Pane (2-3 cols or Collapsible Drawer)**: Vital signs telemetry, live audit gauge, medical calculators & vademecum. |
| **Scroll Sync** | One-way jump (`scrollToSection`) | Two-way sync: Clicking jumps to section, and scrolling updates the active highlighted item via `IntersectionObserver`. |

---

### 1.4 Name and Surname Mapping Audit (R3)

#### Critical Code Inconsistencies Discovered
1. **`src/utils/pdfFormHelpers.ts` (lines 8-32)**:
   ```ts
   export function splitPatientName(fullName: string) {
     const parts = (fullName || '').trim().split(/\s+/).filter(Boolean);
     if (parts.length >= 4) {
       return { apellidoPaterno: parts[0], apellidoMaterno: parts[1], nombres: parts.slice(2).join(' ') };
     }
     if (parts.length === 3) {
       return { apellidoPaterno: parts[0], apellidoMaterno: parts[1], nombres: parts[2] };
     }
     if (parts.length === 2) {
       return { apellidoPaterno: parts[0], apellidoMaterno: '', nombres: parts[1] };
     }
     return { apellidoPaterno: '', apellidoMaterno: '', nombres: parts[0] ?? '' };
   }
   ```
   *Flaw*: Assumes `parts[0]` is the *paternal surname* and `parts[parts.length - 1]` is the given name!
2. **`src/utils/acheSwiftAdapter.ts` (lines 303-317)**:
   ```ts
   export function splitFullName(full: string) {
     const clean = full.trim().replace(/\s+/g, ' ');
     const parts = clean.split(' ');
     if (parts.length === 1) return { nombres: parts[0], paterno: '', materno: '' };
     if (parts.length === 2) return { nombres: parts[0], paterno: parts[1], materno: '' };
     if (parts.length === 3) return { nombres: parts[0], paterno: parts[1], materno: parts[2] };
     const materno = parts.pop() || '';
     const paterno = parts.pop() || '';
     const nombres = parts.join(' ');
     return { nombres, paterno, materno };
   }
   ```
   *Flaw*: Directly contradicts `pdfFormHelpers.ts` by assuming `parts[0]` is the *given name*!
3. **Form Inputs (`ReceptionModal.tsx`, `PatientEditModal.tsx`)**:
   - Both capture a single text field `nombre` with ambiguous placeholder (`"Apellidos y nombre — se buscan expedientes existentes"`).
   - AcheSwift's `index.html` (lines 5133-5145) explicitly provides 3 distinct inputs: `apellido_paterno`, `apellido_materno`, `nombres`, and calculates full `nombre`.

---

### 1.5 Clinical Prefill & 'Autorellenar NEG' Tooling (R4)

#### Discovery in AcheSwift & MediSwift
* In AcheSwift (`index.html` line 8794, 8958), `rellenarVacios(true)` was previously called automatically when opening a new HC, populating generic placeholder text (e.g. `habitus: "Edad aparente igual a cronológica..."`, `ef_piel: "Sin alteraciones"`, `dx: "Pendiente de integrar"`, `plan: "Medidas generales..."`).
* **Requirement R4 states**: All arbitrary automatic prefill upon opening an empty HC must be **strictly eliminated**.
* **Retained Tool**: The single-click **«Autorellenar NEG (Negados / Sin antecedentes de importancia)»** button must be placed prominently in the sidebar header and top action bar to allow instantaneous 1-click population of negative findings across:
  - AHF: `Negados`
  - APNP: `Tabaquismo, alcoholismo y toxicomanías negados. Hábitos higiénicos y dietéticos adecuados.`
  - APP: `Sin antecedentes patológicos crónicos, quirúrgicos ni transfusionales.`
  - Alergias: `Negadas`
  - IPAS: `Interrogatorio por aparatos y sistemas negativo / sin sintomatología referida.`

---

### 1.6 Subtypes Handling: Adulto, Pediátrico, Recién Nacido (RN)

1. **Age-Based Automatic Suggestion**:
   - Both MediSwift and AcheSwift calculate modality:
     - `edad === 0` (or `< 28 días` / `< 1 mes`): Recién Nacido (`rn`)
     - `edad > 0 && edad < 18`: Pediátrico (`pediatrico`)
     - `edad >= 18`: Adulto (`adulto`)
2. **Pediatric and Neonatal Form Parity**:
   - AcheSwift (`hc-ped-rn.js`) provides comprehensive dedicated modules:
     - **Pediatría**: Tutor legal (nombre, parentesco, tel), Antecedentes Perinatal (gesta, CPN, edad gestacional, tipo parto, peso al nacer, APGAR), Alimentación & Desarrollo (seno materno, ablactación, desarrollo psicomotor, escolaridad), Esquema de Vacunación (cartilla nacional), Exploración Física con percentiles y perímetro cefálico.
     - **Recién Nacido (RN)**: Datos Maternos (edad, grupo/Rh, CPN, patologías maternas), Parto y Nacimiento (hora, lugar, tipo parto, presentación, líquido amniótico, Capurro/Ballard, clasificación AEG/PEG/GEG), Valoración Inmediata (APGAR 1/5/10 min, Silverman-Andersen, reanimación), Tamizajes & Profilaxis (Vitamina K, profilaxis oftálmica, BCG/HepB, tamiz metabólico/auditivo/cardiaco), Alimentación (lactancia materna exclusiva, primera orina/meconio, alojamiento conjunto).
   - MediSwift's `NotaMedicaNom004.pediatrico` data structure is ready, but its UI currently renders only a 4-field card. Upgrading `HistoriaClinicaSuite.tsx` with dedicated sub-tabs / accordions will achieve full feature parity.

---

## 2. Logic Chain

1. **Premise 1**: The user request and design specification demand total visual identity parity with Hospital Médica de la Ciudad and AcheSwift, requiring elimination of green/teal accents (`#006a6a`, `#10b981`, `#2dd4bf`, `mdc-teal`, `emerald`) in favor of Institutional Navy (`#0B2F64`, `#0B1F3A`, `#1F4E79`, `#1e3a8a`, `#2563eb`).
2. **Premise 2**: Clinical workflows require rapid scanning and ergonometric navigation across all 11 NOM-004 sections. A persistent left vertical sidebar with section status badges, active scroll tracking, and progress indicators significantly reduces cognitive load compared to a horizontal top-scroll pill bar.
3. **Premise 3**: Inconsistent name-splitting logic between `pdfFormHelpers.ts` and `acheSwiftAdapter.ts` causes surname/name inversion in PDF exports and sync. Providing explicit form fields for `primerNombre`, `segundoNombre`, `apellidoPaterno`, and `apellidoMaterno` across all modals and adapters guarantees 100% data integrity.
4. **Premise 4**: Physicians require pristine, unpolluted blank notes for fresh consultations while relying on a 1-click «Autorellenar NEG» button to quickly record standard negative findings without manual typing.
5. **Premise 5**: Pediatric and Neonatal cases have distinct regulatory requirements (NOM-031-SSA2 and NOM-007-SSA2). Expanding MediSwift's pediatric section into dedicated Adult, Pediatric, and RN clinical cards satisfies both medical compliance and AcheSwift parity.

---

## 3. Caveats

1. **Read-Only Scope**: This report is purely analytical. No source code modifications were performed during this exploration.
2. **Third-Party Styling**: Some external plugins (e.g. FullCalendar in `index.css`) use CSS variables that should also be harmonized to `#0B2F64` / `#1F4E79` to avoid subtle green highlights during appointment scheduling.
3. **Legacy Patient Records**: Existing patient records in Firestore that stored a single string `nombre` will need backward-compatible parsing using an intelligent, standardized `splitPatientName` function until explicitly updated.

---

## 4. Conclusion & Actionable Recommendations

### R1. Color Palette Harmonization Plan
* Replace all `--mdc-teal: #006a6a` and `--mdc-blue: #006a6a` in `src/index.css` and `src/theme/hospitalTheme.ts` with institutional navy/blue (`#0B2F64`, `#1F4E79`, `#2563eb`, `#1e3a8a`).
* Replace green gradients in buttons and badges with navy-to-blue gradients (`from-blue-700 to-indigo-900` or `bg-[#1F4E79] hover:bg-[#163a5f]`).
* Reserve green tokens strictly for triage priority (`Verde`), NOM-004 audit compliance checks (`aptoParaFirma`), and financial positive balances.

### R2. Left Sidebar Navigation Architecture
* Refactor `HistoriaClinicaSuite.tsx` into a 3-column or responsive 2-column layout:
  - **Left Sidebar (`xl:col-span-3` or `280px` fixed/sticky)**:
    - Patient card header with photo/avatar, age, sex, insurance, and blood type.
    - Modality pill switcher (`Adulto` | `Pediátrico` | `Recién Nacido`).
    - 1-Click **«Autorellenar NEG»** prominent action button.
    - Global completion progress bar (`X/11 Secciones completas · Y%`).
    - Vertical list of 11 clinical sections with dynamic status icons (green checkmark for complete, amber dot for in-progress, gray ring for empty) and active scroll highlight.
  - **Main Form Body (`xl:col-span-9`)**:
    - Clean clinical card containers for each section with generous padding, clear typography, and subtle borders.
  - **Floating / Bottom Action Dock & Modal Triggers**:
    - Quick triggers for Calculators, Vademecum, SOAP Summary, Word/PDF export, and Fullscreen.

### R3. Strict Name / Surname Form Fields
* Add structured fields in `ReceptionModal.tsx`, `PatientEditModal.tsx`, and `HistoriaClinicaSuite.tsx`:
  - `primerNombre`, `segundoNombre`, `apellidoPaterno`, `apellidoMaterno`.
  - Automatically compose `nombre` as `${primerNombre} ${segundoNombre} ${apellidoPaterno} ${apellidoMaterno}`.trim().
* Standardize `splitPatientName` across `pdfFormHelpers.ts`, `acheSwiftAdapter.ts`, `informeHcMap.ts`, and `chubbFill.ts`.

### R4. Elimination of Arbitrary Prefill & Enhanced 'Autorellenar NEG'
* Ensure `emptyNotaNom004()` produces empty string fields for all prose inputs upon initialization.
* Implement a unified `handleAutorellenarNeg()` function in `HistoriaClinicaSuite.tsx` that fills:
  - AHF: `"Negados para diabetes, hipertensión, cardiopatías, nefropatías o cáncer en línea directa."`
  - APNP: `"Tabaquismo, alcoholismo y toxicomanías negados. Hábitos higiénicos y dietéticos adecuados."`
  - APP: `"Sin antecedentes patológicos crónicos, quirúrgicos, traumáticos ni transfusionales."`
  - Alergias: `"Negadas (medicamentosas y alimentarias)."`
  - Interrogatorio: `"Interrogatorio por aparatos y sistemas sin sintomatología referida."`

### R5. Subtype Modules for Pediatrics & RN
* In `HistoriaClinicaSuite.tsx`, render rich, specialized input grids when `modalidad === 'pediatrico'` or `modalidad === 'rn'`, mirroring AcheSwift's `hc-ped-rn.js`.

---

## 5. Verification Method

To verify these findings and validate future implementations:
1. **Visual Theme Audit**:
   - Run `grep_search` or PowerShell `Select-String` for `#006a6a`, `#10b981`, `mdc-teal`, `emerald-600` across `src/` to ensure no stray green accents remain in the clinical suite.
2. **Build & Typecheck**:
   - Execute in PowerShell: `npm run build` and `npx tsc -b` inside `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad`.
3. **Data Parity & Sync Verification**:
   - Open MediSwift and AcheSwift simultaneously in browser tabs, edit a patient in MediSwift, and verify that `BroadcastChannel` (`ACHE_SWIFT_CHANNEL_NAME`) correctly transmits and reflects all 11 sections and sub-types in real time.
4. **Name Mapping Verification**:
   - Create a test patient with 2 given names and 2 surnames (e.g. "Carlos Eduardo Gómez Hernández"), export the PDF via `ClinicalEngine.pdf`, and confirm that `apellidoPaterno` is "Gómez", `apellidoMaterno` is "Hernández", and `nombres` is "Carlos Eduardo".
