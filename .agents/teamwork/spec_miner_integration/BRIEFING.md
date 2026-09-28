# BRIEFING — 2026-09-27T23:12:30Z

## Mission
Investigate and document integration mechanisms, interfaces, contracts, postMessage protocols, styling/DOM injection constraints, and scrollbar architecture between React and AcheSwift iframe.

## 🔒 My Identity
- Archetype: specification_miner
- Roles: spec_miner_integration
- Working directory: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\spec_miner_integration
- Original parent: 8127e275-78e7-46d0-b2a4-c191379aba52
- Milestone: Survey Phase

## 🔒 Key Constraints
- Do NOT implement anything — read-only discovery and specification mining
- Prioritize authoritative source code, interfaces, build tools, and live configs
- Group discoveries into structured tables with inputs, outputs, errors, edge cases
- Keep communication via send_message to parent (8127e275-78e7-46d0-b2a4-c191379aba52)
- Target deliverables in handoff.md

## Current Parent
- Conversation ID: 8127e275-78e7-46d0-b2a4-c191379aba52
- Updated: 2026-09-27T23:12:30Z

## Task Summary
- **What to build**: Specification discovery for React <-> AcheSwift iframe integration, postMessage contracts, origin/CORS policies, style/DOM injection mechanisms, scrollbar unification, and build verification.
- **Success criteria**: Comprehensive handoff report with exact interfaces, DOM/CSS paths, communication contracts, build commands, and edge cases.
- **Interface contracts**: React components (`HistoriaClinicaSuite.tsx`, `AcheSwiftIframe.tsx`), AcheSwift legacy app files.
- **Code layout**: MedicaCiudad React + Vite/TS app, AcheSwift app/assets.

## Key Decisions Made
- [Initial]: Start deep codebase search for `HistoriaClinicaSuite`, `AcheSwiftIframe`, iframe URLs, postMessage usage, public assets, and build setup.
- [Survey Complete]: Discovered double scrollbar root cause (`overflow-y: auto` on `<main>` + `h-[1200px]` wrapper + `shell.css:1680,1829` `overflow-y: auto` inside iframe).
- [Parameter Discrepancy]: Discovered `embedded=1` passed by React vs `embed=1` expected by `index.html`.
- [Seamless Architecture]: Identified same-origin direct access enabling `ResizeObserver` seamless auto-height on `#print-area`, eliminating internal scrollbar.
- [Verification]: Validated `tsc -b` (clean 0 errors) and automated test suites (100% pass: 54/54 on `test:ache-swift`, 65/65 on `test`). Documented full findings in `handoff.md` and notified parent orchestrator.

## Artifact Index
- DISPATCH.md — Task assignment
- BRIEFING.md — Context and identity
- progress.md — Liveness & execution tracking
- handoff.md — Final survey & discovery report

