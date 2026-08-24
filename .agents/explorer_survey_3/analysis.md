# REPORTE DE ANÁLISIS TÉCNICO Y MATRIZ DE VERIFICACIÓN DE REGRESIÓN: MÓDULOS CLÍNICOS, FLUJOS DE DATOS Y EJECUCIÓN DEL PLAN A
## Sistema de Información Hospitalaria MedicaCiudad (MediSwift Hospital)

**Fecha de Elaboración:** 23 de Agosto de 2026  
**Investigador:** Explorer Survey 3 (Arquitectura Clínica, Flujos de Datos y Aseguramiento de Calidad)  
**Objetivo:** Análisis exhaustivo de los módulos clínicos, modelo de datos de pacientes, sincronización en tiempo real con Firestore, persistencia de sesión, optimización de empaquetado (code-splitting) y definición formal de la matriz de pruebas E2E / Checkpoints de Cero Pérdida de Datos para la ejecución del Plan A.

---

## ÍNDICE DEL INFORME

1. [Resumen Ejecutivo de Hallazgos](#1-resumen-ejecutivo-de-hallazgos)
2. [Auditoría Detallada de Módulos y Pestañas Clínicas](#2-auditoría-detallada-de-módulos-y-pestañas-clínicas)
   - 2.1 `SignosVitalesTab`: Triage, Hemodinamia, Glasgow y EVA
   - 2.2 `NotaMedicaTab` & `HistoriaClinicaSuite`: NOM-004, CIE-10, Modales SOAP y Auditoría
   - 2.3 `SolicitudesTab`: Laboratorio, Imagenología e Interconsultas
   - 2.4 `RecetaTab`: Farmacovigilancia, Alergias y Solicitudes de Farmacia
   - 2.5 `Nom004Tab`: Expediente Digital y Exportadores Hospitalarios
   - 2.6 `FinanzasTab`: Autorizaciones, Tarifario, Cargos, Abonos y Saldos
   - 2.7 `InformeAseguradoraTab` & `SegurosHub`: Llenado de Siniestros y Catálogo de Formatos
   - 2.8 Módulo Farmacia: `PharmacyView`, Inventario, Lotes, Caducidades y Despacho
   - 2.9 Módulo Reportes y BI: `ReportsView`, Cockpit Ejecutivo y Filtros Cruzados
3. [Modelo de Datos de Pacientes, Listeners Firestore y Almacenamiento Local](#3-modelo-de-datos-de-pacientes-listeners-firestore-y-almacenamiento-local)
   - 3.1 Esquema de Documento `/patients/{patientId}` y Tipado TypeScript
   - 3.2 Listeners en Tiempo Real (`onSnapshot`) y Gestión de Estado Optimista
   - 3.3 Bloqueo de Secciones (`useSectionLock`) y Ciclo de Edición
   - 3.4 Interacción con LocalStorage, SessionStorage y Web Apps Externas (Ache-Swift)
4. [Autenticación, Sesiones y Seguridad de Acceso](#4-autenticación-sesiones-y-seguridad-de-acceso)
   - 4.1 Ciclo de Autenticación Firebase Auth y Sincronización `/users/{uid}`
   - 4.2 Matriz de Roles (RBAC) y Modos de Demostración / Role Preview
   - 4.3 Gestión de Inactividad, Timeouts y Canales Broadcast
5. [Análisis de Dependencias Pesadas y Estrategia de Code-Splitting para Plan A](#5-análisis-de-dependencias-pesadas-y-estrategia-de-code-splitting-para-plan-a)
   - 5.1 Inventario de Módulos Pesados (`pdf-lib`, `xlsx`, `docx`, `pizzip`)
   - 5.2 Plan de Carga Dinámica (`import()`, `React.lazy`, `Suspense`)
6. [Matriz Integral de Pruebas de Regresión y Flujos E2E](#6-matriz-integral-de-pruebas-de-regresión-y-flujos-e2e)
   - 6.1 Matriz de Cobertura por Módulo y Caso de Prueba
   - 6.2 Protocolos de Validación Manual y Automatizable
7. [Puntos de Control Críticos (Checkpoints) para Cero Pérdida de Datos](#7-puntos-de-control-críticos-checkpoints-para-cero-pérdida-de-datos)

---

## 1. Resumen Ejecutivo de Hallazgos

La inspección técnica exhaustiva de los módulos clínicos, flujos de datos y servicios de apoyo en MedicaCiudad revela una plataforma clínica altamente especializada, estructurada conforme a la normativa mexicana (NOM-004-SSA3-2012 y NOM-024-SSA3-2012), con motores algorítmicos integrados para somatometría, alertas hemodinámicas, farmacovigilancia por detección de alergias y autollenado de informes aseguradores.

### Hallazgos Clave de la Investigación:
1. **Acoplamiento Monolítico en `App.tsx` (1,091 LOC)**:
   - Centraliza 12 suscripciones `onSnapshot` globales simultáneas, 19 estados locales y 11 modales incrustados directamente en el cuerpo del componente principal.
   - El enrutamiento se gestiona como estado en memoria (`activeSection`, `activeTab`), lo que provoca que cualquier cambio de estado en un módulo secundario re-evalúe los módulos clínicos activos.
2. **Carga Eager de Librerías Documentales**:
   - `pdf-lib` (420 kB), `xlsx` (421 kB) y `docx/pizzip` (80 kB) se importan síncronamente en componentes clave (`PdfExportService`, `pharmacyImport`, `historiaClinicaDocx`, `qualitasFill`, `chubbFill`, `informeFill`), inflando el bundle principal a **1.28 MB** (superando el límite de 1.2 MB de Vite).
3. **Módulos Clínicos Robustos con Alta Densidad de Lógica**:
   - `SignosVitalesTab` y `ClinicalEngine.somatometry` calculan Presión Arterial Media (PAM) y semaforizan el Índice de Choque (>0.9 = alerta), satO2, glucemia y temperatura.
   - `HistoriaClinicaSuite` integra 11 secciones NOM-004, auditoría de completitud en tiempo real con ponderación porcentual, cálculo en vivo de IMC con clasificación OMS, inserción de negaciones inteligentes, catálogo CIE-10 y autoguardado debounced de 1500 ms en Firestore y `localStorage`.
   - `RecetaTab` implementa detección heurística en tiempo real de reacciones cruzadas frente a alergias registradas (penicilinas, sulfas, AINEs).
   - `FinanzasTab` calcula en tiempo real balance autorizado, total de cargos desde tarifario y abonos registrados.
   - `InformeAseguradoraTab` ejecuta mapeo directo de 42 campos PDF sobre plantillas oficiales de Quálitas y Chubb.
4. **Garantía de Cero Pérdida de Datos**:
   - La refactorización modular del Plan A no debe modificar los esquemas de Firestore ni alterar las firmas de las funciones de exportación o mutación de pacientes. Se definen 8 Checkpoints Mandatorios de Integridad.

---

## 2. Auditoría Detallada de Módulos y Pestañas Clínicas

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                         ARQUITECTURA DE PESTAÑAS CLÍNICAS (URGENCIAS / EMR)                      │
├───────────────────┬──────────────────────────────────┬───────────────────┬───────────────────────┤
│ Pestaña           │ Componente Implementador         │ Modelo / Tipo     │ Servicios & Utilerías │
├───────────────────┼──────────────────────────────────┼───────────────────┼───────────────────────┤
│ 1. Signos         │ `src/components/SignosVitalesTab`│ `SignosVitales`   │ `somatometry`, `print`│
│ 2. Nota Médica    │ `HistoriaClinicaSuite`           │ `NotaMedicaNom004`│ `ClinicalEngine`, CIE │
│ 3. Solicitudes    │ `src/components/SolicitudesTab`  │ `Solicitudes`     │ `catalogs`, `print`   │
│ 4. Receta         │ `src/components/RecetaTab`       │ `RecetaItem[]`    │ `useMedStock`, Alert  │
│ 5. NOM-004        │ `src/components/Nom004Tab`       │ `NotaMedicaNom004`│ `PdfExport`, `docx`   │
│ 6. Finanzas       │ `src/components/FinanzasTab`     │ `Finanzas`        │ `useServicePrices`    │
│ 7. Informe Asegu. │ `src/components/InformeAsegurador│ `Patient` (PDF)   │ `qualitasFill`, `chubb`│
└───────────────────┴──────────────────────────────────┴───────────────────┴───────────────────────┘
```

### 2.1 `SignosVitalesTab` (Somatometría, Triage y Hemodinamia)
- **Ubicación**: `src/components/SignosVitalesTab.tsx` (406 LOC).
- **Entradas / Props**: `patient: Patient`, `onSave: (patient: Partial<Patient> & { id: string }) => void`, `theme: Theme`, `readOnly?: boolean`, `profile?: UserProfile | null`.
- **Estado Local**:
  - `signos: SignosVitales` (`ta`, `fc`, `fr`, `temp`, `glucosa`, `satO2`, `notasTriage`).
  - Escala Glasgow: `gcsEye` (1-4), `gcsVerbal` (1-5), `gcsMotor` (1-6).
  - Escala EVA: `evaDolor` (0-10).
- **Lógica Clínica y Cálculos Hemodinámicos**:
  - **Presión Arterial Media (PAM)**: Calculada en `clinicalCalculations` mediante $PAM = \frac{2 \times PAD + PAS}{3}$.
  - **Índice de Choque**: Calculado como $\frac{FC}{PAS}$. Si el valor excede **0.9**, se activa alerta visual (`text-red-500 animate-pulse ⚠️ ALERTA`).
  - **Semaforización Fisiológica**:
    - $SpO_2$: $\ge 95\%$ (Normal), $90-94\%$ (Hipoxemia leve), $<90\%$ (Hipoxemia severa).
    - Temperatura: $<35.5^\circ\text{C}$ (Hipotermia), $35.5-37.4^\circ\text{C}$ (Normotermia), $37.5-37.9^\circ\text{C}$ (Febrícula), $\ge 38.0^\circ\text{C}$ (Fiebre).
    - Glucosa: $<70\text{ mg/dL}$ (Hipoglucemia), $70-140$ (Normoglucemia), $141-200$ (Hiperglucemia leve), $>200$ (Hiperglucemia severa).
  - **Glasgow (GCS)**: Cálculo total (3-15) y estratificación (Trauma Leve $\ge 13$, Moderado 9-12, Severo $\le 8$). Inserción estructurada con botón en `notasTriage`.
  - **Escala Visual Análoga (EVA)**: Selector 0-10 con código de color e inserción automática en notas.
- **Acciones y Salidas**:
  - `handleSave`: Envía `onSave({ id: patient.id, signosVitales: signos })` y bloquea la sección con `lock.lock()`.
  - `printTriageSheet(patient, logoUrl, physician)`: Genera e imprime la hoja membretada de triage.

---

### 2.2 `NotaMedicaTab` & `HistoriaClinicaSuite` (Historia Clínica NOM-004, CIE-10 y Motor Clínico)
- **Ubicación**: `src/components/NotaMedicaTab.tsx` (28 LOC) y `src/components/clinical/HistoriaClinicaSuite.tsx` (1,087 LOC).
- **Estructura NOM-004**:
  - 11 secciones normativas: Motivo de consulta, Padecimiento actual, AHF, APNP, APP, Alergias, AGO (condicional a sexo femenino), Interrogatorio por aparatos y sistemas, Exploración física, Somatometría/IMC, Estudios auxiliares, Diagnóstico CIE-10, Pronóstico, Tratamiento/Plan.
  - Modos adaptativos: Adulto, Pediátrico y Recién Nacido (RN) con campos neonatales (Apgar, Silverman-Anderson, peso al nacer, edad gestacional, tipo de parto).
- **Integración con Servicios y Motores**:
  - `ClinicalEngine.audit.auditExpediente`: Evalúa en vivo el porcentaje de cumplimiento normativo (0-100%) y dictamina si el expediente está `Apto para firma legal`.
  - `ClinicalEngine.somatometry.calculateImc`: Calcula en tiempo real el IMC y clasifica según la OMS (Bajo peso, Normal, Sobrepeso, Obesidad I, II, III).
  - `Cie10Search`: Buscador interactivo de 14,000+ códigos del catálogo oficial CIE-10 con autocompletado en el diagnóstico.
  - `ClinicalEngine.summary.generateSoapSummary`: Síntesis clínica en prosa estructurada (Subjetivo, Objetivo, Análisis, Plan).
  - `ClinicalEngine.pdf.exportAndPreviewPdf`: Generación y previsualización de expediente clínico digital en PDF.
  - `downloadHistoriaClinicaDocx`: Llenado de la plantilla oficial de Word (.docx) preservando encabezados y membretes.
- **Autoguardado en Dos Niveles**:
  - Temporizador debounce de 1,500 ms que guarda el borrador local en `localStorage.getItem('mediswift_draft_hc_' + patient.id)` y sincroniza automáticamente con Firestore invocando `onSave(...)`.
  - Sincroniza payload compartido en `localStorage.setItem('ache_swift_patient_payload', ...)` para la ventana emergente de Ache-Swift.

---

### 2.3 `SolicitudesTab` (Órdenes de Laboratorio, Imagenología e Interconsultas)
- **Ubicación**: `src/components/SolicitudesTab.tsx` (293 LOC).
- **Modelo**: `Solicitudes` (`lab`, `imaging`, `especialidad`, `labNotas`, `imagingNotas`).
- **Catálogos Integrados**:
  - `ESTUDIOS_LAB`: Biometría Hemática, Química Sanguínea, Examen General de Orina, Tiempos de Coagulación, Perfil Hepático, Enzimas Cardíacas, Gasometría, etc.
  - `ESTUDIOS_IMAGEN`: Radiografía simple, Ultrasonido, Tomografía Axial Computarizada (TAC), Resonancia Magnética, etc.
  - `ESPECIALIDADES`: Cirugía General, Traumatología y Ortopedia, Medicina Interna, Pediatría, Ginecología, etc.
- **Flujo de Trabajo**:
  - Selección por checkboxes o edición de texto libre combinada.
  - Generación de órdenes de impresión independientes para Laboratorio, Imagenología o Solicitud Conjunta (`printClinicalDocument`).

---

### 2.4 `RecetaTab` (Prescripción Médica y Farmacovigilancia de Alergias)
- **Ubicación**: `src/components/RecetaTab.tsx` (316 LOC).
- **Modelo**: `receta: string | RecetaItem[]` (`medicamento`, `indicacion`, `medId`, `cantidad`).
- **Farmacovigilancia y Detección de Alergias**:
  - Analiza dinámicamente los campos `alergias` y `antecedentesPersonalesPatologicos` del paciente.
  - Detecta conflictos farmacológicos en tiempo real:
    - **Penicilinas**: Alerta si el medicamento contiene `penicil`, `amoxi`, `ampici`.
    - **Sulfas**: Alerta si el medicamento contiene `sulfa`, `trime`.
    - **AINEs**: Alerta si el medicamento contiene `ketorol`, `ibupro`, `diclofe`, `naprox`, `aspirin`.
  - Muestra banner visual pulsante de seguridad: `⚠️ ALERTA DE SEGURIDAD FARMACOLÓGICA`.
- **Integración con Inventario de Farmacia**:
  - `MedPickerSection` / `PosologyCombobox`: Permite buscar medicamentos en inventario en tiempo real (`useMedStock`).
  - Al guardar la receta, si hay items con `medId`, invoca `onPharmacyRequest(pendingPharmacy)` despachando la solicitud a farmacia hospitalaria.
  - Impresión oficial en formato 2 medias cartas por hoja (`printRecetaMedica`).

---

### 2.5 `Nom004Tab` (Visor Oficial de Expediente Clínico Hospitalario)
- **Ubicación**: `src/components/Nom004Tab.tsx` (216 LOC).
- **Propósito**: Vista de solo lectura estructurada y concentrada del expediente hospitalario conforme a la NOM-004.
- **Capacidades**:
  - Renderizado integral de ficha de identificación, signos vitales, somatometría, 11 bloques NOM-004, solicitudes y receta médica.
  - Enlaces a documentos escaneados de ingreso (`identificacionScan`, `paseMedicoScan`).
  - Acciones de exportación directa a Microsoft Word (`downloadHistoriaClinicaDocx`), formato PDF hospitalario (`PdfExportService.generateAndOpenPdf`) y visor de resumen SOAP (`ResumenClinicoModal`).

---

### 2.6 `FinanzasTab` (Cargos, Tarifario Hospitalario, Abonos y Saldos)
- **Ubicación**: `src/components/FinanzasTab.tsx` (399 LOC).
- **Modelo**: `Finanzas` (`montoInicial`, `numeroAutorizacion`, `estadoTramite`, `cargos: []`, `abonos: []`).
- **Lógica Contable y Financiera**:
  - **Monto Autorizado Inicial**: Registra el límite de cobertura otorgado por la aseguradora o depósito particular.
  - **Cargos al Paciente**: Permite agregar conceptos libres o cargar estudios/consultas directamente desde el tarifario hospitalario oficial (`useServicePrices`).
  - **Abonos / Pagos Recibidos**: Registra pagos con monto, método de pago y marca temporal exacta.
  - **Cálculo de Saldo en Vivo**: $\text{Saldo Restante} = \text{Monto Autorizado} - \text{Total Cargos} + \text{Total Abonos}$.
  - Impresión de Estado de Cuenta detallado con membrete (`printAccountStatement`).

---

### 2.7 `InformeAseguradoraTab` & `SegurosHub` (Llenado de Siniestros y Formatos)
- **Ubicación**: `src/components/InformeAseguradoraTab.tsx` (285 LOC) y `src/components/SegurosHub.tsx` (124 LOC).
- **Separación de Conceptos**:
  - Clarifica formalmente la diferencia entre **Historia Clínica Hospitalaria** (atención médica en Urgencias), **Cobranza** (`FinanzasTab`) e **Informe Médico de Siniestro** (`InformeAseguradoraTab`).
- **Autollenado con `pdf-lib`**:
  - `fillQualitasPdf`: Mapea 42 campos del formulario interactivo (`Text113` a `Text154`) en la plantilla `public/pdfs/qualitas_informe.pdf`.
  - `fillChubbPdf`: Llenado de la plantilla oficial `public/pdfs/chubb_informe.pdf`.
  - Previsualización y descarga mediante Blob en `openFilePreview`.
  - Visor de plantillas en blanco con `PdfViewer`.

---

### 2.8 Módulo Farmacia (`PharmacyView`, Inventario y Solicitudes)
- **Ubicación**: `src/views/PharmacyView.tsx` (589 LOC), `src/components/pharmacy/*`, `src/hooks/useMedStock.ts`, `src/hooks/usePharmacyRequests.ts`.
- **Funcionalidades Clave**:
  - Catálogo completo de medicamentos con control de stock, unidad, categoría, lote, fecha de caducidad, días restantes y estado de controlados COFEPRIS (`esControlado`).
  - Panel de control de solicitudes de farmacia (`PharmacyRequestsPanel`): recepción de órdenes enviadas desde Urgencias/Quirófano, flujo de estados (`pendiente` $\rightarrow$ `aceptada` $\rightarrow$ `despachado`).
  - Despacho atómico: decremento de stock con `increment(-cantidad)` y registro de trazabilidad en `med_stock_movements`.
  - Importación masiva desde archivos Excel (.xlsx) con `parsePharmacyExcel`.
  - Configuración de umbral de caducidad configurable en `localStorage` (`mediswift_pharmacy_alert_days`).

---

### 2.9 Módulo Reportes y BI (`ReportsView` y Cockpit Ejecutivo)
- **Ubicación**: `src/views/ReportsView.tsx` (470 LOC) y `src/components/analytics/*`.
- **Dashboards Integrados**:
  - `AnalyticsExecutiveCockpit`: Indicadores macro hospitalarios (ingresos, ocupación, altas).
  - `AnalyticsTriageFlow`: Distribución de prioridades (Rojo, Amarillo, Verde) y tiempos de espera.
  - `AnalyticsEpidemiology`: Morbilidad y frecuencia diagnóstica por códigos CIE-10.
  - `AnalyticsRevenueCycle`: Ciclo de ingresos, montos cobrados a aseguradoras y saldos pendientes.
  - `AnalyticsPharmacySupply`: Consumo de medicamentos, rotación y alertas de caducidad.
  - `AnalyticsQualityAudit`: Auditoría de calidad documental NOM-004.
  - `PatientHistoryView`: Historial digital consolidado de pacientes.
- **Filtros Multidimensionales**: Tiempo (hoy, semana, mes, año, todos), aseguradora, prioridad de triage, estado clínico y búsqueda libre.

---

## 3. Modelo de Datos de Pacientes, Listeners Firestore y Almacenamiento Local

### 3.1 Esquema de Documento `/patients/{patientId}`
El expediente del paciente en Cloud Firestore está definido por la interfaz `Patient` (`src/types.ts`):

```typescript
export interface Patient {
  id: string;                               // Folio único del paciente (ej. MC-2026-001)
  nombre: string;                           // Nombre completo
  fechaIngreso: string;                     // Fecha de ingreso (DD/MM/AAAA o ISO)
  horaRecepcion?: string;                   // Hora de recepción en triage
  prioridad: 'Rojo' | 'Amarillo' | 'Verde'; // Semáforo de triage hospitalario
  estado: PatientEstado;                    // 'Registrado' | 'En consulta' | 'Hospitalizado' | 'Alta' ...
  aseguradora: string;                      // Aseguradora (Quálitas, Chubb, GNP, Particular...)
  edad: number;                             // Edad en años
  fechaNacimiento?: string;                 // Fecha de nacimiento (AAAA-MM-DD)
  sexo?: 'M' | 'F' | '';                    // Sexo biológico
  identificacionScan?: PatientDocumentScan; // URL y ruta en Firebase Storage del INE/ID
  paseMedicoScan?: PatientDocumentScan;     // URL y ruta en Firebase Storage del pase médico
  poliza?: string;                          // Número de póliza
  siniestro?: string;                       // Número de siniestro / reporte
  mecanismo?: string;                       // Mecanismo de lesión (accidente vial, caída...)
  especialidad?: string;                    // Especialidad médica interconsultada
  signosVitales?: SignosVitales;            // { ta, fc, fr, temp, glucosa, satO2, notasTriage }
  solicitudes?: Solicitudes;                // { lab, imaging, especialidad, labNotas, imagingNotas }
  notaMedica?: string;                      // Texto compilado de la nota médica (legacy y fallback)
  historiaClinicaNom004?: NotaMedicaNom004; // Objeto estructurado de 11 secciones NOM-004
  historiaClinicaCompleta?: boolean;        // Indicador de expediente capturado
  esAmbulatorio?: boolean;                  // Si true, no exige nota de alta hospitalaria
  hospitalizado?: boolean;                  // Si true, paciente en cama hospitalaria
  altaMotivo?: AltaMotivo;                  // 'alta_domicilio' | 'traslado' | 'defuncion' ...
  eventosClinicos?: ClinicalEvent[];        // Array de eventos históricos del expediente
  hospitalizaciones?: Hospitalizacion[];    // Array de estancias hospitalarias
  receta?: string | RecetaItem[];           // Texto libre o array de medicamentos prescritos
  finanzas?: Finanzas;                      // { montoInicial, numeroAutorizacion, cargos, abonos }
  lastModifiedBy?: string;                  // Nombre del último usuario editor
  lastModifiedUid?: string;                 // UID de Firebase del último editor
  lastModifiedRole?: string;                // Rol del último editor
  lastModifiedAt?: string;                  // Marca temporal ISO de última edición
  updatedAt?: any;                          // serverTimestamp() de Firestore
}
```

### 3.2 Listeners en Tiempo Real (`onSnapshot`) y Gestión de Estado Optimista
- `usePatients(user)` suscribe un listener `onSnapshot` a la colección `patients`:
  - Ordena automáticamente los pacientes por prioridad (Rojo $\rightarrow$ Amarillo $\rightarrow$ Verde) y por fecha de ingreso descendente.
  - La función `savePatient` implementa **actualización optimista** en el estado local (`setPatients(prev => ...)`), asegurando que la interfaz de usuario responda instantáneamente sin parpadeos mientras Firestore procesa la escritura asíncrona mediante `setDoc(..., { merge: true })`.
  - Si el usuario se encuentra offline, la promesa falla controladamente y se muestra la notificación `Sin internet: no se pudo guardar`.

### 3.3 Bloqueo de Secciones (`useSectionLock`) y Ciclo de Edición
- Cada pestaña clínica implementa el hook `useSectionLock(hasSavedData, permissionReadOnly, resetKey)`.
- **Regla de Operación**:
  - Si la sección **no tiene datos**, se abre en modo editable para permitir la captura inmediata.
  - Si la sección **ya tiene datos guardados**, se bloquea automáticamente (`isLocked: true`) en modo lectura para evitar modificaciones accidentales.
  - Para modificar datos existentes, el personal médico debe presionar el botón **Editar** (`startEdit()`), lo que habilita los campos y muestra los botones **Guardar** y **Cancelar**.
  - Al presionar **Guardar**, se persiste la información y se rebloquea la sección (`lock()`).
  - Al presionar **Cancelar**, se restauran los valores previos del paciente y se rebloquea la sección (`cancelEdit()`).

### 3.4 Interacción con LocalStorage, SessionStorage y Web Apps Externas
| Clave de Almacenamiento | Tipo de Storage | Propósito y Contenido |
| :--- | :--- | :--- |
| `mediswift_draft_hc_{patientId}` | `localStorage` | Borrador autoguardado continuo de la nota médica NOM-004. |
| `ache_swift_patient_payload` | `localStorage` / `sessionStorage` | Objeto JSON con datos del paciente activo transferido a la ventana pop-out de Ache-Swift. |
| `hc_staff_authenticated` | `sessionStorage` | Bandera booleana de autenticación de personal para subsistemas de historia clínica. |
| `hc_firebase_config_v1` | `localStorage` | Configuración compartida de credenciales públicas de Firebase para el pop-out de Ache-Swift. |
| `mediswift_auth_user` | `sessionStorage` | Perfil del usuario activo para validación entre pestañas. |
| `mediswift_last_activity` | `sessionStorage` | Marca temporal para el control de timeout de inactividad. |
| `mediswift_role_preview` | `sessionStorage` | Estado de simulación de rol activo para la cuenta administradora. |
| `mediswift_pharmacy_alert_days` | `localStorage` | Umbral en días para la alerta de caducidad en farmacia (por defecto 30 días). |
| `mediswift_custom_shortcuts` | `localStorage` | Configuración personalizada de atajos de teclado del usuario. |

---

## 4. Autenticación, Sesiones y Seguridad de Acceso

### 4.1 Ciclo de Autenticación Firebase Auth y Sincronización `/users/{uid}`
1. El usuario inicia sesión en `LoginScreen` mediante correo electrónico/nombre de usuario institucional y contraseña.
2. `useAuth` invoca `signInWithEmailAndPassword` habiendo fijado la persistencia explícita en `browserSessionPersistence` (`setPersistence(auth, browserSessionPersistence)`).
3. Al detectar `onAuthStateChanged`, el hook consulta el documento `/users/{firebaseUser.uid}` en Firestore:
   - Si el documento existe y `activo: true`, carga el perfil institucional (`UserProfile`).
   - Si `activo: false`, rechaza el acceso y fuerza `signOut`.
   - Si no existe documento (primer inicio de sesión):
     - Si coincide con `VITE_BOOTSTRAP_ADMIN_EMAIL` o el valor por defecto, crea automáticamente el perfil con rol `administradora`.
     - Si es la cuenta demo (`demo@mediswift.com`), crea el perfil demo con rol `administradora`.
     - En cualquier otro caso, rechaza el acceso con error de falta de rol asignado.

### 4.2 Matriz de Roles (RBAC) y Modos de Demostración / Role Preview
MedicaCiudad implementa un sistema RBAC en `src/constants/permissions.ts`:

```typescript
export type UserRole =
  | 'recepcionista'        // Registro, datos demográficos, asignación de estado
  | 'coordinadora_seguros' // Cobranza (Finanzas), formatos de aseguradoras, informes
  | 'medico'               // Triage, signos vitales, notas NOM-004, órdenes, recetas
  | 'enfermeria'           // Signos vitales, somatometría, órdenes de insumos
  | 'cirujano'             // Notas quirúrgicas, interconsultas, recetas, farmacia quirófano
  | 'especialista'         // Interconsultas especializadas, notas de evolución
  | 'farmacia'             // Inventario, despacho de solicitudes, importación Excel
  | 'director'             // Acceso gerencial a reportes, BI, expedientes y personal
  | 'administradora';      // Acceso omnipotente, usuarios, tarifas, temas, sistema
```

- **Mecanismo de Role Preview (`AdminRolePreviewModal`)**:
  - Permite a la usuaria Administradora simular cualquier rol del personal hospitalario (ej. Enfermera, Médico, Farmacéutico) sin cambiar de credenciales.
  - El estado se almacena en `sessionStorage.getItem('mediswift_role_preview')`.
  - La UI calcula dinámicamente `effectiveRole` y `uiProfile`, adaptando la barra de navegación, las secciones visibles y las pestañas permitidas con total fidelidad.

### 4.3 Gestión de Inactividad, Timeouts y Canales Broadcast
- **Sincronización Cross-Tab (`BroadcastChannel`)**:
  - `useAuth` emite eventos `LOGIN` y `LOGOUT` a través del canal `'mediswift_auth_sync'`.
  - Si el usuario cierra sesión en una pestaña, todas las demás pestañas abiertas en el navegador sincronizan el cierre inmediatamente.
- **Seguridad de Sesión por Inactividad (`useSessionSecurity` / `useInactivityTimeout`)**:
  - Monitorea eventos de actividad global (`mousedown`, `keydown`, `touchstart`, `scroll`, `click`).
  - Si transcurren **13 a 18 minutos** de inactividad, despliega la ventana modal de advertencia `InactivityWarningModal` con cuenta regresiva en segundos.
  - Al cumplirse los **15 a 20 minutos** de inactividad, ejecuta `logout()` cerrando la sesión de Firebase y eliminando datos temporales de almacenamiento.
  - Si la pestaña permanece oculta en segundo plano (`document.visibilityState === 'hidden'`) durante más de 2 minutos (`TAB_HIDDEN_LOCK_MIN`), activa el bloqueo de seguridad.

---

## 5. Análisis de Dependencias Pesadas y Estrategia de Code-Splitting para Plan A

### 5.1 Inventario de Módulos Pesados en el Bundle
El análisis del árbol de dependencias (`package.json` y empaquetado Rollup de Vite) identifica cuatro librerías voluminosas importadas síncronamente:

| Dependencia | Tamaño Minificado | Ubicación de Importación Síncrona | Funcionalidad en el Sistema |
| :--- | :---: | :--- | :--- |
| **`pdf-lib`** | **~420 kB** | `src/services/PdfExportService.ts:1`<br>`src/utils/qualitasFill.ts:1`<br>`src/utils/chubbFill.ts:1`<br>`src/utils/informeFill.ts:5`<br>`src/services/clinicalEngine/clinicalPdfEngine.ts:1` | Llenado de formularios interactivos PDF (Quálitas, Chubb) y renderizado de expediente PDF. |
| **`xlsx`** | **~421 kB** | `src/utils/pharmacyImport.ts:1`<br>`src/components/analytics/AnalyticsExportTools.ts` | Lectura de archivos Excel (.xlsx) para importación de medicamentos y exportación de reportes. |
| **`docx` / `docxtemplater` / `pizzip`** | **~80 kB** | `src/utils/historiaClinicaDocx.ts:7` | Sustitución de XML y llenado de la plantilla oficial Word (.docx) de historia clínica. |
| **`pptxgenjs`** | **~450 kB** | `src/components/layout/ExecutivePresentationModal.tsx` | Generación de presentaciones PowerPoint institucionales para dirección. |

### 5.2 Plan de Carga Dinámica (`import()`, `React.lazy`, `Suspense`) para Plan A

Para resolver la advertencia de chunking de Vite y acelerar la carga inicial en terminales médicas, el Plan A debe implementar la siguiente partición:

1. **Code-Splitting de Vistas Principales mediante `React.lazy` y `Suspense`**:
   - `PharmacyView` $\rightarrow$ `const PharmacyView = React.lazy(() => import('./views/PharmacyView'))`
   - `ReportsView` $\rightarrow$ `const ReportsView = React.lazy(() => import('./views/ReportsView'))`
   - `UsersAdminView` $\rightarrow$ `const UsersAdminView = React.lazy(() => import('./views/UsersAdminView'))`
   - `AseguradorasAdminView` $\rightarrow$ `const AseguradorasAdminView = React.lazy(() => import('./views/AseguradorasAdminView'))`
   - `AppCustomizerView` $\rightarrow$ `const AppCustomizerView = React.lazy(() => import('./views/AppCustomizerView'))`
   - `GeneralSettingsView` $\rightarrow$ `const GeneralSettingsView = React.lazy(() => import('./views/GeneralSettingsView'))`
   - `ChatView` $\rightarrow$ `const ChatView = React.lazy(() => import('./views/ChatView'))`

2. **Carga Asíncrona Bajo Demanda de Librerías Documentales**:
   - En `PdfExportService.ts`, `qualitasFill.ts` y `chubbFill.ts`:
     ```typescript
     // Reemplazar: import { PDFDocument } from 'pdf-lib';
     // Por importación dinámica en el momento de generar el documento:
     const { PDFDocument } = await import('pdf-lib');
     ```
   - En `pharmacyImport.ts`:
     ```typescript
     // Reemplazar: import * as XLSX from 'xlsx';
     // Por importación bajo demanda en la función de importación:
     const XLSX = await import('xlsx');
     ```
   - En `historiaClinicaDocx.ts`:
     ```typescript
     // Reemplazar: import PizZip from 'pizzip';
     // Por importación bajo demanda al presionar exportar Word:
     const { default: PizZip } = await import('pizzip');
     ```

3. **Optimización de Configuración en `vite.config.ts`**:
   - Desactivar o corregir `server.watch.usePolling` innecesario en desarrollo local.
   - Ajustar `manualChunks` para aislar `vendor-pdf`, `vendor-xlsx`, `vendor-docs`, `vendor-firebase` y `vendor-icons`, garantizando que el chunk principal `index.js` descienda por debajo de **400 kB**.

---

## 6. Matriz Integral de Pruebas de Regresión y Flujos E2E

Para garantizar que la modularización de `App.tsx` y el code-splitting no introduzcan ninguna regresión funcional, se define la siguiente **Matriz de Verificación E2E de 11 Módulos y 45 Casos de Prueba**:

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                             MATRIZ DE REGRESIÓN Y COBERTURA E2E (PLAN A)                         │
├──────┬──────────────────────────┬──────────┬─────────────────────────────────────────────────────┤
│ Mod. │ Módulo / Subsistema      │ Casos TC │ Criterio de Aceptación y Validación                 │
├──────┼──────────────────────────┼──────────┼─────────────────────────────────────────────────────┤
│ M01  │ Autenticación y Sesión   │ TC-01-05 │ Login, logout, role preview, timeout inactividad    │
│ M02  │ Recepción y Triaje       │ TC-06-09 │ Nuevo ingreso, subida de INE/Pase, cambio de estado │
│ M03  │ Signos Vitales           │ TC-10-14 │ PAM, Choque >0.9, Glasgow, EVA, bloqueo y guardado  │
│ M04  │ Historia Clínica NOM-004 │ TC-15-20 │ 11 secciones, CIE-10, somato/IMC, autosave, SOAP    │
│ M05  │ Solicitudes Médicas      │ TC-21-24 │ Lab, Imagen, Interconsulta, impresión de órdenes    │
│ M06  │ Receta y Farmacovigilanc │ TC-25-29 │ Prescripción, alerta alergias, solicitud farmacia   │
│ M07  │ Finanzas y Cobranza      │ TC-30-34 │ Autorización, cargos tarifario, abonos, balance     │
│ M08  │ Informes Aseguradoras    │ TC-35-38 │ Llenado PDF Quálitas (42 campos), Chubb, plantillas │
│ M09  │ Farmacia e Inventario    │ TC-39-42 │ Despacho atómico, decremento stock, import Excel    │
│ M10  │ Reportes y Analítica     │ TC-43-44 │ Filtros cruzados, cockpit ejecutivo, exportaciones  │
│ M11  │ Empaquetado y Bundle     │ TC-45    │ Compilación limpia, chunk sizes < 500 kB, cero TS   │
└──────┴──────────────────────────┴──────────┴─────────────────────────────────────────────────────┘
```

### 6.1 Detalle de Casos de Prueba por Módulo:

#### Módulo M01: Autenticación, Sesión y Permisos
- **TC-01 [Login Institucional]**: Iniciar sesión con usuario válido. Verificar transición a vista de inicio correspondiente según rol.
- **TC-02 [Login Demostración]**: Pulsar "Modo Demostración". Verificar asignación de perfil demo y visualización de banner informativo.
- **TC-03 [Role Preview Administradora]**: Desde menú de cuenta, seleccionar "Vista previa de rol: Enfermería". Verificar que la barra de navegación oculte secciones administrativas y restrinja pestañas clínicas a las permitidas para enfermería.
- **TC-04 [Inactividad y Timeout]**: Esperar o simular timeout de 15 minutos sin interacción. Verificar despliegue de `InactivityWarningModal` y cierre de sesión automático al expirar.
- **TC-05 [Sincronización Multi-Pestaña]**: Abrir dos pestañas. Cerrar sesión en la pestaña A. Verificar que la pestaña B cierre sesión sincrónicamente vía `BroadcastChannel`.

#### Módulo M02: Recepción, Pacientes y Triaje
- **TC-06 [Registro de Nuevo Ingreso]**: Abrir `ReceptionModal`. Registrar paciente con nombre, edad, sexo, aseguradora y prioridad 'Amarillo'. Verificar creación del documento en `/patients` y selección automática.
- **TC-07 [Subida de Documentos Escaneados]**: Adjuntar archivos PDF/imagen de identificación oficial y pase médico en la recepción. Verificar subida correcta a Cloud Storage y generación de enlaces de visualización.
- **TC-08 [Edición Demográfica]**: Modificar fecha de nacimiento en `PatientEditModal`. Verificar que la edad se recalcula automáticamente (`withSyncedAge`) y se persiste en Firestore.
- **TC-09 [Transición de Estados Clínicos]**: Cambiar estado de paciente de 'Espera Triage' a 'En Consulta', luego a 'Hospitalizado' y 'Alta'. Verificar que hospitalización active `hospitalizado: true, esAmbulatorio: false` y que el alta exija nota de alta si es paciente hospitalizado.

#### Módulo M03: Signos Vitales y Triage de Urgencias
- **TC-10 [Cálculo de PAM y Choque]**: Capturar T/A = `120/80` y FC = `115`. Verificar que PAM muestre `93 mmHg` y que el Índice de Choque muestre `0.96 ⚠️ ALERTA` con estilo rojo pulsante.
- **TC-11 [Alertas de Glucosa, SatO2 y Temperatura]**: Ingresar Temp = `38.5°C`, SatO2 = `88%`, Glucosa = `240 mg/dL`. Verificar visualización de etiquetas `Fiebre`, `Hipoxemia severa (<90%)` e `Hiperglucemia severa`.
- **TC-12 [Calculadora Glasgow]**: Seleccionar Ocular=3, Verbal=4, Motor=5 (Total 12/15, Trauma Moderado). Presionar "Insertar Glasgow en Notas". Verificar concatenación correcta en `notasTriage`.
- **TC-13 [Escala EVA de Dolor]**: Seleccionar dolor nivel 7 (rojo). Verificar inserción en `notasTriage` y actualización de estado.
- **TC-14 [Ciclo de Bloqueo / Desbloqueo y Guardado]**: Guardar signos. Verificar que los inputs pasen a modo solo lectura. Presionar "Editar", modificar FC, presionar "Cancelar". Verificar que se restablezca el valor anterior. Presionar "Guardar" y verificar persistencia en Firestore.

#### Módulo M04: Historia Clínica NOM-004 y Diagnósticos CIE-10
- **TC-15 [Captura de Secciones NOM-004]**: Llenar Motivo de Consulta, Padecimiento Actual, AHF, APNP y APP. Verificar compilación de texto libre en `notaMedica`.
- **TC-16 [Buscador CIE-10]**: Escribir `cefalea` en el buscador `Cie10Search`. Seleccionar código `G44.2 (Cefalea tensional)`. Verificar inserción del código y descripción en el campo Diagnóstico.
- **TC-17 [Somatometría e IMC en Vivo]**: Ingresar Peso = `82 kg` y Talla = `174 cm`. Verificar cálculo automático instantáneo de IMC = `27.1` y categoría `Sobrepeso` (ámbar).
- **TC-18 [Autoguardado Debounced]**: Escribir en Padecimiento Actual y no presionar guardar. Esperar 1,500 ms. Verificar que el indicador cambie a `Guardado en la nube` y verificar existencia del borrador en `localStorage`.
- **TC-19 [Modalidades Pediátrica y RN]**: Cambiar paciente a menor de 1 año. Verificar despliegue automático de sección de antecedentes perinatales (Apgar, Silverman, etc.).
- **TC-20 [Exportación Word y Síntesis SOAP]**: Presionar "Síntesis SOAP" y verificar generación estructurada del resumen. Presionar "HC Word (.docx)" y verificar descarga exitosa del archivo `.docx` con datos reemplazados.

#### Módulo M05: Solicitudes Médicas e Interconsultas
- **TC-21 [Selección de Estudios de Laboratorio]**: Marcar 'Biometría Hemática' y 'Química Sanguínea 6 elementos'. Escribir indicaciones de ayuno. Verificar actualización de lista de chips.
- **TC-22 [Selección de Imagenología]**: Marcar 'Radiografía de Tórax PA'. Escribir notas de proyección.
- **TC-23 [Interconsulta]**: Seleccionar especialidad 'Traumatología y Ortopedia'.
- **TC-24 [Impresión de Órdenes]**: Presionar "Imprimir Lab" e "Imprimir Imagen". Verificar generación correcta del documento HTML membretado sin errores de escape.

#### Módulo M06: Receta Médica y Farmacovigilancia
- **TC-25 [Prescripción Estructurada]**: Buscar medicamento en stock, seleccionar posología rápida "1 tableta c/8h por 5 días", indicar cantidad 1 y agregar a la receta.
- **TC-26 [Alerta de Alergia a Penicilinas]**: En un paciente con antecedente de "Alergia a Penicilina", prescribir "Amoxicilina 500mg". Verificar que aparezca el banner rojo de alerta de conflicto farmacológico.
- **TC-27 [Alerta de Alergia a AINEs]**: En un paciente con "Alergia a AINEs", prescribir "Ketorolaco 30mg". Verificar activación de alerta farmacológica.
- **TC-28 [Envío Automático a Farmacia]**: Guardar la receta con medicamentos seleccionados. Verificar que se cree un documento en `/pharmacy_requests` con estado `pendiente`.
- **TC-29 [Impresión de Receta Membretada]**: Presionar "Imprimir Receta". Verificar generación de plantilla de doble media carta por hoja.

#### Módulo M07: Finanzas y Cobranza
- **TC-30 [Configuración de Autorización]**: Capturar Monto Autorizado = `$15,000.00`, Folio = `AUT-99214`, Estado = `Autorizado`.
- **TC-31 [Carga de Servicios desde Tarifario]**: Seleccionar un estudio del tarifario (ej. "TAC de Cráneo Simple - $3,500.00") y presionar "+ Agregar". Verificar adición al array de cargos.
- **TC-32 [Carga Manual de Concepto]**: Ingresar concepto "Material de curación y sutura", monto `$850.00` y agregar.
- **TC-33 [Registro de Abonos]**: Ingresar abono de `$2,000.00` con concepto "Efectivo recepción". Verificar cálculo de saldo restante.
- **TC-34 [Impresión de Estado de Cuenta]**: Presionar "Estado de Cuenta". Verificar desglose de cargos, abonos y saldo por liquidar.

#### Módulo M08: Informes de Aseguradoras
- **TC-35 [Autollenado Quálitas PDF]**: Seleccionar aseguradora Quálitas. Presionar "Autollenar informe PDF (Quálitas)". Verificar apertura de vista previa del PDF con los 42 campos llenos correctamente (nombre, póliza, siniestro, diagnóstico, resumen, médico).
- **TC-36 [Autollenado Chubb PDF]**: Seleccionar aseguradora Chubb. Presionar "Autollenar informe PDF (Chubb)". Verificar generación correcta del PDF.
- **TC-37 [Visor de Plantillas en Blanco]**: Seleccionar una plantilla cargada y presionar "Ver PDF". Verificar renderizado dentro de `PdfViewer`.
- **TC-38 [Administración de Formatos (Admin)]**: En módulo Seguros, subir una nueva plantilla en PDF. Verificar almacenamiento en Firebase Storage y actualización del documento de configuración.

#### Módulo M09: Farmacia Hospitalaria
- **TC-39 [Búsqueda y Filtros de Inventario]**: Filtrar por "Próximos a vencer", "Stock bajo" y "Medicamentos controlados".
- **TC-40 [Aceptación de Solicitud de Farmacia]**: Desde `PharmacyRequestsPanel`, presionar "Aceptar" en una solicitud pendiente. Verificar cambio de estado a `aceptada`.
- **TC-41 [Despacho y Descuento Atómico de Stock]**: Presionar "Despachar". Verificar que el stock del medicamento se reduzca exactamente en la cantidad solicitada (`increment(-cantidad)`) y que se cree el registro en `med_stock_movements`.
- **TC-42 [Importación de Excel]**: Subir archivo Excel de inventario de medicamentos. Verificar procesamiento y actualización masiva en Firestore mediante `writeBatch`.

#### Módulo M10: Reportes y BI
- **TC-43 [Filtros Cruzados en Reportes]**: Filtrar por rango temporal "Último Mes" y aseguradora "Quálitas". Verificar actualización de métricas financieras y listado de pacientes.
- **TC-44 [Navegación al Expediente desde Reportes]**: Hacer clic en un paciente dentro de la lista de reportes. Verificar que la aplicación navegue a Urgencias con dicho paciente seleccionado.

#### Módulo M11: Empaquetado y Bundle
- **TC-45 [Compilación Limpia y Chunks Optimizados]**: Ejecutar `tsc -b` (0 errores) y `npm run build`. Verificar que no se generen chunks mayores a 500 kB y que las librerías pesadas residan en chunks asíncronos.

---

## 7. Puntos de Control Críticos (Checkpoints) para Cero Pérdida de Datos

Para asegurar que las modificaciones del Plan A se ejecuten con **cero riesgo de regresión o pérdida de información**, el equipo de implementación debe verificar los siguientes **8 Puntos de Control Obligatorios**:

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                            CHECKPOINTS MANDATORIOS DE CERO PÉRDIDA DE DATOS                      │
├────┬─────────────────────────────┬───────────────────────────────────────────────────────────────┤
│ CP │ Punto de Control            │ Condición de Aprobación Ineludible                            │
├────┼─────────────────────────────┼───────────────────────────────────────────────────────────────┤
│ 1  │ Invarianza del Esquema NoSQL│ Ningún campo de `/patients`, `/meds` o `/users` es renombrado.│
│ 2  │ Preservación de Tipado TS   │ `tsc -b` compila con 0 errores sin agregar `@ts-ignore`.      │
│ 3  │ Replicación de Props y Hooks│ Los componentes extraídos reciben exactamente los mismos props│
│ 4  │ Autoguardado y Debounce     │ El temporizador de 1500ms y el borrador local se mantienen.   │
│ 5  │ Integridad de Documentos    │ Las funciones de llenado Word (.docx) y PDF conservan firmas. │
│ 6  │ Despacho Atómico Farmacia   │ `decrementMedStock` y `med_stock_movements` operan sin fallos.│
│ 7  │ Persistencia de Sesión      │ `sessionStorage` y `BroadcastChannel` no sufren desconexión.  │
│ 8  │ Verificación Visual E2E     │ Las 7 pestañas clínicas renderizan idénticamente al baseline. │
└────┴─────────────────────────────┴───────────────────────────────────────────────────────────────┘
```

### Protocolo de Invalidation / Rollback:
Si durante la ejecución de las pruebas unitarias o de integración del Plan A se detecta cualquiera de las siguientes condiciones:
1. Fallo en la lectura o escritura de un paciente existente en Firestore.
2. Pérdida del borrador en `localStorage` al cambiar de pestaña.
3. Incapacidad de generar o previsualizar el PDF de Quálitas o Chubb.
4. Error de tipo en tiempo de compilación (`tsc -b != 0`).

**Acción Inmediata**: Detener el despliegue, revertir el archivo afectado a la versión de control y ejecutar la batería de pruebas de regresión.

---
*Fin del Reporte de Análisis Técnico de Módulos Clínicos y Matriz de Verificación (Explorer Survey 3).*
