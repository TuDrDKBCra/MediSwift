# Milestone 4 Investigation & Handoff Report: Advanced Pharmacy Inventory (Lots & Expiration)

## 1. Observation

### 1.1 Requirements & Acceptance Criteria
- In `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md` (lines 109-127):
  - **R4. Pharmacy Lots & Expiration Tracking**: "Upgrade the pharmacy and inventory module to track specific lot numbers and expiration dates for medications. It must include an automated alert mechanism that flags items when stock drops below a minimum threshold or when a batch is within 3 months of expiration."
  - **Programmatic Verification (R4)**: "A script creates a medication lot expiring in 15 days and verifies that the system's alert query correctly flags it as 'Near Expiration'."
  - **Quality & Constraints**: "The Pharmacy module must prevent dispatching medications from lots that are already strictly expired, unless overridden by an admin."
- In `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\orchestrator_8\PROJECT.md` (lines 67-71, 83-84):
  - Interface contracts specify:
    - `MedicationLot`: `{ lotNumber: string; expirationDate: string; stock: number; isNearExpiration?: boolean; isExpired?: boolean; }`
    - `evaluateLotStatus(expirationDate: string, currentDate?: Date)`: `{ daysRemaining: number; isExpired: boolean; isNearExpiration: boolean; isExpiringSoon: boolean; statusLabel: 'Expired' | 'Near Expiration' | 'Expiring Soon' | 'Valid' }`
    - `validateMedicationDispatch(med: Med, cantidad: number, options?: { adminOverride?: boolean; userRole?: string })`: `{ canDispatch: boolean; reason?: string }`
  - Code layout mandates:
    - `src/types/pharmacyLots.ts`
    - `src/services/pharmacy/inventoryAlertEngine.ts`

