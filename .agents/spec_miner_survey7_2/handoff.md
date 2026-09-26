# Handoff Report: Specification Mining for Billing, Claims & CFDI Sandbox Integration (Survey 2)

**Agent ID:** `spec_miner_survey7_2`  
**Working Directory:** `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\spec_miner_survey7_2`  
**Parent Agent:** `parent` (`6f36267f-06be-4816-af8d-d85a7fbd5411`)  
**Type:** Hard Handoff (Task Complete)  
**Date:** 2026-09-18T09:55:00Z  

---

## 1. Observation

1. **Authoritative Request & Constraints**:
   - `ORIGINAL_REQUEST.md` (lines 98-127 under `## 2026-09-18T09:22:00Z`):
     - Line 100: *"R1. Billing & Insurance Management: Build an accounts receivable system for insurance claims. It must support both internal administrative tracking of pending/paid claims by insurer, and integration logic for generating real fiscal invoices (CFDI/PDF)."*
     - Line 112: *"R5. Controlled External APIs: For the fiscal invoice generation in R1, you must build the integration logic but route the final execution through a mock API or sandbox environment to prevent issuing real fiscal documents during development."*
     - Line 118: *"Programmatic Verification (R1): A script or test function successfully simulates generating a fiscal invoice (CFDI) and updates the internal accounts receivable state to 'Billed'."*

2. **Existing Financial & Billing Engines in MediSwift**:
   - `src/services/billingEngine.ts`:
     - Line 40: `export function matchServicePrice(query: string, servicePrices: ServicePrice[] = DEFAULT_SERVICE_PRICES, insurerName?: string)` resolves services against base prices or insurer custom pricing.
     - Line 129: `export function generateAutoCharges(patient: Patient, servicePrices: ServicePrice[] = DEFAULT_SERVICE_PRICES): CargoItem[]` creates charges from laboratory studies, imaging requests, specialty consultations, ER visits, inpatient bed stays, and clinical note NLP (sutures, wound care, ECG, splints, Foley catheters, nebulizations, RPBI disposal, OR surgical packages).
     - Line 535: `export function mergeFinanzasAutoCharges(currentFinanzas: Finanzas | undefined, autoCharges: CargoItem[]): Finanzas` preserves manual charges and user deletions (`deletedAutoSourceKeys`).
     - Line 621: `export function calculateFinanzasTotals(finanzas?: Finanzas, insurerName?: string): DetailedFinanzasTotals` computes subtotal, discounts, IVA (16%), authorized insurance amounts, deductibles, co-pays (`coaseguro`), and patient vs. insurer splits.

3. **Existing Insurance & Pricing Catalogs**:
   - `src/utils/insurerPriceResolver.ts` (lines 6-46): Implements `normalizeInsurerKey` for 13 major insurers (`particular`, `qualitas`, `chubb`, `gnp`, `axa`, `metlife`, `monterrey`, `mapfre`, `banorte`, `bupa`, `inbursa`, `atlas`, `zurich`, `hdi`) and `DEFAULT_TABULADOR_INSURERS`.
   - `src/constants/services.ts`: Master catalog of hospital procedures, exams, supplies, and room rates (`DEFAULT_SERVICE_PRICES`).
   - `src/constants/aseguradoras.ts`: Institutional insurer formats and template folder mappings (`ASEGURADORAS_CON_FORMATOS`).
   - `src/constants/hospitalBranding.ts`: Hospital institutional identity: name, address (`Av. Fco. I. Madero #714, Col. Primera, C.P. 21100, Mexicali, B.C.`), telephone, and base64 logo.

4. **Existing Accounts Receivable & Revenue Analytics**:
   - `src/components/analytics/AnalyticsRevenueCycle.tsx` (lines 17-97): Aggregates patient financial data by insurer (`p.aseguradora || 'Particular'`), tracking `totalCargos`, `totalAbonos`, `saldo`, `autorizados`, `enRevision`, `rechazados`, and `finiquitados`.
   - `src/components/insurance/InsuranceSiniestrosPanel.tsx` (lines 9-90): Real-time Carta de Garantía consumption bar and alert semaphore.

5. **Existing PDF & XML Utilities**:
   - `package.json`: `pdf-lib: ^1.17.1` is installed as a direct dependency.
   - `src/utils/clinicalPdfEngine.ts`: Vector-based PDF generation using `pdf-lib` without any browser DOM dependencies, generating binary `Uint8Array` buffers directly in Node.js and the browser.
   - `src/services/dgisXmlService.ts`: Schema-compliant XML generation with `escapeXml()` utility.
   - `src/utils/print.ts` (lines 1118-1240): `printHospitalReceipt` prints official receipts (`REC-${patient.id}`) via HTML print window.

