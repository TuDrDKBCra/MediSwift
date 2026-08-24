# Specification: 5 Curated UI Design Systems & Live Theme Customizer / Exporter for Medi-Swift Design Studio

**Document Version**: 2.0.0  
**Target Application**: `public/ui-design-studio.html` (Standalone Live UI Design Studio)  
**Author**: Specification Miner Subagent (Survey 2)  
**Date**: 2026-08-24  
**Project**: Medi-Swift Hospital Information System (HIS / EMR)

---

## 1. Executive Summary & Architecture Overview

### 1.1 Objective
The Medi-Swift UI Design Studio (`public/ui-design-studio.html`) is a self-contained, interactive web application deployed on Firebase Hosting and runnable locally in any modern browser. It empowers clinical directors, UX engineers, and hospital administrators to:
1. Instantly test and switch between **5 Curated Healthcare & Enterprise Design Systems** (Google Material 3, Shadcn/Radix UI, Apple Health HIG, High-Contrast Clinical Dark, Nordic Slate).
2. Deeply customize design tokens in real time (Primary & Accent palettes, neutral scale, surface elevation, corner radius, density, typography scale, and clinical monospace font).
3. Live-simulate and test real-world Medi-Swift clinical components (Patient Header, Triage HUD, 7 Clinical Tabs, Prescription Matrix, Alert Dialogs, Form Controls) across Desktop, Tablet, and Mobile viewport frames.
4. Export the customized design system with **1-Click** into 3 standard enterprise formats: **CSS Variables (`:root { ... }`)**, **Tailwind CSS Configuration (`theme.extend`)**, and **W3C Standard JSON Design Tokens**.

### 1.2 Architectural Constraints & Self-Contained Integrity
- **Zero External Build Breakage**: `public/ui-design-studio.html` is completely self-contained with no dependency on React build pipelines, avoiding Vite chunk bloat.
- **Modern Web Standard**: Uses standard HTML5, CSS3 Custom Properties (CSS variables), Tailwind CSS CDN / custom styling engine, and lightweight vanilla JS state management.
- **Accessibility & Compliance**: Fully WCAG 2.2 AA/AAA compliant (contrast ratio >= 4.5:1 for normal text, >= 7:1 for high contrast / dark mode; minimum touch target size >= 44x44px for touchscreens).

---

## 2. Deep Specification of the 5 Curated UI Design Systems

```
+---------------------------------------------------------------------------------------------------+
|                               5 CURATED UI DESIGN SYSTEMS MATRIX                                  |
+-----------------------------------+-----------------------------------+---------------------------+
| Design System                     | Visual Signature                  | Primary Clinical Domain   |
+-----------------------------------+-----------------------------------+---------------------------+
| 1. Google Material 3 (MD3)        | Dynamic tonal palettes, elevation | General HIS, Ambulatory,  |
|                                   | overlays, pill tabs, rounded FAB  | Emergency Triage Desk     |
+-----------------------------------+-----------------------------------+---------------------------+
| 2. Shadcn / Radix UI              | Crisp 1px borders, slate/zinc,    | High-density EMR, Admin,  |
|                                   | rounded-md (6-8px), data-dense    | Pharmacy & Audit Tables   |
+-----------------------------------+-----------------------------------+---------------------------+
| 3. Apple Health HIG               | Vibrant system hues, rounded-2xl, | Patient Vitals HUD, Mobile|
|                                   | activity rings, frosted glass     | Rounds, Telehealth Kiosks |
+-----------------------------------+-----------------------------------+---------------------------+
| 4. High-Contrast Clinical Dark    | True OLED pitch black, neon glows,| ICU, Night Shifts, Trauma |
|                                   | JetBrains Mono HUD telemetry      | Bays, Surgery Rooms       |
+-----------------------------------+-----------------------------------+---------------------------+
| 5. Nordic Slate                   | Muted eucalyptus/slate, airy gaps,| Outpatient Clinic, Family |
|                                   | Scandinavian calm typography      | Medicine, Mental Health   |
+-----------------------------------+-----------------------------------+---------------------------+
```

### 2.1 Design System 1: Google Material 3 (Material You / MD3)

#### A. Design Philosophy
Material 3 represents modern adaptive design featuring expressive tonal color palettes, dynamic surface elevation tints, pill-shaped indicators, and accessible state layers. In Medi-Swift, MD3 provides a familiar, approachable interface for high-tempo hospital environments.

#### B. Complete Token Taxonomy & Color Roles
| Token Name | Hex Code (Light) | Hex Code (Dark) | Role Description |
|---|---|---|---|
| `--md-sys-color-primary` | `#0284c7` (Sky/Blue 600) | `#8ecffc` | Key action color, active tab indicator, primary buttons |
| `--md-sys-color-on-primary` | `#ffffff` | `#00344f` | Text/icon on primary filled elements |
| `--md-sys-color-primary-container` | `#cbe6ff` | `#004b73` | High-emphasis tonal container (e.g. active nav pill, selected chip) |
| `--md-sys-color-on-primary-container`| `#001e30` | `#cbe6ff` | Text/icon inside primary container |
| `--md-sys-color-secondary` | `#50606e` | `#b7c8d9` | Secondary actions, assistive chips, inactive tabs |
| `--md-sys-color-secondary-container`| `#d3e4f5` | `#384856` | Less prominent container backgrounds |
| `--md-sys-color-tertiary` | `#0d9488` (Teal) | `#5eead4` | Clinical accent (normal triage, verified tests) |
| `--md-sys-color-tertiary-container` | `#ccfbf1` | `#0f766e` | Normal triage chips, allergy-free badges |
| `--md-sys-color-error` | `#ba1a1a` | `#ffb4ab` | Critical triage (Rojo), allergy alert, validation error |
| `--md-sys-color-error-container` | `#ffdad6` | `#93000a` | High-priority alert banner background |
| `--md-sys-color-surface` | `#f8f9ff` | `#101418` | Default application background canvas |
| `--md-sys-color-on-surface` | `#191c20` | `#e0e2e8` | High-contrast body text on surface |
| `--md-sys-color-surface-container-lowest`| `#ffffff` | `#0b0f12` | Pure white card background (elevated surface) |
| `--md-sys-color-surface-container-low` | `#f2f3fa` | `#191c20` | Low-elevation cards, table zebra striping |
| `--md-sys-color-surface-container` | `#eceef4` | `#1d2024` | Standard panel surface, modal headers |
| `--md-sys-color-surface-container-high`| `#e6e8ee` | `#272a2f` | Elevated toolbars, floating search bar |
| `--md-sys-color-surface-container-highest`| `#e0e2e8` | `#32353a` | Input field filled background, chip surface |
| `--md-sys-color-outline` | `#72777f` | `#8c9199` | Outlined buttons, unselected borders |
| `--md-sys-color-outline-variant` | `#c2c7cf` | `#42474e` | Subtle dividers, card borders |

