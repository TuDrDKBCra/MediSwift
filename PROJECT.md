# Project: Medi-Swift Dynamic Bed Management, Staff Administration, and Physician UI/UX Overhaul

## Architecture
Medi-Swift is an enterprise-grade emergency department and clinical hospital information system built on React 18, TypeScript, Tailwind CSS, and Firebase/Cloud Firestore.

### Module Boundaries & Data Flow
1. **Bed Management Subsystem (`src/types/beds.ts`, `src/hooks/useBeds.ts`, `src/contexts/BedContext.tsx`, `src/components/census/`)**:
   - Manages dynamic hospital areas (Urgencias, Choque, Observación Adultos, Observación Pediatría, Hospitalización, Terapia Intensiva).
   - Manages real-time beds, stretchers, equipment statuses (O2, Monitor, Ventilator), and maintenance states.
   - Binds bidirectional patient-to-bed allocations, telemetry timers, and transfer logs.
   - Synchronizes via Firestore `/beds` collection, LocalStorage fallback (`mediswift_hospital_beds_v2`), and `BroadcastChannel('mediswift_bed_sync')`.

2. **Staff & Subaccount Administration (`src/types/staff.ts`, `src/hooks/useStaffDirectory.ts`, `src/components/modals/AccountSettingsModal.tsx`, `src/components/modals/IdentitySelectModal.tsx`)**:
   - Dual account architecture: master Firebase Auth accounts (`users/{uid}`) and clinical shift personnel / subaccounts (`staff/{id}`).
   - Full CRUD operations: Add staff, Edit profile, Toggle Active/Inactive status, and Delete staff subaccount.
   - Rich clinical profile attributes: Full Name, Role, Cédula Profesional, Specialty, Assigned Area/Shift, Phone, Quick-Switch status.
   - Propagates identity in real-time across identity switchers, audit trails, and digital signature footers on clinical notes, prescriptions, and legal NOM-004 PDFs.

3. **Physician Workspace & Clinical Command Center (`src/components/clinical/ClinicalCommandCenter.tsx`, `src/components/clinical/TelemetryGlanceBar.tsx`, `src/components/clinical/HistoriaClinicaSuite.tsx`, `src/components/NotaMedicaTab.tsx`, `src/components/SignosVitalesTab.tsx`, `src/components/SolicitudesTab.tsx`, `src/components/RecetaTab.tsx`, `src/components/Nom004Tab.tsx`)**:
   - Sticky Clinical Command Center bar with 1-click SOAP note macros, emergency order bundles, and prescription regimens.
   - Material 3 Clinical styling with tonal surface containers, rounded-2xl cards, and WCAG 2.2 touch-target compliance (>= 44x44px).
   - Real-time physiological telemetry glance bar (Shock index > 0.9 alerts, PAM, Glasgow, allergy shield).
   - Fast CIE-10 diagnosis search, keyboard navigation, and clinical decision assist.

4. **Automated Verification & E2E Test Suite (`scripts/test-e2e-suite.mjs`, `scripts/test-clinical-edge-cases.mjs`, `scripts/test-m3-physician-workspace.mjs`, `scripts/test-challenger-beds-staff.mjs`, `scripts/test-challenger-2-m3.mjs`)**:
   - Requirement-driven, opaque-box multi-tier test suite verifying compilation, bed lifecycle, staff administration, clinical note macros, and pharmacovigilance (186+ assertions passing, 100% success rate).

---

## Feature Inventory
| # | Feature | Description | Milestone | Status |
|---|---------|-------------|-----------|--------|
| 1 | Dynamic Bed Types & Data Model | Define `HospitalBed`, `HospitalAreaConfig`, `BedEquipment`, `BedMaintenanceStatus`, `BedType` interfaces and patient bed attribution | M1 | DONE |
| 2 | Default Hospital Bed Seed | Comprehensive multi-area seed across Urgencias, Choque, Observación Adultos/Pediatría, Hospitalización, UCI | M1 | DONE |
| 3 | Reactive BedContext & Sync Hook | Real-time Firestore `/beds` sync + LocalStorage cache + BroadcastChannel cross-tab synchronization | M1 | DONE |
| 4 | Dynamic Bed Map UI & Area Filter | Replaced static map with reactive multi-area grid, area filtering, and summary statistics | M1 | DONE |
| 5 | Bed Management CRUD Modals | Modals to Add Bed, Edit Bed, Change Area/Room, Update Equipment (O2, Monitor, Ventilator), and Set Maintenance Status | M1 | DONE |
| 6 | Dynamic Patient Bed Assignment & Transfers | Drag/click patient assignment, bed-to-bed transfers, transfer audit logging in `eventosClinicos`, and unassign actions | M1 | DONE |
| 7 | Real-Time Stay Timers & Severity Badges | Elapsed occupancy timers (<4h green, 4-12h amber, >12h red alert) and triage severity badges | M1 | DONE |
| 8 | Multi-Role Bed Access Permissions | Unrestricted bed management access across reception, nursing, medical doctors, coordinators, and directors | M1 | DONE |
| 9 | Staff Data Model Enhancement | Extended `StaffMember` schema with `cedulaProfesional`, `especialidad`, `turno`, `telefono`, `isQuickSwitch`, `areasAsignadas` | M2 | DONE |
| 10 | Staff Directory State & Storage | Firestore `/staff` sync + LocalStorage + full CRUD actions (addStaff, updateStaff, toggleActive, deleteStaff) in `useStaffDirectory` | M2 | DONE |
| 11 | AccountSettingsModal Subaccount Panel | Dedicated "Gestión de Personal y Subcuentas" tab with staff directory table, role chips, and action menus | M2 | DONE |
| 12 | Staff Add / Edit / Delete Modals | Interactive dialogs with validation for creating, modifying, and deactivating/deleting staff profiles | M2 | DONE |
| 13 | Real-Time Identity Sync | Instant reflection in `IdentitySelectModal`, quick-switcher, and presence registry | M2 | DONE |
| 14 | Dynamic Clinical Digital Signatures | Automated injection of active staff's Cédula Profesional and Specialty into notes, prescriptions, and NOM-004 PDFs | M2 | DONE |
| 15 | Sticky Clinical Command Center Bar | Fixed quick-action bar with 6 SOAP macros, 4 emergency bundles, and 5 prescription quick regimens | M3 | DONE |
| 16 | Real-Time Telemetry Glance Bar | Elevated status bar with Shock Index (>0.9 alert), PAM, SpO2, Temp, Glasgow, and allergy shield | M3 | DONE |
| 17 | Ergonomic Dual-Pane & Anchor Nav | Wide-screen 2-column layout for clinical notes with floating section quick-jump pills | M3 | DONE |
| 18 | Fast CIE-10 Search & Decision Assist | Instant keyboard-navigable CIE-10 search chips, emergency frequent list, and drug interaction alerts | M3 | DONE |
| 19 | Material 3 Clinical Styling & WCAG 2.2 | M3 tonal containers, elevated badges, rounded-2xl cards, and >= 44x44px touch targets | M3 | DONE |
| 20 | E2E Testing Suite Track | Automated test cases covering Bed Management (M16), Staff Administration (M17), and Physician Workspace (M18) | M4 | DONE |

