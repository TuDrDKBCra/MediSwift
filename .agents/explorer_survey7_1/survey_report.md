# MediSwift Codebase Survey Report: Routing, Auth & Patient/Queue Data Models
**Author**: `explorer_survey7_1`  
**Date**: 2026-09-18  
**Scope**: Architecture & Routing, Authentication Guards, Public Kiosk (`/kiosco/:id`) Implementation, Patient, Admission, Urgencias, and Queue Data Models in Firestore & TypeScript.

---

## Executive Summary

1. **Routing Architecture**: MediSwift is currently a pure Single Page Application (SPA) utilizing **state-driven and query/hash navigation** (`useAppNavigation`) rather than `react-router-dom` (which is not installed in `package.json`). All views are orchestrated inside `App.tsx` and `AppMainContent.tsx` based on `activeSection`, `selectedPatientId`, and `activeTab`.
2. **Authentication Guards**: Global authentication is enforced by `AppSecurityBoundary` in `src/components/layout/AppSecurityBoundary.tsx`. If `isAuthenticated` is false or the profile/role is unverified, `AppSecurityBoundary` unconditionally halts rendering and displays `<LoginScreen />` or `<SplashScreen />`.
3. **Public Kiosk Route (`/kiosco/:id`) Blueprint**:
   - To prevent triggering the global authentication redirect, route detection for `/kiosco/:id` (along with `?kiosco=:id` and `#/kiosco/:id`) **must evaluate at the top level of `App.tsx` before `<AppSecurityBoundary>`**, rendering an unauthenticated, sandboxed `<PublicKioskView />`.
   - **Critical Security Constraint (Zero Clinical Leakage)**: Firestore security rules currently enforce `allow read: if isActiveUser();` on `/patients/{patientId}`. Firestore does **not** support field-level read security rules; granting public read to `/patients` would expose the entire confidential medical file (NOM-004 notes, diagnoses, CIE-10, vital signs, CURP). The recommended architecture introduces a dedicated public projection collection `/public_kiosk/{id}` (or an unauthenticated cloud/service projection with strict sanitizer `PublicKioskTracingData`), exposing **only** non-sensitive public tracing data (Folio, masked name, current queue status, queue position, room/bed assignment).
4. **Data Models in Firestore & TypeScript**:
   - Patient records are typed in `src/types.ts` (`Patient`, `PatientEstado`) and stored in Firestore `/patients/{id}`.
   - Bed and room assignments are typed in `src/types/beds.ts` (`HospitalBed`, `ClinicalAreaId`, `HOSPITAL_CLINICAL_AREAS`) and synchronized via `/beds/{id}` and `src/hooks/useBeds.ts`.
   - The queue lifecycle follows a 5-step state machine defined in `src/constants/patientStatus.ts` (`Registrado` → `En toma de signos vitales` → `En consulta` → `En espera de medicamentos` → `Alta`).

---

## Section 1: Routing & Authentication Architecture

### 1.1 Current Routing Mechanism
- **Router Library**: `react-router-dom` is **not installed** in `package.json`.
- **Navigation Hook**: `src/hooks/useAppNavigation.ts` manages:
  - `activeSection`: Current module (`'inicio' | 'urgencias' | 'farmacia' | 'pacientes' | 'reportes' | 'aseguradoras' | 'usuarios' | 'apariencia' | 'configuracion' | 'comunicacion'`).
  - `activeTab`: Clinical tab inside Urgencias (`'signos' | 'nota' | 'solicitudes' | 'receta' | 'informe' | 'finanzas' | 'procedimientos' | 'exploracion'`).
  - `selectedPatientId`: Currently active patient ID in memory.
  - `historyStack` / `historyIndex`: Custom browser back/forward stack with `goBack()`, `goForward()`, and `popstate` listeners.
  - Deep-linking query parameter: `new URLSearchParams(window.location.search).get('modulo')`.
- **Hosting Rewrites**: `firebase.json` defines SPA rewrites to `/index.html` (`"source": "**", "destination": "/index.html"`). Vite's dev server also serves `index.html` as a fallback for any sub-path.

