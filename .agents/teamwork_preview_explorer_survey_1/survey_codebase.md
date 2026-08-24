# Survey Report: Medi-Swift Codebase & UI Design Studio Architecture

**Author**: Explorer Subagent (teamwork_preview_explorer_survey_1)  
**Date**: 2026-08-24T06:44:00Z  
**Project**: Medi-Swift Hospital (MedicaCiudad)  
**Target Milestone**: UI/UX Overhaul & Standalone UI Design Studio (`public/ui-design-studio.html`)

---

## 1. Executive Summary

A comprehensive architectural and UI/UX survey was conducted on the Medi-Swift repository to establish the foundation for the UI/UX overhaul and the creation of the **Standalone UI Design Studio (`public/ui-design-studio.html`)**.

The survey confirms:
- **Build Status**: `npm run build` completes cleanly (25.0s) with TypeScript compilation (`tsc -b`), CIE-10 catalog verification (10,982 codes), and optimized Rollup/Vite code splitting.
- **Test Suite**: `node scripts/test-e2e-suite.mjs` executes 52 test cases across 15 clinical and infrastructure modules with **52/52 passing (100% success rate)**.
- **Static Assets & Public Directory**: Files placed in `public/` (including `public/ui-design-studio.html`) are automatically copied verbatim to `dist/` during build and served directly by Firebase Hosting before single-page rewrites.
- **Security & CSP Constraints**: Firebase Hosting enforces a strict Content Security Policy (`script-src 'self' 'unsafe-inline'`). `ui-design-studio.html` must be **100% self-contained** (inline CSS, inline vanilla JS, embedded SVGs/icons) to operate seamlessly without CDN dependencies.
- **Design System & Touch Targets**: The codebase contains strong responsive primitives (`.his-btn` with `min-h-[44px]`, `Input`/`Select` with `min-h-[44px]`, `MobileBottomNav` with `min-h-[60px]`, `PatientSidebar` and `Header` touch targets).

---

## 2. Codebase Architecture & Build Pipeline

### 2.1 Technology Stack

| Layer | Technology | Version | Key Responsibilities |
|---|---|---|---|
| **UI Framework** | React + React DOM | 19.2.6 | Component tree, state hooks, clinical workflows |
| **Language** | TypeScript | ~6.0.2 | Strict type safety, type definitions (`src/types/`) |
| **Bundler** | Vite | ^8.0.12 | Dev server, production Rollup bundle, static asset copy |
| **Styling** | Tailwind CSS + PostCSS | ^3.4.19 / ^8.5.15 | Utility classes, CSS variables, dark/light themes |
| **Icons** | Lucide React | ^0.511.0 | Standardized clinical and navigation iconography |
| **Hosting & Backend** | Firebase / Firestore / Storage | ^12.15.0 | Authentication, NoSQL persistence, static hosting |
| **Clinical Documents** | pdf-lib, docx, docxtemplater, xlsx | Various | Quálitas/Chubb PDFs, NOM-004 DOCX, pharmacy Excel |

### 2.2 Build Pipeline & Asset Bundling

- **Build Script (`package.json`)**:
  ```json
  "build": "npm run build:cie10 && tsc -b && vite build"
  ```
- **Vite Configuration (`vite.config.ts`)**:
  - `manualChunks` divides third-party libraries into dedicated vendor chunks (`vendor-react`, `vendor-firebase`, `vendor-xlsx`, `vendor-docs`, `vendor-pdf`, `vendor-pptx`, `vendor-icons`).
  - `public/` directory is monitored and all contents are mirrored to `dist/` on build.
- **Firebase Hosting Configuration (`firebase.json`)**:
  - `hosting.public`: `"dist"`
  - `rewrites`: `[ { "source": "**", "destination": "/index.html" } ]`
  - In Firebase Hosting, static files in `dist/` matching exact routes (such as `/ui-design-studio.html`) are served directly as static HTML before rewrite rules trigger.

---

## 3. Security & Content Security Policy (CSP)

In `firebase.json`, headers define the hosting environment constraints:

```text
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://*.googleapis.com https://*.google.com https://*.firebasestorage.app; connect-src 'self' https://*.firebaseio.com https://*.googleapis.com https://*.firebaseapp.com wss://*.firebaseio.com; frame-ancestors 'none'; base-uri 'none';
X-Frame-Options: DENY
```