### 1.2 Verification Script Execution
Running `node scripts/verify-r4-pharmacy.mjs` yields:
```
=== VERIFYING PILLAR 4: PHARMACY LOTS & DISPATCH GUARD ===

  ✓ [R4.1] 15-Day "Near Expiration" Alert (AC R4): Creates a lot expiring in exactly 15 days and verifies it is correctly flagged as "Near Expiration"
  ✓ [R4.2] 3-Month Expiration Window: Items expiring within 90 days (e.g. 45 days) are alerted under "Expiring Soon"
  ✓ [R4.3] Minimum Stock Threshold Alert: Correctly flags medications whose stock falls below the minimum threshold
  ✓ [R4.4] Strict Expired Dispatch Blocking: Strictly blocks medication dispatch from expired lots for unprivileged requests
  ✓ [R4.5] Admin Override Exception: Permits expired lot dispatch only when explicitly authorized by an administrator
  ✓ [R4.6] Valid Dispatch & Stock Boundary: Allows normal dispensing for non-expired items and enforces available stock limits

  Mode: CONTRACT_HARNESS
  Summary: 6/6 checks passed (10ms)
  Result: PASSED
```
Running `node scripts/verify-all-pillars.mjs` yields:
```
Pillar R4: Pharmacy Lots, Expiration Tracking & Dispatch Guard
Status: [IN PROGRESS: CONTRACT HARNESS] | Checks: 6/6 passed
```
In `scripts/verify-r4-pharmacy.mjs` (lines 184-207):
```js
const liveAlertPath = path.join(ROOT_DIR, 'src', 'services', 'pharmacy', 'inventoryAlertEngine.ts');
...
if (fs.existsSync(liveAlertPath)) {
  try {
    const liveModule = await import(`file://${liveAlertPath}`);
    if (typeof liveModule.evaluateLotStatus === 'function') {
      lotEvaluator = liveModule.evaluateLotStatus;
    }
    if (typeof liveModule.getExpiringLotsAlert === 'function') {
      alertQuery = liveModule.getExpiringLotsAlert;
    }
    if (typeof liveModule.validateMedicationDispatch === 'function') {
      dispatchValidator = liveModule.validateMedicationDispatch;
    }
    implementationMode = 'LIVE';
  } catch (e) {
    if (options.verbose) {
      console.warn(`[R4] Error importing live pharmacy engine, falling back to contract harness: ${e.message}`);
    }
  }
}
```

### 1.3 Codebase State & Runtime Observations
1. `src/types/pharmacyLots.ts` does **not** exist yet.
2. `src/services/pharmacy/inventoryAlertEngine.ts` does **not** exist yet.
3. `src/hooks/usePharmacyWorkflows.ts` lines 108-129:
   `handleDispatchRequest` accepts a `PharmacyRequest` and directly calls `decrementMedStock` without performing any lot expiration validation or dispatch authorization checks:
   ```ts
   for (const item of request.items) {
     await decrementMedStock(item.medId, item.cantidad, { ... });
   }
   ```
4. `src/views/PharmacyView.tsx` (lines 42-72) currently implements internal, non-standard helper functions (`parseExpirationDays` and `getExpirationBadge`) that evaluate expiration based on a hardcoded 7-day threshold and a custom local state `alertDaysThreshold`, rather than using the centralized alert engine.
5. In Node.js v24.15.0 with TypeScript support, importing `.ts` files dynamically (`await import('file://...')`) is fully operational without third-party loaders.
6. In `tsconfig.app.json`: `"allowImportingTsExtensions": true`, `"verbatimModuleSyntax": true`, and `"erasableSyntaxOnly": true`.

---

## 2. Logic Chain

1. **Test Mode Transition**: `scripts/verify-r4-pharmacy.mjs` operates in `CONTRACT_HARNESS` mode solely because `src/services/pharmacy/inventoryAlertEngine.ts` does not yet exist. Once this file is created and exports `evaluateLotStatus`, `getExpiringLotsAlert`, and `validateMedicationDispatch`, the script will automatically switch to `LIVE` module mode.
2. **Contract Compliance**:
   - `evaluateLotStatus(expirationDate, referenceDate)` must handle UTC day calculation, returning:
     - `daysRemaining <= 0`: `{ daysRemaining, isExpired: true, isNearExpiration: false, isExpiringSoon: false, statusLabel: 'Expired' }`
     - `daysRemaining <= 15`: `{ daysRemaining, isExpired: false, isNearExpiration: true, isExpiringSoon: true, statusLabel: 'Near Expiration' }`
     - `daysRemaining <= 90`: `{ daysRemaining, isExpired: false, isNearExpiration: false, isExpiringSoon: true, statusLabel: 'Expiring Soon' }`
     - Otherwise: `{ daysRemaining, isExpired: false, isNearExpiration: false, isExpiringSoon: false, statusLabel: 'Valid' }`
   - `getExpiringLotsAlert(meds, referenceDate)` must categorize medications into `{ expired, nearExpiration, expiringSoon, lowStock }`, using `stockMinimo` (default 10) for `lowStock`.
   - `validateMedicationDispatch(med, cantidad, options)` must enforce:
     - Non-existent med -> `{ canDispatch: false, reason: 'Medication not found' }`
     - `cantidad <= 0` -> `{ canDispatch: false, reason: 'Dispatch quantity must be greater than zero' }`
     - `med.stock < cantidad` -> `{ canDispatch: false, reason: 'Insufficient stock: ...' }`
     - Expired med with unprivileged role -> `{ canDispatch: false, reason: 'BLOCKED: ...', isExpired: true }`
     - Expired med with admin override (`options.adminOverride === true` or `userRole` in `['administradora', 'director', 'admin']`) -> `{ canDispatch: true, reason: 'Authorized via Administrator Override for expired lot', adminOverrideApplied: true }`
3. **Application Integration**:
   - To satisfy the constraint that expired medications cannot be dispatched without admin authorization, `usePharmacyWorkflows.ts` must invoke `validateMedicationDispatch` before executing `decrementMedStock`.
   - In the UI (`PharmacyRequestsPanel.tsx`), expired items must display clear warnings, and standard dispatch must be blocked unless the user holds an administrator role and explicitly opts to override.
   - In `PharmacyView.tsx`, inventory inspection should leverage `inventoryAlertEngine` to display accurate badges for "Near Expiration" (15 days), "Expiring Soon" (3 months), and expired lots.

---

## 3. Caveats

- Node 24 native TypeScript support requires standard ECMAScript features compatible with `erasableSyntaxOnly`. Enums or namespaces must be avoided (use string literal unions and `as const` objects instead).
- Pre-existing TypeScript errors in unrelated files (`src/components/layout/HomeDashboard.tsx`, `src/utils/printOfficialClinical.ts`, etc.) will be resolved in Milestone 5 under Feature F20. The files created and modified for Milestone 4 must introduce 0 new TypeScript diagnostics.

---

## 4. Conclusion & Concrete Action Plan for Worker M4

To satisfy Milestone 4 and AC R4 at 100%, the Worker should execute the following steps:

### Step 1: Create `src/types/pharmacyLots.ts`
Define complete TypeScript models:
```ts
export type LotStatusLabel = 'Expired' | 'Near Expiration' | 'Expiring Soon' | 'Valid';

