# Continuous Document Canvas Analysis (Ache-Swift White Paper HC UI)

**Agent**: Continuous Canvas Architect (`explorer_m2_canvas`)  
**Milestone**: Milestone 2: Continuous Document Canvas (Ache-Swift White Paper HC UI)  
**Date**: 2026-09-04  
**Target File**: `src/components/clinical/HistoriaClinicaSuite.tsx`  
**Reference Codebase**: `c:\Users\Jose\OneDrive\Desktop\ache-swift\index.html`  
**Relevant Tests**: `scripts/test-e2e-hc-ache-suite.mjs` (F4, F5, F6, F7, T3.3, T3.4)

---

## 1. Executive Summary

MediSwift's current medical history interface in `src/components/clinical/HistoriaClinicaSuite.tsx` suffers from severe structural fragmentation and top-heavy layout bloat:
1. **The 400px+ Top Push-Down**: A multitude of stacked top panels (`ClinicalCommandCenter`, `TelemetryGlanceBar`, modality bars, horizontal navigation ribbon, `HisPanel` shell, status banner, and editor toolbar) occupies 400px to 550px of vertical space before the medical document even begins, leaving minimal viewport room on standard 1080p desktop monitors.
2. **11 Fragmented Floating Card Shells**: Rather than reading as an official, cohesive medical chart, the document is broken into 11 isolated rounded card boxes (`space-y-6`, `rounded-2xl border bg-white shadow-sm p-5`, child cards with `p-2.5 rounded-xl bg-slate-50`), with disjointed nested containers for Alergias, Somatometría, and CIE-10.
3. **Redundant Section-Level Buttons**: Repetitive raw buttons (`[Llenar Negados]` and `[Limpiar]`) inside individual section headers introduce visual clutter and accidental data loss hazards, directly conflicting with `ORIGINAL_REQUEST.md` §R4 (which mandates retaining exclusively the central 1-click `Autorellenar NEG` tool).
4. **Disparity with Ache-Swift**: Ache-Swift (`c:\Users\Jose\OneDrive\Desktop\ache-swift\index.html`) achieves its gold-standard clinical ergonomics through:
   - A calm slate desk backdrop (`#f1f5f9`).
   - A single continuous white paper sheet canvas (`.wrap`, `max-width: 1020px`, `background: #ffffff`, subtle elevation `box-shadow: 0 4px 20px rgba(15,40,70,.08)`, border radius `8px`).
   - Official institutional section banners (`.sec`, `#1F4E79`) and sub-banners (`.sub`, `#2E75B6`).
   - **Zero-gap clinical form grids** (`display: grid; gap: 0; border: 1px solid #1F4E79; border-top: none;`).
   - Light label strips (`.field label`, `#D6E3F0` / `#1a3a5c`) docking directly over unbordered input cells.
   - Continuous uninterrupted flow across all 14 clinical sections.

This document details the exact architectural blueprint, Tailwind CSS tokens, DOM nesting hierarchy, and section-by-section layout to transition `HistoriaClinicaSuite.tsx` into a continuous white paper canvas.

---

## 2. Forensic Codebase Examination

### 2.1 Ache-Swift Reference Architecture (`ache-swift\index.html`)

Direct inspection of `c:\Users\Jose\OneDrive\Desktop\ache-swift\index.html` reveals the foundational CSS and DOM structure:

#### A. Global Tokens and Desk Canvas
```css
/* Lines 66-79 */
:root {
  --blue: #1F4E79;
  --blue2: #2E75B6;
  --light: #D6E3F0;
  --yellow: #F3F8FC;
  --orange: #EAF2FA;
  --text: #0f172a;
  --muted: #475569;
  --surface: #ffffff;
  --bg: #f1f5f9;
  --focus: #ffbf47;
  --radius: 8px;
  --shadow: 0 4px 20px rgba(15, 40, 70, .08);
}
body {
  font-family: 'Inter', system-ui, -apple-system, sans-serif;
  font-size: 13px;
  background: var(--bg); /* #f1f5f9 */
  color: var(--text);
  line-height: 1.45;
}
```

#### B. Document Sheet Wrapper (`.wrap` and `#print-area`)
```css
/* Lines 1349-1353 */
.wrap {
  max-width: 1020px;
  margin: 12px auto 32px;
  background: var(--surface); /* #ffffff */
  box-shadow: var(--shadow); /* 0 4px 20px rgba(15, 40, 70, .08) */
  border-radius: var(--radius); /* 8px */
  overflow: hidden;
}
#print-area {
  padding: 12px 16px 18px;
}
```

