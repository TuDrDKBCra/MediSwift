# Project: Perfeccionamiento Integral de la Suite Clínica AcheSwift y Adaptación Paritaria 1:1 en MediSwift

## Architecture
- **AcheSwift Standalone & Master**: `c:\Users\Jose\OneDrive\Desktop\ache-swift\`
- **AcheSwift MediSwift Replica**: `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\public\ache-swift\`
- **MediSwift Core & Clinical Suite**: `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\components\clinical\`
- **Design System**: LetterSheetCanvas (816px × 1056px @ 96 DPI / Letter format), native `.as-*` CSS classes, Zero-Box institutional branding (clean logos without cards/pills), Zero-Emoji in buttons (Lucide React SVG icons strictly enforced).
- **Clinical Specifications**: NOM-004-SSA3-2012, NOM-024-SSA3-2012, audit trail timestamps, CLUES institutional code, formal doctor signature blocks.
- **Medical Catalogs**: Official CIE-10 in Spanish (`cie10-catalog-es.json`, 10,982 diagnoses) with sub-10ms in-memory index + CIE-11 WHO integration.
- **Dual Deployment Architecture**:
  1. `mediswift-hospital` (Firebase Hosting: `https://mediswift-hospital.web.app`)
  2. `ache-swift` (Firebase Hosting: `https://ache-swift.web.app`)