### 1.2 Authentication Guards & Flow
- **Firebase Auth**: Handled in `src/hooks/useAuth.ts` via `onAuthStateChanged`, `signInWithEmailAndPassword`, and `signOut`.
- **RBAC & Profile**: User profile loaded from Firestore `/users/{uid}` with roles (`'administradora' | 'medico' | 'enfermeria' | 'recepcionista' | 'farmacia' | 'director' | 'cirujano' | 'especialista' | 'coordinadora_seguros'`).
- **Security Boundary**: In `src/components/layout/AppSecurityBoundary.tsx`:
  ```tsx
  // lines 54-78:
  const showSplash = !minSplashElapsed || (isLoadingSession && !isAuthenticated);
  if (showSplash) {
    return <SplashScreen />;
  }

  if (!isAuthenticated || !profile || !role || !effectiveRole || !uiProfile) {
    return (
      <LoginScreen
        onLogin={onLogin}
        onDemoLogin={onDemoLogin}
        error={loginError ?? profileError ?? authError}
        loading={loginLoading || isLoadingSession}
      />
    );
  }
  ```
- **Inactivity Timeout**: `useInactivityTimeout.ts` automatically terminates sessions after 20 minutes of inactivity.

### 1.3 How to Implement Public Route `/kiosco/:id` Safely
To satisfy Requirement R2 and Programmatic Verification (R2) without triggering the global authentication redirect:

#### 1.3.1 Route Interception Point in `src/App.tsx`
The kiosk route must be parsed and intercepted **before** reaching `<AppSecurityBoundary>`:
```tsx
// In src/App.tsx
function parseKioskRoute(): string | null {
  if (typeof window === 'undefined') return null;
  // Support standard path /kiosco/:id
  const match = window.location.pathname.match(/^\/kiosco\/([^/?#]+)/i);
  if (match) return decodeURIComponent(match[1]);
  // Support query param fallback ?kiosco=:id
  const q = new URLSearchParams(window.location.search).get('kiosco');
  if (q) return q;
  // Support hash fallback #/kiosco/:id
  const hashMatch = window.location.hash.match(/^#\/kiosco\/([^/?#]+)/i);
  if (hashMatch) return decodeURIComponent(hashMatch[1]);
  return null;
}
```
Inside the `App` component:
```tsx
export default function App() {
  const [kioskId, setKioskId] = useState<string | null>(() => parseKioskRoute());

  useEffect(() => {
    const handlePopState = () => setKioskId(parseKioskRoute());
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // If visiting the public kiosk, bypass authentication and internal layout
  if (kioskId) {
    return (
      <ThemeProvider>
        <PublicKioskView
          kioskId={kioskId}
          onExitKiosk={() => {
            window.history.pushState({}, '', '/');
            setKioskId(null);
          }}
        />
      </ThemeProvider>
    );
  }

  // Otherwise, proceed to standard authenticated hospital ERP
  return (
    <AppSecurityBoundary ...>
      ...
    </AppSecurityBoundary>
  );
}
```

#### 1.3.2 Benefits of this Interception
1. **Zero Auth Redirect**: It never checks `isAuthenticated`; `<LoginScreen>` is completely bypassed.
2. **Zero Overhead**: Bypasses internal hooks (`usePresence`, `useChat`, `useAnnouncements`, `useStaffDirectory`, `usePharmacyRequests`, `useInactivityTimeout`).
3. **Zero Leaks**: None of the internal ERP headers, sidebars, navigation breadcrumbs, or modals are rendered.
4. **Resilience**: Operates cleanly in headless test runners (`jsdom`, node/tsx scripts) and browser displays.

---

## Section 2: Data Security & Strict Omission of Clinical Data

### 2.1 The Firestore Security Rules Challenge
Examining `firestore.rules` (lines 49-87):
```
match /patients/{patientId} {
  allow read: if isActiveUser();
  allow create: if clinicalWriter();
  allow update: if clinicalWriter();
  allow delete: if false;

  match /clinicalNotes/{noteId} {
    allow read: if isActiveUser();
    ...
  }
}
```
- Rule: Firestore **does not support partial/field-level read access controls** within a single document.
- Danger: If `/patients/{patientId}` were made `allow read: if true;`, any unauthenticated client could read the full Firestore document, exposing:
  - `historiaClinicaNom004` (heredofamiliares, patológicos, gineco-obstétricos)
  - `notaMedica` (subjetivo, exploración física, diagnósticos)
  - `signosVitales` (tensión arterial, glucosa capilar, etc.)
  - `receta` and `solicitudes`
  - `finanzas` (saldos, deducibles, pólizas)
  - `curp` and sensitive demographic details
- **Strict Architecture Rule**: The main `/patients` collection **must remain protected under `allow read: if isActiveUser();`**.

### 2.2 Recommended Dual-Layer Sanitization Architecture
To ensure zero clinical data leakage over the network or in-memory state:

#### Layer 1: Dedicated Public Projection (`PublicKioskTracingData`)
Define the strictly public schema in `src/types/kiosk.ts`:
```ts
export interface PublicKioskTracingData {
  id: string;                      // Document / Folio ID
  folio: string;                   // E.g. "MDCXLS-0042" or "MDCXLA-0015"
  displayName: string;             // Anonymized/masked, e.g. "J. P. H." or "Juan P."
  estado: PatientEstado;           // E.g. "En consulta", "En sala de espera"
  estadoLabel: string;             // User-friendly label: "En Consulta Médica"
  estadoDescription: string;       // E.g. "El médico está valorando su caso."
  habitacion?: string;             // E.g. "Consultorio 2" or "Cama 1 Urgencias"
  camaLabel?: string;              // E.g. "Cama 1 Urgencias"
  prioridad: 'Rojo' | 'Amarillo' | 'Verde';
  horaRecepcion?: string;          // E.g. "10:15"
  queuePosition?: number;          // 1-based index among waiting patients
  totalInQueue?: number;           // Total patients currently waiting
  stepNumber: number;              // 1 to 5 for progress stepper
  updatedAt: string;
}
```

#### Layer 2: Deterministic Sanitizer Function (`sanitizeForPublicKiosk`)
```ts
export function maskPatientName(fullName: string): string {
  if (!fullName) return 'Paciente';
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase() + '***';
  // Return initials or first name + initial: "Juan P."
  const first = parts[0];
  const lastInitial = parts[1] ? ` ${parts[1][0].toUpperCase()}.` : '';
  return `${first}${lastInitial}`;
}

export function sanitizeForPublicKiosk(
  patient: Partial<Patient>,
  queuePosition?: number,
  totalInQueue?: number,
): PublicKioskTracingData {
  const estado = patient.estado || 'Registrado';
  const statusInfo = STATUS_CONFIG[estado] || STATUS_CONFIG['Registrado'];
  
  // STRICT PROJECTION: Explicit whitelist ONLY. Omit all sensitive fields.
  return {
    id: String(patient.id || ''),
    folio: displayFolio(patient as Patient),
    displayName: maskPatientName(patient.nombre || ''),
    estado,
    estadoLabel: statusInfo.label,
    estadoDescription: statusInfo.description,
    habitacion: patient.habitacion || patient.camaLabel || 'Sala de Espera',
    camaLabel: patient.camaLabel || '',
    prioridad: patient.prioridad || 'Verde',
    horaRecepcion: patient.horaRecepcion || '',
    queuePosition,
    totalInQueue,
    stepNumber: statusInfo.stepNumber || 1,
    updatedAt: new Date().toISOString(),
  };
}
```

#### Layer 3: Firestore Public Collection / Projection Service
1. In `firestore.rules`, introduce:
   ```
   match /public_kiosk/{kioskId} {
     allow read: if true;
     allow write: if clinicalWriter();
   }
   ```
2. When creating or updating a patient in MediSwift (`usePatients.savePatient`), automatically update the sanitized document in `/public_kiosk/{patientId}` and `/public_kiosk/{folio}`.
3. In test or offline environments, `kioskService` reads directly from the projection or resolves the sanitized record in memory without contacting `/patients`.

---

## Section 3: Patient, Admission, Urgencias, and Queue Data Models

### 3.1 Data Model Inventory

| Entity / Concept | TypeScript Type / File | Firestore Collection / Path | Description |
|---|---|---|---|
| **Patient (Core)** | `Patient` (`src/types.ts:39`) | `/patients/{patientId}` | Root document of the patient admission & record |
| **Patient Status** | `PatientEstado` (`src/types.ts:8`) | Stored in `patient.estado` | Current operational state in hospital workflow |
| **Vital Signs** | `SignosVitales` (`src/types.ts:238`) | Stored in `patient.signosVitales` | Triage somatometry and vital signs (clinical) |
| **Medical Orders** | `Solicitudes` (`src/types.ts:250`) | Stored in `patient.solicitudes` | Lab, imaging, and specialty consult requests |
| **Hospital Beds** | `HospitalBed` (`src/types/beds.ts:29`) | `/beds/{bedId}` | Physical bed inventory, occupancy, and equipment |
| **Clinical Areas** | `ClinicalAreaId` (`src/types/beds.ts:1`) | Stored in `bed.areaId` & `patient.areaId` | Clinical sectors: urgencias, choque, obs_adultos, etc. |
| **Admission Queue** | `Patient` filtered | `/patients` (query: `isInUrgenciasQueue`) | Active hospital cohort (non-anulado, non-alta) |
| **Reception Queue** | `AcheSwiftFormData` | `/cola_recepcion/{id}` | Legacy companion collection for external reception sync |
| **Clinical Notes** | `ClinicalNoteRecord` (`src/types/clinicalNote.ts`) | `/patients/{id}/clinicalNotes/{noteId}` | Subcollection of immutable signed clinical notes |
| **Informed Consent** | `ConsentimientoInformado` (`src/types/clinicalNote.ts`) | `/patients/{id}/consentimientos/{cid}` | Subcollection of signed informed consent records |

