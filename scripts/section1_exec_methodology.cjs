module.exports = `
---

## 1. Resumen Ejecutivo

El presente informe constituye la auditoría técnica, arquitectónica, de ciberseguridad, ergonomía clínica y cumplimiento normativo más exhaustiva realizada sobre la plataforma **MedicaCiudad** (también identificada operativamente en el código fuente como **MediSwift Hospital** / **Ache-Swift**). La aplicación es un Sistema de Información Hospitalaria (**HIS** — *Hospital Information System*) y Expediente Clínico Electrónico (**EMR** — *Electronic Medical Record*) diseñado para la gestión integral de urgencias, hospitalización, quirófano, enfermería, consulta externa, farmacia intrahospitalaria y cobranza de aseguradoras privadas en México.

La plataforma está desarrollada sobre un stack tecnológico compuesto por **React 19.2.6**, **TypeScript 6.0.2**, **Vite 8.0.12**, **Tailwind CSS 3.4.19** y una arquitectura serverless basada en **Google Cloud Firebase** (Firebase Authentication, Cloud Firestore y Cloud Storage).

La evaluación forense multidisciplinaria reveló un sistema con **altas capacidades de innovación clínica** (calculadoras de hemodinamia en tiempo real con Presión Arterial Media y semaforización de Índice de Choque >0.9, somatometría con cálculo instantáneo de IMC y clasificación OMS, escalas interactivas de Glasgow y dolor EVA, atajos rápidos de negación anamnésica y auditoría de campos NOM-004 con autoguardado en la nube). No obstante, el sistema presenta **vulnerabilidades críticas de ciberseguridad de severidad P0**, sobrecarga de bundle frontend (**2.23 MB** uncompressed) y **brechas insoslayables de incumplimiento frente al marco legal sanitario federal mexicano** (**NOM-024-SSA3-2012**, **NOM-004-SSA3-2012**, **NOM-151-SCFI-2016** y la **Ley Federal de Protección de Datos Personales en Posesión de los Particulares - LFPDPPP**).

### Hallazgos Principales y Síntesis Ejecutiva:

1. **Vulnerabilidades Críticas de Ciberseguridad P0**:
   - **Exposición de Clave Privada de Cuenta de Servicio GCP (\`serviceAccountKey.json\`)**: Archivo con clave privada RSA de 2048 bits presente en la raíz del proyecto local (\`firebase-adminsdk-fbsvc@mediswift-hospital.iam.gserviceaccount.com\`), otorgando control total y omnipotente sobre la infraestructura de Google Cloud y Firestore, evadiendo todas las reglas de seguridad.
   - **Fuga Pública de Expedientes Médicos Protegidos (\`public/ache-swift/index.html\` Línea 3985)**: Archivo estático accesible públicamente sin autenticación que expone un volcado JSON íntegro (\`recovered_hc_backup\`) con nombres reales de pacientes, fechas de nacimiento, pólizas y siniestros de aseguradoras (Quálitas, Chubb), diagnósticos clínicos, antecedentes personales patológicos y notas de evolución.
   - **Reglas de Seguridad de Firestore Totalmente Abiertas (\`if isSignedIn();\`)**: Las 9 colecciones de la base de datos carecen de control de acceso basado en roles o propiedad de usuario. Cualquier usuario autenticado (incluyendo recepcionistas o visitantes en modo demo) puede leer, sobrescribir o eliminar expedientes clínicos completos, listas de precios, inventario de medicamentos y perfiles de personal.
   - **Escalada de Privilegios por RBAC en Frontend**: La verificación de roles se ejecuta exclusivamente en el navegador del cliente; ante la ausencia o valor vacío de \`VITE_BOOTSTRAP_ADMIN_EMAIL\`, cualquier usuario que inicie sesión por primera vez es promovido automáticamente a Administradora con acceso total a toda la clínica.

2. **Calidad de Código y Arquitectura Frontend (R1)**:
   - **Métricas de Código**: 151 archivos TypeScript/TSX con **23,419 líneas de código**, tipificación estricta (0 directivas \`@ts-ignore\` y solo 1 \`: any\` en todo el código), pero con \`tsconfig.app.json\` sin \`"strict": true\` explícito.
   - **Fallo en Linter Oficial**: Ejecución de \`npm run lint\` (\`eslint .\`) arroja **78 problemas (76 errores y 2 warnings)** en 46 archivos, destacando **28 errores de \`react-hooks/set-state-in-effect\`** que inducen re-renderizados en cascada, 4 mutaciones de \`useRef\` en render y 4 funciones impuras con \`Date.now()\`.
   - **Antipatrón de "God Components"**: \`App.tsx\` (1,093 LOC) y \`HistoriaClinicaSuite.tsx\` (1,087 LOC) centralizan 19 estados locales, 12 conexiones \`onSnapshot\` en tiempo real simultáneas y 15 ventanas modales sin usar Context API ni enrutamiento por URL (\`react-router\`).
   - **Sobrecarga de Bundle**: Payload inicial sin comprimir de **2.23 MB** (chunk principal de 1.28 MB minificado), originado por la importación síncrona sin \`React.lazy\` de librerías de documentos (\`docx\`, \`xlsx\`, \`pdf-lib\`, \`pptxgenjs\`).

3. **Usabilidad, Ergonomía Clínica y Accesibilidad (R3)**:
   - **Alta Ergonomía de Urgencias**: Algoritmo de tensión arterial con cálculo automático de PAM, semáforo visual de Índice de Choque (>0.9 = \`⚠️ ALERTA\`), escalas Glasgow (3-15) y EVA (0-10), autoguardado debounced de 1500 ms y atajos de teclado personalizables.
   - **Accesibilidad WCAG 2.1 AA**: Cumplimiento general de áreas táctiles (44x44 px) y estructura semántica. Se requiere remediación en etiquetas de alerta ámbar (\`bg-amber-500/10 text-amber-500\`, ratio 3.4:1 < 4.5:1 normativo) y adición de \`aria-label\` en botones de tablas.

4. **Cumplimiento Normativo Sanitario Mexicano (NOM-024 / NOM-004 / COFEPRIS) (R4)**:
   - El sistema unifica la documentación en una sola nota genérica (\`NotaMedicaNom004\`), careciendo de los 8 tipos de notas obligatorios por la **NOM-004-SSA3-2012** (Ingreso, Urgencias, Evolución, Interconsulta, Quirúrgica, Egreso/Epicrisis, Consentimiento Informado y Hoja de Enfermería).
   - Ausencia de **Firma Electrónica Avanzada (e.firma / FIEL SAT)** conforme al Código de Comercio y NOM-024; las notas se firman mediante cadenas de texto visuales no vinculantes.
   - Falta de inalterabilidad estricta (no existe bloqueo criptográfico post-firma ni mecanismo de adendas) y carencia de una bitácora inmutable de auditoría (\`audit_logs\`).

5. **Planes Estratégicos de Mejora Estructurados**:
   - **Plan A: Refactorización, Seguridad y Hardening** (120 Story Points / 8 Semanas / Riesgo Bajo): Saneamiento de deuda técnica, resolución del 100% de errores de ESLint, reglas de Firestore con Custom Claims, bitácora inmutable de auditoría y remediación WCAG.
   - **Plan B: Experiencia Clínica y Cumplimiento NOM-024** (180 Story Points / 12 Semanas / Riesgo Medio): Suite modular de 8 notas clínicas NOM-004, firma criptográfica e.firma SAT PKI (PKCS#7/CMS), mecanismo de adendas inalterables, validación de CURP y cédula de especialidad, y doble codificación CIE-10/CIE-11.
   - **Plan C: Expansión de Módulos Enterprise (CFDI, Farmacia, BI)** (240 Story Points / 16 Semanas / Riesgo Medio-Alto): Facturación electrónica CFDI 4.0 con timbrado PAC y Complemento de Pagos 2.0 (REP), Farmacia con Kardex Multi-Almacén, lógica FEFO y Libro de Controlados COFEPRIS, Censo Gráfico de Camas y exportador oficial SUIVE-1 SSA (NOM-017-SSA2-2012).

---

## 2. Metodología y Alcance de la Auditoría

La auditoría se condujo mediante una metodología de inspección exhaustiva de cuatro vectores:

\`\`\`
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
\`\`\`

### Detalle de Procedimientos Ejecutados:
1. **Inspección de Código Fuente y Compilación**:
   - Análisis de los 151 archivos en \`src/\` mediante el compilador oficial de TypeScript (\`tsc -b\`) y ESLint 9.
   - Descomposición del árbol de dependencias de empaquetado Vite Rollup para identificar chunks > 500 kB.
2. **Auditoría Forense de Ciberseguridad y Datos**:
   - Inspección estática y dinámica de \`firestore.rules\` y \`storage.rules\`.
   - Búsqueda de secretos, tokens y credenciales de servicio en la raíz del repositorio, variables de entorno y archivos estáticos en \`public/\`.
   - Evaluación del almacenamiento en cliente (\`localStorage\`, \`sessionStorage\`, cookies y \`BroadcastChannel\`).
3. **Evaluación de Ergonomía Clínica y Accesibilidad**:
   - Auditoría de flujos clínicos de admisión, triaje, consulta médica, enfermería y farmacia.
   - Medición de ratios de contraste cromático mediante fórmulas WCAG 2.1 AA sobre temas claro y oscuro.
   - Evaluación de áreas táctiles en interfaces para carros de enfermería y tablets de pase de visita.
4. **Mapeo Regulatorio Sanitario Mexicano**:
   - Mapeo punto por punto de las disposiciones técnicas obligatorias de la **NOM-024-SSA3-2012** (Sistemas de Información de Registro Electrónico para la Salud).
   - Verificación de la estructura documental clínica frente a las cláusulas 5 a 10 de la **NOM-004-SSA3-2012** (Del expediente clínico).
   - Evaluación de la validez probatoria de firmas electrónicas conforme a los artículos 89 al 114 del **Código de Comercio**.
`;