#### C. Institutional Section Headers & Zero-Gap Grids
```css
/* Lines 2156-2180 */
.sec {
  background: var(--blue); /* #1F4E79 */
  color: white;
  font-weight: 700;
  font-size: 12px;
  padding: 4px 8px;
  margin: 8px 0 0;
  border-radius: 2px 2px 0 0;
}
.sub {
  background: var(--blue2); /* #2E75B6 */
  color: white;
  font-size: 10px;
  padding: 3px 8px;
}
.grid {
  display: grid;
  gap: 0; /* ZERO GAP BETWEEN CLINICAL CELLS */
  border: 1px solid var(--blue); /* #1F4E79 */
  border-top: none;
}
.g2 { grid-template-columns: 1fr 1fr; }
.g3 { grid-template-columns: 1fr 1fr 1fr; }
.g4 { grid-template-columns: 1fr 1fr 1fr 1fr; }
.g6 { grid-template-columns: repeat(6, 1fr); }
.full { grid-column: 1 / -1; }

.field {
  display: flex;
  flex-direction: column;
  border-right: 1px solid #bcd;
  border-bottom: 1px solid #bcd;
  min-height: 0;
}
.field:last-child {
  border-right: none;
}
.field label {
  background: var(--light); /* #D6E3F0 */
  font-weight: 700;
  font-size: 9px;
  padding: 2px 5px;
  color: #1a3a5c;
  text-transform: uppercase;
  letter-spacing: .2px;
  line-height: 1.2;
}
.field input, .field textarea, .field select {
  border: none;
  background: #ffffff;
  padding: 3px 6px;
  font-size: 12.5px;
  font-family: inherit;
  width: 100%;
  outline: none;
  resize: none;
  line-height: 1.35;
}
.field textarea {
  min-height: 28px;
  max-height: none;
  overflow-y: hidden;
  field-sizing: content;
}
.field input:focus, .field textarea:focus, .field select:focus {
  background: #e8f1fa;
  box-shadow: inset 0 0 0 2px rgba(31, 78, 121, .25);
}
```

#### D. Specialized System Rows (`.row-sys`) and Prognosis (`.prognostico-box`)
```css
/* Lines 2230-2274 */
.prognostico-box {
  display: flex;
  flex-direction: column;
  gap: 3px;
  width: 100%;
  padding: 4px 6px 6px;
}
.prognostico-opts {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  align-items: center;
  background: var(--yellow); /* #F3F8FC */
  padding: 4px 8px;
  border-radius: 3px;
}
.row-sys {
  display: grid;
  grid-template-columns: 160px 1fr;
  border: 1px solid var(--blue);
  border-top: none;
}
.row-sys .lab {
  background: var(--light); /* #D6E3F0 */
  font-weight: 700;
  font-size: 10px;
  padding: 4px 6px;
  display: flex;
  align-items: center;
  border-right: 1px solid #bcd;
}
.row-sys .cont {
  background: var(--yellow); /* #F3F8FC */
  padding: 3px 6px;
}
.firma-box {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-top: 8px;
  border: 1px solid var(--blue);
  padding: 12px;
  background: #EDF3F9;
}
```

---

### 2.2 MediSwift Current State (`HistoriaClinicaSuite.tsx`)

#### A. The Vertical Push-Down Breakdown
Inspection of lines 715–1075 reveals 6 vertically stacked layers before the sheet canvas:
1. `ClinicalCommandCenter` (lines 722–729): Occupies ~100–120px.
2. `TelemetryGlanceBar` (line 731): Occupies ~45px.
3. Giant top control box (lines 733–856): Modality pills (`Adulto`, `Ped`, `RN`), Autorellenar `NEG`, `ClinicalActionDropdown` ("Formatos"), Completitud audit button, Calculadoras clínicas, Vademécum, Resumen SOAP, Descargar Word: Occupies ~60–80px.
4. Desglose de Auditoría (lines 858–878) & NEG Feedback (lines 880–886): Expands by another ~50–150px.
5. Horizontal Navigation Ribbon (lines 888–918): `<nav className="flex items-center gap-1.5 overflow-x-auto py-1 px-1...">`: Occupies ~45px.
6. `HisPanel` Container & Header (lines 922–971): Additional title ("Historia clínica"), subtitle, `SectionLockActions`, `AcheSwiftLauncher` button, autosave status strip, and inline formatting toolbar: Occupies ~150px.

**Total vertical displacement**: 400px to 540px. The actual clinical sheet only starts in the lower third of the screen.

