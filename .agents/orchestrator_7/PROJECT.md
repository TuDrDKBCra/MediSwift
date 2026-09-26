# Project: MediSwift Administrative & Operational Expansion

## Architecture
MediSwift is a React 19 single-page hospital information system (HIS) integrated with Firebase Firestore and local memory/fallback providers.
The administrative and operational expansion introduces four primary modules:
1. **Billing & Insurance AR Engine (`src/services/billing/`)**: Cross-patient accounts receivable, claim lifecycle (`Pending` -> `Billed` -> `Paid` -> `Rejected`), SAT CFDI 4.0 XML generation, headless vector PDF invoices via `pdf-lib`, and a sandbox mock PAC service.
2. **Public Patient Kiosk (`src/components/kiosk/`, `src/utils/kioskSanitizer.ts`)**: Public unauthenticated route `/kiosco/:id` intercepted in `src/App.tsx` before `AppSecurityBoundary`. Strictly strips all clinical notes/diagnoses and presents masked queue/room tracing.
3. **Executive Analytics Engine (`src/services/analytics/`, `src/components/analytics/`)**: Pure metrics aggregation functions calculating average wait times in Urgencias, hospital admission rates, and medication consumption. Charting UI with resilience to empty/partial datasets.
4. **Pharmacy Lot & Expiration Guard (`src/services/pharmacy/`, `src/hooks/usePharmacyWorkflows.ts`)**: Lot and expiration date tracking, automated alert engine flagging 3-month windows, stock thresholds, and 15-day "Near Expiration" badges, plus strict dispatch blocking of expired medications with admin override.

---

## Feature Inventory
| # | Feature | Description | Milestone | Source |
|---|---|---|---|---|
| F01 | Insurance Claims AR System | Accounts receivable tracking for pending/paid claims by insurer | M1 | ORIGINAL_REQUEST R1 |
| F02 | Claim State Lifecycle | Model `ClaimStatus` ('Pending' \| 'Billed' \| 'Paid' \| 'Rejected') | M1 | ORIGINAL_REQUEST R1 |
| F03 | CFDI 4.0 XML Generation | Mexican SAT CFDI 4.0 schema-compliant XML invoice structure | M1 | ORIGINAL_REQUEST R1 & R5 |
| F04 | CFDI Headless PDF Generator | Vector-based PDF invoice generation using `pdf-lib` without DOM | M1 | ORIGINAL_REQUEST R1 |
| F05 | CFDI Mock / Sandbox PAC API | Controlled sandbox service simulating digital stamping and transitioning claim state to 'Billed' | M1 | ORIGINAL_REQUEST R1, R5, AC R1 |
| F06 | Public Kiosk Route | Unauthenticated route `/kiosco/:id` (and query/hash fallback) bypassing `AppSecurityBoundary` | M2 | ORIGINAL_REQUEST R2, AC R2 |
| F07 | Zero Clinical Leakage Sanitizer | Stripping all clinical notes, diagnoses, CIE-10, vital signs, prescriptions, and financial balances | M2 | ORIGINAL_REQUEST R2, Constraints |
| F08 | Queue & Room Tracing Display | Public waiting room display showing folio, masked patient name, queue position, room/bed, and status | M2 | ORIGINAL_REQUEST R2 |
| F09 | Charting Library Integration | Integrate Recharts or Chart.js for data visualization in React 19 | M3 | ORIGINAL_REQUEST R3 |
| F10 | Urgencias Average Wait Time | Pure calculation of average wait times in emergency/triage queue | M3 | ORIGINAL_REQUEST R3 |
| F11 | Hospital Admission Rate | Pure calculation of emergency-to-inpatient admission rates | M3 | ORIGINAL_REQUEST R3 |
| F12 | Medication Consumption Metric | Pure calculation of medication consumption volume across patients | M3 | ORIGINAL_REQUEST R3 |
| F13 | Empty / Partial Dataset Resilience | UI components render gracefully with zero crashes on empty or incomplete datasets | M3 | ORIGINAL_REQUEST R3, Constraints |
| F14 | Mock Firestore Aggregation Test | Programmatic verification computing metrics from seeded mock Firestore patients | M3 | ORIGINAL_REQUEST AC R3 |
| F15 | Pharmacy Lot & Expiration Tracking | Med and request item schemas tracking specific lot numbers and expiration dates | M4 | ORIGINAL_REQUEST R4 |
| F16 | Automated Expiration & Stock Alerts | Alert query flagging stock below minimum and batches within 3 months of expiration | M4 | ORIGINAL_REQUEST R4 |
| F17 | 15-Day "Near Expiration" Flag | Explicitly flagging medication lots expiring in <= 15 days as "Near Expiration" | M4 | ORIGINAL_REQUEST R4, AC R4 |
| F18 | Strict Dispatch Blocking of Expired Meds | Preventing dispatch of expired medications unless explicitly overridden by an administrator | M4 | ORIGINAL_REQUEST R4, Constraints |
| F19 | Comprehensive Programmatic Test Suite | Automated verification script testing all 4 verification criteria (R1, R2, R3, R4) | M5 | ORIGINAL_REQUEST AC R1-R4 |
| F20 | Clean TypeScript Build (0 errors) | Fix any pre-existing TypeScript compilation issues so `npm run build` succeeds cleanly | M5 | ORIGINAL_REQUEST AC Clean Build |

