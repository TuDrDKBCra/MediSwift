# Análisis Técnico y Diseño de Arquitectura: Motor Dinámico de Mapeo de Aseguradoras y Configuración en Firebase

**Autor:** `explorer_insurance_engine`  
**Fecha:** 2026-09-28  
**Proyecto:** MediSwift (Médica de la Ciudad)  
**Entorno:** React 18 + TypeScript + Vite + Firebase (Firestore & Storage) + AcheSwift  

---

## 1. Resumen Ejecutivo y Diagnóstico del Estado Actual

El objetivo primordial de esta investigación consiste en diseñar e integrar un **Motor Dinámico de Mapeo de Formatos de Aseguradoras** en MediSwift, eliminando la dependencia histórica de funciones JavaScript cableadas a mano (`fillQualitasPdf`, `fillChubbPdf`), permitiendo que el personal médico y administrativo configure, versione y asocie en tiempo real cualquier formato de informe médico (Quálitas, CHUBB, AXA, GNP, MetLife, Seguros Monterrey, Mapfre, Inbursa, Banorte, etc.) directamente desde la interfaz web, almacenando dicha configuración en Firebase (Firestore).

### Hallazgos Clave del Diagnóstico:
1. **Código Legado en AcheSwift HIS (`public/ache-swift-his/index.html`)**:
   - Poseía funciones hardcodeadas para Quálitas (42 campos `Text113`–`Text154`) y CHUBB (nombres de campos como `'Apellidos del Paciente'`, `'Signos y Síntomas'`, `'Código CIE 10'`).
   - El almacenamiento de plantillas en la nube se realizaba de forma fragmentada en Firestore (`plantillas_pdf` con trozos base64 de ~700,000 caracteres) y Firebase Storage (`plantillas_hc/`).
2. **Prototipo Existente en MediSwift**:
   - `src/views/AseguradorasAdminView.tsx` y `src/hooks/useInsurerFormats.ts` guardaban las aseguradoras en un único documento Firestore monolítico: `settings/aseguradoras`.
   - `src/utils/informeHcMap.ts` y `src/utils/fillMappedPdf.ts` implementaban un mapeo preliminar (`PdfFieldBinding[]`) y sugerencias basadas en expresiones regulares (`suggestHcKey`).
   - `src/components/clinical/SplitInsuranceLiveViewer.tsx` permitía una vista dividida (Split Screen) al 50% en el expediente clínico, pero estaba restringido condicionalmente a Quálitas y CHUBB.
3. **Necesidad Arquitectónica**:
   - Desacoplar y modernizar el esquema de datos en Firestore hacia una colección escalable y tipada (`insurance_formats/{formatId}`).
   - Formalizar un **Motor Heurístico Multicapa de Sugerencias Inteligentes** con cálculo de puntuación de confianza (`confidenceScore`).
   - Crear una arquitectura UI/UX para el constructor visual de formatos y el visor en vivo integrado en la suite clínica nativa.
   - Garantizar el cumplimiento incondicional de los mandamientos de MediSwift (`GEMINI.md`), la **NOM-004-SSA3-2012** y la **NOM-024-SSA3-2012** (trazabilidad, inmutabilidad relativa de 30 minutos, borrado lógico).

---

## 2. Radiografía de la Integración Firebase en MediSwift

### 2.1 Configuración Base (`src/lib/firebase.ts`)
- **Instancia del Proyecto**: `mediswift-hospital`
- **Autenticación**: `getAuth(app)` con persistencia local forzada mediante `browserLocalPersistence` (`setPersistence(auth, browserLocalPersistence)`).
- **Base de Datos**: `getFirestore(app)` (`db`).
- **Almacenamiento de Archivos**: `getStorage(app)` (`storage`).

### 2.2 Colecciones de Firestore y Modelos de Seguridad (`firestore.rules`)

