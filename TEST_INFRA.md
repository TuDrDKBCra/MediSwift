# E2E Test Infra: MediSwift Continuous Medical Document & Global NOM Removal

## Test Philosophy
- Requirement-driven, opaque-box testing derived from `ORIGINAL_REQUEST.md` and user-facing specifications.
- Methodology: Category-Partition + Boundary Value Analysis + Pairwise Combinatorial + Real-World Workload Testing.
- Zero tolerance for test-case cheating or synthetic pass facades.

## Feature Inventory & Test Mapping
| # | Feature | Requirement Source | Tier 1 (Coverage) | Tier 2 (Boundaries) | Tier 3 (Interactions) | Tier 4 (Scenarios) |
|---|---------|-------------------|:-----------------:|:-------------------:|:---------------------:|:------------------:|
| 1 | Global UI Elimination of NOM Mentions | ORIGINAL_REQUEST §R3 | 5 | 5 | ✓ | ✓ |
| 2 | Print & PDF Header/Footer Cleaning | ORIGINAL_REQUEST §R3 | 5 | 5 | ✓ | ✓ |
| 3 | Internal Schema Key Preservation | ORIGINAL_REQUEST §R3, §R4 | 5 | 5 | ✓ | ✓ |
| 4 | Ache-Swift Continuous White Sheet Canvas | ORIGINAL_REQUEST §R1 | 5 | 5 | ✓ | ✓ |
| 5 | Ache-Swift Navy/Blue Section Banners | ORIGINAL_REQUEST §R1 | 5 | 5 | ✓ | ✓ |
| 6 | 14 Continuous Section Flow | ORIGINAL_REQUEST §R1 | 5 | 5 | ✓ | ✓ |
| 7 | Left Vertical Navigation Rail & Scroll Spy | ORIGINAL_REQUEST §R1 | 5 | 5 | ✓ | ✓ |
| 8 | Sticky Contextual Medical Toolbar | ORIGINAL_REQUEST §R2 | 5 | 5 | ✓ | ✓ |
| 9 | Text Formatting & Cursor Retention | ORIGINAL_REQUEST §R2 | 5 | 5 | ✓ | ✓ |
| 10 | Vital Signs Quick Insertion Shortcut | ORIGINAL_REQUEST §R2 | 5 | 5 | ✓ | ✓ |
| 11 | Contextual CIE-10 Selector & Fast Chips | ORIGINAL_REQUEST §R2 | 5 | 5 | ✓ | ✓ |
| 12 | Normal Physical Exam Templates | ORIGINAL_REQUEST §R2 | 5 | 5 | ✓ | ✓ |
| 13 | Prescription Table Insertion | ORIGINAL_REQUEST §R2 | 5 | 5 | ✓ | ✓ |
| 14 | Robust Autosave & Manual Save Feedback | ORIGINAL_REQUEST §R4 | 5 | 5 | ✓ | ✓ |
| 15 | Firestore Compatibility & StripUndefined | ORIGINAL_REQUEST §R4 | 5 | 5 | ✓ | ✓ |
| 16 | History & AcheSwift Live Synchronization | ORIGINAL_REQUEST §R4 | 5 | 5 | ✓ | ✓ |
| 17 | Clean Print & PDF Generation | ORIGINAL_REQUEST §R4 | 5 | 5 | ✓ | ✓ |

## Test Architecture
- Test Runner: Node.js test script `node scripts/test-e2e-hc-ache-suite.mjs`.
- Output format: TAP / structured pass-fail assertions with exit code 0 on 100% pass, non-zero on failure.
- Scope: Validates AST/codebase guarantees, string isolation, schema integrity, DOM structure, markdown utilities, autosave mechanics, and simulation of real patient consultations.

## Real-World Application Scenarios (Tier 4)
| # | Scenario | Features Exercised | Complexity |
|---|----------|--------------------|------------|
| 1 | Emergency Adult Consultation (SCA / Precordial Pain) | F4, F6, F7, F8, F10, F11, F13, F14, F15 | High |
| 2 | Routine Pediatric Wellness Exam (Crecimiento & Desarrollo) | F4, F6, F7, F10, F12, F14, F16 | High |
| 3 | Neonatal Screening & Delivery Room Assessment | F4, F6, F7, F10, F12, F15, F17 | High |
| 4 | Chronic Disease Follow-up (DM2 / HTA) with Complex Rx | F4, F6, F8, F9, F11, F13, F14, F17 | High |
| 5 | Clean Official Document Export & Legal Printing | F1, F2, F3, F6, F14, F15, F17 | High |

## Coverage Thresholds
- Tier 1: ≥ 85 test assertions (≥ 5 per feature across 17 features)
- Tier 2: ≥ 85 test assertions (boundary conditions, empty fields, character escapes, network errors)
- Tier 3: ≥ 17 cross-feature integration assertions
- Tier 4: ≥ 5 end-to-end clinical workflow scenario assertions
- Tier 5: Adversarial edge cases & coverage hardening
- **Total Minimum Target**: ≥ 190 automated assertions passing with 100% success rate.
