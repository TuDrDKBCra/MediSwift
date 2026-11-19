# Contexto Técnico y Bitácora de Decisiones: Refactorización Multi-Tenant Zero-Trust y Motor Clínico `format-core` (MediSwift + AcheSwift)

**Fecha de consolidación:** 19 de noviembre de 2026  
**Repositorios cubiertos:**
- **MediSwift** (`TuDrDKBCra/MedicaCiudad` — proyecto Firebase `mediswift-hospital`)
- **AcheSwift** (`TuDrDKBCra/ache-swift` — proyecto Firebase `ache-swift`)

**Commits clave en GitHub:**
- MediSwift: `0edc708` (*Lotes 1–20 + renombrado a MediSwift*), `3e18d4d` (*alineación `clinicalDocuments` + `firestore.rules`*), `f419a0b` (*merge con `origin/main`*), tag `pre-multitenant-deploy`.
- AcheSwift: `81232e1` (*reglas Zero-Trust, paridad de formatos clínicos y renombrado a MediSwift*), tag `pre-multitenant-deploy`.

---

## 0. Resumen Ejecutivo y Reglas Maestras Acordadas con José

Durante todo el trabajo de arquitectura, implementación, migración y despliegue quedaron fijadas las siguientes reglas operativas e invariantes entre **MediSwift** y **AcheSwift** (*"Los Swifts"*):

1. **Prioridad AcheSwift-First y Paridad 1:1:** Todo cambio estructural, de maquetación o de lógica de expediente clínico se prioriza en AcheSwift y se integra fielmente en MediSwift, manteniendo paridad SHA-256 exacta en `public/ache-swift/` y despliegue dual obligatorio en `mediswift-hospital.web.app` y `ache-swift.web.app`.
2. **Renombrado Oficial a MediSwift:** A petición directa de José (*"Lo de medicaciudad vendría siendo con su nuevo nombre MediSwift, debe de cambiar todo el nombre antiguo a este nuevo"*), el nombre visible de la clínica histórica (`institutionId: "medicaciudad"`) se unificó a **`MediSwift`** en servicios frontend, perfiles locales, scripts AcheSwift, documentos `settings/*`, documento raíz `/institutions/medicaciudad` y configuraciones canónicas `/institutions/medicaciudad/config/*`, manteniendo el slug técnico `medicaciudad` para preservar rutas de historial y compatibilidad sin pérdida de datos.
3. **Cero Parpadeo (0.00 ms) y Política Zero-Box / Zero-Emoji:**
   - Hidratación síncrona de marca e institución antes del primer pintado mediante mapeo de hostname y snapshot de arranque.
   - Logotipos 100% transparentes sin cajas artificiales; cero emojis dentro de botones o controles interactivos.
   - Hoja clínica oficial siempre blanca estilo Carta (`.as-doc`, `.as-header`, `.as-sec`, `.as-grid`, `.as-field`, `.as-val` dentro de `LetterSheetCanvas`).
4. **Cero Datos Dummy en Clínicas Nuevas:** Una institución nueva inicia con colecciones operativas vacías (`[]`), sin sembrado automático de camas, personal, médicos ni inventario de farmacia.
5. **Cumplimiento NOM-004 y NOM-024:**
   - Trazabilidad completa en bitácora (`/institutions/{institutionId}/audit_logs/{id}`) y procedencia por campo (`input`, `binding`, `macro`, `neg_autofill`, `final_edit`).
   - Ventana única de gracia post-firma de **30 minutos exactos** (`30 * 60 * 1000`); vencido ese plazo, el documento clínico queda sellado en modo solo lectura y solo admite notas intercaladas / adendas.
   - Cero borrado físico (*soft delete*) y cero pérdida de claves desconocidas gracias al resguardo automático en `orphanedValues`.

---

## 1. Tema 1: Diagnóstico Inicial y Mapa Arquitectónico (5 Pilares)

**Plática / Solicitud:** Análisis estricto en modo solo lectura (*Architecture Map*) sobre MediSwift y AcheSwift sin modificar código ni crear datos de prueba.

