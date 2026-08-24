# Implementation Blueprint: Multi-Device Frame Simulator & WCAG 2.2 Accessibility Target Audit Engine

**Document Version**: 1.0.0  
**Target Application**: `public/ui-design-studio.html` (Standalone UI Design Studio)  
**Author**: Explorer 2 (teamwork_preview_explorer_m2_2)  
**Date**: 2026-08-24  
**Project**: Medi-Swift Hospital Information System (HIS / EHR)  
**Authoritative References**: `ORIGINAL_REQUEST.md`, `PROJECT.md`, WCAG 2.2 Recommendation (W3C SC 2.5.8 Target Size Minimum), Apple Human Interface Guidelines (Touch Ergonomics), Google Material 3 Accessibility Standards, NOM-004-SSA3-2012 / NOM-016-SSA3-2012 Clinical Standards.

---

## 1. Executive Summary & Architectural Scope

This blueprint defines the end-to-end technical implementation strategy for two mission-critical pillars of the **Medi-Swift UI Design Studio (`public/ui-design-studio.html`)**:

1. **The Multi-Device Frame Simulator**: An interactive hardware emulation workspace that renders clinical hospital workflows inside realistic device frames (macOS Desktop Chrome, iPad Tablet, iPhone Mobile with Dynamic Island/Notch), offering 7 viewport presets, 1-click orientation toggling (Portrait/Landscape), custom East/South/SE drag-to-resize handles with live pixel dimension HUD, and canvas zoom scaling (50%, 75%, 100%, 125%, Auto Fit-to-Window).
2. **The WCAG 2.2 Touch-Target Accessibility Audit Engine**: A real-time DOM crawler and visual annotation layer that scans all interactive clinical elements against WCAG 2.2 Success Criterion 2.5.8 (Target Size Minimum >= 24x24px) and touch-screen accessibility standards (>= 44x44px), displaying exact pixel dimension badges (Pass >= 44px, Warn 24-43px, Fail < 24px), a real-time Scorecard HUD (Pass/Warn/Fail counts, percentage, letter grade), an Interactive Violations Inspector, and an instant **1-click Auto-Fix Touch Density Toggle** (`.a11y-touch-enforced`) that expands hitboxes to 100% compliance.

---

## 2. Multi-Device Frame Simulator Architecture

```
+----------------------------------------------------------------------------------------------------+
| STUDIO WORKSPACE CANVAS (#studio-canvas-container)                                                 |
|                                                                                                    |
|  [ Preset Dropdown ] [ 📱 Mobile ] [ 📟 Tablet ] [ 💻 Desktop ] [ 🔄 Rotate ] [ 🔍 Zoom: Fit ] [ 🔲 Bezel ]  |
|                                                                                                    |
|  +----------------------------------------------------------------------------------------------+  |
|  | CSS Zoom Scaler Wrapper: transform: scale(var(--studio-zoom)); origin: top center             |  |
|  |                                                                                              |  |
|  |  +----------------------------------------------------------------------------------------+  |  |
|  |  | Device Frame Shell: data-testid="device-frame" (class: frame-mobile / tablet / desktop)  |  |  |
|  |  |                                                                                        |  |  |
|  |  |  +-- Hardware Chrome Bar (Mac Traffic Lights / Dynamic Island / Tablet Camera) -------+  |  |  |
|  |  |  |                                                                                    |  |  |
|  |  |  +-- Viewport Screen Container (Overflow auto, Container Queries, Sandboxed Content) --+  |  |  |
|  |  |  |                                                                                    |  |  |
|  |  |  |  [ Active Clinical Component Sandbox: Vitals / Meds / SOAP / Roster / Emergency ]  |  |  |
|  |  |  |                                                                                    |  |  |
|  |  |  +-- WCAG 2.2 Live Visual Overlay Layer (#a11y-overlay-layer, pointer-events: none) -+  |  |  |
|  |  |  |                                                                                    |  |  |
|  |  |  +-- Bottom Hardware Chrome (iPhone Home Indicator Bar / Safe Area Margin) -----------+  |  |  |
|  |  +----------------------------------------------------------------------------------------+  |  |
|  |  |                                                                                        |  |  |
|  |  |  [ East Handle ] (Right)    [ South Handle ] (Bottom)    [ South-East Handle ] (Corner)|  |  |
|  |  +----------------------------------------------------------------------------------------+  |  |
|  +----------------------------------------------------------------------------------------------+  |
|                                                                                                    |
|  [ Live Dimension HUD Floating Pill: "375 × 812 px · Mobile (Portrait 9:19.5)" ]                  |
+----------------------------------------------------------------------------------------------------+
```