### Critical Implications for `public/ui-design-studio.html`:
1. **Zero External Script CDNs**: The page must NOT load external script tags like `https://cdn.tailwindcss.com` or unpkg libraries, as they would be blocked by `script-src 'self' 'unsafe-inline'`.
2. **100% Self-Contained Implementation**: Embedding all styling (CSS), interactive simulator logic (pure JavaScript), and SVG icon definitions directly in `ui-design-studio.html` ensures instant loading, offline functionality, and full compliance with CSP.
3. **In-DOM / Sandboxed Frame Simulation**: The device simulator can render the interactive hospital mockup directly within a responsive viewport container in the DOM (with zoom/pan/resize handles), avoiding iframe blocking or cross-origin issues.

---

## 4. Design System, Themes & Touch-Target Sizing

### 4.1 Existing Theming Structure

The current app utilizes CSS variables defined in `src/index.css` and applied via data attributes:
- **Color Variables**: `--mdc-navy`, `--mdc-teal`, `--mdc-gold`, `--mdc-blue`, `--mdc-blue-dark`, `--mdc-light`.
- **Surface Variables**: `--his-content`, `--his-surface`, `--his-panel-header`, `--his-text`, `--his-text-muted`, `--his-border`.
- **Theme Presets (`[data-theme-preset='...']`)**: 12 presets (`classic`, `clinical`, `pediatric`, `ocean`, `midnight`, `rose`, `forest`, `graphite`, `amber`, `cyan`, `lavender`, `coral`).
- **Typography (`[data-font='...']`)**: 10 font options (`inter`, `roboto`, `nunito`, `atkinson`, `source-sans`, `open-sans`, `lato`, `manrope`, `dm-sans`, `jetbrains`).
- **Mode Toggle**: `[data-theme='dark']` for dark mode adjustments.

### 4.2 Touch-Target Sizing (WCAG 2.2 Compliance)

| Component | Target Element | Current Dimensions | Compliance Status |
|---|---|---|---|
| **Buttons (`.his-btn`)** | Primary, secondary, print buttons | `min-h-[44px] px-4 py-2.5` | ✅ WCAG 2.2 Compliant (>= 44px) |
| **Form Inputs (`forms.tsx`)** | Text inputs, dropdown selects | `min-h-[44px] px-3` | ✅ WCAG 2.2 Compliant |
| **Header Navigation (`Header.tsx`)** | Sidebar toggle, new patient button | `min-h-[44px] min-w-[44px]` | ✅ WCAG 2.2 Compliant |
| **Mobile Navigation (`MobileBottomNav.tsx`)** | Tab action buttons | `min-h-[60px] min-w-[4.25rem]` | ✅ WCAG 2.2 Compliant |
| **Module Tabs (`HisModuleNav.tsx`)** | Clinical section tabs | `min-h-[44px] px-4 py-3` | ✅ WCAG 2.2 Compliant |
| **Patient Sidebar (`PatientSidebar.tsx`)** | Patient queue rows | `py-2.5` (~52px row height) | ✅ WCAG 2.2 Compliant |
| **Account Menu (`UserAccountMenu.tsx`)** | Trigger button & menu items | `min-h-[44px]`, `py-2.5` | ✅ WCAG 2.2 Compliant |

---

## 5. Specification for Standalone UI Design Studio (`public/ui-design-studio.html`)

The standalone design studio must fulfill all requirements outlined in `ORIGINAL_REQUEST.md`:

### 5.1 Five Curated Open-Source UI Templates

1. **Google Material 3 (M3 Healthcare)**:
   - Tonal surface colors, expressive rounded pill containers (`rounded-full`, `rounded-3xl`), dynamic color palette (Teal/Cyan/Blue), Floating Action Buttons (FAB), M3 bottom navigation bars, elevation state tints.
2. **Shadcn / Radix UI (Modern Enterprise)**:
   - High-precision 1px borders (`border-zinc-200 / border-zinc-800`), minimalist monochrome slate/zinc aesthetic, clean cards with micro-typography, crisp badges, refined subtle shadows.
3. **Apple Health HIG (Human Interface Guidelines)**:
   - Frosted glass morphism (`backdrop-blur-md bg-white/70 dark:bg-black/60`), SF system accents (Electric Blue `#007AFF`, Health Green `#34C759`, Urgent Red `#FF3B30`), segmented pill controls, large radius cards (`rounded-2xl`).
4. **High-Contrast Clinical Dark (ICU / Emergency HUD)**:
   - Pitch-black OLED background (`#000000` / `#05080f`), vivid fluorescent neon indicators (Neon Red `#FF1744`, Neon Amber `#FFD600`, Neon Emerald `#00E676`, Cyan `#00E5FF`), zero-glare night ergonomics, high-contrast monospace & Atkinson fonts.
