# Servicios de Infraestructura, Multi-Tenant y Sincronización Swifts

## Overview
El paquete `src/services/` encapsula toda la capa de persistencia, integración con Firebase, aislamiento Multi-Tenant Zero-Trust y sincronización bidireccional en tiempo real entre MediSwift y AcheSwift.

## Interface
- **Almacenamiento Particionado (`tenantStorage.ts`)**:
  - `createTenantStorage(institutionId)`: Crea un almacén local aislado con prefijo canónico `ms:v2:${institutionId}:`, administrando `localStorage`, `sessionStorage`, `IndexedDB` (`mediswift_tenant_storage_v2`) y la clave de borradores clínicos `swift_doc_draft:${institutionId}:${patientId}:${docId}`.
- **Puente Multi-Tenant Firestore (`tenantDatabaseBridge.ts`)**:
  - `tenantDatabaseBridge.getCollectionNamespace(col, tenantId)`: Resuelve la ruta canónica en `/institutions/{institutionId}/{collection}`.
  - Mapeo de compatibilidad (`hc_pacientes_global` a `ache_queue`).
- **Sincronización Bidireccional (`acheSwiftSyncService.ts`)**:
  - `AcheSwiftSyncService.broadcastPatientToAcheSwift(patient, rev, tenantId)`: Difusión por bus local (`ache_swift_mediswift_bridge`, `hc_medica_ciudad_lan`).
  - `AcheSwiftSyncService.syncPatientDirectlyToFirestore(db, patient, rev, tenantId)`: Escritura transaccional simultánea en colecciones de MediSwift y AcheSwift.
  - `AcheSwiftSyncService.syncPatientPapeleraToAcheSwiftCloud(...)`: Sincronización de anulación lógica y restauración en ambos sistemas.
- **Documentos Clínicos (`clinicalDocumentsService.ts`)**:
  - `saveClinicalDocument(docRecord, actor, options)`: Persistencia transaccional en subcolección `/clinicalDocuments/{docId}`, control de revisiones `/revisions/{n}`, doble escritura a `patient.historiaClinicaNom004` y validación de ventana NOM-004 (30 min).
- **Auditoría Inmutable NOM-024 (`clinicalAuditService.ts`)**:
  - Registro de eventos inmutables en `/institutions/{institutionId}/audit_logs` con hash encadenado SHA-256.

## Invariants
1. **Aislamiento Estricto por Institución**: Prohibido acceder a colecciones raíz sin el prefijo `/institutions/{institutionId}/`.
2. **Deduplicación de Revisiones (Anti-Ping-Pong)**: Todo mensaje de sincronización evalúa `rev` monótono creciente. Si `revIncoming <= revExisting`, se descarta para evitar bucles de eco.
3. **Rol de BroadcastChannel vs. Firestore**:
   - `BroadcastChannel` es exclusivamente un bus de optimización de baja latencia para pestañas hermanas del **mismo origen**.
   - Firestore (`patients` / `ache_queue`) es la **fuente canónica y única de verdad** para sincronización cross-origin entre `mediswift-hospital.web.app` y `ache-swift.web.app`.
4. **Cero Borrado Físico (Soft Delete)**: La anulación de pacientes y notas clínicas es siempre lógica (`papelera: true`, `deletedAt`, `deletedBy`), manteniendo el registro en base de datos.
5. **Cero Datos Dummy**: Al inicializar una clínica nueva, los servicios nunca inyectan datos de prueba, camas o inventario falso.

## Side Effects
- Escrituras y suscripciones en Firestore (`/institutions/{institutionId}/...`).
- Subidas de binarios a Firebase Storage (`/institutions/{institutionId}/branding/**`, etc.).
- Lectura y escritura en almacenamiento local particionado `ms:v2:${institutionId}:*`.
- Emisión de mensajes en `BroadcastChannel` y eventos `window`.

## Verification
- Run: `npx tsc -b`