6. **Test Environment & Baseline**:
   - Running `npm test` (`npx tsx scripts/test-e2e-suite.mjs`) executes 65 tests across 16 modules with 100% pass rate (65 passed, 0 failed), including `M07: Finanzas y Cobranza` (8 tests: TC-30 through TC-34D).

---

## 2. Logic Chain

1. **Connecting R1 and Codebase Findings**:
   - R1 mandates an "accounts receivable system for insurance claims" tracking pending and paid claims by insurer.
   - While `billingEngine.ts` calculates totals for individual patients and `AnalyticsRevenueCycle.tsx` aggregates balances on the fly, there is currently no standalone `Claim` entity or dedicated Accounts Receivable service.
   - Therefore, an explicit `Claim` domain model with fields for patient ID, insurer, policy number, siniestro, authorization code, authorized amount, deductible, co-pay, claim status, and billing timestamps must be established.

2. **Connecting R1 State Lifecycle to Acceptance Criteria**:
   - Programmatic Verification (R1) specifies that a script must update the internal accounts receivable state to `"Billed"`.
   - The current `Finanzas.estadoTramite` only uses `'En revisión' | 'Autorizado' | 'Rechazado' | 'Finiquitado'`.
   - Therefore, the new Accounts Receivable claim model must explicitly implement the state machine:
     `'Pending' -> 'Billed' -> 'Paid'` (with optional `'Rejected'`).

3. **Connecting R5 to CFDI Mock Architecture**:
   - R5 requires that fiscal invoice generation build all integration logic but route execution through a mock API / sandbox to prevent issuing real fiscal documents.
   - Mexican SAT CFDI 4.0 requires:
     - `Version="4.0"`, `Emisor` (Hospital RFC `HMC160301ABC`, Régimen `601`, C.P. `21100`), `Receptor` (Insurer RFC e.g. `QSE931209T59`, UsoCFDI `G03`, Régimen `601`), `Conceptos` (`ClaveProdServ 85121600`, `ClaveUnidad E48`), `Impuestos` (IVA 16%), `MetodoPago="PPD"`, `FormaPago="99"`.
     - `TimbreFiscalDigital 1.1`: UUID v4, SelloCFD, SelloSAT, NoCertificadoSAT, Cadena Original, and SAT QR Code URL.
   - Therefore, a dedicated `cfdiMockService.ts` can generate the fully compliant CFDI 4.0 XML and render the official PDF representation using `pdf-lib` in memory, returning a stamped result without external network calls.

4. **Connecting Verification to Programmatic Execution**:
   - Because `pdf-lib` runs headlessly in Node.js, `scripts/test-billing-cfdi-sandbox.mjs` (or an addition to `scripts/test-e2e-suite.mjs`) can run under `node --experimental-strip-types` or `tsx` without a browser, generate the XML and PDF, and assert that the claim state transitions from `'Pending'` to `'Billed'`.

---

## 3. Caveats

- **External Network Access**: As specified by R5, no live connection to SAT PAC web services (such as Finkok, Facturapi, or SW Sapien) is made during development/testing. The sandbox service simulates the stamping process deterministically.
- **CSD Private Keys**: In production, the cryptographic `.key` and `.cer` files would be stored in Cloud Secret Manager. In the sandbox mock service, signatures (`SelloCFD`, `SelloSAT`) are simulated via standard SHA-256 digests over the Cadena Original.
- **Integration Scope**: The existing `billingEngine.ts` and `FinanzasTab.tsx` do not need to be rewritten; rather, the Accounts Receivable and CFDI sandbox services seamlessly wrap and extend them.

---

## 4. Conclusion

The specification survey for Billing, Insurance Claims, Accounts Receivable, and CFDI 4.0 Mock Integration is complete. The exact architectural requirements, domain models, SAT catalog mappings, XML schema structure, PDF rendering pipeline, and sandbox state transitions have been documented in detail in `spec_report.md`.

All acceptance criteria for R1 and R5 can be cleanly implemented and programmatically verified via a dedicated test script demonstrating the transition of an accounts receivable claim to `'Billed'`.

---

## 5. Verification Method

To independently verify the evidence and findings:

1. **Verify Existing Financial and Billing Test Suite**:
   ```bash
   npm test
   ```
   *Expected Result*: All 65 tests pass, confirming `M07: Finanzas y Cobranza` is fully operational.

2. **Inspect Specification Report Artifact**:
   Review the report generated at:
   `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\spec_miner_survey7_2\spec_report.md`
   Verify:
   - Section 3: Domain Models Specification (`Claim`, `ClaimStatus`, `AccountsReceivableSummary`).
   - Section 4: CFDI 4.0 XML and PDF specification.
   - Section 5: Sandbox mock API service architecture.
   - Section 6: Features Discovered table (13 distinct features).
   - Section 7: Edge Cases table (12 edge cases).
   - Section 8: Programmatic Verification strategy for R1.
