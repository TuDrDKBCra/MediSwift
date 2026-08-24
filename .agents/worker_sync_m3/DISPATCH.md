# DISPATCH RECORD — worker_sync_m3

## 2026-08-24T16:03:11Z

### Task Assignment
You are teamwork_preview_worker (Worker: Firestore & Cloud Storage Real-Time Sync M3).
Your working directory is: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_sync_m3
Project root directory is: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad
Parent conversation ID: d1fdaa2c-d9b4-47e0-9ddc-985ca4e2e8d0

SCOPE & EXCLUSIVE WRITE OWNERSHIP:
You own `src/services/acheSwiftSyncService.ts`, `src/utils/acheSwiftAdapter.ts`, `src/hooks/usePatients.ts`, `src/components/historiaClinica/HistoriaClinicaSuite.tsx`, and sync bridge helpers in `src/`.

TASKS TO IMPLEMENT:
1. Bidirectional Schema Alignment (`src/utils/acheSwiftAdapter.ts`):
   - Ensure 100% complete field mapping between `AcheSwiftFormData` and `Patient` / `NotaMedicaNom004`.
   - Map all 11 NOM-004 sections: Identification, Vital Signs (`pa`/`ta`, `fc`, `fr`, `temp`, `sato2`/`satO2`, `glucosa`, `peso`, `talla`, `imc`), Antecedentes (AHF, APNP, APP, Gineco-obstétricos, Pediátricos), Interrogatorio por aparatos y sistemas, Exploración física segmentaria, Diagnóstico CIE-10 (código y texto), Pronóstico, Plan y Receta (`RecetaItem[]`).
   - Clean all `undefined` values recursively before Firestore writes.
2. Direct Real-Time Live Sync Service (`src/services/acheSwiftSyncService.ts`):
   - Upgrade `AcheSwiftSyncService` to support direct, atomic Firestore updates to `/patients/{patientId}` and `/hc_pacientes_global/{patientId}` with revision timestamps (`rev: Date.now()`) and field-level merge.
   - Implement background sync listener (`AcheSwiftSyncService.startGlobalSyncListener(db, onPatientUpdated)`) that listens for `BroadcastChannel('ache_swift_mediswift_bridge')` events (`ACHE_SWIFT_DATA_SAVED`) and persists them immediately to Firestore `/patients/{id}` even when `HistoriaClinicaSuite` is not mounted.
3. Multi-Note & Clinical Evolution Tracking:
   - Ensure that saving a new evolution note (`_doc_tipo === 'nota_evolucion'`) appends a `ClinicalEvent` of type `'nota_medica'` to `patient.eventosClinicos` without overwriting the initial medical history.
4. Cloud Storage Document Integration:
   - Ensure `identificacionScan` and `paseMedicoScan` URLs and storage paths (`/pacientes/{patientId}/{docType}/{fileName}`) are preserved during sync.
5. Global Integration in MediSwift:
   - Wire the global background sync listener into `App.tsx` or `usePatients.ts` so live updates are captured across the entire application.
6. Verification:
   - Run `npx tsc -b`.
   - Run `node --experimental-strip-types scripts/test-ache-swift-sync.mjs`.
   - Run `node --experimental-strip-types scripts/test-e2e-suite.mjs`.
   - Run `npm run build`.
7. Write your handoff to `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_sync_m3\handoff.md` and send a completion message.