5. **Nordic Slate (Clean Scandinavian Minimalist)**:
   - Muted fjord tones and slate-blue neutrals (`#0f172a`, `#334155`, `#e2e8f0`, `#f8fafc`), clean airy layout, Scandinavian minimalist typography, subtle frosty gradients.

### 5.2 Interactive Device Simulator

- **Device Presets**:
  - **Desktop**: 1440 × 900 (Large Desktop) / 1280 × 800 (Standard Laptop) / 100% Fluid.
  - **Tablet**: 820 × 1180 (iPad Pro / Air Portrait) / 1180 × 820 (Landscape) / 768 × 1024.
  - **Mobile**: 393 × 852 (iPhone 15/16 Pro) / 375 × 667 (iPhone SE) / 412 × 915 (Android flagship).
- **Interactive Controls**:
  - Live drag resizing handles with live pixel measurement display.
  - Device frame bezel toggle (Realistic device frame vs. minimal border).
  - Orientation switcher (Portrait ↔ Landscape).
  - Zoom / Scale controls (50%, 75%, 100%, Fit-to-screen).

### 5.3 Live Interactive Hospital Component Sandbox (Medi-Swift Workflows)

Interactive mock modules simulating real Medi-Swift workflows:
- **Reception & Admission Module**: Folio generator, triage priority badge selector (Rojo / Amarillo / Verde), patient status workflow.
- **Clinical Vital Signs & Triage HUD**: Blood pressure with real-time MAP and Shock Index calculation, SpO2, Heart Rate, Temperature, Glasgow Coma Scale (GCS 3-15), EVA Pain Scale.
- **NOM-004 Clinical History & SOAP Editor**: Interactive subjective/objective clinical tabs, CIE-10 diagnostic search mockup.
- **Prescription & Pharmacy Dispatch**: Drug selector, structured posology chips, penicillin/allergy alert warnings, pharmacy stock dispatch counter.
- **Insurance & Billing Card**: Payer status (Quálitas, Chubb, GNP), authorized limits, running charges, deductible & copay calculations.

### 5.4 Deep Live Customizer & One-Click Exporter

- **Customizer Controls**:
  - Color Pickers & Preset Palettes (Primary, Secondary, Surface, Accent, Warning, Danger).
  - Border Radius Slider (`0px` sharp, `6px` subtle, `12px` modern, `20px` soft, `9999px` full pill).
  - Density Selector (Compact 36px, Default 44px, Spacious 52px).
  - Typography Selector (Inter, Roboto, Atkinson Hyperlegible, Manrope, Nunito, JetBrains Mono, SF Pro).
  - Dark / Light / High-Contrast toggle.
- **Export Formats**:
  - **CSS Variables** (`:root { ... }`).
  - **Tailwind Config** (`tailwind.config.js` extend theme object).
  - **Medi-Swift JSON** (`hospital-theme.json` matching Firestore `settings/hospital` schema).
  - Copy to Clipboard & Download buttons.

### 5.5 Accessibility & Target Size Audit (WCAG 2.2)

- **Interactive Target Audit Mode**:
  - Toggles visual hit-target bounding boxes over all interactive elements.
  - Color-coded badges: Green (>= 44×44px compliant), Amber (40-43px warning), Red (< 40px non-compliant).
  - Displays live measured element dimensions in pixels.
- **Contrast Audit**: Live calculation of foreground/background contrast ratios against WCAG AA (4.5:1) and AAA (7:1).

---

## 6. Integration Points in Main Application

To provide seamless access to the design studio from the main Medi-Swift app:
1. **User Account Menu (`src/components/UserAccountMenu.tsx`)**:
   - Add a direct link / action item to open `/ui-design-studio.html` in a new tab.
2. **Home Dashboard (`src/components/layout/HomeDashboard.tsx`)**:
   - Add a quick-launch tool card / button in the executive header next to "Presentación Ejecutiva".
3. **App Customizer (`src/views/AppCustomizerView.tsx`)**:
   - Add an external link banner pointing to the Standalone UI Design Studio for advanced multi-device simulation.

---

## 7. Verification & Quality Plan

- **Automated Verification**:
  - Verify `npm run build` generates `dist/ui-design-studio.html` without errors or warnings.
  - Run `node scripts/test-e2e-suite.mjs` ensuring all 52 existing tests pass.
  - Add automated test assertions verifying `public/ui-design-studio.html` existence, HTML structure, theme presets, device modes, and export functionalities.
- **Deployment Verification**:
  - Deploy via `npx firebase-tools deploy --only hosting` to `https://mediswift-hospital.web.app`.
  - Validate accessibility at `https://mediswift-hospital.web.app/ui-design-studio.html`.
