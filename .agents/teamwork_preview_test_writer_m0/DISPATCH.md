## 2026-08-23T23:46:12Z
You are the E2E Test Writer subagent for the Medi-Swift UI/UX & Standalone UI Design Studio project.

Working directory: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork_preview_test_writer_m0
Project root: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad
Original request: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md
PROJECT.md: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\PROJECT.md
TEST_INFRA.md: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\TEST_INFRA.md

Your mission:
1. Read ORIGINAL_REQUEST.md, PROJECT.md, TEST_INFRA.md, and survey reports in .agents/.
2. Design and implement the standalone automated E2E test suite in `scripts/test-design-studio-e2e.mjs`.
3. The test suite must cover:
   - Tier 1 (Feature Coverage): Tests each of the 25 inventoried features in isolation (theme switching, device presets, orientation, audit toggling, auto-fix touch density, each of the 5 sandbox components, customizer parameters, CSS/Tailwind/JSON export formats).
   - Tier 2 (Boundary & Corner Cases): Viewport boundaries (320px to 3840px), extreme customizer radiuses (0px, 9999px), extreme densities, corrupt inputs, double-click switches, rapid orientation toggles, offline self-containment (zero external script/style/font network tags).
   - Tier 3 (Cross-Feature Combinations): Pairwise theme + device preset + orientation + a11y audit + customizer export matrix.
   - Tier 4 (Real-World Application Scenarios): Realistic hospital operational workflows (e.g. ICU Nurse night shift in Clinical Dark on mobile simulator, Chief Surgeon in Apple Health on tablet, ER Doctor in Material 3 on desktop handling Code Blue).
4. Ensure the test runner can be executed with `node scripts/test-design-studio-e2e.mjs` and outputs clear colored results and exit code 0 on pass / 1 on failure.
5. Create `TEST_READY.md` at project root `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\TEST_READY.md` once complete, detailing test tiers, command, and coverage.
6. Write your report in your working directory and create `handoff.md`.
7. Send a message to parent with your completion status and paths.