**Hallazgos principales que motivaron el plan:**
- **Ruteo y aislamiento dispersos:** Existían colecciones raíz globales (`patients`, `beds`, `meds`, `agenda`, `chat_messages`, etc.) combinadas con prefijos ad-hoc (`mediswift_*`, `hosp_{id}_*`) y llaves globales en `localStorage` / `BroadcastChannel`.
- **Seguridad y roles:** Las cuentas administrativas dependían de heurísticas o colecciones planas `/users/{uid}`, mientras que el aislamiento por clínica no estaba garantizado a nivel de reglas Zero-Trust ni Custom Claims.
- **Branding e hidratación:** Existían pantallas de carga con temporizadores mínimos (`SPLASH_MIN_MS`), logotipos genéricos que podían parpadear antes de leer la clínica activa y duplicidad entre `applyThemeToDOM` y `applyAppConfigToDom`.
- **Seeds automáticos:** Hooks operativos inyectaban arreglos por defecto (`DEFAULT_BED_SEED`, `DEFAULT_STAFF_MEMBERS`, `seedIfEmpty()` y catálogos semilla) en clínicas nuevas.
- **Motor clínico:** Los 184 campos de Historia Clínica AcheSwift vivían repartidos en manejadores manuales de React y JS sin un esquema formal único, sin validación determinista de extensiones ni resguardo formal para claves huérfanas, y con ventanas de gracia mixtas (15 min en partes de AcheSwift vs. 30 min NOM-004).

---

## 2. Tema 2: Las 3 Auditorías Especializadas y el Master Refactoring Plan (20 Lotes)

**Plática / Solicitud:** A partir de las 3 auditorías especializadas (*1. SaaS Multi-Tenant Zero-Trust, 2. Frontend White-Label y Exclusividad Operativa, 3. Motor de Formatos Clínicos Base AcheSwift*), se estructuró y aprobó el **Master Refactoring Plan** dividido en **5 Fases y 20 Lotes secuenciales**, verificando `npx tsc -b` y compilación limpia lote tras lote:

| Fase | Lotes | Objetivo Central |
|---|---:|---|
| **Fase I** | 1 – 4 | Contratos multi-tenant, storage particionado `ms:v2`, puente Firestore único y reglas Zero-Trust (`firestore.rules` + `storage.rules`). |
| **Fase II** | 5 – 7 | Identidad verificada, Custom Claims SuperAdmin, RBAC por institución en `/employees/{uid}` y Consola SuperAdmin + migrador 1:1. |
| **Fase III** | 8 – 10 | Motor unificado de Design Tokens, eliminación de splashes artificiales, frontera `TenantWorkspaceBoundary`, ruteo `/domain_routes` y 0 ms en `index.html`. |
| **Fase IV** | 11 – 15 | Migración de todos los hooks operativos y auditoría NOM-024 al árbol `/institutions/{institutionId}/...` con eliminación total de seeds dummy. |
| **Fase V** | 16 – 20 | Motor `format-core` (184 campos + plantillas), validador R1–R7, `runtimeEngine`, doble escritura transaccional, ventana NOM-004 de 30 min, edición post-llenado `[data-fk]` / `[data-block]` / `overlay` y cierre global. |

---

## 3. Tema 3: Fase I — Cimientos Multi-Tenant y Reglas Zero-Trust (Lotes 1 al 4)

- **Lote 1 (`src/types/tenant.ts`, `src/services/tenantStorage.ts`):**
  - Se definieron `DomainRouteRecord`, `PlatformAdminRecord`, `TenantDesignConfig` y `TenantOperationalConfig`.
  - Se creó el motor de almacenamiento local particionado `createTenantStorage(institutionId)` con prefijo canónico `ms:v2:${institutionId}:`, encapsulando `localStorage`, `sessionStorage`, IndexedDB (`mediswift_tenant_storage_v2`), `BroadcastChannel` y clave canónica de borradores `swift_doc_draft:${institutionId}:${patientId}:${docId}`.
- **Lote 2 (`src/services/tenantDatabaseBridge.ts`):**
  - Se unificaron todas las rutas operativas hacia `/institutions/{institutionId}/{collection}` y `/institutions/{institutionId}/config/{configId}`, eliminando prefijos sueltos históricos.