## Feature Inventory
| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | AcheSwift Standalone Zero-Emoji Cleanup | Replace all 22+ Unicode emojis in interactive buttons across `index.html`, `ache_form.html`, `ache_form_jsx.tsx` with clean SVG icons | M1 | Survey Explorer 1 & 2 (DONE) |
| 2 | Advanced Clinical Calculations Engine | Verify and tune IMC (6 categories), MAP/PAM, Shock Index, NEWS2 multivariable score, qSOFA sepsis alert, and drug allergy cross-checks | M1 | Survey Explorer 1 (DONE) |
| 3 | Fast CIE-10 & CIE-11 Catalog Engine | Validate sub-10ms in-memory search over 10,982 Spanish ICD-10 records and CIE-11 official WHO link in AcheSwift | M1 | Survey Explorer 1 (DONE) |
| 4 | Clinical Formats Perfection in AcheSwift | Verify reactive auto-grow textareas, field validation, and data persistence for HC General, Pediatría, RN, Evolución, Interconsulta | M1 | Survey Explorer 1 (DONE) |
| 5 | Master to Replica Exact Sync | Ensure 100% byte-for-byte synchronization between `c:\Users\Jose\OneDrive\Desktop\ache-swift\` and `public\ache-swift\` | M1 | Survey Explorer 1 (DONE) |
| 6 | Strict CSS Print Pagination Rules | Homologate `break-after: avoid;` on headings and `break-inside: avoid;` on tables, grids, and signature blocks across all `printAcheSwift*.ts` generators | M2 | Survey Explorer 2 |
| 7 | NOM-004 CLUES & Physical Signature Line | Add CLUES code to header and Section 14 in `printAcheSwiftHc.ts` and `Section14Firma.tsx`; add formal physical signature lines to Evolución, Pediatría, RN, and Interconsulta print generators | M2 | Survey Explorer 2 |
| 8 | Zero-Box Institutional Logo Policy | Confirm transparent background and clean display of hospital logo without white cards or pills across all print and preview engines | M2 | Survey Explorer 2 |
| 9 | Print Suite Zero-Emoji Enforcement | Remove all Unicode emojis and characters (`🔒`, `✏️`, `💾`, `✕`, `📄`, `📱`) from buttons in `print.ts`, `ClinicalEditorToolbar.tsx`, and `LetterSheetCanvas.tsx`, using Lucide SVGs | M2 | Survey Explorer 2 |
| 10 | PDF Letter Format Dimensions | Correct `clinicalPdfEngine.ts` page dimensions from European A4 (`[595.28, 841.89]`) to Letter (`[612, 792]`) | M2 | Survey Explorer 2 |
| 11 | TypeScript Build Decoupling | Ensure zero type errors in `src/types/tenant.ts` and throughout the codebase | M3 | Survey Explorer 3 |
| 12 | Pediatric & Newborn Sheet Parity in MediSwift | Implement specialized interactive letter-sheet renderers in MediSwift for `nota_hc_ped` and `nota_hc_rn` matching `hc-ped-rn.js` (perinatals, vaccines, milestones, APGAR, Silverman) | M3 | Survey Explorer 1 & 3 |
| 13 | Full CIE-10/CIE-11 Catalog in MediSwift UI | Connect `Section11Diagnosticos.tsx` to load `cie10-catalog-es.json` asynchronously with instant autocomplete, and enable CIE-11 WHO modal | M3 | Survey Explorer 3 |
| 14 | Zero-Emoji Audit across MediSwift Clinical Buttons | Replace emojis in `Section01Identificacion.tsx`, `LaboratorioCaptureModal.tsx`, `SplitInsuranceLiveViewer.tsx`, etc., with Lucide React icons | M3 | Survey Explorer 3 |
| 15 | Firestore Bidirectional Sync & Audit Log | Ensure reactive debounced auto-save without UI flicker and full NOM-004/024 audit log metadata (`updatedBy`, `updatedAt`) | M3 | Survey Explorer 1 & 3 |
| 16 | TypeScript & Production Build Verification | Verify `npx tsc -b` and `npm run build` pass with 0 errors | M4 | ORIGINAL_REQUEST R4 |
| 17 | Service Worker Cache Version Invalidation | Bump cache version in `public/sw.js` (to `mediswift-shell-v125`) and `ache-swift/sw.js` (to `ache-swift-v20261028-v122`) | M4 | Survey Explorer 3 |
| 18 | Dual Firebase Hosting Deployment | Deploy `mediswift-hospital` and `ache-swift` to production and verify live availability | M4 | ORIGINAL_REQUEST R4 |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Perfeccionamiento a Profundidad de AcheSwift Master y Réplica (AcheSwift-First) | Optimización y refactorización en `ache-swift` master y réplica: Zero-Emoji en botones, cálculos clínicos (IMC, PAM, NEWS2, qSOFA), catálogo CIE-10/11, formatos clínicos y paridad 1:1 master-réplica | none | DONE (Gate PASS: Iteration 2) |
| M2 | Perfeccionamiento de Formatos Finales e Impresión Oficial NOM-004 / NOM-024 | Paginación CSS anti-corte (`break-inside: avoid`), CLUES y líneas de firma autógrafa NOM-004, Zero-Box en logos, Zero-Emoji en toolbar de impresión, y tamaño Carta en `clinicalPdfEngine.ts` | M1 | DONE (Gate PASS) |
| M3 | Adaptación e Integración Paritaria 1:1 en MediSwift | Hojas clínicas interactivas de Pediatría y Recién Nacido en `HistoriaClinicaSuite`, catálogo completo CIE-10 en `Section11Diagnosticos`, erradicación de emojis en botones clínicos de React, y sync bidireccional | M1, M2 | IN_PROGRESS (worker_m3) |
| M4 | Verificación Rigurosa y Despliegue Dual | `npx tsc -b`, `npm run build`, actualización de `sw.js` en ambos proyectos, y despliegue dual en Firebase Hosting (`mediswift-hospital` y `ache-swift`) | M1, M2, M3 | PLANNED |

## Code Layout
- `c:\Users\Jose\OneDrive\Desktop\ache-swift\`: AcheSwift Master repository.
- `public/ache-swift/`: MediSwift replica of AcheSwift bundle.
- `src/components/clinical/`: MediSwift clinical UI components (`HistoriaClinicaSuite.tsx`, `AcheSwiftHistoriaClinicaSheet.tsx`, `historia-clinica/`, `LetterSheetCanvas.tsx`, `ClinicalEditorToolbar.tsx`).
- `src/utils/printAcheSwift*.ts`: Print generation engines for HC, Evolución, Pediatría, RN, Interconsulta.
- `src/utils/print.ts`: Popup print window builder and action bar.
- `src/utils/clinicalPdfEngine.ts`: PDF generation engine.
- `public/sw.js` & `c:\Users\Jose\OneDrive\Desktop\ache-swift\sw.js`: Service worker cache manifests.
