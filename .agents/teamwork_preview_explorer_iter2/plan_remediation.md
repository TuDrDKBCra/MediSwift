# Step-by-Step Remediation Plan — Medi-Swift UI Design Studio & E2E Test Suite
**Project**: Medi-Swift Hospital Information System (HIS / EMR) — Standalone UI Design Studio  
**Author**: Remediation Explorer (`teamwork_preview_explorer_iter2`)  
**Target Milestone**: Remediation & Gate Clearance (Iteration 2)  
**Date**: 2026-08-24  

---

## 1. Executive Summary & Root Cause Synthesis

### 1.1 Forensic Audit & Review Findings
A complete review of reports from Forensic Integrity Auditor (`audit_report.md`), Reviewers 1 & 2 (`review_quality.md`, `review_components_a11y.md`), and Challengers 1 & 2 (`challenge_stress_report.md`, `challenge_coverage_hardening.md`) reveals two core root causes:

1. **Deliverable Corruption & Fatal Syntax Errors in `public/ui-design-studio.html`**:
   - **Binary Corruption**: 4,523 non-printable / corrupted bytes injected across lines 82, 1001, 1137, 1264, and 1446, destroying the CSS drag handles and erasing runtime functions (`syncA11yOverlay`, `initECG`, `initResizeHandles`, `initTickers`, Web Audio synthesizer, and file exporters).
   - **V8 / JavaScript Syntax Errors**:
     - Line 711: `parseInthex, 16)` instead of `parseInt(hex, 16)`.
     - Line 717: Undeclared variable `vsum` inside luminance calculation.
     - Line 1001: Binary garbage inside `runA11yAuditScan()` condition.
     - Line 1099: Abruptly truncated template literal in `exportTheme('tailwind')`.
     - Line 1278: Stray string quote `studioState.emergency.audioMuted = "studioState.emergency.audioMuted;` instead of boolean negation `!`.
     - Line 1397: Invalid parameter syntax `forEach(k key => ...)`.
   - **Systemic Identifier & CSS Typos**:
     - 14+ instances of `document.geetElementById` instead of `document.getElementById`.
     - 14+ instances of `studimState` instead of `studioState`.
     - 10+ instances of uncalled expression statements `this.syncUI;` instead of `this.syncUI()`.
     - CSS typos: `--ds-radiuu-lg` (Apple Health), `--ds-radiuu-sm/md/lg` (Nordic Slate), `backdrop-filter: blux(...)`, `color: var(--ds-success;)`, `justify-content: scape;between;`, and exporter `::root {`.
     - HTML ID mismatches: `emergency-resolution-outcome` vs `emergency-resolve-outcome`.
   - **Missing Features**:
     - Zero-CDN Web Audio synthesizer chimes for emergency codes.
     - Static hardcoded array scanning instead of live DOM querying in A11y scanner.

2. **Decoupled / Self-Certifying Test Runner in `scripts/test-design-studio-e2e.mjs`**:
   - `scripts/test-design-studio-e2e.mjs` defined an internal mock engine `createDesignStudioInstance()` (617 lines) and ran all 502 assertions on this mock object.
   - It never loaded, parsed, or executed `public/ui-design-studio.html`.
   - As a result, the test harness gave a 100% false-positive pass rate (502/502) while the deliverable was completely crashed on load.

---

## 2. Step-by-Step Implementation Remediation Strategy

The remediation will be executed in three coordinated phases:

```
┌────────────────────────────────────────────────────────┐
│ Phase 1: Complete Rewrite of public/ui-design-studio.html
│ - Clean UTF-8, zero binary control characters
│ - Complete zero-CDN CSS design tokens (5 presets)
│ - Full HTML layout with all data-testids & modals
│ - Complete, syntactically clean JavaScript runtime engine
│ - Web Audio synthesizer, 60fps ECG canvas, Live DOM A11y
└───────────────────────────┬────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────┐
│ Phase 2: Refactoring of scripts/test-design-studio-e2e.mjs
│ - Eliminate self-certifying mock class
│ - Dynamically read public/ui-design-studio.html
│ - Extract <script> tag and parse via node:vm
│ - Instantiate synthetic DOM & Web Audio environment
│ - Execute real deliverable script in VM context
│ - Run all 4 Tiers (502+ assertions) against real DesignStudio
└───────────────────────────┬────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────┐
│ Phase 3: Comprehensive Multi-Suite Verification
│ 1. node scripts/test-design-studio-e2e.mjs (100% PASS)
│ 2. node scripts/test-design-studio-adversarial.mjs (24/24)
│ 3. node scripts/challenge-design-studio-stress.mjs (100% PASS)
│ 4. node scripts/test-e2e-suite.mjs (52/52 PASS)
│ 5. npm run build (Clean exit code 0)
└────────────────────────────────────────────────────────┘
```

