# Project: Clinical History Redesign and MediSwift / AcheSwift Parity

## Architecture
- **MediSwift Core**: React 18 + TypeScript + Vite + Tailwind CSS + Lucide Icons + Material 3 tokens.
- **Clinical History Component**: `src/components/clinical/HistoriaClinicaSuite.tsx` with dual-pane / left-sidebar layout, NOM-004 compliance engine, live Firestore syncing, and AcheSwift communication bridge.
- **Data Flow**:
  - `Patient` demographic identity captured via structured fields (`primerNombre`, `segundoNombre`, `apellidoPaterno`, `apellidoMaterno`) in `ReceptionModal.tsx`, `PatientEditModal.tsx`, and `HistoriaClinicaSuite.tsx`.
  - Clinical data stored in `NotaMedicaNom004` (prose fields initialized empty, optional 1-click «Autorellenar NEG»).
  - Real-time bridge: `AcheSwiftSyncService.ts` and `acheSwiftAdapter.ts` using `BroadcastChannel('ache_swift_mediswift_bridge')`, `BroadcastChannel('hc_medica_ciudad_lan')`, and `BroadcastChannel('ache_swift_channel')` with `localStorage` storage events and Firestore syncing with AcheSwift (`#doc_hc`, `hc-ped-rn.js`).
- **Visual Identity**: Institutional Hospital Médica de la Ciudad / AcheSwift Navy & Blue (`#0B2F64`, `#0B1F3A`, `#1F4E79`, `#1e3a8a`, `#2563eb`, `#f1f5f9`), strictly eliminating rogue `#006a6a`, `#10b981`, and `emerald`/`teal` theme tokens.

---

## Feature Inventory
| # | Feature | Description | Milestone | Source | Status |
|---|---------|-------------|-----------|--------|--------|
| 1 | Navy/Blue Palette Unification | Replace all `#006a6a`, `mdc-teal`, and rogue green accents with institutional `#0B2F64` / `#1F4E79` / `#2563eb` across all components and CSS variables. | M1 | ORIGINAL_REQUEST §R1 | DONE |
| 2 | Subtype Visual Harmonization | Ensure Adulto, Pediátrico, and RN cards share the same unified navy/blue styling without switching to green/teal headers. | M1 | ORIGINAL_REQUEST §R1 | DONE |
| 3 | Left Sidebar Navigation Panel | Replace top horizontal pill bar with a responsive left vertical navigation sidebar indexing all 11 NOM-004 sections. | M2 | ORIGINAL_REQUEST §R2 | DONE |
| 4 | Section Status & Scroll Tracking | Dynamic checkmark/dot badges for completed/pending sections, overall progress indicator, and two-way scroll spy. | M2 | ORIGINAL_REQUEST §R2 | DONE |
| 5 | Clean Ergonomic UI Layout | Redesign clinical forms with generous padding, clear typography, cards, and structured groupings. | M2 | ORIGINAL_REQUEST §R5 | DONE |
| 6 | Discrete Patient Identity Fields | Add `primerNombre`, `segundoNombre`, `apellidoPaterno`, and `apellidoMaterno` to `Patient` interface and form inputs. | M3 | ORIGINAL_REQUEST §R3 | DONE |
| 7 | Deterministic Name Parser | Implement `parseMexicanFullName` / `splitPatientName` supporting compound particles ("de la", "san") and comma formats. | M3 | ORIGINAL_REQUEST §R3 | DONE |
| 8 | Insurer PDF & Sync Correction | Fix Chubb, Quálitas, and AcheSwift adapters to prevent surname/name inversion or oscillation on sync. | M3 | ORIGINAL_REQUEST §R3 | DONE |
| 9 | Elimination of Default Prefill | Initialize all prose fields in new clinical records as empty strings (zero arbitrary default text). | M4 | ORIGINAL_REQUEST §R4 | DONE |
| 10 | 1-Click 'Autorellenar NEG' Tool | Prominent action button in sidebar and top toolbar to populate standard negative clinical findings in 1 click. | M4 | ORIGINAL_REQUEST §R4 | DONE |
| 11 | Pediatric & Neonatal Rich Fields | Expand pediatric and neonatal cards (APGAR, Silverman, Capurro, Vit K, screening, vaccines) matching `hc-ped-rn.js`. | M4 | ORIGINAL_REQUEST §R1, §R5 | DONE |
| 12 | Somatometry & BMI Auto-Calculation | Real-time calculation of BMI with WHO classification, PAM, and vital sign thresholds in clinical history. | M5 | ORIGINAL_REQUEST §R5 | DONE |
| 13 | Clinical Editing Tools | Shortcuts, section clear tool, SOAP summary generator, digital signature viewer, and letterhead print/export. | M5 | ORIGINAL_REQUEST §R5 | DONE |
| 14 | Real-Time Sync Parity | Robust bidirectional sync between MediSwift and AcheSwift without data corruption or latency. | M5 | ORIGINAL_REQUEST §R5 | DONE |
| 15 | Zero Build/Type Errors | Full TypeScript compilation (`tsc -b`) and production build (`npm run build`) passing with 0 errors. | M6 | ORIGINAL_REQUEST §Acceptance | DONE |

