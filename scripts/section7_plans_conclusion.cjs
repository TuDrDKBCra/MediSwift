module.exports = `
---

## 8. Sección 6: Planes Estratégicos de Mejora

Para ofrecer a la Dirección General y al Comité de Tecnología opciones de inversión claras, estructuradas y modulares, se presentan **tres planes de mejora mutuamente excluyentes**, cada uno diseñado para resolver un aspecto estratégico particular de la plataforma:

\`\`\`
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
\`\`\`

---

### 8.1 Plan A: Refactorización, Seguridad y Hardening Arquitectónico

**Enfoque Primario**: Estabilización técnica, eliminación de deuda técnica crítica, remediación inmediata de vulnerabilidades P0, control de acceso estricto y optimización de rendimiento.

#### Alcance Detallado del Trabajo:
1. **Saneamiento de Código y Deuda Técnica**:
   - Corrección del 100% de las 78 violaciones de ESLint (incluyendo las 28 de \`react-hooks/set-state-in-effect\`).
   - Activación de banderas estrictas en \`tsconfig.app.json\` (\`"strict": true\`, \`"noImplicitAny": true\`, \`"strictNullChecks": true\`).
   - Eliminación de los 25+ scripts huérfanos en la raíz del proyecto y adición obligatoria de archivos sensibles a \`.gitignore\`.
2. **Ciberseguridad y Endurecimiento de Base de Datos**:
   - Rotación y revocación inmediata de la clave de servicio comprometida (\`serviceAccountKey.json\`).
   - Despliegue de las nuevas \`firestore.rules\` con validación estricta de roles, usuario activo y protección contra sobreescritura no autorizada.
   - Eliminación de la fuga de datos en \`public/ache-swift/index.html\` y retiro de datos sensibles de \`localStorage\`.
   - Implementación de Firebase Custom Claims en tokens JWT para autenticación robusta en backend.
   - Creación de la colección \`audit_logs\` con permisos estrictamente inmutables (append-only).
3. **Refactorización de Arquitectura y Rendimiento**:
   - Descomposición de \`App.tsx\` (1,093 LOC) en \`AppShell\`, \`ModalManager\` y \`ClinicalContainer\`.
   - Implementación de React Context API (\`AuthContext\`, \`PatientContext\`, \`PharmacyContext\`, \`ThemeContext\`).
   - Partición de bundles mediante \`React.lazy\` y carga dinámica bajo demanda de librerías de documentos (\`pdf-lib\`, \`xlsx\`, \`docx\`), reduciendo el bundle inicial a < 350 kB.
4. **Remediación de Accesibilidad WCAG**:
   - Corrección de ratios de contraste cromático a > 4.5:1 (\`text-amber-700\`).
   - Inclusión de etiquetas \`aria-label\` en todos los botones interactivos de tablas.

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
   - Integración del motor de firma digital en cliente mediante WebCrypto API y certificados X.509 (\`.cer\` y \`.key\`).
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
- **Impacto y Retorno**: Retorno de inversión (ROI) directo e inmediato: ahorro de \$15,000 - \$30,000 USD anuales por reducción de mermas de medicamentos, aceleración del flujo de efectivo con aseguradoras (reducción de DSO de 45 a 18 días) y timbrado fiscal automatizado.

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

\`\`\`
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
\`\`\`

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

\`\`\`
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
\`\`\`

1. **Paso 1 (Inmediato - 1 hora)**: Revocar la clave privada de servicio en Google Cloud IAM (\`firebase-adminsdk-fbsvc\`), eliminar el archivo \`serviceAccountKey.json\` del directorio local y añadirlo de forma definitiva a \`.gitignore\`.
2. **Paso 2 (Inmediato - 2 horas)**: Eliminar el script de respaldo con datos reales de pacientes (\`recovered_hc_backup\`) dentro de \`public/ache-swift/index.html\` (Línea 3985).
3. **Paso 3 (Inmediato - 4 horas)**: Desplegar en Firebase las nuevas \`firestore.rules\` endurecidas presentadas en la Sección 4.5 de este informe.
4. **Paso 4 (Inmediato - 6 horas)**: Configurar explícitamente \`VITE_BOOTSTRAP_ADMIN_EMAIL\` en los entornos de despliegue para cerrar la brecha de auto-promoción de administradores.
5. **Paso 5 (Día 2)**: Convocar al Comité de Dirección para la aprobación y arranque formal de la **Fase 1 (Plan A: Hardening y Refactorización)**.

---
*Fin del Informe Técnico de Análisis del Proyecto MedicaCiudad.*
`;
