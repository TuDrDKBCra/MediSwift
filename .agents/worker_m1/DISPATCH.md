# Dispatch: Worker M1 — Billing, Insurance Claims Accounts Receivable & CFDI 4.0 Mock Sandbox

## Mission
Implement Milestone 1 for MediSwift HIS:
1. **Accounts Receivable for Insurance Claims (R1)**:
   - File: `src/types/billing.ts` defining `Claim`, `ClaimStatus` ('Pending' | 'Billed' | 'Paid' | 'Rejected'), `InsurerEntity`, `ClaimItem`, and `AccountsReceivableSummary`.
   - File: `src/services/billing/accountsReceivableService.ts` providing claim creation from patient finance charges, filtering/grouping by insurer, aging buckets (0-30, 31-60, 61-90, 90+ days), and claim status transitions.
2. **SAT CFDI 4.0 XML & Headless PDF Sandbox Service (R1 & R5)**:
   - File: `src/services/billing/cfdiMockService.ts` providing deterministic simulation of Mexican SAT CFDI 4.0:
     - Generates compliant XML (`cfdi:Comprobante` v4.0 with `Emisor`, `Receptor`, `Conceptos`, `Impuestos`, `TimbreFiscalDigital` v1.1, UUID v4, SelloCFD, SelloSAT, RFCs, and catalogs).
     - Generates vector-based PDF invoice representation using `pdf-lib` (pure headless TypeScript/JavaScript without browser DOM dependencies).
     - Controlled sandbox API that takes a claim in `'Pending'` status, simulates digital stamping, attaches UUID/XML/PDF, and transitions the claim's state to `'Billed'`.
3. **Programmatic Verification (R1)**:
   - File: `scripts/verify-r1-billing.mjs` (executable via `node scripts/verify-r1-billing.mjs` or `npx tsx`):
     - Sets up a claim in accounts receivable in `'Pending'` state.
     - Simulates CFDI fiscal invoice generation.
     - Verifies that the internal accounts receivable state is updated to `'Billed'`.
     - Asserts valid UUID, XML presence, and non-empty PDF bytes.
     - Exits with code 0 on success.

## Exclusive File Ownership
- `src/types/billing.ts`
- `src/services/billing/accountsReceivableService.ts`
- `src/services/billing/cfdiMockService.ts`
- `scripts/verify-r1-billing.mjs`

## Inputs
Read:
- `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md` (R1, R5, AC R1)
- `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\spec_miner_survey7_2\spec_report.md`
- `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\spec_miner_survey7_2\handoff.md`

## Mandatory Integrity Warning
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

## Completion Criteria
1. Full TypeScript types and services implemented.
2. `scripts/verify-r1-billing.mjs` executes and passes cleanly with exit code 0.
3. `npm test` continues to pass 100%.
4. Write `handoff.md` in `.agents/worker_m1/` with exact commands, outputs, and verification evidence.

## 2026-09-18T03:01:55Z
You are worker_m1. Your working directory is C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_m1. Read your DISPATCH.md in your working directory and read C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md (under ## 2026-09-18T09:22:00Z).
Also read C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\spec_miner_survey7_2\spec_report.md and handoff.md for exact specifications.

Your tasks:
1. Implement `src/types/billing.ts` (Claim, ClaimStatus 'Pending'|'Billed'|'Paid'|'Rejected', InsurerEntity, ClaimItem, AccountsReceivableSummary).
2. Implement `src/services/billing/accountsReceivableService.ts` (AR tracking, claim creation, insurer aggregation, aging analysis, state transitions).
3. Implement `src/services/billing/cfdiMockService.ts` (deterministic Mexican SAT CFDI 4.0 XML generation, headless vector PDF invoice generation using `pdf-lib`, and sandbox stamping transitioning claim to 'Billed').
4. Implement `scripts/verify-r1-billing.mjs` verifying that CFDI invoice generation updates internal accounts receivable claim state to 'Billed' (Programmatic Verification R1).
5. Run `node scripts/verify-r1-billing.mjs` and `npm test` to verify zero regressions.
6. Write `handoff.md` with complete evidence.

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.
