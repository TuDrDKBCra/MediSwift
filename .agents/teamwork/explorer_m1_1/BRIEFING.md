# BRIEFING — 2026-09-27T23:25:00Z

## Mission
Formulate exact line-by-line strategy for public/ache-swift-his/index.html and shell.css to integrate seamlessly into MediSwift: query parameter embed activation, redundant UI hiding, shell margin/grid reset, internal scrollbar disable, and letter-sheet canvas styling preservation.

## 🔒 My Identity
- Archetype: explorer
- Roles: read-only investigation, analysis, structured reporting
- Working directory: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_m1_1
- Original parent: 8127e275-78e7-46d0-b2a4-c191379aba52 (orchestrator_1)
- Milestone: M1

## 🔒 Key Constraints
- Read-only investigation — do NOT implement directly in codebase
- Preserve GEMINI.md compliance (LetterSheetCanvas styling on #print-area)
- Examine public/ache-swift-his/index.html and public/ache-swift-his/shell.css
- Formulate exact, line-by-line changes

## Current Parent
- Conversation ID: 8127e275-78e7-46d0-b2a4-c191379aba52
- Updated: 2026-09-27T23:25:00Z

## Investigation State
- **Explored paths**:
  - `public/ache-swift-his/index.html` (lines 1-150, 1200-1320, 2075-2260, 2345-2420, 2465-2530)
  - `public/ache-swift-his/shell.css` (lines 1300-1350, 1670-1750, 1815-1860, 2440-2490, 3250-3300)
  - `src/components/clinical/LetterSheetCanvas.tsx` (lines 1-120)
  - `src/components/clinical/AcheSwiftIframe.tsx` (lines 60-113)
  - `scripts/build-ache-mirror.mjs`
- **Key findings**:
  1. Parameter `embedded=1` sent by `AcheSwiftIframe.tsx:106` fails check `get('embed') === '1'` at `index.html:94` and `index.html:2474`. Both must accept `embed=1 || embedded=1`.
  2. Redundant elements `.as-clinical-quick-nav`, `.tools-rail-open`, `.prefill-banner`, `.readonly-banner`, `.his-patient-bar`, `.doc-sidebar` must be suppressed with `display: none !important; visibility: hidden !important; pointer-events: none !important;`.
  3. `.app-shell` imposes `margin: 0 0 0 220px` and `grid-template-columns: minmax(0, 1fr) 288px` via `shell.css:1684`. Must reset to `display: block !important; margin: 0 !important; width: 100% !important; max-width: 100% !important; height: auto !important; max-height: none !important; grid-template-columns: 1fr !important;`.
  4. Scrollbars: `shell.css:1679` locks `body.app-view-documento` to `100dvh; overflow: hidden;` and `shell.css:1824` locks `.app-main` to `height: 100%; overflow-y: auto;`. Additionally, `updateAppViewportHeight()` sets inline `shell.style.height = h + 'px'`. Must early-return on `isEmbedHc()` and enforce `overflow: hidden !important; height: auto !important;` on `html/body`, and `overflow: visible !important; height: auto !important;` on `.app-main`.
  5. Letter sheet: `#print-area` must be preserved and styled proportionally to 8.5in x 11in standard carta (max-width: 816px, min-height: 1056px, centered, clean shadow, crisp border, background #ffffff) conforming to GEMINI.md Rule 1.
- **Unexplored areas**: None within the scope of public/ache-swift-his HTML/CSS strategy.

## Key Decisions Made
- Formulate defense-in-depth: place comprehensive rules in both `public/ache-swift-his/index.html` (`<style>` in head) and `public/ache-swift-his/shell.css` (appended block for cascade dominance), and JS guards in `updateAppViewportHeight()` and `isEmbedHc()`.
- Standardize paper dimensions to 816px (proportional 8.5in letter) with responsive fluid scaling under 860px.

## Artifact Index
- `DISPATCH.md` — incoming task instruction record
- `BRIEFING.md` — persistent working memory
- `progress.md` — execution log and liveness heartbeat
- `handoff.md` — concrete 5-component handoff strategy report
