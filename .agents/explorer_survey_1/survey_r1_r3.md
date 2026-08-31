# Reporte de Investigación Técnica y Arquitectura: R1 y R3
**Proyecto:** MediSwift & AcheSwift Integration  
**Autor:** Explorer 1  
**Fecha:** 2026-08-31  
**Alcance:**  
- **R1:** Flujo de Autenticación, Administración y Creación de Usuarios (Auto-bootstrap admin, Gestión de usuarios en Firestore/Auth, Persistencia local, Sincronización en tiempo real con AcheSwift).
- **R3:** Reorganización de Módulos Clínicos y Solicitudes (Reposicionamiento de Consentimiento Informado como 2da opción dentro de Solicitudes, Purificación de la Vista Clínica del Paciente para conservar exclusivamente componentes médicos).

---

## 1. Resumen Ejecutivo

Este informe detalla el análisis exhaustivo del código fuente de **MediSwift** (`c:\Users\Jose\Desktop\Proyectos\MedicaCiudad`) y **AcheSwift** (`c:\Users\Jose\OneDrive\Desktop\ache-swift`), identificando el estado actual, las dependencias críticas y la arquitectura exacta para la implementación de los requerimientos **R1** y **R3**.

### Hallazgos Clave
1. **R1 (Autenticación y Administración de Usuarios):**
   - El sistema cuenta con soporte de persistencia local permanente con `browserLocalPersistence` en Firebase Auth y almacenamiento espejo en `localStorage` y `sessionStorage`.
   - El mecanismo de **Auto-Bootstrap** de la cuenta administradora (`admin` / `admin@mediswift.com`) está implementado en `useAuth.ts`, interceptando errores de inicio de sesión (`auth/user-not-found`, `auth/invalid-credential`) para crear inmediatamente el usuario en Auth y registrar su documento en `/users/{uid}` con rol `administradora`. Las reglas de seguridad de Firestore (`firestore.rules`) ya contemplan `allow create: if isSignedIn() && (request.auth.uid == uid || isAdmin());`.
   - La creación de personal en `useUsers.ts` utiliza una instancia secundaria aislada de Firebase App (`Secondary-${Date.now()}`), lo que previene que la sesión del administrador activo sea cerrada al registrar nuevos empleados.
   - La activación/desactivación opera mediante el campo `activo: boolean`. Al desactivar un usuario, `useAuth.ts` y las reglas de Firestore bloquean de inmediato el acceso y revocan permisos en todas las colecciones.
   - La sincronización cruzada entre MediSwift y AcheSwift funciona mediante un canal dual: `BroadcastChannel('mediswift_auth_sync')` y eventos de almacenamiento `storage` (`mediswift_auth_event`, `mediswift_auth_user`), inyectando automáticamente la identidad del médico tratante (`med_nombre`, `med_cedula`, `med_caracter`) en los valores por defecto de AcheSwift (`hc_nom004_defaults`).

2. **R3 (Reorganización de Módulos Clínicos y Solicitudes):**
   - Actualmente, la vista clínica del paciente en Urgencias (`UrgenciasWorkspace.tsx` y `HisModuleNav.tsx`) contiene pestañas administrativas y de cobranza (`finanzas` e `informe`), lo que contamina el flujo médico.
   - El componente de **Consentimiento Informado** (`ConsentimientoTab.tsx`) se encuentra implementado con cumplimiento estricto de la NOM-004-SSA3-2012 Numeral 10.1 y 6 plantillas oficiales, pero actualmente está ubicado como una pestaña de primer nivel en `MODULOS_HIS`.
   - La solución arquitectónica óptima consiste en:
     1. Integrar el Consentimiento Informado dentro de `SolicitudesTab.tsx`, estableciendo un selector de submódulos donde la **Opción 2 sea estrictamente Consentimiento Informado** (1: Órdenes Diagnósticas de Lab e Imagen, 2: Consentimiento Informado NOM-004 10.1, 3: Interconsulta Médica Especializada NOM-004 6.3).
     2. Retirar `finanzas` e `informe` del menú lateral de la vista clínica del paciente, consolidándolos exclusivamente en el módulo superior **Seguros y Finanzas** (`SegurosHub.tsx`), garantizando que la vista clínica del paciente contenga únicamente componentes médicos puros: Signos Vitales, Historia Clínica / Notas Médicas, Solicitudes (con Consentimiento integrado), Receta Médica y Resumen NOM-004.

