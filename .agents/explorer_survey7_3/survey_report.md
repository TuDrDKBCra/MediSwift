# MediSwift HIS — Codebase Survey Report
**Modules**: Pharmacy & Inventory (Lots/Expirations/Dispensing) & Executive Analytics Dashboard  
**Investigator**: `explorer_survey7_3`  
**Date**: 2026-09-18  
**Reference Document**: `ORIGINAL_REQUEST.md` (under `## 2026-09-18T09:22:00Z` — R3 & R4)

---

## Executive Summary

This survey provides a forensic investigation of the MediSwift Hospital Information System (HIS) codebase at `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad` in relation to the new requirements for:
1. **Pharmacy & Inventory Module (R4)**: Specific lot tracking, expiration dates, automated alerts (3-month threshold, low stock, and 15-day "Near Expiration" flag), and strict blocking of expired medication dispatches unless overridden by an administrator.
2. **Executive Analytics Dashboard (R3)**: Charting library dependencies (Recharts / Chart.js), key aggregation functions (Urgencias average wait times, admission rates, medication consumption), resilience to empty/partial datasets, and programmatic verification via seeded mock Firestore patients.

### Core Findings Matrix
| Component / Requirement | Current Codebase State | Gap / Action Needed |
|---|---|---|
| **Medication & Lot Data Structures** | `Med` (`src/types.ts:149-172`) has flat, optional fields `lote?: string`, `fechaCaducidad?: string`. `PharmacyRequestItem` (`src/types/pharmacy.ts:11-17`) lacks lot and expiration fields. | Define dedicated `MedicationLot` / lot-level tracking structure and add `lote` & `fechaCaducidad` to `PharmacyRequestItem`. |
| **Expiration & Low Stock Alerts** | `PharmacyView.tsx:60-72` has ad-hoc `parseExpirationDays()` defaulting to 30 days. No 3-month (90-day) standard alert. `getStockLevel()` in `src/utils/stockLevel.ts` uses static numbers (<=5, <=20) ignoring `stockMinimo`. | Create a centralized alert engine (`inventoryAlertEngine.ts`) that flags: `Expired` (<=0 days), `Near Expiration` (<=15 days), `Expiring Soon` (<=90 days / 3 months), and `Low Stock` (`stock <= stockMinimo`). |
| **Strict Blocking of Expired Dispatch** | `usePharmacyWorkflows.ts:108-129` (`handleDispatchRequest`) dispatches medications directly without checking expiration dates. No blocking or admin override exists. | Implement strict guard in dispatch workflow: throw/block if expired unless overridden by `administradora`/`director` or explicit `adminOverride` flag with audit trail. |
| **Charting Dependencies** | `package.json:22-41` has NO `recharts` or `chart.js` installed. React is `^19.2.6`. | Both `chart.js` (zero-peer-deps, canvas-based) and `recharts` (^19 support verified) are viable. Chart.js or Recharts can be installed. |
| **Analytics Aggregation Functions** | No standalone analytics engine. Calculations are scattered in React `useMemo` hooks in `src/components/analytics/`. Urgencias wait times and admission rates are not computed. | Extract pure, testable functions into `src/services/executiveAnalyticsEngine.ts`: `computeAverageWaitTimeUrgencias()`, `computeAdmissionRate()`, and `computeMedicationConsumption()`. |
| **Resilience (Empty/Partial Datasets)** | Analytics components crash if `patients`, `medStock`, or `metrics` are undefined or have missing fields. No visual empty state. | Implement robust null/undefined defensive guards, zeroed default metrics, and an `AnalyticsEmptyState` UI component. |
| **Mock Firestore Patient Seeding** | `scripts/test-ache-swift-sync.mjs:218-260` contains an established `MockFirestore` class. | Provide a standard patient seed fixture with known wait times, admission flags, and prescriptions for R3 test verification. |

---

## 1. Pharmacy & Inventory Module Investigation (R4)

### 1.1 Existing Data Structures & Types
The codebase currently represents medication inventory across three main files:

#### A. `src/types.ts` (lines 149–172)
```typescript
export interface Med {
  id: string;
  codigo: string;
  codigoAtc?: string;
  nombre: string;
  presentacion: string;
  stock: number;
  unidad: string;
  categoria: string;
  lote?: string;
  fechaCaducidad?: string;
  diasRestantes?: number;
  estadoSemaforo?: string;
  stockMinimo?: number;
  alertaStock?: string;
  ubicacion?: string;
  esControlado?: boolean;
  observaciones?: string;
  imagenUrl?: string;
  updatedAt?: string;
  [key: string]: unknown;
}
```
**Observation**:
- The current schema assumes each inventory document in `/meds` has at most one lot (`lote?: string`) and one expiration date (`fechaCaducidad?: string`).
- Fields like `diasRestantes`, `estadoSemaforo`, and `alertaStock` were imported statically from Excel (`src/utils/pharmacyImport.ts:96-140`) rather than dynamically recalculated against the current system date.

#### B. `src/types/pharmacy.ts` (lines 11–38)
```typescript
export interface PharmacyRequestItem {
  medId: string;
  medicamento: string;
  presentacion: string;
  indicacion: string;
  cantidad: number;
  // NOTE: lote and fechaCaducidad are MISSING here!
}

export interface PharmacyRequest {
  id: string;
  patientId: string;
  patientNombre: string;
  area: RequestArea;
  items: PharmacyRequestItem[];
  requestedBy: string;
  requestedByUid: string;
  requestedStaffId?: string | null;
  requesterRole: UserRole;
  status: 'pendiente' | 'aceptada' | 'despachado' | 'cancelado' | 'rechazada';
  createdAt: string;
  acceptedAt?: string;
  acceptedBy?: string;
  dispatchedAt?: string;
  dispatchedBy?: string;
  rejectedAt?: string;
  rejectedBy?: string;
  notes?: string;
}
```
**Observation**:
- When a physician or nurse requests medication (`MedPickerSection.tsx` / `usePharmacyWorkflows.ts`), the `PharmacyRequestItem` only captures `medId`, `medicamento`, `presentacion`, `indicacion`, and `cantidad`.
- There is no field to record which lot was requested or assigned upon dispatch.

#### C. `src/constants/pharmacySeed.ts` & `src/data/pharmacy-inventory.json`
- `src/constants/pharmacySeed.ts`: defines `PHARMACY_SEED` with 20 items (lines 10–31), but only has `nombre`, `presentacion`, `stock`, `unidad`, `categoria` (missing `lote` and `fechaCaducidad`).
- `src/data/pharmacy-inventory.json`: contains 25 realistic hospital medication items, each having `lote` (e.g. `"73C3L0032-N"`), `fechaCaducidad` (e.g. `"2026-11-15"`), `stock`, `stockMinimo`, `diasRestantes`, and `estadoSemaforo`. This file is loaded by `useMedStock.ts:45-59` if the Firestore collection `/meds` is empty.

### 1.2 Current Tracking of Stock Levels, Lots, and Expiration
1. **Stock Levels**:
   - `src/utils/stockLevel.ts:12-61` exports `getStockLevel(stock: number)`:
     - `<= 0`: `'agotado'`
     - `<= 5`: `'critico'`
     - `<= 20`: `'bajo'`
     - `<= 50`: `'medio'`
     - `> 50`: `'alto'`
   - **Flaw**: It does not compare against `med.stockMinimo`. An item with stock = 8 and `stockMinimo` = 20 is classified as `'bajo'`, but an item with stock = 12 and `stockMinimo` = 50 is also classified as `'bajo'` rather than critical stock depletion.
2. **Expiration Calculation**:
   - `src/views/PharmacyView.tsx:42-58` has `parseExpirationDays(fecha?: string)`:
     - Parses both `DD/MM/YYYY` and `YYYY-MM-DD`.
     - Computes `diffDays = Math.ceil((targetDate - now) / 86,400,000)`.
   - `PharmacyView.tsx:60-72` defines `getExpirationBadge(days, threshold)`:
     - `days <= 0`: `"Vencido"` (level: `'vencido'`)
     - `days <= 7`: `"Vence en ${days}d (Urgente)"` (level: `'critico'`)
     - `days <= threshold`: `"Vence en ${days}d"` (level: `'proximo'`)
     - `days > threshold`: `"Vigente"`
   - `threshold` is initialized to `30` days (line 98), NOT the 3-month (90-day) requirement.
   - There is NO check or badge for `"Near Expiration"` (specifically required for items expiring in 15 days).