| Colección / Documento | Propósito | Reglas de Lectura | Reglas de Escritura |
| :--- | :--- | :--- | :--- |
| `/users/{uid}` | Perfil de usuario institucional | `isSignedIn()` | `isAdmin()` o autoservicio acotado |
| `/patients/{patientId}` | Expediente maestro del paciente | `isActiveUser()` | `clinicalWriter()`; **`allow delete: if false`** |
| `/patients/{patientId}/clinicalNotes/{noteId}` | Notas clínicas de evolución, HC, etc. | `isActiveUser()` | `clinicalWriter()` con ventana de 30 min o `isAdmin()` |
| `/patients/{patientId}/consentimientos/{consentId}`| Consentimientos informados | `isActiveUser()` | `clinicalWriter()` (solo borrador); `delete: false` |
| `/settings/{docId}` | Configuraciones globales del sistema | `isActiveUser()` | `isAdmin()`, excepto `hc_aseguradoras_cat` y `hc_medicos_catalog` para `clinicalWriter()` |
| `/plantillas_pdf/{id}` | Metadatos y respaldo de PDFs | `isActiveUser()` | `clinicalWriter() \|\| isAdmin()` |
| `/insurance_formats/{formatId}` *(Propuesta)* | Catálogo maestro de formatos de aseguradoras | `isActiveUser()` | `clinicalWriter() \|\| isAdmin()` |

### 2.3 Convenciones de Auditoría y Trazabilidad (Audit Trail)
- En `src/utils/auditLog.ts`, toda mutación sensible se registra en el arreglo `patient.bitacora` (acotado a las últimas 200 entradas):
  - Identificador único (`id: au-...`), marca temporal ISO (`at`), acción (`'alta' | 'consulta' | 'edicion' | 'nota' | 'anulacion' | 'restauracion'`), datos del autor (`actorNombre`, `actorUid`, `actorRol`, `actorCedula`) y `detalle`.
- Para notas clínicas (`src/services/clinicalNotesService.ts`), cualquier actualización durante la ventana de gracia de 30 minutos genera una entrada en el historial inmutable:
  ```typescript
  revisions: arrayUnion({
    at: now,
    autorNombre: input.autorNombre,
    autorCedula: input.autorCedula,
    autorUid: input.autorUid,
    detalle: 'Edición del documento dentro de los 30 minutos',
  })
  ```
- Si la ventana de 30 minutos expira, no se permite sobreescritura; únicamente adendas numeradas mediante `appendNoteAddendum`.

---

## 3. Catálogo de Campos Origen de la Historia Clínica y Expediente

Para alimentar los informes de cualquier aseguradora, el sistema consolida un catálogo unificado de campos clínicos y administrativos agrupados por dominio:

### A. Datos Demográficos e Identificación del Paciente
- `nombre`: Nombre completo formateado (`formatPatientFullName`).
- `primerNombre`, `segundoNombre`, `apellidoPaterno`, `apellidoMaterno`: Nombres desglosados vía `parseMexicanFullName`.
- `edad`: Edad en años enteros.
- `sexo`: Sexo textual (`'M'` / `'F'`).
- `sexoM`: Casilla de verificación / marca `'X'` para masculino.
- `sexoF`: Casilla de verificación / marca `'X'` para femenino.
- `fechaNacimiento`: Fecha en ISO (`YYYY-MM-DD`).
- `fechaNacimientoDd`, `fechaNacimientoMm`, `fechaNacimientoYyyy`: Componentes individuales de fecha.
- `telefono`: Teléfono de contacto.
- `direccion`: Domicilio / residencia del paciente.
- `ocupacion`, `estadoCivil`: Variables sociodemográficas.

### B. Datos del Siniestro y Aseguradora
- `siniestro`: Número de siniestro / reclamación.
- `poliza`: Número de póliza.
- `reporte`: Número de reporte institucional.
- `inciso`: Número de inciso / certificado.
- `folio`: Folio interno del expediente hospitalario.
- `fechaHoyDd`, `fechaHoyMm`, `fechaHoyYyyy`: Fecha de emisión del informe.
- `fechaIngresoDd`, `fechaIngresoMm`, `fechaIngresoYyyy`: Fecha de atención / ingreso hospitalario.
- `fechaOcurrido`: Fecha en que ocurrió el siniestro o accidente.
- `cinematica`: Mecanismo del siniestro (Colisión, Atropellamiento, Volcadura, Caída, etc.).
- `planTipo`: Tipo de cobertura solicitada (Médico, Quirúrgico, Hospitalario).
- `tipoPadecimiento`: Clasificación temporal (Agudo, Crónico, Congénito, Adquirido).