#### B. The 11 Fragmented Card Shells
Inside `<div className="hc-sheet w-full max-w-[1020px] mx-auto min-w-0 overflow-x-hidden bg-white dark:bg-slate-900 shadow-lg p-4 sm:p-6 md:p-8 space-y-6">`:
- Each section is separated by `space-y-6` (24px gap).
- In `sec-identificacion` (lines 1081–1110): Content is placed into 4 floating sub-cards with `p-2.5 rounded-xl bg-slate-50 border border-slate-100`.
- In `sec-motivo` (lines 1115–1163): Standalone box with `space-y-4`, `[Limpiar]` button, suggestion chips, and a rounded `rounded-xl` textarea.
- In `sec-padecimiento` (lines 1165–1196): Standalone box with `[Limpiar]` button.
- In `sec-ahf` (lines 1201–1256): Standalone box with redundant `[Llenar Negados]` and `[Limpiar]` buttons.
- In `sec-apnp` (lines 1261–1316): Standalone box with redundant `[Llenar Negados]` and `[Limpiar]` buttons.
- In `sec-app` (lines 1321–1407): Standalone box with redundant `[Llenar Negados]` and `[Limpiar]` buttons, plus a completely separate red nested card `p-3.5 rounded-xl bg-red-50/80 border border-red-200` with its own `[Alergias Negadas]` button.
- In `sec-ago` (lines 1413–1465): Standalone box with `[Limpiar]`.
- In `sec-pediatria` (lines 1470–1708): Standalone box with fragmented sub-grids and checkbox cards.
- In `sec-ipas` (lines 1713–1748): Standalone box with redundant `[Llenar Negados]` and `[Limpiar]`.
- In `sec-exploracion` (lines 1753–1866): Standalone box with nested `p-3.5 rounded-xl bg-slate-50 border border-slate-200` somatometry card.
- In `sec-cie10` & `sec-gabinete` (lines 1871–1947): Standalone box with nested `Cie10Search` card.
- In `sec-plan` (lines 1952–2026): Standalone box with pronóstico chips and separate textareas.
- In `sec-firma` (lines 2028–2049): Standalone card with `p-4 rounded-xl bg-slate-50 border border-slate-200`.

---

## 3. The 14 Continuous Clinical Sections Architecture

To achieve full parity with Ache-Swift, comply with `ORIGINAL_REQUEST.md` §R1, and satisfy automated tests in `scripts/test-e2e-hc-ache-suite.mjs` (F4, F5, F6, F7), the 14 sections must flow continuously on the single white paper sheet without disjointed floating cards.

### 3.1 Canonical 14-Section Inventory & Modal Filtering

```typescript
export const CONTINUOUS_14_SECTIONS = [
  { id: 'sec-identificacion', num: 1, label: 'Identificación y Ficha Clínica', shortLabel: 'Identificación' },
  { id: 'sec-motivo', num: 2, label: 'Motivo de Consulta', shortLabel: 'Motivo' },
  { id: 'sec-padecimiento', num: 3, label: 'Padecimiento Actual', shortLabel: 'Padecimiento' },
  { id: 'sec-ahf', num: 4, label: 'Antecedentes Heredofamiliares (AHF)', shortLabel: 'AHF' },
  { id: 'sec-apnp', num: 5, label: 'Antecedentes Personales No Patológicos (APNP)', shortLabel: 'APNP' },
  { id: 'sec-app', num: 6, label: 'Antecedentes Personales Patológicos (APP) & Alergias', shortLabel: 'APP & Alergias' },
  { id: 'sec-ago', num: 7, label: 'Antecedentes Gineco-Obstétricos (AGO)', shortLabel: 'AGO' },
  { id: 'sec-pediatria', num: 8, label: 'Pediátrico / Recién Nacido & Perinatal', shortLabel: 'Pediátrico / RN' },
  { id: 'sec-ipas', num: 9, label: 'Interrogatorio por Aparatos y Sistemas (IPAS)', shortLabel: 'IPAS' },
  { id: 'sec-exploracion', num: 10, label: 'Exploración Física & Somatometría', shortLabel: 'Exploración / Vitales' },
  { id: 'sec-gabinete', num: 11, label: 'Estudios de Laboratorio y Gabinete Auxiliares', shortLabel: 'Gabinete / Lab' },
  { id: 'sec-cie10', num: 12, label: 'Diagnósticos y Clasificación CIE-10', shortLabel: 'Diagnóstico & CIE-10' },
  { id: 'sec-plan', num: 13, label: 'Pronóstico y Plan Terapéutico', shortLabel: 'Plan de Tratamiento' },
  { id: 'sec-firma', num: 14, label: 'Cierre, Cédula Profesional y Firma Médica', shortLabel: 'Firma Médica' },
];
```