- **Lote 3 (`firestore.rules` en MediSwift y AcheSwift):**
  - Se implementaron helpers Zero-Trust: `isSuperAdmin()` (vía Custom Claim `superadmin == true` o `/platform_admins/{uid}` activo), `isInstitutionEmployee(institutionId)`, `isInstitutionAdmin(institutionId)`, `isInstitutionClinicalWriter(institutionId)`, `isInstitutionPurchasesWriter(institutionId)`, `isInstitutionAuxStaff(institutionId)` y reglas granulares para `/domain_routes/{normalizedHostname}` (`get` público previo al login, `list`/`write` restringido), `/format_master_schemas`, `/format_resolved`, `/institutions/{institutionId}/...` y bloqueo de auto-escalamiento en `/employees/{uid}`.
- **Lote 4 (`storage.rules` en MediSwift y AcheSwift):**
  - Se aisló Firebase Storage bajo `/institutions/{institutionId}/branding/**`, `/pacientes/**`, `/clinical_snapshots/**` y `/dicom/**`, con validación estricta de `institutionId`, rol clínico y límites de tamaño/MIME.

---

## 4. Tema 4: Fase II — Identidad, RBAC por Institución y Consola SuperAdmin (Lotes 5 al 7)

- **Lote 5 (`src/types/auth.ts`, `src/hooks/useAuth.ts`, `src/constants/permissions.ts`):**
  - Se añadió `institutionId` obligatorio e `isSuperAdmin` en `UserProfile` / `UserProfileInput`.
  - `useAuth.ts` resuelve Custom Claims (`getIdTokenResult`), `/platform_admins/{uid}` y `/institutions/{institutionId}/employees/{uid}` antes de exponer perfil verificado (`verifiedUser`).
- **Lote 6 (`src/hooks/useUsers.ts`, `src/views/UsersAdminView.tsx`, `src/hooks/useStaffDirectory.ts`, `src/types/staff.ts`):**
  - Altas, lecturas, ediciones y bajas de usuarios se enrutaron a `/institutions/{institutionId}/employees/{uid}` vinculando `institutionId`.
  - Se eliminaron credenciales heredadas y los catálogos semilla (`DEFAULT_STAFF_MEMBERS = []`).
- **Lote 7 (`src/views/SuperAdminConsoleView.tsx`, `src/views/CeoMasterConsoleView.tsx`, `src/App.tsx`):**
  - Se construyó `SuperAdminConsoleView.tsx` con gestión de instituciones, mapeo de dominios (`/domain_routes`), catálogos maestros de formatos y asistente de migración no destructiva 1:1.

---

## 5. Tema 5: Fase III — Frontend White-Label, 0.00 ms Branding y Frontera Soberana (Lotes 8 al 10)

- **Lote 8 (`src/contexts/DesignTokenProvider.tsx`, `src/services/tenantService.ts`, `src/hooks/useAppConfig.ts`, `src/utils/bootBrandingSync.ts`):**
  - Se unificó la inyección de variables CSS y branding en `DesignTokenProvider.tsx` (`injectDesignTokensToDOM`), consumiendo `/institutions/{institutionId}/config/design` y `/config/operations`, junto con mapeo de hostname en caché local (`ms:v2:domain_map:${hostname}`).
- **Lote 9 (`src/components/layout/AppSecurityBoundary.tsx`, `src/components/layout/TenantWorkspaceBoundary.tsx`, `src/components/layout/AppMainContent.tsx`):**
  - Se eliminaron `SPLASH_MIN_MS` y esperas artificiales de splash.
  - Se creó `TenantWorkspaceBoundary.tsx` usando `key={normalizedId}` para desmontar y purgar memoria al conmutar de clínica, restringiendo el selector de institución exclusivamente a SuperAdmins.
- **Lote 10 (`index.html`, `src/main.tsx`, `public/ache-swift/index.html`, `public/ache-swift/instituciones-manager.js`):**
  - Script síncrono de 0 ms en `index.html` para resolver `domain_map`, branding y tema antes del primer render de React sin parpadeos.
  - Unificación del contexto clínico en AcheSwift mediante `window.getAcheClinicContext()` y aislamiento de almacenamiento en AcheSwift.

---

## 6. Tema 6: Fase IV — Aislamiento Operativo y Purga de Datos Dummy (Lotes 11 al 15)