### C. Historia Clínica y Semiología Médica (NOM-004)
- `motivoConsulta`: Causa o motivo de atención médica.
- `padecimientoActual`: Semiología completa y evolución cronológica.
- `antecedentesHeredofamiliares`: AHF (diabetes, HTA, neoplasias, etc.).
- `antecedentesPersonalesNoPatologicos`: APNP (hábitos, toxicomanías, vivienda).
- `antecedentesPersonalesPatologicos`: APP (quirúrgicos, crónicos, transfusionales).
- `antecedentesGinecoObstetricos`: AGO (FUM, gestas, partos, etc.).
- `alergias`: Alergias a fármacos o sustancias.
- `interrogatorioAparatosSistemas`: IPAS por sistemas.
- `exploracionFisica`: Hallazgos de la exploración física cefalocaudal.
- `estudiosAuxiliares`: Laboratorios, Rayos X, TAC, ultrasonidos.
- `diagnostico`: Diagnóstico nosológico / sindromático.
- `codigoCie10`: Código alfanumérico CIE-10.
- `diagnosticoCie`: Combinación `Diagnóstico\nCIE-10: [Código]`.
- `pronostico`: Pronóstico para la vida y función.
- `tratamientoPlan`: Plan terapéutico, farmacológico e indicaciones de egreso.
- `antecedentesResumen`: Unión condensada de APP + APNP + AHF (`" | "`).
- `resumenMedico`: Síntesis integral de Signos Vitales + Motivo + Padecimiento + Exploración + Estudios.

### D. Signos Vitales y Somatometría
- `signosVitales`: Línea completa de constantes vitales (`TA: 120/80 · FC: 78 lpm · Temp: 36.5 °C · SpO2: 98%`).
- `signosVitalesTa`: Tensión arterial sistólica/diastólica.
- `signosVitalesFc`: Frecuencia cardíaca (lpm).
- `signosVitalesFr`: Frecuencia respiratoria (rpm).
- `signosVitalesTemp`: Temperatura (°C).
- `signosVitalesSatO2`: Saturación de oxígeno (%).
- `signosVitalesGlucosa`: Glucosa capilar / DXT (mg/dL).
- `somatometriaPeso`: Peso corporal (kg).
- `somatometriaTalla`: Estatura / talla (cm).
- `somatometriaImc`: Índice de masa corporal (kg/m²).

### E. Médico Tratante e Institución
- `medicoNombre`: Nombre completo del médico tratante con grado (ej. Dr. José Luis Beltrán Hernández).
- `medicoCedula`: Cédula profesional oficial.
- `medicoEspecialidad`: Especialidad médica certificada.
- `medicoEmail`: Correo electrónico del facultativo.
- `medicoTelefono`: Teléfono de contacto / consultorio.
- `medicoRfc`: RFC profesional.
- `hospital`: Nombre de la institución (`"Hospital Médica de la Ciudad"`).
- `lugar`: Ciudad y estado (`"Mexicali, B.C."`).
- `lugarFecha`: Lugar y fecha en formato extendido (`"Mexicali, B.C., a DD de Mes de AAAA"`).
- `marcaX`: Carácter de marca `'X'` fijo para casillas afirmativas.

---

## 4. Esquema de Firestore y Definición de Interfaces TypeScript

### 4.1 Ubicación en Firestore
Se establece la colección de primer nivel:  
`/insurance_formats/{formatId}`

Adicionalmente, para preservar compatibilidad con código existente sin requerir migraciones destructivas, el servicio soportará un adaptador bidireccional con el documento `/settings/aseguradoras`.

### 4.2 Interfaces TypeScript (`src/types/insuranceEngine.ts`)

