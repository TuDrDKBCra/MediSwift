# R2: Evaluación Exhaustiva de Seguridad, Base de Datos y Cumplimiento Normativo (HIS / EMR MedicaCiudad)

**Fecha de Auditoría:** 22 de Agosto de 2026  
**Auditor:** Explorer 2 — Agente Especialista en Seguridad y Arquitectura de Datos  
**Proyecto:** MedicaCiudad / MediSwift Hospital (HIS / EMR Web)  
**Alcance:** Firebase Authentication, Firestore Database, Storage, RBAC, Protección de Datos de Salud (PHI/LFPDPPP), Trazabilidad NOM-004 / NOM-024 y Modelado de Datos.

---

## 1. Resumen Ejecutivo y Matriz de Riesgos

La presente auditoría técnica evaluó a profundidad los componentes de seguridad, autenticación, base de datos y protección de información clínica del sistema hospitalario **MedicaCiudad** (también identificado en el código como MediSwift Hospital / Ache-Swift). 

Se detectaron **vulnerabilidades críticas de severidad P0** que comprometen la integridad de la base de datos, la confidencialidad de los expedientes médicos de los pacientes (PHI), la seguridad de las cuentas de usuario y la conformidad legal bajo las normas mexicanas **NOM-024-SSA3-2012**, **NOM-004-SSA3-2012** y la **Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP)**.

### Matriz de Hallazgos y Severidad

| ID | Hallazgo / Vulnerabilidad | Severidad | Impacto | Componente Afectado |
|---|---|---|---|---|
| **SEC-01** | **Clave de Servicio Privada Expuesta (`serviceAccountKey.json`)** | **CRÍTICA (P0)** | Control administrativo total de GCP/Firebase sin restricciones | Raíz del proyecto / `serviceAccountKey.json` |
| **SEC-02** | **Reglas de Firestore Totalmente Abiertas (`if isSignedIn()`)** | **CRÍTICA (P0)** | Cualquier usuario autenticado puede leer/modificar/borrar toda la BD | `firestore.rules` (todas las colecciones) |
| **SEC-03** | **Fuga Pública de Expedientes Clínicos en `public/ache-swift/index.html`** | **CRÍTICA (P0)** | Acceso HTTP público y no autenticado a historiales clínicos reales | `public/ache-swift/index.html` (Línea 3985) |
| **SEC-04** | **Escalada de Privilegios por RBAC Exclusivamente en Frontend** | **CRÍTICA (P0)** | Cualquier usuario puede autoasignarse rol de Administradora | `src/hooks/useAuth.ts`, `src/constants/permissions.ts` |
| **SEC-05** | **Auto-promoción Insegura de Administrador por Fallback de Bootstrap** | **ALTA (P1)** | Si `VITE_BOOTSTRAP_ADMIN_EMAIL` está vacío, todo login es Admin | `src/hooks/useAuth.ts` (Líneas 125-128) |
| **SEC-06** | **Espionaje de Comunicaciones Internas (Chat Global sin Aislamiento)** | **ALTA (P1)** | Cualquier empleado descarga y lee todos los chats privados del hospital | `src/hooks/useChat.ts` (Líneas 27-38) |
| **SEC-07** | **Inconsistencia de Borrado de Cuentas (Desconexión Auth vs Firestore)** | **MEDIA (P2)** | Empleados despedidos mantienen credenciales válidas en Firebase Auth | `src/hooks/useUsers.ts` (Líneas 115-117) |
| **SEC-08** | **Modelo de Documento Monolítico y Listeners No Paginados** | **ALTA (P1)** | Desbordamiento de límite 1MB, colisiones de guardado y costos descontrolados | `src/hooks/usePatients.ts`, `src/types.ts` |
| **SEC-09** | **Ausencia de Trazabilidad Inmutable y Firma Electrónica NOM-024** | **ALTA (P1)** | Incumplimiento regulatorio, auditoría clínica vulnerable a alteración | `src/services/clinicalEngine/nom004Audit.ts` |
| **SEC-10** | **Hashes de PIN de Empleado Trivialmente Vulnerables a Fuerza Bruta** | **MEDIA (P2)** | Descifrado de PIN de 4 dígitos en milisegundos | `src/utils/pinHash.ts`, `src/hooks/useStaffDirectory.ts` |

---

## 2. Auditoría de Autenticación, Sesiones y Gestión de Credenciales

