# Progress Tracker - explorer_react_container

Last visited: 2026-09-27T23:18:15Z

- [x] Initialized BRIEFING.md, DISPATCH.md, and progress.md
- [x] Locate `HistoriaClinicaSuite.tsx` and `AcheSwiftIframe.tsx` in the workspace
- [x] Find all parent layout components wrapping `HistoriaClinicaSuite.tsx` (`App.tsx` -> `AppMainContent.tsx` -> `UrgenciasWorkspace.tsx` -> `HistoriaClinicaSuite.tsx`)
- [x] Analyze layout hierarchy, dimensions, flexbox/grid, and scroll containers (`overflow-y-auto`, `overflow-hidden`, etc.)
- [x] Trace causes of double scrollbar:
  - Outer: `<main ref={mainScrollRef}>` has `overflow-y-auto` and contains fixed-height wrapper `h-[1200px]` exceeding viewport (~600px).
  - Inner: `iframe` document (`#print-area` in `index.html`) has total height ~3500px, which overflows its 1200px container, generating its own scrollbar.
- [x] Inspect props, URL parameters, patient ID, token, and event listeners in `AcheSwiftIframe.tsx`:
  - Query parameter mismatch: `embedded=1` passed instead of `embed=1`, causing `isEmbedHc()` to return false and preventing `html.embed-hc` CSS from activating.
  - Missing URL parameters: `folio` and `nombre` not passed.
  - Partial data in postMessage: vitals, diagnosis, and NOM-004 fields omitted from initial sync.
  - Save event `ACHE_SWIFT_DATA_SAVED` saves to Firestore `hc_pacientes_global` but does not trigger `props.onSave` or update `/patients`.
- [x] Check mobile/tablet/desktop responsiveness in the React container
- [x] Verify baseline build (`npm run build` passed with exit code 0)
- [x] Write detailed handoff report (`handoff.md`)
- [x] Update BRIEFING.md
- [ ] Notify orchestrator_1 (parent)
