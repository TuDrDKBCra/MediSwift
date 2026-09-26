# Handoff Report — explorer_survey7_3
**Task**: Codebase Survey for Pharmacy & Inventory (Lots/Expirations/Blocking) & Executive Analytics Dashboard  
**Date**: 2026-09-18  
**Working Directory**: `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_survey7_3`  
**Recipient**: `parent` (ID: `6f36267f-06be-4816-af8d-d85a7fbd5411`)

---

## 1. Observation

1. **`package.json` Dependencies (Lines 22–41)**:
   - Neither `recharts` nor `chart.js` is installed in `dependencies` or `devDependencies`.
   - `react` is version `^19.2.6`, `lucide-react` is `^0.511.0`, `tailwindcss` is `^3.4.19`.
   - Running `npm view recharts peerDependencies` verified peer support for React 19 (`^16.8.0 || ^17.0.0 || ^18.0.0 || ^19.0.0`).
   - Running `npm view chart.js peerDependencies` confirmed `chart.js` has zero peer dependencies.

2. **Pharmacy Data Structures**:
   - `src/types.ts` lines 149–172: `interface Med` contains `lote?: string`, `fechaCaducidad?: string`, `stock: number`, `stockMinimo?: number`, `diasRestantes?: number`, `estadoSemaforo?: string`, `alertaStock?: string`.
   - `src/types/pharmacy.ts` lines 11–17: `PharmacyRequestItem` contains `medId`, `medicamento`, `presentacion`, `indicacion`, `cantidad`, but completely lacks `lote?: string` and `fechaCaducidad?: string`.
   - `src/constants/pharmacySeed.ts` lines 1–31: contains `PHARMACY_SEED` with only `nombre`, `presentacion`, `stock`, `unidad`, `categoria`, with no lot numbers or expiration dates.
   - `src/data/pharmacy-inventory.json` lines 1–60: contains 25 pre-seeded items with `lote`, `fechaCaducidad`, `stock`, `stockMinimo`, `diasRestantes`, and `estadoSemaforo`.

3. **Pharmacy Alert & Expiration Logic**:
   - `src/utils/stockLevel.ts` lines 12–61: `getStockLevel(stock: number)` uses static hardcoded thresholds (`<=0` agotado, `<=5` critico, `<=20` bajo, `<=50` medio, `>50` alto), ignoring `med.stockMinimo`.
   - `src/views/PharmacyView.tsx` lines 42–72: `parseExpirationDays(fecha?: string)` parses dates. `getExpirationBadge(days, threshold)` flags `<= 0` as `vencido`, `<= 7` as `critico`, `<= threshold` as `proximo`. Default threshold is initialized to 30 days (line 98), not 3 months (90 days).
   - In `src/views/PharmacyView.tsx` line 119: `if (expDays <= 7) expiredCount++`, which erroneously groups unexpired items with 1–7 days left into the `expiredCount` total.
   - The term and flag `"Near Expiration"` (specifically required for 15-day expirations) does not exist in any file in `src/`.

4. **Medication Dispensing Workflow**:
   - `src/hooks/usePharmacyWorkflows.ts` lines 108–129: `handleDispatchRequest` loops over `request.items` and calls `decrementMedStock(item.medId, item.cantidad, ...)` directly. It does not check whether `med.fechaCaducidad` is expired (`<= 0` days).
   - There is no check blocking dispatch of expired medications, nor is there any administrator override parameter or role check (`userRole === 'administradora' | 'director'`).
   - `src/components/pharmacy/PharmacyRequestsPanel.tsx` lines 160–169: allows users to trigger `onDispatch(req)` without any lot status validation or warning.

5. **Analytics & Metrics Aggregations**:
   - `src/views/ReportsView.tsx` lines 456–548: contains tabs for `cockpit`, `triage`, `epidemiology`, `revenue`, `pharmacy`, `quality`, and `history`.
   - `src/components/analytics/AnalyticsExecutiveCockpit.tsx`: renders 6 KPI cards and Tailwind CSS percentage bars, but does not use any charting library.
   - `src/components/analytics/AnalyticsTriageFlow.tsx` lines 193–195: displays static strings (`'0 min'`, `'< 30 min'`, `'< 120 min'`) for triage goals, but does not calculate the actual average wait time across patients.
   - No function currently computes hospital admission rate (percentage of emergency/total patients admitted to hospital beds).
   - `src/components/analytics/AnalyticsPharmacySupply.tsx` lines 82–89: only counts `prescriptionsCount` (`patient.receta.length`), without computing total medication units consumed or grouping by medication name.
   - There are no pure, standalone aggregation functions exported in `src/services/` for testing or reuse outside of React components.
   - Passing `undefined` or `null` to `AnalyticsExecutiveCockpit` causes unhandled exceptions on `patients.filter` or `metrics.totalIngresos`.
   - `scripts/test-ache-swift-sync.mjs` lines 218–260: contains an existing `MockFirestore` class implementation simulating `setDoc`, `getDoc`, and `getDocs`.

---

## 2. Logic Chain

