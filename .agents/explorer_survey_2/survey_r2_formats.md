# R2: Integración y Paridad Completa de Formatos Clínicos AcheSwift en MediSwift
**Reporte Técnico de Levantamiento, Arquitectura de Esquemas y Matriz de Paridad**
*Fecha de Levantamiento: 2026-08-31*
*Autor: Explorer 2 (Teamwork Explorer)*

---

## 1. Resumen Ejecutivo

El presente reporte provee una auditoría técnica profunda y exhaustiva de los formatos clínicos, esquemas de datos, subtipos por edad, notas de evolución, solicitudes de interconsulta, membrete institucional (logotipo, encabezados y pie de página) y motores de impresión/PDF en **AcheSwift** (`c:\Users\Jose\OneDrive\Desktop\ache-swift`) y **MediSwift** (`c:\Users\Jose\Desktop\Proyectos\MedicaCiudad`).

### Hallazgos Principales:
1. **Formatos Clínicos en AcheSwift**:
   - AcheSwift implementa cinco paneles de documentos principales:
     - `#doc_hc`: Historia Clínica General / Adulto (NOM-004-SSA3-2012, 14 secciones).
     - `#doc_hc_ped`: Historia Clínica Pediátrica (NOM-031 / NOM-004, antecedentes perinatales, vacunas, desarrollo psicomotor, percentiles y datos del tutor).
     - `#doc_hc_rn`: Historia Clínica del Recién Nacido (NOM-007-SSA2-2016 / NOM-004, APGAR 1/5/10 min, Silverman-Andersen, tamizajes, profilaxis, reanimación y datos maternos).
     - `#doc_evol`: Nota de Evolución (Formato hospitalario SOAP con signos vitales, evolución, labs, diagnósticos, plan y pronóstico).
     - `#doc_interconsulta`: Solicitud Formal de Interconsulta Médica (NOM-004 Cláusula 6.3, con selección de 16 especialidades, prioridad urgente/programada, resumen clínico y sección de programación hospitalaria).
2. **Paridad y Adaptación en MediSwift**:
   - MediSwift cuenta con múltiples componentes clínicos:
     - `HistoriaClinicaSuite.tsx`: Suite interactiva con selector de modalidades (`adulto`, `pediatrico`, `rn`), soporte para 6 SOAP Macros, 4 Emergency Order Bundles y 5 Rx Regimens.
     - `Nom004Tab.tsx`: Vista de expediente clínico hospitalario estructurado con exportación DOCX y visor de impresión independiente.
     - `NotaMedicaTab.tsx`: Vista con selector multidocumento (`hc`, `hc_ped`, `hc_rn`, `evol`, `interconsulta`, `urgencias`, `qx`, `egreso`) e incrustación iframe bidireccional vía postMessage y `AcheSwiftSyncService`.
     - `SolicitudesTab.tsx`: Solicitud de laboratorio, imagenología e interconsulta médica especializada.
     - `ConsentimientoTab.tsx`: Gestión integral de consentimiento informado bajo NOM-004 Numeral 10.1 con catálogo de plantillas, sellado legal y firmas.
