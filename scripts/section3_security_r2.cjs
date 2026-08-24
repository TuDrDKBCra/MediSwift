module.exports = `
---

## 4. Sección 2: Evaluación de Seguridad, Ciberseguridad y Base de Datos (R2)

### 4.1 Vulnerabilidades Críticas de Severidad P0

La auditoría de seguridad reveló **vulnerabilidades críticas de severidad P0** que representan un riesgo operativo y legal inminente para la institución médica:

\`\`\`
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                              MATRIZ DE VULNERABILIDADES CRÍTICAS P0 (SEGURIDAD)                        │
├────────┬──────────────────────────────────┬───────────┬────────────────────────────────────────────────┤
│ ID     │ Vulnerabilidad / Hallazgo        │ Severidad │ Vector de Ataque / Impacto                     │
├────────┼──────────────────────────────────┼───────────┼────────────────────────────────────────────────┤
│ SEC-01 │ Clave Privada GCP Expuesta       │ P0        │ Control total de GCP / Base de Datos bypass    │
│ SEC-02 │ Reglas Firestore Abiertas        │ P0        │ Lectura / Escritura / Borrado no autorizado    │
│ SEC-03 │ Fuga Pública de PHI en HTML      │ P0        │ Descarga pública no autenticada de expedientes │
│ SEC-04 │ Escalada RBAC en Frontend        │ P0        │ Autoasignación de rol Administradora           │
│ SEC-05 │ Auto-promoción por Bootstrap     │ P1        │ Elevación a Admin si env var está vacía        │
│ SEC-06 │ Intercepción de Chat Global      │ P1        │ Descarga y lectura de comunicaciones privadas   │
│ SEC-07 │ Borrado Inconsistente de Cuenta  │ P2        │ JWT válido tras eliminación de usuario         │
│ SEC-08 │ Documento Monolítico NoSQL       │ P1        │ Límite 1MB, colisiones y sobrecostos Firebase  │
└────────┴──────────────────────────────────┴───────────┴────────────────────────────────────────────────┘
\`\`\`

#### Detalle Forense de las Fallas P0:

1. **SEC-01: Exposición de Clave Privada de Cuenta de Servicio (\`serviceAccountKey.json\`)**:
   - *Ubicación*: \`C:\\Users\\Jose\\Desktop\\Proyectos\\MedicaCiudad\\serviceAccountKey.json\` en la raíz del proyecto.
   - *Parámetros Comprometidos*:
     - \`client_email\`: \`firebase-adminsdk-fbsvc@mediswift-hospital.iam.gserviceaccount.com\`
     - \`private_key_id\`: \`83b7f974de82bd41ac612e72823e386750096eef\`
     - \`private_key\`: Clave RSA íntegra de 2048 bits (\`-----BEGIN PRIVATE KEY-----\\n...\`).
   - *Impacto*: Cualquier actor con acceso al repositorio o directorio local obtiene acceso como Administrador Total del proyecto Google Cloud, pudiendo eludir las reglas de Firestore, leer, modificar o borrar todos los datos clínicos y copias de seguridad sin dejar registros de auditoría en el cliente.
   - *Acción Inmediata*: Revocar la clave en Google Cloud IAM, eliminar el archivo del proyecto y registrarlo en \`.gitignore\`.

2. **SEC-02: Reglas de Seguridad de Firestore Totalmente Permisivas (\`firestore.rules\`)**:
   - *Código Actual*:
     \`\`\`firestore-security-rules
     rules_version = '2';
     service cloud.firestore {
       match /databases/{database}/documents {
         function isSignedIn() {
           return request.auth != null;
         }
         match /settings/{docId} { allow read, write: if isSignedIn(); }
         match /users/{userId} { allow read, write: if isSignedIn(); }
         match /patients/{patientId} { allow read, write: if isSignedIn(); }
         match /meds/{medId} { allow read, write: if isSignedIn(); }
         match /presence/{uid} { allow read, write: if isSignedIn(); }
         match /staff/{staffId} { allow read, write: if isSignedIn(); }
         match /chat_messages/{msgId} { allow read, write: if isSignedIn(); }
         match /announcements/{annId} { allow read, write: if isSignedIn(); }
         match /pharmacy_requests/{requestId} { allow read, write: if isSignedIn(); }
       }
     }
     \`\`\`
   - *Impacto*: El predicado \`isSignedIn()\` únicamente comprueba que la petición contenga un token de usuario autenticado. No valida roles (\`role\`), no valida si el usuario está activo (\`activo: true\`), ni aísla registros propios de registros ajenos. Un recepcionista o intendente puede modificar la nota médica de un cirujano, alterar el inventario de medicamentos controlados o borrar el expediente de cualquier paciente.

3. **SEC-03: Fuga Pública de Expedientes Clínicos Reales (\`public/ache-swift/index.html\`)**:
   - *Ubicación*: \`public/ache-swift/index.html\` (Línea 3985).
   - *Evidencia*:
     \`\`\`html
     <script type="application/json" id="recovered_hc_backup">{"version":1,"exportedAt":"2026-08-02T05:44:18.206...
     \`\`\`
   - *Impacto*: El archivo de 920 KB contiene historiales clínicos reales con nombres completos, fechas de nacimiento, números de póliza/siniestro de aseguradoras (Quálitas, Chubb), diagnósticos clínicos, sintomatología, toxicomanías y notas de evolución. Al residir en \`public/\`, Vite y Firebase Hosting sirven este archivo de forma estática en la raíz del dominio web (\`https://[dominio]/ache-swift/index.html\`), permitiendo su descarga pública sin ingresar credenciales.

---

### 4.2 Control de Acceso Basado en Roles (RBAC) y Riesgos de Escalada de Privilegios

#### 1. Inexistencia de Custom Claims en Firebase Auth:
Los tokens JWT emitidos por Firebase Authentication carecen de atributos de rol (\`request.auth.token.role\`). El rol reside como un campo de texto plano dentro del documento \`/users/{uid}\` en Firestore.

#### 2. Escalada de Privilegios por Frontend Exclusivo:
Las funciones de control de acceso (\`canAccessSection\`, \`canAccessTab\`, \`canPerform\`) se ejecutan únicamente en la memoria de JavaScript en el navegador (\`src/constants/permissions.ts\`). Dado que las reglas de Firestore permiten escritura irrestricta en \`/users/{userId}\`, cualquier usuario autenticado puede ejecutar desde la consola del navegador:
\`\`\`javascript
await setDoc(doc(db, "users", auth.currentUser.uid), { role: "administradora", activo: true }, { merge: true });
\`\`\`
Al recargar la página, el usuario adquiere control total del sistema.

#### 3. Auto-promoción Insegura por Fallback de Bootstrap:
En \`src/hooks/useAuth.ts\` (Líneas 124-128):
\`\`\`typescript
const isBootstrapAccount = !BOOTSTRAP_EMAIL || email === BOOTSTRAP_EMAIL;
if (isBootstrapAccount) {
  return createProfile(firebaseUser, 'administradora', 'Administradora del sistema');
}
\`\`\`
Si la variable de entorno \`VITE_BOOTSTRAP_ADMIN_EMAIL\` no está configurada o se encuentra vacía, \`!BOOTSTRAP_EMAIL\` evalúa a \`true\`, convirtiendo a cualquier nuevo usuario registrado en Administradora.

#### 4. Modo Demostración con Permisos Destructivos:
El inicio de sesión de demo (\`demo@mediswift.com\`) asigna en cliente el rol de \`administradora\`. Dado que Firestore no diferencia entre entornos demo y producción, las operaciones ejecutadas en modo demo modifican la base de datos real.

#### 5. Antipatrón de Creación y Borrado de Usuarios en Frontend (\`useUsers.ts\`):
- Para crear empleados sin cerrar la sesión activa, el cliente inicializa una segunda instancia de Firebase (\`initializeApp(..., "Secondary")\`) en el navegador.
- En la función de eliminación (\`deleteUser\`), el cliente ejecuta \`deleteDoc(doc(db, "users", uid))\`, pero la cuenta en Firebase Authentication **permanece activa e intacta**, permitiendo que un empleado despedido continúe generando tokens de sesión válidos.

---

### 4.3 Protección de Datos Médicos Sensibles (LFPDPPP, NOM-024 y Cifrado)

#### Matriz de Evaluación Frente a la LFPDPPP:

| Artículo Legal | Disposición Obligatoria | Estado Actual en MedicaCiudad | Dictamen de Cumplimiento |
| :--- | :--- | :--- | :--- |
| **Art. 3, Fracc. VI** | Los datos de salud son considerados **Datos Personales Sensibles**. | Datos clínicos almacenados en texto plano en Firestore y expuestos en HTML público. | **NO CUMPLE (Infracción Grave)** |
| **Art. 9** | Tratamiento requiere consentimiento expreso por escrito y medidas reforzadas. | Sin módulo de consentimiento informado digital ni cifrado en reposo a nivel aplicación. | **NO CUMPLE** |
| **Art. 19** | Establecimiento y mantenimiento de medidas de seguridad administrativas y técnicas. | Reglas de Firestore abiertas, clave privada expuesta, credenciales en scripts. | **NO CUMPLE** |
| **Art. 20** | Notificación obligatoria ante vulneraciones de seguridad. | Sin mecanismos de detección de intrusiones ni bitácoras inmutables. | **NO CUMPLE** |
| **Art. 21** | Deber de confidencialidad del personal autorizado. | Cualquier usuario autenticado puede descargar todos los chats y expedientes. | **NO CUMPLE** |

#### Fuga de Datos en Almacenamiento Local (\`AcheSwiftLauncher.tsx\`):
En \`src/components/clinical/AcheSwiftLauncher.tsx\` (Líneas 36-55), la aplicación transfiere registros completos de pacientes (nombre, edad, fecha de nacimiento, diagnósticos, signos vitales, póliza de aseguradora) serializándolos en \`localStorage.setItem("ache_swift_patient_payload", ...)\` y credenciales en \`localStorage.setItem("hc_firebase_config_v1", ...)\`.
- *Riesgo*: Almacenar información de salud protegida (PHI) en \`localStorage\` la expone a cualquier script de terceros o extensión del navegador, violando la LFPDPPP y la NOM-024.

---

### 4.4 Arquitectura de Base de Datos Firestore y Cuellos de Botella de Rendimiento

#### 1. Antipatrón de Documento Monolítico (\`/patients/{patientId}\`):
La estructura actual aglutina toda la información histórica del paciente en un único documento raíz:
\`\`\`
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
\`\`\`

- **Riesgos Técnicos**:
  - *Límite de 1 MiB de Firestore*: Los arrays acumulativos (\`eventosClinicos\`, \`cargos\`, \`receta\`) corren el riesgo de exceder el límite físico de 1 MB por documento en estancias hospitalarias prolongadas.
  - *Condiciones de Carrera (Race Conditions)*: Si una enfermera guarda signos vitales mientras un médico guarda una nota de evolución, ambas escrituras concurrentes compiten sobrescribiendo campos sin transacciones atómicas (\`runTransaction\`).
  - *Sobrecarga de Red*: Para listar los nombres en la sala de espera de urgencias, el cliente se ve obligado a descargar todo el historial médico de cada paciente.

#### 2. Consultas No Paginadas (\`onSnapshot\` Global):
- \`usePatients.ts:35\` suscribe un listener a toda la colección \`/patients\`. Al alcanzar miles de registros, cada inicio de sesión descarga la base de datos completa.
- \`useChat.ts:28\` descarga todos los mensajes históricos del hospital sin cláusula \`limit()\` y los filtra en memoria mediante JavaScript.
- \`useMedStock.ts:61\` descarga todo el catálogo de farmacia sin paginación ni filtros.

#### 3. Ausencia de \`firestore.indexes.json\` y Colecciones Huérfanas:
- Falta el archivo de índices compuestos para consultas combinadas (\`estado == "En Consulta"\` ordenado por \`fechaIngreso desc\`).
- La colección \`med_stock_movements\` (invocada en \`useMedStock.ts:91\`) no está declarada en \`firestore.rules\`, provocando que el registro de movimientos de farmacia falle silenciosamente con \`permission-denied\`.

---

### 4.5 Reglas de Seguridad Hardened Propuestas para Firestore

A continuación se presenta la propuesta integral de reglas de seguridad endurecidas con control estricto de roles (RBAC), verificación de estado de usuario activo y protección de documentos clínicos:

\`\`\`firestore-security-rules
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

    // --- 1. GESTIÓN SEGURA DE USUARIOS Y ROLES ---
    match /users/{userId} {
      allow read: if isUserActive() && (request.auth.uid == userId || isDirector());
      allow create, delete: if isAdmin();
      allow update: if isAdmin() || (
        isUserActive() && request.auth.uid == userId &&
        !request.resource.data.diff(resource.data).affectedKeys().hasAny(['role', 'activo', 'email', 'cedulaProfesional', 'canDeleteStaff'])
      );
    }

    // --- 2. PACIENTES Y EXPEDIENTE CLÍNICO ---
    match /patients/{patientId} {
      allow read: if isUserActive();
      allow create: if isUserActive() && (isReceptionStaff() || isClinicalStaff());
      allow update: if isUserActive() && (
        isAdmin() ||
        (isClinicalStaff() && !request.resource.data.diff(resource.data).affectedKeys().hasAny(['finanzas'])) ||
        (isInsuranceStaff() && !request.resource.data.diff(resource.data).affectedKeys().hasAny(['historiaClinicaNom004', 'notaMedica', 'signosVitales'])) ||
        (isReceptionStaff() && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['estado', 'prioridad', 'horaRecepcion', 'aseguradora', 'poliza', 'siniestro', 'updatedAt', 'lastModifiedBy', 'lastModifiedUid', 'lastModifiedRole', 'lastModifiedAt']))
      );
      allow delete: if isAdmin();

      // Subcolección de Notas Clínicas
      match /clinical_notes/{noteId} {
        allow read: if isUserActive() && (isClinicalStaff() || isInsuranceStaff());
        allow create: if isMedicalStaff();
        allow update: if isMedicalStaff() && resource.data.authorUid == request.auth.uid && resource.data.signed != true;
        allow delete: if false; // Inmutable
      }

      // Subcolección de Signos Vitales
      match /vital_signs/{vitalId} {
        allow read: if isUserActive();
        allow create: if isClinicalStaff();
        allow update, delete: if false; // Inmutable
      }
    }

    // --- 3. FARMACIA, INVENTARIO Y MOVIMIENTOS ---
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

    // --- 4. CHAT PRIVADO AISLADO ---
    match /chat_messages/{msgId} {
      allow read: if isUserActive() && (
        resource.data.fromUid == request.auth.uid ||
        resource.data.toUid == request.auth.uid ||
        isAdmin()
      );
      allow create: if isUserActive() && request.resource.data.fromUid == request.auth.uid;
      allow update: if isUserActive() && resource.data.toUid == request.auth.uid &&
        request.resource.data.diff(resource.data).affectedKeys().hasOnly(['read', 'readAt']);
      allow delete: if isAdmin() || (resource.data.fromUid == request.auth.uid);
    }

    // --- 5. AUDITORÍA INMUTABLE (NOM-024 / NOM-004) ---
    match /audit_logs/{logId} {
      allow read: if isAdmin() || isDirector();
      allow create: if isUserActive() && request.resource.data.uid == request.auth.uid;
      allow update, delete: if false; // Estrictamente append-only
    }

    // --- 6. CONFIGURACIÓN, PERSONAL Y COMUNICADOS ---
    match /staff/{staffId} {
      allow read: if isUserActive();
      allow write: if isAdmin() || isDirector();
    }

    match /settings/{docId} {
      allow read: if isUserActive();
      allow write: if isAdmin();
    }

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
\`\`\`
`;