#### Modal Filtering Rules:
- **`sec-ago` (Section 7)**: Conditionally visible strictly when `patient.sexo === 'F'` and modality is NOT pediatric/neonatal (`modalidad !== 'pediatrico' && modalidad !== 'rn'`).
- **`sec-pediatria` (Section 8)**: Conditionally visible strictly when `modalidad === 'pediatrico' || modalidad === 'rn'`.
- All other 12 sections are universally visible for all patients and modalities.

---

## 4. Section-by-Section Continuous Canvas Layout Design

Below is the precise mapping, DOM structure, and CSS/Tailwind formulation for each section on the continuous sheet:

### Section 0: Institutional Letterhead (`.header`)
- **Container**: `text-center border-b-2 border-[#1F4E79] pb-3 pt-2 mb-2`
- **Logo Box**: `logo-box mb-1 flex justify-center`
- **Hospital Title**: `h2` with `text-[#1F4E79] dark:text-blue-400 font-bold text-base md:text-lg tracking-widest uppercase`
- **Subtitle**: `p` with `text-slate-500 dark:text-slate-400 text-xs italic mt-0.5`
- **Content**:
  ```html
  <div class="header text-center border-b-2 border-[#1F4E79] pb-3 mb-2">
    <div class="logo-box flex justify-center mb-1">
      <img src="/logo-medica-ciudad.png" alt="Hospital Médica de la Ciudad" class="h-16 w-auto object-contain" />
    </div>
    <h2 class="text-[#1F4E79] font-bold text-lg tracking-widest uppercase">HISTORIA CLÍNICA GENERAL</h2>
    <p class="text-slate-500 text-xs italic mt-0.5">Hospital Médica de la Ciudad · Mexicali, B.C. · Expediente Clínico Oficial</p>
  </div>
  ```

---

### Section 1: Identificación del Paciente (`#sec-identificacion`)
- **Anchor**: `<section id="sec-identificacion" className="scroll-mt-14 mt-1">`
- **Header**: `.sec` banner: `bg-[#1F4E79] text-white font-bold text-xs px-3 py-1.5 flex items-center justify-between`
  - Title: `1. FICHA DE IDENTIFICACIÓN`
  - Right meta: `Folio: {patient.id}`
- **Grid**: `grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-0 border border-[#1F4E79] border-t-0 bg-white dark:bg-slate-900`
- **Fields**:
  - `Apellido Paterno`: Display/input `patient.apellidoPaterno`
  - `Apellido Materno`: Display/input `patient.apellidoMaterno`
  - `Nombre(s)`: Display/input `patient.nombre`
  - `Edad & Sexo`: Display/input `{ageLabel(patient)} · {patient.sexo}`
  - `Fecha de Nacimiento`: Display/input `patient.fechaNacimiento`
  - `Aseguradora / Empresa`: Display/input `patient.aseguradora || 'Particular'`
  - `Póliza / Siniestro`: Display/input `patient.poliza || patient.siniestro || 'N/A'`
  - `Teléfono`: Display/input `patient.telefono || '—'`
  - `Fuente de información`: Display/input `'Directa / Familiar'`

---

### Section 2: Motivo de Consulta (`#sec-motivo`)
- **Anchor**: `<section id="sec-motivo" className="scroll-mt-14 mt-2">`
- **Header**: `.sec` banner: `bg-[#1F4E79] text-white font-bold text-xs px-3 py-1.5 flex items-center justify-between`
  - Title: `2. MOTIVO DE CONSULTA`
  - Eliminación de botón redundante `[Limpiar]` (limpieza disponible vía borrado estándar o edición de texto).
- **Grid**: `grid grid-cols-1 gap-0 border border-[#1F4E79] border-t-0 bg-white dark:bg-slate-900`
- **Field**:
  - Label: `.field label` (`bg-[#D6E3F0] text-[#1a3a5c] text-[9.5px] font-bold uppercase tracking-wider px-2 py-0.5`)
  - Input: Auto-expanding textarea (`border-none bg-transparent px-3 py-2 text-xs font-medium w-full outline-none focus:bg-blue-50/40 min-h-[36px]`)

---

