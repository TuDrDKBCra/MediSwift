## 2026-08-24T15:55:36Z
You are teamwork_preview_test_writer (E2E Testing Specialist).
Your working directory is: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\test_writer_e2e
Project root directory is: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad
Parent conversation ID: d1fdaa2c-d9b4-47e0-9ddc-985ca4e2e8d0

MANDATORY FIRST STEPS:
1. Read the user request at C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md.
2. Read the global project plan at C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\PROJECT.md.
3. Read the survey findings at C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_survey_2\handoff.md and C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_survey_3\handoff.md.

YOUR TASKS:
1. Create `TEST_INFRA.md` at project root `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\TEST_INFRA.md` following the standard 4-tier methodology:
   - Tier 1: Feature Coverage (>=5 test cases per feature for Cleanup, CIE-10 lookup latency, in-memory caching, layout thrashing elimination, NOM-004 bidirectional schema alignment, Firestore live sync, Cloud Storage attachment linking).
   - Tier 2: Boundary & Corner Cases (empty inputs, large clinical history payloads, duplicate sync packets, offline fallback, special characters, max CIE-10 search terms).
   - Tier 3: Cross-Feature Combinations (Ache-Swift edit + MediSwift view, multiple evolution notes + initial history preservation, simultaneous offline edits).
   - Tier 4: Real-World Clinical Application Scenarios (full patient admission -> triage -> consultation -> CIE-10 dx -> prescription -> Cloud Storage PDF scan -> discharge).
2. Create an automated test runner script `scripts/test-ache-swift-sync.mjs` (Node.js ES module) that executes comprehensive programmatic tests verifying:
   - File cleanup validation (asserting obsolete files are deleted and size decreased).
   - CIE-10 in-memory indexing & lookup performance benchmarks (asserting query time < 20ms).
   - NOM-004 bidirectional adapter mapping and 0-data-loss validation against MediSwift patient schemas (`Patient`, `NotaMedicaNom004`, `ClinicalEvent`, `RecetaItem`).
   - Firestore read/write simulations and BroadcastChannel sync event integrity.
3. Integrate the new test suite so it can be run via `node scripts/test-ache-swift-sync.mjs` and optionally as part of the global test pipeline.
4. Execute `node scripts/test-ache-swift-sync.mjs` and `node scripts/test-e2e-suite.mjs` to verify test execution and baseline results.
5. Create `TEST_READY.md` at project root `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\TEST_READY.md` with the full coverage summary and runner command.
6. Write your handoff to `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\test_writer_e2e\handoff.md` and send a message back to the orchestrator.
