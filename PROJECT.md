# Project: MediSwift & AcheSwift Optimization & Integration

## Architecture
- **Framework**: React 18 + TypeScript + Vite + TailwindCSS + Lucide Icons + Firebase SDK v10 (Auth + Firestore).
- **Integration**: Bidirectional messaging and shared local storage state synchronization between MediSwift and AcheSwift (`BroadcastChannel('mediswift_auth_sync')` + `window.postMessage` + `storage` events).
- **Clinical Standard**: NOM-004-SSA3-2012 / NOM-024-SSA3-2012 compliant electronic health records (Historias Clínicas por grupo etario, Notas de Evolución, Valoración, Interconsulta, Consentimiento Informado, Recetas y Órdenes).
- **Institutional Branding**: Hospital Médica de la Ciudad (Av. Fco. I. Madero 714, Primera, 21100 Mexicali, B.C., Tel. 686 552 5220) with official high-resolution logo and standardized headers/footers on all print and PDF outputs.

## Feature Inventory
| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | Admin Auto-Bootstrap & Persistence | Auto-bootstrap admin account in Firebase Auth on clean DBs with permanent local persistence | M1 | ORIGINAL_REQUEST §R1 |
| 2 | Frictionless User Administration & Roles | Add/edit users with role selection, mandatory professional license validation, and secondary Auth App | M1 | ORIGINAL_REQUEST §R1 |
| 3 | Active/Inactive User Enforcement | Instant deactivation of users in UI and Firestore rules (`activo: false`) | M1 | ORIGINAL_REQUEST §R1 |
| 4 | Real-time Cross-Tab Session Synchronization | Synchronize session and doctor identity in real-time between MediSwift and AcheSwift via BroadcastChannel and storage events | M1 | ORIGINAL_REQUEST §R1 |
| 5 | Age-based Historia Clínica Subtypes | Full parity of Adult, Pediatric, and Newborn Historia Clínica with dedicated fields and somatometry | M2 | ORIGINAL_REQUEST §R2 |
| 6 | Clinical Notes & Interconsulta Parity | Parity for Notas de Evolución, Valoración, Notas Médicas, and Solicitudes de Interconsulta Especializada | M2 | ORIGINAL_REQUEST §R2 |
| 7 | Institutional Header & AcheSwift Footer | Standardized Médica de la Ciudad logo header and AcheSwift-matching footer on all printed sheets and vectorial PDFs | M2 | ORIGINAL_REQUEST §R2 |
| 8 | Consentimiento Informado as Option 2 in Solicitudes | Embed NOM-004 Numeral 10.1 Consentimiento Informado into Solicitudes as the 2nd selector option | M3 | ORIGINAL_REQUEST §R3 |
| 9 | Pure Medical Patient Clinical View | Sanitize patient rail (`MODULOS_HIS`) to keep strictly medical components, moving financial/insurance tools to Seguros Hub | M3 | ORIGINAL_REQUEST §R3 |
| 10 | "Seguros y Finanzas" Module Rename | Rename top navigation section to "Seguros y Finanzas" with full permissions continuity | M4 | ORIGINAL_REQUEST §R4 |
| 11 | Consolidated Billing & Insurer Reports Workspace | Centralize Cobranza y Cuentas, Informes de Aseguradora, and Tarifario within SegurosHub | M4 | ORIGINAL_REQUEST §R4 |
| 12 | Live Letterhead Hospital Receipt Panel | Right-hand side itemized breakdown and real-time calculation rendered as an official Médica de la Ciudad letterhead receipt with print support | M4 | ORIGINAL_REQUEST §R4 |
| 13 | Zero-Error TypeScript & Vite Build | Clean compilation with 0 TypeScript and bundling errors via `npm run build` | M5 | ORIGINAL_REQUEST §Build |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| 1 | M1: Authentication & User Admin Flow | useAuth bootstrap, useUsers, permissions, cross-tab session sync | none | DONE |
| 2 | M2: AcheSwift Clinical Formats Parity & Branding | HistoriaClinicaSuite, NotaMedicaTab, SolicitudesTab, hospitalBranding, clinicalPrintViewer, ClinicalPdfEngine | none | DONE |
| 3 | M3: Clinical Modules & Solicitudes Reorganization | SolicitudesTab 3-option selector (Consent as Opt 2), MODULOS_HIS sanitization in UrgenciasWorkspace | none | DONE |
| 4 | M4: Seguros y Finanzas & Official Letterhead Receipt | navigation.ts, SegurosHub workspace consolidation, HospitalReceiptPanel, printHospitalReceipt | M3 | DONE |
| 5 | M5: Build Verification & Acceptance Gate | TypeScript tsc check, Vite production build, end-to-end integration audit | M1, M2, M3, M4 | DONE |