---

## 2. Investigación Detallada — R1: Autenticación, Administración y Creación de Usuarios

### 2.1. Arquitectura de Autenticación y Persistencia de Sesión
- **Archivos fuente:**
  - `src/lib/firebase.ts` (Líneas 1-28)
  - `src/hooks/useAuth.ts` (Líneas 1-373)
  - `src/constants/institution.ts` (Líneas 1-81)
  - `ache-swift/session-profile.js` (Líneas 1-598)
  - `ache-swift/index.html` (Líneas 15671-15792)

#### Mecanismo de Identificación Institucional
- Los usuarios no requieren ingresar correos electrónicos ni dominios en la pantalla de login (`LoginScreen.tsx`).
- `usernameToInstitutionalEmail(identifier)` convierte identificadores simples (`dr.sanchez`, `recepcion1`, `admin`) a `usuario@mediswift.com`.
- `isInstitutionalEmail()` y `validateUsername()` validan que no se utilicen correos externos no autorizados.

#### Persistencia Local de Sesión
- `setPersistence(auth, browserLocalPersistence)` asegura que la sesión de Firebase Auth no caduque al recargar la pestaña o reiniciar el navegador.
- `persistSharedSession(profile)` (`useAuth.ts:48-83`) escribe en `localStorage` y `sessionStorage`:
  ```json
  {
    "uid": "...",
    "username": "dr.sanchez",
    "nombre": "Dr. Roberto Sánchez",
    "role": "medico",
    "email": "dr.sanchez@mediswift.com",
    "cedula": "12345678",
    "especialidad": "Cirugía General",
    "timestamp": 1725091200000
  }
  ```
  junto con las claves de estado `hc_staff_authenticated: 'true'` y `mediswift_last_activity`.

### 2.2. Mecanismo de Auto-Bootstrap para el Administrador
- **Ubicación:** `src/hooks/useAuth.ts:251-305` y `src/hooks/useAuth.ts:107-159`
- **Flujo de Bootstrap:**
  1. Al intentar iniciar sesión con `admin` o `admin@mediswift.com`, la variable `isBootstrap` se evalúa como `true`.
  2. Si la base de datos de Firebase Auth es nueva o no tiene creada la cuenta de administrador, `signInWithEmailAndPassword` genera un error con código `auth/user-not-found` o `auth/invalid-credential`.
  3. El bloque `catch` detecta `isBootstrap && (code === 'auth/user-not-found' || code === 'auth/invalid-credential')` y ejecuta inmediatamente `createUserWithEmailAndPassword(auth, targetEmail, password)`.
  4. Una vez creado el usuario en Firebase Auth, `loadOrCreateProfile` invoca `createProfile(firebaseUser, 'administradora', 'Administrador del sistema')`.
  5. Se escribe el documento `/users/{uid}` en Firestore:
     ```typescript
     {
       uid: firebaseUser.uid,
       email: "admin@mediswift.com",
       username: "admin",
       nombre: "Administrador del sistema",
       role: "administradora",
       activo: true,
       isDemoAccount: false,
       createdAt: new Date().toISOString(),
       updatedAt: serverTimestamp()
     }
     ```
  6. **Cumplimiento de Reglas Firestore (`firestore.rules:38-47`):**
     ```firestore
     match /users/{uid} {
       allow read: if isSignedIn();
       allow create: if isSignedIn() && (request.auth.uid == uid || isAdmin());
       allow update: if isAdmin() || (isSignedIn() && request.auth.uid == uid && ...);
       allow delete: if isAdmin();
     }
     ```
     Dado que `request.auth.uid == uid`, la regla permite la creación sin fricción y sin requerir scripts externos de seed.