### 1.3 Dispensing Logic & Expiration Blocking
In `src/hooks/usePharmacyWorkflows.ts`:
Lines 108–129:
```typescript
const handleDispatchRequest = useCallback(
  async (request: PharmacyRequest) => {
    const status = request.status ?? 'pendiente';
    if (status !== 'aceptada') {
      throw new Error('Primero debe aceptar la solicitud antes de despachar');
    }
    for (const item of request.items) {
      await decrementMedStock(item.medId, item.cantidad, {
        patientId: request.patientId,
        patientNombre: request.patientNombre,
        requestedBy: request.requestedBy,
        dispatchedBy: senderName,
      });
    }
    await markDispatched(request.id, senderName);
    triggerNotification(
      'Medicamentos despachados e inventario actualizado con registro de trazabilidad',
      'success',
    );
  },
  [decrementMedStock, markDispatched, senderName, triggerNotification],
);
```
**Critical Vulnerability**:
- `handleDispatchRequest` blindly decrements stock.
- It never inspects `medStock` to see if `fechaCaducidad` is in the past (`diffDays <= 0`).
- An expired lot can be dispatched without warning, which violates requirement R4:
  > *"The Pharmacy module must prevent dispatching medications from lots that are already strictly expired, unless overridden by an admin."*

### 1.4 Required Upgrades for Pharmacy & Inventory
1. **Automated Alert Query Function** (`src/utils/pharmacyAlerts.ts` or `src/services/inventoryAlertEngine.ts`):
   ```typescript
   export type LotAlertStatus = 'Expired' | 'Near Expiration' | 'Expiring Soon' | 'Low Stock' | 'Optimal';

   export interface LotAlertEvaluation {
     medId: string;
     codigo: string;
     nombre: string;
     lote?: string;
     fechaCaducidad?: string;
     stock: number;
     stockMinimo: number;
     diasRestantes: number | null;
     status: LotAlertStatus;
     isExpired: boolean;
     isNearExpiration: boolean;     // <= 15 days
     isExpiringWithin3Months: boolean; // <= 90 days
     isLowStock: boolean;            // stock <= stockMinimo
   }

   export function evaluateMedicationLotAlert(med: Med, targetDate: Date = new Date()): LotAlertEvaluation;
   export function queryPharmacyAlerts(medStock: Med[], targetDate?: Date): LotAlertEvaluation[];
   ```
   - Criteria:
     - `diasRestantes !== null && diasRestantes <= 0` $\rightarrow$ `'Expired'`
     - `diasRestantes !== null && diasRestantes > 0 && diasRestantes <= 15` $\rightarrow$ `'Near Expiration'`
     - `diasRestantes !== null && diasRestantes > 15 && diasRestantes <= 90` $\rightarrow$ `'Expiring Soon'`
     - `stock <= (med.stockMinimo ?? 10)` $\rightarrow$ `'Low Stock'`
2. **Strict Dispatch Guard with Admin Override**:
   - Signature:
     ```typescript
     export function validateMedicationDispatch(
       request: PharmacyRequest,
       medStock: Med[],
       userRole: UserRole,
       adminOverride?: boolean
     ): { allowed: boolean; reason?: string; expiredItems: string[] };
     ```
   - If any `item.medId` matches a `med` where `isExpired === true`:
     - If `userRole !== 'administradora' && userRole !== 'director' && !adminOverride`:
       - Throw error: `Error("Despacho bloqueado: El medicamento [nombre] (Lote [lote]) está expirado. Requiere autorización de administrador.")`
     - If admin override is active:
       - Permit dispatch and log an audit movement in `med_stock_movements` with `overrideBy: user.uid` and `overrideReason`.

---

## 2. Executive Analytics Dashboard Investigation (R3)

