# Dispatch: E2E Test Writer — Requirements Verification Suite

## Mission
Design and implement the opaque-box programmatic test suite and harness covering the four pillars of the administrative and operational expansion:
1. **Tier 1 & Tier 2: Programmatic Verifications (R1-R4)**:
   - Verification R1: Simulates fiscal invoice (CFDI) generation and verifies internal accounts receivable claim state is updated to "Billed".
   - Verification R2: Verifies the public kiosk route `/kiosco/:id` loads in test environment without triggering global auth redirect, and ensures zero clinical notes or diagnoses are exposed.
   - Verification R3: Data aggregation functions successfully compute metrics (average wait times in Urgencias, admission rates, medication consumption) from seeded mock Firestore patients fixture, and handles empty/partial datasets without crashing.
   - Verification R4: Medication lot expiring in 15 days is correctly flagged as "Near Expiration", items within 3 months / low stock are alerted, and strictly prevents dispatching expired medication unless overridden by admin.
2. **Master Verification Runner**:
   - Create `scripts/verify-all-pillars.mjs` that executes all 4 programmatic checks, displays clean formatted reports, and asserts pass/fail semantics with exit code 0.

## Inputs
- `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md` (R1-R5, Acceptance Criteria, Quality & Constraints)
- `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\orchestrator_7\PROJECT.md`

## Ownership
- `scripts/verify-all-pillars.mjs`
- `scripts/test-pillars-e2e.mjs`

## Output
Write tests, execute them against available modules, document coverage, and write `TEST_READY.md` and `handoff.md` in `.agents/test_writer_e2e_7/`.

## 2026-09-18T10:01:55Z
You are test_writer_e2e_7. Your working directory is C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\test_writer_e2e_7. Read your DISPATCH.md in your working directory and read C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md (under ## 2026-09-18T09:22:00Z).
Also read C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\orchestrator_7\PROJECT.md.

Your task is to design the overarching E2E testing harness and test scripts:
1. Create `scripts/verify-all-pillars.mjs` which will orchestrate programmatic verification across all 4 pillars (R1: CFDI/AR state transition to 'Billed', R2: Public Kiosk route without auth redirect & zero clinical leakage, R3: Analytics metrics aggregation from mock Firestore patients, R4: 15-day near expiration & expired dispatch blocking).
2. For any checks whose implementation is still in progress, structure the runner cleanly to report status per pillar.
3. Document test architecture in `TEST_INFRA.md` and write `handoff.md` with execution results.

