# Project: MediSwift Continuous Medical Document (Ache-Swift Parity) & Global NOM Removal

## Architecture
- **MediSwift Core**: React 19 + TypeScript + Vite + Tailwind CSS + Lucide Icons + Firebase Firestore.
- **Continuous Medical Document Canvas**: `src/components/clinical/HistoriaClinicaSuite.tsx` featuring a single continuous white paper sheet (`max-w-[1020px] bg-white shadow-md mx-auto p-6 md:p-8 rounded-lg`) over a calm slate desk backdrop (`bg-[#f1f5f9]`), with Ache-Swift institutional navy banners (`#1F4E79`), secondary blue sub-headers (`#2E75B6`), light label strips (`#D6E3F0`), and zero-gap clinical form grids.
- **Left Vertical Navigation Rail**: Compact, structured left sidebar indexing all 14 clinical sections with completion indicators, progress percentage (`0-100%`), and smooth scroll spy with `scroll-margin-top: 56px` to completely eliminate jarring scroll jumps.
- **Contextual Medical Editor Toolbar**: `src/components/clinical/ClinicalEditorToolbar.tsx` mounted sticky at `top-0 z-30` above the continuous canvas. Features Markdown formatting (Bold, Italic, Bullets, Numbered lists, Headers H2/H3, Document Undo/Redo) with `onMouseDown={e => e.preventDefault()}` cursor retention, plus 4 clinical quick-insertion tools (Vital Signs shortcut, CIE-10 selector modal, Normal Physical Exam template, and Prescription Medication table).
- **Clean Normative Terminology**: Complete elimination of all user-visible strings containing "NOM 004", "NOM 024", "NOM-004", "NOM-024", "apego a la NOM" across `src/`, while strictly preserving the internal Firestore key `historiaClinicaNom004` and `NotaMedicaNom004` TypeScript interface to prevent data loss or schema breaking.
- **Persistence & Synchronization Pipeline**: Multi-tier save (1500 ms debounced autosave with visual status + async manual save with loading state and notification toast), strict Firestore persistence via `usePatients.savePatient`, `stripUndefined` protection, patient `eventosClinicos` integration, and AcheSwift live bridge (`BroadcastChannel` / `localStorage`).

---

## Feature Inventory
| # | Feature | Description | Milestone | Source | Status |
|---|---------|-------------|-----------|--------|--------|
| 1 | Global UI Elimination of "NOM 004/024" | Replace all user-facing NOM labels in `LoginScreen.tsx`, `brandMeta.ts`, `hospitalBranding.ts`, modals, tabs, and views with clean clinical terms. | M1 | ORIGINAL_REQUEST §R3 | PLANNED |
| 2 | Print & PDF Header/Footer Cleaning | Remove NOM citations from `clinicalPdfEngine.ts`, `clinicalPrintViewer.ts`, `Nom024PrintModal.tsx`, replacing with "Expediente Clínico Oficial". | M1 | ORIGINAL_REQUEST §R3 | PLANNED |
| 3 | Internal Schema Key Preservation | Maintain `historiaClinicaNom004` in `Patient` and `NotaMedicaNom004` type in `types.ts` to prevent breaking existing Firestore documents. | M1 | ORIGINAL_REQUEST §R3, §R4 | PLANNED |
| 4 | Ache-Swift Continuous White Sheet Canvas | Centered `.hc-sheet` (`max-w-[1020px]`, `#ffffff`, subtle shadow, comfortable margins) on `#f1f5f9` desk backdrop, replacing 11 isolated cards. | M2 | ORIGINAL_REQUEST §R1 | PLANNED |
| 5 | Ache-Swift Navy/Blue Section Banners | Official navy `#1F4E79` section banners, `#2E75B6` sub-banners, `#D6E3F0` labels, and zero-gap clinical grids. | M2 | ORIGINAL_REQUEST §R1 | PLANNED |
| 6 | 14 Continuous Section Flow | Natural sequence: Identificación, Motivo, Padecimiento, AHF, APNP, APP, AGO, Pediátrico/RN, IPAS, Exploración/Vitales, Gabinete, CIE-10, Plan, Firma. | M2 | ORIGINAL_REQUEST §R1 | PLANNED |
| 7 | Left Vertical Navigation Rail | Responsive left sidebar with completion checkmarks, progress gauge (`0-100%`), and smooth scroll spy with `scroll-margin-top: 56px`. | M2 | ORIGINAL_REQUEST §R1 | PLANNED |
| 8 | Sticky Contextual Medical Toolbar | Clean, agile toolbar fixed at `sticky top-0 z-30` above the continuous canvas, responsive on mobile and desktop. | M3 | ORIGINAL_REQUEST §R2 | PLANNED |
| 9 | Text Formatting & Cursor Retention | Bold, Italic, Bullets, Numbered lists, Headings, Undo/Redo with `onMouseDown` selection preservation and zero scroll jump. | M3 | ORIGINAL_REQUEST §R2 | PLANNED |
| 10 | Vital Signs Quick Insertion Shortcut | One-click button to insert formatted vital signs block from patient telemetry or blank clinical template. | M3 | ORIGINAL_REQUEST §R2 | PLANNED |
| 11 | Contextual CIE-10 Selector & Fast Chips | Quick-search popover over 11,000 CIE-10 items with top 12 emergency fast chips and keyboard navigation. | M3 | ORIGINAL_REQUEST §R2 | PLANNED |
| 12 | Normal Physical Exam Templates | 1-click insertion of comprehensive normal physical examination findings (adult, pediatric, neonatal). | M3 | ORIGINAL_REQUEST §R2 | PLANNED |
| 13 | Prescription Table Insertion | Quick insertion of structured prescription medication table into the treatment plan. | M3 | ORIGINAL_REQUEST §R2 | PLANNED |
| 14 | Robust Autosave & Manual Save Feedback | Debounced autosave with idle/saving/saved/error visual badge, plus async manual save button with loading spinner and toast. | M4 | ORIGINAL_REQUEST §R4 | PLANNED |
| 15 | Firestore Compatibility & StripUndefined | Guaranteed persistence in Firestore `patients/{id}` with `stripUndefined` and zero data corruption. | M4 | ORIGINAL_REQUEST §R4 | PLANNED |
| 16 | History & AcheSwift Live Synchronization | Automatic logging to `eventosClinicos` and bidirectional synchronization with AcheSwift windows via `BroadcastChannel`. | M4 | ORIGINAL_REQUEST §R4 | PLANNED |
| 17 | Clean Print & PDF Generation | High-fidelity medical document print and PDF export with institutional letterhead and zero NOM mentions. | M4 | ORIGINAL_REQUEST §R4 | PLANNED |
| 18 | Automated E2E Test Suite (Tiers 1-5) | 100% test coverage across all features, boundaries, combinations, real-world workloads, and adversarial cases. | M5 | ORIGINAL_REQUEST §Acceptance | PLANNED |
| 19 | Zero Build & TypeScript Errors | `npm run build` (`tsc -b && vite build`) executes cleanly with exit code 0. | M5 | ORIGINAL_REQUEST §Acceptance | PLANNED |

