## 2026-08-31T22:35:55Z
You are the Senior Clinical Suite Worker on the Clinical History Redesign & Parity project.
Your working directory is `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_clinical_suite`.
You MUST read `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md`, `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\PROJECT.md`, `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\TEST_READY.md`, and the survey reports in `.agents/explorer_survey_1/handoff.md` and `.agents/explorer_survey_3/handoff.md`.

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Your write ownership (files you own exclusively):
- `src/components/clinical/HistoriaClinicaSuite.tsx`
- `src/types/nom004.ts`
- `src/services/AcheSwiftSyncService.ts`
- `src/utils/clinicalPrintViewer.ts` (if needed)

Scope of Work (Covering Milestones M2, M4, and M5):
1. **Milestone M2 — Left Vertical Navigation Sidebar & UI Redesign**:
   - In `src/components/clinical/HistoriaClinicaSuite.tsx`:
     - Replace the top horizontal pill bar with a responsive left vertical navigation sidebar (`xl:col-span-3` or `280px` sticky panel).
     - Sidebar contains:
       - Patient demographic badge (name, age, sex, blood type, insurance).
       - Modality switcher (`Adulto` | `Pediátrico` | `Recién Nacido`).
       - Prominent 1-click **«Autorellenar NEG (Interrogados y Negados)»** button.
       - Global completion progress bar (`X/11 completas · Y%`).
       - Vertical list of 11 NOM-004 sections (Identificación, Motivo y Padecimiento Actual, AHF, APNP, APP y Alergias, Gineco-Obstétricos AGO, Pediátrico / RN, Interrogatorio Aparatos y Sistemas, Exploración Física & Somatometría, Diagnóstico CIE-10 & Auxiliares, Pronóstico & Plan) with dynamic completion icons (green checkmark for complete, amber dot for in-progress, gray ring for empty) and active two-way scroll spy.
     - Redesign main form cards (`xl:col-span-9`) with generous clinical padding, clear typography, clean card containers, subtle hospital borders, and auto-expanding textareas.
     - Ensure all headers, accents, buttons, and borders use the institutional navy/blue palette (`#0B2F64`, `#1F4E79`, `#2563eb`), with ZERO rogue green/teal tokens.

2. **Milestone M4 — Clean Record Initialization, 1-Click NEG & Subtypes Expansion**:
   - In `src/types/nom004.ts`:
     - Ensure `emptyNotaNom004` initializes all prose fields as clean empty strings `""` (no arbitrary placeholder text).
   - In `src/components/clinical/HistoriaClinicaSuite.tsx`:
     - Implement unified `handleAutorellenarNeg()` that fills AHF, APNP, APP, Alergias, and IPAS with standard negative findings without overwriting existing content.
     - Expand rich specialized cards for Pediatric and Neonatal (RN) subtypes mirroring AcheSwift's `hc-ped-rn.js`:
       - **Pediatría**: Legal guardian (nombre, parentesco, tel), Perinatal (gesta, CPN, EG, parto, peso al nacer, APGAR), Alimentación & Desarrollo (seno materno, ablactación, hitos psicomotores), Esquema de Vacunación (cartilla nacional).
       - **Recién Nacido (RN)**: Datos Maternos, Parto & Nacimiento (lugar, tipo, líquido amniótico, Capurro/Ballard, AEG/PEG/GEG), Valoración Inmediata (APGAR 1/5/10 min, Silverman-Andersen), Tamizajes & Profilaxis (Vitamina K, profilaxis oftálmica, BCG/HepB, tamiz metabólico/auditivo/cardiaco).

3. **Milestone M5 — Advanced Clinical Editing Tools, Somatometry & Live Sync Bridge**:
   - Somatometry auto-calculation: Real-time BMI with WHO classification (Bajo peso, Normal, Sobrepeso, Obesidad I/II/III), Mean Arterial Pressure (PAM = (2*PAD + PAS)/3), and Shock Index alert (FC/PAS > 0.9).
   - Clinical editing utilities: section clearing (`Limpiar sección`), formatting shortcuts (Negritas, Viñetas, Mayúsculas), SOAP summary preview modal, signature viewer, and letterhead print/export.
   - In `src/services/AcheSwiftSyncService.ts`:
     - Unify synchronization channels to listen and broadcast on `BroadcastChannel('hc_medica_ciudad_lan')` AND `BroadcastChannel('ache_swift_channel')` and `localStorage` events, matching AcheSwift (`SYNC_PATIENT_ENTRY` and `ACHE_SWIFT_DATA_SAVED`).

4. **Build & Test Verification**:
   - Execute in `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad`:
     - `node scripts/test-clinical-parity-suite.mjs` (must pass 160/160)
     - `node scripts/test-ache-swift-sync.mjs` (must pass 54/54)
     - `npx tsc -b` (0 errors)
     - `npm run build` (0 errors)
