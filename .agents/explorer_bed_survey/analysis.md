# Comprehensive Architectural Investigation: Hospital Bed Management System

**Project:** MedicaCiudad (Medi-Swift Hospital EMR)  
**Date:** 2026-08-25  
**Author:** Bed Management Explorer  
**Status:** Completed Analysis  

---

## 1. Executive Summary

The current hospital bed survey in the MedicaCiudad codebase reveals that while a visual **Hospital Bed Map** (`src/components/census/HospitalBedMap.tsx`) and a navigation toggle in `src/views/PatientsView.tsx` exist, the system is presently **static, decoupled from patient records, and non-interactive**:

1. **Hardcoded Beds & Areas:** All clinical areas and beds are defined in a static constant array (`HOSPITAL_AREAS`) with hardcoded IDs (`TR-01..04`, `U-01..05`, `CHOQUE-1`, `OBS-01..04`, `H-101..105`).
2. **Synthetic Patient Mapping:** The current implementation arbitrarily assigns patients to beds by simply slicing the `activePatients` list based on patient status string matches (e.g. any patient in `'En consulta'` is placed into `U-01`, `U-02`, etc., sequentially), without actual bed assignment tracking.
3. **No Bed CRUD or Customization:** Users cannot add new beds or stretchers, edit labels, change room designations, move beds between areas, or configure equipment (oxygen, monitors, ventilators).
4. **Missing Key Clinical Areas:** Missing dedicated operational areas such as **Terapia Intensiva (UCI / UTI)** and separate **Observación Adultos** vs. **Observación Pediatría**.
5. **No Persistent Bed Store:** There is no Firestore collection (`/beds`), no local storage synchronization, no `BedContext`, and no `camaId`/`habitacion` attributes on the `Patient` model.
6. **All-Role Operational Requirement:** The clinical workflow requires reception, nursing, medical doctors, insurance coordinators, administrators, and directors to create, edit, move, reassign, and release beds in real time.

This report provides the full architectural blueprint, schema definitions, reactive state patterns, dynamic CRUD workflows, patient assignment lifecycles, and verification strategies to implement dynamic Bed Management seamlessly.

---

## 2. Current Codebase Investigation

### 2.1 Component Analysis: `HospitalBedMap.tsx`
* **File Location:** `src/components/census/HospitalBedMap.tsx` (288 lines)
* **Current Area Definitions:**
  ```typescript
  const HOSPITAL_AREAS: AreaDefinition[] = [
    { id: 'triage', name: 'Triage & Admisión', capacity: 6, beds: [{ bedId: 'TR-01', label: 'Silla Triage 1' }, ...] },
    { id: 'urgencias', name: 'Urgencias & Choque', capacity: 8, beds: [{ bedId: 'U-01', label: 'Cama Urgencias 1' }, ...] },
    { id: 'observacion', name: 'Observación Hospitalaria', capacity: 6, beds: [{ bedId: 'OBS-01', label: 'Cama Observación 1' }, ...] },
    { id: 'piso', name: 'Hospitalización Piso', capacity: 8, beds: [{ bedId: 'H-101', label: 'Habitación 101' }, ...] },
  ];
  ```
* **Flaws in Patient Association (Lines 104-134):**
  ```typescript
  if (area.id === 'triage') {
    matchedPatients = activePatients.filter(p => p.estado === 'Registrado' || p.estado === 'En toma de signos vitales' || p.estado === 'Espera Triage');
  } else if (area.id === 'urgencias') {
    matchedPatients = activePatients.filter(p => p.estado === 'En consulta' || p.estado === 'En Consulta');
  } else if (area.id === 'observacion') {
    matchedPatients = activePatients.filter(p => p.estado === 'En espera de medicamentos' || p.estado === 'En sala de espera' || p.estado === 'Ambulatorio');
  } else {
    matchedPatients = activePatients.filter(p => p.estado === 'Hospitalizado' || p.estado === 'Pendiente de autorización' || p.estado === 'Espera Aseguradora');
  }
  const bedSlots = area.beds.map((bed, index) => ({ ...bed, patient: matchedPatients[index] || null }));
  ```
  *Consequence:* Patients are arbitrarily distributed across bed cards. If 3 patients are in consultation, they take the first 3 beds of Urgencias, even if they are in different rooms or stretchers.

