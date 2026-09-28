# BRIEFING — 2026-09-27T23:24:00Z

## Mission
Formulate exact line-by-line strategy for `src/components/clinical/HistoriaClinicaSuite.tsx`: remove fixed `h-[1200px]`, enforce `<main ref={mainScrollRef}>` as single vertical scrollbar, bridge section navigation (`ClinicalSectionNavRail` -> AcheSwift iframe sections), and ensure responsive layout across all breakpoints.

## 🔒 My Identity
- Archetype: explorer
- Roles: investigation, strategy formulation, synthesis
- Working directory: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_m1_3
- Original parent: 8127e275-78e7-46d0-b2a4-c191379aba52
- Milestone: M1 (AcheSwift Iframe & React UI Seamless Integration)

## 🔒 Key Constraints
- Read-only investigation — do NOT implement
- Follow Project rules in GEMINI.md (Mexican NOM standards, LetterSheetCanvas rules, audit trail, Tailwind theme tokens)
- Hand off self-contained report in handoff.md

## Current Parent
- Conversation ID: 8127e275-78e7-46d0-b2a4-c191379aba52
- Updated: 2026-09-27T23:24:00Z

## Investigation State
- **Explored paths**:
  - `src/components/clinical/HistoriaClinicaSuite.tsx` (scroll hierarchy, layout grid, nav rail, line 1828)
  - `src/components/clinical/AcheSwiftIframe.tsx` (props, height sync, CSS injection, postMessage)
  - `src/components/clinical/ClinicalSectionNavRail.tsx` (sections, active section, lateralized patient card)
  - `src/components/clinical/ClinicalEditorToolbar.tsx` (top docking, markdown controls, CIE-10)
  - `public/ache-swift-his/index.html` (14 numbered NOM-004 sections, `saltarASeccionClinica`, `embed-hc` classes)
  - `public/ache-swift-his/shell.css` (`embed-hc` layout, `.app-shell` dead space, `.grid` column layouts)
- **Key findings**:
  - Line 1828 hardcodes `h-[1200px]` wrapping `<AcheSwiftIframe>`.
  - Content inside iframe is ~3500px, causing double scrollbars (outer `<main>` + inner `<iframe>`).
  - By applying auto-height (`ResizeObserver` + height state) and `overflow: hidden !important` to iframe, `<main ref={mainScrollRef}>` becomes the single vertical scrollbar.
  - Section navigation in `ClinicalSectionNavRail` targets IDs that do not exist in the React DOM when `activeDocumentId === 'hc'`. Mapped to AcheSwift IDs (`as_sec_...`) and calculated container scrollTop offsets via `forwardRef`/`useImperativeHandle`.
  - ScrollSpy currently fails in iframe mode; bridged via `getSectionElement` and relative bounding client rect math.
  - Redundant `ClinicalEditorToolbar` can be hidden when `activeDocumentId === 'hc'`.
  - Responsive layout verified: min-w-0 on grid columns, fluid `#print-area`, breakpoint grid collapse for `.g3`/`.g4`.
- **Unexplored areas**: None. All 4 items fully investigated.

## Key Decisions Made
- Formulate complete, surgical line-by-line strategy in `handoff.md`.
- Provide exact bidirectional mapping dictionary `ACHE_SWIFT_SECTION_MAP`.
- Expose `AcheSwiftIframeHandle` via `forwardRef` to allow `HistoriaClinicaSuite` to query section positions and trigger highlight pulses without breaking React encapsulation.

## Artifact Index
- DISPATCH.md — Initial dispatch instructions
- BRIEFING.md — Persistent situational awareness
- progress.md — Heartbeat and activity log
- handoff.md — Final 5-component report