### 2.1 Configuración de Inicialización y Persistencia de Sesión
- **Archivo:** `src/lib/firebase.ts` (Líneas 20-26) y `src/hooks/useAuth.ts` (Líneas 8-9, 147, 232).
- **Mecanismo:** Se utiliza `setPersistence(auth, browserSessionPersistence)`.
- **Evaluación Positiva:** La persistencia a nivel de sesión por pestaña (`browserSessionPersistence`) es una práctica adecuada en estaciones de trabajo hospitalarias compartidas (quioscos de enfermería y consultorios), ya que evita que la sesión permanezca abierta si un médico o enfermera cierra la pestaña o el navegador sin hacer clic explícito en "Cerrar sesión".
- **Sincronización Multi-Pestaña:** `src/hooks/useAuth.ts` utiliza `BroadcastChannel('mediswift_auth_sync')` (Líneas 33-45, 205-225) y almacena datos de contexto de usuario en `sessionStorage` (`mediswift_auth_user`, `hc_staff_authenticated`, `mediswift_last_activity`). Limpia explícitamente `localStorage` al iniciar y cerrar sesión para evitar residuos persistentes.

### 2.2 Vulnerabilidad Crítica: Exposición de Clave Privada de Cuenta de Servicio (`serviceAccountKey.json`)
- **Ubicación:** `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\serviceAccountKey.json`
- **Detalle Técnico:**
  El archivo contiene la clave privada RSA de la cuenta de servicio oficial:
  - `client_email`: `firebase-adminsdk-fbsvc@mediswift-hospital.iam.gserviceaccount.com`
  - `private_key_id`: `83b7f974de82bd41ac612e72823e386750096eef`
  - `private_key`: Clave RSA completa de 2048 bits `-----BEGIN PRIVATE KEY-----\n...`
- **Riesgo:** Cualquier persona o proceso con acceso al repositorio o directorio local tiene control omnipotente e ilimitado sobre todo el proyecto Google Cloud / Firebase `mediswift-hospital`, permitiendo eludir todas las reglas de seguridad, leer, modificar o destruir la base de datos de pacientes, backups y almacenamiento sin dejar registro en auditorías de cliente.
- **Acción Inmediata Requerida:** Revocar inmediatamente la credencial en Google Cloud Console IAM, eliminar el archivo del proyecto y añadirlo de forma obligatoria a `.gitignore`.

### 2.3 Credenciales en Texto Plano y Scripts de Fuerza Bruta
1. **Archivo `.env.local`:** Contiene `VITE_DEMO_PASSWORD=Demo-446339f2!` y `VITE_BOOTSTRAP_ADMIN_EMAIL=admin@mediswift.com` expuestos.
2. **Archivo `scripts/inspect-users.mjs`:** Contiene un bucle de fuerza bruta de contraseñas contra Firebase Auth en producción:
   ```javascript
   const passwordsToTry = ['administrador!', 'Demo-446339f2!', 'Admin123!', 'admin123', 'admin'];
   ```
3. **Archivo `public/CONFIGURAR-USUARIOS.txt`:** Expone lineamientos de configuración y roles internos en un archivo estático accesible vía web.

### 2.4 Falla Estructural de Escalada: Auto-asignación de Administrador (Bootstrap Inseguro)
- **Archivo:** `src/hooks/useAuth.ts` (Líneas 124-128):
  ```typescript
  const isBootstrapAccount = !BOOTSTRAP_EMAIL || email === BOOTSTRAP_EMAIL;
  if (isBootstrapAccount) {
    return createProfile(firebaseUser, 'administradora', 'Administradora del sistema');
  }
  ```
- **Falla:** Si la variable de entorno `VITE_BOOTSTRAP_ADMIN_EMAIL` no está definida o se evalúa como vacía, `!BOOTSTRAP_EMAIL` resulta `true`. En consecuencia, **CUALQUIER usuario que se registre o inicie sesión por primera vez se convierte automáticamente en Administradora del sistema con acceso total a toda la clínica.**

### 2.5 Modo Demo con Privilegios Máximos
- **Archivo:** `src/hooks/useAuth.ts` (Líneas 130-132):
  ```typescript
  if (isDemoEmail(email)) {
    return createProfile(firebaseUser, 'administradora', 'Exploración — Demostración', true);
  }
  ```
- **Riesgo:** Si el botón de demo está activo (`VITE_ENABLE_DEMO_LOGIN=true`), cualquier visitante casual que presione "Explorar en modo demostración" inicia sesión como `demo@mediswift.com` recibiendo el rol de `administradora`. Dado que `firestore.rules` no distingue entre cuentas demo y cuentas reales, el usuario demo tiene permisos de escritura destructiva en la base de datos de producción real.

