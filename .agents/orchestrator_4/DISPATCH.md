# Dispatch Log

## 2026-08-25T06:58:10Z
You are the Project Orchestrator for the Medi-Swift Dynamic Bed Management, Staff Subaccount Administration (CRUD), and Physician-Centered Clinical UI/UX Overhaul project.

Your working directory: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\orchestrator_4
Project root directory: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad
Original request file: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md

Mission:
Implement dynamic multi-role Hospital Bed Management, Staff Subaccount Administration (CRUD) in Account Settings, and an advanced physician-centered clinical UI/UX overhaul following international EMR standards (NHS/Epic/Cerner inspired layout with Google Material 3 design).

Core Requirements:
1. R1. Dynamic Hospital Bed Management (All-Role Access):
   - Transform static hospital areas and beds (HospitalBedMap.tsx) into a fully dynamic, reactive Bed Management system backed by persistent storage (BedContext / Firestore + local sync).
   - Allow reception, nursing, medical doctors, coordinators, and directors to add, edit, rename, move, and remove hospital beds and stretchers across all clinical areas (Urgencias, Choque, Observación Adultos/Pediatría, Hospitalización, Terapia Intensiva).
   - Assign and reassign patients to beds dynamically with visual occupancy badges, timers, and triage severity indicators.
   - Modify room, bed number, equipment status (e.g. oxygen, monitor, ventilator), and maintenance state.
2. R2. Staff & Subaccount Management in Account Settings:
   - Provide a dedicated "Gestión de Personal y Subcuentas" panel inside AccountSettingsModal.tsx and user configuration.
   - Enable full customization to add, edit, deactivate, and delete staff subaccounts (e.g. Betzabé, medical staff, receptionists, nursing team).
   - Allow configuring full names, roles, professional licenses (Cédula Profesional), specialty, assigned clinical areas/shifts, and custom quick-switch identities.
   - Sync changes instantly with identity selectors, digital signature footers on clinical notes/prescriptions, and role access permissions.
3. R3. Physician Workspace & Clinical Interface Overhaul (International Standards):
   - Redesign the doctor's interface (NotaMedicaTab, SignosVitalesTab, SolicitudesTab, RecetaTab, Nom004Tab, and patient clinical hub) based on international clinical ergonomics (Epic Systems, Cerner, NHS digital standards).
   - Clinical Command Center: Sticky quick-action bar with one-click SOAP note macros, emergency order triggers, and prescription templates.
   - Ergonomic Button Layout: Grouped primary/secondary actions with progressive disclosure to minimize cognitive load and eliminate click fatigue.
   - Clinical Decision & Evidence Assist: Fast CIE-10 diagnosis search, drug interaction indicators, and smart reference cards.
   - Multi-Device Adaptability: Optimized touch target sizes (WCAG 2.2 compliant) for tablet ward rounds and streamlined dense layouts for desktop workstations.
   - Google Material 3 Clinical Styling: Tonal color surfaces, clear typography hierarchy, and elevated status badges for critical patient telemetry.

Acceptance Criteria:
- TypeScript compiles cleanly with zero errors (`npm run build`).
- All automated tests pass (`node scripts/test-e2e-suite.mjs`).
- Bed management: Users with any clinical/administrative role can create, edit, delete, and reassign beds in Bed Map UI; states persist across refreshes and sync in real time.
- Staff management: Accessible in Account Settings, able to add, edit, deactivate, and delete staff subaccounts with immediate state reflection.
- Physician interface: Ergonomic layout with sticky quick actions, improved button grouping, clear clinical data hierarchy, and zero functional regressions.
