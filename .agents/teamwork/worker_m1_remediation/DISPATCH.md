# Dispatch - Worker M1 Remediation

## Objective
Execute the surgical remediation plan for Milestone 1 to achieve a 100% genuine, verifiable pass on all gate criteria (Audit, Reviewer, Challenger).

## Authoritative Instructions
Read and follow step-by-step the comprehensive guide in:
`c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/.agents/teamwork/explorer_m1_remediation/remediation_strategy.md`

Also review:
- `c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/.agents/teamwork/auditor_m1/handoff.md`
- `c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/.agents/teamwork/reviewer_m1/handoff.md`
- `c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/.agents/teamwork/challenger_m1/handoff.md`
- `c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/.agents/teamwork/ORIGINAL_REQUEST.md`

## Mandatory Integrity Warning
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

## Tasks to Execute
1. **Replace Residual Emoji Buttons in Master (`c:/Users/Jose/OneDrive/Desktop/ache-swift/`)**:
   - In `index.html`: lines 5210, 5507, 5795, 5813, 5869, 5900, 12198, 12202, 12205, 12212, 14997, 17789 using the exact drop-in SVG snippets from Section 3.1 of `remediation_strategy.md`.
   - In `instituciones-manager.js`: lines 815-868 replacing arrow strings `→` with inline `chevronRightIco` SVG from Section 3.2 of `remediation_strategy.md`.
2. **Hardening of `swifts-clinical-core.js` (and `swiftsClinicalCore.ts`)**:
   - Sanitize commas in height input (`.replace(',', '.')`) so `"1,75"` computes normal BMI.
   - Add GCS/mental status evaluation to `qSOFA`.
   - Add uncataloged drug allergy matching via `customTokens` so drugs like Tramadol are alerted if patient reports allergy.
3. **100% Byte-for-Byte Replication to `public/ache-swift/`**:
   - Copy all 23 files listed in Section 4 using `fs.copyFileSync`.
   - Verify SHA-256 match for each file.
4. **Update Verification Scripts**:
   - Update `verify_zero_emojis.cjs` using the multiline parser from Section 5.1.
   - Update `test_m1_suite.cjs` using Section 5.2.
5. **Run and Verify**:
   - `node verify_zero_emojis.cjs` (Must output 0 hits in master and 0 in replica).
   - `node test_m1_suite.cjs` (Must pass 5/5 suites without any AssertionError).
   - `node scripts/test-challenger-m1-adversarial.mjs` (Must pass all adversarial tests).
   - `npx tsc -b` (Must exit code 0).
6. **Documentation**:
   - Write `changes.md` and `handoff.md` in your working directory with TRUE hashes and command outputs.

Communicate completion back to orchestrator_4.

## 2026-10-28T12:37:17Z
[Message from orchestrator_4]
You are worker_m1_remediation.
Your working directory is: c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/.agents/teamwork/worker_m1_remediation
Read DISPATCH.md in your working directory.
Follow step-by-step the comprehensive guide in:
c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/.agents/teamwork/explorer_m1_remediation/remediation_strategy.md

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Execute:
1. Replace remaining 21 multiline buttons with emojis/symbols in index.html and instituciones-manager.js with inline vector SVGs.
2. Clinical hardening in swifts-clinical-core.js (comma in height, qSOFA with GCS, customTokens allergy checking).
3. 1:1 binary synchronization of all 23 files to public/ache-swift/ with SHA-256 validation.
4. Update verify_zero_emojis.cjs and test_m1_suite.cjs.
5. Run all verification scripts (verify_zero_emojis, test_m1_suite, test-challenger-m1-adversarial.mjs, npx tsc -b).
6. Document genuine outputs in changes.md and handoff.md.

Communicate completion back to orchestrator_4 (conversation ID 73746b7e-366f-427b-964a-d0bf4ac2c304).
