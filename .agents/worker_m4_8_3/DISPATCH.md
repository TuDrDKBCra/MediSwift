# Dispatch: Worker M4 (Advanced Pharmacy Inventory & Dispatch Guard)

## Mandatory Context
- Working Directory: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_m4_8_3
- Project Root: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad
- Original Request: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md (under ## 2026-09-18T09:22:00Z)
- Project Architecture: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\orchestrator_8\PROJECT.md
- Explorer M4 Blueprint: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_m4_8_3\handoff.md

## Mandatory Integrity Warning
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

## Write Ownership Boundaries
You exclusively own:
- `src/types/pharmacyLots.ts`
- `src/services/pharmacy/inventoryAlertEngine.ts`
- `src/hooks/usePharmacyWorkflows.ts`
- `src/views/PharmacyView.tsx`
- `src/components/pharmacy/PharmacyRequestsPanel.tsx`
Do NOT modify files owned by other milestones.

## Implementation Tasks
1. Read `explorer_m4_8_3/handoff.md` carefully for exact models, alert categories, date math, and dispatch guard specifications.
2. Create `src/types/pharmacyLots.ts`:
   - `LotStatusLabel`, `LotStatusResult`, `MedicationLot`, `ExpiringLotsAlertResult`, `MedicationDispatchOptions`, `MedicationDispatchResult`.
3. Create `src/services/pharmacy/inventoryAlertEngine.ts`:
   - `evaluateLotStatus(expirationDate, referenceDate)`: UTC-based day diff; <=0: Expired; <=15: Near Expiration; <=90: Expiring Soon; else Valid.
   - `getExpiringLotsAlert(meds, referenceDate)`: flags low stock (< stockMinimo, default 10), expired, nearExpiration (<=15d), expiringSoon (<=90d).
   - `validateMedicationDispatch(med, cantidad, options)`: blocks expired lots unless `adminOverride === true` or user is admin role (`administradora`, `director`, `admin`).
4. Integrate with `src/hooks/usePharmacyWorkflows.ts`:
   - Check `validateMedicationDispatch` before executing `decrementMedStock`.
5. Update `src/views/PharmacyView.tsx` and `src/components/pharmacy/PharmacyRequestsPanel.tsx`:
   - Display "Near Expiration" (15 days) and "Expiring Soon" (90 days) badges.
   - Block expired dispatch in UI with clear warning and enable admin override toggle.
6. Run verification:
   `node scripts/verify-r4-pharmacy.mjs`
   Ensure 6/6 tests pass in `Mode: LIVE` (NOT `CONTRACT_HARNESS`).
7. Write your handoff report to `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_m4_8_3\handoff.md`.
8. Report completion via send_message.

## 2026-09-18T13:47:49Z
Implement Milestone 4: Advanced Pharmacy Inventory (Lots, Expiration & Dispatch Guard) for the MediSwift project.
Ensure 6/6 tests pass in Mode: LIVE via `node scripts/verify-r4-pharmacy.mjs`.
