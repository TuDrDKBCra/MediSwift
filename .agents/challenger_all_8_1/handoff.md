# Adversarial Empirical Challenge Report — MediSwift HIS Expansion

**Challenger**: Challenger 1 (`teamwork_preview_challenger`)  
**Working Directory**: `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\challenger_all_8_1`  
**Date**: 2026-09-18  
**Verdict**: **`REQUEST_CHANGES`**  

---

## 1. Observation

### 1.1 Baseline Verification Results
- **Command**: `node scripts/verify-all-pillars.mjs`
- **Exit Code**: `0`
- **Output**:
  - Pillar R1 (Billing & Insurance AR): 7/7 checks passed `[LIVE MODULE]`
  - Pillar R2 (Public Kiosk & Sanitizer): 6/6 checks passed `[LIVE MODULE]`
  - Pillar R3 (Executive Analytics Engine): 5/5 checks passed `[LIVE MODULE]`
  - Pillar R4 (Pharmacy Lots & Dispatch Guard): 6/6 checks passed `[LIVE MODULE]`
  - Total: 24/24 contract checks passed cleanly.
- **Build Verification**: `npm run build` exited with code `0` (`tsc -b && vite build` completed in 19.54s with 0 errors).

### 1.2 Adversarial Stress Harness Results
- **Command**: `node --experimental-strip-types scripts/stress-test-challenger.mjs`
- **Execution Scope**: 21 adversarial stress scenarios across 3 target modules.
- **Summary**: 13 passed, 8 failed (Exit code: `1`).

#### Specific Empirical Observations & Verbatim Errors:

1. **Observation O1 (KS-03 — Kiosk Sanitizer null `queueContext` crash)**:
   - **File**: `src/utils/kioskSanitizer.ts`, line 121 and 142
   - **Code**:
     ```typescript
     export function sanitizeForPublicKiosk(patient: any, queueContext: KioskQueueContext = {}): PublicKioskTracingData | null {
       ...
       queuePosition: queueContext.queuePosition || undefined,
     ```
   - **Empirical Execution**: `sanitizeForPublicKiosk(patient, null)`
   - **Verbatim Error**: `TypeError: Cannot read properties of null (reading 'queuePosition')`
   - **Analysis**: In JavaScript runtime, passing `null` does NOT trigger the default parameter `= {}`. Accessing `null.queuePosition` causes an unhandled runtime crash.

2. **Observation O2 (KS-06 — Kiosk Route Matcher Regex Overmatching)**:
   - **File**: `src/utils/kioskSanitizer.ts`, line 30
   - **Code**:
     ```typescript
     const kioskPathMatch = trimmedPath.match(/^\/kiosco(?:\/([^/?#]+))?/i);
     ```
   - **Empirical Execution**: `isKioskRoute('/kiosco-admin-portal')`
   - **Result**: `{"isKiosk": true, "kioskId": undefined}`
   - **Analysis**: `/^\/kiosco/` lacks a boundary or delimiter (`$`, `/`, or `\b`). Any path prefixed with `/kiosco` (such as `/kiosco-admin-portal` or `/kiosco_settings`) matches as a kiosk route, triggering unauthenticated bypass in `AppSecurityBoundary` (`App.tsx:392-428`).

3. **Observation O3 (AE-01 — Analytics Engine Crash on Non-String Properties)**:
   - **File**: `src/services/analytics/executiveAnalyticsEngine.ts`, lines 110, 111, 124, 218, 219, 225
   - **Code**:
     ```typescript
     const area = (p.areaId || '').toLowerCase();
     const folio = (p.folioPrefijo || '').toUpperCase();
     const hasRoom = Boolean(p.habitacion && !p.habitacion.toLowerCase().includes('espera'));
     ```
   - **Empirical Execution**: `computeAdmissionRate([{ id: 'C-1', areaId: 101, folioPrefijo: 2026, habitacion: 304 }])`
   - **Verbatim Error**: `TypeError: (p.areaId || "").toLowerCase is not a function`
   - **Analysis**: If Firestore records contain numeric or non-string values for `areaId`, `folioPrefijo`, or `habitacion`, calling `.toLowerCase()` or `.toUpperCase()` throws an uncaught TypeError, crashing the analytics engine and dashboard.

