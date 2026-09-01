# E2E Test Infra: Clinical History Redesign & MediSwift / AcheSwift Parity

## Test Philosophy
- Requirement-driven, opaque-box testing based on `ORIGINAL_REQUEST.md`.
- Zero tolerance for color discrepancies (no green/teal where navy/blue is required).
- Zero tolerance for inverted or mixed patient names.
- Zero tolerance for default arbitrary prefill.
- Complete verification of 1-click «Autorellenar NEG», pediatric/neonatal rich fields, somatometry calculations, and live sync.
- Mandatory 0 errors on `npm run build` and `tsc -b`.

## Feature Inventory & Test Coverage Goals
| # | Feature | Requirement Source | Tier 1 (Coverage) | Tier 2 (Boundaries) | Tier 3 (Interactions) |
|---|---------|-------------------|:-----------------:|:-------------------:|:---------------------:|
| 1 | Navy/Blue Palette | ORIGINAL_REQUEST §R1 | 5 cases | 5 cases | ✓ |
| 2 | Subtype Styling | ORIGINAL_REQUEST §R1 | 5 cases | 5 cases | ✓ |
| 3 | Left Sidebar Navigation | ORIGINAL_REQUEST §R2 | 5 cases | 5 cases | ✓ |
| 4 | Section Status Badges | ORIGINAL_REQUEST §R2 | 5 cases | 5 cases | ✓ |
| 5 | Clean Layout & Cards | ORIGINAL_REQUEST §R5 | 5 cases | 5 cases | ✓ |
| 6 | Discrete Patient Fields | ORIGINAL_REQUEST §R3 | 5 cases | 5 cases | ✓ |
| 7 | Deterministic Name Parser | ORIGINAL_REQUEST §R3 | 5 cases | 5 cases | ✓ |
| 8 | Insurer PDF & Sync Safety | ORIGINAL_REQUEST §R3 | 5 cases | 5 cases | ✓ |
| 9 | Clean Note Initialization | ORIGINAL_REQUEST §R4 | 5 cases | 5 cases | ✓ |
| 10 | 1-Click 'Autorellenar NEG' | ORIGINAL_REQUEST §R4 | 5 cases | 5 cases | ✓ |
| 11 | Pediatric & RN Subtypes | ORIGINAL_REQUEST §R1, §R5 | 5 cases | 5 cases | ✓ |
| 12 | Somatometry & BMI Calc | ORIGINAL_REQUEST §R5 | 5 cases | 5 cases | ✓ |
| 13 | Clinical Editing Tools | ORIGINAL_REQUEST §R5 | 5 cases | 5 cases | ✓ |
| 14 | Real-Time Sync Bridge | ORIGINAL_REQUEST §R5 | 5 cases | 5 cases | ✓ |
| 15 | Build & TypeScript 0 Errors | ORIGINAL_REQUEST §Acceptance | 5 cases | 5 cases | ✓ |

## Test Architecture
- Test Suite Location: `scripts/test-clinical-parity-suite.mjs` / `tests/`
- Test Runner Invocation: `node scripts/test-clinical-parity-suite.mjs`
- Build & Typecheck Invocation: `npm run build` && `npx tsc -b`

## Real-World Application Scenarios (Tier 4)
| # | Scenario | Features Exercised | Target Outcome |
|---|----------|--------------------|----------------|
| 1 | Adult Routine Triage & Consultation | F1, F3, F4, F6, F7, F9, F10, F12, F13 | Complete adult record with 1-click NEG and BMI calc |
| 2 | Pediatric High-Risk Evaluation | F2, F3, F4, F6, F7, F11, F13 | Pediatric history with milestones, vaccines, and legal guardian |
| 3 | Neonatal Delivery & Vital Prophylaxis | F2, F3, F4, F6, F7, F11, F13 | RN history with APGAR 1/5/10, Silverman, Capurro, and screening |
| 4 | Multi-Word Name Insurer Claim | F6, F7, F8, F13 | Insurer claim for "María del Carmen De la Rosa Montes" without name inversion |
| 5 | Cross-Window Live Synchronization | F8, F14, F15 | Edit in MediSwift reflected immediately in AcheSwift without corruption |