### 2.1 Viewport Presets & Aspect Ratio Geometry Matrix

The simulator maintains a strictly validated registry of device dimensions:

| Preset Key | Display Label | Width (W) | Height (H) | Aspect Ratio | Target Clinical Environment | Frame Decorator Type |
|---|---|---|---|---|---|---|
| `desktop` | Desktop HD | 1440px | 900px | 16:10 | Physician Workstation / Hospital PC | macOS Safari Window Chrome |
| `desktop-wide`| Desktop Full HD | 1920px | 1080px | 16:9 | Nurse Central Station Telemetry Wall | Clean Minimal Browser Bar |
| `tablet` | Tablet (iPad) | 768px | 1024px | 3:4 | Apple iPad 10.2" / Bedside Medical Tablet | Rounded Tablet Bezel + Camera Dot |
| `tablet-landscape`| Tablet Landscape | 1024px | 768px | 4:3 | Medical Mobile Cart / Ultrasound Tablet | Horizontal Tablet Bezel |
| `mobile` | Mobile (iPhone) | 375px | 812px | 9:19.5 | iPhone X/12/13/14/15 Standard | Dynamic Island / Notch + Home Bar |
| `mobile-large`| Mobile Plus/Max | 414px | 896px | 9:19.5 | iPhone 11 Pro Max / Pixel 7 Large Phone | Mobile Notch + Home Bar |
| `fluid` | Fluid Responsive | 100% | 100% | Unconstrained | Unbounded Flexible Browser Testing | Naked Edge-to-Edge Container |

### 2.2 Viewport Orientation Engine
- **Method**: `window.DesignStudio.setOrientation('portrait' | 'landscape')` or `data-testid="orientation-toggle"`.
- **Behavior**:
  - Swaps width and height for fixed presets (`[w, h] = [h, w]`).
  - Evaluates current orientation: if width > height, set to 'landscape'; otherwise 'portrait'.
  - When preset is `fluid`, the orientation button is rendered disabled with `opacity: 0.5; pointer-events: none;`.
- **CSS Transition**: Smooth 0.35s cubic-bezier transition on width and height.

### 2.3 Hardware Bezels & Safe Areas Specification

1. **Mobile Bezel (`data-testid="frame-mobile"`)**:
   - Outer shell: 12px dark graphite bezel with `border-radius: 44px` and drop shadow `0 25px 50px -12px rgba(0,0,0,0.45)`.
   - Top Dynamic Island / Notch: Centered pill (120x28px) with front camera lens (reflective gradient) and speaker ear piece.
   - Bottom Home Bar: 134x5px translucent white pill centered with 8px bottom margin.
   - Safe Area CSS variables: `--safe-area-top: 44px; --safe-area-bottom: 34px;`.

2. **Tablet Bezel (`data-testid="frame-tablet"`)**:
   - Outer shell: 16px uniform dark bezel with `border-radius: 28px`.
   - Front Camera: 8px circular camera dot centered on top bezel.
   - Safe Area CSS variables: `--safe-area-top: 24px; --safe-area-bottom: 16px;`.

