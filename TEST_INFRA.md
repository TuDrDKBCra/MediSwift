# MediSwift HIS — E2E Test Infrastructure & Verification Harness

## 1. Overview & Mission

The MediSwift Hospital Information System (HIS) operational expansion introduces four foundational pillars:
1. **Pillar R1: Billing & Insurance Accounts Receivable (AR)** — Claim lifecycle management, SAT CFDI 4.0 XML generation, headless vector PDF rendering via `pdf-lib`, and controlled PAC sandbox stamping.
2. **Pillar R2: Public Patient Kiosk & Queue Tracing** — Unauthenticated waiting room display (`/kiosco/:id`), global auth redirect bypass, patient name masking, and strict zero clinical data leakage.
3. **Pillar R3: Executive Analytics Dashboard** — Pure statistical aggregation engines calculating average Urgencias wait times, hospital admission rates, and drug consumption volumes with total resilience against empty/partial data.
4. **Pillar R4: Pharmacy Lots & Expiration Tracking** — 15-day "Near Expiration" alerting, 3-month (90-day) expiration monitoring, minimum stock threshold alerts, and strict dispatch blocking of expired lots with administrator override.

The testing infrastructure is designed to provide **deterministic, progressive, and opaque-box programmatic verification** across all four pillars.

---

## 2. Test Architecture & Directory Layout

```
MedicaCiudad/
├── scripts/
│   ├── verify-all-pillars.mjs      # Master verification runner orchestrating all pillars
│   ├── verify-r1-billing.mjs       # Pillar 1 standalone verification runner (CFDI & AR)
│   ├── verify-r2-kiosk.mjs         # Pillar 2 standalone verification runner (Kiosk & Privacy)
│   ├── verify-r3-analytics.mjs     # Pillar 3 standalone verification runner (Analytics & Seeding)
│   ├── verify-r4-pharmacy.mjs      # Pillar 4 standalone verification runner (Lots & Dispatch Guard)
│   └── test-pillars-e2e.mjs        # Adversarial & boundary E2E assertion suite
├── TEST_INFRA.md                   # This architectural document
└── .agents/
    └── test_writer_e2e_7/          # Test Writer workspace (metadata only)
        ├── BRIEFING.md
        ├── DISPATCH.md
        ├── progress.md
        ├── TEST_READY.md
        └── handoff.md
```

---

## 3. Dual-Mode Progressive Testability

To support concurrent milestone development without blocking the test pipeline, each verification module implements **Progressive Dual-Mode Execution**:

```
                              ┌─────────────────────────┐
                              │  verify-all-pillars.mjs │
                              └────────────┬────────────┘
                                           │
                ┌──────────────────────────┼──────────────────────────┐
                │                          │                          │
        [Pillar Script]            [Pillar Script]            [Pillar Script]
                │                          │                          │
       Does live module           Does live module           Does live module
        exist in src/?             exist in src/?             exist in src/?
         /          \               /          \               /          \
       YES          NO            YES          NO            YES          NO
        │            │             │            │             │            │
   [LIVE MODULE] [CONTRACT]   [LIVE MODULE] [CONTRACT]   [LIVE MODULE] [CONTRACT]
    (Real Code)   (Harness)    (Real Code)   (Harness)    (Real Code)   (Harness)
```

1. **`LIVE MODULE` Mode**: When the milestone worker has committed implementation files to `src/`, the verification script imports the real TypeScript/JavaScript modules directly, exercising production code.
2. **`CONTRACT HARNESS` Mode**: If an implementation file is still in progress, the script falls back to an in-memory specification validator conforming strictly to `PROJECT.md` interface contracts. This ensures that the master runner can execute immediately, validate contract invariants, and test edge cases without crashing.

When a worker completes their milestone, the harness automatically detects the files on disk and transitions the pillar status from `[IN PROGRESS: CONTRACT HARNESS]` to `[LIVE MODULE]`.

---

## 4. Verification Pillars & Test Matrix

### Pillar R1: Billing & Accounts Receivable with CFDI 4.0 Sandbox

- **Verification Target**: `src/services/billing/accountsReceivableService.ts` & `src/services/billing/cfdiMockService.ts`
- **Authoritative Source**: `ORIGINAL_REQUEST.md` (R1, R5, AC R1), `PROJECT.md` (M1)
- **Standalone Runner**: `node --experimental-strip-types scripts/verify-r1-billing.mjs`

| Test ID | Test Name | Invariant / Acceptance Criterion |
|---|---|---|
| `TC-01` | Claim Initialization | Initializes claim with status `'Pending'`, authorized amounts, and insurer metadata. |
| `TC-02` | CFDI Stamping & PDF | Generates CFDI 4.0 XML with valid PAC Timbre and binary vector PDF via `pdf-lib`. |
| `TC-03` | **AR State Transition (AC R1)** | Transitions claim status from `'Pending'` to `'Billed'` upon successful fiscal stamping. |
| `TC-04` | Multi-Insurer Aging | Aggregates balances across canonical insurers and buckets claims by aging (0-30, 31-60, 61-90, 90+). |
| `TC-05` | AR State Machine Guardrails | Strictly prevents illegal transitions (`Pending` -> `Paid`, `Billed` -> `Pending`, modifying `Paid`). |
| `TC-06` | XML Escaping & Currency Words | Sanitizes XML special characters (`<>&"'`) and renders Spanish text for currency amounts. |
| `TC-07` | SAT Fiscal Cancellation | Simulates cancellation protocol with official SAT motives (01, 02, 03, 04) and signed receipt. |

---

### Pillar R2: Public Patient Kiosk & Queue Tracing

