# BRIEFING — 2026-09-27T23:18:00Z

## Mission
Investigate the React side of the application (`HistoriaClinicaSuite.tsx`, `AcheSwiftIframe.tsx`, parent layouts), diagnose layout hierarchy, scroll containers, double scrollbar origin, props/events, and responsiveness.

## 🔒 My Identity
- Archetype: explorer
- Roles: read-only investigation, layout & container analysis, findings synthesis
- Working directory: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_react_container
- Original parent: 8127e275-78e7-46d0-b2a4-c191379aba52
- Milestone: Survey Phase

## 🔒 Key Constraints
- Read-only investigation — do NOT implement
- Write metadata only to working directory (.agents/teamwork/explorer_react_container/)
- Document exact file paths, line numbers, and verified code snippets
- Produce self-contained handoff.md

## Current Parent
- Conversation ID: 8127e275-78e7-46d0-b2a4-c191379aba52
- Updated: 2026-09-27T23:18:00Z

## Investigation State
- **Explored paths**:
  - `src/index.css`: Verified locked global viewport (`html, body { overflow: hidden; position: fixed; }`)
  - `src/App.tsx`: Shell hierarchy lines 537, 608, 630 (`overflow-hidden`)
  - `src/components/layout/AppMainContent.tsx`: Lines 235, 259
  - `src/components/layout/UrgenciasWorkspace.tsx`: Lines 202-298 (`overflow-hidden` for `panel-nota`)
  - `src/components/clinical/HistoriaClinicaSuite.tsx`: Lines 1372, 1381, 1690 (`overflow-y-auto` on `<main>`), line 1828 (`h-[1200px]` fixed height wrapper)
  - `src/components/clinical/AcheSwiftIframe.tsx`: Lines 103-110 (`w-full h-full` absolute iframe), query param `embedded=1`, message event handling
  - `public/ache-swift-his/index.html`: Lines 36-41, 73-80, 94 (`embed=1` query param check), 2471-2486 (`isEmbedHc()`), 13050-13264 (`cargarPayloadMediSwift` and postMessage sync)
  - `src/services/acheSwiftSyncService.ts`: Realtime channels and background firestore persistence
- **Key findings**:
  1. Double scrollbar root cause: `<main ref={mainScrollRef}>` has `overflow-y-auto` and contains fixed-height wrapper `h-[1200px]` exceeding viewport (~600px). Concurrently, inside the iframe, the medical document `#print-area` (~3500px) exceeds the 1200px viewport, producing two vertical scrollbars side-by-side.
  2. Query parameter mismatch: `AcheSwiftIframe.tsx` passes `?embedded=1` instead of `?embed=1`. As a result, AcheSwift's built-in `embed-hc` stylesheet and `isEmbedHc()` check fail to trigger on load.
  3. Redundant UI elements: Without `embed-hc`, AcheSwift renders redundant left rails, hamburger buttons, and patient banners duplicate to MediSwift's `PatientBanner`.
  4. Disconnected toolbar and section navigation: `ClinicalEditorToolbar` and `ClinicalSectionNavRail` in React target non-existent DOM elements when the iframe is mounted.
  5. Incomplete sync: `AcheSwiftIframe.tsx` omits NOM-004 fields and vitals in `MEDISWIFT_PATIENT_UPDATED`, and saves only to `hc_pacientes_global` without triggering `props.onSave`.
- **Unexplored areas**:
  - Implementation Phase changes to be executed by builder / architect.

## Key Decisions Made
- Confirmed that delegating scrolling to the iframe (by setting `<main>` to `overflow-hidden h-full flex flex-col` when `activeDocumentId === 'hc'` and removing `h-[1200px]` in favor of `flex-1 min-h-0 h-full w-full`) cleanly eliminates the double scrollbar while preserving MediSwift's fixed app shell architecture.
- Documented full evidence chain in `handoff.md`.

## Artifact Index
- DISPATCH.md — Initial dispatch instructions
- progress.md — Liveness heartbeat and task tracker
- BRIEFING.md — Working memory index
- handoff.md — Comprehensive 5-component handoff report
