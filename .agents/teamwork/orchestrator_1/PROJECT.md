# Project: AcheSwift Iframe Integration & UI Optimization

## Architecture
- **Host Application (React Shell)**:
  - `HistoriaClinicaSuite.tsx`: Master clinical container, provides outer layout, header, patient banner, and `ClinicalSectionNavRail`.
  - `AcheSwiftIframe.tsx`: React wrapper embedding the legacy AcheSwift application with same-origin IPC bridge, dynamic content height observer, and defense-in-depth style injection.
- **Embedded Application (AcheSwift HIS Clone)**:
  - `public/ache-swift-his/index.html` & `public/ache-swift-his/shell.css`: Dedicated integration clone of AcheSwift HIS, providing the NOM-004 clinical history form inside `#print-area`.
- **Data Flow & IPC**:
  - React -> Iframe: URL query parameters (`embed=1`, `folio`, `nombre`) and `postMessage` (`MEDISWIFT_PATIENT_UPDATED`, `ACHE_SWIFT_SET_DOC_TIPO`, `ACHE_SWIFT_PRINT`).
  - Iframe -> React: `postMessage` (`ACHE_SWIFT_DATA_SAVED`, `ACHE_SWIFT_HEIGHT_SYNC`).
  - Same-origin DOM access: React observes `#print-area` via `ResizeObserver` to adjust iframe height seamlessly.
- **Scroll Architecture**:
  - Single scroll container: React's `<main ref={mainScrollRef} className="overflow-y-auto">`.
  - Iframe internal scrollbar disabled in embedded mode (`overflow: hidden !important; height: auto !important;`).
  - Iframe dynamically expands vertically to match document height, completely eliminating nested scrollbars and scroll traps.

## Feature Inventory
| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | Query Param Embed Activation | Support both `embed=1` and `embedded=1` in `index.html` and update `AcheSwiftIframe.tsx` | M1 | survey |
| 2 | Legacy Redundancy Suppression | Hide `#his_patient_bar`, `#btn_rail_reopen`, `#doc_context_bar`, `.as-clinical-quick-nav`, `#doc_sidebar`, `#tools_rail_open`, banners | M1 | survey |
| 3 | Shell Grid & Margin Reset | Reset `.app-shell` margin-left and grid template columns to 1fr to remove 508px wasted dead space | M1 | survey |
| 4 | Seamless Iframe Auto-Height | Implement `ResizeObserver` in `AcheSwiftIframe.tsx` to expand iframe dynamically to `#print-area` height | M2 | survey |
| 5 | Single Scrollbar Enforcement | Remove `h-[1200px]` fixed height in `HistoriaClinicaSuite.tsx` and disable iframe inner scrollbar | M2 | survey |
| 6 | Theme & Background Blending | Set iframe background to transparent/blended so it matches MediSwift light/dark themes | M2 | survey |
| 7 | Section Nav Rail Scrolling Bridge | Enable `ClinicalSectionNavRail` clicks to scroll matching section in iframe document into view | M3 | survey |
| 8 | Responsive Fluidity Across Breakpoints | Ensure 100% width and fluid layout without overflow on desktop, tablet, and mobile | M3 | survey |
| 9 | E2E Opaque-Box Test Suite | Automated test suite validating single scrollbar, absence of redundant UI, responsiveness, and build stability | M4 (E2E Track) | survey |
| 10 | Final E2E Pass & Adversarial Hardening | Pass 100% of E2E tests, execute challenger stress tests, and pass forensic integrity audit | M5 | survey |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | AcheSwift Iframe & React UI Seamless Integration | `public/ache-swift-his/index.html`, `public/ache-swift-his/shell.css`, `src/components/clinical/AcheSwiftIframe.tsx`, `src/components/clinical/HistoriaClinicaSuite.tsx` (Features 1-8) | none | DONE |
| M2 | E2E Testing, Acceptance & Hardening | Opaque-box E2E test suite, 100% pass verification, Challenger stress testing, Forensic Integrity Audit (Features 9, 10) | M1 | DONE |

## Interface Contracts
### React (`AcheSwiftIframe.tsx`) ↔ Legacy Iframe (`public/ache-swift-his/index.html`)
- **Query Params**:
  - `doc=hc`
  - `embed=1` (and backward-compatible `embedded=1`)
  - `folio=<patient.id>`
  - `nombre=<encodeURIComponent(patient.nombre)>`
- **DOM Access (Same-Origin)**:
  - React attaches `ResizeObserver` to `iframeRef.current.contentDocument.getElementById('print-area')`.
  - On resize, React sets `setIframeHeight(entry.target.scrollHeight || entry.contentRect.height)`.
  - React injects `.embed-hc-reinforce` styles into `contentDocument.head` on load.
- **Section Navigation**:
  - React maps section IDs (`sec-identificacion` -> `as_sec_ficha`, `sec-motivo` -> `as_sec_motivo`, `sec-ef` -> `as_sec_ef`, etc.).
  - React triggers scroll into view on the element inside `iframeRef.current.contentDocument`.

## Code Layout
- `public/ache-swift-his/index.html`: Integration clone entrypoint.
- `public/ache-swift-his/shell.css`: Styling rules for AcheSwift shell and embed mode.
- `src/components/clinical/AcheSwiftIframe.tsx`: React iframe wrapper component.
- `src/components/clinical/HistoriaClinicaSuite.tsx`: React Historia Clínica suite container.
- `scripts/test-e2e-iframe-integration.mjs`: E2E test runner for iframe integration verification.