export interface LotStatusResult {
  daysRemaining: number;
  isExpired: boolean;
  isNearExpiration: boolean;
  isExpiringSoon: boolean;
  statusLabel: LotStatusLabel;
}

export interface MedicationLot {
  lotNumber: string;
  expirationDate: string; // YYYY-MM-DD
  stock: number;
  isNearExpiration?: boolean;
  isExpired?: boolean;
  statusLabel?: LotStatusLabel;
}

export interface ExpiringLotsAlertResult {
  expired: (any & { lotStatus: LotStatusResult })[];
  nearExpiration: (any & { lotStatus: LotStatusResult })[];
  expiringSoon: (any & { lotStatus: LotStatusResult })[];
  lowStock: any[];
}

export interface MedicationDispatchOptions {
  adminOverride?: boolean;
  userRole?: string;
}

export interface MedicationDispatchResult {
  canDispatch: boolean;
  reason?: string;
  adminOverrideApplied?: boolean;
  isExpired?: boolean;
}
```

### Step 2: Implement `src/services/pharmacy/inventoryAlertEngine.ts`
Implement:
- `evaluateLotStatus(expirationDate?: string | null, referenceDate: Date = new Date()): LotStatusResult`
- `getExpiringLotsAlert(meds: any[] = [], referenceDate: Date = new Date()): ExpiringLotsAlertResult`
- `validateMedicationDispatch(med: any | null | undefined, cantidad: number, options: MedicationDispatchOptions = {}): MedicationDispatchResult`
- Ensure day difference calculations use UTC midnight to match deterministic test behavior.

### Step 3: Integrate with `src/hooks/usePharmacyWorkflows.ts`
- Pass `medStock?: Med[]` into `UsePharmacyWorkflowsOptions`.
- In `handleDispatchRequest(request: PharmacyRequest, options?: { adminOverride?: boolean })`:
  Before invoking `decrementMedStock`, validate each requested item against `validateMedicationDispatch`. If `!validation.canDispatch`, trigger a warning notification and abort dispatch.

### Step 4: Enhance UI in `PharmacyRequestsPanel.tsx` & `PharmacyView.tsx`
- In `PharmacyRequestsPanel.tsx`:
  - When viewing accepted requests, check if any medication lot is expired.
  - If expired and user is not admin, disable dispatch button and display blocking alert.
  - If user is admin (`administradora` / `director`), show an override confirmation toggle to enable dispatch with audit trail.
- In `PharmacyView.tsx`:
  - Integrate `evaluateLotStatus` and `getExpiringLotsAlert` to display 15-day "Near Expiration" badges and 90-day "Expiring Soon" badges.

---

## 5. Verification Method

To verify the implementation independently:

1. **Verify Pillar 4 in LIVE mode**:
   ```bash
   node scripts/verify-r4-pharmacy.mjs
   ```
   **Expected output**:
   `Mode: LIVE`
   `Summary: 6/6 checks passed`
   `Result: PASSED`

2. **Verify All Pillars Harness**:
   ```bash
   node scripts/verify-all-pillars.mjs
   ```
   **Expected output**:
   Pillar R4 displays `Status: [LIVE MODULE] | Checks: 6/6 passed`.

3. **Check TypeScript compliance**:
   Ensure no new errors are introduced in `src/types/pharmacyLots.ts`, `src/services/pharmacy/inventoryAlertEngine.ts`, `src/hooks/usePharmacyWorkflows.ts`, and pharmacy components.