---

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Global Elimination of "NOM 004, 024" Mentions | Clean all 126 user-visible strings, headers, badges, tooltips, footers, login screen, brand metadata, modals, tabs, and print engines. Preserve internal schema. | none | PLANNED |
| M2 | Continuous Document Canvas (Ache-Swift White Paper HC UI) | Replace 11 fragmented cards with a single continuous white paper sheet (`max-w-[1020px]`) on `#f1f5f9`, navy headers, zero-gap grids, and left vertical nav rail. | M1 | PLANNED |
| M3 | Contextual Medical Formatting & Quick Insertion Toolbar | Implement `ClinicalEditorToolbar.tsx` with Markdown formatting (bold, italic, lists, headers, undo/redo) and 4 quick clinical inserts (vital signs, CIE-10, normal EF, Rx table). | M2 | PLANNED |
| M4 | Data Persistence, Autosave Feedback & Print/Sync Integration | Async manual save with spinner and toast, autosave error state, Firestore persistence, `eventosClinicos` sync, AcheSwift bridge, clean PDF export. | M2, M3 | PLANNED |
| M5 | E2E Verification, Adversarial Hardening & Final Victory Audit | Execute full E2E test suite (Tiers 1-4 + Tier 5 adversarial tests), verify 0 TS errors with `npm run build`, forensic integrity audit. | M1, M2, M3, M4 | PLANNED |

---

## Code Layout
- `src/components/LoginScreen.tsx` — Login screen UI (remove NOM badge).
- `src/constants/brandMeta.ts` — Global brand metadata & footer (clean NOM mention).
- `src/constants/hospitalBranding.ts` — Hospital legal notice for prints (clean NOM citations).
- `src/components/clinical/HistoriaClinicaSuite.tsx` — Continuous medical sheet, left navigation rail, autosave, and persistence.
- `src/components/clinical/ClinicalEditorToolbar.tsx` — Contextual medical rich formatting and quick insertion toolbar.
- `src/components/clinical/Cie10ContextModal.tsx` — Fast contextual CIE-10 search and insertion popover.
- `src/components/clinical/Nom024PrintModal.tsx` — Rename user-visible titles to "Formatos Clínicos Oficiales".
- `src/components/Nom004Tab.tsx` / `src/components/NotaMedicaTab.tsx` — Clean tab labels and headers to "Expediente Clínico Oficial".
- `src/utils/clinicalPdfEngine.ts` / `src/utils/clinicalPrintViewer.ts` — Medical document printing without NOM badges.
- `scripts/test-e2e-hc-ache-suite.mjs` — Comprehensive automated test suite validating all R1-R4 requirements.