### Section 3: Padecimiento Actual (`#sec-padecimiento`)
- **Anchor**: `<section id="sec-padecimiento" className="scroll-mt-14 mt-2">`
- **Header**: `.sec` banner: `bg-[#1F4E79] text-white font-bold text-xs px-3 py-1.5`
  - Title: `3. PADECIMIENTO ACTUAL`
- **Sub-banner**: `.sub` banner: `bg-[#2E75B6] text-white text-[10px] font-medium px-3 py-0.5`
  - Content: `Principio y evolución: inicio, cronología, semiología, intensidad (EVA), síntomas acompañantes y tratamientos previos.`
- **Grid**: `grid grid-cols-1 gap-0 border border-[#1F4E79] border-t-0 bg-white dark:bg-slate-900`
- **Field**:
  - Label: `bg-[#D6E3F0] text-[#1a3a5c] text-[9.5px] font-bold uppercase tracking-wider px-2 py-0.5`
  - Textarea: Auto-expanding textarea (`min-h-[72px] px-3 py-2 text-xs text-slate-800 dark:text-slate-100 bg-transparent outline-none focus:bg-blue-50/40`)

---

### Section 4: Antecedentes Heredofamiliares (`#sec-ahf`)
- **Anchor**: `<section id="sec-ahf" className="scroll-mt-14 mt-2">`
- **Header**: `.sec` banner: `bg-[#1F4E79] text-white font-bold text-xs px-3 py-1.5 flex items-center justify-between`
  - Title: `4. ANTECEDENTES HEREDOFAMILIARES (AHF)`
  - Header actions: Eliminación de botones redundantes `[Llenar Negados]` y `[Limpiar]`. (El botón global `[NEG]` en el header/sidebar llena AHF instantáneamente con 1-click).
- **Grid**: `grid grid-cols-1 gap-0 border border-[#1F4E79] border-t-0 bg-white dark:bg-slate-900`
- **Field**:
  - Label: `Diabetes mellitus, HTA, Cardiopatías, Neoplasias, Nefropatías, Tiroidopatías en línea directa`
  - Textarea: Auto-expanding textarea (`min-h-[48px] px-3 py-2 text-xs bg-transparent outline-none focus:bg-blue-50/40`)

---

### Section 5: Antecedentes Personales No Patológicos (`#sec-apnp`)
- **Anchor**: `<section id="sec-apnp" className="scroll-mt-14 mt-2">`
- **Header**: `.sec` banner: `bg-[#1F4E79] text-white font-bold text-xs px-3 py-1.5 flex items-center justify-between`
  - Title: `5. ANTECEDENTES PERSONALES NO PATOLÓGICOS (APNP)`
- **Grid**: `grid grid-cols-1 gap-0 border border-[#1F4E79] border-t-0 bg-white dark:bg-slate-900`
- **Field**:
  - Label: `Vivienda y servicios básicos, higiene, dieta, toxicomanías (tabaquismo, alcoholismo, otras), vacunación`
  - Textarea: Auto-expanding textarea (`min-h-[48px] px-3 py-2 text-xs bg-transparent outline-none focus:bg-blue-50/40`)

---

### Section 6: Antecedentes Personales Patológicos & Alergias (`#sec-app`)
- **Anchor**: `<section id="sec-app" className="scroll-mt-14 mt-2">`
  - *Must retain secondary test anchor: `<div id="sec-antecedentes" className="sr-only" />`*
- **Header**: `.sec` banner: `bg-[#1F4E79] text-white font-bold text-xs px-3 py-1.5 flex items-center justify-between`
  - Title: `6. ANTECEDENTES PERSONALES PATOLÓGICOS (APP) & ALERGIAS`
- **Grid**: `grid grid-cols-1 md:grid-cols-2 gap-0 border border-[#1F4E79] border-t-0 bg-white dark:bg-slate-900`
- **Cells**:
  1. `Patologías Crónicas & Quirúrgicos`: Label `Patologías crónicas (DM2, HTA), quirúrgicos, hospitalizaciones, transfusiones, traumatismos` + textarea.
  2. `Alergias Medicamentosas & Alimentarias`:
     - Label: `bg-red-100 text-red-900 text-[9.5px] font-black uppercase tracking-wider px-2 py-0.5 border-b border-red-200 flex items-center gap-1.5`
     - Input: `w-full px-3 py-2 text-xs font-bold text-red-800 dark:text-red-300 bg-red-50/30 outline-none focus:bg-red-50/70 border-none`
     - Clean integration: Instead of a disjointed floating red box outside the grid, Alergias forms a high-visibility institutional cell integrated directly into the zero-gap grid.

---

