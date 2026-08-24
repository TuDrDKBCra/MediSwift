# MEDISWIFT HOSPITAL & ACHE-SWIFT — TEST INFRASTRUCTURE SPECIFICATION (TEST_INFRA.md)
**Document Version:** 2.0.0 · **Target Standard:** NOM-004-SSA3-2012 / E2E Enterprise Healthcare Verification  
**Scope:** Ache-Swift Performance Optimization, CIE-10 In-Memory Indexing, Real-Time Firestore/Cloud Storage Synchronization, NOM-004 Clinical Schema Integrity, and Multi-Window Bridge.

---

## 1. Overview & Test Architecture

This test infrastructure establishes an exhaustive, deterministic 4-tier quality assurance framework for the integration between **MediSwift Hospital HIS** (React 19 / TypeScript) and **Ache-Swift** (`public/ache-swift/` NOM-004 Emergency & Consultation Web App).

### 1.1 Architectural SUT (System Under Test)
```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                 MEDISWIFT HOSPITAL HIS                                 │
│  - React 19 Core Engine (HistoriaClinicaSuite, PatientsView, PatientVisitHub)           │
│  - Services: AcheSwiftSyncService, ClinicalEngine (Somatometry, Nom004Audit, Summary)  │
│  - Adapters: acheSwiftAdapter.ts (Bidirectional Schema Transformer & Sanitizer)        │
└──────────────────────────────────────────┬─────────────────────────────────────────────┘
                                           │
           ┌───────────────────────────────┴───────────────────────────────┐
           │                                                               │
           ▼ BroadcastChannel ('ache_swift_mediswift_bridge')              ▼ Firestore & Cloud Storage
┌──────────────────────────────────────────────────────────┐    ┌──────────────────────────────────┐
│                   ACHE-SWIFT APP                         │    │      FIREBASE INFRASTRUCTURE    │
│  - In-Memory CIE-10 Indexer (<10ms query)                │    │  - /patients/{id} (Primary)      │
│  - In-Memory Expediente/Historial Cache                  │    │  - /hc_pacientes_global/{id}     │
│  - RAF Asynchronous autoGrowTextareas (Zero Thrashing)   │    │  - Cloud Storage Bucket:         │
│  - Debounced Autosave & Live Sync Dispatcher             │    │    /pacientes/{id}/... (Scans)   │
└──────────────────────────────────────────────────────────┘    └──────────────────────────────────┘
```

---

## 2. The 4-Tier Testing Methodology Matrix

| Tier | Focus | Granularity | Execution Time Target | Failure Tolerance |
|---|---|---|---|---|
| **Tier 1: Feature Coverage** | Unit & Component Contracts | Function / Method / Isolated Module | < 100ms per suite | 0 failures allowed |
| **Tier 2: Boundary & Corner Cases** | Edge cases, extreme loads, malformed inputs | Input boundary / Stress simulation | < 300ms per suite | 0 failures allowed |
| **Tier 3: Cross-Feature Integration**| Multi-module & cross-window interactions | Service & Adapter workflows | < 800ms per suite | 0 failures allowed |
| **Tier 4: Clinical E2E Scenarios**   | End-to-end patient care lifecycle | Full journey simulation | < 1500ms per run  | 0 failures allowed |

---

## 3. Tier 1: Feature-by-Feature Detailed Coverage (>= 5 Tests per Feature)

### Feature 1: Obsolete Files & Redundancy Cleanup Validation
*Objective:* Verify the elimination of obsolete, duplicate, and heavy development artifacts from `public/ache-swift/` to optimize bundle size and startup time.
- **TC-F01-01 [Cleanup Audit]**: Assert absence of backup files (`index.html.bak-before-header-fix`, `index.html.bak-pass`).
- **TC-F01-02 [Google Doc Pointer Purge]**: Assert absence of `.gdoc` files (`index.html.gdoc`, `firestore.rules.gdoc`).
- **TC-F01-03 [Icon Options Mockup Pruning]**: Verify `public/ache-swift/icons/options/` directory has been pruned (>1.9MB savings).
- **TC-F01-04 [Development Prototype Cleanup]**: Verify removal of standalone non-production scripts (`ai-preview.html`, `aplicar-icono.ps1`, `open-source-icon-packs.html`).
- **TC-F01-05 [Embedded Backup JSON Extraction]**: Verify that the 177KB inline `recovered_hc_backup` JSON is not embedded in the production HTML bundle, reducing initial DOM parse time.