### 2.6 Creación y Eliminación de Usuarios en Frontend (Anti-Patrón)
- **Archivo:** `src/hooks/useUsers.ts` (Líneas 79-99):
  Para crear nuevos empleados sin cerrar la sesión de la administradora, el frontend inicializa una segunda instancia de Firebase en el navegador:
  ```typescript
  const secondary = initializeApp(firebaseConfig, `Secondary-${Date.now()}`);
  const secondaryAuth = getAuth(secondary);
  const cred = await createUserWithEmailAndPassword(secondaryAuth, email, data.password);
  await setDoc(doc(db, 'users', cred.user.uid), { ... });
  await deleteApp(secondary);
  ```
- **Problema de Seguridad:**
  1. Si Firebase Auth permite registro por email/password, cualquier actor malintencionado puede registrar un usuario directamente contra la API de Firebase Auth y luego crear su propio documento en `/users/{uid}` con `role: 'administradora'`.
  2. **Inconsistencia en Eliminación de Usuarios (`deleteUser` Líneas 115-117):**
     `await deleteDoc(doc(db, 'users', uid));` solo borra el documento de Firestore. La cuenta de autenticación en Firebase Authentication **permanece activa e intacta**. El usuario despedido puede seguir autenticándose con su token JWT.

---

## 3. Análisis Forense Línea por Línea de `firestore.rules` y `storage.rules`

### 3.1 Evaluación Detallada de `firestore.rules`

El archivo `firestore.rules` contiene únicamente 56 líneas y presenta una postura de seguridad completamente vulnerable:

```firestore-security-rules
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    // Verificación básica: solo comprueba que request.auth no sea null
    function isSignedIn() {
      return request.auth != null;
    }

    // 1. Configuración Hospitalaria:
    // CUALQUIER usuario autenticado puede modificar precios, configuración y suspender el sistema
    match /settings/{docId} {
      allow read, write: if isSignedIn();
    }

    // 2. Colección de Usuarios:
    // VULNERABILIDAD CRÍTICA: Cualquier usuario puede leer y escribir cualquier documento de usuario.
    // Permite escalada a administradora, cambio de cédula médica o desactivación de colegas.
    match /users/{userId} {
      allow read: if isSignedIn();
      allow write: if isSignedIn();
    }

    // 3. Pacientes (Expediente Clínico Electrónico):
    // VULNERABILIDAD CRÍTICA: Recepcionistas, intendencia o usuarios demo pueden modificar
    // notas médicas, alterar signos vitales, modificar prescripciones o borrar expedientes completos.
    match /patients/{patientId} {
      allow read, write: if isSignedIn();
    }

    // 4. Farmacia y Medicamentos:
    // Cualquier usuario puede modificar stock, presentaciones, precios o marcas de medicamentos controlados.
    match /meds/{medId} {
      allow read, write: if isSignedIn();
    }

    // 5. Presencia:
    match /presence/{uid} {
      allow read, write: if isSignedIn();
    }

    // 6. Directorio de Personal:
    // VULNERABILIDAD: Contiene los hashes de PIN de todo el personal (pinHash).
    // Cualquier usuario puede leer los hashes de sus compañeros y cambiarlos.
    match /staff/{staffId} {
      allow read, write: if isSignedIn();
    }

    // 7. Chat Interno:
    // VULNERABILIDAD: No hay partición ni aislamiento por remitente/destinatario.
    // Cualquier usuario lee y borra mensajes privados entre directores y médicos.
    match /chat_messages/{msgId} {
      allow read, write: if isSignedIn();
    }

    // 8. Avisos y Comunicados:
    match /announcements/{annId} {
      allow read, write: if isSignedIn();
    }

    // 9. Solicitudes de Farmacia:
    match /pharmacy_requests/{requestId} {
      allow read, write: if isSignedIn();
    }
  }
}
```

### 3.2 Colecciones Faltantes en `firestore.rules` (Fallo Silencioso)
En el código fuente de la aplicación se realizan escrituras a colecciones que **no están declaradas** en `firestore.rules`:
1. `med_stock_movements` (llamada en `src/hooks/useMedStock.ts` Línea 91). Al no existir regla para `med_stock_movements`, Firestore rechaza la escritura con `permission-denied`, provocando que el registro de auditoría de movimientos de farmacia falle silenciosamente.
2. `hc_pacientes_global` y `cola_recepcion` (utilizadas en scripts y migraciones).

### 3.3 Evaluación de `storage.rules`
- **Archivo:** `storage.rules` (Líneas 1-39).
- **Mecanismo:** Utiliza `firestore.get(/databases/(default)/documents/users/$(request.auth.uid))` para consultar el campo `role` y `activo` en Firestore.
- **Vulnerabilidad Heredada:** Aunque `storage.rules` intenta verificar roles (`isActiveAdmin()`, `canWritePatientDocs()`), **como `firestore.rules` permite a cualquier usuario escribir en `/users/{uid}`, cualquier usuario puede modificar su propio documento en Firestore asignándose `role: 'administradora'` y así eludir automáticamente las restricciones de Storage.**