* **Hours of Stay Calculation (Lines 80-98):**
  * `computeHoursOfStay` calculates elapsed hours from `pat.fechaIngreso` and `pat.horaRecepcion`.
  * Thresholds: `< 4h` (emerald), `4-12h` (amber), `> 12h` (red alert).
  * *Improvement needed:* Bed stay timer should track both total hospital stay AND specific bed occupancy time (`assignedAt`).

### 2.2 Patient Model: `src/types.ts`
* **File Location:** `src/types.ts` (142 lines)
* The `Patient` interface currently contains demographic, clinical, and financial fields:
  ```typescript
  export interface Patient {
    id: string;
    nombre: string;
    fechaIngreso: string;
    horaRecepcion?: string;
    prioridad: 'Rojo' | 'Amarillo' | 'Verde';
    estado: PatientEstado;
    aseguradora: string;
    edad: number;
    // ...
    hospitalizado?: boolean;
    altaMotivo?: AltaMotivo;
    eventosClinicos?: ClinicalEvent[];
    hospitalizaciones?: Hospitalizacion[];
  }
  ```
* **Missing Attributes:**
  - `camaId?: string;` (ID of the assigned bed document)
  - `camaLabel?: string;` (Display name, e.g. "Cama Urgencias 3", "Camilla Choque 1")
  - `areaId?: string;` (Clinical area ID, e.g. "urgencias", "choque", "observacion_adultos", "hospitalizacion", "uci")
  - `habitacion?: string;` (Room or cubicle number, e.g. "Hab. 102", "Cubículo 4")
  - `fechaAsignacionCama?: string;` (ISO string timestamp of when patient was placed in this specific bed)

### 2.3 Permissions & Access Control: `src/constants/permissions.ts`
* **File Location:** `src/constants/permissions.ts` (226 lines)
* Line 4 currently declares:
  ```typescript
  export const CAN_EDIT_BEDS = 'editBeds';
  ```
  However, this constant was not wired into `AppAction` in `src/types/auth.ts` or utilized in UI components.
* Requirement R1 specifies that **all operational roles** (receptionist, nursing, doctors, surgeons, specialists, coordinators, administrators, and directors) should be empowered to manage and reassign beds dynamically, eliminating administrative bottlenecks in clinical care.

### 2.4 Integration Touchpoints
1. `src/views/PatientsView.tsx`: Features a tab toggle between `Mapa de Camas` and `Directorio Completo`.
2. `src/components/layout/PatientBanner.tsx`: Top header bar with patient information and status transitions. Lacks bed assignment indicators and quick-transfer actions.
3. `src/components/layout/PatientSidebar.tsx`: Urgencias patient queue list. Lacks bed tags.
4. `src/components/ReceptionModal.tsx`: Admission modal where initial bed/stretcher assignment can be selected.
5. `src/components/analytics/AnalyticsExecutiveCockpit.tsx`: Hardcodes 16 total beds (`camasOcupadas / 16`) for hospital occupancy calculations.

---

## 3. Clinical Data Model & Interfaces

To support dynamic bed CRUD, patient assignment, equipment tracking, and multi-area management, the following TypeScript data model is established:

```typescript
export type ClinicalAreaId =
  | 'urgencias'
  | 'choque'
  | 'observacion_adultos'
  | 'observacion_pediatria'
  | 'hospitalizacion'
  | 'terapia_intensiva';

export type BedType = 'cama' | 'camilla' | 'cuna' | 'incubadora' | 'sillon_triage';

export type BedMaintenanceStatus =
  | 'disponible'       // Clean and ready for patient
  | 'ocupada'          // Currently occupied by an active patient
  | 'limpieza'         // Housekeeping sanitization in progress
  | 'mantenimiento'    // Out of order / maintenance
  | 'reservada';       // Reserved for incoming transfer / ambulance

export interface BedEquipment {
  hasOxygen: boolean;        // Wall oxygen line or mobile tank
  hasMonitor: boolean;       // Multivariable vital signs monitor
  hasVentilator: boolean;    // Mechanical ventilator / CPAP
  hasInfusionPump: boolean;  // Infusion pump
  hasSuction: boolean;       // Wall vacuum / suction
  hasDefibrillator: boolean; // Defibrillator / crash cart nearby
}

export interface HospitalBed {
  id: string;                         // Unique ID (e.g. "bed_urg_01", "bed_h101")
  code: string;                       // Short code (e.g. "U-01", "CH-01", "H-101", "UCI-01")
  label: string;                      // Display name (e.g. "Cama Urgencias 1", "Habitación 101")
  areaId: ClinicalAreaId;             // Clinical area
  room: string;                       // Room / Cubicle name (e.g. "Cubículo 1", "Piso 1 - Hab 101")
  type: BedType;                      // Bed, stretcher, crib, incubator
  status: BedMaintenanceStatus;       // Operational state
  equipment: BedEquipment;           // Available medical equipment
  
  // Patient association
  patientId?: string | null;          // Folio of current patient
  patientNombre?: string | null;      // Cached patient name for quick rendering
  patientPrioridad?: 'Rojo' | 'Amarillo' | 'Verde' | null;
  patientEstado?: string | null;
  assignedAt?: string | null;         // ISO timestamp of bed placement
  assignedBy?: string | null;         // Staff name who assigned patient
  
  notes?: string;                     // Clinical notes (e.g. "Aislamiento por contacto")
  order: number;                      // Display order in the grid
  updatedAt?: string;                 // Last updated timestamp
  updatedBy?: string;                 // User ID or staff name
}

export interface HospitalAreaConfig {
  id: ClinicalAreaId;
  name: string;
  shortName: string;
  badgeClass: string;
  borderClass: string;
  description: string;
  iconName: string;
  defaultCapacity: number;
}
```

### 3.1 Standard Clinical Areas Definition

| Area ID | Area Name | Standard Beds / Stretchers | Purpose |
| :--- | :--- | :--- | :--- |
| `urgencias` | **Urgencias Generales** | U-01 to U-06 (Camillas) | Acute triage, emergency consultations, prompt stabilization |
| `choque` | **Choque y Reanimación** | CHOQUE-01, CHOQUE-02 | Critical trauma, ACLS resuscitation, advanced airway |
| `observacion_adultos` | **Observación Adultos** | OBS-A01 to OBS-A04 | Adult clinical evaluation and IV therapy (< 24h) |
| `observacion_pediatria` | **Observación Pediatría** | OBS-P01 to OBS-P03 (Cunas/Camillas) | Pediatric observation, hydration, nebulization |
| `hospitalizacion` | **Hospitalización Piso** | H-101 to H-108 (Habitaciones) | Medical & surgical inpatient care, private suites |
| `terapia_intensiva` | **Terapia Intensiva (UCI / UTI)** | UCI-01 to UCI-03 | Intensive Care, continuous hemodynamic monitoring & mechanical ventilation |

---

## 4. Dynamic CRUD Architecture

### 4.1 CRUD Capabilities Specification

```
┌────────────────────────────────────────────────────────────────────────┐
│                   HOSPITAL BED MANAGEMENT ACTIONS                      │
├────────────────────────────────────────────────────────────────────────┤
│ 1. CREATE:   Add Bed/Stretcher (Code, Name, Area, Room, Type, Equipment)│
│ 2. READ:     Live Bed Grid (Filters by Area, Status, Triage, Search)   │
│ 3. UPDATE:   Edit Bed details, Equipment toggles, Maintenance Status   │
│ 4. MOVE:     Transfer Bed to another Clinical Area / Change Order      │
│ 5. ASSIGN:   Direct Patient Assignment from Census / Reception Picker   │
│ 6. TRANSFER: Transfer Patient from Bed A -> Bed B (+ Clinical Event)  │
│ 7. RELEASE:  Discharge / Release Patient -> Auto mark "En Limpieza"    │
│ 8. DELETE:   Remove Bed (Protected: cannot delete occupied bed)         │
└────────────────────────────────────────────────────────────────────────┘
```

### 4.2 Interactive Modals Hierarchy
1. **`BedManagementModal.tsx` / `BedFormModal.tsx`**:
   - Fields: Bed code (`code`), Display name (`label`), Area selector (`areaId`), Room/Cubicle (`room`), Type (`type`), Equipment switches (`hasOxygen`, `hasMonitor`, `hasVentilator`, `hasInfusionPump`, `hasSuction`, `hasDefibrillator`), Maintenance status (`disponible`, `limpieza`, `mantenimiento`, `reservada`), Notes (`notes`).