### Feature 2: CIE-10 Fast In-Memory Indexing & Lookup Latency (<20ms)
*Objective:* Verify tokenized in-memory indexing, Spanish diacritic normalization, scoring algorithm, and query latency guarantees (<20ms, target sub-10ms).
- **TC-F02-01 [Catalog Pre-indexing]**: Verify `indexCie10Catalog` creates normalized lookup tokens (`_normCode`, `_normDesc`) over all ~11,000 codes in <50ms.
- **TC-F02-02 [Sub-20ms Search Latency Benchmark]**: Execute 1,000 varied search queries across trauma, respiratory, cardiology, and metabolic terms, asserting average latency < 5ms and max latency < 20ms.
- **TC-F02-03 [Spanish Diacritic & Case Invariance]**: Verify queries for "hipertensión", "HIPERTENSION", "hipertension" all return `I10` (Hipertensión esencial (primaria)) with identical high relevance.
- **TC-F02-04 [Exact Code vs Multi-Word Text Scoring]**: Assert that exact code match (`J00`) ranks above partial code matches (`J00.0`), and exact description prefixes rank above fuzzy inclusions.
- **TC-F02-05 [CIE-10 Formatter Contract]**: Verify `formatDiagnosticoCie10('S72.0', 'Fractura de fémur')` outputs standardized string `"S72.0 — Fractura de fémur"`.

### Feature 3: In-Memory State Cache for Expedientes & Historial
*Objective:* Verify that repetitive operations on clinical history use an in-memory cache, eliminating synchronous `localStorage.getItem` & `JSON.parse` overhead.
- **TC-F03-01 [Cache Read Performance O(1)]**: Verify cached `getHistorial()` execution takes < 0.05ms per read vs > 1.5ms for un-cached `JSON.parse` cycles.
- **TC-F03-02 [Cache Invalidation on Mutation]**: Assert that saving or editing an expediente immediately invalidates the cache and updates the in-memory reference.
- **TC-F03-03 [Trash Bin Isolation]**: Assert that deleted expedientes in `hc_papelera` do not leak into the active `_cachedHistorial` view.
- **TC-F03-04 [Grouped Patient Indexing]**: Verify `getPacientesAgrupados()` organizes multi-visit patient records by `nombre` or `folio` in < 2ms for 200+ records.
- **TC-F03-05 [Memory Footprint Stability]**: Verify continuous reads and filter modifications do not produce unbounded memory growth or detached DOM listeners.

### Feature 4: DOM Layout Thrashing Elimination & Asynchronous Textareas
*Objective:* Verify elimination of synchronous reflows (`offsetHeight`/`scrollHeight` reads followed by immediate style mutations) during clinical typing.
- **TC-F04-01 [RAF Debounced Textarea Sizing]**: Verify `autoGrowTextarea` wraps geometry recalculations in `requestAnimationFrame` or uses CSS `field-sizing: content`.
- **TC-F04-02 [Event Delegation on Clinical Tables]**: Verify table rows and buttons use parent-level event delegation rather than allocating individual closures per row.
- **TC-F04-03 [Command Palette Zero-Rebuild]**: Verify arrow-key navigation in `#cmd_palette` toggles `.active` classes on existing DOM nodes without destroying/recreating the list.
- **TC-F04-04 [Form Completeness Throttle]**: Verify `updateFormCompleteness` is throttled to execute at most once every 300ms during fast typing.
- **TC-F04-05 [Field Reference Caching for `setFormData`]**: Verify form hydration reuses cached input references rather than invoking `querySelectorAll` 120+ times sequentially.

