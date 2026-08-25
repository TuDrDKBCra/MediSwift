# E2E Test Infra: Medi-Swift Bed Management, Staff CRUD, and Clinical Workspace

## Test Philosophy
- Opaque-box, requirement-driven, and regression-proof verification.
- Validates data integrity, real-time persistence, clinical ergonomics, calculation correctness, and UI responsiveness.
- Multi-tier structure:
  - **Tier 1**: Feature Coverage (Isolated unit & component flows >= 5 per feature area).
  - **Tier 2**: Boundary & Corner Cases (Extreme values, empty collections, rapid toggling, special characters).
  - **Tier 3**: Cross-Feature Combinations (Bed reassignments + staff digital signatures + clinical note macros).
  - **Tier 4**: Real-World Application Scenarios (End-to-end patient emergency admission, triage, bed transfer, SOAP note creation with macros, and discharge).

---

## Feature Inventory & Test Mapping
| # | Feature | Requirement Source | Tier 1 | Tier 2 | Tier 3 | Tier 4 |
|---|---------|-------------------|:------:|:------:|:------:|:------:|
| 1 | Dynamic Bed Model & Seed | ORIGINAL_REQUEST §R1 | 5 | 5 | ✓ | ✓ |
| 2 | Bed CRUD (Add, Edit, Move, Delete) | ORIGINAL_REQUEST §R1 | 5 | 5 | ✓ | ✓ |
| 3 | Multi-Area Coverage (Urgencias, Choque, Obs, Piso, UCI) | ORIGINAL_REQUEST §R1 | 5 | 5 | ✓ | ✓ |
| 4 | Patient Assignment & Stay Timers | ORIGINAL_REQUEST §R1 | 5 | 5 | ✓ | ✓ |
| 5 | Bed Equipment & Maintenance States | ORIGINAL_REQUEST §R1 | 5 | 5 | ✓ | ✓ |
| 6 | Staff Subaccount Schema & Seed | ORIGINAL_REQUEST §R2 | 5 | 5 | ✓ | ✓ |
| 7 | Staff CRUD (Add, Edit, Deactivate, Delete) | ORIGINAL_REQUEST §R2 | 5 | 5 | ✓ | ✓ |
| 8 | Professional License & Specialties (Cédula) | ORIGINAL_REQUEST §R2 | 5 | 5 | ✓ | ✓ |
| 9 | Real-Time Identity Sync & Signatures | ORIGINAL_REQUEST §R2 | 5 | 5 | ✓ | ✓ |
| 10 | Clinical Command Center & SOAP Macros | ORIGINAL_REQUEST §R3 | 5 | 5 | ✓ | ✓ |
| 11 | Emergency Order Bundles & Prescriptions | ORIGINAL_REQUEST §R3 | 5 | 5 | ✓ | ✓ |
| 12 | Telemetry Glance Bar & Shock Alerts | ORIGINAL_REQUEST §R3 | 5 | 5 | ✓ | ✓ |
| 13 | Fast CIE-10 Search & Decision Assist | ORIGINAL_REQUEST §R3 | 5 | 5 | ✓ | ✓ |
| 14 | Material 3 Styling & WCAG 2.2 Touch Compliance | ORIGINAL_REQUEST §R3 | 5 | 5 | ✓ | ✓ |

---

## Test Architecture
- **Test Runner**: Node.js automated test runner (`scripts/test-e2e-suite.mjs`, `scripts/test-clinical-edge-cases.mjs`).
- **Pass/Fail Semantics**: All test assertions must exit with code `0`. Any assertion failure produces a non-zero exit code.
- **Build Verification**: `npm run build` verifies clean TypeScript compilation with zero type errors.

---

## Real-World Application Scenarios (Tier 4)
| # | Scenario | Features Exercised | Complexity |
|---|----------|--------------------|------------|
| 1 | Acute Coronary Syndrome (SCA) Emergency Workflow | Bed assignment in Choque -> SOAP note macro insertion -> Telemetry Shock index monitor -> Emergency order bundle -> Prescription generation with Cédula Profesional signature | High |
| 2 | Pediatric Respiratory Distress (IRAS) Transfer | Patient admission in Urgencias -> Bed transfer to Observación Pediatría -> Weight-adjusted dosing calculation -> Digital signature update | High |
| 3 | Shift Change & Multi-Subaccount Administration | Adding new physician subaccount in AccountSettingsModal -> Quick-switching active identity -> Verifying real-time signature update on medical notes and discharge recipe | High |
| 4 | Surge Bed Management & Reconfiguration | Dynamic creation of temporary stretchers in Urgencias -> Equipment status update (O2 + Monitor) -> Patient assignment -> Bed status transition to cleaning upon discharge | High |

---

## Coverage Thresholds
- **Current Baseline**: 52 test cases passing across Modules M1-M15.
- **Target Suite**: ≥ 70 test cases passing across Modules M1-M18.
- **Clean Build**: TypeScript compilation with zero errors.