2. **`BedAssignmentModal.tsx`**:
   - Lists active hospital patients without an assigned bed (or allowing reassignment).
   - Search by patient name or folio.
   - 1-click patient assignment with automatic status update.
3. **`BedTransferModal.tsx`**:
   - Allows selecting an occupied bed and picking an available destination bed across any clinical area.
   - Automatically writes an audit event to the patient's `eventosClinicos` array:
     `"Traslado de Cama: Cama Urgencias 1 (Urgencias) ➔ Habitación 102 (Hospitalización)"`.
4. **`BedStatusChangeModal.tsx` / Quick Actions Popover**:
   - 1-click status transitions: Mark as Ready (`🟢 Disponible`), Cleaning (`🧹 En Limpieza`), Maintenance (`🔧 Fuera de Servicio`), or Reserved (`📌 Reservada`).

---

## 5. Dynamic Patient Assignment & Real-Time Telemetry

### 5.1 Real-Time Stay Timers
Each bed card computes two key metrics:
1. **Bed Occupancy Duration:** Elapsed time since `bed.assignedAt` (e.g. `2h 15m en cama`).
2. **Total Hospital Stay:** Elapsed time since `pat.fechaIngreso` and `pat.horaRecepcion` (e.g. `5h estancia total`).
* **Visual Alerts:**
  - `< 4 horas`: Normal / Green badge (`bg-emerald-500/15 text-emerald-600 border-emerald-500/30`)
  - `4 - 12 horas`: Moderate / Amber badge (`bg-amber-500/15 text-amber-600 border-amber-500/30`)
  - `> 12 horas`: Prolonged / Red alert badge (`bg-red-500/15 text-red-600 border-red-500/30 animate-pulse`)

### 5.2 Visual Occupancy Badges & Equipment Badges
* **Triage Severity:**
  - `Rojo`: Emergency / Red pill with ring animation.
  - `Amarillo`: Urgent / Amber pill.
  - `Verde`: Non-urgent / Emerald pill.
* **Equipment Badges:**
  - `O2` (Oxygen): Cyan pill with oxygen tank/wind icon.
  - `ECG/Mon` (Telemetry): Violet pill with activity monitor pulse icon.
  - `VENT` (Ventilator): Rose pill with lungs/fan icon.
  - `BOMBA` (Infusion Pump): Indigo pill.
* **Maintenance Badges:**
  - `🟢 Disponible`: Green status badge.
  - `👤 Ocupada`: Slate/Blue badge with patient name and diagnosis.
  - `🧹 Limpieza`: Yellow warning badge ("En desinfección").
  - `🔧 Mantenimiento`: Red badge ("Fuera de servicio").
  - `📌 Reservada`: Purple badge ("Reservada para ingreso").

---

## 6. Persistence & Synchronization Architecture

### 6.1 Multi-Tier Persistence Strategy
1. **Firestore Collection (`/beds`):**
   - Each bed is stored as a document: `/beds/{bedId}`.
   - Real-time `onSnapshot` listener captures additions, edits, deletions, and patient movements across all connected workstations instantly.
2. **Local Storage Fallback & Hydration Cache:**
   - Key: `mediswift_hospital_beds_v2`.
   - On initial page load or in offline/demo mode, the app immediately hydrates from `localStorage` without waiting for network requests, providing zero-latency rendering.
3. **Cross-Tab Synchronization (`BroadcastChannel`):**
   - Channel: `mediswift_bed_sync`.
   - Broadcasts immediate update notifications across multiple browser tabs/windows.
4. **Seed System (`src/constants/bedSeed.ts`):**
   - If `/beds` collection in Firestore is empty on initial boot, the app seeds default beds across all 6 clinical areas automatically.