### 2.1 Charting Dependencies in `package.json`
Inspecting `package.json` (lines 22–41):
```json
"dependencies": {
  "@fullcalendar/core": "^6.1.21",
  "@fullcalendar/daygrid": "^6.1.21",
  "@fullcalendar/interaction": "^6.1.21",
  "@fullcalendar/list": "^6.1.21",
  "@fullcalendar/react": "^6.1.21",
  "@fullcalendar/timegrid": "^6.1.21",
  "docx": "^9.7.1",
  "docxtemplater": "^3.69.0",
  "file-saver": "^2.0.5",
  "firebase": "^12.15.0",
  "lucide-react": "^0.511.0",
  "pdf-lib": "^1.17.1",
  "pizzip": "^3.2.0",
  "pptxgenjs": "^4.0.1",
  "react": "^19.2.6",
  "react-dom": "^19.2.6",
  "tesseract.js": "^7.0.0",
  "xlsx": "^0.18.5"
}
```
**Findings**:
- **Neither `recharts` nor `chart.js` is installed**.
- Currently, all "charts" across `src/components/analytics/` are styled HTML `<div>` percentage bars using Tailwind CSS (e.g. `AnalyticsExecutiveCockpit.tsx:223-245`, `AnalyticsPharmacySupply.tsx:173-178`, `AnalyticsTriageFlow.tsx:127-129`).
- **React 19 Compatibility**:
  - `npm view recharts peerDependencies` returns `react: ^16.8.0 || ^17.0.0 || ^18.0.0 || ^19.0.0`. Recharts has official React 19 support in latest versions.
  - `npm view chart.js peerDependencies` returns empty `{}`. Chart.js is library-agnostic and renders to HTML5 `<canvas>`.
  - Recommendation: Installing `recharts` or `chart.js` fulfills requirement R3:
    > *"Develop an administrative dashboard using a pre-built charting library (e.g., Recharts or Chart.js)."*

### 2.2 Existing Dashboard Architecture
- Entry point: `src/views/ReportsView.tsx` (mounted when `activeSection === 'reportes'`).
- The sub-dashboards live in `src/components/analytics/`:
  - `AnalyticsExecutiveCockpit.tsx`: 6 KPI cards + Financial Breakdown + Triage overview.
  - `AnalyticsTriageFlow.tsx`: Demographics + Triage target times.
  - `AnalyticsEpidemiology.tsx`: ICD-10 breakdown.
  - `AnalyticsRevenueCycle.tsx`: Insurance billing and claims.
  - `AnalyticsPharmacySupply.tsx`: Drug stock by category.
  - `AnalyticsQualityAudit.tsx`: NOM-004 clinical history audit scores.
  - `AnalyticsExportTools.ts`: Excel / CSV exporter.

### 2.3 Aggregation Functions Survey

#### A. Urgencias Average Wait Times (`averageWaitTimeUrgencias`)
- **Current state**:
  - `Patient` has `fechaIngreso: string` and optional `horaRecepcion?: string` (`src/types.ts:54-55`).
  - `src/utils/shifts.ts:14-46` has `parseHoraRecepcion(hora: string)` and `getPatientReceptionDate(patient: Patient)`.
  - In `PatientBanner.tsx:119-145`, elapsed stay is computed via `Date.now() - baseDate.getTime()`.
  - In `AnalyticsTriageFlow.tsx:193-195`, wait times are only displayed as static targets:
    - `Rojo: '0 min'`
    - `Amarillo: '< 30 min'`
    - `Verde: '< 120 min'`
  - **The actual average wait time across patients is NEVER aggregated**.
- **Required Formulation**:
  ```typescript
  export function computeAverageWaitTimeUrgencias(patients: Patient[], referenceDate: Date = new Date()): {
    averageMinutes: number;
    averageFormatted: string;
    byTriage: Record<'Rojo' | 'Amarillo' | 'Verde', number>;
    totalEvaluated: number;
  };
  ```
  Wait time for a patient:
  - If patient has reached `'En consulta'`, `'Hospitalizado'`, or `'Alta'`, wait time is duration from reception (`fechaIngreso` + `horaRecepcion`) until doctor consultation start (recorded in `eventosClinicos` or consultation timestamp).
  - For patients still in waiting queue (`'Registrado'`, `'Espera Triage'`, `'En toma de signos vitales'`, `'En sala de espera'`), wait time is elapsed time from reception to `referenceDate`.