---

## 4. Evaluación del Control de Acceso Basado en Roles (RBAC)

### 4.1 Roles Identificados en el Sistema

El sistema define 9 roles en `src/types/auth.ts` y `src/constants/permissions.ts`:

```
                    ┌─────────────────────────┐
                    │      administradora     │ ◄── Acceso Total (Config, Usuarios, Finanzas, Clínica)
                    └────────────┬────────────┘
                                 │
           ┌─────────────────────┴─────────────────────┐
           ▼                                           ▼
┌──────────────────────┐                    ┌──────────────────────┐
│       director       │                    │ coordinadora_seguros │
│ (Supervisión Clínica)│                    │ (Finanzas, Siniestro)│
└──────────┬───────────┘                    └──────────────────────┘
           │
 ┌─────────┼───────────────────┬───────────────────┐
 ▼         ▼                   ▼                   ▼
┌─────────┐┌─────────┐┌─────────────────┐┌─────────────────┐
│ medico  ││cirujano ││  especialista   ││   enfermeria    │
│(Urgenc.)││(Notas/Qx││ (Interconsulta) ││(Signos/Triage)  │
└─────────┘└─────────┘└─────────────────┘└────────┬────────┘
                                                  │
                               ┌──────────────────┴──────────────────┐
                               ▼                                     ▼
                      ┌─────────────────┐                   ┌─────────────────┐
                      │  recepcionista  │                   │    farmacia     │
                      │(Ingreso/Filiac.)│                   │(Inventario/Disp)│
                      └─────────────────┘                   └─────────────────┘
```

### 4.2 Matriz de Acceso Teórica vs Implementación Real

| Rol | Secciones Permitidas (UI) | Pestañas Clínicas (UI) | Permisos Reales en Firestore | Riesgo de Integridad |
|---|---|---|---|---|
| **administradora** | Todas (10 módulos) | Todas (Lectura/Escritura) | **Total (R/W)** | Ninguno (rol previsto para admin) |
| **director** | 9 módulos (sin usuarios) | Todas (Lectura/Escritura) | **Total (R/W)** | Podría alterar usuarios vía API directa |
| **medico** | Urgencias, Pacientes, Reportes, Chat | Signos, Nota, Solicitudes, Receta, NOM-004 (W), Informe (R) | **Total (R/W)** | Puede borrar pacientes y alterar finanzas |
| **cirujano** | Urgencias, Pacientes, Chat | Nota, Solicitudes (W), Signos, NOM-004, Informe (R) | **Total (R/W)** | Puede editar notas de otros médicos |
| **especialista** | Urgencias, Pacientes, Chat | Nota, Solicitudes (W), Signos, NOM-004, Informe (R) | **Total (R/W)** | Puede alterar inventarios y usuarios |
| **enfermeria** | Urgencias, Pacientes, Chat | Signos, Solicitudes, Receta (W) | **Total (R/W)** | Puede modificar diagnósticos y notas médicas |
| **recepcionista** | Urgencias, Pacientes, Chat | Ninguna pestaña clínica | **Total (R/W)** | Puede ver y modificar notas médicas y diagnósticos |
| **farmacia** | Farmacia, Urgencias, Chat | Receta (R) | **Total (R/W)** | Puede modificar expedientes de pacientes |
| **coordinadora_seguros** | Aseguradoras, Pacientes, Urgencias, Chat | Finanzas, Informe (W), Signos, Nota, NOM-004 (R) | **Total (R/W)** | Puede modificar notas clínicas y prescripciones |

### 4.3 Falla Arquitectónica Principal: Roles en Documento de Firestore vs Custom Claims
1. **Inexistencia de Custom Claims:** El sistema no utiliza `request.auth.token.role` ni `request.auth.token.admin`. Los tokens JWT emitidos por Firebase Authentication no contienen ninguna declaración de rol.
2. **Evaluación Exclusiva en Cliente:** La función `canAccessSection()`, `canAccessTab()` y `canPerform()` se ejecuta únicamente en la memoria de la aplicación React en el navegador del cliente (`src/constants/permissions.ts`).
3. **Simulación de Roles (`AdminRolePreviewModal.tsx`):** Demuestra que el sistema cambia de rol simplemente modificando una variable de estado en React (`previewState`), sin requerir re-autenticación ni validación de backend.

---

## 5. Protección de Datos Médicos Sensibles (PHI) y Cumplimiento Normativo

