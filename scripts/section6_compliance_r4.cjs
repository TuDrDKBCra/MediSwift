module.exports = `
---

## 7. Sección 5: Cumplimiento Regulatorio Mexicano (NOM-024-SSA3-2012 y NOM-004-SSA3-2012) (R4)

### 7.1 Matriz General de Cumplimiento Sanitario Federal

Para operar legalmente en los Estados Unidos Mexicanos, todo Sistema de Información de Registro Electrónico para la Salud (**SIRES**) debe satisfacer las disposiciones técnicas obligatorias emitidas por la **Secretaría de Salud (SSA)**, la **DGIS** y la legislación mercantil y de protección de datos:

\`\`\`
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
\`\`\`

---

### 7.2 Modularización de la Suite de Notas Clínicas (8 Tipos Normativos NOM-004)

Bajo la **NOM-004-SSA3-2012**, un expediente clínico electrónico no puede basarse en una sola nota médica indiferenciada; es obligatorio estructurar el historial en **8 módulos de notas clínicas independientes y secuenciales**:

| Tipo de Nota Clínica (NOM-004) | Requisitos Legales Obligatorios | Estado Actual en MedicaCiudad | Acción Técnica de Modularización Requerida |
| :--- | :--- | :--- | :--- |
| **1. Historia Clínica General** (Cláusula 6) | Ficha ID, AHF, APNP, APP, AGO, Aparatos/Sistemas, Exploración Física por regiones, Somatometría, Diagnóstico y Pronóstico. | Implementado en \`HistoriaClinicaSuite.tsx\`. | **85% Cumple**. Separar de notas de evolución y añadir validación estricta de CURP y domicilio completo. |
| **2. Nota de Ingreso a Urgencias** (Cláusula 5.4 / 7) | Motivo de atención, Triage, Signos vitales, Exploración física, Escalas (Glasgow/EVA), Diagnóstico presuntivo y Plan. | Fragmentado entre \`SignosVitalesTab\`, \`ReceptionModal\` y notas. | **70% Cumple**. Unificar en una vista consolidada de admisión a urgencias con congelamiento de estado inicial. |
| **3. Nota de Evolución** (Cláusula 8.1) | Evolución clínica del cuadro, Signos vitales actuales, Resultados de laboratorio/gabinete, Diagnóstico actualizado, Terapéutica y Pronóstico. | **No implementado como serie**. Las notas se sobrescriben en el mismo campo. | **0% Cumple (No conforme)**. Crear subcolección cronológica \`/clinical_notes\` con notas append-only por turno. |
| **4. Nota de Interconsulta** (Cláusula 8.2) | Criterio diagnóstico del especialista, Justificación, Sugerencias de estudios diagnósticos y Propuesta terapéutica. | Texto libre en \`SolicitudesTab.tsx\`. | **25% Cumple**. Implementar formulario específico para médicos interconsultantes con firma de especialidad. |
| **5. Nota Quirúrgica y Pre/Post-Operatoria** (Cláusula 8.3-8.5) | Diagnóstico preoperatorio, Técnica quirúrgica planeada/realizada, Cirujano, Anestesiólogo, Hallazgos, Conteo de gasas, Sangrado estimado y Piezas enviadas a patología. | **No implementado**. | **0% Cumple (No conforme)**. Crear módulo quirúrgico especializado para quirófano y recuperación. |
| **6. Nota de Egreso / Resumen Clínico (Epicrisis)** (Cláusula 8.7) | Motivo de egreso, Diagnósticos finales, Resumen de estancia y terapéutica administrada, Manejo farmacológico ambulatorio, Cita de control y Signos de alarma. | Validación básica de bandera \`requiresAltaNote\`. | **35% Cumple**. Diseñar la plantilla oficial de Epicrisis con generación de PDF foliado para el paciente. |
| **7. Consentimiento Informado Digital** (Cláusula 10.1) | Procedimiento a realizar, Riesgos inherentes y contingentes, Beneficios esperados, Firma del paciente/tutor y firma de 2 testigos. | **No implementado**. | **0% Cumple (No conforme)**. Módulo de captura de firmas táctiles y vinculación criptográfica con testigos. |
| **8. Hoja de Enfermería y Balance de Líquidos** (Cláusula 9) | Gráfica de constantes vitales por turno, Balance hidroelectrolítico (ingresos vs egresos), Medicamentos administrados con horario y firma. | Solo toma inicial de Triage. | **30% Cumple**. Implementar la hoja de enfermería por turnos (Matutino, Vespertino, Nocturno). |

---

### 7.3 Firma Electrónica Avanzada (e.firma / FIEL SAT) y No Repudio Legal

#### Estado Actual vs Mandato Legal:
- **Práctica Actual**: Al imprimir o exportar un documento a PDF, el sistema inserta el nombre del médico y su cédula en texto plano como pie de página visual.
- **Riesgo Legal**: Conforme a los artículos 89 al 114 del **Código de Comercio** y la **NOM-024-SSA3-2012 (Cláusula 6.2)**, un texto tipográfico en pantalla o PDF carece de validez probatoria plena en juicios de responsabilidad médica o peritajes de la **CONAMED**, ya que puede ser falsificado o generado por cualquier usuario del sistema.

\`\`\`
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
\`\`\`

#### Mecanismo Criptográfico Propuesto:
1. **Carga de Certificados del SAT**: El médico carga localmente su certificado público \`.cer\` (X.509) y su clave privada \`.key\` (PKCS#8) custodiada por su contraseña personal de la FIEL. La clave privada se procesa únicamente en la memoria volátil del navegador y **nunca** se envía al servidor.
2. **Generación de la Cadena Original y Hash Digest**:
   $$\\text{Digest} = \\text{SHA-256}(\\text{JSON Canónico de la Nota} + \\text{Timestamp UTC} + \\text{CURP Paciente} + \\text{Cédula Médico})$$
3. **Generación del Sello Digital (PKCS#7 / CMS)**: El hash se cifra con la llave privada RSA del médico, produciendo la firma digital.
4. **Constancia de Conservación NOM-151-SCFI-2016**: La huella digital de la nota se envía a un Prestador de Servicios de Certificación (**PSC**) acreditado por la Secretaría de Economía para obtener una estampilla de tiempo inalterable.
5. **Representación Gráfica con Código QR**: Los documentos PDF expedidos incorporan un código QR bidimensional que permite a cualquier autoridad sanitaria verificar la validez del certificado y la integridad del documento en línea.

---

### 7.4 Inalterabilidad, Mecanismo de Adendas y Bitácora de Auditoría Inmutable

#### 1. Inalterabilidad Estricta y Bloqueo de Notas:
Una vez firmado electrónicamente un registro médico, su estado cambia a \`CERRADO_FIRMADO\`. Las reglas de seguridad de Firestore impiden cualquier operación de modificación (\`update\`) o borrado (\`delete\`).

#### 2. Mecanismo de Adendas (*Notas de Adenda*):
Cualquier aclaración, corrección de error material o información complementaria posterior al cierre de la nota debe realizarse mediante una **Nota de Adenda** formal:
- Posee su propio identificador único, fecha y hora exacta.
- Identifica la nota médica original a la que complementa.
- Registra el motivo explícito de la enmienda.
- Es firmada electrónicamente por el médico con su respectivo sello e.firma.

#### 3. Esquema de Bitácora de Auditoría Inmutable (\`audit_logs\`):
\`\`\`typescript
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
\`\`\`

---

### 7.5 Estandarización de Identificadores y Vocabularios Médicos

| Estándar de Terminología | Alcance y Propósito Sanitario | Estado en MedicaCiudad | Plan de Estandarización |
| :--- | :--- | :--- | :--- |
| **CURP Paciente** | Clave Única de Registro de Población (Identificador maestro de paciente en México). | **Faltante**. | Integrar algoritmo de validación de 18 caracteres alfanuméricos con dígito verificador en \`ReceptionModal\`. |
| **Cédula de Especialidad** | Registro de especialidad médica ante la Dirección General de Profesiones (SEP). | **Faltante**. Solo existe cédula general. | Añadir campo obligatorio para especialistas y cirujanos en el perfil de usuario. |
| **CIE-10 (ICD-10)** | Clasificación Internacional de Enfermedades (Edición 10). | **100% Implementado** (10,982 códigos en JSON). | Optimizar con índices por prefijo para búsquedas instantáneas en < 20 ms. |
| **CIE-11 (ICD-11)** | Clasificación Internacional de Enfermedades (Edición 11 - Hoja de Ruta DGIS). | **No implementado**. | Implementar tabla de mapeo dual (CIE-10 -> CIE-11) para transición gradual. |
| **Catálogo CSG** | Compendio Nacional de Insumos para la Salud (Consejo de Salubridad General). | Parcial (Excel interno). | Incorporar la clave oficial CSG de 12 dígitos en el inventario de medicamentos. |
| **LOINC** | Logical Observation Identifiers Names and Codes (Laboratorio Clínico). | Texto libre en solicitudes. | Mapear las pruebas comunes de laboratorio a códigos LOINC estándar (ej. \`718-7\` Hemoglobina). |
| **HL7 FHIR R4** | Estándar de Interoperabilidad en Salud (Fast Healthcare Interoperability Resources). | Modelo propietario Firestore. | Diseñar adaptadores para exportar recursos FHIR (\`Patient\`, \`Encounter\`, \`Condition\`, \`MedicationRequest\`). |
`;