4. **Observation O4 (AE-03 & AE-04 — Analytics Engine NaN / Infinity / Negative Wait Times)**:
   - **File**: `src/services/analytics/executiveAnalyticsEngine.ts`, lines 63–66
   - **Code**:
     ```typescript
     if (typeof p.tiempoEsperaMinutos === 'number' && !isNaN(p.tiempoEsperaMinutos)) {
       waitTimes.push(p.tiempoEsperaMinutos);
       continue;
     }
     ```
   - **Empirical Execution**: Record with `tiempoEsperaMinutos: Infinity` or `-120`
   - **Result**: `computeAverageWaitTimeUrgencias` returns `NaN`
   - **Analysis**: `!isNaN(Infinity)` evaluates to `true`. Injecting `Infinity` or negative intervals into `waitTimes` corrupts the total sum, producing `NaN` or unphysical negative wait averages on executive KPI cards.

5. **Observation O5 (PG-05 — Timezone Off-by-One Skew in Expiration Calculation)**:
   - **File**: `src/services/pharmacy/inventoryAlertEngine.ts`, lines 88–95
   - **Code**:
     ```typescript
     const expTime = new Date(Date.UTC(year, month, day)).getTime();
     const refTime = new Date(
       Date.UTC(
         referenceDate.getFullYear(),
         referenceDate.getMonth(),
         referenceDate.getDate(),
       ),
     ).getTime();
     ```
   - **Empirical Execution**: Reference date `2028-02-28T00:00:00Z` in UTC-7 timezone against expiration date `2028-02-29`
   - **Result**: `daysRemaining` returned `2` instead of `1`.
   - **Analysis**: `referenceDate.getDate()` extracts local calendar day (`27` in UTC-7 at UTC midnight), then passes it into `Date.UTC(...)`, shifting `refTime` backward by 1 full day. In Mexican and Western timezones, medications near boundary days (e.g. Day 0 expired or Day 15 near expiration) are calculated with a 1-day error.

6. **Observation O6 (PG-08 — Dispatch of NaN Quantity Allowed)**:
   - **File**: `src/services/pharmacy/inventoryAlertEngine.ts`, lines 208–221
   - **Code**:
     ```typescript
     if (cantidad <= 0) {
       return { canDispatch: false, reason: 'Dispatch quantity must be greater than zero' };
     }
     const currentStock = typeof med.stock === 'number' ? med.stock : 0;
     if (currentStock < cantidad) {
       return { canDispatch: false, reason: `Insufficient stock...` };
     }
     ```
   - **Empirical Execution**: `validateMedicationDispatch(medStock10, NaN)`
   - **Result**: `{"canDispatch": true}`
   - **Analysis**: In JavaScript, `NaN <= 0` is `false`, and `currentStock < NaN` is `false`. Because `cantidad` is never checked for `Number.isFinite` or `!isNaN`, `NaN` bypasses the validation guards and is permitted for dispatch.

7. **Observation O7 (PG-10 — TypeError on null options in Dispatch Validator)**:
   - **File**: `src/services/pharmacy/inventoryAlertEngine.ts`, lines 202 and 227
   - **Code**:
     ```typescript
     export function validateMedicationDispatch<T>(
       med: T | null | undefined,
       cantidad: number,
       options: MedicationDispatchOptions = {},
     ): MedicationDispatchResult {
       ...
       const role = (options.userRole || '').toLowerCase().trim();
     ```
   - **Empirical Execution**: `validateMedicationDispatch(expiredMed, 1, null)`
   - **Verbatim Error**: `TypeError: Cannot read properties of null (reading 'userRole')`
   - **Analysis**: Passing `null` as options does not activate default parameter `= {}`. Accessing `options.userRole` crashes with unhandled TypeError.

---

## 2. Logic Chain

1. **Premise 1**: Public endpoints and administrative dashboards in a Hospital Information System must never crash when encountering malformed inputs, null parameters, or unexpected database record schemas.
   - *Supported by Observation O1, O3, O7*: Passing `null` to `sanitizeForPublicKiosk` (O1) or `validateMedicationDispatch` (O7), or numeric IDs in patient records (O3), triggers unhandled `TypeError` exceptions that crash the application.

2. **Premise 2**: Route authorization guards protecting patient data must be strictly bounded and must not open unauthenticated bypass routes to unintended endpoints.
   - *Supported by Observation O2*: Regex `/^\/kiosco(?:\/([^/?#]+))?/i` overmatches `/kiosco-admin-portal`, granting unauthenticated access to any route beginning with `/kiosco`.