```typescript
import type { HcSourceKey } from '../utils/informeHcMap';

/** Categorías oficiales de formatos de aseguradoras */
export type InsuranceFormatCategory =
  | 'informe_inicial'
  | 'informe_complementario'
  | 'resumen_alta'
  | 'solicitud_reembolso'
  | 'autorizacion_quirurgica'
  | 'historial_clinico'
  | 'otro';

/** Tipos de motor de renderizado o plantilla */
export type InsuranceTemplateType = 'pdf_acroform' | 'html_canvas' | 'docx';

/** Modos de transformación de datos durante el mapeo */
export type MappingTransformType =
  | 'none'
  | 'uppercase'
  | 'lowercase'
  | 'date_dd'
  | 'date_mm'
  | 'date_yy'
  | 'date_yyyy'
  | 'split_name_first'
  | 'split_name_last'
  | 'boolean_mark'      // Genera 'X' si el valor es truthy o coincide con una palabra clave
  | 'truncate'          // Recorta texto a maxLength
  | 'composite'         // Ensambla plantilla interpolada con varias variables
  | 'cie10_code_only'   // Extrae solo el código CIE-10 (ej. "S06.0")
  | 'currency_format';  // Formato monetario $#,##0.00 MXN

export interface MappingTransformConfig {
  type: MappingTransformType;
  maxLength?: number;
  markChar?: string;       // Por defecto 'X'
  keywordMatch?: string;   // Palabra clave a buscar (ej. "colision")
  templateStr?: string;    // Cadena con tokens {dx}, {cie10}, etc.
}

/** Vínculo de mapeo de un campo destino a un origen */
export interface InsuranceFieldMapping {
  /** Nombre o identificador exacto del campo en el PDF (o id en el canvas) */
  targetFieldId: string;
  /** Etiqueta descriptiva humana del campo destino (ej. "N° de Póliza") */
  targetLabel: string;
  /** Tipo de campo en el documento destino */
  targetType: 'text' | 'checkbox' | 'radio' | 'date' | 'number';
  /** Página donde se ubica el campo (0-indexed) */
  targetPage?: number;
  /** Coordenadas rectangulares en pt (para previsualización e inspección) */
  targetRect?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  /** Clave origen estandarizada de MediSwift */
  sourceKey: HcSourceKey;
  /** Transformación de formato a aplicar */
  transform?: MappingTransformConfig;
  /** Valor por defecto si el origen está vacío (ej. "Negado", "Sin complicaciones") */
  defaultValue?: string;
  /** Tamaño de fuente tipográfica a forzar en el PDF */
  fontSize?: number;
  /** Campo indispensable para tramitación */
  required?: boolean;
  /** Nivel de confianza arrojado por el motor de sugerencias (0 a 100) */
  confidenceScore?: number;
}

/** Recurso digital de la plantilla (PDF o DOCX en Firebase Storage) */
export interface InsuranceTemplateAsset {
  storagePath: string;     // ej: "aseguradoras/qualitas/fmt_01/plantilla.pdf"
  downloadUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  pageCount?: number;
  uploadedAt: string;      // ISO
  uploadedBy: string;      // Nombre del usuario
}

/** Registro de revisión histórica (Audit Trail NOM-024) */
export interface FormatRevisionEntry {
  version: number;
  at: string;              // ISO
  actorNombre: string;
  actorUid?: string;
  detalle: string;
  changesSummary?: string[];
}

/** Documento Maestro de Formato de Aseguradora en Firestore */
export interface InsuranceFormatDocument {
  id: string;              // Clave única (ej. "fmt_qualitas_informe_v1")
  insurerId: string;       // Identificador de la aseguradora (ej. "qualitas")
  insurerName: string;     // Nombre comercial (ej. "Quálitas Compañía de Seguros")
  formatName: string;      // Nombre del formato (ej. "Informe Médico de Accidentes")
  category: InsuranceFormatCategory;
  templateType: InsuranceTemplateType;
  version: number;         // Versión incremental (1, 2, 3...)
  status: 'draft' | 'published' | 'archived';
  
  /** Archivo binario de plantilla en Storage */
  asset?: InsuranceTemplateAsset;
  
  /** Lista completa de mapeos campo a campo */
  mappings: InsuranceFieldMapping[];
  
  /** Opciones de impresión y renderizado */
  renderOptions?: {
    flattenPdf?: boolean;       // Si false, conserva los campos interactivos editables
    defaultFontFamily?: string; // Por defecto Helvetica
    paperSize?: 'letter' | 'a4';
  };

  /** Auditoría y Trazabilidad (NOM-004 / NOM-024) */
  createdAt: string;       // ISO
  createdById: string;
  createdByName: string;
  updatedAt: string;       // ISO
  updatedById: string;
  updatedByName: string;
  revisions: FormatRevisionEntry[];

  /** Control de Borrado Lógico (Soft Delete) */
  activo: boolean;
  deleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
}
```

---

## 5. Algoritmo y Heurística de Sugerencia Inteligente de Mapeo

El motor de sugerencia inteligente analiza los identificadores y etiquetas de cada campo destino y determina la correspondencia más probable con los campos de la Historia Clínica de MediSwift, asignando un `confidenceScore` entre 0 y 100.

### 5.1 Arquitectura en 4 Niveles (Multi-Tier Matching Engine)