### 6.2 Atomic State Synchronization Pattern
When assigning a patient to a bed:
```typescript
// 1. Update Bed document in /beds/{bedId}
await setDoc(doc(db, 'beds', bedId), {
  status: 'ocupada',
  patientId: patient.id,
  patientNombre: patient.nombre,
  patientPrioridad: patient.prioridad,
  patientEstado: patient.estado,
  assignedAt: new Date().toISOString(),
  assignedBy: staffName,
  updatedAt: new Date().toISOString(),
}, { merge: true });

// 2. Update Patient document in /patients/{patientId}
await setDoc(doc(db, 'patients', patient.id), {
  camaId: bedId,
  camaLabel: bed.label,
  areaId: bed.areaId,
  habitacion: bed.room,
  fechaAsignacionCama: new Date().toISOString(),
  updatedAt: serverTimestamp(),
}, { merge: true });
```

When releasing/discharging a patient:
```typescript
// 1. Release Bed and mark for cleaning
await setDoc(doc(db, 'beds', bedId), {
  status: 'limpieza',
  patientId: null,
  patientNombre: null,
  patientPrioridad: null,
  patientEstado: null,
  assignedAt: null,
  notes: 'Pendiente de sanitización',
  updatedAt: new Date().toISOString(),
}, { merge: true });

// 2. Remove bed attribution from Patient
await setDoc(doc(db, 'patients', patient.id), {
  camaId: null,
  camaLabel: null,
  areaId: null,
  habitacion: null,
  updatedAt: serverTimestamp(),
}, { merge: true });
```

---

## 7. Quality Assurance & Test Strategy

### 7.1 Existing Test Suite Analysis
* The existing test runner (`scripts/test-e2e-suite.mjs`) successfully executes **52 test cases** across Modules M01 to M15 and Tier 4, with **100% pass rate**.
* The build pipeline (`npm run build`) builds with 0 errors via `tsc -b && vite build`.

### 7.2 Dedicated Bed Management Test Module (`M16`)
A comprehensive set of test cases will be integrated into the test runner:
* **TC-53:** Initial Bed Seeding & Area Capacity Verification (Urgencias, Choque, Obs Adultos, Obs Pediatría, Hospitalización, UCI).
* **TC-54:** Dynamic Bed Creation (CRUD: Create with equipment attributes and custom room).
* **TC-55:** Bed Editing & Rename (Update code, label, room, equipment toggles).
* **TC-56:** Bed Area Relocation / Move (Move bed between clinical areas).
* **TC-57:** Dynamic Patient Assignment (Bidirectional synchronization between Bed and Patient records).
* **TC-58:** Bed Transfer (Transfer patient between beds + audit event generation in `eventosClinicos`).
* **TC-59:** Patient Discharge & Bed Sanitization Lifecycle (`ocupada` ➔ `limpieza` ➔ `disponible`).
* **TC-60:** Stay Timer Calculation & Triage Severity Classification.

---

## 8. Summary of Findings & Next Steps

| Component / File | Current State | Planned Transformation |
| :--- | :--- | :--- |
| `src/types.ts` | No bed fields on `Patient` | Add `camaId`, `camaLabel`, `areaId`, `habitacion`, `fechaAsignacionCama` |
| `src/types/beds.ts` *(New)* | Does not exist | Create comprehensive TypeScript types for Beds, Equipment, Areas, and Maintenance |
| `src/constants/bedSeed.ts` *(New)* | Does not exist | Create seed dataset with all 6 clinical areas and default beds |
| `src/hooks/useBeds.ts` *(New)* | Does not exist | Real-time Firestore + LocalStorage + BroadcastChannel synchronization hook |
| `src/contexts/BedContext.tsx` *(New)* | Does not exist | Global React Context provider for state sharing across the entire app |
| `src/components/census/HospitalBedMap.tsx` | Static array with fake patient slicing | Upgrade to dynamic, interactive management canvas with search, area filtering, and quick actions |
| `src/components/census/BedModals.tsx` *(New)* | Does not exist | Modals for Add Bed, Edit Bed, Assign Patient, Transfer Bed, and Change Status |
| `src/components/layout/PatientBanner.tsx` | No bed display or assignment action | Add Bed/Room badge, click to reassign/transfer bed directly |
| `src/views/PatientsView.tsx` | Passes static data to Bed Map | Wire into `BedContext` / `useBeds` |
| `scripts/test-e2e-suite.mjs` | 52 passing tests | Add Module `M16: Gestión Dinámica de Camas` to maintain 100% automated test coverage |