#### B. Admission Rates (`admissionRate`)
- **Current state**:
  - `AnalyticsExecutiveCockpit.tsx:49-52` computes `tasaOcupacion = censusStats.occupancyRate` (occupied beds / total beds).
  - It computes `altas / patients.length` (% discharged).
  - **Admission rate is NOT computed anywhere in the system**.
- **Required Formulation**:
  - In emergency hospital management, Admission Rate = $\frac{\text{Hospitalized Patients}}{\text{Total Patients}} \times 100\%$.
  - A patient is considered admitted/hospitalized if:
    - `p.hospitalizado === true` OR
    - `p.estado === 'Hospitalizado'` OR
    - `p.camaId != null && p.camaId.trim() !== ''` OR
    - `p.hospitalizaciones && p.hospitalizaciones.length > 0`.
  ```typescript
  export function computeAdmissionRate(patients: Patient[]): {
    totalPatients: number;
    admittedCount: number;
    admissionRatePercentage: number;
  };
  ```

#### C. Medication Consumption (`medicationConsumption`)
- **Current state**:
  - `AnalyticsPharmacySupply.tsx:82-89` only counts number of prescription lines (`prescriptionsCount`).
  - It does not calculate total doses or quantities consumed, nor does it rank medications by consumption.
  - `useMedStock.ts:91-100` logs dispatch movements into `/med_stock_movements` with fields: `medId`, `tipo: 'despacho_receta'`, `cantidad: -cantidad`, `timestamp`.
  - Patients also store prescribed items in `patient.receta` (array of `RecetaItem: { medicamento, indicacion, cantidad, medId }`).
- **Required Formulation**:
  ```typescript
  export interface MedicationConsumptionItem {
    medId?: string;
    nombre: string;
    unidades: number;
    frecuenciaRecetas: number;
  }

  export function computeMedicationConsumption(patients: Patient[]): {
    totalUnitsConsumed: number;
    uniqueMedicationsCount: number;
    topConsumed: MedicationConsumptionItem[];
    consumptionByCategory: Record<string, number>;
  };
  ```

### 2.4 Resilience to Empty or Partial Datasets
- **Current vulnerability**:
  - `AnalyticsExecutiveCockpit.tsx`: `patients.filter(...)` throws an unhandled `TypeError` if `patients` is passed as `undefined` or `null`.
  - `ticketPromedio` divides by `patients.length || 1`, but `metrics.totalIngresos` crashes if `metrics` is undefined.
  - In `AnalyticsRevenueCycle.tsx:52`, `p.finanzas?.cargos` handles undefined `finanzas`, but if `c.monto` is `NaN` or non-numeric string, math results in `NaN`.
  - No visual empty state exists when `patients.length === 0`: the screen displays empty containers with `0%` bars and `$0.0k`.
- **Resilience Requirements**:
  1. Every aggregation function must default inputs: `(patients: Patient[] = [])`.
  2. Protect each patient iteration against missing fields:
     - Missing `prioridad` $\rightarrow$ default to `'Verde'`.
     - Missing `fechaIngreso` $\rightarrow$ exclude from wait time or use fallback date.
     - Missing `finanzas` $\rightarrow$ default `{ cargos: [], abonos: [] }`.
     - Missing `receta` $\rightarrow$ default `[]`.
  3. Visual Empty State Component (`AnalyticsEmptyState.tsx`):
     - Renders when `patients.length === 0`.
     - Displays clear guidance: *"No se registran pacientes en el periodo seleccionado"* with a "Reset Filters" action button.

### 2.5 Mock Firestore Patient Seeding for Programmatic Verification (R3)
- Acceptance Criteria explicitly requires:
  > *"Programmatic Verification (R3): Data aggregation functions successfully compute metrics from a seeded set of mock Firestore patients."*