```
┌─────────────────────────────────────────────────────────────┐
│              ENTRADA: Campo Destino del PDF                 │
│        (Nombre interno, etiqueta visible, tipo, página)      │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│  Nivel 1: Detección de Huella de Aseguradora Conocida       │
│  (Patrones precalibrados: Quálitas Text113-154, CHUBB, etc.)│
│  Score: 100% de confianza inmediata                        │
└──────────────────────────────┬──────────────────────────────┘
                               │ (Si no coincide)
                               ▼
┌─────────────────────────────────────────────────────────────┐
│  Nivel 2: Diccionario Canónico y Expresiones Regulares      │
│  (Nomenclatura CNSF / AMIS: póliza, siniestro, CIE, etc.)    │
│  Score: 85% - 95%                                           │
└──────────────────────────────┬──────────────────────────────┘
                               │ (Si no coincide)
                               ▼
┌─────────────────────────────────────────────────────────────┐
│  Nivel 3: Similitud Tokenizada y Distancia Levenshtein      │
│  (Acrónimos clínicos: "Dx", "Ant Pat", "Tto", "C/Sintomas") │
│  Score: 50% - 84%                                           │
└──────────────────────────────┬──────────────────────────────┘
                               │ (Si no coincide)
                               ▼
┌─────────────────────────────────────────────────────────────┐
│  Nivel 4: Heurística Posicional y Secuencial                │
│  (Trillizos de fecha DD-MM-AAAA, casillas M/F adyacentes)   │
│  Score: 60% - 80%                                           │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│            SALIDA: Sugerencia de Mapeo + Score              │
│       ≥85%: Auto-asociado en Verde                          │
│       50%-84%: Sugerido en Ámbar (confirmación médica)       │
│       <50%: Sin asignar (selección manual)                  │
└─────────────────────────────────────────────────────────────┘
```

### 5.2 Tabla de Reglas y Patrones Heurísticos