3. **Desktop Browser Chrome (`data-testid="frame-desktop"`)**:
   - Window Header Bar: 40px height with macOS traffic lights (Close #FF5F56, Min #FFBD2E, Max #27C93F).
   - Navigation Controls: Back (<), Forward (>), Reload (↻).
   - URL Address Bar: SSL padlock (#10B981), `https://mediswift.hospital/urgencias/vitals`, `HTTPS · NOM-024 Secure`.
   - Window Tab: Active tab labeled `MediSwift HIS · Design Studio` with favicon.

4. **Naked Mode**: Minimal 1px border when bezel is toggled off or in fluid mode.

### 2.4 Custom Drag-to-Resize Viewport Engine

- **Handles**:
  - `data-testid="resize-handle-e"`: East edge (Width resize, `cursor: ew-resize`)
  - `data-testid="resize-handle-s"`: South edge (Height resize, `cursor: ns-resize`)
  - `data-testid="resize-handle-se"`: South-East corner (Dual width/height resize, `cursor: nwse-resize`)
- **Event Lifecycle & Zoom Scale Normalization**:
  - Pointer capture attached on `pointerdown`.
  - Delta coordinates normalized by active zoom scale: `deltaX = (moveEvent.clientX - startX) / currentScale`.
  - Clamping: 320px <= width <= 2560px, 400px <= height <= 1800px.
  - Floating Dimension HUD tooltip updates in real-time.
  - On `pointerup`, preset is set to 'custom', state persisted, and WCAG audit recalculated.

### 2.5 Canvas Zoom & Auto Fit-to-Window Scaling Engine

- **Zoom Presets**: 50% (0.5), 75% (0.75), 100% (1.0), 125% (1.25), and Auto Fit-to-Window (`'fit'`).
- **Fit-to-Window Formula**:
  `scale = Math.min((canvasContainerWidth - 64) / deviceWidth, (canvasContainerHeight - 64) / deviceHeight, 1.0)` clamped between 0.25 and 1.5.
- **CSS Transformation**: Applied via `transform: scale(var(--studio-scale)); transform-origin: top center;`.
- **ResizeObserver**: Automatically recalculates fit scale on window resize.

---

## 3. WCAG 2.2 Touch-Target Accessibility Audit Engine

### 3.1 Evaluation Standards & Compliance Tiers Matrix

| Status Tier | Compliance Standard | Exact Thresholds | Visual Overlay Style | Pixel Badge Notation |
|---|---|---|---|---|
| **Pass** (Green) | Apple HIG / Material 3 / WCAG AAA Touch Target | W >= 44px AND H >= 44px | Solid emerald border (#10B981, 2px) + soft glow | `✓ {W}×{H}px` |
| **Warning** (Amber) | WCAG 2.2 SC 2.5.8 Level AA (Target Size Minimum) | W >= 24px AND H >= 24px, but < 44px in 1 axis | Dashed amber border (#F59E0B, 2px) | `⚠ {W}×{H}px` |
| **Failure** (Crimson) | Sub-Minimum (Violates WCAG 2.2 Level AA) | W < 24px OR H < 24px | Solid crimson border (#EF4444, 2px) + pulse | `✗ {W}×{H}px` |

### 3.2 DOM Target Crawler Algorithm

- Scans sandbox subtree for all interactive targets:
  `button`, `input:not([type="hidden"])`, `select`, `textarea`, `a[href]`, `summary`, `[role="button"]`, `[role="tab"]`, `[role="checkbox"]`, `[role="radio"]`, `[role="switch"]`, `[role="menuitem"]`, `[role="option"]`, `[role="combobox"]`, `.btn`, `.chip`, `.badge-interactive`, `.tab-item`, `.close-btn`, `.vital-toggle`, `.roster-assign-btn`.
- Filters out hidden elements (`display: none`, `visibility: hidden`, `opacity: 0`, or zero width/height).
- Normalizes bounding rects with zoom scale and container scroll offsets.

### 3.3 Visual Overlay Layer & Exact Pixel Badges

- Rendered inside absolute-positioned `#a11y-overlay-layer` (`pointer-events: none` on canvas, clickable on individual badge bounding boxes).
- Badges display exact pixel measurements: `✓ 120×48px`, `⚠ 32×32px`, `✗ 18×18px`.
- Clicking a bounding box opens the Violations Inspector and focuses the element.

### 3.4 Real-Time Scorecard HUD (`data-testid="a11y-scorecard"`)

- **Total Scanned Count**: `data-testid="a11y-total-count"`
- **Passed Targets**: `data-testid="a11y-pass-count"` (count and percentage)
- **Warning Targets**: `data-testid="a11y-warn-count"` (count and percentage)
- **Failing Targets**: `data-testid="a11y-fail-count"` (count and percentage)
- **Health Grade Badge**: `data-testid="a11y-grade-badge"` (A+, A, B, C, F)
- **Violations Drawer**: `data-testid="a11y-violations-drawer"`

### 3.5 Auto-Fix Touch Density Engine (`.a11y-touch-enforced`)

- Toggle: `data-testid="a11y-autofix-toggle"` / `data-testid="a11y-touch-enforce-toggle"`.
- Injects CSS class `.a11y-touch-enforced` onto sandbox root.
- Enforces `min-width: 44px !important; min-height: 44px !important;` on interactive controls.
- Uses `::after` pseudo-elements on compact icon buttons to expand effective touch hit areas to 44x44px without visually distorting tight clinical UI layouts.
- Live scan immediately transitions all badges to Green (Grade A+ 100% pass).

---

## 4. Complete `window.DesignStudio` JavaScript API Contract

```typescript
interface DesignStudioAPI {
  // Device Frame Simulator
  setDevice: (preset: 'desktop' | 'desktop-wide' | 'tablet' | 'tablet-landscape' | 'mobile' | 'mobile-large' | 'fluid' | 'responsive') => void;
  setDevicePreset: (preset: 'desktop' | 'desktop-wide' | 'tablet' | 'tablet-landscape' | 'mobile' | 'mobile-large' | 'fluid' | 'responsive') => void;
  getDevice: () => string;
  setOrientation: (orientation: 'portrait' | 'landscape') => void;
  getOrientation: () => string;
  setCustomViewport: (width: number, height: number) => void;
  getViewportDimensions: () => { width: number; height: number };
  setScale: (scale: number | 'fit') => void;
  getScale: () => number;
  toggleBezel: (show?: boolean) => boolean;

  // WCAG 2.2 Accessibility Target Audit Engine
  toggleA11yAudit: (enable?: boolean) => boolean;
  isA11yAuditActive: () => boolean;
  toggleTouchEnforce: (enable?: boolean) => boolean;
  toggleAutoFixDensity: (enable?: boolean) => boolean;
  isAutoFixDensityActive: () => boolean;
  runA11yAuditScan: () => A11yAuditReport;
  getA11yScorecard: () => A11yScorecardSummary;
  getA11yAuditReport: () => A11yAuditReport;
}

interface A11yScorecardSummary {
  total: number;
  pass: number;
  warn: number;
  fail: number;
  score: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'F';
}

interface A11yAuditReport extends A11yScorecardSummary {
  timestamp: string;
  autoFixActive: boolean;
  elements: Array<{
    index: number;
    selector: string;
    tagName: string;
    textSnippet: string;
    width: number;
    height: number;
    top: number;
    left: number;
    status: 'pass' | 'warn' | 'fail';
  }>;
}
```

---

## 5. Standardized DOM `data-testid` Selectors Schema

| Module / Component | Data-TestId Selector | Purpose / Role |
|---|---|---|
| **Simulator Presets** | `sim-preset-select` | Viewport preset dropdown selector |
| | `sim-preset-desktop` | Desktop 1440x900 button |
| | `sim-preset-tablet` | Tablet 768x1024 button |
| | `sim-preset-mobile` | Mobile 375x812 button |
| | `orientation-toggle` / `sim-orientation-toggle` | Landscape / Portrait toggle button |
| | `sim-scale-select` | Zoom scale dropdown (50%, 75%, 100%, Fit) |
| | `sim-toggle-bezel` | Toggle hardware bezel frames on/off |
| | `sim-viewport-canvas` | Main canvas area containing viewport |
| | `device-frame` / `sim-viewport-frame` | The active hardware frame element |
| | `frame-mobile` | Mobile hardware frame |
| | `frame-tablet` | Tablet hardware frame |
| | `frame-desktop` | Desktop macOS browser chrome |
| | `viewport-hud` / `sim-dimension-hud` | Real-time width × height HUD pill |
| | `resize-handle-e` | East (horizontal) resize handle |
| | `resize-handle-s` | South (vertical) resize handle |
| | `resize-handle-se` | South-East (diagonal) resize handle |
| **WCAG 2.2 A11y Audit** | `a11y-audit-toggle` | Interactive toggle for WCAG 2.2 audit overlay |
| | `a11y-touch-enforce-toggle` / `a11y-autofix-toggle` | Auto-Fix Touch Target Density toggle switch |
| | `a11y-scorecard` | Audit summary scorecard card |
| | `a11y-total-count` | Total interactive elements count badge |
| | `a11y-pass-count` | Passed targets (>=44x44px) count badge |
| | `a11y-warn-count` | Warning targets (24-43px) count badge |
| | `a11y-fail-count` | Failing targets (<24px) count badge |
| | `a11y-grade-badge` | Computed letter grade badge (A+, A, B, etc.) |
| | `a11y-violations-drawer` | Drawer listing elements needing attention |

---

## 6. Edge Cases, Performance & Fault Tolerance Matrix

1. **Pointer Capture & Zoom Normalization**: Pointer coordinates during drag are normalized by `zoomScale`, preventing cursor slippage or detachment.
2. **Strict Clamping**: Viewport width clamped to [320px, 2560px], height clamped to [400px, 1800px].
3. **Hidden Element Skip**: Filter out inactive tabs, closed modals, and zero-sized elements from audit metrics to prevent false failures.
4. **Layout Thrashing Prevention**: Audit recalculations during active dragging are debounced using `requestAnimationFrame`.
5. **Offline & CSP Resilience**: Zero CDN dependencies, 100% self-contained inline SVG and pure CSS icons.
6. **Auto-Fix Hitbox Expansion**: Small icon buttons expand hitboxes via transparent `::after` pseudo-elements to maintain dense visual styling while satisfying 44x44px touch targets.

---

## 7. Synthesis & Verification Strategy

This blueprint delivers a fully specified, robust architecture ready for Milestone 2 & 3 implementation in `public/ui-design-studio.html` and verified by `scripts/test-design-studio-e2e.mjs`.