---

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|---|---|---|---|
| M1 | Billing, Claims AR & CFDI Sandbox | Features F01, F02, F03, F04, F05 | None | PLANNED |
| M2 | Public Patient Kiosk & Queue Tracing | Features F06, F07, F08 | None | PLANNED |
| M3 | Executive Analytics Dashboard | Features F09, F10, F11, F12, F13, F14 | None | PLANNED |
| M4 | Advanced Pharmacy Lots & Alerts | Features F15, F16, F17, F18 | None | PLANNED |
| M5 | E2E Suite, Clean Build & Hardening | Features F19, F20 | M1, M2, M3, M4 | PLANNED |

---

## Interface Contracts

### M1: Billing & Accounts Receivable
- `Claim`: `{ id: string; patientId: string; insurerId: string; insurerNombre: string; poliza: string; siniestro: string; status: 'Pending' | 'Billed' | 'Paid' | 'Rejected'; montoAutorizado: number; subtotal: number; iva: number; total: number; fechaCreacion: string; cfdiUuid?: string; cfdiXml?: string; cfdiPdfBase64?: string; }`
- `simulateCfdiStamp(claim: Claim): Promise<{ success: boolean; uuid: string; xml: string; pdfBytes: Uint8Array; updatedStatus: 'Billed' }>`

### M2: Public Kiosk & Sanitizer
- `PublicKioskTracingData`: `{ id: string; displayFolio: string; maskedName: string; estado: string; estadoLabel: string; estadoDescription: string; habitacion?: string; camaLabel?: string; prioridad?: 'Rojo' | 'Amarillo' | 'Verde'; horaRecepcion?: string; queuePosition?: number; totalInQueue?: number; stepNumber: number; }`
- `sanitizeForPublicKiosk(patient: Patient, queueContext?: { queuePosition: number; totalInQueue: number }): PublicKioskTracingData`
- Route matching: `isKioskRoute(pathname: string, search: string): { isKiosk: boolean; kioskId?: string }`

### M3: Executive Analytics Engine
- `computeAverageWaitTimeUrgencias(patients: Patient[]): number` (minutes)
- `computeAdmissionRate(patients: Patient[]): number` (percentage 0 - 100)
- `computeMedicationConsumption(patients: Patient[]): { medId: string; medicamento: string; totalConsumed: number }[]`
- `AnalyticsExecutiveCockpit`: component accepting `patients?: Patient[]` with null/empty safety and visual empty state fallback.

### M4: Pharmacy Inventory & Dispatch Guard
- `MedicationLot`: `{ lotNumber: string; expirationDate: string; stock: number; isNearExpiration?: boolean; isExpired?: boolean; }`
- `evaluateLotStatus(expirationDate: string, currentDate?: Date): { daysRemaining: number; isExpired: boolean; isNearExpiration: boolean; isExpiringSoon: boolean; statusLabel: 'Expired' | 'Near Expiration' | 'Expiring Soon' | 'Valid' }`
- `validateMedicationDispatch(med: Med, cantidad: number, options?: { adminOverride?: boolean; userRole?: string }): { canDispatch: boolean; reason?: string }`

---

## Code Layout
- `src/types/billing.ts` — Billing, Claims AR, and CFDI types
- `src/services/billing/accountsReceivableService.ts` — AR tracking and claims management
- `src/services/billing/cfdiMockService.ts` — CFDI 4.0 XML and PDF generation sandbox
- `src/types/kiosk.ts` — Public kiosk data contracts
- `src/utils/kioskSanitizer.ts` — Privacy projection and data stripping
- `src/views/PublicKioskView.tsx` — Public unauthenticated kiosk component
- `src/services/analytics/executiveAnalyticsEngine.ts` — Pure calculation functions
- `src/components/analytics/ExecutiveAnalyticsDashboard.tsx` — Executive charts & KPI cards
- `src/types/pharmacyLots.ts` — Lot and expiration data models
- `src/services/pharmacy/inventoryAlertEngine.ts` — Alert evaluation and dispatch guards
- `scripts/verify-r1-billing.mjs` — Programmatic verification script for R1
- `scripts/verify-r2-kiosk.mjs` — Programmatic verification script for R2
- `scripts/verify-r3-analytics.mjs` — Programmatic verification script for R3
- `scripts/verify-r4-pharmacy.mjs` — Programmatic verification script for R4
- `scripts/verify-all-pillars.mjs` — Master programmatic verification runner