Cada hook operativo fue migrado exclusivamente a `/institutions/{institutionId}/...` con limpieza reactiva al cambiar de clínica y eliminación total de datos semilla:

- **Lote 11:** `usePatients.ts`, `acheSwiftSyncService.ts`, `useHospitalDoctors.ts`, `useServicePrices.ts`, `clinicalInstitutionService.ts`.
- **Lote 12:** `useBeds.ts`, `bedService.ts` y `useMedStock.ts` (se eliminó `DEFAULT_BED_SEED` en `src/constants/bedSeed.ts` y `seedIfEmpty()` en inventario de farmacia).
- **Lote 13:** `usePharmacyRequests.ts`, `useAuxiliaryRequests.ts` (resultados sincronizados sobre `/institutions/{institutionId}/patients/{patientId}`) y `usePurchaseOrders.ts`.
- **Lote 14:** `useSuppliers.ts`, `useAgenda.ts` y `useChat.ts`.
- **Lote 15:** `useAnnouncements.ts`, `usePresence.ts`, `clinicalAuditService.ts` (bitácora NOM-024 inmutable en `/institutions/{institutionId}/audit_logs/{id}`) y `Nom024AuditViewer.tsx`.

---

## 7. Tema 7: Fase V — Motor Clínico `format-core`, Edición Post-Llenado y NOM-004 (Lotes 16 al 20)

- **Lote 16 (`src/engine/format-core/types.ts`, `masterSchemas.ts`, `extensionValidator.ts`, `index.ts`):**
  - Contratos puros (`MasterSchema`, `FormatResolvedSchema`, `ExtensionOp`, `ClinicalDocumentRecord`, `ClinicalDocumentOverlay`, `FieldProvenance`, `orphanedValues`).
  - Codificación del esquema maestro inmutable `HISTORIA_CLINICA_MASTER_SCHEMA` de **184 campos** conservando claves nativas (`apellido_paterno`, `motivo`, `padecimiento`, `ahf_*`, `apnp_*`, `app_*`, `go_*`, `dig_*`, `pa`, `fc`, `ef_*`, `dx`, `plan`, `med_*`, etc.) + plantillas oficiales (`nota_evolucion`, `sol_interconsulta`, `sol_lab`, `sol_imagen`, `nota_receta`, `nota_resumen`, `sol_consentimiento`, `hc_ped`, `hc_rn`).
  - Validador con reglas **R1–R7** (`validateExtension`) y resolución determinista con hash SHA-256 (`resolveSchema`).
- **Lote 17 (`src/engine/format-core/runtimeEngine.ts`, `src/services/clinicalDocumentsService.ts`, `src/hooks/useAutoSaveDraft.ts`):**
  - `applyChange(docState, fieldKey, value, src, options)` en pipeline estricto de 5 pasos: (1) normalización clínica (`normalizeBloodPressure`, cálculo de edad/IMC, regla género masculino `go_* = 'No aplica'` sin borrar datos capturados), (2) guards `applyAcheSwiftIdentityGuards`, (3) expansión de `CLINICAL_MACROS`, (4) autollenado negativo no destructivo y (5) resguardo en `orphanedValues`.
  - `saveClinicalDocument` con persistencia transaccional en `/institutions/{institutionId}/patients/{patientId}/clinicalDocuments/{docId}`, revisiones append-only en `/revisions/{n}`, doble escritura transaccional a `patient.historiaClinicaNom004` + `patient.acheSwift.data` conservando `orphanedValues`, y ventana única NOM-004 de **30 minutos** (`NOM004_GRACE_PERIOD_MS`).
- **Lote 18 (`ache-clinical-format.js`, `clinical-print-suite.js` y copias en `public/ache-swift/`):**
  - Emisión de atributos `data-fk` y `data-block` en la hoja clínica generada.
  - Estandarización de ventana de gracia a **30 minutos** y habilitación de edición post-llenado sobre `[data-fk]` y `[data-block]` / `overlay` (edición de bloques, notas intercaladas, reordenamiento de secciones no bloqueadas, márgenes y saltos de página).
