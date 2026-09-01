# BRIEFING — 2026-08-31T22:16:00Z

## Mission
Audit and map all patient name capture, parsing, display, and storage logic across MediSwift and AcheSwift forms, identify name/surname mixing bugs, trace schemas/contracts, and formulate deterministic separation/mapping rules.

## 🔒 My Identity
- Archetype: Explorer
- Roles: Investigation, Analysis, Data Contract Mapping, Parity Assessment
- Working directory: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_survey_2
- Original parent: 5bbc463c-ce6c-4555-8198-76276a3c6596
- Milestone: Explorer Survey 2

## 🔒 Key Constraints
- Read-only investigation — do NOT implement
- Audit both MediSwift (`c:\Users\Jose\Desktop\Proyectos\MedicaCiudad`) and AcheSwift (`c:\Users\Jose\OneDrive\Desktop\ache-swift`)
- Focus on patient name capture, parsing, display, storage, and synchronization parity
- Produce a comprehensive 5-component handoff report and message parent

## Current Parent
- Conversation ID: 5bbc463c-ce6c-4555-8198-76276a3c6596
- Updated: 2026-08-31T22:16:00Z

## Investigation State
- **Explored paths**:
  - `src/types.ts` (`Patient` interface)
  - `src/types/nom004.ts`
  - `src/utils/pdfFormHelpers.ts` (`splitPatientName`)
  - `src/utils/acheSwiftAdapter.ts` (`splitFullName`, `assembleFullName`, `acheSwiftToMediSwiftPatient`, `mediSwiftToAcheSwiftFormData`)
  - `src/utils/ineOcrParser.ts` (`parseIneOcrText`, `parseCurpData`)
  - `src/utils/patientDuplicateMatch.ts` (`findAdmissionDuplicates`, `nameTokens`, `normalizePersonName`)
  - `src/utils/patientSearch.ts` (`matchesPatientQuery`, `haystack`)
  - `src/utils/chubbFill.ts`, `src/utils/qualitasFill.ts`, `src/utils/informeHcMap.ts`
  - `src/utils/historiaClinicaDocx.ts`
  - `src/components/ReceptionModal.tsx`
  - `src/components/PatientEditModal.tsx`
  - `src/components/NotaMedicaTab.tsx`
  - `src/components/Nom004Tab.tsx`
  - `src/components/PatientVisitHub.tsx`
  - `src/components/layout/PatientBanner.tsx`
  - `src/components/layout/PatientSidebar.tsx`
  - `src/components/agenda/AgendaEventModal.tsx`
  - `src/services/acheSwiftSyncService.ts`
  - AcheSwift: `index.html` (lines 5130-5200, 6845-6920, 9250-9260, 11425-11490, 11604-11636)
  - AcheSwift: `expediente-hub.js`, `hc-ped-rn.js`, `his-system.js`, `consulta-flow.js`
- **Key findings**:
  - Found critical conflict between `splitPatientName` (`pdfFormHelpers.ts`), `splitFullName` (`acheSwiftAdapter.ts`), and `assembleFullName` (`acheSwiftAdapter.ts`).
  - Found insurer PDF filler inversion bug where first names are placed into surname fields in Chubb and Quálitas forms.
  - Found missing discrete fields (`primerNombre`, `segundoNombre`, `apellidoPaterno`, `apellidoMaterno`) in MediSwift's `ReceptionModal`, `PatientEditModal`, and `Patient` interface.
  - Found OCR front vs MRZ name inversion discrepancy in `ineOcrParser.ts`.
  - Detailed synchronization oscillation between AcheSwift's "Paterno Materno Nombres" concatenation and MediSwift's "Nombres Paterno Materno" parser.
- **Unexplored areas**: None. Comprehensive mapping completed.

## Key Decisions Made
- Formulate complete architectural specification for patient name fields, migration strategy, deterministic parsing algorithms, and bidirectional contract synchronization.

## Artifact Index
- `.agents/explorer_survey_2/BRIEFING.md` — persistent working memory
- `.agents/explorer_survey_2/progress.md` — liveness heartbeat
- `.agents/explorer_survey_2/DISPATCH.md` — dispatch log
- `.agents/explorer_survey_2/handoff.md` — final 5-component report