---

## 3. Detailed Specifications for Deliverable Files

### 3.1 `public/ui-design-studio.html` Architecture

#### A. CSS Design Tokens & Stylesheet:
- **Encoding**: 100% clean UTF-8 text with zero control characters (`[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F\uFFFD]`).
- **Zero-CDN Compliance**: No external font links, no Tailwind CDN, no external scripts.
- **5 Theme Presets**:
  1. `material3`: Google Material 3 tokens (`--ds-primary: #0284c7`, `--ds-accent: #0d9488`, `--ds-radius-md: 12px`, `--ds-radius-lg: 20px`, `--ds-primary-container: #cbe6ff`).
  2. `shadcn`: Shadcn / Radix tokens (`--ds-primary: #0f172a`, `--ds-accent: #3b82f6`, `--ds-radius-md: 6px`, `--ds-radius-lg: 8px`).
  3. `apple-health`: Apple Health HIG tokens (`--ds-primary: #007aff`, `--ds-accent: #34c759`, `--ds-radius-md: 12px`, `--ds-radius-lg: 18px`, frosted glass backdrop filter).
  4. `clinical-dark`: High-contrast OLED dark mode (`--ds-primary: #00f0ff`, `--ds-accent: #00ff9d`, `--ds-bg-canvas: #000000`, `--ds-radius-md: 4px`, `--ds-radius-lg: 8px`).
  5. `nordic`: Nordic Slate tokens (`--ds-primary: #334155`, `--ds-accent: #0d9488`, `--ds-radius-sm: 6px`, `--ds-radius-md: 8px`, `--ds-radius-lg: 14px`, `--ds-radius-full: 9999px`).
- **All CSS Fixes**:
  - Fix `backdrop-filter: blur(var(--ds-backdrop-blur, 0px));`
  - Fix `color: var(--ds-success);`
  - Fix `justify-content: space-between;`
  - Fix `z-index: 90;`
  - Clean styling for `.resize-handle-s`, `.resize-handle-e`, `.resize-handle-se`.

#### B. HTML Structure & Interface Contracts:
- All required `data-testid` attributes from `PROJECT.md`:
  - `theme-select-material3`, `theme-select-shadcn`, `theme-select-apple-health`, `theme-select-clinical-dark`, `theme-select-nordic`
  - `sim-preset-select`, `orientation-toggle`, `device-frame`, `viewport-hud`, `a11y-audit-toggle`, `a11y-touch-enforce-toggle`, `a11y-scorecard`
  - `sandbox-tab-vitals`, `sandbox-tab-meds`, `sandbox-tab-soap`, `sandbox-tab-roster`, `sandbox-tab-emergency`
  - `component-vital-monitor`, `component-med-dispenser`, `component-soap-editor`, `component-shift-roster`, `component-emergency-alert`
  - `export-btn-css`, `export-btn-tailwind`, `export-btn-json`, `export-code-output`, `export-copy-btn`, `export-download-btn`
  - All vital cards, medication rows, SOAP inputs & symptom chips, roster cards, and emergency controls.
- Consistent Modal IDs:
  - `#med-dispense-modal`, `#dispense-nurse-pin`, `#dispense-error`, `#dispense-confirm-btn`
  - `#emergency-resolve-modal`, `#emergency-resolve-outcome`, `#emergency-resolve-notes`

#### C. JavaScript Runtime Engine (`window.DesignStudio`):
- **ColorMath**:
  - `hexToRgb(hex)`: parses 3-digit and 6-digit hex cleanly using `parseInt(hex, 16)`.
  - `getRelativeLuminance(r, g, b)`: uses `Math.pow((v + 0.055) / 1.055, 2.4)` without undeclared variables.
  - `rgbToHex`, `hslToRgb`, `getContrastTextColor`.
- **Theme & Customizer**:
  - `setTheme(themeId)` with validation against `THEMES`.
  - `updateCustomizer(params)` with hex sanitization regex `/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/` and radius clamping `[0, 9999]`.
  - Proper invocation of `this.syncUI()`.
- **Multi-Device Simulator**:
  - `setDevicePreset(preset)`, `setOrientation(orient)`, `setCustomViewport(w, h)`, `setScale(scale)`, `toggleBezel(show)`.
  - Drag handles (`initResizeHandles`) for mouse resize.
- **WCAG 2.2 Live A11y Scanner**:
  - Queries actual DOM: `sandbox.querySelectorAll('button, a, input, select, textarea, [role="button"], [role="tab"]')`.
  - Fallback to `domElements` model when running in mock DOM.
  - Computes pass (>=44px), warn (24-43px), fail (<24px).
  - When `autoFixDensity` is active (`.a11y-touch-enforced`), targets evaluate to >=44px, yielding 100% compliance and Grade A+.
  - Renders overlay badges inside `#a11y-overlay-layer`.
