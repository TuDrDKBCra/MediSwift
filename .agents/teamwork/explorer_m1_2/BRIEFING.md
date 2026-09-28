# BRIEFING — 2026-09-27T23:24:00Z

## Mission
Formulate the exact, line-by-line strategy for AcheSwiftIframe.tsx to support embed URL parameters, dynamic seamless auto-resizing via ResizeObserver on contentDocument, defense-in-depth fallback style injection, and seamless theme blending.

## 🔒 My Identity
- Archetype: explorer
- Roles: investigation, synthesis, recommendation
- Working directory: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_m1_2
- Original parent: 8127e275-78e7-46d0-b2a4-c191379aba52
- Milestone: Milestone 1

## 🔒 Key Constraints
- Read-only investigation — do NOT implement
- Follow GEMINI.md rules and project requirements
- Deliver handoff.md with 5 components
- Communicate via send_message to parent

## Current Parent
- Conversation ID: 8127e275-78e7-46d0-b2a4-c191379aba52
- Updated: 2026-09-27T23:24:00Z

## Investigation State
- **Explored paths**:
  - `src/components/clinical/AcheSwiftIframe.tsx`
  - `src/components/clinical/HistoriaClinicaSuite.tsx`
  - `src/components/clinical/ClinicalSectionNavRail.tsx`
  - `src/components/clinical/LetterSheetCanvas.tsx`
  - `public/ache-swift-his/index.html`
  - `public/ache-swift-his/shell.css`
  - `public/ache-swift-his/his-bridge.js`
- **Key findings**:
  - `index.html` requires `embed=1` to activate `.embed-hc` mode; `AcheSwiftIframe.tsx` was passing `embedded=1`.
  - `index.html` reads `folio` and `nombre` from query parameters on startup; passing these eliminates initial blank state.
  - Injected CSS was missing suppression for 20+ elements (`#btn_rail_reopen`, `#doc_context_bar`, `.as-clinical-quick-nav`, `#doc_sidebar`, `#tools_rail_open`, etc.).
  - Legacy `.app-shell` has a 2-column grid (`1fr var(--tools-w)`) and `margin-left: var(--patient-w)` which wasted 508px of layout space. Resetting to `display: block; margin: 0; width: 100%` eliminates this.
  - Dynamic height calculation needs to target `#print-area` with loop prevention (`min-height: 0 !important;` on body/html and hysteresis threshold) to eliminate infinite growth loops.
  - Transparent wrapper and iframe background allow MediSwift's ambient background (`bg-slate-100` / `dark:bg-slate-950`) to frame the white `#print-area` clinical sheet seamlessly.
- **Unexplored areas**: None for M1.2 scope.

## Key Decisions Made
- Fully documented 5-component handoff in `handoff.md` with complete, drop-in replacement TypeScript code for `AcheSwiftIframe.tsx`.
- Verified TypeScript baseline compiles cleanly with `tsc -b` (exit code 0).

## Artifact Index
- `DISPATCH.md` — Incoming task assignment
- `BRIEFING.md` — Persistent agent memory
- `progress.md` — Liveness heartbeat
- `handoff.md` — Full 5-component architectural recommendation report
