# Original User Request

## 2026-08-23T23:39:51-07:00

# Teamwork Project Prompt — Final

> Status: Launched
> Goal: Craft prompt → get user approval → delegate to teamwork_preview
> Requested team: Full team

Build an interactive, multi-device UI/UX overhaul and create a standalone, highly customizable, responsive design system showcase HTML app (`public/ui-design-studio.html`) featuring all curated open-source healthcare & enterprise UI templates (Google Material 3, Shadcn/Radix, Apple Health HIG, High-Contrast Clinical Dark, Nordic Slate), an interactive device simulator (Desktop, Tablet, Mobile), live clickable target accessibility audits, and an in-browser theme customizer with one-click export for Medi-Swift.

Working directory: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad
Integrity mode: demo

## Requirements

### R1. Responsive Optimization & Clickable Target Sizing (Desktop, Tablet, Mobile)
- Adapt clickable controls, buttons, toolbars, modal action footers, triage priority badges, and clinical input fields across the entire Medi-Swift ecosystem.
- Enforce WCAG 2.2 touch-target compliance (minimum 44×44px hit areas on mobile and tablet touchscreens, with streamlined density on desktop).
- Prevent horizontal overflows, text wrapping glitches, and crowded navigation drawers on smaller screens.

### R2. Standalone Interactive UI Design Studio (`public/ui-design-studio.html`)
Create an independent, responsive single-page web app with:
- **Interactive Multi-Device Simulator:** Real-time viewport switching (Desktop 1920/1440px, Tablet iPad Pro/Air 1024/768px, Mobile iPhone 15/Android 390/412px, plus free custom drag-resizing).
- **All Curated Open-Source UI Templates:**
  1. *Google Material Design 3 (Clinical Flow):* Elevated cards, dynamic tonal palettes, expressive FABs, accessible pill chips.
  2. *Shadcn UI / Radix Clean:* High-precision minimalist slate borders, elegant mono/sans typography, sleek badges, crisp contrast.
  3. *Apple Health HIG (Cupertino Clean):* Smooth glassmorphism, rounded corners, soft vibrant status cards, iconic SF-style iconography.
  4. *High-Contrast Dark Mode (Nocturnal Guard Shift):* Pure deep backgrounds, high-lumen neon accents, glare-free readability for emergency shifts.
  5. *Nordic Slate & Tailwind Medical:* Balanced modern enterprise aesthetics, neutral cool grays, clear tabular data density.
- **Deep Live Customizer Controls:**
  - Color palette switcher (Teal Medical, Ocean Blue, Emerald Health, Amethyst, Crimson Urgent, Amber Warm).
  - Corner radius slider (Sharp 0px, Clean 6px, Rounded 12px, Organic 20px, Pill).
  - Density mode toggle (Compact for fast clinical data vs. Comfortable for touch tablets).
  - Typography options (Inter, System UI, Outfit, Montserrat, JetBrains Mono for clinical numbers).
- **Live Interactive Component Sandbox:**
  - Real clickable hospital components (Triage emergency banner, Patient header, Vital signs recorder, Prescription drug selector, Insurance pre-flight check, Action modals).
- **One-Click Theme Exporter:** Generates ready-to-use CSS/Tailwind configuration code that can be copied or downloaded to apply the selected design directly into Medi-Swift.

### R3. Deployment & Self-Contained Integrity
- Deploy the standalone HTML app to Firebase Hosting at `https://mediswift-hospital.web.app/ui-design-studio.html`.
- Ensure it runs standalone with zero external build breakages, self-contained styles, and responsive layout across any modern browser.

## Acceptance Criteria

### Standalone Showcase Deliverable
- [ ] File `public/ui-design-studio.html` exists, is fully functional, and is deployed to Firebase Hosting.
- [ ] Includes all 5 open-source visual styles with instant 1-click theme switching.
- [ ] Features a functional multi-device preview frame with Desktop, Tablet, and Mobile presets.
- [ ] Features real-time sliders and selectors for colors, corner radius, density, and typography.
- [ ] Includes clickable mock components simulating key Medi-Swift workflows.
- [ ] Generates an exportable Theme Config JSON/CSS snippet.
- [ ] Clean build: `npm run build` and `node scripts/test-e2e-suite.mjs` (52/52 passing).

## Follow-up — 2026-08-24T15:46:20Z

<USER_REQUEST>
Optimizar y depurar la aplicación Ache-Swift eliminando archivos obsoletos/redundantes para acelerar su fluidez, e integrar una sincronización directa en tiempo real de expedientes e historias clínicas con la infraestructura Firestore/Cloud Storage de MediSwift.

Working directory: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad
Integrity mode: development

## Requirements

### R1. Depuración y Optimización de Rendimiento de Ache-Swift
Limpiar archivos innecesarios o duplicados, optimizar el empaquetado y la ejecución en memoria, eliminando cuellos de botella para que la aplicación responda de manera instantánea y fluida.

### R2. Sincronización Directa en Tiempo Real con MediSwift
Implementar la vinculación y persistencia directa de expedientes, notas e historias clínicas de Ache-Swift hacia el almacenamiento centralizado de MediSwift (colecciones Firestore `/patients` y Cloud Storage), asegurando coherencia de esquemas y actualización inmediata.

### R3. Integridad y Trazabilidad de Datos Clínicos
Garantizar que la sincronización no genere pérdidas de datos, conflictos de versiones ni duplicaciones, preservando la estructura clínica (signos vitales, antecedentes, diagnósticos CIE-10 y notas médicas).

## Acceptance Criteria

### Optimización y Fluidez
- [ ] Eliminación de archivos temporales/obsoletos y reducción del tiempo de respuesta en Ache-Swift.
- [ ] Cero bloqueos de interfaz durante la carga o navegación de historias clínicas.

### Sincronización y Persistencia
- [ ] Las historias clínicas y expedientes creados o editados en Ache-Swift se reflejan y persisten correctamente en la base de datos de MediSwift.
- [ ] Verificación programática de lectura y escritura correcta en Firestore sin errores de formato ni permisos.
- [ ] Conservación íntegra de todos los campos clínicos clave y compatibilidad con el visor de pacientes de MediSwift.

</USER_REQUEST>