### 3.2 Patient Field Breakdown & Categorization

#### Category A: Public Tracing Fields (Safe for Kiosk)
- `id`: Unique identifier (e.g. `MC-20260918-1015-321`)
- `folioPrefijo`: Prefix (`MDCXLS` for insurance, `MDCXLA` for private)
- `folioNumero`: 4-digit serial (e.g. `0042`)
- `nombre`: Full name (must be masked in kiosk view to `Juan P.` or `J. P. H.`)
- `fechaIngreso`: ISO date-time of arrival
- `horaRecepcion`: HH:MM string of reception
- `prioridad`: Triage level (`'Rojo' | 'Amarillo' | 'Verde'`)
- `estado`: Current `PatientEstado`
- `habitacion`: Physical room or cubicle (e.g. `"Consultorio 1"`, `"Observación 3"`)
- `camaId`: Referenced bed ID in `/beds/{id}`
- `camaLabel`: User-facing bed name (e.g. `"Cama 2 Urgencias"`)
- `areaId`: Sector code (`"urgencias"`, `"obs_adultos"`, etc.)

#### Category B: Sensitive Clinical & Financial Fields (STRICTLY OMITTED)
- `historiaClinicaNom004`: Complete NOM-004 clinical history object
- `notaMedica`: Doctor's initial evaluation and progress notes
- `diagnostico`: Primary and secondary ICD-10 diagnoses
- `procedimientosCie9`: ICD-9 surgical and clinical procedures
- `signosVitales`: BP, heart rate, temp, SpO2, blood glucose, weight, height
- `receta`: Prescribed medications and posology
- `solicitudes`: Diagnostic test requisitions
- `finanzas`: Accounts, charges, insurer authorization codes, deductibles
- `curp`, `fechaNacimiento`, `sexo`: Personal identity information
- `poliza`, `siniestro`: Insurance policy details
- `bitacora`: Audit trail records
- `acheSwift`: Raw AcheSwift clinical payloads

### 3.3 The Urgencias Queue Lifecycle & State Machine
The workflow transitions are defined in `src/constants/patientStatus.ts`:

```
 [1. Registrado] (Admission reception)
        │
        ▼ (optional: Pendiente de autorización if insurer)
 [2. En toma de signos vitales] (Nursing somatometry & triage)
        │
        ▼
 [3. En consulta] (Physician assessment, diagnosis, room/bed assignment)
        │
        ▼
 [4. En espera de medicamentos] (Pharmacy dispensing / drug administration)
        │
        ▼
 [5. Alta] (Discharge note completed, removed from active queue)
 
 * Note: Patient can transition to/from [En sala de espera] at any point during waiting intervals.
```

### 3.4 Bed & Room Assignment Data Model
Defined in `src/types/beds.ts` and managed by `src/hooks/useBeds.ts`:
- **Bed Document (`HospitalBed`)**:
  - `id`: E.g. `"urg-01"`, `"piso-104"`
  - `code`: E.g. `"URG-01"`
  - `label`: E.g. `"Cama 1 Urgencias"`
  - `areaId`: `'urgencias' | 'choque' | 'obs_adultos' | 'obs_pediatria' | 'piso' | 'uci'`
  - `room`: Room or cubicle identifier
  - `status`: `'disponible' | 'ocupada' | 'limpieza' | 'mantenimiento' | 'reservada'`
  - `patientId`: Assigned patient's ID
  - `patientNombre`: Patient's name
  - `patientPrioridad`: Triage color
  - `assignedAt`: ISO timestamp
- **Synchronization**:
  - Assigning a bed via `useBeds.assignPatientToBed(bedId, patientId, ...)` sets `bed.patientId` and updates the patient's `camaId`, `camaLabel`, `areaId`, and `habitacion`.
  - Releasing a bed via `releaseBed(bedId)` sets the bed to `'limpieza'` or `'disponible'` and clears the patient's active bed fields.

---

## Section 4: What Exists vs. What Needs to Be Added

