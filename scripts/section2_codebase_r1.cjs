module.exports = `
---

## 3. Sección 1: Análisis Profundo de Código y Arquitectura Frontend (R1)

### 3.1 Métricas de Código y Estado del Compilador TypeScript

El análisis estático de la base de código de **MedicaCiudad** comprendió la totalidad de los archivos en el directorio \`src/\`, así como los scripts de compilación de catálogos y utilerías en la raíz del proyecto. El sistema totaliza **151 archivos de código fuente TypeScript/TSX** y **23,419 líneas de código (LOC)**.

#### Matriz General de Métricas de Código

| Métrica / Dimensión | Valor Observado | Estado / Evaluación Técnica |
| :--- | :--- | :--- |
| **Total Archivos de Código (\`src/\`)** | **151 archivos** | Escala mediana-alta |
| **Total Líneas de Código (\`src/\`)** | **23,419 LOC** | Alta densidad de reglas de negocio hospitalarias |
| **Directivas \`@ts-ignore\` / \`@ts-nocheck\`** | **0** | **Excelente**: Cero supresiones artificiales de tipado |
| **Tipos Explícitos \`: any\`** | **1** (\`src/services/PdfExportService.ts:83\`) | **Excelente**: Cobertura estricta en el 99.99% del código |
| **Casteos Forzados \`as any\`** | **1** (\`src/views/ReportsView.tsx:267\`) | **Excelente**: Muy bajo uso de aserciones destructivas |
| **Estado de Compilación (\`tsc -b\`)** | **0 Errores** | Compilación limpia sin fallos sintácticos |
| **Configuración \`tsconfig.app.json\`** | Sin \`"strict": true\` explícito | Requiere hardening de banderas de nulabilidad |
| **Resultado de Linters (\`eslint .\`)** | **78 Problemas (76 errores, 2 warnings)** | **CRÍTICO / FALLO**: Salida con código de error 1 |
| **Tamaño de Entrada JavaScript (Main)** | **1,286.33 kB** (minificado) / **365.05 kB** (gzip) | **CRÍTICO**: Supera el límite de advertencia de Vite (1.2 MB) |
| **Huella Total JS Producción** | **2,232.88 kB** | Muy pesada para conexiones móviles hospitalarias |
| **Tiempo de Construcción (\`npm run build\`)** | **44.76 segundos** | Moderado-Lento por compilación de catálogo CIE-10 |

---

### 3.2 Registro Verbatim de Ejecución de Linters (\`npm run lint\` / ESLint)

La ejecución automatizada del comando oficial de aseguramiento de calidad (\`npm run lint\` / \`npx eslint .\`) falló con código de salida \`1\`, reportando **78 problemas (76 errores y 2 advertencias)** distribuidos en 46 archivos:

\`\`\`text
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
\`\`\`

#### Análisis Técnico de las Violaciones Principales:

1. **Antipatrón de Re-renderizado en Cascada (\`react-hooks/set-state-in-effect\` - 28 violaciones)**:
   - *Archivos afectados*: \`src/hooks/useUsers.ts:45:7\`, \`src/hooks/usePatients.ts:28:7\`, \`src/hooks/useChat.ts:22:7\`, \`src/hooks/useMedStock.ts:40:7\`, \`src/views/AppCustomizerView.tsx:70:19\`, \`src/views/GeneralSettingsView.tsx:24:19\`, entre otros.
   - *Patrón defectuoso*:
     \`\`\`typescript
     // Ejemplo en usePatients.ts:28:7
     useEffect(() => {
       if (!user) {
         setPatients([]); // <- Invocación síncrona dentro de useEffect
         setLoading(false);
         return;
       }
       // ... suscripción Firestore
     }, [user]);
     \`\`\`
   - *Impacto*: Provoca que el componente se renderice una vez con estado vacío, dispare el \`useEffect\`, actualice el estado sincrónicamente y fuerce un segundo renderizado inmediato en todo el árbol dependiente, degradando la fluidez de la UI.

2. **Funciones de Render Impuras (\`react-hooks/purity\` - 4 violaciones)**:
   - *Archivos afectados*: \`src/hooks/useSystemControl.ts:50:7\`, \`50:61\`, \`54:7\`.
   - *Patrón defectuoso*: Invocación directa de \`Date.now()\` durante la evaluación del cuerpo de la función para calcular estados derivados (\`isNoticePeriod\`, \`isSuspended\`). En React 19 y modo estricto, esto causa inconsistencias en el Virtual DOM y comportamientos erráticos en el cliente.

3. **Mutación de Referencias Durante el Render (\`react-hooks/refs\` - 4 violaciones)**:
   - *Archivos afectados*: \`src/hooks/useSessionSecurity.ts:47-49\` y \`src/hooks/useInactivityTimeout.ts:18:3\`.
   - *Patrón defectuoso*:
     \`\`\`typescript
     // Ejemplo en useSessionSecurity.ts:47
     onSoftLockRef.current = onSoftLock; // Mutación en el cuerpo del hook
     onHardLogoutRef.current = onHardLogout;
     \`\`\`
   - *Impacto*: Las mutaciones de ref durante la fase de renderizado violan las garantías de concurrencia de React 19, arriesgando lecturas desincronizadas de callbacks.

4. **Scripts Huérfanos con Errores de Sintaxis en la Raíz**:
   - Archivos como \`update_aseguradoras.mjs\` y \`update_chubbFill.mjs\` en la raíz del proyecto poseen secuencias de escape unicode malformadas que impiden su análisis por ESLint y bloquean los flujos de CI/CD.

---

### 3.3 Arquitectura de Componentes: "God Components" y Falta de Modularidad

La arquitectura actual está dominada por componentes monolíticos que concentran responsabilidades dispares:

\`\`\`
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
\`\`\`

#### Los 15 Archivos Más Voluminosos de la Base de Código

| Posición | Archivo | Líneas (LOC) | Tamaño (Bytes) | Responsabilidad Primaria | Deficiencia Arquitectónica |
| :---: | :--- | :---: | :---: | :--- | :--- |
| **1** | \`src/App.tsx\` | **1,093** | 43,780 | Orquestador global, estado y vistas | Violación masiva de Responsabilidad Única |
| **2** | \`src/components/clinical/HistoriaClinicaSuite.tsx\` | **1,087** | 50,420 | Suite completa de EMR y auditoría | Monolito de 6 formularios clínicos en un archivo |
| **3** | \`src/utils/print.ts\` | **772** | 28,060 | Generación de plantillas de impresión | Concatenación de strings HTML sin componentes |
| **4** | \`src/views/PharmacyView.tsx\` | **589** | 25,810 | Dashboard de farmacia e inventario | Mezcla lógica de almacén con modales de edición |
| **5** | \`src/views/UsersAdminView.tsx\` | **485** | 21,127 | Gestión de usuarios y roles | Creación secundaria de Firebase Auth en cliente |
| **6** | \`src/views/ReportsView.tsx\` | **470** | 18,543 | Reportes de operaciones y pacientes | Consultas directas sin capa de servicio |
| **7** | \`src/components/SignosVitalesTab.tsx\` | **406** | 16,484 | Somatometría, triage y calculadoras | Cálculo de PAM/Choque embebido en JSX |
| **8** | \`src/components/FinanzasTab.tsx\` | **399** | 16,162 | Estado de cuenta, cargos y abonos | Lógica contable acoplada a inputs de UI |
| **9** | \`src/views/ChatView.tsx\` | **378** | 16,812 | Mensajería instantánea del hospital | Descarga de toda la colección sin paginación |
| **10** | \`src/utils/historiaClinicaDocx.ts\` | **347** | 13,042 | Exportador Microsoft Word (.docx) | Carga síncrona de librería docx en cliente |
| **11** | \`src/hooks/useAuth.ts\` | **329** | 10,929 | Autenticación y sincronización | Lógica de bootstrap con riesgo de escalada |
| **12** | \`src/views/AppCustomizerView.tsx\` | **320** | 14,864 | Personalizador de colores y logo | Re-renders en useEffect no controlados |
| **13** | \`src/components/PatientVisitHub.tsx\` | **319** | 12,397 | Línea de tiempo y cambios de estado | Prop drilling de callbacks de mutación |
| **14** | \`src/utils/resumenEngine.ts\` | **318** | 12,716 | Resumen clínico para aseguradoras | Algoritmo determinista sin abstracción |
| **15** | \`src/components/RecetaTab.tsx\` | **316** | 12,636 | Prescripción médica y posología | Alerta de alergias por regex en componente |

---

### 3.4 Gestión de Estado y Flujo de Datos: 12 Listeners en Raíz, Prop Drilling y Re-render Churn

#### 1. Sobrecarga de Listeners en Raíz (\`App.tsx\`):
Al autenticarse cualquier usuario, \`App.tsx\` instancia inmediatamente **12 hooks en tiempo real a Firestore**:
1. \`usePatients()\`: Escucha activa de toda la colección \`/patients\`.
2. \`useMedStock()\`: Escucha activa de todo el inventario \`/meds\`.
3. \`useUsers()\`: Escucha activa de todos los perfiles en \`/users\`.
4. \`usePharmacyRequests()\`: Escucha de solicitudes de farmacia \`/pharmacy_requests\`.
5. \`useStaffDirectory()\`: Escucha del directorio de personal \`/staff\`.
6. \`usePresence()\`: Latido y presencia de usuarios conectados \`/presence\`.
7. \`useChat()\`: Escucha de todos los mensajes de chat \`/chat_messages\`.
8. \`useAnnouncements()\`: Escucha de comunicados hospitalarios \`/announcements\`.
9. \`useSystemControl()\`: Escucha de banderas de suspensión \`/settings/system\`.
10. \`useServicePrices()\`: Escucha del tarifario hospitalario \`/settings/prices\`.
11. \`useInsurerFormats()\`: Escucha de formatos de aseguradoras \`/settings/insurers\`.
12. \`useAppConfig()\`: Escucha de configuración visual de la clínica \`/settings/theme\`.

*Impacto Operativo*: Cualquier actualización remota (ej. un nuevo mensaje de chat o el despacho de un medicamento en farmacia) dispara una re-evaluación completa de \`App.tsx\`, forzando el recalculo del Virtual DOM en todas las pantallas activas.

#### 2. Prop Drilling Extremo (4 a 5 Niveles):
Debido a la ausencia de React Context API o un gestor de estado global (Zustand / Redux), los estados globales y los callbacks de mutación se propagan manualmente por múltiples niveles jerárquicos:
\`App\` -> \`MainLayout\` -> \`ClinicalSection\` -> \`HistoriaClinicaSuite\` -> \`SomatometriaSection\`.

#### 3. Ausencia de Enrutador de Cliente (Client-Side Router):
La navegación se maneja mediante una variable de estado local en memoria:
\`const [activeSection, setActiveSection] = useState("urgencias");\`
- **Efectos Negativos**:
  - La URL del navegador permanece fijada permanentemente en \`/\`.
  - Imposibilidad de compartir o guardar en marcadores enlaces a expedientes específicos.
  - El botón "Atrás" del navegador expulsa al médico de la aplicación.
  - Al presionar \`F5\`, el usuario pierde la vista activa y es retornado a la pantalla de inicio.

---

### 3.5 Rendimiento y Sobrecarga del Bundle: Análisis de Chunks y Carga Eager

La compilación de producción (\`npm run build\`) generó el siguiente reporte de distribución de empaquetado:

\`\`\`text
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
\`\`\`

#### Deficiencias Críticas de Rendimiento:
1. **Cero Code Splitting por Rutas (\`React.lazy\` / \`Suspense\`)**: Todas las vistas están importadas estáticamente al inicio de \`App.tsx\`. Un usuario que solo entra a registrar signos vitales se ve obligado a descargar todo el código de analítica hospitalaria y administración.
2. **Carga Eager de Librerías Pesadas de Documentación**: \`pdf-lib\` (420 kB), \`xlsx\` (421 kB) y \`docx/docxtemplater\` (80 kB) se descargan de forma síncrona en el arranque inicial en lugar de cargarse bajo demanda (\`import("pdf-lib")\`) al momento de exportar.
3. **Enmascaramiento de Advertencias en Vite**: En \`vite.config.ts\`, se configuró \`chunkSizeWarningLimit: 1200\` para ocultar la advertencia estándar de 500 kB sin resolver la partición del código.
4. **Desperdicio de CPU en Desarrollo**: \`server.watch.usePolling: true\` con intervalo de 1000 ms en \`vite.config.ts\` satura el uso de CPU en entornos locales.
`;