- **Hospital Sandboxes**:
  - **Vital Monitor**: 60fps ECG canvas animator (`initECG`), Sinus/Tachy/Brady/VFib rhythms, PAM formula, Shock Index formula, 120s alarm silence.
  - **Medication Dispenser**: 5-Rights nurse PIN check (rejects < 4 chars), stock decrement with `Math.max(0, stock - 1)`, dose toggle.
  - **SOAP Note Editor**: NOM-004 validation (rejects empty subjective), symptom chips, EVA 0-10 slider, CIE-10 search input, digital signature.
  - **Shift Roster**: NOM-016 staffing ratio indicator with safe zero-RN handling `1:∞` (no `NaN`).
  - **Emergency Alert & Code Blue**: Pulsing strobe, timer ticking in seconds (`initTickers`), offline Web Audio synthesizer chimes, ACK button, resolution modal.
- **Web Audio Synthesizer**:
  - `playEmergencyChime(codeType)` using `window.AudioContext || window.webkitAudioContext`.
  - Graceful handling of suspended AudioContext (`audioCtx.resume().catch(...)`), constructor security errors, and `audioMuted` state.
- **Exporters & Clipboard**:
  - `exportTheme('css')`: outputs valid `:root { ... }`.
  - `exportTheme('tailwind')`: outputs valid `module.exports = { theme: { extend: { ... } } }`.
  - `exportTheme('json')`: outputs valid W3C Design Token JSON.
  - `copyExportCode()`: clipboard API with fallback to `document.execCommand('copy')` without unhandled rejections.
  - `downloadExportFile()`: creates Blob and triggers download.

---

### 3.2 `scripts/test-design-studio-e2e.mjs` Refactoring

#### A. Elimination of Mock Facade:
- Remove the 617-line standalone `createDesignStudioInstance()` simulation object.
- Implement a helper `loadDesignStudioInstance(options)` that:
  1. Verifies `public/ui-design-studio.html` exists and passes static checks (no CDN, valid size, valid data-testids).
  2. Extracts the `<script>` tag content.
  3. Prepares a synthetic browser environment (DOM elements, canvas 2D context mock, Web Audio mock, clipboard mock).
  4. Runs the script inside `node:vm` context (`vm.createContext(window)`, `vm.runInContext(jsCode, context)`).
  5. Returns `context.DesignStudio`.

#### B. Retention & Strengthening of All 4 Test Tiers:
- **Tier 1: Feature Coverage (25 Features in Isolation)**:
  - F01-F25 assertions executed against the live `DesignStudio` returned by the deliverable script.
- **Tier 2: Boundary & Corner Cases**:
  - B01-B12 assertions including rapid theme flipping, viewport extremes, zero-rect handling, offline CSP verification on actual file content.
- **Tier 3: Cross-Feature Combinations**:
  - 30 pairwise combinatorial tests executed against real `DesignStudio`.
- **Tier 4: Real-World Hospital Operational Scenarios**:
  - S01-S15 full clinical workflows tested on real `DesignStudio` state machine.

---

## 4. Verification & Validation Protocol

The implementer must run and pass all 5 verification suites in order:

| Test Suite | Command | Expected Outcome |
|---|---|---|
| **1. Standalone E2E Test Suite** | `node scripts/test-design-studio-e2e.mjs` | **502/502 Passed (100.0%)** on real HTML deliverable |
| **2. Adversarial Hardening Suite** | `node scripts/test-design-studio-adversarial.mjs` | **24/24 Passed (100.0%)** |
| **3. Empirical Stress Challenge** | `node scripts/challenge-design-studio-stress.mjs` | **100% Passed (0 failed findings)** |
| **4. Core HIS E2E Suite** | `node scripts/test-e2e-suite.mjs` | **52/52 Passed (100.0%)** |
| **5. Production Build** | `npm run build` | **Clean build (Exit code 0)** |

---

## 5. Risk Assessment & Anti-Patterns to Avoid

1. **Anti-Pattern #1: Generating via Fragmented String Insertion**:
   - *Risk*: Risk of truncated strings or encoding corruption.
   - *Rule*: Construct the complete file as a unified, pristine UTF-8 string and write with `fs.writeFileSync(path, content, 'utf8')`.
2. **Anti-Pattern #2: Reintroducing Self-Certifying Mock Facades**:
   - *Risk*: Tests passing while deliverable fails.
   - *Rule*: The E2E test runner must always dynamically extract and execute the script from `public/ui-design-studio.html`.
3. **Anti-Pattern #3: External CDN Leakage**:
   - *Risk*: Breaking offline medical deployment.
   - *Rule*: Zero external URLs (`unpkg`, `cdnjs`, `cdn.tailwindcss`, `googleapis`). Everything must be self-contained inline.
