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

## Follow-up — 2026-08-25T06:57:35Z

<USER_REQUEST>
# Teamwork Project Prompt — Final

> Status: Launched
> Goal: Craft prompt → get user approval → delegate to teamwork_preview
> Requested team: Full team

Implement dynamic multi-role Hospital Bed Management, Staff Subaccount Administration (CRUD) in Account Settings, and an advanced physician-centered clinical UI/UX overhaul following international EMR standards (NHS/Epic/Cerner inspired layout with Google Material 3 design).

Working directory: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad
Integrity mode: development

## Requirements

### R1. Dynamic Hospital Bed Management (All-Role Access)
- Transform static hospital areas and beds (`HospitalBedMap.tsx`) into a fully dynamic, reactive Bed Management system backed by persistent storage (`BedContext` / Firestore + local sync).
- Allow reception, nursing, medical doctors, coordinators, and directors to:
  - Add, edit, rename, move, and remove hospital beds and stretchers across all clinical areas (Urgencias, Choque, Observación Adultos/Pediatría, Hospitalización, Terapia Intensiva).
  - Assign and reassign patients to beds dynamically with visual occupancy badges, timers, and triage severity indicators.
  - Modify room, bed number, equipment status (e.g. oxygen, monitor, ventilator), and maintenance state.

### R2. Staff & Subaccount Management in Account Settings
- Provide a dedicated "Gestión de Personal y Subcuentas" panel inside `AccountSettingsModal.tsx` and user configuration.
- Enable full customization to add, edit, deactivate, and delete staff subaccounts (e.g. Betzabé, medical staff, receptionists, nursing team).
- Allow configuring full names, roles, professional licenses (Cédula Profesional), specialty, assigned clinical areas/shifts, and custom quick-switch identities.
- Sync changes instantly with identity selectors, digital signature footers on clinical notes/prescriptions, and role access permissions.

### R3. Physician Workspace & Clinical Interface Overhaul (International Standards)
- Redesign the doctor's interface (`NotaMedicaTab`, `SignosVitalesTab`, `SolicitudesTab`, `RecetaTab`, `Nom004Tab`, and patient clinical hub) based on international clinical ergonomics (Epic Systems, Cerner, NHS digital standards):
  - **Clinical Command Center:** Sticky quick-action bar with one-click SOAP note macros, emergency order triggers, and prescription templates.
  - **Ergonomic Button Layout:** Grouped primary/secondary actions with progressive disclosure to minimize cognitive load and eliminate click fatigue.
  - **Clinical Decision & Evidence Assist:** Fast CIE-10 diagnosis search, drug interaction indicators, and smart reference cards.
  - **Multi-Device Adaptability:** Optimized touch target sizes (WCAG 2.2 compliant) for tablet ward rounds and streamlined dense layouts for desktop workstations.
  - **Google Material 3 Clinical Styling:** Tonal color surfaces, clear typography hierarchy, and elevated status badges for critical patient telemetry.

## Acceptance Criteria

### Build & Integrity
- [ ] TypeScript compiles cleanly with zero errors (`npm run build`).
- [ ] All automated tests pass (`node scripts/test-e2e-suite.mjs`).

### Dynamic Bed Management
- [ ] Users with any assigned clinical/administrative role can create, edit, delete, and reassign beds in the Bed Map UI.
- [ ] Bed states, room locations, and patient assignments persist across page refreshes and sync in real time.

### Staff & Subaccounts Management
- [ ] Staff management UI is accessible within Account Settings.
- [ ] Able to add new staff members, edit existing subaccounts (including Betzabé and custom staff), and remove/deactivate users with immediate state reflection.

### Physician Interface
- [ ] Medical tabs feature the revamped ergonomic layout with sticky quick actions, improved button grouping, and clear clinical data hierarchy.
- [ ] Medical note creation, prescription ordering, and diagnostic request workflows are streamlined with zero functional regressions.

</USER_REQUEST>