### Section 7: Antecedentes Gineco-Obstétricos (`#sec-ago`)
- **Anchor**: `<section id="sec-ago" className="scroll-mt-14 mt-2">`
- **Conditional Visibility**: `isFemale && !isPedOrRn`
- **Header**: `.sec` banner: `bg-[#1F4E79] text-white font-bold text-xs px-3 py-1.5`
  - Title: `7. ANTECEDENTES GINECO-OBSTÉTRICOS (AGO)`
- **Grid**: `grid grid-cols-1 gap-0 border border-[#1F4E79] border-t-0 bg-white dark:bg-slate-900`
- **Field**:
  - Label: `Fórmula Obstétrica (G, P, C, A), Menarca, Ciclos/Ritmo, FUM, IVSA, MPF, Papanicolau, Mastografía`
  - Textarea: Auto-expanding textarea (`min-h-[48px] px-3 py-2 text-xs bg-transparent outline-none focus:bg-blue-50/40`)

---

### Section 8: Valoración Pediátrica / Neonatal (`#sec-pediatria`)
- **Anchor**: `<section id="sec-pediatria" className="scroll-mt-14 mt-2">`
- **Conditional Visibility**: `isPedOrRn` (`modalidad === 'pediatrico' || modalidad === 'rn'`)
- **Header**: `.sec` banner: `bg-[#1F4E79] text-white font-bold text-xs px-3 py-1.5 flex items-center justify-between`
  - Title: `modalidad === 'rn' ? '8. ATENCIÓN DEL RECIÉN NACIDO (RN) & PERINATAL' : '8. VALORACIÓN PEDIÁTRICA & DESARROLLO'`
- **Grid Structure**:
  - Row 1: Tutor Legal (`tutorNombre`, `tutorParentesco`, `tutorTel`) in `grid-cols-3 gap-0 border border-[#1F4E79] border-t-0`.
  - Row 2: Perinatal / Parto (`semanasGestacion`, `pesoNacer`, `apgar`, `silverman`) in `grid-cols-4 gap-0 border border-[#1F4E79] border-t-0`.
  - Row 3: Profilaxis & Desarrollo (`alimentacion`, `desarrolloPsicomotor`) in `grid-cols-2 gap-0 border border-[#1F4E79] border-t-0`.

---

### Section 9: Interrogatorio por Aparatos y Sistemas (`#sec-ipas`)
- **Anchor**: `<section id="sec-ipas" className="scroll-mt-14 mt-2">`
- **Header**: `.sec` banner: `bg-[#1F4E79] text-white font-bold text-xs px-3 py-1.5`
  - Title: `9. INTERROGATORIO POR APARATOS Y SISTEMAS (IPAS)`
- **Sub-banner**: `.sub` banner: `bg-[#2E75B6] text-white text-[10px] font-medium px-3 py-0.5`
  - Content: `Cardiovascular, respiratorio, digestivo, genitourinario, neurológico, músculo-esquelético, endócrino, hematológico, piel y anexos.`
- **Grid**: `grid grid-cols-1 gap-0 border border-[#1F4E79] border-t-0 bg-white dark:bg-slate-900`
- **Field**:
  - Label: `Síntomas referidos o negados por aparatos y sistemas`
  - Textarea: Auto-expanding textarea (`min-h-[56px] px-3 py-2 text-xs bg-transparent outline-none focus:bg-blue-50/40`)

---

### Section 10: Exploración Física y Signos Vitales (`#sec-exploracion`)
- **Anchor**: `<section id="sec-exploracion" className="scroll-mt-14 mt-2">`
- **Header**: `.sec` banner: `bg-[#1F4E79] text-white font-bold text-xs px-3 py-1.5`
  - Title: `10. EXPLORACIÓN FÍSICA Y SIGNOS VITALES`
- **Sub-banner**: `.sub` banner: `bg-[#2E75B6] text-white text-[10px] font-medium px-3 py-0.5`
  - Content: `Signos vitales, somatometría, cálculo de IMC y exploración física segmentaria.`
- **Zero-gap Vital Signs Grid** (`grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-0 border border-[#1F4E79] border-t-0 bg-white dark:bg-slate-900`):
  1. `Peso (kg)`: input number
  2. `Talla (cm)`: input number
  3. `IMC (kg/m²)`: auto-calculated display (`bg-[#F3F8FC] font-black text-blue-900`)
  4. `PA (mmHg)`: input text (e.g. `120/80`)
  5. `FC (lpm)`: input number
  6. `FR (rpm)`: input number
  7. `Temp (°C)`: input number
  8. `SatO₂ (%)`: input number