1. **R4 Gap Chain (Pharmacy Lots, Alerts & Dispatch Blocking)**:
   - From Observation 2, `Med` has flat optional `lote` and `fechaCaducidad`, while `PharmacyRequestItem` lacks lot fields.
   - From Observation 3, current alerts are tied to an ad-hoc 30-day threshold and static stock numbers, with no `"Near Expiration"` flag or 3-month (90-day) standard alert.
   - From Observation 4, `handleDispatchRequest` executes stock decrement unconditionally.
   - Therefore, to satisfy R4 and its Acceptance Criteria ("A script creates a medication lot expiring in 15 days and verifies that the system's alert query correctly flags it as 'Near Expiration'" and "prevent dispatching medications from lots that are already strictly expired, unless overridden by an admin"), the system requires:
     - A pure alert evaluation engine (`src/services/inventoryAlertEngine.ts`) that categorizes items into: `'Expired'` (<=0d), `'Near Expiration'` (<=15d), `'Expiring Soon'` (<=90d), and `'Low Stock'` (`stock <= stockMinimo`).
     - A dispatch validation guard that strictly blocks expired items unless `adminOverride: true` or an admin role is supplied.

2. **R3 Gap Chain (Executive Analytics Dashboard, Dependencies & Seeding)**:
   - From Observation 1, neither `recharts` nor `chart.js` is installed in `package.json`.
   - From Observation 5, existing analytics are rendered using static HTML/Tailwind bars, and metric calculations are trapped inside React `useMemo` hooks.
   - Urgencias average wait times, admission rates, and medication consumption are not aggregated anywhere in the codebase.
   - When provided with empty or partial datasets, existing components lack defensive defaults and fail to render an empty state.
   - Therefore, to satisfy R3 and its Acceptance Criteria ("Data aggregation functions successfully compute metrics from a seeded set of mock Firestore patients" and "render without crashing when provided with empty or partial datasets"):
     - Install `chart.js` (or `recharts`).
     - Create `src/services/executiveAnalyticsEngine.ts` exporting pure functions: `computeAverageWaitTimeUrgencias()`, `computeAdmissionRate()`, `computeMedicationConsumption()`.
     - Add defensive guards and an `AnalyticsEmptyState` visual component.
     - Leverage `MockFirestore` with a seeded patient fixture for deterministic programmatic verification.

---

## 3. Caveats

1. **Pre-existing TypeScript Lint Errors**:
   - Running `npx tsc -b` identified pre-existing unused variable lints in `HomeDashboard.tsx` and missing print function references in `printOfficialClinical.ts`. These are outside of the survey scope but must be kept in mind during builds.
2. **Multi-lot vs. Single-lot Model**:
   - The current HIS schema stores one lot per `Med` document in the `/meds` collection. While sufficient for current acceptance criteria, expanding to multiple simultaneous lots per medication will require either subcollections or a `lots: MedicationLot[]` array on `Med`. The survey report details how to support both.
3. **No Direct Code Modifications Performed**:
   - In adherence to the read-only explorer role, no implementation files or dependencies were modified during this survey.

---

## 4. Conclusion

The MediSwift codebase possesses the core UI layout (`ReportsView.tsx`, `PharmacyView.tsx`) and data models (`Med`, `Patient`), but lacks the required charting libraries, standalone aggregation engines, expiration alert queries, and dispatch blocking safeguards.

By implementing:
1. `src/services/inventoryAlertEngine.ts` (with 15-day "Near Expiration", 90-day 3-month alert, low stock threshold, and strict dispatch blocking guard with admin override),
2. `src/services/executiveAnalyticsEngine.ts` (pure functions for Urgencias wait times, admission rate, and drug consumption, with empty/partial dataset resilience),
3. `package.json` addition of `chart.js` or `recharts`, and
4. An automated test script (`scripts/test-executive-analytics-pharmacy.mjs` or integration into `scripts/test-e2e-suite.mjs`) leveraging `MockFirestore`,
the team will achieve complete compliance with requirements R3 & R4 and their respective acceptance criteria.

Detailed findings, code extracts, and architecture blueprints are documented in:
`C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_survey7_3\survey_report.md`.

---

## 5. Verification Method

To independently verify the findings in this report:

1. **Verify Dependency State**:
   ```pwsh
   node -e "const pkg = JSON.parse(require('fs').readFileSync('package.json')); console.log({ recharts: pkg.dependencies.recharts, chartjs: pkg.dependencies['chart.js'] });"
   ```
   *Expected Output*: `{ recharts: undefined, chartjs: undefined }`

2. **Verify Lack of "Near Expiration" Flag in Codebase**:
   ```pwsh
   git grep -i "Near Expiration" src/
   ```
   *Expected Output*: No results found.

3. **Verify Lack of Expiration Check in Dispatch**:
   Inspect `src/hooks/usePharmacyWorkflows.ts` lines 108–129. Confirm `handleDispatchRequest` directly invokes `decrementMedStock` without checking `fechaCaducidad`.

4. **Verify Urgencias Wait Time and Admission Rate Absence**:
   Inspect `src/components/analytics/AnalyticsTriageFlow.tsx` lines 182–225 and `AnalyticsExecutiveCockpit.tsx` lines 37–56. Confirm no actual wait time math or admission rate formula is calculated.

5. **Invalidation Conditions**:
   - If `recharts` or `chart.js` is already installed in `package.json`.
   - If a function `queryPharmacyAlerts` or `computeAverageWaitTimeUrgencias` already exists in `src/`.
   - If `handleDispatchRequest` already prevents dispensing expired medication lots.