### 2.3. Módulo de Administración de Usuarios (CRUD y Control de Acceso)
- **Archivos fuente:**
  - `src/views/UsersAdminView.tsx` (Líneas 1-509)
  - `src/hooks/useUsers.ts` (Líneas 1-141)
  - `src/components/EditUserModal.tsx` (Líneas 1-221)
  - `src/constants/permissions.ts` (Líneas 1-233)

#### 1. Creación de Usuarios mediante Instancia Secundaria
- En aplicaciones web de Firebase, ejecutar `createUserWithEmailAndPassword` sobre la instancia principal de Auth reemplaza inmediatamente la sesión activa.
- Para evitar que la sesión de la administradora se cierre al crear un empleado, `useUsers.ts:79-120` inicializa una aplicación secundaria efímera:
  ```typescript
  const secondary = initializeApp(firebaseConfig, `Secondary-${Date.now()}`);
  const secondaryAuth = getAuth(secondary);
  const cred = await createUserWithEmailAndPassword(secondaryAuth, email, data.password);
  const uid = cred.user.uid;
  await deleteApp(secondary);
  ```
- Posteriormente, usando la instancia principal `db` (que conserva el token de administrador), se ejecuta `setDoc(doc(db, 'users', uid), ...)` con todos los atributos de perfil.
- Se valida la cédula profesional obligatoria para roles médicos (`medico`, `cirujano`, `especialista`, `enfermeria`).

#### 2. Edición y Asignación de Roles
- `editUserProfile(uid, data)` actualiza el documento `/users/{uid}` en Firestore.
- Permite modificar nombre, rol, especialidad, cédula, teléfono, departamento y permisos delegados (`canDeleteStaff`, `canDeletePatient`).

#### 3. Activación y Desactivación de Cuentas
- En `EditUserModal.tsx`, la casilla `activo` conmuta el estado de la cuenta.
- En `useAuth.ts:114-117`:
  ```typescript
  if (snap.exists()) {
    const data = snap.data() as UserProfile;
    if (data.activo === false) return null;
  }
  ```
  Si `activo === false`, `loadOrCreateProfile` retorna `null`, provocando el cierre inmediato de sesión (`await signOut(auth)`) y mostrando el mensaje: *"Su cuenta no tiene rol asignado o ha sido desactivada."*
- En `firestore.rules:17-21`, `isActiveUser()` evalúa `userData().activo == true`. Un usuario inactivo pierde automáticamente el permiso de lectura y escritura en cualquier colección del hospital.

### 2.4. Sincronización de Sesión en Tiempo Real con AcheSwift
- **Mecanismo Dual de Sincronización:**
  1. **BroadcastChannel (`mediswift_auth_sync`):**
     - Al iniciar sesión en MediSwift, se emite `{ type: 'LOGIN', data: sessionData }`.
     - Al cerrar sesión, se emite `{ type: 'LOGOUT' }`.
  2. **Storage Events de LocalStorage:**
     - `useAuth.ts` escribe `mediswift_auth_user` y `mediswift_auth_event`.
     - AcheSwift (`ache-swift/index.html:15770-15792`) escucha eventos `storage` y mensajes de `BroadcastChannel`.
- **Acciones en AcheSwift ante Eventos de MediSwift:**
  - `LOGIN`: `verificarAutenticacionInicial()` lee `mediswift_auth_user`, omite la pantalla de bloqueo por PIN y actualiza `hc_nom004_defaults` con el nombre, cédula y especialidad del médico.
  - `LOGOUT`: `bloquearSesionHospital()` bloquea la interfaz de AcheSwift y limpia las cargas útiles temporales del paciente.

---

## 3. Investigación Detallada — R3: Reorganización de Módulos Clínicos y Solicitudes

### 3.1. Estructura de Navegación Actual en MediSwift
- **Archivos fuente:**
  - `src/constants/navigation.ts` (Líneas 1-43)
  - `src/constants/catalogs.ts` (Líneas 147-181)
  - `src/components/layout/HisModuleNav.tsx` (Líneas 1-149)
  - `src/components/layout/UrgenciasWorkspace.tsx` (Líneas 1-319)

