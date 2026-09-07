## 2026-09-04T19:49:54Z
You are a test writer specialist agent for the E2E Testing Track (Gen 2 replacement).
Your Working Directory: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\test_writer_e2e_gen2
Authoritative request: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md
Master Test Infra Specification: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\TEST_INFRA.md
Master Project Blueprint: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\PROJECT.md

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All tests must be authentic, robust assertions based on requirements and actual codebase behavior. DO NOT create fake or trivial assertions. Integrity violations WILL be detected and rejected.

You MUST read ORIGINAL_REQUEST.md and TEST_INFRA.md first.

Mission: E2E Testing Track - Build the Master Automated Test Suite `scripts/test-e2e-hc-ache-suite.mjs`.
1. Implement an automated Node.js test script `scripts/test-e2e-hc-ache-suite.mjs` verifying all 17 features cataloged in `TEST_INFRA.md`:
   - Tier 1: Feature Coverage (≥5 tests per feature: UI NOM elimination, print engine cleaning, internal schema preservation, continuous white sheet canvas, navy banners, 14 continuous sections, left navigation rail, sticky toolbar, text formatting, cursor retention mechanics, vital signs shortcut, CIE-10 selector, normal EF templates, Rx table insertion, autosave/manual save feedback, Firestore compatibility, and history synchronization).
   - Tier 2: Boundary & Edge Cases (≥5 tests per feature: empty strings, special characters, unicode, long text, rapid autosave debounce bursts, offline fallback, missing fields, zero vital signs, extreme values).
   - Tier 3: Pairwise Cross-Feature Interactions (e.g., CIE-10 selection combined with formatting, vital signs insertion into continuous canvas with autosave, normal EF template insertion with undo/redo).
   - Tier 4: Real-World Clinical Workload Scenarios (5 realistic workflows: Emergency SCA, Pediatric Wellness, Neonatal Screening, Chronic DM2/HTA follow-up, and Official Print Export).
2. Execute the test suite with `node scripts/test-e2e-hc-ache-suite.mjs` using terminal/PowerShell.
3. Document total assertions, pass/fail counts, and instructions in `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\test_writer_e2e_gen2\handoff.md` and notify orchestrator via message.
