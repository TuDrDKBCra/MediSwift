# Dispatch: Survey 2 — Billing, Insurance Claims & CFDI Mock Integration

## Objective
Survey the MediSwift codebase and specifications for:
1. Billing & Insurance Management:
   - Existing billing, claims, invoice, or accounting services and interfaces in `src/` (e.g. `src/types/`, `src/services/`).
   - Accounts receivable tracking for pending/paid claims by insurer.
   - What data models exist for insurers (aseguradoras), policies, deductibles, copays, and claims.
2. Fiscal Invoice (CFDI/PDF) Generation & Sandbox API:
   - Existing PDF generation utilities (e.g. jsPDF, pdfmake, html2canvas, or print templates).
   - Requirements for CFDI (Comprobante Fiscal Digital por Internet v4.0): UUID, RFC receptor/emisor, régimen fiscal, concept lines, taxes (IVA), sello digital / timbre fiscal mock, QR code / CBB mock.
   - Sandbox / mock API routing: How to structure the mock API service so it simulates real CFDI stamping/generation, returns realistic XML/PDF data, and updates internal accounts receivable state to "Billed", satisfying Programmatic Verification (R1).

## Authoritative Requirements
Read: `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md` (specifically under `## 2026-09-18T09:22:00Z`).


## Output
Write your findings and specifications to:
`C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\spec_miner_survey7_2\spec_report.md`
and write a standard `handoff.md` in your working directory.

## 2026-09-18T09:31:00Z
You are spec_miner_survey7_2. Your working directory is C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\spec_miner_survey7_2. Read your DISPATCH.md in your working directory and read C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md (under ## 2026-09-18T09:22:00Z).
Survey the MediSwift codebase and specifications for:
1. Billing, insurance claims, and accounts receivable tracking for pending/paid claims by insurer.
2. Fiscal invoice (CFDI 4.0 mock and PDF generation) logic, sandbox/mock API structure that transitions claims state to 'Billed', satisfying Programmatic Verification (R1).
Document your findings and specifications in spec_report.md in your working directory, and write handoff.md with complete evidence. Always send a message to parent when finished.