3. **Premise 3**: Executive analytics metrics must be numerically resilient and reflect physically valid values.
   - *Supported by Observation O4*: Non-finite numbers (`Infinity`) and negative intervals are admitted into calculation arrays, resulting in `NaN` on executive dashboard displays.

4. **Premise 4**: Medication dispatch guards and expiration date calculations must be strictly deterministic across all server and client timezones, and must reject invalid numeric quantities.
   - *Supported by Observation O5, O6*: Timezone mixing in `evaluateLotStatus` skews expiration day counts by 1 full day for Western timezones (O5), and dispatching `NaN` quantity is erroneously approved (O6).

5. **Deductive Conclusion**: While the implementations pass the high-level happy-path acceptance criteria (24/24 baseline checks), they contain 8 demonstrable vulnerabilities and failure modes under adversarial stress testing. Therefore, changes must be requested before final sign-off.

---

## 3. Caveats

- **No Source Code Modified**: In strict adherence to the Challenger Key Constraints ("Review-only — do NOT modify implementation code"), no production files in `src/` were edited.
- **Contract Compatibility**: The baseline test runner (`scripts/verify-all-pillars.mjs`) passes 24/24 checks because the existing fixtures use sanitized, well-behaved mock data. The issues surfaced exclusively under adversarial fuzzing and boundary probing.
- **Network / Remote Mocking**: External PAC sandbox simulation and Firestore listeners were verified locally; network latency and live Firestore offline cache sync under dropped connections were not evaluated.

---

## 4. Conclusion & Recommended Fixes

**Verdict**: **`REQUEST_CHANGES`**

The following concrete, minimal remediations are required:

1. **`src/utils/kioskSanitizer.ts`**:
   - **Null Queue Guard**: Add `const safeQueueContext = queueContext || {};` at line 122.
   - **Route Regex Delimiter**: Replace line 30 with:
     ```typescript
     const kioskPathMatch = trimmedPath.match(/^\/kiosco(?:\/([^/?#]+)|$)/i);
     ```

2. **`src/services/analytics/executiveAnalyticsEngine.ts`**:
   - **Defensive String Coercion**: In `computeAdmissionRate` (lines 110-124) and `computeExecutiveMetricsSummary` (lines 218-226), coerce properties safely:
     ```typescript
     const area = String(p.areaId || '').toLowerCase();
     const folio = String(p.folioPrefijo || '').toUpperCase();
     const hasRoom = Boolean(p.habitacion && !String(p.habitacion).toLowerCase().includes('espera'));
     ```
   - **Wait Time Bounds**: In `computeAverageWaitTimeUrgencias` (line 63), ensure wait times are finite and non-negative:
     ```typescript
     if (typeof p.tiempoEsperaMinutos === 'number' && Number.isFinite(p.tiempoEsperaMinutos) && p.tiempoEsperaMinutos >= 0) {
     ```

3. **`src/services/pharmacy/inventoryAlertEngine.ts`**:
   - **Timezone Consistency**: In `evaluateLotStatus` (lines 89-95), use UTC getters on `referenceDate`:
     ```typescript
     const refTime = new Date(
       Date.UTC(
         referenceDate.getUTCFullYear(),
         referenceDate.getUTCMonth(),
         referenceDate.getUTCDate(),
       ),
     ).getTime();
     ```
   - **Quantity Validation**: In `validateMedicationDispatch` (line 208), strictly check for positive finite numbers:
     ```typescript
     if (typeof cantidad !== 'number' || !Number.isFinite(cantidad) || cantidad <= 0) {
     ```
   - **Null Options Guard**: In `validateMedicationDispatch` (line 227), default `options`:
     ```typescript
     const safeOptions = options || {};
     const role = String(safeOptions.userRole || '').toLowerCase().trim();
     const isAdmin = safeOptions.adminOverride === true || ...
     ```

---

## 5. Verification Method

To independently reproduce all empirical findings and verify subsequent fixes:

1. **Run Master Pillar Baseline**:
   ```bash
   node scripts/verify-all-pillars.mjs
   ```
2. **Run Challenger Adversarial Stress Suite**:
   ```bash
   node --experimental-strip-types scripts/stress-test-challenger.mjs
   ```
   *Expected Current Output*: Exits with code `1`, showing 8 failures (`KS-03`, `KS-06`, `AE-01`, `AE-03`, `AE-04`, `PG-05`, `PG-08`, `PG-10`).  
   *Target Fixed Output*: Exits with code `0`, showing 21/21 passes with verdict `APPROVE`.
3. **Verify Build**:
   ```bash
   npm run build
   ```