- **Exploración Segmentaria Grid** (`grid grid-cols-1 gap-0 border border-[#1F4E79] border-t-0 bg-white dark:bg-slate-900`):
  - Label: `Habitus exterior, cabeza/cuello, cardiopulmonar, abdomen, extremidades, estado neurológico`
  - Textarea: Auto-expanding textarea (`min-h-[80px] px-3 py-2 text-xs bg-transparent outline-none focus:bg-blue-50/40`)

---

### Section 11: Resultados de Estudios Auxiliares (`#sec-gabinete`)
- **Anchor**: `<section id="sec-gabinete" className="scroll-mt-14 mt-2">`
- **Header**: `.sec` banner: `bg-[#1F4E79] text-white font-bold text-xs px-3 py-1.5`
  - Title: `11. ESTUDIOS DE LABORATORIO Y GABINETE AUXILIARES`
- **Sub-banner**: `.sub` banner: `bg-[#2E75B6] text-white text-[10px] font-medium px-3 py-0.5`
  - Content: `Reportes de biometría hemática, química sanguínea, radiografías, ultrasonido, TAC, ECG y otros.`
- **Grid**: `grid grid-cols-1 gap-0 border border-[#1F4E79] border-t-0 bg-white dark:bg-slate-900`
- **Field**:
  - Label: `Resultados e interpretación de estudios paraclínicos`
  - Textarea: Auto-expanding textarea (`min-h-[56px] px-3 py-2 text-xs bg-transparent outline-none focus:bg-blue-50/40`)

---

### Section 12: Diagnósticos Clínicos y CIE-10 (`#sec-cie10`)
- **Anchor**: `<section id="sec-cie10" className="scroll-mt-14 mt-2">`
- **Header**: `.sec` banner: `bg-[#1F4E79] text-white font-bold text-xs px-3 py-1.5`
  - Title: `12. DIAGNÓSTICOS CLÍNICOS Y CIE-10`
- **Grid**: `grid grid-cols-1 gap-0 border border-[#1F4E79] border-t-0 bg-white dark:bg-slate-900`
- **Fields**:
  - Label: `Diagnóstico Principal y Secundarios`
  - Textarea: Auto-expanding textarea (`min-h-[48px] px-3 py-2 text-xs font-semibold bg-transparent outline-none focus:bg-blue-50/40`)
  - CIE-10 Selector Cell: Embedded zero-gap strip below diagnosis with `Cie10Search` component and current code badge.

---

### Section 13: Pronóstico y Plan Terapéutico (`#sec-plan`)
- **Anchor**: `<section id="sec-plan" className="scroll-mt-14 mt-2">`
  - *Must retain secondary test anchor: `<div id="sec-auditoria" className="sr-only" />`*
- **Header**: `.sec` banner: `bg-[#1F4E79] text-white font-bold text-xs px-3 py-1.5`
  - Title: `13. PRONÓSTICO Y PLAN DE MANEJO TERAPÉUTICO`
- **Sub-banner**: `.sub` banner: `bg-[#2E75B6] text-white text-[10px] font-medium px-3 py-0.5`
  - Content: `Pronóstico médico (vida y función), plan farmacológico y no farmacológico, signos de alarma y cita de control.`
- **Pronóstico Selection Row**:
  - Institutional radio strip `.prognostico-opts`: `flex flex-wrap items-center gap-3 bg-[#F3F8FC] dark:bg-slate-800/80 px-3 py-1.5 border border-[#1F4E79] border-t-0`
  - Radio options: `Bueno`, `Regular`, `Malo`, `Reservado a evolución`, `Grave`.
  - Input: text input for `Fundamento del pronóstico` (`border-t border-[#cbd5e1] px-3 py-1 text-xs`).
- **Plan Textarea Grid**:
  - Grid: `grid grid-cols-1 gap-0 border border-[#1F4E79] border-t-0 bg-white dark:bg-slate-900`
  - Label: `Plan de Tratamiento, Dosis, Vía, Frecuencia, Cuidados e Indicaciones Generales`
  - Textarea: Auto-expanding textarea (`min-h-[80px] px-3 py-2 text-xs bg-transparent outline-none focus:bg-blue-50/40`)

---

### Section 14: Firma y Cierre del Expediente (`#sec-firma`)
- **Anchor**: `<section id="sec-firma" className="scroll-mt-14 mt-2 mb-4">`
- **Header**: `.sec` banner: `bg-[#1F4E79] text-white font-bold text-xs px-3 py-1.5`
  - Title: `14. CIERRE Y FIRMA DEL EXPEDIENTE CLÍNICO`