3. **Membrete Institucional y Logotipo**:
   - Ambas aplicaciones comparten el logotipo oficial vector/PNG de **Hospital Médica de la Ciudad** (`HOSPITAL_LOGO_BASE64` en `src/constants/hospitalBranding.ts` y en los encabezados AcheSwift).
   - Los datos oficiales de contacto (Av. Fco. I. Madero #714, Col. Primera, C.P. 21100, Mexicali, B.C., Tel. 686 552-5220) están estandarizados en los generadores de impresión (`clinicalPrintViewer.ts`, `printDocumentPopup.ts`, `print.ts`) y en el motor PDF (`ClinicalPdfEngine.ts`).

---

## 2. Inventario Comparativo de Formatos Clínicos (AcheSwift vs MediSwift)

| Formato Clínico | AcheSwift (AS) | MediSwift (MS) | Estado de Paridad |
|---|---|---|---|
| **Historia Clínica Adulto** | `#doc_hc` en `index.html` (14 secciones completas) | `HistoriaClinicaSuite.tsx` (modalidad: `adulto`), `Nom004Tab.tsx`, `NotaMedicaTab.tsx` | **100% Compatible** (Bidireccional vía `acheSwiftAdapter.ts`) |
| **Historia Clínica Pediátrica** | `#doc_hc_ped` en `hc-ped-rn.js` (Perinatal, vacunas, hitos, tutor, percentiles) | `HistoriaClinicaSuite.tsx` (modalidad: `pediatrico`), `NotaMedicaTab.tsx` (docTipo: `hc_ped`) | **Paridad Funcional** (Subcampos mapeados en `PediatricoInfo`) |
| **Historia Clínica Recién Nacido** | `#doc_hc_rn` en `hc-ped-rn.js` (APGAR, Silverman, tamices, parto, datos madre) | `HistoriaClinicaSuite.tsx` (modalidad: `rn`), `NotaMedicaTab.tsx` (docTipo: `hc_rn`) | **Paridad Funcional** (Subcampos mapeados en `PediatricoInfo` y `acheSwiftAdapter.ts`) |
| **Nota de Evolución** | `#doc_evol` en `index.html` (SV, evolución, labs, dx, tx, pronóstico) | `NotaMedicaTab.tsx` (docTipo: `evol`), `ClinicalDocRow.tsx`, `clinicalNotesService.ts` | **100% Compatible** (Trazabilidad multi-nota inmutable NOM-004 5.10) |
| **Solicitud de Interconsulta** | `#doc_interconsulta` en `index.html` (16 especialidades, prioridad, resumen) | `SolicitudesTab.tsx` (sección y print window), `NotaMedicaTab.tsx` (docTipo: `interconsulta`) | **100% Compatible** (Ventana de impresión con membrete oficial) |
| **Consentimiento Informado** | Integrado en flujo de recepción / modal de atención | `ConsentimientoTab.tsx` (NOM-004 10.1 con plantillas, sellado legal y firmas) | **Superior en MediSwift** (Cumplimiento normativo avanzado) |
| **Órdenes de Lab / Imagen** | Integrado en plan terapéutico y órdenes | `SolicitudesTab.tsx` con paquetes diagnósticos 1-click (`EMERGENCY_ORDER_BUNDLES`) | **Superior en MediSwift** (Integración con catálogo y facturación) |
| **Receta Farmacológica** | Sección de receta en HC y modal de impresión | `RecetaTab.tsx` con vademécum hospitalario, plantillas de dosis y posología | **100% Compatible** (Normalización bidireccional en `acheSwiftAdapter.ts`) |

---

## 3. Arquitectura y Mapeo Detallado de Historia Clínica (HC) y Subtipos por Edad

### 3.1. Reglas de Detección y Conmutación por Grupo Etario

En ambas plataformas, el cálculo de edad se realiza a partir de la fecha de nacimiento (`fnac` / `fechaNacimiento`):
- **Neonato / Recién Nacido (`rn`)**:
  - Criterio: `edad === 0` o `edad < 1 mes` (o selección explícita de `hc_rn`).
  - Enfoque: NOM-007-SSA2-2016 (Atención de la mujer durante el embarazo, parto y puerperio, y de la persona recién nacida).
  - Componentes críticos: Datos maternos y patología del embarazo, vía de nacimiento, APGAR al 1, 5 y 10 minutos, escala Silverman-Andersen, métodos de estimación de edad gestacional (Capurro/Ballard), tamices metabólico/auditivo/cardiaco, profilaxis (vitamina K, oftálmica), alimentación y reflejos arcaicos.
- **Pediátrico (`pediatrico`)**:
  - Criterio: `edad >= 1 mes` y `edad < 18 años` (o selección explícita de `hc_ped`).
  - Enfoque: NOM-031-SSA2-1999 / NOM-004-SSA3-2012.
  - Componentes críticos: Identificación del padre/madre/tutor legal (responsable legal), antecedentes perinatales relevantes, esquema de vacunación (Cartilla Nacional de Salud), alimentación y ablactación, desarrollo psicomotor (hitos del desarrollo), somatometría completa con perímetro cefálico y percentiles.
- **Adulto / General (`adulto`)**:
  - Criterio: `edad >= 18 años` (o selección explícita de `hc`).
  - Enfoque: NOM-004-SSA3-2012 (Expediente clínico general).
  - Componentes críticos: 14 secciones completas que incluyen Antecedentes Heredofamiliares, Personales No Patológicos, Personales Patológicos, Antecedentes Gineco-Obstétricos (condicionales para sexo femenino), Interrogatorio por 9 aparatos y sistemas, Exploración física segmentaria, Catálogo CIE-10/CIE-11, Pronóstico fundamentado y Plan terapéutico.

---

### 3.2. Matriz de Mapeo de Campos: AcheSwift HTML Input <-> MediSwift TS Model <-> Firestore

| Sección / Concepto | Campo HTML en AcheSwift (`name`) | Propiedad TS MediSwift (`NotaMedicaNom004`) | Propiedad en `Patient` / Firestore |
|---|---|---|---|
| **Apellido Paterno** | `apellido_paterno` | `splitFullName(patient.nombre).paterno` | `patient.nombre` (compuesto) |
| **Apellido Materno** | `apellido_materno` | `splitFullName(patient.nombre).materno` | `patient.nombre` (compuesto) |
| **Nombres** | `nombres` | `splitFullName(patient.nombre).nombres` | `patient.nombre` (compuesto) |
| **Fecha de Atención / HC** | `fecha_hc` / `med_fecha` | — | `patient.fechaIngreso` |
| **Fecha de Nacimiento** | `fnac` | — | `patient.fechaNacimiento` |
| **Edad del Paciente** | `edad` | — | `patient.edad` |
| **Género / Sexo** | `genero` | — | `patient.sexo` ('M' \| 'F') |
| **CURP / Identificación** | `curp` | — | `patient.acheSwift.data.curp` |
| **Alergias Lista** | `alergias_lista` / `app_alergias` | `alergias` | `patient.alergias` |
| **Aseguradora / Expediente** | `expediente` / `aseguradora` | — | `patient.aseguradora` |
| **Póliza / Siniestro** | `n_poliza` / `n_siniestro` | — | `patient.poliza` / `patient.siniestro` |
| **Motivo de Consulta** | `motivo` / `motivo_consulta` | `motivoConsulta` | `historiaClinicaNom004.motivoConsulta` |
| **Padecimiento Actual** | `padecimiento` / `padecimiento_actual` | `padecimientoActual` | `historiaClinicaNom004.padecimientoActual` |
| **AHF (Diabetes)** | `ahf_dm` | `antecedentesHeredofamiliares` (formateado) | `historiaClinicaNom004.antecedentesHeredofamiliares` |
| **AHF (Hipertensión)** | `ahf_hta` | `antecedentesHeredofamiliares` (formateado) | `historiaClinicaNom004.antecedentesHeredofamiliares` |
| **AHF (Cardiopatías)** | `ahf_cardio` | `antecedentesHeredofamiliares` (formateado) | `historiaClinicaNom004.antecedentesHeredofamiliares` |
| **AHF (Tiroides/Cáncer/Otros)**| `ahf_tiroides`, `ahf_ca`, `ahf_otros` | `antecedentesHeredofamiliares` | `historiaClinicaNom004.antecedentesHeredofamiliares` |
| **APNP (Higiene/Alimentación)**| `apnp_higiene`, `apnp_alim` | `antecedentesPersonalesNoPatologicos` | `historiaClinicaNom004.antecedentesPersonalesNoPatologicos` |
| **APNP (Tabaco/Alcohol/Drogas)**| `apnp_tabaco`, `apnp_alcohol`, `apnp_drogas`| `antecedentesPersonalesNoPatologicos` | `historiaClinicaNom004.antecedentesPersonalesNoPatologicos` |
| **APP (Cirugías/Hosp/Meds)** | `app_cirugias`, `app_hosp`, `app_meds` | `antecedentesPersonalesPatologicos` | `historiaClinicaNom004.antecedentesPersonalesPatologicos` |
| **AGO (Menarca, FUM, G-P-C-A)** | `go_menarca`, `go_fum`, `go_g`, `go_p` | `antecedentesGinecoObstetricos` | `historiaClinicaNom004.antecedentesGinecoObstetricos` |
| **Aparatos y Sistemas (9)** | `dig_*`, `resp_*`, `cv_*`, `gu_*`, etc. | `interrogatorioAparatosSistemas` | `historiaClinicaNom004.interrogatorioAparatosSistemas` |
| **Signos Vitales: Presión** | `pa` / `sv_ta` | — | `patient.signosVitales.ta` |
| **Signos Vitales: FC / FR** | `fc` / `fr` | — | `patient.signosVitales.fc` / `fr` |
| **Signos Vitales: Temp / SpO2**| `temp` / `sato2` | — | `patient.signosVitales.temp` / `satO2` |
| **Somatometría: Peso / Talla**| `peso` / `talla` | `somatometria.peso` / `talla` | `historiaClinicaNom004.somatometria` |
| **Somatometría: IMC** | `imc` (calculado auto) | `somatometria.imc` | `historiaClinicaNom004.somatometria.imc` |
| **Somatometría: Perímetro Cef**| `ped_pc` / `rn_pc` / `perimetroCefalico` | `somatometria.perimetroCefalico` | `historiaClinicaNom004.somatometria.perimetroCefalico` |
| **Exploración Física Segmentos**| `habitus`, `ef_cabeza`, `ef_torax`, etc. | `exploracionFisica` | `historiaClinicaNom004.exploracionFisica` |
| **Estudios Laboratorio / Gabinete**| `estudios` | `estudiosAuxiliares` | `historiaClinicaNom004.estudiosAuxiliares` |
| **Diagnóstico Clínico** | `dx` / `diagnostico` | `diagnostico` | `patient.diagnostico` / `hc.diagnostico` |
| **Código CIE-10** | `cie10` / `codigoCie10` | `codigoCie10` | `historiaClinicaNom004.codigoCie10` |
| **Pronóstico** | `pronostico` + `pronostico_fund` | `pronostico` | `historiaClinicaNom004.pronostico` |
| **Plan Terapéutico** | `plan` / `plan_tratamiento` | `tratamientoPlan` | `historiaClinicaNom004.tratamientoPlan` |
| **Médico Firmante** | `med_firmante_id` / `med_nombre` | — | `patient.notaFirma` / `staff` |
| **Cédula Profesional** | `med_cedula` | — | `patient.notaFirma.cedula` |
| **Tutor Nombre / Tel** | `tutor_nombre` / `tutor_tel` | `pediatrico.tutorNombre` / `tutorTel` | `historiaClinicaNom004.pediatrico` |
| **Perinatal: Semanas / Parto**| `ped_eg_sem` / `ped_parto` / `rn_eg` | `pediatrico.semanasGestacion` / `tipoParto` | `historiaClinicaNom004.pediatrico` |
| **APGAR (1 / 5 / 10 min)** | `ped_apgar` / `rn_apgar1` / `rn_apgar5` | `pediatrico.apgar` | `historiaClinicaNom004.pediatrico.apgar` |
| **Silverman-Andersen** | `rn_silverman` | `pediatrico.silverman` | `historiaClinicaNom004.pediatrico.silverman` |
| **Peso / Talla al Nacer** | `ped_peso_nacer` / `ped_talla_nacer` | `pediatrico.pesoNacer` / `tallaNacer` | `historiaClinicaNom004.pediatrico` |
| **Alimentación y Lactancia** | `ped_alimentacion` / `rn_lactancia` | `pediatrico.alimentacion` | `historiaClinicaNom004.pediatrico.alimentacion` |
| **Esquema de Vacunas** | `ped_vacunas` / `rn_vacunas_nac` | `pediatrico.vacunacion` | `historiaClinicaNom004.pediatrico.vacunacion` |
| **Desarrollo Psicomotor** | `ped_desarrollo` | `pediatrico.desarrolloPsicomotor` | `historiaClinicaNom004.pediatrico.desarrolloPsicomotor` |

---

## 4. Notas de Evolución, Valoración, Interconsulta y Notas Médicas

### 4.1. Nota de Evolución (Formato Hospitalario)
- **Estructura en AcheSwift (`#doc_evol`)**:
  - Encabezado: Logotipo Médica de la Ciudad + `NOTA DE EVOLUCIÓN`.
  - Ficha: Datos del paciente, fecha (`ne_fecha`), hora (`ne_hora`), edad calculada, sexo y cuarto/servicio.
  - Signos vitales compactos: Peso, Talla, IMC (automático), TA, FC, FR, Temp, SpO2.
  - Bloques narrativos estructurados:
    1. *Evolución y actualización del cuadro clínico* (`ne_evolucion`).
    2. *Resultados de estudios de laboratorio y gabinete* (`ne_labs`).
    3. *Diagnóstico(s)* (`ne_dx`).
    4. *Tratamiento e indicaciones médicas* (`ne_tratamiento`).
    5. *Pronóstico* (`ne_pronostico`).
  - Médico tratante: Selector de médico firmante de catálogo, nombre, cédula, universidad y firma.
  - Pie de página institucional oficial con datos de Mexicali.
- **Implementación en MediSwift**:
  - Manejo inmutable bajo NOM-004 Numerales 5.10 y 5.11 (`clinicalNotesService.ts`).
  - Registro de eventos clínicos `type: 'nota_evolucion'` sin sobrescribir la Historia Clínica inicial (`acheSwiftAdapter.ts:578-595`).
  - Visualización y edición en `NotaMedicaTab.tsx` (conmutador a `evol`) y en `ClinicalDocRow.tsx` dentro de `PatientVisitHub.tsx`.

---

### 4.2. Solicitud Formal de Interconsulta Médica
- **Estructura en AcheSwift (`#doc_interconsulta`)**:
  - Encabezado institucional oficial: Logotipo Médica de la Ciudad + `SOLICITUD FORMAL DE INTERCONSULTA` + `HOSPITAL MÉDICA DE LA CIUDAD — MEXICALI, B.C.`.
  - Sección 1: Datos Generales (Nombre, edad, género, aseguradora, fecha/hora de solicitud).
  - Servicio solicitado (Selector de 16 especialidades: Traumatología, Cirugía General, Radiología, Urología, Ginecología, Oftalmología, Medicina Interna, Neumología, Urgencias/UCI, Cardiología, Neurología, Otorrino, Anestesiología, Pediatría, Otro).
  - Diagnóstico presuntivo / CIE-10 (`ic_diagnostico`).
  - Sección 2: Motivo y justificación clínica de la interconsulta (`ic_resumen_clinico`).
  - Sección 3: Tipo / Prioridad de la consulta (Radio: `PROGRAMADA` vs `URGENTE`).
  - Sección 4: Médico solicitante (Firmante de catálogo, nombre, cédula, universidad).
  - Sección 5: Reservado para programación hospitalaria (Fecha programada `ic_prog_dia`, hora `ic_prog_hora`, médico que atenderá `ic_medico_atiende`, persona que programó `ic_persona_programo`).
  - Pie de página: NOM-004-SSA3-2012 / Hospital Médica de la Ciudad.
- **Implementación en MediSwift**:
  - `SolicitudesTab.tsx`: Sección dedicada a Interconsulta con selección de especialidad y botón de impresión en ventana independiente (`openInterconsultaWindow`).
  - `clinicalPrintViewer.ts`: Renderiza la plantilla completa con membrete oficial, datos del paciente, resumen clínico y casillas de prioridad.

---

### 4.3. Notas de Valoración, Ingreso, Urgencias y Egreso
- **En MediSwift**:
  - Se encuentran catalogadas en `src/types/clinicalNote.ts` (`ClinicalNoteKind = 'historia_clinica' | 'evolucion' | 'interconsulta' | 'urgencias' | 'ingreso' | 'egreso' | 'otro'`).
  - `NotaMedicaTab.tsx` incluye botones para alternar entre los tipos de documentos (`DOC_TIPOS`).
  - Cada documento generado puede ser bloqueado (cerrado con firma digital y sello temporal) o editado en período de gracia, guardando bitácora de auditoría inmutable en Firestore.

---

## 5. Membrete Institucional, Logotipo y Pie de Página

### 5.1. Activos del Logotipo Institucional

| Activo | Ruta en MediSwift | Ruta / Uso en AcheSwift | Estado |
|---|---|---|---|
| **Logo Médica de la Ciudad (PNG)** | `src/assets/logo-medicaciudad.png` | `public/ache-swift/assets/logo-medicaciudad.png` | **Idéntico** |
| **Logo Médica de la Ciudad (Base64)** | `src/constants/hospitalBranding.ts` (`HOSPITAL_LOGO_BASE64`) | En línea en `index.html` (líneas 5114, 5126) y `hc-ped-rn.js` | **100% Idéntico** |
| **Logo MediSwift** | `src/assets/logo-mediswift.png` | Logotipo complementario para la barra superior de la app | Activo |

---

### 5.2. Especificación de Encabezados

1. **Encabezado de Pantalla (App Shell)**:
   - Contiene la barra superior con el logotipo de Médica de la Ciudad, nombre del hospital, folio del paciente y reloj en vivo.
2. **Encabezado Impreso / Ventanas de Impresión HTML (`openClinicalPrintWindow`, `openPrintableClinicalPopup`)**:
   - Logotipo institucional de Médica de la Ciudad alineado a la izquierda (altura renderizada: 54-58px).
   - Título: `HOSPITAL MÉDICA DE LA CIUDAD` (Azul `#1F4E79`, negrita 900).
   - Subtítulo: `Cuidamos la vida — Urgencias 24 hrs`.
   - Bloque lateral derecho: Folio del paciente (`EXP: MDC-XXXX`), badge `NOM-004-SSA3-2012` y fecha/hora con precisión de segundos.
   - Borde inferior: Línea sólida de 2.5px en color azul institucional `#1F4E79`.
3. **Encabezado PDF (Motor `ClinicalPdfEngine` con `pdf-lib`)**:
   - Caja contenedora superior con fondo sutil (`rgb(0.96, 0.97, 0.98)`), borde perimetral y tipografía Helvetica-Bold.
   - Título formal: `HOSPITAL MÉDICA DE LA CIUDAD`.
   - Subtítulo normativo: `HISTORIA CLÍNICA Y NOTA MÉDICA · NOM-004-SSA3-2012 / NOM-024-SSA3-2010`.
   - Dirección y teléfono oficial de Mexicali.

---

### 5.3. Especificación de Pie de Página

1. **Pie de Página Estático (Matching AcheSwift)**:
   ```html
   <footer class="doc-footer-static" style="margin-top:24px;padding-top:8px;border-top:1.5px solid #1F4E79;text-align:center;font-size:8pt;color:#475569;line-height:1.4;">
     <div><strong>Hospital Médica de la Ciudad</strong> · Cuidamos la vida — Urgencias 24 hrs</div>
     <div style="font-size:7.5pt;color:#64748b;margin-top:1px;">Av. Fco. I. Madero #714, Col. Primera, C.P. 21100, Mexicali, B.C. · Tel. (686) 552-5220</div>
     <div style="font-size:7pt;color:#94a3b8;margin-top:2px;text-transform:uppercase;">Documento Clínico Confidencial · Cumplimiento NOM-004-SSA3-2012 / NOM-024-SSA3-2012 · SELLO: [HASH]</div>
   </footer>
   ```
2. **Pie de Página de Repetición Continua en Impresión (`.print-running-footer`)**:
   - En AcheSwift y en las ventanas de impresión de MediSwift se utiliza la directiva `@media print` para garantizar que el pie aparezca al final de cada página con el texto oficial:
     - `Hospital Médica de la Ciudad`
     - `Av. Fco. I. Madero 714, Primera, 21100 Mexicali, B.C. · Tel. 686 552 5220`
     - `Confidencial · NOM-004-SSA3-2012`

---

## 6. Motores de Impresión, Estilos Print CSS y Generación PDF

### 6.1. Visor de Impresión HTML (`src/utils/clinicalPrintViewer.ts`)
- **Propósito**: Renderiza cualquier formato clínico (Historia Clínica Adulto/Ped/RN, Notas de Evolución, Interconsultas, Consentimientos Informados, Órdenes Médicas) en una ventana emergente limpia de 980px de ancho (`_blank`), lista para imprimir (`window.print()`).
- **Características**:
  - Logotipo en Base64 sin dependencias de red.
  - Soporte completo para estilos de tabla, campos de somatometría, alertas de alergias en color rojo, addendas inmutables (NOM-004 5.10) y tarjetas de firma para paciente, médico y testigos.
  - Estilos `@media print` optimizados con `size: letter portrait; margin: 1.2cm;` y ocultamiento automático de barras de botones.

### 6.2. Generador de Documentos Clínicos Pop-up (`src/utils/printDocumentPopup.ts`)
- **Propósito**: Renderizador universal para notas de texto compiladas, notas cerradas y bitácoras de cambios.
- **Características**:
  - Encabezado con logotipo Base64, ficha de identificación del paciente y firma al pie con cédula y sello de auditoría.

### 6.3. Motor de PDF Nativo (`src/utils/clinicalPdfEngine.ts`)
- **Propósito**: Genera archivos binarios PDF vectoriales estándar (`Uint8Array`) en el navegador usando `pdf-lib` sin recurrir a librerías lentas basadas en canvas (como `html2canvas` o `jspdf`).
- **Características**:
  - Dibuja encabezado hospitalario, datos del paciente, resumen de signos vitales con cálculo de PAM e IMC, secciones NOM-004 divididas en párrafos inteligentes con ajuste de línea automático y pie de firma médica dinámica.
  - Previsualización instantánea vía `openFilePreview()` en modal integrado o pestaña nueva.

### 6.4. Generador de Formatos de Aseguradoras (`src/services/PdfExportService.ts`)
- **Propósito**: Inyecta datos clínicos en plantillas PDF oficiales preexistentes de aseguradoras (`qualitas_informe.pdf`, `chubb_informe.pdf`, `historia_clinica.pdf`).
- **Características**:
  - Mapeo de campos `AcroForm` mediante `fillQualitasPdf` y `fillChubbPdf`.

---

## 7. Plan de Acción y Recomendaciones para la Fase de Implementación (R2)

1. **Sincronización Bidireccional de Campos Pediátricos y RN**:
   - Asegurar que `acheSwiftAdapter.ts` preserve el 100% de los campos de recién nacido (`rn_*`) y perinatales (`ped_*`) al sincronizar datos entre Firestore y el payload de AcheSwift (`ache_swift_patient_payload`).
2. **Garantizar Membrete y Pie Idéntico en Todos los Formatos**:
   - Verificar que todos los generadores de impresión (`clinicalPrintViewer.ts`, `print.ts`, `printDocumentPopup.ts`, `ClinicalPdfEngine.ts`) utilicen de manera consistente las constantes centralizadas de `hospitalBranding.ts`.
3. **Validación de TypeScript y Cero Errores de Build**:
   - Comprobar que todos los tipos (`PediatricoInfo`, `NotaMedicaNom004`, `ClinicalPrintOptions`) y componentes mantengan coherencia estricta de tipos.

---
*Fin del Reporte Técnico de Levantamiento R2.*