### 5.1 Fuga Masiva de PHI: Base de Datos Embebida en `public/ache-swift/index.html`
- **Ubicación:** `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\public\ache-swift\index.html` (Línea 3985).
- **Evidencia:**
  ```html
  <script type="application/json" id="recovered_hc_backup">{"version":1,"exportedAt":"2026-08-02T05:44:18.206...
  ```
- **Gravedad:** El archivo `public/ache-swift/index.html` (920 KB) contiene registros completos de pacientes con:
  - Nombres completos de pacientes reales.
  - Edades, fechas de nacimiento, género.
  - Aseguradoras, números de póliza y siniestro.
  - Diagnósticos detallados, sintomatología, antecedentes personales patológicos (enfermedades previas, cirugías, toxicomanías).
  - Prescripciones farmacológicas e indicaciones.
  - Exploración física y notas clínicas de evolución.
- **Acceso:** Al residir en el directorio `public/`, Vite y Firebase Hosting sirven este archivo de forma estática en la raíz del dominio (`https://mediswift-hospital.web.app/ache-swift/index.html`). **Cualquier persona en Internet puede descargar la base de datos de pacientes sin ingresar usuario ni contraseña.**

### 5.2 Cumplimiento con la Ley Federal de Protección de Datos Personales (LFPDPPP)

| Artículo LFPDPPP | Requisito Legal | Estado en MedicaCiudad | Dictamen |
|---|---|---|---|
| **Art. 3, Fracc. VI** | Los datos de salud son considerados **Datos Personales Sensibles**. | Datos clínicos almacenados en texto plano en Firestore y expuestos en HTML público. | **NO CUMPLE (Infracción Grave)** |
| **Art. 9** | Tratamiento de datos sensibles requiere consentimiento expreso por escrito y medidas de seguridad reforzadas. | No existe módulo de consentimiento informado digital ni cifrado a nivel de aplicación. | **NO CUMPLE** |
| **Art. 19** | El responsable debe establecer y mantener medidas de seguridad administrativas, técnicas y físicas. | `firestore.rules` abiertas, clave de servicio expuesta, contraseñas en scripts. | **NO CUMPLE** |
| **Art. 20** | Vulneraciones de seguridad deben ser informadas de forma inmediata. | No existen mecanismos de detección de intrusiones ni logs inmutables. | **NO CUMPLE** |
| **Art. 21** | Obligación de confidencialidad del personal con acceso a la información. | Cualquier empleado con login puede descargar todas las conversaciones y expedientes de la clínica. | **NO CUMPLE** |

### 5.3 Cumplimiento con NOM-024-SSA3-2012 y NOM-004-SSA3-2012

1. **Trazabilidad y No Repudio (Auditoría Inmutable):**
   - **Estado Actual:** `src/hooks/usePatients.ts` (Líneas 66-74) genera campos de auditoría (`lastModifiedBy`, `lastModifiedUid`, `lastModifiedRole`, `lastModifiedAt`) directamente en el cliente.
   - **Vulnerabilidad:** El cliente puede falsificar estos campos al enviar el payload a Firestore. No existe una colección append-only de `audit_logs` que registre inmutablemente quién creó, leyó, modificó o descargó un expediente con marcas de tiempo certificadas del servidor.
2. **Firma Electrónica Avanzada (FIEL / e.firma):**
   - La NOM-024-SSA3-2012 exige que las notas médicas cuenten con mecanismos de firma electrónica avanzada o firma digital que garanticen la autoría e inalterabilidad.
   - Actualmente las notas solo guardan la cédula y nombre del médico como cadenas de texto no firmadas criptográficamente.
3. **Inconsistencia en Tiempos de Cierre de Sesión:**
   - Existen dos hooks conflictivos:
     - `src/hooks/useSessionSecurity.ts`: Timeout de 15 minutos (hard logout) y 5 minutos (soft lock por PIN), usando `sessionStorage`.
     - `src/hooks/useInactivityTimeout.ts`: Timeout de 20 minutos usando `localStorage`.
   - Ambos hooks se ejecutan en paralelo compitiendo por eventos del mouse/teclado.

---

## 6. Evaluación de la Arquitectura de Base de Datos y Modelado Firestore

### 6.1 Anti-Patrón de Documento Monolítico en `/patients/{patientId}`

La estructura actual almacena toda la historia de un paciente dentro de un único documento en la raíz:

```
patients/{patientId}
 ├── id, nombre, edad, sexo, aseguradora, poliza, siniestro
 ├── signosVitales: { ta, fc, fr, temp, glucosa, satO2, notasTriage }
 ├── solicitudes: { lab, imaging, especialidad, labNotas, imagingNotas }
 ├── notaMedica: string (texto concatenado)
 ├── historiaClinicaNom004: { motivoConsulta, padecimientoActual, AHF, APP, APNP, ... }
 ├── eventosClinicos: [ { id, type, title, body, createdAt, createdBy }, ... ]  <-- Array acumulativo
 ├── hospitalizaciones: [ { id, fechaIngreso, fechaEgreso, motivoIngreso }, ... ] <-- Array acumulativo
 ├── receta: [ { medicamento, indicacion, medId, cantidad }, ... ]
 ├── finanzas: { montoInicial, numeroAutorizacion, estadoTramite, cargos: [...], abonos: [...] }
 ├── identificacionScan: { url, storagePath, fileName }
 └── paseMedicoScan: { url, storagePath, fileName }
```

#### Deficiencias del Modelo Monolítico:
1. **Límite de Tamaño de Firestore (1 MiB):** Los arrays `eventosClinicos`, `cargos`, `abonos` y `receta` crecen indefinidamente con cada visita o estancia hospitalaria prolongada, arriesgando fallos de escritura cuando el documento supere 1 MB.
2. **Colisiones y Condiciones de Carrera (Race Conditions):** Si una enfermera actualiza los signos vitales (`setDoc(..., { merge: true })`) mientras el médico está guardando una nota de evolución de 3 párrafos, ambas operaciones sobreescriben campos concurrentes sin transacciones atómicas (`runTransaction`).
3. **Desperdicio Masivo de Ancho de Banda y CPU:** Para mostrar una lista de nombres en la sala de espera de urgencias, el cliente se ve obligado a descargar el documento completo con todos los antecedentes, notas y eventos clínicos.

### 6.2 Suscripciones en Tiempo Real No Acotadas (`onSnapshot` Global)

- **`usePatients.ts` (Línea 35):**
  ```typescript
  onSnapshot(collection(db, 'patients'), (snapshot) => { ... })
  ```
  - Cada cliente conectado mantiene una suscripción abierta a **toda la colección de pacientes del hospital**.
  - Si el hospital acumula 5,000 expedientes históricos, al abrir la aplicación cada navegador descarga los 5,000 expedientes completos.
  - Cada vez que cualquier paciente cambia de estado ("En consulta" -> "Alta"), Firestore envía actualizaciones de toda la colección a todas las computadoras y tablets del hospital, disparando los costos de facturación de Firebase Egress y saturando la memoria del navegador.
- **`useChat.ts` (Línea 28):**
  ```typescript
  const q = query(collection(db, 'chat_messages'), orderBy('createdAt', 'asc'));
  onSnapshot(q, (snap) => { ... })
  ```
  - Descarga **todos los mensajes de chat de todo el hospital** de todos los tiempos en memoria en cada cliente y luego los filtra con JavaScript (`messages.filter(...)`).
- **`useMedStock.ts` (Línea 61):**
  - Descarga todo el inventario de farmacia sin paginación ni filtros por categoría o stock bajo.

### 6.3 Falta de Archivo de Índices Compuestos (`firestore.indexes.json`)
El proyecto carece de `firestore.indexes.json`. Las consultas compuestas que combinan filtros de igualdad y ordenamiento (por ejemplo, pacientes con `estado == 'En Consulta'` ordenados por `fechaIngreso desc`) fallarán en producción hasta que se generen y desplieguen los índices correspondientes.

---

## 7. Propuesta de Hardening y Rediseño de Arquitectura

### 7.1 Plan de Remediación Inmediata (P0 — Primeras 24 Horas)

1. **Rotación de Credenciales:**
   - Eliminar `serviceAccountKey.json` del repositorio.
   - En Google Cloud Console, deshabilitar la clave `83b7f974de82bd41ac612e72823e386750096eef` y generar una nueva únicamente para entornos CI/CD si es requerida.
   - Actualizar `.gitignore` para incluir `serviceAccountKey*.json`, `*.pem`, `.env*.local`.
2. **Eliminación de la Fuga de PHI:**
   - Eliminar de inmediato el respaldo estático dentro de `public/ache-swift/index.html` (Línea 3985).
   - Reemplazar por un mock o eliminar la carpeta legada `public/ache-swift` si ya no está en uso operativo.
3. **Depuración de Scripts y Contraseñas:**
   - Limpiar `scripts/inspect-users.mjs` eliminando contraseñas codificadas en duro.
4. **Despliegue de Reglas de Seguridad Robustas en Firestore:**
   - Implementar control estricto de lectura/escritura basado en roles y aislamiento de usuario.

### 7.2 Reglas de Seguridad Hardened Propuestas para Firestore (`firestore.rules`)

