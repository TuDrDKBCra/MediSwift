# Master Plan: AcheSwift Iframe Integration & UI Optimization

## Objectives
Improve and optimize the AcheSwift clinical history iframe integration inside MediSwift:
1. Seamless visual & responsive integration between React shell (`HistoriaClinicaSuite.tsx`, `AcheSwiftIframe.tsx`) and legacy iframe (`ache-swift-his`).
2. Eliminate redundant UI elements (duplicate headers, navbars) and eradicate double scrollbars.
3. Ensure full 100% fluid responsive scaling without overflow.
4. Pass TypeScript check (`tsc -b`) and `npm run build`.

## Phased Execution Strategy
1. **Phase 0: Survey & Discovery**
   - Explorer 1: Investigate React side (`HistoriaClinicaSuite.tsx`, `AcheSwiftIframe.tsx`, layout, styling, and how iframe is embedded).
   - Explorer 2: Investigate AcheSwift legacy side (`ache-swift-his`, static files/templates, iframe contents, styling, headers/navbars, scroll behavior).
   - Explorer 3 / Spec Miner: Investigate communication channel (postMessage, injected CSS/JS, resize listeners, theme variables, NOM/GEMINI rules).
2. **Phase 1: Architecture & Decomposition (PROJECT.md)**
   - Synthesize survey reports into unified architecture and Feature Inventory.
   - Define Interface Contracts and Milestones.
3. **Phase 2: Milestone Execution & E2E Testing**
   - Subagent dispatch per milestone (Worker -> Reviewers -> Challengers -> Auditor).
   - Opaque-box E2E test verification.
4. **Phase 3: Final Acceptance & Handoff**
   - Clean audit verification.
   - Comprehensive human reporting to Sentinel.