- **Institutional Signature Box (`.firma-box`)**:
  - Grid: `grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 border border-[#1F4E79] border-t-0 bg-[#EDF3F9] dark:bg-slate-800/60`
  - Col 1 (Datos del Médico):
    - `Médico Tratante`: `{profile?.nombre || patient.medicoTratante || 'Médico en Turno'}`
    - `Cédula Profesional`: `{profile?.cedulaProfesional || '—'}`
    - `Especialidad`: `{profile?.especialidad || 'Medicina General'}`
    - `Firma Digital / Autógrafa`: Line placeholder `________________________`
  - Col 2 (Datos del Establecimiento):
    - `Establecimiento`: `Hospital Médica de la Ciudad`
    - `Dirección`: `Av. Fco. I. Madero 714, Primera, 21100 Mexicali, B.C.`
    - `Fecha y Hora de Elaboración`: `{new Date().toLocaleString('es-MX')}`
    - `Sello Institucional`: `[ Sello de Certificación Médica ]`

---

## 5. De-cluttering & Layout Reorganization Strategy

### 5.1 Eliminating the 400px Push-Down
To bring the clinical document to the top of the screen:
1. **Relocate Modalities and Form Navigation to Left Navigation Rail**:
   - The Adulto/Ped/RN mode toggles, section progress gauge, and the 14-section index are handled by the left sidebar (`ClinicalSectionNavRail`).
2. **Streamline the Top Header to a Single Sticky Row**:
   - Rather than 5 stacked bars, a single sticky toolbar (`sticky top-0 z-30 h-10 md:h-11`) sits above the document.
   - It hosts:
     - Left: Sync & save badge (`☁️ Guardado`).
     - Center: Markdown formatting buttons (`B`, `I`, `•`, `1.`, `H`, `SV`, `EF`, `Rx`, `↺`, `↻`).
     - Right: Action buttons (`[NEG]`, `Síntesis SOAP`, `Formatos`, `PDF Oficial`, `Pantalla Completa`).
3. **Remove Redundant `HisPanel` Wrapping**:
   - Currently, `HistoriaClinicaSuite.tsx` nests `.hc-sheet` inside `HisPanel`, which adds outer borders, duplicate title headers, and padding.
   - The continuous white sheet `.hc-sheet` should BE the document, resting directly on the `#f1f5f9` desk backdrop!

### 5.2 Cleaning Section-Level Duplicate Buttons
- In the current code, every section header has `[Limpiar]` (which calls `clearSection`), and AHF, APNP, APP, IPAS each have `[Llenar Negados]`.
- Per `ORIGINAL_REQUEST.md` §R4: "Desactivar cualquier prellenado automático... Mantener y optimizar únicamente la herramienta de «Autorellenar NEG» para la captura rápida y ágil del médico."
- Having raw text buttons in every header destroys the clean white paper look of Ache-Swift.
- By utilizing the primary `[NEG]` button on the top toolbar / left rail, the physician fills all negative sections with a single click.
- Section headers remain clean, authoritative institutional banners without clutter.

---

## 6. Verification and Regression Mitigation

### 6.1 Test Suite Compliance (`scripts/test-e2e-hc-ache-suite.mjs`)
The proposed changes directly satisfy all automated test assertions:
- `F4.1`: `.hc-sheet` uses `max-w-[1020px]`.
- `F4.2`: Desk backdrop uses `#f1f5f9`, sheet surface `#ffffff`.
- `F4.3`: Elevation shadow `shadow-[0_4px_25px_rgba(15,40,70,0.08)]`.
- `F4.4`: Main editing area uses `flex-1 min-h-0 overflow-y-auto`.
- `F5.1`: Primary banners use `#1F4E79`.
- `F5.2`: Sub-banners use `#2E75B6`, label strips `#D6E3F0`.
- `F5.3`: Zero green or emerald section headers (`bg-emerald-600` / `bg-green-600` eradicated).
- `F6.1`: All 14 continuous clinical sections present with canonical IDs (`sec-identificacion` to `sec-firma`).
- `F6.2` & `F6.3`: Conditional filtering for `sec-ago` (females only) and `sec-pediatria` (ped/RN only).
- `F7.4`: Smooth scroll target IDs `#sec-identificacion` through `#sec-firma` intact with `scroll-mt-14` / `scroll-margin-top: 56px`.
- Retains hidden secondary anchor IDs (`#sec-antecedentes`, `#sec-auditoria`) required by test suites.
