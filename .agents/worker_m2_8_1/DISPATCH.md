# Dispatch: Worker M2 (Patient Kiosk & Real-time Traceability)

## Mandatory Context
- Working Directory: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_m2_8_1
- Project Root: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad
- Original Request: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md (under ## 2026-09-18T09:22:00Z)
- Project Architecture: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\orchestrator_8\PROJECT.md
- Explorer M2 Blueprint: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_m2_8_1\handoff.md

## Mandatory Integrity Warning
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

## Write Ownership Boundaries
You exclusively own:
- `src/types/kiosk.ts`
- `src/utils/kioskSanitizer.ts`
- `src/views/PublicKioskView.tsx`
- The public kiosk route interception in `src/App.tsx` (before `AppSecurityBoundary`)
Do NOT modify files owned by other milestones.

## Implementation Tasks
1. Read `explorer_m2_8_1/handoff.md` carefully for exact types and specifications.
2. Create `src/types/kiosk.ts` defining `KioskPriority`, `KioskStatusDetail`, `PublicKioskTracingData`, `KioskRouteMatch`, `KioskQueueContext`, `AuthBoundaryEvaluation`.
3. Create `src/utils/kioskSanitizer.ts`:
   - `isKioskRoute(pathname, search)`
   - `evaluateAuthBoundary(routeInfo, isAuthenticated)`
   - `maskPatientName(patient)`
   - `getStatusDetails(estado)`
   - `sanitizeForPublicKiosk(patient, queueContext)` (STRICT zero clinical leakage: no notes, CIE-10, vital signs, prescriptions, finances, contact info).
4. Create `src/views/PublicKioskView.tsx`:
   - High-quality waiting room and public kiosk display.
   - Branded header, live clock, folio badge, masked name, triage priority badge, 6-step visual progress, queue position, room/bed assignment, search bar, and general queue table.
   - Graceful fallback for offline/local storage data.
5. Update `src/App.tsx` to intercept `isKioskRoute` and render `<PublicKioskView kioskId={kioskRoute.kioskId} />` BEFORE `<AppSecurityBoundary>`.
6. Run verification:
   `node scripts/verify-r2-kiosk.mjs`
   Ensure 6/6 tests pass in `Mode: LIVE` (NOT `CONTRACT_HARNESS`).
7. Write your handoff report to `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_m2_8_1\handoff.md`.
8. Report completion via send_message.

## 2026-09-18T13:47:49Z
Implement Milestone 2: Patient Kiosk & Real-time Traceability for the MediSwift project.
Working directory: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_m2_8_1
Target Recipient: parent (82af70bf-62f2-4503-9f67-4cc08c9fb62a)
