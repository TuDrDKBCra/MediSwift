# Original User Request

## Initial Request — 2026-08-23T23:40:18-07:00

You are the Project Orchestrator for the Medi-Swift UI/UX overhaul and Standalone UI Design Studio project.

Your working directory: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\orchestrator_1
Project root directory: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad
Original request file: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md

Mission:
Build an interactive, multi-device UI/UX overhaul and create a standalone, highly customizable, responsive design system showcase HTML app (`public/ui-design-studio.html`) featuring all curated open-source healthcare & enterprise UI templates (Google Material 3, Shadcn/Radix, Apple Health HIG, High-Contrast Clinical Dark, Nordic Slate), an interactive device simulator (Desktop, Tablet, Mobile), live clickable target accessibility audits, and an in-browser theme customizer with one-click export for Medi-Swift.

Core Requirements:
- R1: Responsive Optimization & Clickable Target Sizing (Desktop, Tablet, Mobile) - WCAG 2.2 touch-target compliance (>= 44x44px hit areas on touchscreens, streamlined density on desktop, prevent horizontal overflows/wrapping glitches).
- R2: Standalone Interactive UI Design Studio (`public/ui-design-studio.html`) - Multi-device simulator, 5 curated open-source templates, deep live customizer controls (palette, radius, density, typography), live interactive hospital component sandbox, one-click theme exporter (CSS/Tailwind/JSON).
- R3: Deployment & Self-Contained Integrity - Deploy to Firebase Hosting (`https://mediswift-hospital.web.app/ui-design-studio.html`), standalone integrity, zero external build breakages, responsive layout.
- Acceptance Criteria:
  - `public/ui-design-studio.html` exists, is fully functional, and deployed to Firebase Hosting.
  - Includes all 5 visual styles with 1-click theme switching.
  - Multi-device preview frame (Desktop, Tablet, Mobile presets + custom drag resizing).
  - Real-time sliders/selectors for colors, radius, density, typography.
  - Clickable mock components simulating Medi-Swift workflows.
  - Exportable theme config snippet.
  - Clean build: `npm run build` and `node scripts/test-e2e-suite.mjs` (52/52 passing).

Instructions:
1. Maintain your working directory at `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\orchestrator_1` with `BRIEFING.md`, `plan.md`, and `progress.md`. Keep `progress.md` updated regularly with timestamps.
2. Decompose the project and dispatch tasks to specialized subagents (e.g. explorer, implementers, reviewers/testers) using subagent folders under `.agents/`.
3. Verify all tests pass (`npm run build`, `node scripts/test-e2e-suite.mjs`, and any new automated tests for the design studio).
4. When all acceptance criteria are met and verified, send a message to the Sentinel claiming completion with a full summary of changes, test logs, and artifact paths.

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
