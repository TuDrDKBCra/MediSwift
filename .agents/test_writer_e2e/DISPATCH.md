## 2026-08-31T22:22:43Z
You are the E2E Test Writer on the Clinical History Redesign & Parity project.
Your working directory is `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\test_writer_e2e`.
You MUST read `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md`, `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\PROJECT.md`, and `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\TEST_INFRA.md` before starting.

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All test cases must genuinely test real requirements. DO NOT create trivial or hardcoded tests that pass unconditionally. Integrity violations WILL be detected and your work WILL be rejected.

Your write ownership:
- `scripts/test-clinical-parity-suite.mjs`
- `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\TEST_READY.md`

Scope of Work:
1. Create a comprehensive, standalone, runnable Node.js test suite in `scripts/test-clinical-parity-suite.mjs` covering all 4 tiers from `TEST_INFRA.md`:
   - **Tier 1 (Feature Coverage >= 5 cases per feature)**:
     - Theme tokens cleanliness (validates no `#006a6a`, `mdc-teal` in `hospitalTheme.ts` / `index.css`).
     - Discrete patient fields (`primerNombre`, `segundoNombre`, `apellidoPaterno`, `apellidoMaterno`).
     - Deterministic name parser (`parseMexicanFullName`, `splitPatientName` with single, double, triple, quadruple names, compound particles "de la", "san", "del", and comma format).
     - Insurer claim mappings (Chubb, Quálitas without inversion).
     - Empty clinical history initialization (zero default arbitrary text).
     - 'Autorellenar NEG' population logic.
     - Somatometry/BMI auto-calculation (weight/height -> BMI + WHO class, PAM calculation).
     - Pediatric & Neonatal rich fields (APGAR 1/5/10, Silverman, Capurro, Vit K, screening, vaccines).
     - Bidirectional sync parity (MediSwift <-> AcheSwift round-trip with zero name mutation / oscillation).
   - **Tier 2 (Boundary & Corner Cases >= 5 cases per feature)**:
     - Empty inputs, single-name patients, hyphens, accent marks (ñ, á, é, í, ó, ú), extreme BMI values, zero vital signs.
   - **Tier 3 (Cross-Feature Combinations)**:
     - Patient registration with compound name -> Clinical History initialization -> 1-click NEG -> Somatometry -> Insurer export -> AcheSwift sync.
   - **Tier 4 (Real-World Application Scenarios)**:
     - The 5 scenarios listed in `TEST_INFRA.md`.
2. Run the test suite: `node scripts/test-clinical-parity-suite.mjs` and check results.
3. Publish `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\TEST_READY.md` summarizing the runner command, tier breakdown, and test counts.
4. Write a report to `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\test_writer_e2e\handoff.md` and send a message to parent.
