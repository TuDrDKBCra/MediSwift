# BRIEFING — 2026-09-28T08:28:00Z

## Mission
Investigate MediSwift's Firebase integration and design the dynamic insurance mapping engine (Firestore schema, TypeScript interfaces, smart suggestion heuristic, UI/UX architecture, and NOM-004/024 / GEMINI.md compliance).

## 🔒 My Identity
- Archetype: explorer
- Roles: Firebase & Insurance Engine Explorer
- Working directory: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_insurance_engine
- Original parent: bb88d377-8119-4182-a46f-443869051689
- Milestone: M1 / Insurance Engine Architecture

## 🔒 Key Constraints
- Read-only investigation — do NOT implement in src/ directly
- Deliver findings in analysis.md and handoff.md
- Maintain heartbeat in progress.md
- Ensure strict compliance with GEMINI.md (audit trail, soft delete, NOM-004/024, LetterSheetCanvas / AcheSwift style)

## Current Parent
- Conversation ID: bb88d377-8119-4182-a46f-443869051689
- Updated: 2026-09-28T08:19:13Z

## Investigation State
- **Explored paths**:
  - `src/lib/firebase.ts` (Firebase setup, auth, firestore, storage)
  - `firestore.rules` (security rules, clinicalWriter, isAdmin, 30m grace, soft delete)
  - `public/ache-swift-his/index.html` (legacy hardcoded Quálitas/CHUBB filling, base64 chunked plantillas_pdf)
  - `src/services/clinicalNotesService.ts` & `src/utils/auditLog.ts` (audit trails, revisions, soft delete)
  - `src/constants/clinicalTemplates.ts` & `src/components/clinical/FormatoEditorModal.tsx` (hospital templates)
  - `src/constants/aseguradoras.ts`, `src/hooks/useInsurerFormats.ts`, `src/types/settings.ts` (insurer configs)
  - `src/views/AseguradorasAdminView.tsx`, `src/components/insurance/PdfFormFieldEditor.tsx`, `src/utils/informeHcMap.ts`, `src/utils/fillMappedPdf.ts` (current prototype mapping tools)
  - `src/components/clinical/SplitInsuranceLiveViewer.tsx` & `src/components/clinical/HistoriaClinicaSuite.tsx` (live split viewer)
- **Key findings**:
  - Legacy code had hardcoded functions `fillQualitasPdf` and `fillChubbPdf`.
  - MediSwift has an existing prototype in `settings/aseguradoras` and `informeHcMap.ts` with 42 clinical keys.
  - A scalable first-class Firestore collection `insurance_formats/{formatId}` allows dynamic versioning, field coordinates, multi-tier heuristic mapping, transformations, and NOM-004/NOM-024 compliance.
- **Unexplored areas**: None for M1 investigation scope.

## Key Decisions Made
- Designed schema for `insurance_formats/{formatId}` with backwards-compatibility adapter for `settings/aseguradoras`.
- Specified 4-Tier Smart Suggestion Heuristic Engine with confidence scores (≥85% auto-link, 50-84% suggestion, <50% manual).
- Designed UI/UX for both `InsurerFormatBuilderModal` (admin) and `SplitInsuranceLiveViewer` (doctor live chart).
- Verified full GEMINI.md compliance (LetterSheetCanvas for clinical documents, Tailwind for administrative tools, 30-minute relative immutability grace window, soft deletes).

## Artifact Index
- DISPATCH.md — record of incoming tasks
- BRIEFING.md — persistent situational awareness
- progress.md — liveness heartbeat
- analysis.md — deep technical analysis & design
- handoff.md — 5-component handoff report