#### C. Elevation & Tonal Tint Scale
Material 3 replaces pure drop shadows with a combination of subtle blur shadows and primary color surface tint overlays:
- **Level 0 (Flat)**: `box-shadow: none;`, 0% overlay tint
- **Level 1 (Card/List)**: `box-shadow: 0 1px 3px 1px rgba(0,0,0,0.12), 0 1px 2px 0 rgba(0,0,0,0.24);`, 5% primary tint
- **Level 2 (Hover/Tonal)**: `box-shadow: 0 2px 6px 2px rgba(0,0,0,0.12), 0 1px 2px 0 rgba(0,0,0,0.24);`, 8% primary tint
- **Level 3 (Modal/FAB)**: `box-shadow: 0 4px 8px 3px rgba(0,0,0,0.12), 0 1px 3px 0 rgba(0,0,0,0.24);`, 11% primary tint
- **Level 4 (Nav Drawer)**: `box-shadow: 0 6px 10px 4px rgba(0,0,0,0.12), 0 2px 3px 0 rgba(0,0,0,0.24);`, 12% primary tint
- **Level 5 (Dialog/Alert)**: `box-shadow: 0 8px 14px 5px rgba(0,0,0,0.12), 0 3px 4px 0 rgba(0,0,0,0.24);`, 14% primary tint

#### D. Interactive States & State Layers
- **Hover**: 8% opacity overlay on base color (`background-color: color-mix(in srgb, currentColor 8%, transparent)`)
- **Focus**: 10% opacity overlay + 3px outline (`outline: 3px solid var(--md-sys-color-primary); outline-offset: 2px;`)
- **Pressed / Active**: 10% opacity overlay with expanding circular ripple animation
- **Disabled**: Container 12% opacity, text/icon 38% opacity

#### E. Corner Radius Scale
- `rounded-xs` = `4px` (Filter chips, status tags)
- `rounded-sm` = `8px` (Input fields, small menus)
- `rounded-md` = `12px` (Clinical cards, bed tiles)
- `rounded-lg` = `16px` (Extended FAB, navigation rails)
- `rounded-xl` = `28px` (Modal dialogs, clinical drawers)
- `rounded-full` = `9999px` (Pill tabs, action buttons, badge chips)

