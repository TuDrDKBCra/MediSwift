# Expediente único MediSwift ↔ AcheSwift Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un expediente por paciente en `patients/{id}` con el formulario completo de AcheSwift, historias existentes importadas, editor de hoja blanca embebido en MediSwift, y un layout holgado al abrir la HC.

**Architecture:** AcheSwift sigue siendo el motor del formulario (`public/ache-swift/`) cargado en iframe `?embed=1`. MediSwift es el único shell. El payload crudo vive en `patient.acheSwift.data`; HIS (urgencias, farmacia, seguros) se proyecta desde ese payload. Al abrir la pestaña Historia clínica se reacomoda el expediente (tira de módulos, banner corto, sin hub ni cola) para que la hoja no quede compactada.

**Tech Stack:** React 19, TypeScript, Vite, Firestore, AcheSwift HTML/JS existente. Tests: `scripts/test-ache-swift-sync.mjs`.

## Global Constraints

- Fuente de verdad: Firestore `patients/{id}`.
- No reescribir el formulario en React.
- Vacío nunca pisa dato.
- Fusión de importación: mismo id/folio, o mismo nombre + fecha de nacimiento (YYYY-MM-DD). Sin fecha de nacimiento no fusionar por nombre.
- Entrada diaria: solo MediSwift. Sin pop-out de AcheSwift.
- Editor: hoja blanca tipo impresión, barra fina (tipo de nota con confirmar, médico, imprimir, menú Más).
- Al abrir HC: no saturar; otros módulos conservan su espacio.
- Autoguardado a MediSwift. No publicar/PIN/directorio de AcheSwift en embed.
- Conservar las ~100 historias de `hc_pacientes_global`.

## File map

- `src/types.ts` — `acheSwift` en Patient
- `src/utils/acheSwiftAdapter.ts` — payload completo, `resolveImportedPatientId`
- `src/services/acheSwiftSyncService.ts` — persistir `acheSwift.data`, usar identity helper
- `src/hooks/usePatients.ts` — reconciliación automática una vez por sesión
- `public/ache-swift/index.html` — CSS `embed-hc`, postMessage a `parent`, carga de payload completo
- `src/components/NotaMedicaTab.tsx` — iframe + barra fina (reemplaza el lanzador pop-out)
- `src/components/layout/UrgenciasWorkspace.tsx` — layout holgado cuando `activeTab === 'nota'`
- `src/components/layout/PatientBanner.tsx` — modo compacto
- `src/components/layout/HisModuleNav.tsx` — tira horizontal en modo HC
- `scripts/test-ache-swift-sync.mjs` — tests de fusión e identidad

---

### Task 1: Modelo de datos y fusión de identidad

**Files:**
- Modify: `src/types.ts`
- Modify: `src/utils/acheSwiftAdapter.ts`
- Modify: `src/services/acheSwiftSyncService.ts`
- Test: `scripts/test-ache-swift-sync.mjs`

**Interfaces:**
- Produces: `Patient.acheSwift?: { data: Record<string, unknown>; rev: number; savedAt: string; source: 'ache-swift' | 'medi-swift' | 'import' }`
- Produces: `resolveImportedPatientId({ incomingId, nombre, fechaNacimiento, existingIds, nameDobIndex }) => { targetId, reason: 'id' | 'name_dob' | 'new' }`
- Produces: `acheSwiftToMediSwiftPatient` guarda el payload crudo en `acheSwift.data`
- Produces: `mediSwiftToAcheSwiftFormData` parte de `patient.acheSwift.data` y superpone ficha/signos/receta HIS

- [ ] Añadir tipo y helpers; tests de id, nombre+DOB, no fusionar sin DOB, vacío no pisa, round-trip de campo extra (`curp`, `ahf_dm`)
- [ ] Run: `npm run test:ache-swift`

---

### Task 2: Persistencia e importación de las ~100 historias

**Files:**
- Modify: `src/services/acheSwiftSyncService.ts` (`reconcileAllAcheSwiftPatients`)
- Modify: `src/hooks/usePatients.ts`

**Interfaces:**
- Consumes: `resolveImportedPatientId`, `acheSwiftToMediSwiftPatient`
- Produces: `reconcileAllAcheSwiftPatients` escribe `patients/{id}` con `acheSwift.data` completo; no borra `hc_pacientes_global`
- Produces: una reconciliación automática tras el primer snapshot de `patients` en la sesión (ref `didReconcile`)

- [ ] Usar identity helper en ingest; adjuntar `acheSwift`
- [ ] Auto-reconcile una vez autenticado
- [ ] El botón «Traer historias de AcheSwift» permanece como reintento

---

### Task 3: AcheSwift modo embed (hoja blanca)

**Files:**
- Modify: `public/ache-swift/index.html`

- [ ] `?embed=1` → `html.embed-hc`: oculta rail, historial, recepción, config, FAB, «Volver a Medi-Swift», toolbar
- [ ] `#print-area` como hoja blanca centrada (~210 mm), sombra, fondo gris clínico
- [ ] Vertical: hoja al ancho útil
- [ ] `emitirSincronizacionMediSwift` también `window.parent.postMessage` (iframe)
- [ ] `cargarPayloadMediSwift` aplica el formulario completo (`setFormData` con todos los campos), no solo ficha/signos
- [ ] Escuchar `ACHE_SWIFT_SET_DOC_TIPO`, `ACHE_SWIFT_NEW_DOC`, `ACHE_SWIFT_PRINT` desde el padre

---

### Task 4: Editor en MediSwift y layout holgado

**Files:**
- Modify: `src/components/NotaMedicaTab.tsx`
- Modify: `src/components/layout/UrgenciasWorkspace.tsx`
- Modify: `src/components/layout/PatientBanner.tsx`
- Modify: `src/components/layout/HisModuleNav.tsx`
- Modify: `src/components/clinical/AcheSwiftLauncher.tsx` (dejar de ser el camino por defecto)

**Interfaces:**
- Consumes: iframe `/ache-swift/index.html?embed=1&folio=`
- Consumes: `AcheSwiftSyncService.subscribe` → `onSave` con paciente convertido
- Produces: barra fina: tipo de nota (vista), Nueva nota (confirma), médico de sesión, imprimir, Más (Word, SOAP, NEG si existe)
- Produces: `hcFocus` cuando `activeTab === 'nota'`: sin PatientVisitHub, sin cola lateral en desktop, nav en tira, banner compacto, main `p-0 overflow-hidden`
- Produces: otros tabs sin cambio de densidad

- [ ] Sustituir pop-out automático por iframe
- [ ] Reacomodar urgencias solo en pestaña HC
- [ ] Autoguardado vía mensajes existentes

---

### Task 5: Verificación

- [ ] `npm run test:ache-swift`
- [ ] `npx tsc -b --pretty false` (o el typecheck del proyecto)
- [ ] Abrir `/ache-swift/index.html?embed=1` no muestra chrome de AcheSwift