### Feature 5: Full NOM-004-SSA3-2012 Bidirectional Schema Alignment
*Objective:* Ensure 100% data preservation across all 11 mandatory clinical blocks between Ache-Swift and MediSwift.
- **TC-F05-01 [Demographics & Identity Mapping]**: Verify bidirectional conversion of `folio`, `nombre`, `apellido_paterno`, `apellido_materno`, `edad`, `genero`/`sexo`, `fnac`, `curp`.
- **TC-F05-02 [Vital Signs & Somatometry]**: Verify bidirectional conversion of `pa`/`ta`, `fc`, `fr`, `temp`, `sato2`/`satO2`, `glucosa`, `peso`, `talla`, `imc`.
- **TC-F05-03 [Clinical Backgrounds (AHF, APNP, APP, GO, Alergias)]**: Verify structured concatenation and expansion of medical history sections without loss of chronic illnesses or allergies.
- **TC-F05-04 [Physical Exam & Systems Interrogation]**: Verify segmentary physical exam fields (`ef_piel`, `ef_cabeza`, `ef_torax`, `ef_abd`, `ef_ext`, `ef_neuro`) compile cleanly into `exploracionFisica`.
- **TC-F05-05 [Diagnostic, CIE-10, Prognosis, & Treatment Plan]**: Verify preservation of diagnostic description, CIE-10 alphanumeric code, vital/functional prognosis, and treatment plan.
- **TC-F05-06 [Pediatric & Neonatal Criteria (APGAR & Silverman)]**: Verify pediatric fields (`apgar_1`, `apgar_5`, `silverman`, `semanasGestacion`, `tipoParto`, `pesoNacer`) map to `historiaClinicaNom004.pediatrico`.

### Feature 6: Firestore Real-Time Live Sync & BroadcastChannel Bridge
*Objective:* Verify real-time message passing, Firestore persistence, revision ordering, and multi-window synchronization.
- **TC-F06-01 [BroadcastChannel Event Dispatch]**: Verify `AcheSwiftSyncService.broadcastPatientToAcheSwift` broadcasts `MEDISWIFT_PATIENT_UPDATED` with timestamp and payload.
- **TC-F06-02 [Ache-Swift Saved Event Handling]**: Verify `ACHE_SWIFT_DATA_SAVED` events received by MediSwift trigger schema conversion and document update in `/patients/{id}`.
- **TC-F06-03 [Revision Tracking (`rev`)]**: Assert that incoming packets with older revision timestamps do not overwrite newer local edits (Last-Write-Wins with monotonic revisions).
- **TC-F06-04 [Batch Snapshot Processing]**: Verify that a Firestore snapshot containing 100 documents is merged into state in a single batch operation rather than 100 separate disk writes.
- **TC-F06-05 [Full Database Reconciliation]**: Verify `reconcileAllAcheSwiftPatients` imports all records from `/hc_pacientes_global` into `/patients` with correct counting of imported vs updated.
- **TC-F06-06 [Undefined Field Stripping]**: Verify all payloads sent to Firestore have `undefined` fields removed to satisfy Firebase strict serialization rules.

### Feature 7: Cloud Storage Document & Attachment Integration
*Objective:* Verify secure linking of scanned documents (identifications, medical passes) and PDF medical reports with Cloud Storage metadata.
- **TC-F07-01 [Document Scan Schema Validation]**: Verify `PatientDocumentScan` contains `url`, `storagePath`, `fileName`, `contentType`, and `uploadedAt`.
- **TC-F07-02 [Storage Path Generation]**: Verify files adhere to path pattern `/pacientes/{patientId}/{docType}/{fileName}`.
- **TC-F07-03 [MIME Type & Size Limits]**: Verify validation permits `image/jpeg`, `image/png`, `application/pdf` under 8 MB and rejects unauthorized file types.
- **TC-F07-04 [Scan Preservation Across Sync]**: Assert that updating clinical text in Ache-Swift does NOT overwrite or detach `identificacionScan` or `paseMedicoScan` in MediSwift.
- **TC-F07-05 [Insurer PDF Auto-Fill Attachment]**: Verify generated Quálitas / Chubb PDFs can be referenced in the patient's document timeline.

