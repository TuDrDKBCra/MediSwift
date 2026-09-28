# BRIEFING — 2026-09-28T08:29:00Z

## Mission
Survey and map the MediSwift React architecture related to Historia Clínica, LetterSheetCanvas, AcheSwift CSS, patient/expediente state, printing, and build setup.

## 🔒 My Identity
- Archetype: explorer
- Roles: MediSwift React Explorer
- Working directory: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_react_suite
- Original parent: bb88d377-8119-4182-a46f-443869051689
- Milestone: MediSwift React Architecture Investigation

## 🔒 Key Constraints
- Read-only investigation — do NOT implement
- Follow GEMINI.md project rules (.as-* classes, LetterSheetCanvas, NOM compliance, etc.)
- Use files for content delivery (analysis.md, handoff.md), send_message to orchestrator_2 (parent)

## Current Parent
- Conversation ID: bb88d377-8119-4182-a46f-443869051689
- Updated: 2026-09-28T08:29:00Z

## Investigation State
- **Explored paths**:
  - `src/components/clinical/HistoriaClinicaSuite.tsx`
  - `src/components/clinical/AcheSwiftIframe.tsx`
  - `src/components/clinical/LetterSheetCanvas.tsx`
  - `src/components/clinical/AcheSwiftDocumentSheet.tsx`
  - `src/components/clinical/HistoriaClinicaAcheSwift.tsx` & `.css`
  - `src/components/clinical/AcheSwiftHistoriaClinicaSheet.tsx`
  - `src/components/clinical/SmartTextarea.tsx`
  - `src/components/clinical/SplitInsuranceLiveViewer.tsx`
  - `src/components/insurance/PdfFormFieldEditor.tsx`
  - `src/views/AseguradorasAdminView.tsx` & `GeneralSettingsView.tsx`
  - `src/utils/informeHcMap.ts`, `informeFill.ts`, `qualitasFill.ts`, `clinicalPrint.ts`, `printAcheSwiftHc.ts`
  - `src/types.ts` & `src/types/nom004.ts`
  - `src/index.css` (.as-* and @media print)
  - `package.json`
- **Key findings**:
  - Root cause of iframe usage identified: `HistoriaClinicaSuite.tsx` line 1868 branches to `<AcheSwiftIframe>` when `activeDocumentId === 'hc'`, while using `<LetterSheetCanvas>` for all other sub-templates.
  - Native AcheSwift CSS classes (`.as-doc`, `.as-header`, `.as-sec`, `.as-sub`, `.as-grid`, `.as-field`, `.as-val`, `.as-block-label`, `.as-block-body`, `.as-sv`) and `@media print` rules are already fully specified in `src/index.css`.
  - `LetterSheetCanvas` is fully implemented with letter proportions (816x1056px), live soft page-break dividers, and margin settings.
  - Existing `HistoriaClinicaAcheSwift.tsx` contains all 14 granular sections of AcheSwift but uses `.ache-swift-theme` instead of `.as-*`.
  - `autorellenarNegados` is already implemented in `src/types/nom004.ts` and wired to button in `HistoriaClinicaSuite.tsx`.
  - `SmartTextarea.tsx` lacks dynamic auto-expand (`scrollHeight`).
  - Insurance format mapping already has a complete foundation in `informeHcMap.ts` (`suggestHcKey`, `HC_SOURCE_OPTIONS`), `useInsurerFormats.ts` (Firestore persistence), and `AseguradorasAdminView.tsx` (`PdfFormFieldEditor.tsx`).
  - `npx tsc -b` passes cleanly with zero errors.
- **Unexplored areas**: None within the exploration scope.

## Key Decisions Made
- All findings documented with concrete file paths, line numbers, and architectural recommendations in `analysis.md` and `handoff.md`.

## Artifact Index
- `DISPATCH.md` — Recorded dispatch prompt
- `BRIEFING.md` — Persistent context & state
- `progress.md` — Liveness & heartbeat
- `analysis.md` — Full technical analysis and code snippets
- `handoff.md` — 5-component handoff report