```firestore-security-rules
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {

    // --- FUNCIONES AUXILIARES DE AUTENTICACIÓN Y ROLES ---
    function isSignedIn() {
      return request.auth != null;
    }

    function getUserDoc() {
      return get(/databases/$(database)/documents/users/$(request.auth.uid)).data;
    }

    function isUserActive() {
      return isSignedIn() && getUserDoc().activo == true;
    }

    function getRole() {
      return getUserDoc().role;
    }

    function isAdmin() {
      return isUserActive() && getRole() == 'administradora';
    }

    function isDirector() {
      return isUserActive() && (getRole() == 'director' || getRole() == 'administradora');
    }

    function isMedicalStaff() {
      return isUserActive() && getRole() in ['medico', 'cirujano', 'especialista', 'administradora', 'director'];
    }

    function isClinicalStaff() {
      return isUserActive() && getRole() in ['medico', 'cirujano', 'especialista', 'enfermeria', 'administradora', 'director'];
    }

    function isInsuranceStaff() {
      return isUserActive() && getRole() in ['coordinadora_seguros', 'administradora', 'director'];
    }

    function isPharmacyStaff() {
      return isUserActive() && getRole() in ['farmacia', 'administradora', 'director'];
    }

    function isReceptionStaff() {
      return isUserActive() && getRole() in ['recepcionista', 'administradora', 'director'];
    }

    // --- 1. USUARIOS (Gestión segura y prevención de escalada) ---
    match /users/{userId} {
      // Cada usuario lee su propio perfil; directores y administradores leen el directorio
      allow read: if isUserActive() && (request.auth.uid == userId || isDirector());
      
      // Solo administradores pueden crear o modificar usuarios y roles.
      // El propio usuario solo puede editar datos de contacto no sensibles (teléfono).
      allow create, delete: if isAdmin();
      allow update: if isAdmin() || (
        isUserActive() && request.auth.uid == userId &&
        !request.resource.data.diff(resource.data).affectedKeys().hasAny(['role', 'activo', 'email', 'cedulaProfesional', 'canDeleteStaff'])
      );
    }

    // --- 2. PACIENTES Y EXPEDIENTE CLÍNICO ---
    match /patients/{patientId} {
      // Todo el personal clínico, recepción y seguros activo puede consultar pacientes
      allow read: if isUserActive();
      
      // Recepción, enfermería, médicos y administración pueden crear ingresos
      allow create: if isUserActive() && (isReceptionStaff() || isClinicalStaff());
      
      // Actualizaciones controladas por rol:
      // Recepción no puede editar campos médicos. Seguros no puede alterar notas clínicas.
      allow update: if isUserActive() && (
        isAdmin() ||
        (isClinicalStaff() && !request.resource.data.diff(resource.data).affectedKeys().hasAny(['finanzas'])) ||
        (isInsuranceStaff() && !request.resource.data.diff(resource.data).affectedKeys().hasAny(['historiaClinicaNom004', 'notaMedica', 'signosVitales'])) ||
        (isReceptionStaff() && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['estado', 'prioridad', 'horaRecepcion', 'aseguradora', 'poliza', 'siniestro', 'updatedAt', 'lastModifiedBy', 'lastModifiedUid', 'lastModifiedRole', 'lastModifiedAt']))
      );

      // Solo administradores y directores pueden eliminar expedientes
      allow delete: if isAdmin() || (isDirector() && resource.data.estado == 'Registrado');

      // Subcolección de Notas Clínicas (Arquitectura escalable)
      match /clinical_notes/{noteId} {
        allow read: if isUserActive() && (isClinicalStaff() || isInsuranceStaff());
        allow create: if isMedicalStaff();
        allow update: if isMedicalStaff() && resource.data.authorUid == request.auth.uid;
        allow delete: if isAdmin();
      }

      // Subcolección de Signos Vitales
      match /vital_signs/{vitalId} {
        allow read: if isUserActive();
        allow create, update: if isClinicalStaff();
        allow delete: if isAdmin();
      }
    }

    // --- 3. FARMACIA E INVENTARIO ---
    match /meds/{medId} {
      allow read: if isUserActive();
      allow create, update, delete: if isPharmacyStaff() || isAdmin();
    }

    match /med_stock_movements/{movementId} {
      allow read: if isPharmacyStaff() || isAdmin();
      allow create: if isUserActive();
      allow update, delete: if false; // Inmutable
    }

    match /pharmacy_requests/{requestId} {
      allow read: if isUserActive();
      allow create: if isClinicalStaff();
      allow update: if isPharmacyStaff() || isClinicalStaff() || isAdmin();
      allow delete: if isAdmin();
    }

    // --- 4. CHAT INTERNO AISLADO ---
    match /chat_messages/{msgId} {
      // Solo emisor o receptor pueden leer sus propios mensajes
      allow read: if isUserActive() && (
        resource.data.fromUid == request.auth.uid ||
        resource.data.toUid == request.auth.uid ||
        isAdmin()
      );
      allow create: if isUserActive() && request.resource.data.fromUid == request.auth.uid;
      allow update: if isUserActive() && (
        (resource.data.toUid == request.auth.uid && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['read', 'readAt']))
      );
      allow delete: if isAdmin() || (resource.data.fromUid == request.auth.uid);
    }

    // --- 5. DIRECTORIO Y PIN DE PERSONAL ---
    match /staff/{staffId} {
      // Ocultar campo sensible pinHash a usuarios regulares si es posible
      allow read: if isUserActive();
      allow write: if isAdmin() || isDirector();
    }

    // --- 6. CONFIGURACIÓN Y AJUSTES HOSPITALARIOS ---
    match /settings/{docId} {
      allow read: if isUserActive();
      allow write: if isAdmin();
    }

    // --- 7. AUDITORÍA INMUTABLE (NOM-024 / NOM-004) ---
    match /audit_logs/{logId} {
      allow read: if isAdmin() || isDirector();
      allow create: if isUserActive() && request.resource.data.uid == request.auth.uid;
      allow update, delete: if false; // Estrictamente append-only / inmutable
    }

    // --- 8. AVISOS Y PRESENCIA ---
    match /announcements/{annId} {
      allow read: if isUserActive();
      allow write: if isDirector() || isAdmin();
    }

    match /presence/{uid} {
      allow read: if isUserActive();
      allow write: if isUserActive() && request.auth.uid == uid;
    }
  }
}
```