---

## 4. Tier 2: Boundary, Stress & Corner Cases

- **TC-B01 [Empty & Null Demographics]**: Convert empty `AcheSwiftFormData` `{}` — verify robust fallback defaults (e.g. `Paciente sin nombre`, `id: MC-XXXX`, `edad: 0`, `prioridad: 'Verde'`).
- **TC-B02 [Extreme Clinical Payloads (>200KB Text)]**: Verify converter and summary engines process 5,000-word physical exam and anamnesis strings without stack overflows or truncation.
- **TC-B03 [Rapid Burst Sync Packets (500 events in 50ms)]**: Simulate rapid keystrokes dispatching 500 sync events; assert queue debounce processes final state cleanly without race conditions.
- **TC-B04 [Offline Fallback & Quota Resilience]**: Simulate `localStorage` throwing `QuotaExceededError`; verify graceful fallback to in-memory state and alert dispatch.
- **TC-B05 [WinAnsi & Extended Latin Character Escaping]**: Verify patient names with accents, tildes, quotation marks, and special medical symbols (`"María José Peña-Gómez"`, `±`, `°C`, `µg/mL`, `<script>`) are sanitized and preserved across JSON, PDF, and HTML export.
- **TC-B06 [Max & Boundary CIE-10 Search Queries]**: Test 1-character queries (returns `[]`), 100-character nonsensical strings (returns `[]`), and punctuation-only strings (`...---///`) without throwing runtime errors.
- **TC-B07 [Corrupted JSON Recovery]**: Inject malformed JSON string into `ache_swift_patient_payload` storage; verify parser catches error and initializes default state.
- **TC-B08 [Simultaneous Cross-Tab Edits with Conflicting Timestamps]**: Simulate Tab A editing blood pressure and Tab B editing allergies within 5ms; assert field-level merge preserves both changes.
- **TC-B09 [Zero and Negative Somatometric Inputs]**: Somatometry calculations with `peso: 0` or `talla: -5` gracefully yield `null` / `undefined` for IMC without `Infinity` or `NaN`.
- **TC-B10 [Duplicate Packet Deduplication]**: Dispatch identical sync packet 10 times; verify only 1 state mutation is triggered.

---

## 5. Tier 3: Cross-Feature Integration Workflows

- **TC-C01 [Ache-Swift Emergency Edit ↔ MediSwift Live View Reflection]**:
  1. Doctor updates diagnosis in Ache-Swift (`diagnostico: "Apendicitis aguda"`, `cie10: "K35.8"`).
  2. Event `ACHE_SWIFT_DATA_SAVED` is broadcasted.
  3. MediSwift receives event, translates to `NotaMedicaNom004`, and updates `/patients/{id}`.
  4. Assert MediSwift patient census and clinical summary reflect `K35.8 — Apendicitis aguda`.
- **TC-C02 [Multiple Evolution Notes + Initial History Preservation]**:
  1. Patient has existing `historiaClinicaNom004` (Ingreso).
  2. Doctor captures a new evolution note in Ache-Swift (`_doc_tipo: "nota_evolucion"`).
  3. Adapter appends new event to `patient.eventosClinicos` with `type: 'nota_medica'`.
  4. Assert initial admission note in `historiaClinicaNom004` remains 100% intact.
- **TC-C03 [Triage Priority Escalation + Vital Sign Alarms]**:
  1. Nurse logs `pa: "70/40"`, `fc: "135"` in Ache-Swift.
  2. Sync service transmits to MediSwift.
  3. Shock Index calculated as $135 / 70 = 1.93$ (> 0.9 alert).
  4. Patient priority automatically upgrades to `'Rojo'`.
- **TC-C04 [Prescription Creation ↔ Pharmacy Inventory Stock Check]**:
  1. Doctor in Ache-Swift prescribes `Paracetamol 500mg (20 tabletas)` and `Ceftriaxona 1g (1 frasco)`.
  2. Sync maps items to `RecetaItem[]`.
  3. MediSwift pharmacy engine checks stock levels, flags low inventory if below minimum.