- **Lote 19 (`clinical-print-suite.js`, `LetterSheetCanvas.tsx`, `printOfficialClinical.ts`, `useSolicitudPrintSync.ts`):**
  - `BroadcastChannel` particionado `ms:v2:${institutionId}:ache_swift_mediswift_bridge`.
  - Integración completa de `overlay` y edición inline con procedencia `{ src: 'final_edit', at }` sobre `LetterSheetCanvas` y sincronización transaccional con `clinicalDocumentsService.ts`.
- **Lote 20 (`AcheField.tsx`, `useHistoriaClinicaState.ts`, `HistoriaClinicaSuite.tsx`):**
  - Conexión de `AcheField` a `format-core` emitiendo `data-fk` / `data-block`, expansión de macros y normalización clínica.
  - Estado unificado en `useHistoriaClinicaState.ts` sobre `runtimeEngine.ts` + `useAutoSaveDraft` + `clinicalDocumentsService.ts`.
  - `HistoriaClinicaSuite.tsx` cargando `resolveSchema` (184 campos + extensiones R1–R7 de la clínica activa), vista previa editable vía `LetterSheetCanvas` + bloqueo automático de solo lectura al vencer los 30 minutos post-firma.
  - Verificación global superada: `npx tsc -b` (0 errores), `npm run build` exitoso, grep limpio de seeds dummy / fugas globales y paridad SHA-256 confirmada.

---

## 8. Tema 8: Despliegue Autónomo, Bootstrap SuperAdmin y Migración 1:1 de Producción

Tras completar los 20 lotes y aplicar el renombrado final a **MediSwift**, se ejecutó la puesta en producción controlada bajo el candado de verificación 1:1:

1. **SuperAdmin & Auth Custom Claims verificados:**
   - `edEBx5u5PkPpsotGzLQP8uiQuiw2` (`drjosefabiansf@mediswift.com`) y `eef9BeHSjFhbrRIijfDYyT277qi1` (`admin@mediswift.com`) configurados con `/platform_admins/{uid}` (`active: true`) en ambos proyectos y Custom Claims `{ superadmin: true, active: true, institutionId: "medicaciudad", role: "superadmin" }`.
2. **Rutas de Dominio (`/domain_routes`):**
   - Registrados y verificados en ambos proyectos hacia `institutionId: "medicaciudad"` (`institutionName: "MediSwift"`, `active: true`): `mediswift-hospital.web.app`, `mediswift-hospital.firebaseapp.com`, `ache-swift.web.app`, `ache-swift.firebaseapp.com` y `localhost`.
3. **Configuración Canónica (`/institutions/medicaciudad/config/*`):**
   - Generados y verificados `design`, `operations`, `service_prices` y `catalogs` conservando todos los datos reales del hospital y catálogos médicos/aseguradoras sin sobrescribir ni borrar colecciones origen.
4. **Migración 1:1 Verificada (0 discrepancias, 100% `OK`):**
   - **`mediswift-hospital` (`/institutions/medicaciudad/...`):** `patients` (396/396), `patients/.../clinicalNotes` (48/48), `patients/.../consentimientos` (9/9), `beds` (7/7), `meds` (47/47), `med_stock_movements` (14/14), `pharmacy_requests` (11/11), `auxiliary_requests` (6/6), `purchase_orders` (3/3), `suppliers` (1/1), `agenda` (2/2), `chat_messages` (8/8), `presence` (9/9), `audit_logs` (355/355), `staff` (1/1), `users -> employees` (9/9), `hc_pacientes_global` (389/389), `insurers` (13/13), `insurers/.../history` d=1 (13/13), `insurers/.../formats` d=1 (7/7), `insurers/.../history` d=2 (5/5), `insurers/.../versions` d=2 (2/2), `insurance_templates` (4/4), `plantillas_pdf` (3/3), `radiografias` (1/1).
   - **`ache-swift` (`/institutions/medicaciudad/...`):** `patients` (385/385), `hc_pacientes_global` (392/392), `cola_recepcion -> ache_queue` (22/22), `plantillas_pdf` (19/19).
5. **Reglas Zero-Trust y Hosting Dual en Producción (HTTP `200 OK` verificados):**
   - Firestore Security Rules, Storage Rules y Hosting desplegados en ambos proyectos:
     - **MediSwift:** https://mediswift-hospital.web.app
     - **AcheSwift:** https://ache-swift.web.app
