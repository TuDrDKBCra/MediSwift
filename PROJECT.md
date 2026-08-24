# Project: Ache-Swift Performance Optimization & MediSwift Real-Time Firestore/Cloud Storage Clinical Sync

## Architecture
- **MediSwift Core (React 19 / TypeScript / Vite)**: Central Hospital Information System managing patients (`/patients` collection), clinical views (`HistoriaClinicaSuite.tsx`, `PatientsView.tsx`, `PatientVisitHub.tsx`), Cloud Storage documents, and synchronization services (`acheSwiftSyncService.ts`, `acheSwiftAdapter.ts`).
- **Ache-Swift Module (`public/ache-swift/`)**: High-speed, NOM-004-compliant emergency & clinical records web application with offline capability, real-time Firestore sync, and instant CIE-10 / medication search.
- **Unified Firebase Backend (`mediswift-hospital`)**: Shared Firestore database and Cloud Storage bucket (`mediswift-hospital.firebasestorage.app`) with unified role-based security rules.
- **Bi-Directional Real-Time Bridge**: `BroadcastChannel('ache_swift_mediswift_bridge')` for local zero-latency cross-tab communication + Firestore `onSnapshot` / `setDoc(merge: true)` with timestamp revision tracking (`rev`) for multi-device live sync.

## Feature Inventory
| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | Obsolete Files & Redundancy Cleanup | Remove `.bak-*`, `.gdoc`, `icons/options/`, `ai-preview.html`, `aplicar-icono.ps1`, saving >3.5MB | M1 | Survey (Explorer 1 & 3) |
| 2 | Embedded Backup JSON Extraction | Extract 177KB inline `recovered_hc_backup` JSON and large inline base64 images from `index.html` | M1 | Survey (Explorer 2 & 3) |
| 3 | CIE-10 Catalog Fast In-Memory Indexing & Debounce | Tokenized index + pre-translated Spanish terms + 150ms debounce + sub-10ms query execution | M2 | Survey (Explorer 2) |
| 4 | In-Memory State Cache for Expedientes & Historial | Cache `getHistorial()` in-memory to eliminate 30+ synchronous `localStorage.getItem` & `JSON.parse` cycles | M2 | Survey (Explorer 2) |
| 5 | DOM Layout Thrashing & Rendering Optimization | Asynchronous `autoGrowTextarea` with RAF/CSS, event delegation on tables, zero-rebuild command palette | M2 | Survey (Explorer 2) |
| 6 | Batch Snapshot & Cloud Sync Handling | Batched updates for incoming Firestore snapshots and outgoing cloud uploads without UI freeze | M2 | Survey (Explorer 2) |
| 7 | Full NOM-004-SSA3-2012 Schema Alignment | Complete bidirectional mapping between `AcheSwiftFormData` and MediSwift `Patient` / `NotaMedicaNom004` | M3 | Survey (Explorer 3) |
| 8 | Global App-Level Real-Time Listener | Background listener in MediSwift for `ACHE_SWIFT_DATA_SAVED` ensuring instant Firestore persistence | M3 | Survey (Explorer 3) |
| 9 | Multi-Note & Clinical Evolution Event Tracking | Append evolution notes and consultations to `eventosClinicos` timeline without overwriting initial history | M3 | Survey (Explorer 3) |
| 10 | Cloud Storage Document & Attachment Integration | Seamless linking of scans (`identificacionScan`, `paseMedicoScan`, PDF templates) with Cloud Storage URLs | M3 | Survey (Explorer 3) |
| 11 | Programmatic Automated E2E Sync & Performance Suite | Automated testing verifying Firestore read/write, schema validation, 0 data loss, and benchmark performance | M4 | Survey & Requirements |
| 12 | Production Build & Adversarial Audit Verification | Full `npm run build` and `test-e2e-suite.mjs` verification, forensic audit cleanliness, zero UI freezes | M4 | Survey & Requirements |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | File Cleanup & Asset Optimization | Purge obsolete files, extract embedded 177KB JSON, streamline static assets | None | DONE |
| M2 | Runtime Performance & Instant Fluidity | Optimize CIE-10 indexing, eliminate layout thrashing, cache in-memory state, event delegation | M1 | DONE |
| M3 | Firestore & Storage Real-Time Sync & Schema Integrity | Full bidirectional adapter, global sync listener, NOM-004 field mapping, revision tracking | M2 | DONE |
| M4 | E2E Testing Suite & Quality Assurance | Automated test suite for sync and performance, build verification, adversarial & forensic audit | M3 | DONE |

## Code Layout
- `public/ache-swift/index.html`: Main Ache-Swift clinical interface.
- `public/ache-swift/data/recovered-hc-backup.json`: Modular JSON backup data.
- `public/ache-swift/js/`: Active Ache-Swift modules (`his-system.js`, `expediente-hub.js`, `consulta-flow.js`, `resumen-engine.js`).
- `public/ache-swift/cie10-catalog-es.json`: CIE-10 catalog data.
- `src/services/acheSwiftSyncService.ts`: MediSwift sync orchestration service.
- `src/utils/acheSwiftAdapter.ts`: Data structure converter and validator.
- `src/types/`: MediSwift data model interfaces (`patient.ts`, `medicalRecord.ts`).
- `src/components/` & `src/hooks/`: MediSwift UI and synchronization hooks (`HistoriaClinicaSuite.tsx`, `usePatients.ts`, `App.tsx`).
- `scripts/`: Testing and build verification scripts (`test-e2e-suite.mjs`, `test-ache-swift-sync.mjs`, `test-clinical-edge-cases.mjs`).

## Interface Contracts
### Ache-Swift ↔ MediSwift Bridge
- Channel: `BroadcastChannel('ache_swift_mediswift_bridge')`
- Events:
  - `ACHE_SWIFT_DATA_SAVED`: `{ patientId: string, payload: AcheSwiftFormData, timestamp: number, rev: number }`
  - `MEDISWIFT_PATIENT_UPDATED`: `{ patientId: string, patient: Patient, timestamp: number, rev: number }`
- Firestore Collections:
  - `/patients/{patientId}`: Primary patient document with `signosVitales`, `historiaClinicaNom004`, `eventosClinicos`, `receta`, `data` (native Ache-Swift cache).
  - `/hc_pacientes_global/{patientId}`: Synchronized backup document for standalone Ache-Swift instances.