---

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| 1 | M1: Dynamic Hospital Bed Management | Implement `src/types/beds.ts`, `src/constants/bedSeed.ts`, `src/hooks/useBeds.ts`, `src/contexts/BedContext.tsx`, `HospitalBedMap.tsx`, `BedModals.tsx`, `PatientBanner.tsx`, `PatientsView.tsx`, and `App.tsx` | none | DONE |
| 2 | M2: Staff & Subaccount Administration (CRUD) | Implement `src/types/staff.ts`, update `src/hooks/useStaffDirectory.ts`, create `StaffAdminPanel.tsx` in `AccountSettingsModal.tsx`, connect `IdentitySelectModal.tsx` and digital signatures in `NotaMedicaTab`, `RecetaTab`, `clinicalPdfEngine.ts` | none | DONE |
| 3 | M3: Physician Workspace & Clinical UI/UX Overhaul | Implement `ClinicalCommandCenter.tsx`, `TelemetryGlanceBar.tsx`, enhance `HistoriaClinicaSuite.tsx`, `SignosVitalesTab.tsx`, `SolicitudesTab.tsx`, `RecetaTab.tsx`, `Nom004Tab.tsx`, `Cie10Search.tsx` | none | DONE |
| 4 | M4: E2E Testing Track & Final Acceptance Verification | Add Modules M16 (Beds), M17 (Staff), M18 (Clinical Command Center) to `scripts/test-e2e-suite.mjs`, run all tests, verify `npm run build`, publish `TEST_READY.md` | M1, M2, M3 | DONE |

---

## Code Layout
- `src/types/beds.ts` — Bed management interfaces, areas, equipment, and state definitions.
- `src/constants/bedSeed.ts` — Comprehensive default seed for 6 hospital clinical areas.
- `src/hooks/useBeds.ts` — Reactive hook with Firestore `/beds` listener, LocalStorage cache, and BroadcastChannel sync.
- `src/contexts/BedContext.tsx` — Global React context provider for bed management.
- `src/components/census/HospitalBedMap.tsx` — Dynamic bed census grid, filters, and statistics.
- `src/components/census/BedModals.tsx` — Add, Edit, Delete, Assign Patient, and Maintenance dialogs.
- `src/types/staff.ts` — Comprehensive staff subaccount interfaces and role definitions.
- `src/hooks/useStaffDirectory.ts` — Staff management hook with full CRUD and persistence.
- `src/components/modals/AccountSettingsModal.tsx` — Settings modal containing "Gestión de Personal y Subcuentas" panel.
- `src/components/modals/IdentitySelectModal.tsx` — Real-time staff identity selector.
- `src/components/clinical/ClinicalCommandCenter.tsx` — Sticky quick-action bar with SOAP macros and emergency orders.
- `src/components/clinical/TelemetryGlanceBar.tsx` — Persistent hemodynamic alerts and telemetry glance bar.
- `src/components/clinical/HistoriaClinicaSuite.tsx` — Material 3 clinical note suite with progressive disclosure and anchor navigation.
- `src/components/NotaMedicaTab.tsx` — Physician note tab.
- `src/components/SignosVitalesTab.tsx` — Vital signs tab with WCAG 2.2 touch targets and M3 styling.
- `src/components/SolicitudesTab.tsx` — Diagnostic orders tab with emergency bundle triggers.
- `src/components/RecetaTab.tsx` — Prescriptions tab with quick regimens and pharmacovigilance.
- `scripts/test-e2e-suite.mjs` — Comprehensive master E2E test suite.
- `TEST_READY.md` — Verified test suite publishing artifact.