```typescript
export interface SuggestionRule {
  sourceKey: HcSourceKey;
  patterns: RegExp[];
  transform?: MappingTransformType;
  baseWeight: number; // 85 a 100
}

export const CANONICAL_RULES: SuggestionRule[] = [
  // Identificadores de Póliza / Siniestro
  { sourceKey: 'siniestro', patterns: [/^text113$/i, /siniestro/i, /no.*reclamaci[oó]n/i, /reporte.*aseg/i], baseWeight: 95 },
  { sourceKey: 'poliza', patterns: [/^text114$/i, /p[oó]liza/i, /no.*certificado/i, /contrato/i], baseWeight: 95 },
  { sourceKey: 'folio', patterns: [/^text116$/i, /folio.*hosp/i, /expediente/i, /id.*paciente/i], baseWeight: 90 },

  // Demográficos del Paciente
  { sourceKey: 'nombre', patterns: [/^text117$/i, /^text154$/i, /nombre.*(del\s+)?paciente/i, /nombre.*completo/i, /asegurado/i, /afectado/i], baseWeight: 95 },
  { sourceKey: 'edad', patterns: [/^text118$/i, /^edad$/i, /a[ñn]os.*cumplidos/i], baseWeight: 95 },
  { sourceKey: 'sexoM', patterns: [/^text119$/i, /sexo.*masc/i, /hombre/i, /^m$/i], transform: 'boolean_mark', baseWeight: 90 },
  { sourceKey: 'sexoF', patterns: [/^text120$/i, /sexo.*fem/i, /mujer/i, /^f$/i], transform: 'boolean_mark', baseWeight: 90 },
  { sourceKey: 'sexo', patterns: [/^sexo$/i, /^g[eé]nero$/i], baseWeight: 90 },

  // Componentes de Fechas
  { sourceKey: 'fechaHoyDd', patterns: [/^text121$/i, /d[ií]a.*emisi[oó]n/i, /^d[ií]a$/i], transform: 'date_dd', baseWeight: 85 },
  { sourceKey: 'fechaHoyMm', patterns: [/^text122$/i, /mes.*emisi[oó]n/i, /^mes$/i], transform: 'date_mm', baseWeight: 85 },
  { sourceKey: 'fechaHoyYyyy', patterns: [/^text123$/i, /a[ñn]o.*emisi[oó]n/i, /^a[ñn]o$/i], transform: 'date_yyyy', baseWeight: 85 },
  { sourceKey: 'fechaIngresoDd', patterns: [/^text124$/i, /d[ií]a.*ingreso/i, /d[ií]a.*atenci[oó]n/i], transform: 'date_dd', baseWeight: 85 },
  { sourceKey: 'fechaIngresoMm', patterns: [/^text125$/i, /mes.*ingreso/i, /mes.*atenci[oó]n/i], transform: 'date_mm', baseWeight: 85 },
  { sourceKey: 'fechaIngresoYyyy', patterns: [/^text126$/i, /a[ñn]o.*ingreso/i, /a[ñn]o.*atenci[oó]n/i], transform: 'date_yyyy', baseWeight: 85 },
  { sourceKey: 'fechaNacimientoDd', patterns: [/^text127$/i, /d[ií]a.*nac/i], transform: 'date_dd', baseWeight: 85 },

  // Antecedentes Médicos
  { sourceKey: 'antecedentesPersonalesPatologicos', patterns: [/^text138$/i, /antecedentes.*patol[oó]gicos/i, /^app$/i, /patologias.*previas/i], baseWeight: 95 },
  { sourceKey: 'antecedentesPersonalesNoPatologicos', patterns: [/no.*patol[oó]gicos/i, /^apnp$/i, /toxicoman[ií]as/i], baseWeight: 95 },
  { sourceKey: 'antecedentesHeredofamiliares', patterns: [/heredo.*fam/i, /^ahf$/i, /antecedentes.*familiares/i], baseWeight: 95 },
  { sourceKey: 'antecedentesGinecoObstetricos', patterns: [/g[ií]neco/i, /^ago$/i, /obst[eé]tric/i], baseWeight: 95 },
  { sourceKey: 'alergias', patterns: [/alergia/i, /reacci[oó]n.*medicamentosa/i], baseWeight: 95 },

  // Cuadro Clínico y Semiología
  { sourceKey: 'motivoConsulta', patterns: [/motivo.*(de\s+)?consulta/i, /causa.*atenci[oó]n/i, /mecanismo/i], baseWeight: 90 },
  { sourceKey: 'padecimientoActual', patterns: [/padecimiento.*actual/i, /historia.*enfermedad/i, /signos.*s[ií]ntomas/i], baseWeight: 90 },
  { sourceKey: 'resumenMedico', patterns: [/^text139$/i, /resumen.*cl[ií]nico/i, /resumen.*m[eé]dico/i, /descripci[oó]n.*cuadro/i], baseWeight: 90 },
  { sourceKey: 'exploracionFisica', patterns: [/exploraci[oó]n.*f[ií]sica/i, /examen.*f[ií]sico/i, /habitus/i], baseWeight: 90 },
  { sourceKey: 'estudiosAuxiliares', patterns: [/^text1$/i, /estudios.*auxiliares/i, /laboratorio/i, /gabinete/i, /rayos.*x/i, /imagenolog[ií]a/i], baseWeight: 90 },

  // Diagnóstico y Tratamiento
  { sourceKey: 'codigoCie10', patterns: [/c[oó]digo.*cie/i, /cie.*10/i, /^cie$/i], baseWeight: 98 },
  { sourceKey: 'diagnosticoCie', patterns: [/^text140$/i, /diagn[oó]stico.*cie/i, /^dx.*cie$/i], baseWeight: 95 },
  { sourceKey: 'diagnostico', patterns: [/diagn[oó]stico/i, /^dx$/i, /impresi[oó]n.*diagn[oó]stica/i], baseWeight: 90 },
  { sourceKey: 'tratamientoPlan', patterns: [/^text145$/i, /tratamiento/i, /plan.*manejo/i, /terap[eé]utica/i, /medicamentos.*recetados/i], baseWeight: 95 },
  { sourceKey: 'pronostico', patterns: [/pron[oó]stico/i, /complicaciones/i, /evoluci[oó]n.*esperada/i], baseWeight: 90 },

  // Médico Tratante e Institución
  { sourceKey: 'medicoNombre', patterns: [/^text146$/i, /^text153$/i, /nombre.*m[eé]dico/i, /m[eé]dico.*tratante/i, /firma.*m[eé]dico/i], baseWeight: 95 },
  { sourceKey: 'medicoCedula', patterns: [/^text151$/i, /c[eé]dula.*prof/i, /reg.*ssa/i, /c[oó]digo.*profesional/i], baseWeight: 98 },
  { sourceKey: 'medicoEspecialidad', patterns: [/^text147$/i, /especialidad/i], baseWeight: 95 },
  { sourceKey: 'medicoEmail', patterns: [/^text148$/i, /correo.*m[eé]dico/i, /email/i], baseWeight: 90 },
  { sourceKey: 'medicoTelefono', patterns: [/^text149$/i, /^text150$/i, /tel[eé]fono.*m[eé]dico/i, /celular/i], baseWeight: 90 },
  { sourceKey: 'hospital', patterns: [/^text130$/i, /nombre.*hospital/i, /sanatorio/i, /cl[ií]nica/i], baseWeight: 95 },
  { sourceKey: 'lugar', patterns: [/^text131$/i, /lugar.*atenci[oó]n/i, /ciudad/i], baseWeight: 90 },
  { sourceKey: 'lugarFecha', patterns: [/^text152$/i, /lugar.*fecha/i], baseWeight: 90 },
];
```

