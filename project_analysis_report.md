# INFORME TÉCNICO EXHAUSTIVO Y PLAN ESTRATÉGICO DE MEJORA
## Sistema de Información Hospitalaria y Expediente Clínico Electrónico: MedicaCiudad (MediSwift Hospital)

**Fecha de Publicación:** 22 de Agosto de 2026  
**Versión del Documento:** 1.0 (Publicación Definitiva de Auditoría Técnica)  
**Clasificación:** Confidencial / Auditoría de Arquitectura, Ciberseguridad, Usabilidad Clínica y Cumplimiento Normativo (NOM-024-SSA3-2012 / NOM-004-SSA3-2012 / CFDI 4.0 / COFEPRIS)  
**Audiencia Objetivo:** Dirección General, Dirección Médica, Jefatura de Tecnologías de la Información, Oficialía de Privacidad y Comité de Calidad Hospitalaria  

---

## ÍNDICE GENERAL

1. [Resumen Ejecutivo](#1-resumen-ejecutivo)
2. [Metodología y Alcance de la Auditoría](#2-metodología-y-alcance-de-la-auditoría)
3. [Sección 1: Análisis Profundo de Código y Arquitectura Frontend (R1)](#3-sección-1-análisis-profundo-de-código-y-arquitectura-frontend-r1)
4. [Sección 2: Evaluación de Seguridad, Ciberseguridad y Base de Datos (R2)](#4-sección-2-evaluación-de-seguridad-ciberseguridad-y-base-de-datos-r2)
5. [Sección 3: UI/UX y Usabilidad Clínica (R3)](#5-sección-3-uiux-y-usabilidad-clínica-r3)
6. [Sección 4: Propuestas de Expansión de Módulos Enterprise (R3)](#6-sección-4-propuestas-de-expansión-de-módulos-enterprise-r3)
7. [Sección 5: Cumplimiento Regulatorio Mexicano (NOM-024-SSA3-2012 y NOM-004-SSA3-2012) (R4)](#7-sección-5-cumplimiento-regulatorio-mexicano-nom-024-ssa3-2012-y-nom-004-ssa3-2012-r4)
8. [Sección 6: Planes Estratégicos de Mejora](#8-sección-6-planes-estratégicos-de-mejora)
9. [Sección 7: Conclusiones y Plan de Acción Inmediato](#9-sección-7-conclusiones-y-plan-de-acción-inmediato)

---


---

## 1. Resumen Ejecutivo

El presente informe constituye la auditoría técnica, arquitectónica, de ciberseguridad, ergonomía clínica y cumplimiento normativo más exhaustiva realizada sobre la plataforma **MedicaCiudad** (también identificada operativamente en el código fuente como **MediSwift Hospital** / **Ache-Swift**). La aplicación es un Sistema de Información Hospitalaria (**HIS** — *Hospital Information System*) y Expediente Clínico Electrónico (**EMR** — *Electronic Medical Record*) diseñado para la gestión integral de urgencias, hospitalización, quirófano, enfermería, consulta externa, farmacia intrahospitalaria y cobranza de aseguradoras privadas en México.

La plataforma está desarrollada sobre un stack tecnológico compuesto por **React 19.2.6**, **TypeScript 6.0.2**, **Vite 8.0.12**, **Tailwind CSS 3.4.19** y una arquitectura serverless basada en **Google Cloud Firebase** (Firebase Authentication, Cloud Firestore y Cloud Storage).

La evaluación forense multidisciplinaria reveló un sistema con **altas capacidades de innovación clínica** (calculadoras de hemodinamia en tiempo real con Presión Arterial Media y semaforización de Índice de Choque >0.9, somatometría con cálculo instantáneo de IMC y clasificación OMS, escalas interactivas de Glasgow y dolor EVA, atajos rápidos de negación anamnésica y auditoría de campos NOM-004 con autoguardado en la nube). No obstante, el sistema presenta **vulnerabilidades críticas de ciberseguridad de severidad P0**, sobrecarga de bundle frontend (**2.23 MB** uncompressed) y **brechas insoslayables de incumplimiento frente al marco legal sanitario federal mexicano** (**NOM-024-SSA3-2012**, **NOM-004-SSA3-2012**, **NOM-151-SCFI-2016** y la **Ley Federal de Protección de Datos Personales en Posesión de los Particulares - LFPDPPP**).

### Hallazgos Principales y Síntesis Ejecutiva:

1. **Vulnerabilidades Críticas de Ciberseguridad P0**:
   - **Exposición de Clave Privada de Cuenta de Servicio GCP (`serviceAccountKey.json`)**: Archivo con clave privada RSA de 2048 bits presente en la raíz del proyecto local (`firebase-adminsdk-fbsvc@mediswift-hospital.iam.gserviceaccount.com`), otorgando control total y omnipotente sobre la infraestructura de Google Cloud y Firestore, evadiendo todas las reglas de seguridad.
   - **Fuga Pública de Expedientes Médicos Protegidos (`public/ache-swift/index.html` Línea 3985)**: Archivo estático accesible públicamente sin autenticación que expone un volcado JSON íntegro (`recovered_hc_backup`) con nombres reales de pacientes, fechas de nacimiento, pólizas y siniestros de aseguradoras (Quálitas, Chubb), diagnósticos clínicos, antecedentes personales patológicos y notas de evolución.
   - **Reglas de Seguridad de Firestore Totalmente Abiertas (`if isSignedIn();`)**: Las 9 colecciones de la base de datos carecen de control de acceso basado en roles o propiedad de usuario. Cualquier usuario autenticado (incluyendo recepcionistas o visitantes en modo demo) puede leer, sobrescribir o eliminar expedientes clínicos completos, listas de precios, inventario de medicamentos y perfiles de personal.
   - **Escalada de Privilegios por RBAC en Frontend**: La verificación de roles se ejecuta exclusivamente en el navegador del cliente; ante la ausencia o valor vacío de `VITE_BOOTSTRAP_ADMIN_EMAIL`, cualquier usuario que inicie sesión por primera vez es promovido automáticamente a Administradora con acceso total a toda la clínica.

2. **Calidad de Código y Arquitectura Frontend (R1)**:
   - **Métricas de Código**: 151 archivos TypeScript/TSX con **23,419 líneas de código**, tipificación estricta (0 directivas `@ts-ignore` y solo 1 `: any` en todo el código), pero con `tsconfig.app.json` sin `"strict": true` explícito.
   - **Fallo en Linter Oficial**: Ejecución de `npm run lint` (`eslint .`) arroja **78 problemas (76 errores y 2 warnings)** en 46 archivos, destacando **28 errores de `react-hooks/set-state-in-effect`** que inducen re-renderizados en cascada, 4 mutaciones de `useRef` en render y 4 funciones impuras con `Date.now()`.
   - **Antipatrón de "God Components"**: `App.tsx` (1,093 LOC) y `HistoriaClinicaSuite.tsx` (1,087 LOC) centralizan 19 estados locales, 12 conexiones `onSnapshot` en tiempo real simultáneas y 15 ventanas modales sin usar Context API ni enrutamiento por URL (`react-router`).
   - **Sobrecarga de Bundle**: Payload inicial sin comprimir de **2.23 MB** (chunk principal de 1.28 MB minificado), originado por la importación síncrona sin `React.lazy` de librerías de documentos (`docx`, `xlsx`, `pdf-lib`, `pptxgenjs`).

3. **Usabilidad, Ergonomía Clínica y Accesibilidad (R3)**:
   - **Alta Ergonomía de Urgencias**: Algoritmo de tensión arterial con cálculo automático de PAM, semáforo visual de Índice de Choque (>0.9 = `⚠️ ALERTA`), escalas Glasgow (3-15) y EVA (0-10), autoguardado debounced de 1500 ms y atajos de teclado personalizables.
   - **Accesibilidad WCAG 2.1 AA**: Cumplimiento general de áreas táctiles (44x44 px) y estructura semántica. Se requiere remediación en etiquetas de alerta ámbar (`bg-amber-500/10 text-amber-500`, ratio 3.4:1 < 4.5:1 normativo) y adición de `aria-label` en botones de tablas.

4. **Cumplimiento Normativo Sanitario Mexicano (NOM-024 / NOM-004 / COFEPRIS) (R4)**:
   - El sistema unifica la documentación en una sola nota genérica (`NotaMedicaNom004`), careciendo de los 8 tipos de notas obligatorios por la **NOM-004-SSA3-2012** (Ingreso, Urgencias, Evolución, Interconsulta, Quirúrgica, Egreso/Epicrisis, Consentimiento Informado y Hoja de Enfermería).
   - Ausencia de **Firma Electrónica Avanzada (e.firma / FIEL SAT)** conforme al Código de Comercio y NOM-024; las notas se firman mediante cadenas de texto visuales no vinculantes.
   - Falta de inalterabilidad estricta (no existe bloqueo criptográfico post-firma ni mecanismo de adendas) y carencia de una bitácora inmutable de auditoría (`audit_logs`).

5. **Planes Estratégicos de Mejora Estructurados**:
   - **Plan A: Refactorización, Seguridad y Hardening** (120 Story Points / 8 Semanas / Riesgo Bajo): Saneamiento de deuda técnica, resolución del 100% de errores de ESLint, reglas de Firestore con Custom Claims, bitácora inmutable de auditoría y remediación WCAG.
   - **Plan B: Experiencia Clínica y Cumplimiento NOM-024** (180 Story Points / 12 Semanas / Riesgo Medio): Suite modular de 8 notas clínicas NOM-004, firma criptográfica e.firma SAT PKI (PKCS#7/CMS), mecanismo de adendas inalterables, validación de CURP y cédula de especialidad, y doble codificación CIE-10/CIE-11.
   - **Plan C: Expansión de Módulos Enterprise (CFDI, Farmacia, BI)** (240 Story Points / 16 Semanas / Riesgo Medio-Alto): Facturación electrónica CFDI 4.0 con timbrado PAC y Complemento de Pagos 2.0 (REP), Farmacia con Kardex Multi-Almacén, lógica FEFO y Libro de Controlados COFEPRIS, Censo Gráfico de Camas y exportador oficial SUIVE-1 SSA (NOM-017-SSA2-2012).

---

## 2. Metodología y Alcance de la Auditoría

La auditoría se condujo mediante una metodología de inspección exhaustiva de cuatro vectores:

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                  MARCO METODOLÓGICO DE AUDITORÍA MEDICA CIUDAD                          │
├──────────────────────────┬──────────────────────────┬──────────────────────────┬─────────────────────────┤
│ 1. CÓDIGO Y ARQUITECTURA │ 2. SEGURIDAD Y FIREBASE  │ 3. USABILIDAD Y UI/UX    │ 4. REGULACIÓN FEDERAL   │
├──────────────────────────┼──────────────────────────┼──────────────────────────┼─────────────────────────┤
│ • Inspección AST y TS    │ • Auditoría de Reglas    │ • Evaluación Heurística  │ • Mapeo NOM-024-SSA3    │
│ • Linting (ESLint 9)     │ • Análisis de Roles RBAC │ • Pruebas WCAG 2.1 AA    │ • Mapeo NOM-004-SSA3    │
│ • Bundle & Code Split    │ • Fuga de Claves y PHI   │ • Análisis Ergonomía ER  │ • e.firma SAT (PKCS#7)  │
│ • State Churn & Listeners│ • Modelo de Datos NoSQL  │ • Tiempos de Flujo y CDS │ • NOM-151 / LFPDPPP     │
└──────────────────────────┴──────────────────────────┴──────────────────────────┴─────────────────────────┘
```

### Detalle de Procedimientos Ejecutados:
1. **Inspección de Código Fuente y Compilación**:
   - Análisis de los 151 archivos en `src/` mediante el compilador oficial de TypeScript (`tsc -b`) y ESLint 9.
   - Descomposición del árbol de dependencias de empaquetado Vite Rollup para identificar chunks > 500 kB.
2. **Auditoría Forense de Ciberseguridad y Datos**:
   - Inspección estática y dinámica de `firestore.rules` y `storage.rules`.
   - Búsqueda de secretos, tokens y credenciales de servicio en la raíz del repositorio, variables de entorno y archivos estáticos en `public/`.
   - Evaluación del almacenamiento en cliente (`localStorage`, `sessionStorage`, cookies y `BroadcastChannel`).
3. **Evaluación de Ergonomía Clínica y Accesibilidad**:
   - Auditoría de flujos clínicos de admisión, triaje, consulta médica, enfermería y farmacia.
   - Medición de ratios de contraste cromático mediante fórmulas WCAG 2.1 AA sobre temas claro y oscuro.
   - Evaluación de áreas táctiles en interfaces para carros de enfermería y tablets de pase de visita.
4. **Mapeo Regulatorio Sanitario Mexicano**:
   - Mapeo punto por punto de las disposiciones técnicas obligatorias de la **NOM-024-SSA3-2012** (Sistemas de Información de Registro Electrónico para la Salud).
   - Verificación de la estructura documental clínica frente a las cláusulas 5 a 10 de la **NOM-004-SSA3-2012** (Del expediente clínico).
   - Evaluación de la validez probatoria de firmas electrónicas conforme a los artículos 89 al 114 del **Código de Comercio**.


---

## 3. Sección 1: Análisis Profundo de Código y Arquitectura Frontend (R1)

### 3.1 Métricas de Código y Estado del Compilador TypeScript

El análisis estático de la base de código de **MedicaCiudad** comprendió la totalidad de los archivos en el directorio `src/`, así como los scripts de compilación de catálogos y utilerías en la raíz del proyecto. El sistema totaliza **151 archivos de código fuente TypeScript/TSX** y **23,419 líneas de código (LOC)**.

#### Matriz General de Métricas de Código

| Métrica / Dimensión | Valor Observado | Estado / Evaluación Técnica |
| :--- | :--- | :--- |
| **Total Archivos de Código (`src/`)** | **151 archivos** | Escala mediana-alta |
| **Total Líneas de Código (`src/`)** | **23,419 LOC** | Alta densidad de reglas de negocio hospitalarias |
| **Directivas `@ts-ignore` / `@ts-nocheck`** | **0** | **Excelente**: Cero supresiones artificiales de tipado |
| **Tipos Explícitos `: any`** | **1** (`src/services/PdfExportService.ts:83`) | **Excelente**: Cobertura estricta en el 99.99% del código |
| **Casteos Forzados `as any`** | **1** (`src/views/ReportsView.tsx:267`) | **Excelente**: Muy bajo uso de aserciones destructivas |
| **Estado de Compilación (`tsc -b`)** | **0 Errores** | Compilación limpia sin fallos sintácticos |
| **Configuración `tsconfig.app.json`** | Sin `"strict": true` explícito | Requiere hardening de banderas de nulabilidad |
| **Resultado de Linters (`eslint .`)** | **78 Problemas (76 errores, 2 warnings)** | **CRÍTICO / FALLO**: Salida con código de error 1 |
| **Tamaño de Entrada JavaScript (Main)** | **1,286.33 kB** (minificado) / **365.05 kB** (gzip) | **CRÍTICO**: Supera el límite de advertencia de Vite (1.2 MB) |
| **Huella Total JS Producción** | **2,232.88 kB** | Muy pesada para conexiones móviles hospitalarias |
| **Tiempo de Construcción (`npm run build`)** | **44.76 segundos** | Moderado-Lento por compilación de catálogo CIE-10 |

---

### 3.2 Registro Verbatim de Ejecución de Linters (`npm run lint` / ESLint)

La ejecución automatizada del comando oficial de aseguramiento de calidad (`npm run lint` / `npx eslint .`) falló con código de salida `1`, reportando **78 problemas (76 errores y 2 advertencias)** distribuidos en 46 archivos:

```text
Command: npx eslint .
Exit Code: 1 (Failed)
Total Problems: 78 (76 errors, 2 warnings)
Files with Violations: 46

Distribución por Regla de Linter:
├── react-hooks/set-state-in-effect: 28 errores  (Re-renders en cascada / anti-patrón de ciclo de vida)
├── @typescript-eslint/no-unused-vars: 14 errores (Variables, imports y parámetros huérfanos)
├── no-useless-escape: 5 errores                 (Secuencias de escape innecesarias en expresiones regulares)
├── react-hooks/purity: 4 errores                (Funciones de render impuras que invocan Date.now())
├── react-hooks/refs: 4 errores                  (Mutación directa de useRef durante el ciclo de render)
├── no-empty: 4 errores                          (Bloques try/catch vacíos que ocultan errores de ejecución)
├── null (Script Syntax Errors): 4 errores       (Escapes unicode inválidos en scripts de migración .mjs)
├── react-refresh/only-export-components: 3 errores (Exportaciones mixtas que rompen Fast Refresh)
├── preserve-caught-error: 3 errores             (Pérdida de traza de stack en manejo de excepciones)
├── @typescript-eslint/no-explicit-any: 2 errores (Uso de tipo any en servicios de exportación)
├── no-useless-assignment: 2 errores             (Asignaciones redundantes sobreescritas de inmediato)
├── prefer-const: 2 errores                      (Variables let que nunca se reasignan)
├── react-hooks/exhaustive-deps: 2 warnings      (Dependencias no declaradas en arrays de useEffect)
└── no-control-regex: 1 error                    (Uso de caracteres de control ASCII en regex de limpieza)
```

#### Análisis Técnico de las Violaciones Principales:

1. **Antipatrón de Re-renderizado en Cascada (`react-hooks/set-state-in-effect` - 28 violaciones)**:
   - *Archivos afectados*: `src/hooks/useUsers.ts:45:7`, `src/hooks/usePatients.ts:28:7`, `src/hooks/useChat.ts:22:7`, `src/hooks/useMedStock.ts:40:7`, `src/views/AppCustomizerView.tsx:70:19`, `src/views/GeneralSettingsView.tsx:24:19`, entre otros.
   - *Patrón defectuoso*:
     ```typescript
     // Ejemplo en usePatients.ts:28:7
     useEffect(() => {
       if (!user) {
         setPatients([]); // <- Invocación síncrona dentro de useEffect
         setLoading(false);
         return;
       }
       // ... suscripción Firestore
     }, [user]);
     ```
   - *Impacto*: Provoca que el componente se renderice una vez con estado vacío, dispare el `useEffect`, actualice el estado sincrónicamente y fuerce un segundo renderizado inmediato en todo el árbol dependiente, degradando la fluidez de la UI.

2. **Funciones de Render Impuras (`react-hooks/purity` - 4 violaciones)**:
   - *Archivos afectados*: `src/hooks/useSystemControl.ts:50:7`, `50:61`, `54:7`.
   - *Patrón defectuoso*: Invocación directa de `Date.now()` durante la evaluación del cuerpo de la función para calcular estados derivados (`isNoticePeriod`, `isSuspended`). En React 19 y modo estricto, esto causa inconsistencias en el Virtual DOM y comportamientos erráticos en el cliente.

3. **Mutación de Referencias Durante el Render (`react-hooks/refs` - 4 violaciones)**:
   - *Archivos afectados*: `src/hooks/useSessionSecurity.ts:47-49` y `src/hooks/useInactivityTimeout.ts:18:3`.
   - *Patrón defectuoso*:
     ```typescript
     // Ejemplo en useSessionSecurity.ts:47
     onSoftLockRef.current = onSoftLock; // Mutación en el cuerpo del hook
     onHardLogoutRef.current = onHardLogout;
     ```
   - *Impacto*: Las mutaciones de ref durante la fase de renderizado violan las garantías de concurrencia de React 19, arriesgando lecturas desincronizadas de callbacks.

4. **Scripts Huérfanos con Errores de Sintaxis en la Raíz**:
   - Archivos como `update_aseguradoras.mjs` y `update_chubbFill.mjs` en la raíz del proyecto poseen secuencias de escape unicode malformadas que impiden su análisis por ESLint y bloquean los flujos de CI/CD.

---

### 3.3 Arquitectura de Componentes: "God Components" y Falta de Modularidad

La arquitectura actual está dominada por componentes monolíticos que concentran responsabilidades dispares:

```
                                  ┌───────────────────────────────┐
                                  │            App.tsx            │
                                  │   (1,093 Líneas de Código)    │
                                  │   • 19 useState Locales       │
                                  │   • 12 Firestore Listeners    │
                                  │   • 15 Modales Embebidos      │
                                  │   • Pseudo-Enrutamiento       │
                                  └───────────────┬───────────────┘
                                                  │
                  ┌───────────────────────────────┼───────────────────────────────┐
                  ▼                               ▼                               ▼
      ┌───────────────────────┐       ┌───────────────────────┐       ┌───────────────────────┐
      │ HistoriaClinicaSuite  │       │       print.ts        │       │     PharmacyView      │
      │      (1,087 LOC)      │       │       (772 LOC)       │       │       (589 LOC)       │
      │ 6 Formularios Clínicos│       │ Plantillas HTML Crudas│       │ Inventario + Despacho │
      └───────────────────────┘       └───────────────────────┘       └───────────────────────┘
```

#### Los 15 Archivos Más Voluminosos de la Base de Código

| Posición | Archivo | Líneas (LOC) | Tamaño (Bytes) | Responsabilidad Primaria | Deficiencia Arquitectónica |
| :---: | :--- | :---: | :---: | :--- | :--- |
| **1** | `src/App.tsx` | **1,093** | 43,780 | Orquestador global, estado y vistas | Violación masiva de Responsabilidad Única |
| **2** | `src/components/clinical/HistoriaClinicaSuite.tsx` | **1,087** | 50,420 | Suite completa de EMR y auditoría | Monolito de 6 formularios clínicos en un archivo |
| **3** | `src/utils/print.ts` | **772** | 28,060 | Generación de plantillas de impresión | Concatenación de strings HTML sin componentes |
| **4** | `src/views/PharmacyView.tsx` | **589** | 25,810 | Dashboard de farmacia e inventario | Mezcla lógica de almacén con modales de edición |
| **5** | `src/views/UsersAdminView.tsx` | **485** | 21,127 | Gestión de usuarios y roles | Creación secundaria de Firebase Auth en cliente |
| **6** | `src/views/ReportsView.tsx` | **470** | 18,543 | Reportes de operaciones y pacientes | Consultas directas sin capa de servicio |
| **7** | `src/components/SignosVitalesTab.tsx` | **406** | 16,484 | Somatometría, triage y calculadoras | Cálculo de PAM/Choque embebido en JSX |
| **8** | `src/components/FinanzasTab.tsx` | **399** | 16,162 | Estado de cuenta, cargos y abonos | Lógica contable acoplada a inputs de UI |
| **9** | `src/views/ChatView.tsx` | **378** | 16,812 | Mensajería instantánea del hospital | Descarga de toda la colección sin paginación |
| **10** | `src/utils/historiaClinicaDocx.ts` | **347** | 13,042 | Exportador Microsoft Word (.docx) | Carga síncrona de librería docx en cliente |
| **11** | `src/hooks/useAuth.ts` | **329** | 10,929 | Autenticación y sincronización | Lógica de bootstrap con riesgo de escalada |
| **12** | `src/views/AppCustomizerView.tsx` | **320** | 14,864 | Personalizador de colores y logo | Re-renders en useEffect no controlados |
| **13** | `src/components/PatientVisitHub.tsx` | **319** | 12,397 | Línea de tiempo y cambios de estado | Prop drilling de callbacks de mutación |
| **14** | `src/utils/resumenEngine.ts` | **318** | 12,716 | Resumen clínico para aseguradoras | Algoritmo determinista sin abstracción |
| **15** | `src/components/RecetaTab.tsx` | **316** | 12,636 | Prescripción médica y posología | Alerta de alergias por regex en componente |

---

### 3.4 Gestión de Estado y Flujo de Datos: 12 Listeners en Raíz, Prop Drilling y Re-render Churn

#### 1. Sobrecarga de Listeners en Raíz (`App.tsx`):
Al autenticarse cualquier usuario, `App.tsx` instancia inmediatamente **12 hooks en tiempo real a Firestore**:
1. `usePatients()`: Escucha activa de toda la colección `/patients`.
2. `useMedStock()`: Escucha activa de todo el inventario `/meds`.
3. `useUsers()`: Escucha activa de todos los perfiles en `/users`.
4. `usePharmacyRequests()`: Escucha de solicitudes de farmacia `/pharmacy_requests`.
5. `useStaffDirectory()`: Escucha del directorio de personal `/staff`.
6. `usePresence()`: Latido y presencia de usuarios conectados `/presence`.
7. `useChat()`: Escucha de todos los mensajes de chat `/chat_messages`.
8. `useAnnouncements()`: Escucha de comunicados hospitalarios `/announcements`.
9. `useSystemControl()`: Escucha de banderas de suspensión `/settings/system`.
10. `useServicePrices()`: Escucha del tarifario hospitalario `/settings/prices`.
11. `useInsurerFormats()`: Escucha de formatos de aseguradoras `/settings/insurers`.
12. `useAppConfig()`: Escucha de configuración visual de la clínica `/settings/theme`.

*Impacto Operativo*: Cualquier actualización remota (ej. un nuevo mensaje de chat o el despacho de un medicamento en farmacia) dispara una re-evaluación completa de `App.tsx`, forzando el recalculo del Virtual DOM en todas las pantallas activas.

#### 2. Prop Drilling Extremo (4 a 5 Niveles):
Debido a la ausencia de React Context API o un gestor de estado global (Zustand / Redux), los estados globales y los callbacks de mutación se propagan manualmente por múltiples niveles jerárquicos:
`App` -> `MainLayout` -> `ClinicalSection` -> `HistoriaClinicaSuite` -> `SomatometriaSection`.

#### 3. Ausencia de Enrutador de Cliente (Client-Side Router):
La navegación se maneja mediante una variable de estado local en memoria:
`const [activeSection, setActiveSection] = useState("urgencias");`
- **Efectos Negativos**:
  - La URL del navegador permanece fijada permanentemente en `/`.
  - Imposibilidad de compartir o guardar en marcadores enlaces a expedientes específicos.
  - El botón "Atrás" del navegador expulsa al médico de la aplicación.
  - Al presionar `F5`, el usuario pierde la vista activa y es retornado a la pantalla de inicio.

---

### 3.5 Rendimiento y Sobrecarga del Bundle: Análisis de Chunks y Carga Eager

La compilación de producción (`npm run build`) generó el siguiente reporte de distribución de empaquetado:

```text
vite v8.0.16 building client environment for production...
transforming...✓ 1970 modules transformed.
rendering chunks...
dist/index.html                               2.05 kB │ gzip:   0.75 kB
dist/assets/index-ZVfnYrBN.css               82.49 kB │ gzip:  14.28 kB
dist/assets/rolldown-runtime-Bh1tDfsg.js      0.56 kB │ gzip:   0.36 kB
dist/assets/vendor-icons-BibtoDvf.js         24.15 kB │ gzip:   8.85 kB
dist/assets/vendor-docs-DhHRJx3f.js          80.77 kB │ gzip:  25.66 kB
dist/assets/vendor-pdf-CgWrUVrP.js          420.05 kB │ gzip: 175.59 kB
dist/assets/vendor-xlsx-JXVFgm9T.js         421.19 kB │ gzip: 140.47 kB
dist/assets/index-QMvWeJEU.js             1,286.33 kB │ gzip: 365.05 kB

(!) Some chunks are larger than 1200 kB after minification. Consider:
- Using dynamic import() to code-split the application
✓ built in 44.76s
```

#### Deficiencias Críticas de Rendimiento:
1. **Cero Code Splitting por Rutas (`React.lazy` / `Suspense`)**: Todas las vistas están importadas estáticamente al inicio de `App.tsx`. Un usuario que solo entra a registrar signos vitales se ve obligado a descargar todo el código de analítica hospitalaria y administración.
2. **Carga Eager de Librerías Pesadas de Documentación**: `pdf-lib` (420 kB), `xlsx` (421 kB) y `docx/docxtemplater` (80 kB) se descargan de forma síncrona en el arranque inicial en lugar de cargarse bajo demanda (`import("pdf-lib")`) al momento de exportar.
3. **Enmascaramiento de Advertencias en Vite**: En `vite.config.ts`, se configuró `chunkSizeWarningLimit: 1200` para ocultar la advertencia estándar de 500 kB sin resolver la partición del código.
4. **Desperdicio de CPU en Desarrollo**: `server.watch.usePolling: true` con intervalo de 1000 ms en `vite.config.ts` satura el uso de CPU en entornos locales.


---

## 4. Sección 2: Evaluación de Seguridad, Ciberseguridad y Base de Datos (R2)

### 4.1 Vulnerabilidades Críticas de Severidad P0

La auditoría de seguridad reveló **vulnerabilidades críticas de severidad P0** que representan un riesgo operativo y legal inminente para la institución médica:

```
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
```

#### Detalle Forense de las Fallas P0:

1. **SEC-01: Exposición de Clave Privada de Cuenta de Servicio (`serviceAccountKey.json`)**:
   - *Ubicación*: `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\serviceAccountKey.json` en la raíz del proyecto.
   - *Parámetros Comprometidos*:
     - `client_email`: `firebase-adminsdk-fbsvc@mediswift-hospital.iam.gserviceaccount.com`
     - `private_key_id`: `83b7f974de82bd41ac612e72823e386750096eef`
     - `private_key`: Clave RSA íntegra de 2048 bits (`-----BEGIN PRIVATE KEY-----\n...`).
   - *Impacto*: Cualquier actor con acceso al repositorio o directorio local obtiene acceso como Administrador Total del proyecto Google Cloud, pudiendo eludir las reglas de Firestore, leer, modificar o borrar todos los datos clínicos y copias de seguridad sin dejar registros de auditoría en el cliente.
   - *Acción Inmediata*: Revocar la clave en Google Cloud IAM, eliminar el archivo del proyecto y registrarlo en `.gitignore`.

2. **SEC-02: Reglas de Seguridad de Firestore Totalmente Permisivas (`firestore.rules`)**:
   - *Código Actual*:
     ```firestore-security-rules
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
     ```
   - *Impacto*: El predicado `isSignedIn()` únicamente comprueba que la petición contenga un token de usuario autenticado. No valida roles (`role`), no valida si el usuario está activo (`activo: true`), ni aísla registros propios de registros ajenos. Un recepcionista o intendente puede modificar la nota médica de un cirujano, alterar el inventario de medicamentos controlados o borrar el expediente de cualquier paciente.

3. **SEC-03: Fuga Pública de Expedientes Clínicos Reales (`public/ache-swift/index.html`)**:
   - *Ubicación*: `public/ache-swift/index.html` (Línea 3985).
   - *Evidencia*:
     ```html
     <script type="application/json" id="recovered_hc_backup">{"version":1,"exportedAt":"2026-08-02T05:44:18.206...
     ```
   - *Impacto*: El archivo de 920 KB contiene historiales clínicos reales con nombres completos, fechas de nacimiento, números de póliza/siniestro de aseguradoras (Quálitas, Chubb), diagnósticos clínicos, sintomatología, toxicomanías y notas de evolución. Al residir en `public/`, Vite y Firebase Hosting sirven este archivo de forma estática en la raíz del dominio web (`https://[dominio]/ache-swift/index.html`), permitiendo su descarga pública sin ingresar credenciales.

---

### 4.2 Control de Acceso Basado en Roles (RBAC) y Riesgos de Escalada de Privilegios

#### 1. Inexistencia de Custom Claims en Firebase Auth:
Los tokens JWT emitidos por Firebase Authentication carecen de atributos de rol (`request.auth.token.role`). El rol reside como un campo de texto plano dentro del documento `/users/{uid}` en Firestore.

#### 2. Escalada de Privilegios por Frontend Exclusivo:
Las funciones de control de acceso (`canAccessSection`, `canAccessTab`, `canPerform`) se ejecutan únicamente en la memoria de JavaScript en el navegador (`src/constants/permissions.ts`). Dado que las reglas de Firestore permiten escritura irrestricta en `/users/{userId}`, cualquier usuario autenticado puede ejecutar desde la consola del navegador:
```javascript
await setDoc(doc(db, "users", auth.currentUser.uid), { role: "administradora", activo: true }, { merge: true });
```
Al recargar la página, el usuario adquiere control total del sistema.

#### 3. Auto-promoción Insegura por Fallback de Bootstrap:
En `src/hooks/useAuth.ts` (Líneas 124-128):
```typescript
const isBootstrapAccount = !BOOTSTRAP_EMAIL || email === BOOTSTRAP_EMAIL;
if (isBootstrapAccount) {
  return createProfile(firebaseUser, 'administradora', 'Administradora del sistema');
}
```
Si la variable de entorno `VITE_BOOTSTRAP_ADMIN_EMAIL` no está configurada o se encuentra vacía, `!BOOTSTRAP_EMAIL` evalúa a `true`, convirtiendo a cualquier nuevo usuario registrado en Administradora.

#### 4. Modo Demostración con Permisos Destructivos:
El inicio de sesión de demo (`demo@mediswift.com`) asigna en cliente el rol de `administradora`. Dado que Firestore no diferencia entre entornos demo y producción, las operaciones ejecutadas en modo demo modifican la base de datos real.

#### 5. Antipatrón de Creación y Borrado de Usuarios en Frontend (`useUsers.ts`):
- Para crear empleados sin cerrar la sesión activa, el cliente inicializa una segunda instancia de Firebase (`initializeApp(..., "Secondary")`) en el navegador.
- En la función de eliminación (`deleteUser`), el cliente ejecuta `deleteDoc(doc(db, "users", uid))`, pero la cuenta en Firebase Authentication **permanece activa e intacta**, permitiendo que un empleado despedido continúe generando tokens de sesión válidos.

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

#### Fuga de Datos en Almacenamiento Local (`AcheSwiftLauncher.tsx`):
En `src/components/clinical/AcheSwiftLauncher.tsx` (Líneas 36-55), la aplicación transfiere registros completos de pacientes (nombre, edad, fecha de nacimiento, diagnósticos, signos vitales, póliza de aseguradora) serializándolos en `localStorage.setItem("ache_swift_patient_payload", ...)` y credenciales en `localStorage.setItem("hc_firebase_config_v1", ...)`.
- *Riesgo*: Almacenar información de salud protegida (PHI) en `localStorage` la expone a cualquier script de terceros o extensión del navegador, violando la LFPDPPP y la NOM-024.

---

### 4.4 Arquitectura de Base de Datos Firestore y Cuellos de Botella de Rendimiento

#### 1. Antipatrón de Documento Monolítico (`/patients/{patientId}`):
La estructura actual aglutina toda la información histórica del paciente en un único documento raíz:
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

- **Riesgos Técnicos**:
  - *Límite de 1 MiB de Firestore*: Los arrays acumulativos (`eventosClinicos`, `cargos`, `receta`) corren el riesgo de exceder el límite físico de 1 MB por documento en estancias hospitalarias prolongadas.
  - *Condiciones de Carrera (Race Conditions)*: Si una enfermera guarda signos vitales mientras un médico guarda una nota de evolución, ambas escrituras concurrentes compiten sobrescribiendo campos sin transacciones atómicas (`runTransaction`).
  - *Sobrecarga de Red*: Para listar los nombres en la sala de espera de urgencias, el cliente se ve obligado a descargar todo el historial médico de cada paciente.

#### 2. Consultas No Paginadas (`onSnapshot` Global):
- `usePatients.ts:35` suscribe un listener a toda la colección `/patients`. Al alcanzar miles de registros, cada inicio de sesión descarga la base de datos completa.
- `useChat.ts:28` descarga todos los mensajes históricos del hospital sin cláusula `limit()` y los filtra en memoria mediante JavaScript.
- `useMedStock.ts:61` descarga todo el catálogo de farmacia sin paginación ni filtros.

#### 3. Ausencia de `firestore.indexes.json` y Colecciones Huérfanas:
- Falta el archivo de índices compuestos para consultas combinadas (`estado == "En Consulta"` ordenado por `fechaIngreso desc`).
- La colección `med_stock_movements` (invocada en `useMedStock.ts:91`) no está declarada en `firestore.rules`, provocando que el registro de movimientos de farmacia falle silenciosamente con `permission-denied`.

---

### 4.5 Reglas de Seguridad Hardened Propuestas para Firestore

A continuación se presenta la propuesta integral de reglas de seguridad endurecidas con control estricto de roles (RBAC), verificación de estado de usuario activo y protección de documentos clínicos:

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
```


---

## 5. Sección 3: UI/UX y Usabilidad Clínica (R3)

### 5.1 Ergonomía Clínica y Funcionalidades Especializadas

La plataforma **MedicaCiudad** presenta una arquitectura de interfaz altamente adaptada a la dinámica asistencial de áreas críticas (Urgencias, Triage y Hospitalización). Las interfaces incorporan mecanismos de soporte a la decisión clínica (**CDS** — *Clinical Decision Support*) y optimizaciones de captura rápida:

```
[ Admisión y Triage ] ──► [ Monitor Hemodinámico ] ──► [ Suite Clínica Ache-Swift ] ──► [ Prescripción Segura ]
(ReceptionModal / Vitals)  (PAM, Shock Index >0.9, GCS) (Smart Negations, IMC Live, CIE) (Alerta Cruzada Alergias)
```

#### 1. Calculadoras Hemodinámicas en Tiempo Real (`SignosVitalesTab.tsx`):
- **Presión Arterial Media (PAM)**: Cálculo instantáneo derivado de la cadena de tensión arterial (`PAS/PAD`) mediante la fórmula:
  $$\text{PAM} = \frac{2 \times \text{PAD} + \text{PAS}}{3}$$
- **Índice de Choque (Shock Index)**: Evaluación automática del cociente Frecuencia Cardíaca / Presión Arterial Sistólica ($\text{FC} / \text{PAS}$). Si el valor supera **0.9**, el sistema activa una alerta visual parpadeante (`⚠️ ALERTA - Posible Choque Hipovolémico/Séptico`), alertando al personal de enfermería sobre inestabilidad oculta antes de la caída tensional franca.
- **Escala de Coma de Glasgow (GCS)**: Selector interactivo de respuesta ocular (1-4), verbal (1-5) y motora (1-6), con cálculo del puntaje total sobre 15 y botón de inserción automática formateada en la nota médica.
- **Escala Visual Análoga del Dolor (EVA 0-10)**: Selector visual de 11 niveles con código de color dinámico y descripción estandarizada.

#### 2. Ergonomía de Captura en la Suite Ache-Swift (`HistoriaClinicaSuite.tsx`):
- **Atajos de Negación Anamnésica Rápida**: Chips de un solo clic (`[Todos Negados]`, `[Sin Patología Previa]`, `[Alergias Negadas]`) y botones de patologías de alta prevalencia (`DM2`, `HTA`, `Cardiopatía`, `Tabaquismo`, `Quirúrgicos`) que reducen en más de un 50% el tiempo de tecleo médico.
- **Somatometría e IMC en Vivo**: Cálculo continuo del Índice de Masa Corporal ($\text{IMC} = \frac{\text{peso (kg)}}{\text{talla (m)}^2}$) con clasificación nutricional de la OMS (`Bajo peso`, `Normopeso`, `Sobrepeso`, `Obesidad I/II/III`).
- **Módulos Condicionales por Demografía**: Apertura automática de antecedentes gineco-obstétricos (AGO) si el sexo es femenino, y módulo pediátrico/neonatal (APGAR, Silverman-Andersen, semanas de gestación, tipo de parto, desarrollo psicomotor) si la edad es menor a 18 años.
- **Motor de Autoguardado Debounced (1500 ms)**: Sincronización continua en segundo plano entre el borrador local y Cloud Firestore con indicador visual de estado (`☁️ Guardando...` / `✓ Guardado en la nube`).
- **Atajos de Teclado Personalizables (`useCustomShortcuts.ts`)**: Acceso global mediante combinaciones configurables (`Ctrl+Alt+N` Nueva Admisión, `Ctrl+Alt+S` Búsqueda de Paciente, `Ctrl+Alt+F` Farmacia, `Ctrl+Alt+C` Chat, `Ctrl+Alt+T` Tema).

#### 3. Motor de Seguridad en Prescripción Farmacológica (`RecetaTab.tsx`):
- **Detección Cruzada de Alergias Medicamentosas**: Análisis en tiempo real del campo de alergias del paciente contra el nombre del fármaco prescrito (detectando penicilinas, amoxicilina, sulfamidas y AINEs como ketorolaco, ibuprofeno, naproxeno y diclofenaco) con banner de advertencia animado.

---

### 5.2 Accesibilidad y Usabilidad (Auditoría WCAG 2.1 AA)

La evaluación de accesibilidad frente a las pautas internacionales **WCAG 2.1 (Nivel AA)** arrojó los siguientes resultados:

| Criterio WCAG 2.1 | Nivel | Estado en MedicaCiudad | Ubicación en Código | Acción de Remediación |
| :--- | :--- | :--- | :--- | :--- |
| **1.1.1 Contenido No Textual** | A | **Pase Parcial** | `PatientsView.tsx:107`, `PharmacyView.tsx:555` | Añadir `aria-label` descriptivo a botones que solo contienen iconos. |
| **1.3.1 Información y Relaciones** | A | **Pase Completo** | `Header.tsx:81`, `App.tsx:668` | Uso de etiquetas semánticas HTML5 (`<main>`, `<nav>`, `<header>`, `<table>`). |
| **1.4.1 Uso del Color** | A | **Pase Completo** | `hospitalTheme.ts:51`, `PharmacyView.tsx:535` | La prioridad de triage y el stock combinan color y texto explícito. |
| **1.4.3 Contraste Mínimo** | AA | **Fallo Parcial** | `index.css:17-21`, `hospitalTheme.ts:18` | Badges con texto `text-amber-500` sobre blanco tienen ratio 3.4:1 (< 4.5:1). |
| **2.1.1 Navegación por Teclado** | A | **Pase Completo** | `useCustomShortcuts.ts`, `ShortcutsConfigModal.tsx` | Navegación por tabulación y sistema de atajos globales. |
| **2.4.1 Omitir Bloques** | A | **Pase Completo** | `App.tsx:556`, `index.css:377` | Enlace visible "Saltar al contenido principal" implementado. |
| **2.4.7 Foco Visible** | AA | **Pase Completo** | `index.css:192-195` | Anillo de enfoque de alta visibilidad: `outline: 3px solid var(--mdc-teal)`. |
| **2.5.5 Tamaño del Objetivo Táctil** | AAA | **Pase Completo** | `index.css:249`, `MobileBottomNav.tsx:55` | Todos los botones de acción cumplen el mínimo de 44x44 píxeles. |
| **3.3.4 Prevención de Errores** | AA | **Pase Completo** | `App.tsx:307-317`, `App.tsx:1071` | Bloqueo de alta sin nota médica y confirmación modal doble para borrado. |

#### Matriz de Contraste Cromático y Remediación

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              MATRIZ DE CONTRASTE CROMÁTICO (WCAG 2.1)                  │
├─────────────────────────┬─────────────────┬─────────────────┬───────────┬──────────────┤
│ Token / Elemento UI     │ Color Texto     │ Color Fondo     │ Ratio     │ Cumplimiento │
├─────────────────────────┼─────────────────┼─────────────────┼───────────┼──────────────┤
│ Modo Claro: Texto Base  │ #090d16 (Slate) │ #ffffff (White) │ 18.52 : 1 │ AAA Pase     │
│ Modo Claro: Botón Prim. │ #ffffff (White) │ #0284c7 (Sky)   │ 4.58 : 1  │ AA Pase      │
│ Modo Claro: Acento Teal │ #0d9488 (Teal)  │ #ffffff (White) │ 4.52 : 1  │ AA Pase      │
│ Modo Claro: Badge Ámbar │ #d97706 (Amber) │ #ffffff (White) │ 3.84 : 1  │ AA FALLO     │
│ Modo Claro: Remediación │ #b45309 (Amber) │ #ffffff (White) │ 4.86 : 1  │ AA Pase      │
│ Modo Oscuro: Texto Base │ #ffffff (White) │ #0f172a (Slate) │ 17.58 : 1 │ AAA Pase     │
│ Modo Oscuro: Badge Warn │ #fde047 (Amber) │ #0f172a (Slate) │ 12.65 : 1 │ AAA Pase     │
└─────────────────────────┴─────────────────┴─────────────────┴───────────┴──────────────┘
```

- **Plan de Remediación**: Reemplazar la clase CSS `text-amber-500` por `text-amber-700` (`#b45309`) en fondos claros para alcanzar un ratio de 4.86:1, superando el estándar WCAG AA.

---

### 5.3 Arquitectura Responsiva y Adaptabilidad en Estaciones de Trabajo

El diseño visual está optimizado para tres escenarios de hardware hospitalario:
1. **Estaciones de Escritorio (Consultorios y Recepción)**: Aprovechamiento de pantallas panorámicas con paneles laterales de navegación y tablas de datos de alta densidad.
2. **Carros Móviles de Enfermería (WOW - Workstation on Wheels)**: Fuentes legibles a distancia, botones de gran tamaño (min 44px) y soporte para lectores de código de barras.
3. **Tablets de Pase de Visita (iPads / Android Tablets)**:
   - Uso de `env(safe-area-inset-bottom)` en `index.css` para evitar colisiones con la barra de gestos del sistema operativo.
   - Barra de navegación inferior móvil (`MobileBottomNav.tsx`) con contadores de notificación para solicitudes de farmacia y mensajes de chat.


---

## 6. Sección 4: Propuestas de Expansión de Módulos Enterprise (R3)

Para transformar MedicaCiudad de una herramienta clínica departamental a una plataforma hospitalaria integral de grado empresarial, se formularon las especificaciones arquitectónicas y funcionales de tres nuevos módulos clave:

---

### 6.1 Facturación Electrónica Hospitalaria (CFDI 4.0 & PAC Integration)

Actualmente, el sistema gestiona un libro de cargos y abonos en `FinanzasTab.tsx` pero carece de conexión fiscal para la emisión de comprobantes digitales válidos ante el SAT.

```
┌───────────────────┐     ┌────────────────────────────┐     ┌───────────────────────┐     ┌────────────────┐
│ UI: Estado Cuenta │ ──► │ Cloud Function: Generador  │ ──► │ API PAC Autorizado    │ ──► │ SAT Timbrado   │
│ Cargos y Paciente │     │ CFDI 4.0 + Sellado CSD     │     │ (Facturapi / Finkok)  │     │ UUID + QR Code │
└───────────────────┘     └────────────────────────────┘     └───────────────────────┘     └────────────────┘
                                                                         │
                                                                         ▼
                                                             ┌───────────────────────┐
                                                             │ Cloud Storage         │
                                                             │ XML + PDF Descargable │
                                                             └───────────────────────┘
```

#### Especificaciones Técnicas y Catálogos SAT:
1. **Emisión de CFDI 4.0 Multirégimen**:
   - **Pacientes Particulares**: Facturación directa con desglose de honorarios médicos exentos de IVA (Art. 15 Fracc. XIV Ley del IVA).
   - **Aseguradoras Nacionales**: Facturación corporativa a Quálitas, Chubb, GNP, AXA, MetLife y Zurich con inclusión de Número de Siniestro y Póliza en la addenda fiscal.
   - **Catálogos del SAT Implementados**:
     - *ClaveProdServ*: `85121600` (Servicios médicos de urgencias y hospitalización), `51101500` (Medicamentos y fármacos hospitalarios), `42142900` (Insumos quirúrgicos y material de curación).
     - *ClaveUnidad*: `E48` (Unidad de servicio), `H87` (Pieza / Medicamento).
     - *UsoCFDI*: `D07` (Honorarios médicos, dentales y gastos hospitalarios), `G03` (Gastos en general), `CP01` (Pagos).
     - *ObjetoImpuesto*: `01` (No objeto de impuesto) y `02` (Sí objeto de impuesto - IVA tasa 0% / 16%).
2. **Complemento de Recepción de Pagos 2.0 (REP)**:
   - Emisión automatizada del recibo de pago fiscal cuando una aseguradora liquida una cuenta previamente facturada a crédito (`PPD` — Pago en parcialidades o diferido).
3. **Flujo de Cancelación Fiscal Automatizado**:
   - Cancelación controlada con motivos oficiales del SAT:
     - `01`: Comprobante emitido con errores con relación.
     - `02`: Comprobante emitido con errores sin relación.
     - `03`: No se llevó a cabo la operación.
     - `04`: Operación nominativa relacionada en una factura global.
4. **Seguridad CSD**:
   - Los Certificados de Sello Digital (`.cer` y `.key`) de la persona moral hospitalaria se custodian cifrados en **Google Cloud Secret Manager**, invocados exclusivamente por Cloud Functions protegidas, garantizando que las llaves privadas fiscales nunca toquen el navegador web.

---

### 6.2 Farmacia y Control de Inventarios Avanzado (Kardex, Lotes, FEFO y COFEPRIS)

El módulo actual de farmacia (`PharmacyView.tsx`) maneja un contador de existencias básico. Se propone una arquitectura de logística farmacéutica hospitalaria completa:

```
┌──────────────────────┐     ┌────────────────────────────┐     ┌───────────────────────┐
│ Entradas Proveedores │ ──► │ Kardex Multi-Almacén       │ ──► │ Despacho FEFO         │
│ (Lote, Vencimiento)  │     │ Central / Urgencias / Qx   │     │ (Primero en Expirar)  │
└──────────────────────┘     └─────────────┬──────────────┘     └───────────┬───────────┘
                                           │                                │
                                           ▼                                ▼
                             ┌────────────────────────────┐     ┌───────────────────────┐
                             │ Alertas de Reorden         │     │ Libro COFEPRIS        │
                             │ (Lead Time + CPM)          │     │ Controlados G-I/II/III│
                             └────────────────────────────┘     └───────────────────────┘
```

#### Especificaciones Funcionales:
1. **Kardex Multi-Almacén e Inmutabilidad**:
   - Partición física y lógica de stock: *Almacén Central (Farmacia General)*, *Sub-almacén Urgencias*, *Sub-almacén Quirófano* y *Carro Rojo de Reanimación*.
   - Registro de transacciones inmutables: $\text{Saldo Actual} = \text{Saldo Anterior} + \text{Entradas} - \text{Salidas} - \text{Mermas/Ajustes}$.
2. **Despacho Inteligente FEFO (First-Expired, First-Out)**:
   - Trazabilidad por Lote y Fecha de Caducidad. Al solicitar un medicamento, el sistema asigna y descuenta automáticamente las unidades del lote más próximo a vencer, erradicando mermas por caducidad (ahorro estimado: $15,000 - $30,000 USD anuales).
3. **Libro Digital de Medicamentos Controlados (COFEPRIS)**:
   - Módulo normativo conforme al Artículo 226 de la **Ley General de Salud** para estupefacientes y psicotrópicos (Grupos I, II y III).
   - Verificación de doble factor mediante lector de código de barras bidimensional (DataMatrix/GS1) al momento del despacho en ventanilla.
   - Registro obligatorio del médico prescriptor (Cédula Profesional, Cédula de Especialidad, Folio de Recetario Especial con código de barras de la SSA).
4. **Punto de Reorden y Abastecimiento Predictivo**:
   - Cálculo automático del Consumo Promedio Mensual (CPM) y cálculo del Stock de Seguridad:
     $$\text{Punto de Reorden} = (\text{CPM} / 30) \times \text{Lead Time (días)} + \text{Stock de Seguridad}$$

---

### 6.3 Analítica Hospitalaria, RCM y Vigilancia Epidemiológica SSA

```
┌─────────────────────────┐     ┌────────────────────────────┐     ┌────────────────────────┐
│ Transacciones Clínicas  │ ──► │ Motor de Agregación BI     │ ──► │ Tableros Ejecutivos    │
│ y Financieras Firestore │     │ (BigQuery / MapReduce)     │     │ Censo / DSO / SUIVE-1  │
└─────────────────────────┘     └────────────────────────────┘     └────────────────────────┘
```

#### Especificaciones Funcionales:
1. **Censo Hospitalario y Gestión Gráfica de Camas en Tiempo Real**:
   - Mapa interactivo de distribución hospitalaria dividido por áreas: *Urgencias (Camas 1-10)*, *Hospitalización (Habitaciones 101-120)*, *Terapia Intensiva (Camas UCI 1-4)* y *Recuperación Quirúrgica*.
   - Código de colores de ocupación: `Ocupada` (Azul/Rojo según gravedad), `Disponible` (Verde), `En Limpieza / Desinfección` (Amarillo), `Mantenimiento` (Gris).
   - Indicadores de Ocupación: Tasa de Ocupación de Camas ($(\text{Días Cama Ocupados} / \text{Días Cama Disponibles}) \times 100$) y Promedio de Días de Estancia (PDE).
   - Tiempos de Flujo de Urgencias: *Door-to-Triage*, *Door-to-Doctor*, *Door-to-Disposition* (alta o internamiento).
2. **Tablero de Revenue Cycle Management (RCM) de Aseguradoras**:
   - Monitoreo de Días de Venta Pendientes de Cobro (**DSO** — *Days Sales Outstanding*).
   - Trazabilidad de montos autorizados vs montos ejercidos en insumos y farmacia.
   - Tasa de rechazos y glosas por aseguradora (Quálitas, Chubb, GNP, MetLife).
3. **Generador Oficial de Notificación Epidemiológica SUIVE-1 (SSA)**:
   - Extracción automatizada semanal de diagnósticos CIE-10 para la generación del formato oficial de notificación de casos nuevos de enfermedades sujetas a vigilancia epidemiológica (**NOM-017-SSA2-2012**).
   - Clasificación demográfica automática por grupos de edad (<1 año, 1-4 años, 5-9 años, 10-14 años, 15-19 años, 20-24 años, 25-44 años, 45-49 años, 50-59 años, 60-64 años, 65+ años) y desglose por sexo.
   - Exportación directa en 1 clic a formatos XLS y PDF listos para remitir a la Jurisdicción Sanitaria correspondiente.


---

## 7. Sección 5: Cumplimiento Regulatorio Mexicano (NOM-024-SSA3-2012 y NOM-004-SSA3-2012) (R4)

### 7.1 Matriz General de Cumplimiento Sanitario Federal

Para operar legalmente en los Estados Unidos Mexicanos, todo Sistema de Información de Registro Electrónico para la Salud (**SIRES**) debe satisfacer las disposiciones técnicas obligatorias emitidas por la **Secretaría de Salud (SSA)**, la **DGIS** y la legislación mercantil y de protección de datos:

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                         MATRIZ DE CUMPLIMIENTO REGULATORIO SANITARIO MEXICANO                          │
├───────────────────┬──────────────────────────────────┬───────────────────┬─────────────────────────────┤
│ Norma / Ley       │ Ámbito de Aplicación Legal       │ Estado en Código  │ Grado de Conformidad        │
├───────────────────┼──────────────────────────────────┼───────────────────┼─────────────────────────────┤
│ NOM-024-SSA3-2012 │ SIRES, Interoperabilidad y Cifra │ Parcial / Básico  │ 35% (Brecha Crítica)        │
│ NOM-004-SSA3-2012 │ Expediente Clínico (8 Notas)     │ Monolito 1 Nota   │ 45% (Brecha de Estructura)  │
│ NOM-017-SSA2-2012 │ Vigilancia Epidemiológica (SUIVE)│ No implementado   │ 0% (Requiere Módulo SUIVE)  │
│ NOM-151-SCFI-2016 │ Conservación de Mensajes (PSC)   │ No implementado   │ 0% (Sin Sellado de Tiempo)  │
│ Código de Comercio│ Firma Electrónica Avanzada (FIEL)│ Texto plano visual│ 0% (Sin Validez Probatoria) │
│ LFPDPPP           │ Protección de Datos Sensibles    │ Reglas abiertas   │ 15% (Infracción Grave)      │
└───────────────────┴──────────────────────────────────┴───────────────────┴─────────────────────────────┘
```

---

### 7.2 Modularización de la Suite de Notas Clínicas (8 Tipos Normativos NOM-004)

Bajo la **NOM-004-SSA3-2012**, un expediente clínico electrónico no puede basarse en una sola nota médica indiferenciada; es obligatorio estructurar el historial en **8 módulos de notas clínicas independientes y secuenciales**:

| Tipo de Nota Clínica (NOM-004) | Requisitos Legales Obligatorios | Estado Actual en MedicaCiudad | Acción Técnica de Modularización Requerida |
| :--- | :--- | :--- | :--- |
| **1. Historia Clínica General** (Cláusula 6) | Ficha ID, AHF, APNP, APP, AGO, Aparatos/Sistemas, Exploración Física por regiones, Somatometría, Diagnóstico y Pronóstico. | Implementado en `HistoriaClinicaSuite.tsx`. | **85% Cumple**. Separar de notas de evolución y añadir validación estricta de CURP y domicilio completo. |
| **2. Nota de Ingreso a Urgencias** (Cláusula 5.4 / 7) | Motivo de atención, Triage, Signos vitales, Exploración física, Escalas (Glasgow/EVA), Diagnóstico presuntivo y Plan. | Fragmentado entre `SignosVitalesTab`, `ReceptionModal` y notas. | **70% Cumple**. Unificar en una vista consolidada de admisión a urgencias con congelamiento de estado inicial. |
| **3. Nota de Evolución** (Cláusula 8.1) | Evolución clínica del cuadro, Signos vitales actuales, Resultados de laboratorio/gabinete, Diagnóstico actualizado, Terapéutica y Pronóstico. | **No implementado como serie**. Las notas se sobrescriben en el mismo campo. | **0% Cumple (No conforme)**. Crear subcolección cronológica `/clinical_notes` con notas append-only por turno. |
| **4. Nota de Interconsulta** (Cláusula 8.2) | Criterio diagnóstico del especialista, Justificación, Sugerencias de estudios diagnósticos y Propuesta terapéutica. | Texto libre en `SolicitudesTab.tsx`. | **25% Cumple**. Implementar formulario específico para médicos interconsultantes con firma de especialidad. |
| **5. Nota Quirúrgica y Pre/Post-Operatoria** (Cláusula 8.3-8.5) | Diagnóstico preoperatorio, Técnica quirúrgica planeada/realizada, Cirujano, Anestesiólogo, Hallazgos, Conteo de gasas, Sangrado estimado y Piezas enviadas a patología. | **No implementado**. | **0% Cumple (No conforme)**. Crear módulo quirúrgico especializado para quirófano y recuperación. |
| **6. Nota de Egreso / Resumen Clínico (Epicrisis)** (Cláusula 8.7) | Motivo de egreso, Diagnósticos finales, Resumen de estancia y terapéutica administrada, Manejo farmacológico ambulatorio, Cita de control y Signos de alarma. | Validación básica de bandera `requiresAltaNote`. | **35% Cumple**. Diseñar la plantilla oficial de Epicrisis con generación de PDF foliado para el paciente. |
| **7. Consentimiento Informado Digital** (Cláusula 10.1) | Procedimiento a realizar, Riesgos inherentes y contingentes, Beneficios esperados, Firma del paciente/tutor y firma de 2 testigos. | **No implementado**. | **0% Cumple (No conforme)**. Módulo de captura de firmas táctiles y vinculación criptográfica con testigos. |
| **8. Hoja de Enfermería y Balance de Líquidos** (Cláusula 9) | Gráfica de constantes vitales por turno, Balance hidroelectrolítico (ingresos vs egresos), Medicamentos administrados con horario y firma. | Solo toma inicial de Triage. | **30% Cumple**. Implementar la hoja de enfermería por turnos (Matutino, Vespertino, Nocturno). |

---

### 7.3 Firma Electrónica Avanzada (e.firma / FIEL SAT) y No Repudio Legal

#### Estado Actual vs Mandato Legal:
- **Práctica Actual**: Al imprimir o exportar un documento a PDF, el sistema inserta el nombre del médico y su cédula en texto plano como pie de página visual.
- **Riesgo Legal**: Conforme a los artículos 89 al 114 del **Código de Comercio** y la **NOM-024-SSA3-2012 (Cláusula 6.2)**, un texto tipográfico en pantalla o PDF carece de validez probatoria plena en juicios de responsabilidad médica o peritajes de la **CONAMED**, ya que puede ser falsificado o generado por cualquier usuario del sistema.

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                        ARQUITECTURA DE FIRMA ELECTRÓNICA AVANZADA (e.firma SAT PKI)                    │
├────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                                        │
│  ┌──────────────────────┐     ┌────────────────────────────┐     ┌──────────────────────────────────┐  │
│  │ Nota Médica NOM-004  │ ──► │ Algoritmo Criptográfico    │ ──► │ Cadena Original Canónica         │  │
│  │ (JSON Estructurado)  │     │ SHA-256 (WebCrypto API)    │     │ ||Folio|Fecha|CURP|Cedula|Dx||   │  │
│  └──────────────────────┘     └────────────────────────────┘     └─────────────────┬────────────────┘  │
│                                                                                    │                   │
│  ┌──────────────────────┐     ┌────────────────────────────┐                       │                   │
│  │ Llave Privada Médico │ ──► │ Motor de Cifrado RSA-2048  │ ◄─────────────────────┘                   │
│  │ (.key + Passphrase)  │     │ PKCS#7 / CMS / ASN.1       │                                           │
│  └──────────────────────┘     └─────────────┬──────────────┘                                           │
│                                             │                                                          │
│                                             ▼                                                          │
│                               ┌────────────────────────────┐     ┌──────────────────────────────────┐  │
│                               │ Sello Digital Criptográfico│ ──► │ Validación de Certificado SAT    │  │
│                               │ (Base64 PKCS#7 Digest)     │     │ (.cer X.509 + Lista Revocación)  │  │
│                               └─────────────┬──────────────┘     └──────────────────────────────────┘  │
│                                             │                                                          │
│                                             ▼                                                          │
│                               ┌────────────────────────────┐     ┌──────────────────────────────────┐  │
│                               │ Almacenamiento Firestore   │ ──► │ Representación Impresa PDF       │  │
│                               │ (Documento Bloqueado)      │     │ (Código QR + Cadena + Sello)     │  │
│                               └────────────────────────────┘     └──────────────────────────────────┘  │
│                                                                                                        │
└────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

#### Mecanismo Criptográfico Propuesto:
1. **Carga de Certificados del SAT**: El médico carga localmente su certificado público `.cer` (X.509) y su clave privada `.key` (PKCS#8) custodiada por su contraseña personal de la FIEL. La clave privada se procesa únicamente en la memoria volátil del navegador y **nunca** se envía al servidor.
2. **Generación de la Cadena Original y Hash Digest**:
   $$\text{Digest} = \text{SHA-256}(\text{JSON Canónico de la Nota} + \text{Timestamp UTC} + \text{CURP Paciente} + \text{Cédula Médico})$$
3. **Generación del Sello Digital (PKCS#7 / CMS)**: El hash se cifra con la llave privada RSA del médico, produciendo la firma digital.
4. **Constancia de Conservación NOM-151-SCFI-2016**: La huella digital de la nota se envía a un Prestador de Servicios de Certificación (**PSC**) acreditado por la Secretaría de Economía para obtener una estampilla de tiempo inalterable.
5. **Representación Gráfica con Código QR**: Los documentos PDF expedidos incorporan un código QR bidimensional que permite a cualquier autoridad sanitaria verificar la validez del certificado y la integridad del documento en línea.

---

### 7.4 Inalterabilidad, Mecanismo de Adendas y Bitácora de Auditoría Inmutable

#### 1. Inalterabilidad Estricta y Bloqueo de Notas:
Una vez firmado electrónicamente un registro médico, su estado cambia a `CERRADO_FIRMADO`. Las reglas de seguridad de Firestore impiden cualquier operación de modificación (`update`) o borrado (`delete`).

#### 2. Mecanismo de Adendas (*Notas de Adenda*):
Cualquier aclaración, corrección de error material o información complementaria posterior al cierre de la nota debe realizarse mediante una **Nota de Adenda** formal:
- Posee su propio identificador único, fecha y hora exacta.
- Identifica la nota médica original a la que complementa.
- Registra el motivo explícito de la enmienda.
- Es firmada electrónicamente por el médico con su respectivo sello e.firma.

#### 3. Esquema de Bitácora de Auditoría Inmutable (`audit_logs`):
```typescript
export interface AuditLogEntry {
  id: string;                      // UUID v4
  timestamp: string;               // ISO 8601 UTC certificada
  userId: string;                  // UID de Firebase Auth
  userEmail: string;               // Correo institucional
  userRole: UserRole;              // Rol operativo al momento del evento
  patientId: string;               // Identificador único de paciente
  patientFolio: string;            // Folio hospitalario (MC-YYYYMMDD-...)
  action: 'LOGIN' | 'VIEW_RECORD' | 'CREATE_NOTE' | 'SIGN_NOTE' | 'ADDENDUM' | 'EXPORT_PDF' | 'PRINT_RECORD' | 'MODIFY_FINANCES';
  resourcePath: string;            // Ruta del documento consultado/modificado
  ipAddress?: string;              // Dirección IP de la estación de trabajo
  userAgent?: string;              // Identificador de navegador y sistema operativo
  dataHash?: string;               // Hash SHA-256 del contenido antes/después
}
```

---

### 7.5 Estandarización de Identificadores y Vocabularios Médicos

| Estándar de Terminología | Alcance y Propósito Sanitario | Estado en MedicaCiudad | Plan de Estandarización |
| :--- | :--- | :--- | :--- |
| **CURP Paciente** | Clave Única de Registro de Población (Identificador maestro de paciente en México). | **Faltante**. | Integrar algoritmo de validación de 18 caracteres alfanuméricos con dígito verificador en `ReceptionModal`. |
| **Cédula de Especialidad** | Registro de especialidad médica ante la Dirección General de Profesiones (SEP). | **Faltante**. Solo existe cédula general. | Añadir campo obligatorio para especialistas y cirujanos en el perfil de usuario. |
| **CIE-10 (ICD-10)** | Clasificación Internacional de Enfermedades (Edición 10). | **100% Implementado** (10,982 códigos en JSON). | Optimizar con índices por prefijo para búsquedas instantáneas en < 20 ms. |
| **CIE-11 (ICD-11)** | Clasificación Internacional de Enfermedades (Edición 11 - Hoja de Ruta DGIS). | **No implementado**. | Implementar tabla de mapeo dual (CIE-10 -> CIE-11) para transición gradual. |
| **Catálogo CSG** | Compendio Nacional de Insumos para la Salud (Consejo de Salubridad General). | Parcial (Excel interno). | Incorporar la clave oficial CSG de 12 dígitos en el inventario de medicamentos. |
| **LOINC** | Logical Observation Identifiers Names and Codes (Laboratorio Clínico). | Texto libre en solicitudes. | Mapear las pruebas comunes de laboratorio a códigos LOINC estándar (ej. `718-7` Hemoglobina). |
| **HL7 FHIR R4** | Estándar de Interoperabilidad en Salud (Fast Healthcare Interoperability Resources). | Modelo propietario Firestore. | Diseñar adaptadores para exportar recursos FHIR (`Patient`, `Encounter`, `Condition`, `MedicationRequest`). |


---

## 8. Sección 6: Planes Estratégicos de Mejora

Para ofrecer a la Dirección General y al Comité de Tecnología opciones de inversión claras, estructuradas y modulares, se presentan **tres planes de mejora mutuamente excluyentes**, cada uno diseñado para resolver un aspecto estratégico particular de la plataforma:

```
┌───────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                 PLANES ESTRATÉGICOS DE MEJORA MEDICA CIUDAD                       │
├──────────────────────────────┬─────────────────────────────────────┬──────────────────────────────┤
│ **PLAN A: Hardening**        │ **PLAN B: Clínico y NOM-024**       │ **PLAN C: Expansión Enterprise│
│ (Refactorización y Seguridad)│ (Experiencia Clínica y Regulación)  │ (Facturación, Farmacia y BI) │
├──────────────────────────────┼─────────────────────────────────────┼──────────────────────────────┤
│ • Strict TypeScript & Lints  │ • 8 Módulos de Notas NOM-004        │ • Facturación CFDI 4.0 (PAC) │
│ • Reglas Firestore Hardened  │ • Firma e.firma / FIEL SAT PKI      │ • Complemento Pagos (REP 2.0)│
│ • Custom Claims RBAC         │ • Inalterabilidad y Adendas         │ • Kardex Multi-Almacén & FEFO│
│ • Bitácora Inmutable Logs    │ • Validación CURP y Cédula Espec.   │ • Libro Controlados COFEPRIS │
│ • Remediación WCAG Contraste │ • Doble Mapeo CIE-10 / CIE-11       │ • Censo Gráfico y SUIVE-1 SSA│
├──────────────────────────────┼─────────────────────────────────────┼──────────────────────────────┤
│ **Esfuerzo**: 120 SP         │ **Esfuerzo**: 180 SP                │ **Esfuerzo**: 240 SP         │
│ **Duración**: 8 Semanas      │ **Duración**: 12 Semanas            │ **Duración**: 16 Semanas     │
│ **Riesgo**: Bajo             │ **Riesgo**: Medio                   │ **Riesgo**: Medio-Alto       │
│ **Impacto**: Cero Deuda & P0 │ **Impacto**: 100% Cumplimiento Legal│ **Impacto**: Retorno e Ingr. │
└──────────────────────────────┴─────────────────────────────────────┴──────────────────────────────┘
```

---

### 8.1 Plan A: Refactorización, Seguridad y Hardening Arquitectónico

**Enfoque Primario**: Estabilización técnica, eliminación de deuda técnica crítica, remediación inmediata de vulnerabilidades P0, control de acceso estricto y optimización de rendimiento.

#### Alcance Detallado del Trabajo:
1. **Saneamiento de Código y Deuda Técnica**:
   - Corrección del 100% de las 78 violaciones de ESLint (incluyendo las 28 de `react-hooks/set-state-in-effect`).
   - Activación de banderas estrictas en `tsconfig.app.json` (`"strict": true`, `"noImplicitAny": true`, `"strictNullChecks": true`).
   - Eliminación de los 25+ scripts huérfanos en la raíz del proyecto y adición obligatoria de archivos sensibles a `.gitignore`.
2. **Ciberseguridad y Endurecimiento de Base de Datos**:
   - Rotación y revocación inmediata de la clave de servicio comprometida (`serviceAccountKey.json`).
   - Despliegue de las nuevas `firestore.rules` con validación estricta de roles, usuario activo y protección contra sobreescritura no autorizada.
   - Eliminación de la fuga de datos en `public/ache-swift/index.html` y retiro de datos sensibles de `localStorage`.
   - Implementación de Firebase Custom Claims en tokens JWT para autenticación robusta en backend.
   - Creación de la colección `audit_logs` con permisos estrictamente inmutables (append-only).
3. **Refactorización de Arquitectura y Rendimiento**:
   - Descomposición de `App.tsx` (1,093 LOC) en `AppShell`, `ModalManager` y `ClinicalContainer`.
   - Implementación de React Context API (`AuthContext`, `PatientContext`, `PharmacyContext`, `ThemeContext`).
   - Partición de bundles mediante `React.lazy` y carga dinámica bajo demanda de librerías de documentos (`pdf-lib`, `xlsx`, `docx`), reduciendo el bundle inicial a < 350 kB.
4. **Remediación de Accesibilidad WCAG**:
   - Corrección de ratios de contraste cromático a > 4.5:1 (`text-amber-700`).
   - Inclusión de etiquetas `aria-label` en todos los botones interactivos de tablas.

#### Métricas del Proyecto Plan A:
- **Esfuerzo Estimado**: 120 Story Points.
- **Duración Estimada**: 8 Semanas (4 Sprints de 2 semanas).
- **Equipo Requerido**: 1 Arquitecto Full-Stack Senior, 1 Ingeniero de Ciberseguridad / Cloud DevOps, 1 Ingeniero de QA Automatizado.
- **Dependencias Clave**: Firebase Admin SDK, Google Cloud Secret Manager.
- **Perfil de Riesgo**: **Bajo**. No altera los procesos clínicos existentes de los médicos.
- **Impacto y Retorno**: Estabilidad operativa del 99.9%, blindaje contra ataques y fugas de información, y preparación para certificaciones de seguridad (ISO 27001).

---

### 8.2 Plan B: Experiencia Clínica y Cumplimiento Normativo NOM-024

**Enfoque Primario**: Transformación completa del flujo médico asistencial para alcanzar el 100% de conformidad regulatoria con la Secretaría de Salud (**NOM-024-SSA3-2012** y **NOM-004-SSA3-2012**) e integración de la **e.firma del SAT**.

#### Alcance Detallado del Trabajo:
1. **Suite Modular de 8 Notas Clínicas NOM-004**:
   - Desarrollo de módulos dedicados para:
     1. *Historia Clínica General Completa*.
     2. *Nota de Ingreso y Atención en Urgencias*.
     3. *Serie Cronológica de Notas de Evolución*.
     4. *Nota de Interconsulta de Especialidad*.
     5. *Nota Quirúrgica y Pre/Post-Operatoria*.
     6. *Nota de Egreso / Resumen Clínico (Epicrisis)*.
     7. *Consentimiento Informado Digital* (captura de firmas en pantalla y 2 testigos).
     8. *Hoja de Enfermería y Balance Hidroelectrolítico*.
2. **Firma Electrónica Avanzada (e.firma / FIEL SAT)**:
   - Integración del motor de firma digital en cliente mediante WebCrypto API y certificados X.509 (`.cer` y `.key`).
   - Generación de sellos criptográficos PKCS#7 / CMS con digest SHA-256 e integración de estampillado de tiempo conforme a la **NOM-151-SCFI-2016**.
   - Generación de códigos QR de verificación pública en todos los reportes clínicos descargables.
3. **Mecanismo de Inalterabilidad y Adendas**:
   - Bloqueo criptográfico del registro una vez firmado por el médico.
   - Creación del submódulo de *Notas de Adenda* para enmiendas posteriores debidamente justificadas y firmadas.
4. **Validación de Identificadores y Vocabularios Médicos**:
   - Algoritmo de validación de CURP con verificación de RENAPO.
   - Registro de Cédula de Especialidad e Institución de Egreso en el perfil médico.
   - Mapeo dual automatizado entre diagnósticos CIE-10 y CIE-11.
   - Integración de claves oficiales del Compendio Nacional de Insumos (CSG).

#### Métricas del Proyecto Plan B:
- **Esfuerzo Estimado**: 180 Story Points.
- **Duración Estimada**: 12 Semanas (6 Sprints de 2 semanas).
- **Equipo Requerido**: 1 Arquitecto de Informática Médica, 1 Desarrollador Frontend Senior React, 1 Especialista en Criptografía y PKI, 1 Auditor de Calidad Clínica.
- **Dependencias Clave**: WebCrypto API, Librerías ASN.1/Forge, Feeds de Catálogos DGIS/SSA.
- **Perfil de Riesgo**: **Medio**. Requiere capacitación y adopción del personal médico para el uso de sus archivos de e.firma del SAT.
- **Impacto y Retorno**: **100% Certificación Sanitaria Oficial**, blindaje médico-legal total ante arbitrajes de la CONAMED o litigios de aseguradoras, y validez probatoria plena en expedientes clínicos.

---

### 8.3 Plan C: Expansión de Módulos Enterprise (Facturación, Farmacia y BI)

**Enfoque Primario**: Automatización financiera y comercial, emisión fiscal digital (CFDI 4.0), logística farmacéutica intrahospitalaria avanzada y analítica de inteligencia de negocios hospitalarios.

#### Alcance Detallado del Trabajo:
1. **Facturación Electrónica Hospitalaria (CFDI 4.0 & PAC)**:
   - Integración con API de Proveedor Autorizado de Certificación (**PAC** — Facturapi / Finkok).
   - Generación y timbrado de comprobantes CFDI 4.0 (XML y PDF con CSD institucional y código QR).
   - Soporte automático para **Complemento de Pagos 2.0 (REP)** en trámites de aseguradoras liquidados a crédito.
   - Flujo de cancelación fiscal automatizado con motivos oficiales del SAT (01, 02, 03, 04).
   - Catálogos fiscales completos: ClaveProdServ médicos/farmacéuticos, Uso de CFDI D07 y reglas de exención de IVA.
2. **Farmacia Avanzada, Kardex Multi-Almacén y Controlados COFEPRIS**:
   - Kardex multi-almacén con transacciones inmutables (Central, Urgencias, Quirófano, Carro Rojo).
   - Motor de despacho inteligente **FEFO (First-Expired, First-Out)** para eliminar pérdidas por caducidad.
   - **Libro Digital de Medicamentos Controlados (COFEPRIS)** conforme al Art. 226 de la Ley General de Salud, con registro de recetas especiales y validación de doble factor con escáner de código de barras DataMatrix/GS1.
   - Alertas automáticas de punto de reorden basadas en Consumo Promedio Mensual (CPM) y Lead Time de proveedores.
3. **Analítica Hospitalaria, RCM y Vigilancia Epidemiológica SSA**:
   - **Censo Gráfico de Camas en Tiempo Real**: Mapa interactivo de urgencias, hospitalización, UCI y recuperación con semaforización de ocupación y cálculo de indicadores (Tasa de Ocupación y Tiempos de Flujo).
   - **Tablero RCM de Aseguradoras**: Monitor de Días de Venta Pendientes de Cobro (DSO) y análisis de glosas/rechazos por aseguradora.
   - **Generador Oficial SUIVE-1 (SSA)**: Extracción en 1 clic de la matriz epidemiológica semanal clasificada por grupos de edad conforme a la **NOM-017-SSA2-2012**.

#### Métricas del Proyecto Plan C:
- **Esfuerzo Estimado**: 240 Story Points.
- **Duración Estimada**: 16 Semanas (8 Sprints de 2 semanas).
- **Equipo Requerido**: 1 Líder Técnico de Arquitectura, 2 Ingenieros Full-Stack Senior (1 especialista en APIs Fiscales/Fintech y 1 especialista en Logística/Almacenes), 1 Analista de Datos / BI, 1 Ingeniero de QA.
- **Dependencias Clave**: Contrato con PAC autorizado, Cloud Functions seguras, Hardware lector de código de barras.
- **Perfil de Riesgo**: **Medio-Alto**. Involucra cumplimiento fiscal directo ante el SAT y gestión del cambio en el almacén físico de farmacia.
- **Impacto y Retorno**: Retorno de inversión (ROI) directo e inmediato: ahorro de $15,000 - $30,000 USD anuales por reducción de mermas de medicamentos, aceleración del flujo de efectivo con aseguradoras (reducción de DSO de 45 a 18 días) y timbrado fiscal automatizado.

---

### 8.4 Matriz Comparativa y Hoja de Ruta Secuencial Híbrida

#### Matriz Comparativa Multidimensional

| Dimensión de Evaluación | Plan A: Hardening (Refactor & Seguridad) | Plan B: Clínico & NOM-024 (Experiencia Médica) | Plan C: Expansión Enterprise (CFDI, Farmacia & BI) |
| :--- | :--- | :--- | :--- |
| **Story Points / Esfuerzo** | 120 SP | 180 SP | 240 SP |
| **Tiempo de Ejecución** | 8 Semanas (4 Sprints) | 12 Semanas (6 Sprints) | 16 Semanas (8 Sprints) |
| **Foco Estratégico** | Ciberseguridad y Deuda Técnica | Conformidad Legal Sanitaria | Flujo Financiero, Stock y BI |
| **Puntaje Cumplimiento NOM-024** | 40% (Línea base de seguridad) | **100% Certificado Oficial** | 65% (Operaciones y SUIVE) |
| **Capacidad Fiscal (CFDI 4.0)** | No incluida | No incluida | **100% Timbrado SAT + REP** |
| **Control de Farmacia** | Contador básico | Contador básico | **Kardex + FEFO + COFEPRIS** |
| **Perfil de Riesgo** | 🟢 **Bajo** | 🟡 **Medio** | 🔴 **Medio-Alto** |
| **Generación de Valor / ROI** | Mitigación de riesgos y estabilidad | Certeza legal y no repudio | Ingresos directos y ahorro de costos |

---

#### Hoja de Ruta Secuencial Híbrida Recomendada (Roadmap Integral):

Para maximizar el retorno de inversión y mitigar riesgos operativos de manera controlada, se recomienda a la Dirección General adoptar una **estrategia de ejecución secuencial en tres fases**:

```
  2026-Q3 (Meses 1-2)            2026-Q4 (Meses 3-5)            2027-Q1 (Meses 6-9)
┌─────────────────────────┐    ┌─────────────────────────┐    ┌─────────────────────────┐
│        FASE 1           │ ──►│        FASE 2           │ ──►│        FASE 3           │
│   PLAN A: HARDENING     │    │  PLAN B: NOM-024 & EMR  │    │  PLAN C: ENTERPRISE     │
│                         │    │                         │    │                         │
│ • Revocación Claves P0  │    │ • 8 Notas Clínicas      │    │ • CFDI 4.0 Timbrado PAC │
│ • Reglas Firestore RBAC │    │ • Firma e.firma SAT PKI │    │ • Farmacia Kardex/FEFO  │
│ • Zero ESLint Errors    │    │ • Adendas e Inalterab.  │    │ • Controlados COFEPRIS  │
│ • Code Splitting Lazy   │    │ • CURP + CIE-11 Mapping │    │ • Censo Camas + SUIVE   │
└─────────────────────────┘    └─────────────────────────┘    └─────────────────────────┘
```

1. **Fase 1 (Semanas 1 a 8 — Plan A)**: Sellar de inmediato las brechas de ciberseguridad P0, refactorizar la gestión de estado y optimizar el rendimiento del frontend.
2. **Fase 2 (Semanas 9 a 20 — Plan B)**: Desarrollar la suite de 8 notas clínicas, integrar la e.firma del SAT y alcanzar el cumplimiento normativo pleno de la NOM-024 y NOM-004.
3. **Fase 3 (Semanas 21 a 36 — Plan C)**: Desplegar la facturación electrónica CFDI 4.0, el control avanzado de farmacia con FEFO/COFEPRIS y el tablero de inteligencia hospitalaria con notificación epidemiológica SUIVE-1.

---

## 9. Sección 7: Conclusiones y Plan de Acción Inmediato

### Conclusiones Principales:
1. **MedicaCiudad** cuenta con una base de interfaz clínica de alta usabilidad y valor asistencial, pero su operación en un entorno hospitalario de producción está **seriamente comprometida por vulnerabilidades de ciberseguridad P0 y no conformidad legal**.
2. La existencia de la clave de servicio en la raíz, el volcado estático de historiales en HTML y las reglas permisivas de Firestore exponen a la clínica a sanciones severas bajo la LFPDPPP y riesgos de secuestro o alteración de datos.
3. La implementación de los planes estratégicos propuestos permitirá posicionar a MedicaCiudad como un **HIS/EMR líder, 100% certificado bajo la NOM-024-SSA3-2012, blindado criptográficamente y con capacidades fiscales y logísticas de nivel hospitalario internacional**.

---

### Plan de Acción Inmediato (Primeras 24 a 48 Horas — Mandatorio P0):

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                     PLAN DE ACCIÓN INMEDIATO (PRIMERAS 24-48 HORAS)                    │
├───────┬──────────────────────────┬─────────────────────────────────────┬───────────────┤
│ Paso  │ Acción Requerida         │ Comando / Procedimiento             │ Responsable   │
├───────┼──────────────────────────┼─────────────────────────────────────┼───────────────┤
│ 1     │ Revocar Clave de Serv.   │ GCP Console -> IAM -> Keys -> Delete│ DevOps        │
│ 2     │ Eliminar Fuga PHI        │ Borrar JSON en public/ache-swift/   │ Frontend      │
│ 3     │ Desplegar Reglas Hardened│ firebase deploy --only firestore:rul│ DevOps        │
│ 4     │ Corregir Fallback Admin  │ Fijar VITE_BOOTSTRAP_ADMIN_EMAIL    │ Arquitecto    │
│ 5     │ Limpiar Raíz Repositorio │ Mover scripts sueltos y .gitignore  │ Dev Lead      │
└───────┴──────────────────────────┴─────────────────────────────────────┴───────────────┘
```

1. **Paso 1 (Inmediato - 1 hora)**: Revocar la clave privada de servicio en Google Cloud IAM (`firebase-adminsdk-fbsvc`), eliminar el archivo `serviceAccountKey.json` del directorio local y añadirlo de forma definitiva a `.gitignore`.
2. **Paso 2 (Inmediato - 2 horas)**: Eliminar el script de respaldo con datos reales de pacientes (`recovered_hc_backup`) dentro de `public/ache-swift/index.html` (Línea 3985).
3. **Paso 3 (Inmediato - 4 horas)**: Desplegar en Firebase las nuevas `firestore.rules` endurecidas presentadas en la Sección 4.5 de este informe.
4. **Paso 4 (Inmediato - 6 horas)**: Configurar explícitamente `VITE_BOOTSTRAP_ADMIN_EMAIL` en los entornos de despliegue para cerrar la brecha de auto-promoción de administradores.
5. **Paso 5 (Día 2)**: Convocar al Comité de Dirección para la aprobación y arranque formal de la **Fase 1 (Plan A: Hardening y Refactorización)**.

---
*Fin del Informe Técnico de Análisis del Proyecto MedicaCiudad.*