- **TC-C05 [Cloud Storage Scan Linking During Clinical Update]**:
  1. Patient record in MediSwift has `identificacionScan` (INE scan).
  2. Ache-Swift updates patient allergies and medical background.
  3. Sincronization writes back to Firestore.
  4. Assert `identificacionScan` URL and metadata are preserved without detachment.
- **TC-C06 [Insurance Verification & Quálitas Auto-Fill Ready]**:
  1. Ache-Swift records traffic accident kinematics (`n_siniestro: "SIN-2026-99"`, `n_reporte: "REP-445"`).
  2. Sync converts to MediSwift `Patient`.
  3. `fillQualitasPdf` generates 42-field PDF form with accident data auto-populated.

---

## 6. Tier 4: Real-World Clinical Application Scenarios

### Scenario LIFECYCLE-01: Full Patient Admission to Discharge Journey
```
[1. Admission / Reception]
  - Patient: "Carlos Eduardo Mendoza Morales", Age 45, Insurer: Quálitas.
  - Upload INE scan -> Cloud Storage link: `/pacientes/MC-E2E-001/identificacion/ine.pdf`.
  - Triage: PA 150/95, FC 98, FR 20, Temp 36.8°C, SatO2 96%, Glucosa 110 mg/dL -> Priority 'Amarillo'.

[2. Ache-Swift Clinical Consultation]
  - Fast CIE-10 Search: "calculo de vesicula" -> Select `K80.2` (Cálculo de la vesícula biliar sin colecistitis).
  - Complete 11 NOM-004 sections (AHF: DM materna; APP: Colecistopatía previa; EF: Dolor en hipocondrio derecho Murphy +).
  - Prescribe: Ketorolaco 30mg IV, Metoclopramida 10mg IV.

[3. Real-Time Bridge & Firestore Persistence]
  - Ache-Swift autosave -> `ACHE_SWIFT_DATA_SAVED` -> MediSwift `usePatients` / Firestore `/patients/MC-E2E-001`.
  - MediSwift reflects full NOM-004 record and prescription items.

[4. Hospital Services & Pharmacy Dispatch]
  - Pharmacy accepts request, decrements stock atomically, prevents negative balance.
  - Ultrasound study requested in MediSwift Interconsultas.

[5. Insurer Report & Discharge]
  - Quálitas PDF auto-filled with 42 fields.
  - Doctor creates Nota de Egreso / Alta with `altaMotivo: 'curacion'`.
  - Patient state transitions to `'Alta'`.
```

---

## 7. Expected Output Derivation Matrix

| Test Suite / Area | Authoritative Source | Verification Assertion |
|---|---|---|
| CIE-10 Search | `public/data/cie10-catalog.json` & WHO ICD-10 Spanish standard | Result list contains exact expected codes, sorted by relevance, query duration < 20ms |
| NOM-004 Schema | Official NOM-004-SSA3-2012 Mexican Standard & `src/types/nom004.ts` | 100% of the 11 required clinical sections mapped bidirectionally with zero field loss |
| Somatometry & IMC | WHO Adult Body Mass Index Guidelines ($IMC = \text{peso} / \text{talla}^2$) | Mathematical exactness $\pm 0.05$, category classification matches WHO standard |
| Shock Index | Clinical Emergency Standards ($SI = FC / TAS$) | $SI > 0.9$ sets physiological alarm flag |
| Quálitas / Chubb PDF | Official Insurer Claim Form Templates | Form field names in PDF AcroForm match mapped clinical keys |
| Firestore Sync | Firebase JS SDK v10/v12 `setDoc(merge: true)` contract | Documents in `/patients` contain unified merged schema, no `undefined` values |

---

## 8. Test Execution Commands & CI/CD Pipeline

```bash
# 1. Run the dedicated Ache-Swift Performance & Real-Time Sync Suite:
node scripts/test-ache-swift-sync.mjs

# 2. Run the full MediSwift Enterprise E2E & Regression Suite:
node --experimental-strip-types scripts/test-e2e-suite.mjs

# 3. Run Production Build Validation:
npm run build
```