---

### 7.3 Rediseño Arquitectónico del Modelo de Datos (Subcolecciones & Paginación)

Para garantizar un rendimiento óptimo de acuerdo a las mejores prácticas de Google Cloud Firestore, se propone migrar de documentos monolíticos a una arquitectura jerárquica:

```
📁 root
 ├── 📄 /users/{uid}                    [Perfil, rol, cédula, estado]
 ├── 📄 /settings/hospital              [Ajustes de apariencia, branding, precios]
 ├── 📄 /meds/{medId}                   [Inventario de medicamentos]
 ├── 📄 /med_stock_movements/{id}       [Kardex inmutable de entradas/salidas]
 ├── 📄 /audit_logs/{logId}             [Bitácora inmutable de accesos y modificaciones]
 ├── 📄 /chat_messages/{msgId}          [Mensajes particionados con índices por participante]
 └── 📄 /patients/{patientId}           [Filiación demográfica, estado, cama, aseguradora]
      ├── 📁 clinical_notes/{noteId}    [Notas de ingreso, evolución, interconsulta, egreso]
      ├── 📁 vital_signs/{vitalId}      [Toma de signos vitales con marca temporal]
      ├── 📁 prescriptions/{rxId}       [Recetas electrónicas estructuradas]
      ├── 📁 billing_charges/{chargeId} [Cargos, insumos aplicados y autorizaciones]
      └── 📁 attachments/{docId}        [Metadatos de escaneos e identificaciones]
```

#### Optimizaciones Clave:
1. **Filtros Paginados en Urgencias:** En lugar de `onSnapshot(collection(db, 'patients'))`, utilizar:
   ```typescript
   query(
     collection(db, 'patients'),
     where('estado', 'in', ['Registrado', 'En toma de signos vitales', 'En consulta', 'Hospitalizado']),
     orderBy('fechaIngreso', 'desc'),
     limit(50)
   )
   ```
2. **Historial de Pacientes:** Usar paginación por cursor (`startAfter`) para el módulo de búsqueda y archivo histórico.
3. **Escrituras Atómicas:** Utilizar `runTransaction` al despachar recetas y decrementar stock de farmacia, evitando colisiones concurrentes entre enfermería y farmacia.

---

## 8. Conclusión de la Evaluación R2

El sistema **MedicaCiudad** posee una interfaz clínica visualmente rica y componentes funcionales avanzados (calculadoras somatométricas, motores de exportación DOCX/PDF y evaluación de reglas NOM-004), pero **adolece de fallas críticas estructurales en la capa de seguridad, autenticación y persistencia de base de datos**.

La adopción inmediata de las medidas P0 (revocación de claves, eliminación de backups en HTML estático, reglas de Firestore con aislamiento RBAC y migración a Cloud Functions para gestión de usuarios) es **indispensable y obligatoria** antes de considerar cualquier despliegue operativo en un entorno hospitalario real.