#### F. Clinical Component Signatures (MD3)
1. **Patient Header**: Elevated Card (Level 1) with rounded-2xl corners, tonal primary container for Bed Badge (#cbe6ff), tonal error container for Allergies tag (#ffdad6).
2. **Clinical Tabs**: MD3 Segmented Pill Bar with sliding active indicator pill (`background: var(--md-sys-color-primary-container)`, `color: var(--md-sys-color-on-primary-container)`, `border-radius: 9999px`).
3. **Floating Action Button (FAB)**: 56px height, rounded-2xl, background `--md-sys-color-primary-container`, icon + text with Level 3 elevation.

### 2.2 Design System 2: Shadcn / Radix UI

#### A. Design Philosophy
Shadcn/Radix UI represents the pinnacle of modern enterprise SaaS and developer-focused interfaces: ultra-crisp 1px borders, neutral slate/zinc monochromatic foundations, subtle `rounded-md` (6px to 8px) geometry, dense tabular alignments, and keyboard-first accessibility.

#### B. Complete Token Taxonomy (HSL Variables)
| Token Name | Light HSL / Hex | Dark HSL / Hex | Role Description |
|---|---|---|---|
| `--background` | `0 0% 100%` (`#ffffff`) | `222.2 84% 4.9%` (`#020817`) | Base viewport background canvas |
| `--foreground` | `222.2 84% 4.9%` (`#020817`) | `210 40% 98%` (`#f8fafc`) | High-contrast typography |
| `--card` | `0 0% 100%` (`#ffffff`) | `222.2 84% 4.9%` (`#020817`) | Card surface background |
| `--card-foreground` | `222.2 84% 4.9%` (`#020817`) | `210 40% 98%` (`#f8fafc`) | Typography inside cards |
| `--popover` | `0 0% 100%` (`#ffffff`) | `222.2 84% 4.9%` (`#020817`) | Dropdown and modal container |
| `--popover-foreground`| `222.2 84% 4.9%` (`#020817`) | `210 40% 98%` (`#f8fafc`) | Popover typography |
| `--primary` | `221.2 83.2% 53.3%` (`#2563eb`) | `217.2 91.2% 59.8%` (`#3b82f6`) | Primary CTA button background |
| `--primary-foreground`| `210 40% 98%` (`#f8fafc`) | `222.2 47.4% 11.2%` (`#0f172a`) | Primary CTA button text |
| `--secondary` | `210 40% 96.1%` (`#f1f5f9`) | `217.2 32.6% 17.5%` (`#1e293b`) | Secondary button background |
| `--secondary-foreground`| `222.2 47.4% 11.2%` (`#0f172a`) | `210 40% 98%` (`#f8fafc`) | Secondary button text |
| `--muted` | `210 40% 96.1%` (`#f1f5f9`) | `217.2 32.6% 17.5%` (`#1e293b`) | Tab bar track, inactive chip fill |
| `--muted-foreground`| `215.4 16.3% 46.9%` (`#64748b`)| `215 20.2% 65.1%` (`#94a3b8`)| Subtitles, secondary metadata |
| `--accent` | `210 40% 96.1%` (`#f1f5f9`) | `217.2 32.6% 17.5%` (`#1e293b`) | Hover highlight on list rows |
| `--accent-foreground`| `222.2 47.4% 11.2%` (`#0f172a`) | `210 40% 98%` (`#f8fafc`) | Highlighted text |
| `--destructive` | `0 84.2% 60.2%` (`#ef4444`) | `0 62.8% 30.6%` (`#7f1d1d`) | Critical alert, delete action |
| `--destructive-foreground`| `210 40% 98%` (`#f8fafc`) | `210 40% 98%` (`#f8fafc`) | Alert button text |
| `--border` | `214.3 31.8% 91.4%` (`#e2e8f0`)| `217.2 32.6% 17.5%` (`#1e293b`)| Crisp 1px perimeter border |
| `--input` | `214.3 31.8% 91.4%` (`#e2e8f0`)| `217.2 32.6% 17.5%` (`#1e293b`)| Form input border stroke |
| `--ring` | `221.2 83.2% 53.3%` (`#2563eb`) | `224.3 76.3% 48%` (`#60a5fa`) | Focus ring glow outline |
| `--radius` | `0.5rem` (`8px`) | `0.5rem` (`8px`) | Base component border radius |

#### C. Geometry & Stroke
- **Strict 1px Borders**: All cards, inputs, and tab containers use explicit `border border-border` with zero heavy gradients.
- **Shadows**: Sub-pixel and micro shadows only:
  - `shadow-xs`: `0 1px 2px 0 rgba(0, 0, 0, 0.05);`
  - `shadow-sm`: `0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px -1px rgba(0, 0, 0, 0.1);`
- **Radius**: `rounded-md` (6px) or `rounded-lg` (8px).

#### D. Clinical Component Signatures (Shadcn/Radix)
1. **Radix Segmented Tabs**: Enclosed pill track (`bg-muted p-1 rounded-md text-muted-foreground`), active item has crisp background (`bg-background text-foreground shadow-xs rounded-sm font-medium`).
2. **Prescription Data Table**: Compact rows with `border-b border-border`, table header with `bg-muted/50 text-xs font-semibold text-muted-foreground uppercase tracking-wider`, inline badges with `border border-border bg-background`.
3. **Form Controls**: Crisp 1px input stroke with 2px offset ring on focus (`focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`).

### 2.3 Design System 3: Apple Health HIG (Human Interface Guidelines)

#### A. Design Philosophy
Apple Health HIG combines vibrant, semantically rich health color accents with ultra-smooth continuous rounded corners (squircles), concentric activity rings, frosted glass materials, and spacious typography hierarchy. It brings a polished consumer-grade biometric experience to clinical workflows.

#### B. Complete Token Taxonomy
| Token Name | Light Value | Dark Value | Role Description |
|---|---|---|---|
| `--ios-system-blue` | `#007AFF` | `#0A84FF` | Primary navigation, interactive controls |
| `--ios-system-green` | `#34C759` | `#30D158` | Stable vitals, completed tasks, Verde triage |
| `--ios-system-red` | `#FF3B30` | `#FF453A` | Emergency alerts, Rojo triage, critical vitals |
| `--ios-system-orange`| `#FF9500` | `#FF9F0A` | Warning alerts, Amarillo triage, pending labs |
| `--ios-system-purple`| `#AF52DE` | `#BF5AF2` | Prescriptions, controlled substances |
| `--ios-system-teal` | `#30B0C7` | `#40CBE0` | SpO2, respiratory rate metrics |
| `--ios-system-pink` | `#FF2D55` | `#FF375F` | Cardiac heart rate / pulse metrics |
| `--ios-bg-grouped` | `#F2F2F7` | `#000000` | iOS Grouped canvas background |
| `--ios-card-bg` | `#FFFFFF` | `#1C1C1E` | Inset grouped card surface |
| `--ios-card-secondary`| `#FFFFFF` | `#2C2C2E` | Nested card / widget background |
| `--ios-separator` | `rgba(60,60,67,0.12)` | `rgba(84,84,88,0.36)`| Hairline 0.5px list dividers |
| `--ios-label` | `#000000` | `#FFFFFF` | Primary text label |
| `--ios-secondary-label`| `#8E8E93` | `#8E8E93` | Secondary metadata label |

#### C. Frosted Glass Material Specifications
- **Light Frosted Material**:
  ```css
  background: rgba(255, 255, 255, 0.78);
  backdrop-filter: blur(25px) saturate(180%);
  -webkit-backdrop-filter: blur(25px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.4);
  ```
- **Dark Frosted Material**:
  ```css
  background: rgba(28, 28, 30, 0.75);
  backdrop-filter: blur(25px) saturate(180%);
  -webkit-backdrop-filter: blur(25px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.12);
  ```

#### D. Geometry & Typography
- **Corner Radius**: `rounded-2xl` (`16px` to `20px`) for cards; `rounded-3xl` (`24px`) for modal sheets; `rounded-xl` (`12px`) for buttons.
- **Shadows**: Soft, diffused ambient drop shadow:
  `box-shadow: 0 4px 24px -2px rgba(0, 0, 0, 0.06);`
- **Typography Scale**: Large bold metric readouts (`font-extrabold text-3xl tracking-tight`), uppercase small subheads (`text-[11px] font-semibold uppercase tracking-wider text-slate-500`).

#### E. Clinical Component Signatures (Apple Health HIG)
1. **Concentric Activity / Vitals Rings**: Circular SVG progress gauge indicating SpO2 (Teal ring at 98%), Pulse (Pink ring at 72 bpm), Blood Pressure (Blue ring at 120/80).
2. **Inset Grouped Patient Card**: `rounded-2xl bg-white shadow-sm p-4 border border-black/5`, with rounded colorful icon bubbles next to each clinical section.
3. **iOS Segmented Control**: Pill-shaped container with smooth sliding white pill button for active tab.

### 2.4 Design System 4: High-Contrast Clinical Dark (ICU / Night Shift Medical HUD)

#### A. Design Philosophy
Engineered specifically for low-light critical care environments (ICU, Trauma Bays, Operating Rooms, Radiology Reading Rooms), this system uses a true pitch-black OLED background to eliminate light spill and eye strain, combined with luminous neon status accents and monospaced telemetry data fields for instant, zero-ambiguity clinical decision-making.

#### B. Complete Token Taxonomy
| Token Name | Hex Value | Role Description |
|---|---|---|
| `--hud-bg` | `#000000` (Pitch Black) | True OLED dark canvas |
| `--hud-card-bg` | `#080c14` (Deep Slate Blue) | Medical HUD telemetry panel background |
| `--hud-panel-header` | `#0f172a` | Header strip for telemetry cards |
| `--hud-border` | `#1e293b` (Slate 800) | Crisp border with sub-pixel definition |
| `--hud-neon-green` | `#00FF9D` (Neon Emerald) | Normal / Stable vitals, sinus rhythm, active infusions |
| `--hud-neon-cyan` | `#00F0FF` (Neon Cyan) | SpO2 (98%), Respiration rate, ventilator metrics |
| `--hud-neon-amber` | `#FFB800` (Neon Amber) | Warning alert, pending lab, urgent review |
| `--hud-neon-red` | `#FF0055` (Neon Crimson) | Critical alarm, Code Red triage, severe arrhythmia |
| `--hud-neon-purple` | `#C084FC` (Neon Violet) | Controlled substances, narcotics, blood bank |
| `--hud-text-primary`| `#FFFFFF` | High-contrast clinical values |
| `--hud-text-muted` | `#94A3B8` (Slate 400) | Secondary parameter units (mmHg, bpm, mg/dL) |

#### C. Glow Effects & Telemetry Grid Styling
- **Luminescent Accent Glow**:
  `box-shadow: 0 0 16px rgba(0, 240, 255, 0.2), inset 0 0 8px rgba(0, 240, 255, 0.05);`
- **Critical Pulsating Alarm**:
  `animation: hud-pulse 1.5s infinite alternate; border-color: #FF0055;`
- **Monospaced Data Readouts**: `font-family: 'JetBrains Mono', Consolas, monospace;` for all vitals numbers, medication doses, and lab values.

#### D. Geometry & Contrast
- **Corner Radius**: Sharp (`0px`) or micro-rounded (`rounded-sm` = `3px`) to emulate professional medical monitors (Philips IntelliVue / GE Healthcare HUDs).
- **Contrast Ratios**: 14.5:1 for primary text against OLED pitch black (exceeds WCAG AAA requirements).

#### E. Clinical Component Signatures (High-Contrast Clinical Dark)
1. **ECG / Vitals Telemetry HUD**: Dark card with neon cyan border highlight, glowing green heart rate counter (72 BPM) with animated ECG pulse indicator.
2. **Critical Alarm Banner**: Pitch-black bar with flashing neon crimson border (`#FF0055`) and monospaced alert code ("CODE BLUE - BED 04").
3. **Prescription Verification Matrix**: Monospaced dosing table with neon green status checkmarks and high-visibility narcotic tags.

### 2.5 Design System 5: Nordic Slate (Scandinavian Clinical Minimalism)

#### A. Design Philosophy
Inspired by modern Nordic healthcare facilities and ergonomic Scandinavian design, Nordic Slate emphasizes calm, low-stress environments through gentle eucalyptus teal, warm slate neutrals, natural stone card surfaces, generous whitespace, and balanced typography.

#### B. Complete Token Taxonomy
| Token Name | Hex Value | Role Description |
|---|---|---|
| `--nordic-canvas` | `#f1f5f9` (Slate 100) | Soft, low-glare canvas background |
| `--nordic-surface` | `#ffffff` (Pure White) | Card and modal surface |
| `--nordic-surface-alt`| `#f8fafc` (Slate 50) | Inset table background, secondary panels |
| `--nordic-primary` | `#334155` (Slate 700) | Deep Nordic slate for primary actions and titles |
| `--nordic-teal` | `#0d9488` (Eucalyptus Teal) | Calm clinical highlight, healthy status |
| `--nordic-blue` | `#0284c7` (Fjord Blue) | Secondary accent, link color |
| `--nordic-border` | `#cbd5e1` (Slate 300) | Soft natural divider strokes |
| `--nordic-text-dark` | `#0f172a` (Slate 900) | Deep legible text |
| `--nordic-text-muted`| `#64748b` (Slate 500) | Calm metadata text |

#### C. Airiness & Spacing Rules
- **Generous Padding**: `padding: 1.5rem` (24px) for cards, `gap: 1rem` (16px) between elements.
- **Quiet Shadows**: `box-shadow: 0 1px 3px 0 rgba(15, 23, 42, 0.05), 0 1px 2px -1px rgba(15, 23, 42, 0.05);`
- **Natural Radius**: `rounded-xl` (12px) for cards, `rounded-lg` (8px) for buttons.

#### D. Clinical Component Signatures (Nordic Slate)
1. **Calm Patient Banner**: Generous padding, soft eucalyptus border accent, understated badge chips.
2. **Clinical Note Editor**: Clean, airy layout with generous line-height (`leading-relaxed`) and minimal visual distraction.
3. **Medication List**: Spacious rows with soft slate dividers and calm teal stock status indicators.

---

## 3. Live Theme Customizer Engine Specification

```
+---------------------------------------------------------------------------------------------------+
|                                 LIVE CUSTOMIZER ARCHITECTURE                                      |
+---------------------------------------------------------------------------------------------------+
|  [ Preset System Buttons ]  --> Sets all default parameters for selected System (1-5)             |
|  [ Granular Token Sliders]  --> Real-time override of individual tokens                            |
|          |                                                                                        |
|          v                                                                                        |
|  +---------------------------------------------------------------------------------------------+  |
|  | State Store: { primaryColor, accentColor, neutralDark, cornerRadius, density, fontSans, ...}|  |
|  +---------------------------------------------------------------------------------------------+  |
|          |                                                                                        |
|          +--------> Updates CSS Variables on [ #preview-sandbox ] Container                       |
|          +--------> Re-renders One-Click Exporters (CSS / Tailwind / JSON)                        |
|          +--------> Updates Accessibility & Contrast Audit Indicators                             |
+---------------------------------------------------------------------------------------------------+
```

### 3.1 Live Customizer Controls Matrix

| Control Category | UI Control Type | Supported Options / Range | Default Values | Target CSS Variable |
|---|---|---|---|---|
| **Design System Preset** | 5 Segmented Buttons | MD3, Shadcn/Radix, Apple Health, High-Contrast Dark, Nordic Slate | Material 3 | All variables |
| **Primary Color** | Color Picker + Hex Input + 7 Quick Swatches | Any valid Hex; Swatches: `#0284c7`, `#0d9488`, `#0f1f33`, `#dc2626`, `#d97706`, `#7c3aed`, `#475569` | `#0284c7` | `--theme-primary` |
| **Accent / Tertiary**| Color Picker + Hex Input | Any valid Hex | `#0d9488` | `--theme-accent` |
| **Theme Canvas Mode** | 3-Way Segmented Switch | Light (`#f8fafc`), Dark (`#0f172a`), OLED Pitch Black (`#000000`) | Light | `--theme-bg`, `--theme-surface` |
| **Corner Radius** | 5-Way Segmented Slider | Sharp (`0px`), Small (`4px`), Medium (`8px`), Large (`16px`), Full/Pill (`9999px`) | `12px` (MD3) | `--theme-radius` |
| **Layout Density** | 3-Way Segmented Switch | Compact (Desk/Triage), Comfortable (Standard HIS), Spacious (Tablet/Kiosk) | Comfortable | `--theme-padding`, `--theme-gap`, `--theme-btn-h` |
| **Primary Typography**| Dropdown Selector | `Inter`, `Roboto`, `Segoe UI`, `System-UI`, `Nunito`, `Manrope`, `DM Sans` | `Inter` | `--theme-font-sans` |
| **Clinical Monospace**| Checkbox Toggle | `JetBrains Mono`, `Consolas`, `ui-monospace` (applied to vitals & lab data) | Active (`true`) | `--theme-font-mono` |
| **Surface Elevation** | 4-Way Segmented Slider | Flat (`0px`), Subtle (`1px`), Floating (`4px`), Elevated (`8px`) | Floating | `--theme-shadow` |
| **WCAG High Contrast**| Toggle Switch | Normal (4.5:1) / Enhanced Contrast Booster (7:1 AAA) | Off | `--theme-contrast-boost` |
| **Reduce Motion** | Toggle Switch | Normal transitions / Instant (0.01ms) | Off | `--theme-transition-speed` |

### 3.2 Layout Density Mathematical Specifications
- **Compact (Nurse / High-Throughput Triage Desk)**:
  - Base font size: `13px`
  - Component padding: `6px 10px`
  - Layout gap: `6px`
  - Button minimum height: `36px` (Desktop) / `44px` (Touch targets)
  - Data table row height: `36px`
- **Comfortable (Standard Desktop HIS / EMR)**:
  - Base font size: `15px`
  - Component padding: `10px 16px`
  - Layout gap: `12px`
  - Button minimum height: `44px` (WCAG 2.2 touch compliant)
  - Data table row height: `48px`
- **Spacious (Tablet Rounds / Touchscreen Kiosk)**:
  - Base font size: `16px`
  - Component padding: `16px 24px`
  - Layout gap: `16px`
  - Button minimum height: `52px`
  - Data table row height: `58px`

---

## 4. One-Click Exporters Specification (3 Formats)

The studio includes a dedicated **Code Export Drawer & Modal** that automatically computes the exact configuration code in real time based on active customizer tokens.

```
+---------------------------------------------------------------------------------------------------+
|                                ONE-CLICK THEME EXPORTER INTERFACE                                 |
+---------------------------------------------------------------------------------------------------+
|  [ Tabs: CSS Variables | Tailwind Config | JSON Design Tokens ]   [ Copy Code ] [ Download File ] |
+---------------------------------------------------------------------------------------------------+
|  +---------------------------------------------------------------------------------------------+  |
|  | <pre><code class="language-css/js/json" id="export-code-display">                           |  |
|  |   /* Formatted & Syntax-Highlighted Output dynamically generated from state */              |  |
|  | </code></pre>                                                                               |  |
|  +---------------------------------------------------------------------------------------------+  |
+---------------------------------------------------------------------------------------------------+
```

### 4.1 Format A: CSS Custom Properties (`:root { ... }`)
Exported file: `mediswift-theme.css`

```css
/* ==========================================================================
   Medi-Swift Hospital Information System — Generated Design Tokens
   System Preset: Material 3 / Shadcn / Apple Health / Clinical Dark / Nordic
   Generated on: 2026-08-24
   ========================================================================== */

:root {
  /* Brand Palettes */
  --mdc-primary: #0284c7;
  --mdc-primary-hover: #0369a1;
  --mdc-primary-contrast: #ffffff;
  --mdc-accent: #0d9488;
  --mdc-accent-hover: #0f766e;
  --mdc-error: #ba1a1a;
  --mdc-warning: #d97706;
  --mdc-success: #16a34a;

  /* Surfaces & Canvas */
  --his-bg: #f8fafc;
  --his-surface: #ffffff;
  --his-surface-header: #f1f5f9;
  --his-border: #cbd5e1;

  /* Typography */
  --his-text-primary: #0f172a;
  --his-text-muted: #475569;
  --his-font-sans: 'Inter', system-ui, -apple-system, sans-serif;
  --his-font-mono: 'JetBrains Mono', Consolas, monospace;

  /* Geometry & Density */
  --his-radius: 12px;
  --his-btn-radius: 9999px;
  --his-density-padding: 10px 16px;
  --his-density-gap: 12px;
  --his-touch-target: 44px;

  /* Elevation Shadows */
  --his-shadow-sm: 0 1px 3px 0 rgba(0, 0, 0, 0.1);
  --his-shadow-md: 0 4px 8px 3px rgba(0, 0, 0, 0.12);
}

[data-theme='dark'] {
  --his-bg: #0b0f19;
  --his-surface: #111827;
  --his-surface-header: #1f2937;
  --his-border: #374151;
  --his-text-primary: #f9fafb;
  --his-text-muted: #9ca3af;
}
```

### 4.2 Format B: Tailwind CSS Configuration (`tailwind.config.js`)
Exported file: `tailwind.config.js` (or snippet for `theme.extend`)

```javascript
/** @type {import('tailwindcss').Config} */
module.exports = {
  theme: {
    extend: {
      colors: {
        'mdc-primary': {
          DEFAULT: 'var(--mdc-primary, #0284c7)',
          hover: 'var(--mdc-primary-hover, #0369a1)',
          contrast: 'var(--mdc-primary-contrast, #ffffff)',
        },
        'mdc-accent': {
          DEFAULT: 'var(--mdc-accent, #0d9488)',
          hover: 'var(--mdc-accent-hover, #0f766e)',
        },
        'his-surface': 'var(--his-surface, #ffffff)',
        'his-canvas': 'var(--his-bg, #f8fafc)',
        'his-border': 'var(--his-border, #cbd5e1)',
      },
      borderRadius: {
        'his': 'var(--his-radius, 12px)',
        'his-btn': 'var(--his-btn-radius, 9999px)',
      },
      fontFamily: {
        sans: ['var(--his-font-sans)', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['var(--his-font-mono)', 'JetBrains Mono', 'monospace'],
      },
      minHeight: {
        'touch': '44px',
      },
    },
  },
  plugins: [],
};
```

### 4.3 Format C: W3C Standard JSON Design Tokens
Exported file: `mediswift-tokens.json` (Conforming to W3C Design Tokens Community Group specification)

```json
{
  "$schema": "https://design-tokens.github.io/community-group/format/",
  "color": {
    "primary": {
      "$type": "color",
      "$value": "#0284c7",
      "$description": "Primary brand and action color for Medi-Swift"
    },
    "accent": {
      "$type": "color",
      "$value": "#0d9488",
      "$description": "Clinical teal accent color for verified tests"
    },
    "background": {
      "$type": "color",
      "$value": "#f8fafc",
      "$description": "Application canvas background"
    },
    "surface": {
      "$type": "color",
      "$value": "#ffffff",
      "$description": "Card and modal surface"
    },
    "border": {
      "$type": "color",
      "$value": "#cbd5e1",
      "$description": "Subtle card and divider stroke"
    }
  },
  "dimension": {
    "radius": {
      "$type": "dimension",
      "$value": "12px",
      "$description": "Corner radius for clinical cards"
    },
    "touchTarget": {
      "$type": "dimension",
      "$value": "44px",
      "$description": "WCAG 2.2 compliant minimum touch target height"
    }
  },
  "fontFamily": {
    "sans": {
      "$type": "fontFamily",
      "$value": "Inter, system-ui, sans-serif"
    },
    "mono": {
      "$type": "fontFamily",
      "$value": "JetBrains Mono, Consolas, monospace"
    }
  }
}
```

---

## 5. Interactive Hospital Component Sandbox Matrix

The studio must render 6 realistic Medi-Swift clinical components that update dynamically when any token or preset changes:

```
+---------------------------------------------------------------------------------------------------+
|                              6 INTERACTIVE CLINICAL SANDBOX PANELS                                |
+---------------------------------------------------------------------------------------------------+
|  1. Patient EMR Banner      |  2. Triage & Vitals HUD     |  3. 7 Clinical Tabs & Action Bar      |
|  - Patient demographics     |  - BP, HR pulse, SpO2, Temp |  - Nota Médica, NOM-004, Receta, ...  |
|  - Triage tag (Red/Yel/Grn) |  - Concentric Rings / HUD   |  - Active tab slider pill             |
+-----------------------------+-----------------------------+---------------------------------------+
|  4. Prescription Matrix     |  5. Interactive Modals      |  6. Form Controls Sandbox             |
|  - Med name, dose, interval |  - Code Blue Alert dialog   |  - Inputs, Selects, Checkboxes,       |
|  - Stock status chip        |  - Med dispense confirmation|    Toggle switches, ICD-10 Search     |
+---------------------------------------------------------------------------------------------------+
```

### 5.1 Component 1: Patient EMR Banner
- **Data Points**: Patient Name ("Elena Gómez Morales"), Age ("42 años"), Expediente ("#MC-2026-089"), Bed ("Cama 04 - Urgencias"), Insurer ("GNP Seguros"), Allergies ("Penicilina, Sulfas").
- **Interactive Triggers**: Click Bed badge to switch bed; click Allergies badge to open safety card; click Triage badge to cycle priority (Rojo -> Amarillo -> Verde).

### 5.2 Component 2: Triage & Vital Signs HUD
- **Data Points**:
  - Blood Pressure: `120/80 mmHg`
  - Heart Rate: `72 BPM` (with animated cardiac pulse beat icon)
  - SpO2: `98%` (with oxygen saturation badge)
  - Temperature: `36.7 °C`
  - Glucose: `95 mg/dL`
  - Glasgow Coma Scale: `15/15`
- **Interactive Triggers**: Click on any vital metric card to toggle alert state or adjust simulated values.

### 5.3 Component 3: Clinical Tabs & Navigation Bar
- **Tab Inventory**:
  1. `Nota Médica` (Initial evaluation)
  2. `NOM-004` (Official Mexican standard clinical record)
  3. `Receta Médica` (Prescription & dosage)
  4. `Signos Vitales` (Triage telemetry)
  5. `Solicitudes` (Lab & Imaging orders)
  6. `Aseguradoras` (Insurer format filling)
  7. `Finanzas` (Billing & copay tracker)
- **Interactive Behavior**: Smooth animated sliding indicator under the active tab matching the design system style (MD3 pill, Radix flat pill, Apple rounded segmented, HUD glowing border, Nordic slate underline).

### 5.4 Component 4: Medical Prescription Matrix
- **Sample Medications**:
  1. *Paracetamol* 500mg IV — Cada 8 hrs — Stock: 142 pzas (Disponible)
  2. *Ceftriaxona* 1g IV — Cada 12 hrs — Stock: 28 pzas (Disponible)
  3. *Ketorolaco* 30mg IV — Cada 8 hrs — Stock: 5 pzas (Alerta Stock Bajo)
- **Interactive Actions**: Click "+ Agregar Medicamento", click "Despachar Farmacia", click "Eliminar fila".

### 5.5 Component 5: Interactive Modals & Toast Alerts
- **Triggers in Sandbox**:
  - `[ Simular Código Azul / Alerta Crítica ]` -> Opens high-priority modal with blinking border and audio tone toggle.
  - `[ Confirmar Despacho Farmacéutico ]` -> Opens safety double-check dialog with PIN validation field.
  - `[ Toast de Notificación ]` -> Triggers animated toast in bottom-right corner.

### 5.6 Component 6: Form Controls & Search Sandbox
- **Form Elements**:
  - Outlined / Filled Text Input with floating label
  - Select Dropdown for Medical Specialty
  - Checkbox for "Requiere consentimiento informado"
  - Toggle Switch for "Atención Ambulatoria"
  - ICD-10 Search Bar with autocomplete chip ("J06.9 - Infección respiratoria aguda")

---

## 6. Multi-Device Frame Simulator Specification

```
+---------------------------------------------------------------------------------------------------+
|                                 MULTI-DEVICE SIMULATOR FRAME                                      |
+---------------------------------------------------------------------------------------------------+
|  Top Bar: [ (D) Desktop (1440x900) ] [ (T) Tablet (834x1112) ] [ (M) Mobile (390x844) ] [ Zoom ] |
+---------------------------------------------------------------------------------------------------+
|                                                                                                   |
|    +-----------------------------------------------------------------------------------------+    |
|    |  +-- Device Chrome (Bezel, Status Bar, Camera Notch / Dynamic Island on Mobile) ------+  |    |
|    |  |                                                                                    |  |    |
|    |  |  [ Viewport iframe / container with live component sandbox ]                       |  |    |
|    |  |                                                                                    |  |    |
|    |  +------------------------------------------------------------------------------------+  |    |
|    +-----------------------------------------------------------------------------------------+    |
|                                                                                      <-- Drag --> |
+---------------------------------------------------------------------------------------------------+
```

### 6.1 Viewport Preset Dimensions
1. **Desktop Preset**: `1440px` width x `900px` height (Standard 16:10 Hospital Workstation)
2. **Tablet Preset**: `834px` width x `1112px` height (iPad Air / Galaxy Tab Medical Cart)
3. **Mobile Preset**: `390px` width x `844px` height (iPhone / Android Doctor Rounding Device)
4. **Custom Drag Resize**: Interactive resize handle on right/bottom edges enabling arbitrary viewport stress-testing from `320px` to `1920px`.

### 6.2 Responsive Ergonomics & Touch-Target Verification
- Live visual **Touch-Target Overlay Mode**: Highlights any clickable button or input smaller than `44x44px` with a red boundary indicator, certifying WCAG 2.2 Target Size (Minimum) Level AA compliance.

---

## Features Discovered
| # | Category | Feature | Description | Inputs | Outputs | Error Behavior | Discovered Via |
|---|----------|---------|-------------|--------|---------|----------------|----------------|
| 1 | Design System | Google Material 3 (MD3) Preset | Dynamic tonal palettes, elevation overlays, pill tabs, extended FAB | Preset selection click | MD3 tokens applied to sandbox | Fallback to default MD3 light theme | Authoritative Spec / ORIGINAL_REQUEST.md |
| 2 | Design System | Shadcn / Radix UI Preset | Crisp 1px border strokes, slate/zinc palette, rounded-md radius, dense tables | Preset selection click | Radix tokens applied to sandbox | Fallback to default zinc slate palette | Authoritative Spec / ORIGINAL_REQUEST.md |
| 3 | Design System | Apple Health HIG Preset | Vibrant system hues, ultra-smooth rounded-2xl cards, activity rings, frosted glass | Preset selection click | Apple HIG tokens applied to sandbox | Fallback to standard iOS grouped light | Authoritative Spec / ORIGINAL_REQUEST.md |
| 4 | Design System | High-Contrast Clinical Dark Preset | Pitch black OLED canvas, neon emerald/cyan/crimson accents, JetBrains Mono HUD | Preset selection click | High-Contrast dark tokens applied | Fallback to standard dark mode | Authoritative Spec / ORIGINAL_REQUEST.md |
| 5 | Design System | Nordic Slate Preset | Muted eucalyptus teal, Scandinavian slate neutrals, airy spacing, calm typography | Preset selection click | Nordic Slate tokens applied | Fallback to calm slate light | Authoritative Spec / ORIGINAL_REQUEST.md |
| 6 | Customizer | Primary & Accent Color Picker | Granular color pickers with hex text input and 7 instant swatch buttons | Hex color string / picker change | `--theme-primary` & `--theme-accent` updated | Reverts invalid hex to last valid value | ORIGINAL_REQUEST.md & UX Architecture |
| 7 | Customizer | Canvas Neutral Shade Selector | 3-way toggle between Light, Dark, and OLED Pitch Black backgrounds | Canvas mode selection | `--theme-bg` & `--theme-surface` updated | Fallback to Light canvas | ORIGINAL_REQUEST.md & UI/UX Audit |
| 8 | Customizer | Corner Radius Slider | 5-way slider from Sharp (0px) to Full Pill (9999px) | Radius index (0 to 4) | `--theme-radius` CSS property updated | Clamped between 0px and 9999px | ORIGINAL_REQUEST.md |
| 9 | Customizer | Layout Density Selector | 3-way switch: Compact (6px/13px), Comfortable (10px/15px), Spacious (16px/16px) | Density option click | Padding, gap, and text scale updated | Clamped to supported 3 density tiers | ORIGINAL_REQUEST.md |
| 10 | Customizer | Typography Family Selector | Dropdown supporting Inter, Roboto, Segoe UI, System-UI, Nunito, Manrope, DM Sans | Font family value | `--theme-font-sans` CSS property updated | Fallback to system-ui stack | ORIGINAL_REQUEST.md & Tailwind Config |
| 11 | Customizer | Clinical Monospace Toggle | Toggles JetBrains Mono / Consolas for vitals, laboratory numbers, and ICD-10 | Boolean toggle | `--theme-font-mono` activated on data fields | Fallback to monospace generic stack | ORIGINAL_REQUEST.md & Medi-Swift Docs |
| 12 | Customizer | Surface Elevation Control | 4-way slider controlling shadow depth from Flat to Elevated (8px) | Elevation index (0 to 3) | `--theme-shadow` CSS property updated | Clamped to 4 elevation levels | ORIGINAL_REQUEST.md |
| 13 | Exporter | 1-Click CSS Variables Exporter | Generates complete `:root { ... }` block and `[data-theme='dark']` CSS tokens | Export button trigger | Formatted CSS code snippet & download | Shows error notification if clipboard blocked | ORIGINAL_REQUEST.md |
| 14 | Exporter | 1-Click Tailwind Config Exporter | Generates ready-to-use `tailwind.config.js` `theme.extend` code block | Export button trigger | Formatted JS configuration snippet & download | Shows error notification if clipboard blocked | ORIGINAL_REQUEST.md |
| 15 | Exporter | 1-Click JSON Design Tokens Exporter | Generates W3C Community Group standard JSON design tokens tree | Export button trigger | Formatted JSON snippet & download | Shows error notification if clipboard blocked | ORIGINAL_REQUEST.md |
| 16 | Exporter | Copy to Clipboard with Visual Feedback | 1-click clipboard copy with animated success checkmark and toast | Copy button click | Text copied to OS clipboard + UI tooltip | Fallback to manual select-all prompt | Web Clipboard API Spec |
| 17 | Exporter | Download File Trigger | Triggers client-side browser download of `.css`, `.js`, or `.json` file | Download button click | Browser file download dialog | Fallback to blob URI download | HTML5 Blob / File API |
| 18 | Component Sandbox | Interactive Patient EMR Banner | Live patient banner with dynamic bed, allergies, and triage badges | User interactions | Real-time visual updates & badge switching | Non-destructive UI mock state | Medi-Swift HIS Architecture |
| 19 | Component Sandbox | Triage & Vital Signs HUD | Interactive telemetry widgets with pulse animation & concentric rings | Metric clicks | Real-time state toggling & value updates | Clamped physiological ranges | Medi-Swift Clinical Spec |
| 20 | Component Sandbox | 7 Clinical Tabs Navigation | Interactive tab switching with animated sliding active indicator pill | Tab item click | Active tab panel displayed | Restricts to valid clinical tab IDs | Medi-Swift App Layout Spec |
| 21 | Component Sandbox | Prescription Matrix Grid | Tabular medication management with stock badges and add/delete actions | Add/delete button clicks | Table rows updated reactively | Prevents empty row submissions | Medi-Swift Pharmacy Spec |
| 22 | Component Sandbox | Interactive Modals & Toast Alerts | Simulation of Code Blue alerts, PIN confirmations, and toast alerts | Action buttons | Modal dialogs and toast alerts rendered | Escape key or backdrop click dismisses | WCAG Dialog Modal Spec |
| 23 | Component Sandbox | Form Controls & Search Sandbox | Input fields, dropdowns, switches, and ICD-10 search with live chips | User input / selection | Controlled form states updated | Validates required fields | HTML5 Form Validation |
| 24 | Device Simulator | Multi-Device Presets & Custom Resize | Desktop (1440x900), Tablet (834x1112), Mobile (390x844), and drag handle | Preset clicks / Drag event | Sandbox viewport dimensions adjusted | Clamped between 320px and 1920px | Responsive Design Standards |
| 25 | Accessibility | WCAG 2.2 Touch-Target Audit Overlay | Visual inspector highlighting any clickable target smaller than 44x44px | Audit toggle click | Red outline overlay on non-compliant elements | Clean highlight layer | WCAG 2.2 Guideline 2.5.8 |

---

## Edge Cases
| # | Feature | Input | Observed Behavior | Mitigation / Specification Guarantee |
|---|---------|-------|-------------------|---------------------------------------|
| 1 | Customizer Primary Color | Invalid Hex Code (e.g. `#ZZ123` or `#12`) | Native color picker may fail or produce invalid CSS color | Sanitize input with regex `^#([A-Fa-f0-9]{6}\|[A-Fa-f0-9]{3})$`; retain previous valid color if invalid |
| 2 | Canvas Mode Switching | Switching to Dark Canvas while Primary Color is extremely dark (e.g. `#050811`) | Text and button contrast drops below WCAG AA 4.5:1 ratio | Dynamic contrast calculation: automatically switch primary-contrast text color between white and dark slate |
| 3 | Corner Radius Control | Full Pill (9999px) selected on dense rectangular data table | Table header or cells may clip content improperly | Radius applied strictly to perimeter container and interactive buttons; inner cells preserve tabular alignment |
| 4 | Layout Density Switching | Switching to Compact on Mobile Viewport (390px) | Touch targets could shrink below 44px minimum touch height | Enforce CSS `min-height: 44px` on all mobile touchscreen buttons regardless of density setting |
| 5 | Exporter Clipboard API | Browser permissions block `navigator.clipboard.writeText` (e.g. insecure iframe context) | Clipboard write throws a security exception | Gracefully catch exception and display fallback modal with auto-selected `<textarea>` for manual copy (`Ctrl+C`) |
| 6 | Typography Font Loading | Custom font (e.g. JetBrains Mono or DM Sans) fails to load over slow CDN / offline | Text renders as unstyled serif fallback | Robust CSS font stack with local fallbacks: `'JetBrains Mono', Consolas, 'Courier New', monospace` |
| 7 | Multi-Device Custom Resize | User drags device width below 320px or above viewport width | Layout overflow or negative scrollbars occur | Clamp resize handle to `Math.max(320, Math.min(window.innerWidth - 60, targetWidth))` |
| 8 | Frosted Glass Material | User browser does not support `-webkit-backdrop-filter` | Frosted glass cards appear completely transparent | Include solid semi-opaque fallback background: `background: rgba(255, 255, 255, 0.95);` before backdrop-filter |
| 9 | High-Contrast Neon Glow | Multiple glowing cards active on low-end hardware GPU | Potential frame drop during heavy scrolling | Use lightweight CSS `box-shadow` with sub-pixel blur rather than heavy SVG filters |
| 10 | Prescription Matrix Add Row | User clicks '+ Agregar Medicamento' 20+ times consecutively | Table overflows container vertically | Container uses `overflow-y-auto` with custom slim scrollbar and sticky table header |

---

## 9. Verification & Implementation Blueprint

### 9.1 Verification Checklist for Implementers
1. [ ] `public/ui-design-studio.html` loads instantly with zero console errors.
2. [ ] All 5 design system presets (Material 3, Shadcn, Apple Health, Clinical Dark, Nordic Slate) apply with 1-click and immediately update all 6 clinical component sandbox panels.
3. [ ] Real-time sliders (Primary color, Accent, Radius, Density, Typography, Elevation) instantly update live CSS variables in the sandbox container.
4. [ ] All 3 Exporter formats (CSS Variables, Tailwind Config, JSON Tokens) produce syntactically valid, formatted, copyable code.
5. [ ] 1-Click Copy and 1-Click File Download work seamlessly across all 3 export tabs.
6. [ ] Multi-device frame simulator toggles smoothly between Desktop (1440x900), Tablet (834x1112), and Mobile (390x844), with smooth drag resizing.
7. [ ] Clickable touch-target audit mode correctly identifies and highlights touch target compliance.
8. [ ] Build integrity: Running `npm run build` and `node scripts/test-e2e-suite.mjs` passes with 100% success rate (52/52 tests).