---

## 6. Arquitectura de Interfaces de Usuario (UI/UX)

### 6.1 Constructor / Editor de Formatos de Aseguradoras (`InsurerFormatBuilderModal`)
Ubicación: Accesible desde el menú institucional bajo **Aseguradoras** -> **Editor de Formatos**.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│  ⚙️ Administrador de Formatos de Aseguradora · MediSwift                              │
├──────────────────────────────────────┬─────────────────────────────────────────────────┤
│  Panel Izquierdo: Plantilla PDF      │  Panel Derecho: Mapeador Dinámico de Campos     │
│  [Cargar PDF] [Descargar] [Inspecc.] │  🔍 Buscar campo...   [⚡ Auto-Sugerir Mapeo]    │
│  ┌────────────────────────────────┐  ├─────────────────────────────────────────────────┤
│  │                                │  │ Campo PDF: Text117                              │
│  │   INFORME MÉDICO               │  │ Etiqueta: Nombre del Paciente                   │
│  │   ┌──────────────────────────┐ │  │ Origen: [ Paciente → Nombre Completo      ▼ ]   │
│  │   │ Text117 [Mapeado: Nombre]│ │  │ Confianza: 95% (Alta)                           │
│  │   └──────────────────────────┘ │  ├─────────────────────────────────────────────────┤
│  │   ┌────────┐  ┌──────────────┐ │  │ Campo PDF: Text140                              │
│  │   │Text118 │  │Text140 [Dx]  │ │  │ Etiqueta: Diagnóstico Principal                 │
│  │   └────────┘  └──────────────┘ │  │ Origen: [ Historia Clínica → Diagnóstico + CIE▼ ]│
│  │                                │  │ Confianza: 95% (Alta)                           │
│  │   [Página 1 de 2]              │  ├─────────────────────────────────────────────────┤
│  │                                │  │ [➕ Añadir Campo]  [Restaurar Predeterminados]    │
│  └────────────────────────────────┘  │                                                 │
├──────────────────────────────────────┴─────────────────────────────────────────────────┤
│  Comentario de Versión: [Se actualizó mapeo de signos vitales para Quálitas v2]        │
│  [Cancelar]                                                     [💾 Guardar en Firebase]│
└────────────────────────────────────────────────────────────────────────────────────────┘
```

**Principios UI del Constructor**:
1. **Estilo Tailwind Estricto**: Basado al 100% en variables institucionales (`theme.panel`, `theme.text`, `theme.border`). No se usan clases `.as-*` en las herramientas administrativas.
2. **Inspección Visual del AcroForm**: Cada recuadro del PDF se destaca con un borde cian semitransparente indicando su nombre de campo y estado de mapeo.
3. **Filtros Rápidos**: Botones para filtrar `Todos`, `Mapeados`, `Sin Asignar` y `Obligatorios`.
4. **Prueba en Vivo**: Posibilidad de seleccionar un paciente de prueba para ver cómo se resuelven los campos en tiempo real antes de guardar en Firestore.

### 6.2 Generación y Previsualización en el Flujo Clínico (`SplitInsuranceLiveViewer`)
Ubicación: Columna derecha interactiva del módulo de Historia Clínica (`HistoriaClinicaSuite.tsx`).

```
┌──────────────────────────────────────────┬──────────────────────────────────────────┐
│   COLUMNA IZQUIERDA (50%)                │   COLUMNA DERECHA (50%)                  │
│   Historia Clínica Nativa (LetterSheet)  │   Visor en Vivo de Aseguradora (Split)   │
│   [Estilo Papel Blanco AcheSwift]        │   [Auto-Fill Live · Aseguradora Oficial] │
│                                          │                                          │
│   .as-doc .as-sec                        │   Aseguradora: [ Quálitas Seguros    ▼ ] │
│   ┌────────────────────────────────────┐ │   Formato:     [ Informe de Accidente▼ ] │
│   │ Motivo de Consulta:                │ │   Modo: [ 📄 Réplica HTML ] [ 👁️ PDF Live ]│
│   │ Accidente automovilístico          │ │                                          │
│   ├────────────────────────────────────┤ │   ┌────────────────────────────────────┐ │
│   │ Padecimiento Actual:               │ │   │ Vista previa actualizada conforme  │ │
│   │ Paciente que refiere colisión...   │ │   │ el médico teclea en la izquierda...│ │
│   │                                    │ │   │                                    │ │
│   │                                    │ │   │ [Verificación de requisitos OK]    │ │
│   └────────────────────────────────────┘ │   └────────────────────────────────────┘ │
│                                          │   [🖨️ Descargar e Imprimir Informe Oficial]│
└──────────────────────────────────────────┴──────────────────────────────────────────┘
```

**Beneficios para el Médico**:
- Conforme escribe en la Historia Clínica nativa, el informe de la aseguradora se alimenta de manera reactiva en tiempo real (debounced a 450 ms).
- Modo Réplica HTML: Simulación visual en papel blanco para revisión ultra-rápida.
- Modo PDF Live: Renderizado auténtico con `pdf-lib` listo para enviar a la aseguradora.

---

## 7. Verificación de Cumplimiento Normativo y Mandamientos (`GEMINI.md`)

| Criterio | Mandamiento MediSwift / Norma | Estrategia de Implementación |
| :--- | :--- | :--- |
| **1. UI de Documentos** | Renderizado en papel blanco obligatorio (`LetterSheetCanvas`, `.as-doc`, `.as-sec`, `.as-grid`, `.as-field`, `.as-val`). | La previsualización de documentos clínicos y réplicas de informes usa rigurosamente `LetterSheetCanvas` y estilos AcheSwift. |
| **2. UI General** | Menús, modales y paneles en Tailwind CSS apoyados en `theme.*`. Prohibido `.as-*` fuera del lienzo. | El constructor de formatos (`InsurerFormatBuilderModal`), selectores y botones administrativos usan únicamente clases de Tailwind con variables de tema. |
| **3. Pacientes Ambulatorios** | Por defecto `esAmbulatorio: true`, `estado: 'Ambulatorio'`. No preguntar si es ambulatorio sino si se quedará hospitalizado. | Toda resolución demográfica de paciente conserva y respeta el estado ambulatorio por omisión. |
| **4. Trazabilidad (NOM-004/024)** | Registro obligatorio de autor, timestamp y detalle en cada edición o borrado. | Cada formato nuevo o editado almacena `revisions[]` con `actorNombre`, `actorUid`, `at` y `detalle`. La generación de informes añade una entrada a `patient.bitacora`. |
| **5. Inmutabilidad Relativa** | Ventana de gracia de 30 minutos; posteriormente solo adendas. | Los informes oficiales firmados y sellados quedan vinculados como eventos clínicos cerrados (`status: 'cerrada'`), inmutables tras 30 minutos. |
| **6. Borrado Lógico** | Prohibido el `hard delete` en base de datos. Usar banderas `activo: false`, `deleted: true`. | Tanto los formatos de aseguradoras como los expedientes aplican soft-delete (`activo: false`, `deletedAt`, `deletedBy`), prohibiendo el borrado físico en `firestore.rules`. |
| **7. Estabilidad TypeScript** | `npm run build` sin errores en `tsc -b`. | Todas las interfaces y funciones están estrictamente tipadas sin recursiones ni `any` indebidos. |

---

## 8. Hoja de Ruta para Implementación en Fase de Desarrollo

1. **Capa de Tipos y Constantes**:
   - Crear `src/types/insuranceEngine.ts` con las interfaces diseñadas.
   - Expandir `src/utils/informeHcMap.ts` con el catálogo completo de reglas canónicas y cálculo de similitud.
2. **Capa de Servicios**:
   - Crear `src/services/insuranceFormatService.ts` para operaciones CRUD en Firestore (`insurance_formats`) y sincronización con Firebase Storage.
   - Refactorizar `src/utils/fillMappedPdf.ts` para soportar transformaciones dinámicas (`uppercase`, fechas segmentadas, marcas booleanas, etc.).
3. **Capa de Componentes de Interfaz**:
   - Actualizar `PdfFormFieldEditor.tsx` / `InsurerFormatBuilderModal.tsx` con el motor heurístico de sugerencias.
   - Adaptar `SplitInsuranceLiveViewer.tsx` para cargar dinámicamente cualquier plantilla configurada desde Firestore en lugar de solo Quálitas/CHUBB.
4. **Verificación y Pruebas**:
   - Ejecutar suite de pruebas con `npm run build` y verificar compatibilidad con las reglas de Firestore.