- **Verification Target**: `src/utils/kioskSanitizer.ts`, `src/views/PublicKioskView.tsx`
- **Authoritative Source**: `ORIGINAL_REQUEST.md` (R2, AC R2, Constraints), `PROJECT.md` (M2)
- **Standalone Runner**: `node --experimental-strip-types scripts/verify-r2-kiosk.mjs`

| Test ID | Test Name | Invariant / Acceptance Criterion |
|---|---|---|
| `R2.1` | Route Matching | Accurately identifies `/kiosco/:id`, `/kiosco`, and `?modulo=kiosco&id=...` while rejecting internal routes. |
| `R2.2` | **Auth Bypass (AC R2)** | Verifies that unauthenticated visitors to `/kiosco/:id` bypass `AppSecurityBoundary` without login redirects. |
| `R2.3` | **Zero Clinical Leakage (Constraint)** | Strips all `notaMedica`, `diagnostico`, `cie10`, `signosVitales`, `receta`, `finanzas`, `curp`, and phone numbers. |
| `R2.4` | Name Masking | Transforms "Carlos Eduardo Ramírez Mendoza" to "Carlos R. M." to preserve waiting room privacy. |
| `R2.5` | Public Projection Fields | Projects display folio (`URG-109`), room/bed (`CHOQUE-01`), step number, and queue position. |
| `R2.6` | Adversarial Resilience | Safely handles null patient records, empty objects, and directory traversal URL strings. |

---

### Pillar R3: Executive Analytics Dashboard & Metrics Aggregation

- **Verification Target**: `src/services/analytics/executiveAnalyticsEngine.ts`
- **Authoritative Source**: `ORIGINAL_REQUEST.md` (R3, AC R3, Constraints), `PROJECT.md` (M3)
- **Standalone Runner**: `node --experimental-strip-types scripts/verify-r3-analytics.mjs`

| Test ID | Test Name | Invariant / Acceptance Criterion |
|---|---|---|
| `R3.1` | **Mock Firestore Seeding (AC R3)** | Seeds a realistic patient fixture into an in-memory `MockFirestore` and verifies collection queries. |
| `R3.2` | **Urgencias Average Wait Time (AC R3)** | Computes the arithmetic mean elapsed time from reception to consultation (verified at 30.0 min). |
| `R3.3` | **Hospital Admission Rate (AC R3)** | Computes emergency-to-inpatient admission rate percentage (verified at 50.0%). |
| `R3.4` | **Medication Consumption (AC R3)** | Aggregates total units consumed grouped by medication identifier across prescriptions and requests. |
| `R3.5` | **Empty/Partial Dataset Resilience (Constraint)** | Handles `[]`, `undefined`, `null`, and corrupt records without NaN or unhandled exceptions. |

---

### Pillar R4: Pharmacy Inventory Lots, Expiration Tracking & Dispatch Guard

- **Verification Target**: `src/services/pharmacy/inventoryAlertEngine.ts`
- **Authoritative Source**: `ORIGINAL_REQUEST.md` (R4, AC R4, Constraints), `PROJECT.md` (M4)
- **Standalone Runner**: `node --experimental-strip-types scripts/verify-r4-pharmacy.mjs`

| Test ID | Test Name | Invariant / Acceptance Criterion |
|---|---|---|
| `R4.1` | **15-Day "Near Expiration" Alert (AC R4)** | Creates a lot expiring in 15 days and verifies `isNearExpiration: true` and label `'Near Expiration'`. |
| `R4.2` | 3-Month Expiration Window | Flags lots expiring within 90 days (e.g. 45 days) as `'Expiring Soon'`. |
| `R4.3` | Minimum Stock Threshold | Flags inventory items whose stock level falls below or equal to `stockMinimo`. |
| `R4.4` | **Strict Expired Dispatch Blocking (Constraint)** | Rejects dispensing attempts from expired lots for nurses, physicians, and standard roles. |
| `R4.5` | **Admin Override Exception (Constraint)** | Permits dispensing from expired lots only when authorized by an administrator or director. |
| `R4.6` | Stock Quantity Boundary | Enforces dispensing limits against available stock quantities. |

---

## 5. Execution Manual & CLI Guide

### 1. Run Master Verification Across All 4 Pillars
```bash
node scripts/verify-all-pillars.mjs
```
Runs all four pillar scripts in isolated child processes, aggregates test results, prints visual summaries, and exits with code 0 on complete pass.

### 2. Run a Single Pillar
```bash
# Verify only Pillar 1 (Billing & CFDI)
node scripts/verify-all-pillars.mjs --pillar=r1

# Verify only Pillar 2 (Public Kiosk)
node scripts/verify-all-pillars.mjs --pillar=r2

# Verify only Pillar 3 (Analytics Engine)
node scripts/verify-all-pillars.mjs --pillar=r3

# Verify only Pillar 4 (Pharmacy Lots)
node scripts/verify-all-pillars.mjs --pillar=r4
```

### 3. Run Individual Standalone Scripts Directly
```bash
node --experimental-strip-types scripts/verify-r1-billing.mjs
node --experimental-strip-types scripts/verify-r2-kiosk.mjs
node --experimental-strip-types scripts/verify-r3-analytics.mjs
node --experimental-strip-types scripts/verify-r4-pharmacy.mjs
```

### 4. Output Machine-Readable JSON for CI/CD
```bash
node scripts/verify-all-pillars.mjs --json
```

### 5. Run Adversarial & Boundary E2E Suite
```bash
node --experimental-strip-types scripts/test-pillars-e2e.mjs
```

---

## 6. Exit Codes and CI/CD Semantics

- **Exit Code 0**: All executed checks passed successfully (100% pass rate).
- **Exit Code 1**: One or more assertions failed, or a fatal runner error occurred.