- `scripts/test-ache-swift-sync.mjs:218-260` already defines a proven `MockFirestore` class.
- We should define a reusable seed dataset (`src/services/mockPatientData.ts` or `scripts/fixtures/mockFirestorePatients.ts`):
  ```typescript
  export const MOCK_FIRESTORE_PATIENTS: Patient[] = [
    {
      id: 'MOCK-URG-01',
      nombre: 'Gómez Hernández, Roberto',
      prioridad: 'Rojo',
      estado: 'Hospitalizado',
      hospitalizado: true,
      camaId: 'cama-urg-01',
      fechaIngreso: '2026-09-18',
      horaRecepcion: '08:00',
      receta: [{ medicamento: 'Paracetamol 500mg', indicacion: 'c/8h', cantidad: 6, medId: 'paracetamol-500mg' }],
    },
    {
      id: 'MOCK-URG-02',
      nombre: 'Salazar Ruiz, Ana',
      prioridad: 'Amarillo',
      estado: 'En consulta',
      hospitalizado: false,
      fechaIngreso: '2026-09-18',
      horaRecepcion: '08:30',
      receta: [{ medicamento: 'Ibuprofeno 400mg', indicacion: 'c/12h', cantidad: 4, medId: 'ibuprofeno-400mg' }],
    },
    {
      id: 'MOCK-URG-03',
      nombre: 'Pérez López, Carlos',
      prioridad: 'Verde',
      estado: 'Alta',
      hospitalizado: false,
      fechaIngreso: '2026-09-18',
      horaRecepcion: '09:00',
      receta: [],
    },
  ];
  ```
  - This guarantees that automated tests can seed a mock Firestore instance, execute the aggregation functions against the seeded documents, and verify the resulting wait times, admission rate, and medication consumption with mathematical certainty.

---

## 3. Implementation Blueprint & Architecture Recommendations

### 3.1 Proposed File Layout
To maintain separation of concerns and avoid coupling aggregation math to React components:

1. **`src/services/inventoryAlertEngine.ts`**:
   - Pure functions for evaluating lot expiration dates and minimum stock levels.
   - Categorizes lots into `'Expired'`, `'Near Expiration'` (<=15d), `'Expiring Soon'` (<=90d), and `'Low Stock'`.
   - Exports `validateMedicationDispatch()` to strictly prevent dispatch of expired lots unless overridden by an admin.
2. **`src/services/executiveAnalyticsEngine.ts`**:
   - Pure, standalone hospital metrics aggregation engine.
   - Exports:
     - `computeAverageWaitTimeUrgencias(patients: Patient[]): WaitTimeStats`
     - `computeAdmissionRate(patients: Patient[]): AdmissionRateStats`
     - `computeMedicationConsumption(patients: Patient[]): MedicationConsumptionStats`
     - `computeExecutiveDashboardMetrics(patients: Patient[], medStock: Med[]): ExecutiveMetrics`
   - Complete null/undefined resilience for empty and partial datasets.
3. **`src/components/analytics/ExecutiveAnalyticsDashboard.tsx`**:
   - Dedicated dashboard component utilizing a charting library (`recharts` or `chart.js`).
   - Renders interactive charts for wait time distribution, admission rates vs discharges, and top consumed medications.
   - Includes full empty-state handling.
4. **`scripts/test-executive-analytics-pharmacy.mjs`**:
   - Programmatic verification script satisfying both R3 and R4 acceptance criteria:
     - Seeds mock Firestore patients and verifies `computeAverageWaitTimeUrgencias`, `computeAdmissionRate`, and `computeMedicationConsumption`.
     - Tests empty dataset `[]` and partial dataset handling.
     - Creates a medication lot expiring in 15 days and asserts it is flagged as `'Near Expiration'`.
     - Tests dispatching an expired lot and asserts that it throws a blocking error unless `adminOverride: true` is passed.

---

## 4. Summary for Implementation Agents

1. **Charting Library**: Install `chart.js` or `recharts`.
2. **Pharmacy Alert Query**: Build `src/services/inventoryAlertEngine.ts` with the 15-day `"Near Expiration"` flag and 90-day 3-month window.
3. **Dispatch Blocking**: Wire `validateMedicationDispatch()` into `usePharmacyWorkflows.ts:handleDispatchRequest()` and `PharmacyRequestsPanel.tsx` with admin override bypass.
4. **Analytics Aggregation**: Build `src/services/executiveAnalyticsEngine.ts` with Urgencias wait times, admission rate, and drug consumption, and embed into `ReportsView.tsx` / `AnalyticsExecutiveCockpit.tsx`.
5. **Programmatic Verification**: Add tests to `scripts/test-e2e-suite.mjs` or create a dedicated runner to verify R3 & R4 acceptance criteria.