| Feature / Requirement | Current State | Required Addition |
|---|---|---|
| **Public Kiosk Route** | Does not exist; all routes redirect to `/login` | Add route parser and `<PublicKioskView />` in `App.tsx` bypassing `AppSecurityBoundary` |
| **Zero-Leak Sanitizer** | No dedicated kiosk sanitizer | Create `src/utils/kioskSanitizer.ts` with `sanitizeForPublicKiosk()` |
| **Queue Position Tracing** | Active queue is filtered dynamically; no individual queue position number | Add `calculateQueuePosition(patients, targetPatientId)` based on priority & arrival time |
| **Masked Name Display** | Full names displayed everywhere | Implement `maskPatientName()` (e.g. "Carlos M.") for HIPAA/NOM-004 privacy compliance |
| **Public Firestore Collection** | `/patients` locked to `isActiveUser()` | Introduce `/public_kiosk/{id}` collection in `firestore.rules` or sanitized memory bridge |
| **Kiosk Visual Stepper** | No standalone waiting room UI | Build modern, institutional kiosk component with 5-step progress and large room banner |
| **Programmatic Verification** | Test suite tests ERP components | Create a test validating `/kiosco/:id` loads unauthenticated with zero clinical leaks |

---

## Section 5: Step-by-Step Implementation Blueprint for Workers

### Step 1: Create Sanitizer & Model (`src/types/kiosk.ts` & `src/utils/kioskSanitizer.ts`)
1. Create `src/types/kiosk.ts` with `PublicKioskTracingData`.
2. Create `src/utils/kioskSanitizer.ts` with `maskPatientName()` and `sanitizeForPublicKiosk()`.
3. Verify that all clinical and financial fields are explicitly excluded.

### Step 2: Create Public Kiosk View Component (`src/views/PublicKioskView.tsx`)
1. Responsive full-screen component:
   - Header with Hospital Médica de la Ciudad institutional branding (navy blue, gold, white).
   - Prominent Folio badge and masked patient name.
   - Large Status Banner: current step with friendly description.
   - Assigned Location/Room Card (e.g. "Consultorio 1" or "Cama 2 Urgencias").
   - 5-Step Visual Progress Stepper (Registrado → Signos → Consulta → Medicamentos → Alta).
   - Estimated queue position indicator: "Turno en espera: Lugar #2".
   - Live refresh indicator / periodic timer.
2. Data fetching:
   - Resolves patient by `id` or `folio` from `/public_kiosk` or sanitized cache.
   - Fallback graceful empty state ("Paciente no encontrado en sala de espera").

### Step 3: Wire Route in `src/App.tsx`
1. Insert `parseKioskRoute()` before `AppSecurityBoundary`.
2. If `kioskId` is present, render `<PublicKioskView kioskId={kioskId} />`.
3. Add a "Ver Kiosco" / QR action button in Urgencias and Patient Sidebar for staff to open the patient's public link.

### Step 4: Verification & Test Automation
1. Create programmatic test (e.g. `scripts/test-kiosk-public-route.mjs` or add to `scripts/test-e2e-suite.mjs`):
   - Assert route `/kiosco/:id` loads without redirecting to login.
   - Assert rendered output contains folio, status, room, and queue number.
   - Assert rendered output strictly omits `notaMedica`, `historiaClinicaNom004`, `diagnostico`, `cie10`, and `signosVitales`.

---

## Section 6: Baseline Build & Test Observations

1. **E2E Test Suite (`npm test`)**:
   - `npm test` runs `node --experimental-strip-types scripts/test-e2e-suite.mjs`.
   - Result: **65 / 65 test cases PASS (100% success rate)** across all 18 clinical/operational modules and 4 testing tiers.
2. **TypeScript / Production Build (`npm run build`)**:
   - Pre-existing linter warnings identified during `tsc -b`:
     - Unused variables in `src/components/layout/HomeDashboard.tsx` (`AlertTriangle`, `displayFolio`, `toggleFavorite`, `frequentSections`).
     - Unused variables in `src/utils/printAcheSwiftHcRn.ts` (`nota`) and `src/utils/printAcheSwiftInterconsulta.ts` (`NotaMedicaNom004`, `parseNotaFromPatient`).
     - In `src/utils/printOfficialClinical.ts`, reference to undeclared `printConsentimientoInformado`.
   - Note for implementation team: When worker agents begin modifying code for the expansion, these pre-existing TypeScript issues should be addressed alongside the new feature work to ensure `npm run build` exits 0 cleanly.

