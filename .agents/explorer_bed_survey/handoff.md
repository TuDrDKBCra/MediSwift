# Handoff Report — Bed Management Survey & Architecture

**Agent:** Bed Management Explorer (`explorer_bed_survey`)  
**Timestamp:** 2026-08-25T07:02:00Z  
**Target File:** `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_bed_survey\handoff.md`  
**Handoff Type:** Hard (Survey task complete)  

---

## 1. Observation

1. **Static Bed Definitions in `HospitalBedMap.tsx`:**
   - File: `src/components/census/HospitalBedMap.tsx:22-78`.
   - `HOSPITAL_AREAS` is a static JavaScript constant containing only 4 areas:
     - `triage` (TR-01 to TR-04, 4 beds)
     - `urgencias` (U-01 to U-05 + CHOQUE-1, 6 beds)
     - `observacion` (OBS-01 to OBS-04, 4 beds)
     - `piso` (H-101 to H-105, 5 beds)
   - Missing required clinical areas: **Terapia Intensiva (UCI / UTI)**, and separate **Observación Adultos** vs. **Observación Pediatría**.

2. **Synthetic Patient Slicing:**
   - File: `src/components/census/HospitalBedMap.tsx:104-134`.
   - Patients are artificially assigned to beds by filtering `activePatients` by string status (`estado === 'Registrado'`, `estado === 'En consulta'`, etc.) and matching array indices (`matchedPatients[index] || null`).
   - There is no real patient-to-bed binding, no patient `camaId`, and no bed `patientId`.

3. **Missing Bed Attribution on `Patient` Interface:**
   - File: `src/types.ts:30-63`.
   - The `Patient` interface lacks `camaId`, `camaLabel`, `areaId`, `habitacion`, and `fechaAsignacionCama`.

4. **Missing Bed Persistence & State Store:**
   - No Firestore collection exists for beds (`/beds`).
   - No `useBeds` hook, `BedContext`, or local storage sync mechanism exists in `src/hooks/` or `src/contexts/`.

5. **Permissions & Role Configuration:**
   - File: `src/constants/permissions.ts:4`.
   - `CAN_EDIT_BEDS = 'editBeds'` exists as an isolated constant but is not attached to `AppAction` in `src/types/auth.ts` or checked in any component.
   - Requirement R1 requires all clinical and administrative roles (reception, nursing, medical doctors, coordinators, directors, administrators) to manage and reassign beds dynamically.

6. **Automated Test Baseline & Build Health:**
   - Command: `node scripts/test-e2e-suite.mjs` exited with code 0 (52/52 test cases passing across 15 modules).
   - Command: `npm run build` exited with code 0 (TypeScript compilation clean, Vite bundle generated in `dist/`).

---

## 2. Logic Chain

1. **Step 1 (Static to Reactive):** Because `HospitalBedMap.tsx` currently relies on hardcoded arrays and index slicing, any bed addition, renaming, equipment modification, or patient transfer in the real hospital cannot be represented. Creating a dedicated data model (`HospitalBed`, `HospitalAreaConfig`, `BedEquipment`, `BedMaintenanceStatus`) and reactive state layer (`BedContext` + `useBeds` hook) will allow dynamic real-time updates.
2. **Step 2 (Bidirectional Patient-Bed Link):** Adding `camaId`, `camaLabel`, `areaId`, `habitacion`, and `fechaAsignacionCama` to `Patient` (`src/types.ts`), alongside `patientId`, `patientNombre`, `patientPrioridad`, `assignedAt` on `HospitalBed`, guarantees bidirectional data consistency between `/patients` and `/beds` collections.
3. **Step 3 (Multi-Tier Persistence):** Using Firestore collection `/beds` with real-time `onSnapshot`, coupled with a `localStorage` cache (`mediswift_hospital_beds_v2`) and `BroadcastChannel` (`mediswift_bed_sync`), guarantees instant zero-latency UI rendering on page refresh, offline support, and cross-tab synchronization.
4. **Step 4 (Clinical Ergonomics):** Providing interactive modals for Add Bed, Edit Bed, Assign Patient, Transfer Bed, and Quick Status Change (Ready, Cleaning, Maintenance, Reserved), complete with visual equipment badges (Oxygen, Monitor, Ventilator) and real-time stay timers, satisfies all clinical workflow requirements across reception, nursing, doctors, coordinators, and directors.
5. **Step 5 (Regression Prevention):** Adding Module `M16: Gestión Dinámica de Camas y Censo` to `scripts/test-e2e-suite.mjs` will verify the entire bed lifecycle automatically and maintain 100% test pass integrity.

---

## 3. Caveats

1. **Initial Cloud Firestore State:** In a brand new or empty Firebase instance, `/beds` collection may initially have zero documents. The `useBeds` hook must include automatic seeding from `src/constants/bedSeed.ts` when empty.
2. **Legacy Patient Records:** Existing patients in Firestore might not have `camaId` populated. The system must gracefully handle unassigned patients and provide 1-click assignment.
3. **Multi-Bed Rooms:** Hospital rooms like "Habitación 101" can contain multiple beds (e.g. "H-101-A", "H-101-B"). The model separates `room` (room name/number) from `label` (bed name) and `code` (unique short identifier) to support single and multi-bed configurations.

---

## 4. Conclusion

The bed management architecture has been fully surveyed, scoped, and designed. The recommended implementation consists of:
1. Creating `src/types/beds.ts` with comprehensive bed, area, equipment, and maintenance types.
2. Updating `src/types.ts` to include optional bed attribution fields on `Patient`.
3. Creating `src/constants/bedSeed.ts` with initial beds across all 6 clinical areas (Urgencias, Choque, Observación Adultos, Observación Pediatría, Hospitalización, Terapia Intensiva).
4. Creating `src/hooks/useBeds.ts` and `src/contexts/BedContext.tsx` for Firestore `/beds` real-time sync + LocalStorage + BroadcastChannel.
5. Upgrading `src/components/census/HospitalBedMap.tsx` and creating `src/components/census/BedModals.tsx` with full CRUD, patient assignment, bed transfer, stay timers, and equipment badges.
6. Updating `src/components/layout/PatientBanner.tsx` and `src/views/PatientsView.tsx` to surface bed indicators and quick-transfer actions.
7. Adding Module `M16` to `scripts/test-e2e-suite.mjs` to test all bed CRUD and assignment operations.

---

## 5. Verification Method

To independently verify these findings:
1. **Inspect Static Map:** View `src/components/census/HospitalBedMap.tsx:22-78` and `:104-134` to verify the static array and synthetic matching logic.
2. **Inspect Patient Model:** View `src/types.ts:30-63` to confirm the absence of bed fields.
3. **Inspect Permissions:** View `src/constants/permissions.ts:4` to verify `CAN_EDIT_BEDS`.
4. **Run E2E Test Suite:** Execute `node scripts/test-e2e-suite.mjs` in project root; verify 52/52 test cases pass.
5. **Run TypeScript & Vite Build:** Execute `npm run build` in project root; verify successful build.
6. **Detailed Analysis Document:** Read full architectural design in `.agents/explorer_bed_survey/analysis.md`.