---

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Visual Identity & Blue Palette Harmonization | Replace green/teal theme tokens with institutional navy/blue (`#0B2F64`, `#1F4E79`, `#2563eb`) in `hospitalTheme.ts`, `index.css`, `HistoriaClinicaSuite.tsx`, etc. | none | DONE |
| M2 | Left Vertical Navigation Sidebar & UI Redesign | Replace top pills with left sidebar, section completion badges, two-way scroll spy, and ergonometric card layout in `HistoriaClinicaSuite.tsx`. | M1 | DONE |
| M3 | Strict Name/Surname Discrete Fields & Mapping | Update `Patient` model, `parseMexicanFullName`, `ReceptionModal.tsx`, `PatientEditModal.tsx`, `pdfFormHelpers.ts`, `chubbFill.ts`, `acheSwiftAdapter.ts`. | none | DONE |
| M4 | Clean Record Init, 1-Click NEG & Subtypes | Zero default prefill in `emptyNotaNom004`, prominent `Autorellenar NEG` button, expanded Pediatric/RN fields from `hc-ped-rn.js`. | M2 | DONE |
| M5 | Advanced Editing, Somatometry & Live Sync | Somatometry/BMI auto-calc, editing utilities, signature viewer, letterhead export, and AcheSwift live bridge verification. | M3, M4 | DONE |
| M6 | Final Verification, E2E Parity & Build Audit | Run full test suite, verify `npm run build` and `tsc -b` with 0 errors, execute forensic integrity audit. | M1, M2, M3, M4, M5 | DONE |

---

## Interface Contracts

### Patient Identity (`src/types.ts` & `src/utils/pdfFormHelpers.ts`)
```ts
export interface StructuredName {
  primerNombre: string;
  segundoNombre: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  nombres: string;
  nombreCompleto: string;
}

export function parseMexicanFullName(input: string): StructuredName;
export function splitPatientName(fullName: string): {
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
};
export function formatPatientFullName(patient: Partial<Patient>): string;
```

### AcheSwift Bidirectional Sync (`src/utils/acheSwiftAdapter.ts` & `src/services/AcheSwiftSyncService.ts`)
```ts
export function patientToAcheSwift(patient: Patient, nota?: NotaMedicaNom004): AcheSwiftFormData;
export function mergeAcheSwiftIntoPatient(patient: Patient, asData: AcheSwiftFormData): Patient;
export function splitFullName(full: string): { nombres: string; paterno: string; materno: string };
export function assembleFullName(data: AcheSwiftFormData): string;
```

### NOM-004 Clinical Note Contract (`src/types/nom004.ts`)
```ts
export interface NotaMedicaNom004 {
  // Prose fields initialize as empty strings
  motivoConsulta: string;
  padecimientoActual: string;
  antecedentesHeredofamiliares: string;
  antecedentesPatologicos: string;
  antecedentesNoPatologicos: string;
  alergias: string;
  ginecoObstetricos: string;
  interrogatorioAparatosSistemas: string;
  exploracionFisica: string;
  diagnostico: string;
  planTratamiento: string;
  pronostico: string;
  // Subtype information
  modalidad?: 'adulto' | 'pediatrico' | 'rn';
  pediatrico?: PediatricoInfo;
  somatometria?: SomatometriaInfo;
}
```

---

## Code Layout
- `src/theme/hospitalTheme.ts` — Theme tokens and color definitions (Verified: 0 rogue green/teal)
- `src/index.css` — Global CSS variables and Material 3 overrides (Verified: Navy/Blue standard)
- `src/components/clinical/HistoriaClinicaSuite.tsx` — Clinical History UI, Left Sidebar & Editor (Verified: 11 sections)
- `src/types.ts` — Core `Patient` model and status definitions (Verified: discrete name fields)
- `src/utils/pdfFormHelpers.ts` — Name parser & PDF helper functions (Verified: non-inverting parser)
- `src/utils/acheSwiftAdapter.ts` — AcheSwift sync adapter and converter (Verified: 0% sync drift)
- `src/utils/chubbFill.ts` & `src/utils/qualitasFill.ts` — Insurer PDF form fillers (Verified: accurate mapping)
- `src/components/ReceptionModal.tsx` & `src/components/PatientEditModal.tsx` — Patient registration forms (Verified)
- `src/types/nom004.ts` — Clinical note schemas and clean empty initializer (Verified)
- `src/services/AcheSwiftSyncService.ts` — Multi-channel BroadcastChannel and live bridge (Verified)