## Code Layout
- `src/constants/navigation.ts`: Global top navigation and section identifiers.
- `src/constants/catalogs.ts`: Patient clinical rail definitions (`MODULOS_HIS`).
- `src/constants/hospitalBranding.ts`: Centralized Médica de la Ciudad logo, header, address, phone, and NOM notices.
- `src/constants/consentTemplates.ts`: NOM-004 informed consent templates.
- `src/hooks/useAuth.ts`: Authentication, session persistence, bootstrap, and cross-tab sync.
- `src/hooks/useUsers.ts`: User management with isolated secondary Firebase App.
- `src/components/layout/Header.tsx`: Top header navigation rendering.
- `src/components/layout/UrgenciasWorkspace.tsx`: Patient clinical workspace layout and active module router.
- `src/components/layout/HisModuleNav.tsx`: Patient clinical module tab navigation.
- `src/components/SolicitudesTab.tsx`: Diagnostic orders, Informed Consent (Option 2), and Interconsulta.
- `src/components/ConsentimientoTab.tsx`: NOM-004 Numeral 10.1 informed consent manager.
- `src/components/clinical/HistoriaClinicaSuite.tsx`: Multi-age Historia Clínica suite (Adult, Pediatric, Newborn).
- `src/components/NotaMedicaTab.tsx`: Clinical notes editor with embedded AcheSwift iframe and sync bridge.
- `src/components/SegurosHub.tsx`: Consolidated Seguros y Finanzas workspace.
- `src/components/insurance/HospitalReceiptPanel.tsx`: Live letterhead receipt with itemized breakdown.
- `src/utils/print.ts`: Printing utilities for receipts, account statements, and clinical notes.
- `src/utils/clinicalPrintViewer.ts`: High-fidelity popup print viewer with official hospital branding.
- `src/utils/clinicalPdfEngine.ts`: Vectorial PDF generation engine.
- `src/utils/acheSwiftAdapter.ts`: Two-way data transformation between MediSwift and AcheSwift.

## Interface Contracts
### MediSwift ↔ AcheSwift
- Channel: `BroadcastChannel('mediswift_auth_sync')` and `window.addEventListener('storage')`.
- Payload: `{ type: 'LOGIN' | 'LOGOUT' | 'PROFILE_UPDATE', user: { uid, username, email, nombre, cedulaProfesional, especialidad, rol } }`.
- AcheSwift storage key: `hc_nom004_defaults` prefilled with `med_nombre`, `med_cedula`, `med_caracter`.

### Patient Clinical View ↔ Solicitudes
- Sub-tab selector in `SolicitudesTab.tsx`:
  - `tab === 'ordenes'`: Diagnostic orders (Laboratorio e Imagen).
  - `tab === 'consentimiento'`: Informed consent manager (`ConsentimientoTab`).
  - `tab === 'interconsulta'`: Specialized interconsultation request.

### Seguros y Finanzas ↔ HospitalReceiptPanel
- Props: `patient: Patient`, `prices: ServicePrice[]`, `onPrintReceipt: () => void`.
- Calculations: `billingEngine.calculateFinanzasTotals(patient.finanzas)`.
