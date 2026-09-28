# BRIEFING — 2026-09-27T23:17:40Z

## Mission
Investigate the legacy AcheSwift iframe application, analyzing HTML/CSS/JS served, redundant UI elements, scrollbar causes, injection vectors, and GEMINI.md compliance.

## 🔒 My Identity
- Archetype: explorer
- Roles: legacy iframe investigation, HTML/CSS/JS analysis, scrollbar and redundant element identification
- Working directory: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_legacy_iframe
- Original parent: 8127e275-78e7-46d0-b2a4-c191379aba52
- Milestone: Survey Phase

## 🔒 Key Constraints
- Read-only investigation — do NOT implement
- Write ONLY to your folder: .agents/teamwork/explorer_legacy_iframe/
- NEVER place source code, tests, or data files in .agents/teamwork/
- Never name a file AGENTS.md or GEMINI.md

## Current Parent
- Conversation ID: 8127e275-78e7-46d0-b2a4-c191379aba52
- Updated: 2026-09-27T23:12:13Z

## Investigation State
- **Explored paths**:
  - `public/ache-swift-his/` (index.html, shell.css, mobile-portrait.css, his-bridge.js, CLONE.md)
  - `public/ache-swift/` (mirror of standalone repo)
  - `c:\Users\Jose\OneDrive\Desktop\ache-swift/` (standalone upstream repo)
  - `src/components/clinical/AcheSwiftIframe.tsx`
  - `src/components/clinical/HistoriaClinicaSuite.tsx`
  - `src/components/clinical/LetterSheetCanvas.tsx`
  - `src/components/clinical/AcheSwiftDocumentSheet.tsx`
  - `firebase.json`, `scripts/build-ache-mirror.mjs`
- **Key findings**:
  1. Iframe source is `/ache-swift-his/index.html?doc=hc&embedded=1` on the same origin (SAMEORIGIN).
  2. `public/ache-swift-his/` is the dedicated integration clone; edits are not overwritten by build.
  3. Query param mismatch: `AcheSwiftIframe.tsx` passes `embedded=1`, but `index.html` checks for `embed=1`, so `.embed-hc` never auto-triggers.
  4. Redundant UI elements: Left rail (`#his_patient_bar`, `.rail-reopen-fab`), doc context bar (`#doc_context_bar`), clinical quick nav (`#as_clinical_quick_nav`), right tools sidebar (`#doc_sidebar`, `.tools-rail-open`), toolbar header, banners, and toast.
  5. Double scrollbars: `HistoriaClinicaSuite.tsx` has `overflow-y-auto` `<main>` with fixed `h-[1200px]` iframe container, while `shell.css` has `.app-main { height: 100%; overflow-y: auto; }`.
  6. Responsiveness bug: `body.app-view-documento .app-shell` imposes `margin-left: 220px` and `grid-template-columns: minmax(0, 1fr) 288px`, squandering 508px width even when the rail/tools are hidden.
  7. GEMINI.md compliance: `#print-area` in `embed-hc` already mirrors LetterSheet canvas (210mm / letter dimensions, white paper, shadows).
- **Unexplored areas**: None for survey scope.

## Key Decisions Made
- Confirmed same-origin nature of iframe allows direct CSS file changes in `public/ache-swift-his/` combined with `AcheSwiftIframe.tsx` styling and `HistoriaClinicaSuite.tsx` height fixes.
- Generated full handoff report in `handoff.md`.

## Artifact Index
- DISPATCH.md — record of initial dispatch
- BRIEFING.md — persistent agent memory
- progress.md — liveness heartbeat and progress tracking
- handoff.md — 5-component survey handoff report