#### Menú Superior (`APP_SECTIONS` y `PRIMARY_NAV`):
- `inicio`: Tablero de control general, censo de camas, anuncios y alertas.
- `urgencias`: Espacio de trabajo clínico para atención de pacientes.
- `pacientes`: Catálogo general de pacientes y búsqueda histórica.
- `farmacia`: Gestión de inventario de medicamentos y surtido de recetas.
- `aseguradoras`: Actualmente nombrado "Seguros" (a ser renombrado como "Seguros y Finanzas" en R4).
- Menú secundario de usuario: `comunicacion`, `reportes`, `usuarios`, `apariencia`, `configuracion`.

#### Menú Lateral en Vista Clínica del Paciente (`MODULOS_HIS`):
Actualmente, `MODULOS_HIS` en `src/constants/catalogs.ts` contiene 7 pestañas divididas en 3 grupos:
```typescript
export const MODULOS_HIS = [
  { id: 'signos', label: 'Signos vitales', iconKey: 'signos', group: 'clinica' },
  { id: 'nota', label: 'Historia clínica', iconKey: 'nota', group: 'clinica' },
  { id: 'solicitudes', label: 'Solicitudes', iconKey: 'solicitudes', group: 'clinica' },
  { id: 'receta', label: 'Receta', iconKey: 'receta', group: 'clinica' },
  { id: 'consentimiento', label: 'Consentimiento 10.1', iconKey: 'consentimiento', group: 'clinica' },
  { id: 'finanzas', label: 'Cobranza', iconKey: 'finanzas', group: 'cobranza' },
  { id: 'informe', label: 'Informe aseguradora', iconKey: 'informe', group: 'seguros' },
];
```

### 3.2. Diagnóstico del Estado Actual y Problemas Detectados
1. **Contaminación Administrativa en la Vista Clínica:**
   - La presencia de `finanzas` (Cobranza) e `informe` (Informe aseguradora) dentro del menú lateral del paciente en Urgencias confunde la labor médica con trámites administrativos y económicos.
   - El requerimiento R3 exige explícitamente: *"En la vista clínica del paciente, mantener exclusivamente los componentes médicos."*
2. **Dispersión del Consentimiento Informado:**
   - `ConsentimientoTab` está aislado como una pestaña independiente de nivel superior, cuando normativamente y operativamente forma parte de las **Solicitudes Clínicas**.
   - El requerimiento R3 exige: *"Reubicar los formatos de consentimiento informado para que se encuentren dentro de la sección Solicitudes, posicionándolo como la segunda opción en el selector."*

### 3.3. Análisis del Componente de Consentimiento Informado (`ConsentimientoTab.tsx`)
- **Capacidades Existentes:**
  - Cumplimiento estricto del Numeral 10.1 de la NOM-004-SSA3-2012.
  - Galería de **6 Plantillas Oficiales** preconfiguradas (`CONSENT_TEMPLATES` en `src/constants/consentTemplates.ts`):
    1. `consent_proc`: Procedimientos Diagnósticos e Invasivos Generales.
    2. `consent_cirugia`: Intervención Quirúrgica / Cirugía Mayor y Menor.
    3. `consent_anestesia`: Procedimiento Anestésico y Sedación.
    4. `consent_transfusion`: Transfusión de Sangre y Hemoderivados.
    5. `consent_hosp`: Ingreso a Hospitalización y Tratamiento Clínico.
    6. `consent_egreso_voluntario`: Egreso Voluntario y Rechazo de Tratamiento Médico.
  - Captura y firma digital: validación de firmas de paciente/tutor y médico tratante con cédula profesional.
  - Estados: Borrador (editable) y Cerrada (inmutable según NOM-004).
  - Impresión y visualizador de PDF con membrete institucional mediante `openClinicalPrintWindow`.
  - Histórico de consentimientos registrados por folio de paciente.

### 3.4. Diseño Arquitectónico para la Reorganización de `SolicitudesTab.tsx`

`SolicitudesTab.tsx` debe estructurarse con un selector de submódulos/pestañas internas en la parte superior:

```
+-----------------------------------------------------------------------------------+
| SOLICITUDES CLÍNICAS                                                              |
| [ 1. Órdenes Diagnósticas (Lab/Imagen) ] [ ⭐ 2. Consentimiento Informado (10.1) ] [ 3. Interconsulta Especializada ] |
+-----------------------------------------------------------------------------------+
```

#### Detalle de las 3 Opciones en el Selector de Solicitudes:

1. **Opción 1: Órdenes Diagnósticas (Laboratorio e Imagenología)**
   - Gatillos de Órdenes de Emergencia 1-Click (`EMERGENCY_ORDER_BUNDLES`).
   - Catálogo y selección de Laboratorio (`ESTUDIOS_LAB`).
   - Catálogo y selección de Imagenología y Radiología (`ESTUDIOS_IMAGEN`).
   - Notas e indicaciones clínicas.
   - Sincronización automática de cargos con el motor de cobranza (`syncPatientFinanzas`).
   - Impresión individual o consolidada de órdenes diagnósticas.

2. **Opción 2: Consentimiento Informado (NOM-004 Numeral 10.1)** ⭐ *(2da opción obligatoria)*
   - Integración completa del componente `ConsentimientoTab`:
     - Galería de las 6 plantillas oficiales de Médica de la Ciudad.
     - Formulario estructurado para acto autorizado, objetivos, riesgos, alternativas, plan de contingencias, testigos y firmantes.
     - Botones para "Guardar borrador", "Cerrar y firmar (10.1)" e "Imprimir / Abrir en nueva ventana".
     - Lista histórica de consentimientos emitidos para el paciente con visualización de estado (Borrador / Cerrado) e impresión directa.

3. **Opción 3: Interconsulta Médica Especializada (NOM-004 Cláusula 6.3)**
   - Selector dinámico de especialidades médicas (`ESPECIALIDADES_CATALOGO_COMPLETO`).
   - Carácter/prioridad de atención (Urgente / Código Rojo, Prioritaria, Ordinaria).
   - Inserción automática de resumen clínico y signos vitales actuales.
   - Generación e impresión de la Solicitud de Interconsulta Médica con membrete oficial.

### 3.5. Purificación de la Vista Clínica del Paciente

#### Pestañas que Permanecen en `MODULOS_HIS` (Componentes Médicos Exclusivos):
1. `signos`: Signos vitales, somatometría, curvas y escalas clínicas (Glasgow).
2. `nota`: Historia clínica oficial (AcheSwift Adulto / Pediátrico / Recién Nacido, notas de evolución SOAP, valoración, nota quirúrgica, nota de egreso).
3. `solicitudes`: Solicitudes clínicas (con Consentimiento Informado como 2da opción).
4. `receta`: Prescripción farmacológica y solicitud a farmacia con validación de inventario.
5. `nom004`: Resumen y auditoría de cumplimiento normativo del expediente clínico.

#### Pestañas Reubicadas Fuera de la Vista Clínica:
- `finanzas`: Reubicada exclusivamente dentro del módulo superior **Seguros y Finanzas** (`SegurosHub.tsx`).
- `informe`: Reubicada exclusivamente dentro del módulo superior **Seguros y Finanzas** (`SegurosHub.tsx`).
- `consentimiento` (como pestaña de nivel 1): Reemplazada por su integración en la Opción 2 de `solicitudes`.
- Compatibilidad hacia atrás: En `normalizeClinicalTab()`, cualquier llamada o enlace a `'consentimiento'` se normaliza a `'solicitudes'`, configurando la subpestaña activa en `consentimiento`.

---

## 4. Plan de Modificaciones de Código para Implementación

A continuación se detalla la matriz de cambios necesarios en el código fuente para llevar a cabo la integración:

| Archivo | Sección | Cambio Propuesto |
|---|---|---|
| `src/constants/catalogs.ts` | `MODULOS_HIS` | Retirar `finanzas`, `informe` y `consentimiento` del array de nivel 1. Dejar únicamente `signos`, `nota`, `solicitudes`, `receta` y `nom004`. Ajustar `HIS_MODULE_GROUPS` para enfocarlo al expediente médico. |
| `src/constants/permissions.ts` | `ROLE_CONFIG`, `normalizeClinicalTab` | Ajustar mapeo de pestañas por rol. `normalizeClinicalTab('consentimiento')` devuelve `'solicitudes'`. Limpiar referencias a finanzas/informe en la vista de urgencias. |
| `src/constants/clinicalWorkflow.ts` | `FOLLOW_UP_ACTIONS` | Actualizar la acción `consentimiento` para apuntar a `tab: 'solicitudes'`, con subtab `'consentimiento'`. |
| `src/components/SolicitudesTab.tsx` | Selector principal | Incorporar selector de 3 submódulos: `[ 'estudios', 'consentimiento', 'interconsulta' ]`. Renderizar `ConsentimientoTab` como la 2da opción. |
| `src/components/layout/UrgenciasWorkspace.tsx` | Render de pestañas | Eliminar el renderizado de `FinanzasTab` e `InformeAseguradoraTab` dentro de la vista clínica del paciente. |
| `src/components/layout/HisModuleNav.tsx` | Menú lateral | Renderizar exclusivamente las pestañas médicas autorizadas. |
| `src/components/SegurosHub.tsx` | Módulo Seguros y Finanzas | Consolidar la gestión de finanzas, cobranza e informe de aseguradoras para el paciente seleccionado. |
| `src/hooks/useAppNavigation.ts` | Navegación | Asegurar que la selección de subpestañas dentro de solicitudes funcione de manera reactiva ante eventos externos. |

---

## 5. Evaluación de Riesgos y Plan de Verificación

### Riesgos Identificados
1. **Pérdida de acceso a Consentimientos previos:**  
   *Mitigación:* La colección en Firestore (`patients/{patientId}/consentimientos`) y los eventos clínicos (`eventosClinicos`) se mantienen idénticos. La reubicación es puramente a nivel de interfaz de usuario y navegación.
2. **Desincronización de Cargos Automáticos al modificar Solicitudes:**  
   *Mitigación:* `SolicitudesTab` ya invoca `syncPatientFinanzas` al guardar estudios y consentimientos. Se mantendrá intacta la llamada a `syncPatientFinanzas` en las 3 opciones.
3. **Bloqueo de Admin en bases de datos vacías:**  
   *Mitigación:* El mecanismo de auto-bootstrap con captura de `auth/user-not-found` y `auth/invalid-credential` está verificado y cuenta con cobertura de reglas en `firestore.rules`.

### Métodos de Verificación
1. **Compilación estricta:**  
   Ejecutar `npm run build` en MediSwift (`c:\Users\Jose\Desktop\Proyectos\MedicaCiudad`) comprobando que no existan errores de TypeScript (`tsc -b`) ni de empaquetado Vite.
2. **Prueba de Navegación y Selector de Solicitudes:**  
   - Abrir un paciente en Urgencias.
   - Navegar a la pestaña **Solicitudes**.
   - Verificar que el selector muestre:
     - 1. Órdenes Diagnósticas (Lab / Rayos X)
     - 2. Consentimiento Informado (NOM-004 10.1) ⭐
     - 3. Interconsulta Médica Especializada
   - Verificar que al seleccionar la Opción 2 se despliegue la galería de las 6 plantillas de consentimiento y el formulario de firma.
3. **Prueba de Vista Clínica Limpia:**  
   - Verificar que el menú lateral del paciente en Urgencias contenga únicamente módulos médicos (`Signos`, `Historia clínica`, `Solicitudes`, `Receta`, `NOM-004`), sin rastro de `Cobranza` ni `Informe aseguradora`.
   - Verificar que `Cobranza` e `Informe aseguradora` operen correctamente dentro de la sección superior **Seguros y Finanzas**.
4. **Prueba de Autenticación y Administración de Usuarios:**  
   - Verificar inicio de sesión de administrador.
   - Crear un nuevo usuario en el panel de usuarios (ej. `dr.prueba`) y validar que no se cierre la sesión de la administradora.
   - Desactivar un usuario y verificar que se bloquee su acceso.
   - Verificar la sincronización de sesión en tiempo real entre MediSwift y las ventanas de AcheSwift.
