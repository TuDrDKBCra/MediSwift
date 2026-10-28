# Reporte de Exploración e Investigación Exhaustiva de AcheSwift

**Fecha:** 2026-10-28  
**Autor:** `explorer_survey_acheswift` (Subagente de Investigación Clínica)  
**Destinatario:** `orchestrator_4` (Conversación: `73746b7e-366f-427b-964a-d0bf4ac2c304`)  
**Repositorios analizados:**  
1. **AcheSwift Maestro:** `c:\Users\Jose\OneDrive\Desktop\ache-swift\`  
2. **AcheSwift Réplica:** `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\public\ache-swift\`  
3. **MediSwift Clínico:** `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\components\clinical\` y `src\utils\print*`

---

## 1. Resumen Ejecutivo

Se realizó un mapeo integral y comparación a bajo nivel (hash criptográfico SHA-256, análisis de árboles DOM, sintaxis AST y paridad de código) entre las suites clínicas de AcheSwift independiente y MediSwift.

**Hallazgos clave:**
- **Identidad de Archivos Críticos:** El núcleo de producción de AcheSwift (`index.html` de 837 KB, `swifts-clinical-core.js`, `hc-ped-rn.js`, `clinical-print-suite.js`, `expediente-hub.js`, `farmacia-rx-engine.js`, `instituciones-manager.js`, `cie10-catalog-es.json`, etc.) es **100% idéntico en contenido** entre el directorio Maestro (`c:\Users\Jose\OneDrive\Desktop\ache-swift\`) y la Réplica (`public/ache-swift/`). Las mínimas diferencias en archivos de configuración (`.firebaserc`, `package.json`, `firestore.rules`) se deben únicamente a terminaciones de línea (CRLF en Maestro vs LF en Réplica).
- **Formatos Clínicos Mapeados:** Se identificaron con precisión los 5 formatos clínicos requeridos:
  1. *Historia Clínica General* (`doc_hc` / `nota_hc`)
  2. *Historia Clínica Pediátrica* (`doc_hc_ped` / `hc_ped`)
  3. *Historia Clínica de Recién Nacido* (`doc_hc_rn` / `hc_rn`)
  4. *Notas de Evolución* (`doc_evol` / `nota_evolucion`)
  5. *Notas de Interconsulta* (`doc_interconsulta` / `interconsulta_medica` / `sol_interconsulta`)  
  *(Adicionalmente se mapearon Receta Médica `doc_receta`, Solicitud e Interpretación de Laboratorio `doc_lab`, Solicitud e Interpretación de Imagenología `doc_imagen` y Consentimientos Informados en `expediente-hub.js`).*
- **Discrepancia en Política Zero-Emoji:** Se detectaron **22 botones con emojis o caracteres Unicode** (`✓`, `✕`, `🏛️`, `🌐`) en AcheSwift Maestro (`index.html`, `ache_form_jsx.tsx`, `instituciones-manager.js`), mientras que MediSwift cumple rigurosamente con la política Zero-Emoji en botones (usando exclusivamente iconos vectoriales Lucide).
- **Paridad Pediátrica/Neonatal:** MediSwift cuenta con generadores de impresión dedicados (`printAcheSwiftHcPed.ts` y `printAcheSwiftHcRn.ts`), pero la captura interactiva nativa en React dentro de `AcheSwiftDocumentSheet.tsx` carece de los campos especializados definidos en `hc-ped-rn.js` (antecedentes perinatales, hitos del neurodesarrollo, esquema nacional de vacunación, valoración APGAR 1/5/10 min, Silverman-Andersen, Capurro/Ballard y tamizajes neonatales).
- **Impresión Oficial y Reglas NOM-004 / NOM-024:** Los generadores de impresión en MediSwift (`printAcheSwiftHc.ts`, etc.) requieren incorporar reglas de paginación CSS estrictas (`page-break-inside: avoid`), el identificador CLUES estandarizado y el sello de auditoría con ventana de gracia de 15 minutos que ya posee `clinical-print-suite.js`.

---

## 2. Comparativa Maestro vs Réplica

| Archivo / Componente | Maestro (`ache-swift`) | Réplica (`public/ache-swift`) | Estado de Paridad / Discrepancia |
|---|---|---|---|
| `index.html` | 837,452 bytes | 837,452 bytes | **Idéntico 1:1** (SHA-256 match) |
| `swifts-clinical-core.js` | 33,813 bytes | 33,813 bytes | **Idéntico 1:1** (SHA-256 match) |
| `hc-ped-rn.js` | 29,355 bytes | 29,355 bytes | **Idéntico 1:1** (SHA-256 match) |
| `clinical-print-suite.js` | 46,267 bytes | 46,267 bytes | **Idéntico 1:1** (SHA-256 match) |
| `expediente-hub.js` | 48,355 bytes | 48,355 bytes | **Idéntico 1:1** (SHA-256 match) |
| `farmacia-rx-engine.js` | 62,976 bytes | 62,976 bytes | **Idéntico 1:1** (SHA-256 match) |
| `instituciones-manager.js` | 98,432 bytes | 98,432 bytes | **Idéntico 1:1** (SHA-256 match) |
| `consulta-flow.js` | 18,986 bytes | 18,986 bytes | **Idéntico 1:1** (SHA-256 match) |
| `resumen-engine.js` | 40,734 bytes | 40,734 bytes | **Idéntico 1:1** (SHA-256 match) |
| `session-profile.js` | 20,908 bytes | 20,908 bytes | **Idéntico 1:1** (SHA-256 match) |
| `ipas-engine.js` | 14,762 bytes | 14,762 bytes | **Idéntico 1:1** (SHA-256 match) |
| `quality-suite.js` | 24,625 bytes | 24,625 bytes | **Idéntico 1:1** (SHA-256 match) |
| `cie10-catalog-es.json` | 741,327 bytes | 741,327 bytes | **Idéntico 1:1** (10,982 diagnósticos en español) |
| `data/pharmacy-inventory.json` | 13,414 bytes | 13,414 bytes | **Idéntico 1:1** (Inventario institucional) |
| `mobile-portrait.css` | 5,992 bytes | 5,992 bytes | **Idéntico 1:1** |
| `sw.js` | 2,144 bytes | 2,144 bytes | **Idéntico 1:1** |
| `ache_form_jsx.tsx` | 75,221 bytes | *No existe en réplica* | Presente solo en Maestro |
| `ache_form.html` / `ache_style.css` | 54,943 B / 24,585 B | *No existen en réplica* | Prototipos base solo en Maestro |
| `scripts/integrate-receta-farmacia.mjs` | 14,801 bytes | *No existe en réplica* | Scripts de utilería solo en Maestro |
| `.firebaserc`, `package.json`, `firestore.rules` | CRLF | LF | Contenido lógico idéntico, difiere solo en saltos de línea |

---

## 3. Mapeo Exhaustivo de Formatos Clínicos

### 3.1. Historia Clínica General
- **Identificadores:** `doc_hc` (AcheSwift) / `nota_hc` (MediSwift) / `AcheSwiftHistoriaClinicaSheet.tsx`.
- **Ubicación en AcheSwift:** `index.html` líneas 5722 a 6268; plantilla JSX en `ache_form_jsx.tsx`.
- **Estructura NOM-004:**
  1. *Ficha de identificación*: Apellidos, nombres, expediente, aseguradora, siniestro, póliza, reporte, inciso, cinemática de trauma, fecha nacimiento, edad calculada, CURP, alergias, teléfono, dirección, grupo étnico, origen, ocupación.
  2. *Motivo de consulta*: Textarea auto-expandible.
  3. *Padecimiento actual*: Principio y evolución cronológica.
  4. *Antecedentes Heredofamiliares (AHF)*: DM, HTA, cardiopatías, neoplasias, nefropatías, etc.
  5. *Antecedentes Personales No Patológicos (APNP)*: Habitación, higiene, alimentación, actividad física, toxicomanías/adicciones.
  6. *Antecedentes Personales Patológicos (APP)*: Enfermedades crónicas, qx, traumáticos, transfusionales, hospitalizaciones previas.
  7. *Antecedentes Gineco-Obstétricos (AGO)*: Menarca, ciclos, FUM, G/P/A/C, FPP, MPF, DOC, etc. Ocultable/inaplicable dinámicamente si el paciente es masculino.
  8. *Interrogatorio por Aparatos y Sistemas (IPAS)*: Respiratorio, cardiovascular, digestivo, genitourinario, endocrino, osteomuscular, nervioso, piel/tegumentos. Integrado con `ipas-engine.js` para generación de narrativa.
  9. *Exploración Física*: Habitus exterior, signos vitales completos, somatometría, cabeza/cuello, tórax, abdomen, genitales, extremidades, columna vertebral, exploración neurológica.
  10. *Estudios auxiliares de diagnóstico*: Laboratorio y gabinete previos.
  11. *Diagnósticos o problemas clínicos*: Buscador predictivo CIE-10 / CIE-11 con tags y textarea acumulativo.
  12. *Pronóstico*: Selectores de radio (Bueno, Regular, Malo, Reservado, Grave) con campo de fundamento.
  13. *Plan de manejo e indicación terapéutica*: Manejo farmacológico, no farmacológico, interconsultas y cita de control.
  14. *Médico tratante y establecimiento*: Firma, nombre, cédula profesional, universidad, carácter, fecha/hora y CLUES/sello del hospital.

### 3.2. Historia Clínica Pediátrica
- **Identificadores:** `doc_hc_ped` (AcheSwift) / `hc_ped` (MediSwift) / `printAcheSwiftHcPed.ts`.
- **Ubicación en AcheSwift:** Inyectado dinámicamente en `#print-area` por `hc-ped-rn.js` (`buildPedHtml()`, líneas 116-200).
- **Estructura Especializada:**
  1. *Ficha de identificación pediátrica* + *1b. Madre / Padre / Tutor responsable legal* (nombre, parentesco, edad, ocupación, escolaridad, teléfono).
  2. *Motivo de consulta e interrogatorio indirecto*.
  3. *Padecimiento actual* con desglose de inmunizaciones recientes y exposiciones.
  4. *Antecedentes perinatales*: Gestas, paras, abortos, cesáreas; control prenatal (adecuado/inadecuado/ninguno); edad gestacional al nacer (semanas); tipo de parto (vaginal/cesárea/instrumentado); peso al nacer en gramos; APGAR al 1 min y 5 min; complicaciones perinatales / estancia en UCIN.
  5. *Alimentación y desarrollo psicomotor*: Alimentación actual (seno materno, fórmula, mixta, sólidos); destete / ablactación; hitos del neurodesarrollo (sostén cefálico, sedestación, marcha, lenguaje); escolaridad / guardería; patrón de sueño y conducta.
  6. *Esquema de vacunación*: Cartilla Nacional de Salud (BCG, Hepatitis B, Hexavalente, Neumococo, Rotavirus, SRP, DPT, etc.; completas / incompletas / pendientes).
  7. *AHF y APP pediátricos*.
  8. *Somatometría y exploración física*: Peso (kg), talla/longitud (cm), perímetro cefálico (cm), percentiles de peso/talla/PC según curvas OMS/CDC, IMC pediátrico, signos vitales pediátricos (FC, FR, Temp, SatO2, PA), fontanelas, genitales / estadio de Tanner, caderas, columna y reflejos.
  9. *Diagnóstico, Pronóstico y Plan de manejo ponderal (mg/kg/día)*.
  10. *Firma del médico pediatra*.

### 3.3. Historia Clínica de Recién Nacido
- **Identificadores:** `doc_hc_rn` (AcheSwift) / `hc_rn` (MediSwift) / `printAcheSwiftHcRn.ts`.
- **Ubicación en AcheSwift:** Inyectado dinámicamente en `#print-area` por `hc-ped-rn.js` (`buildRnHtml()`, líneas 201-287).
- **Estructura Especializada:**
  1. *Ficha del recién nacido* + *1b. Datos maternos*: Nombre de la madre, edad, G/P/A/C, grupo sanguíneo y factor Rh materno, control prenatal, patologías maternas (DMG, preeclampsia, ITU, etc.), medicamentos y exposiciones en el embarazo.
  2. *Datos del parto y nacimiento*: Fecha y hora exacta de nacimiento, lugar de nacimiento, tipo de parto (vaginal eutócico/distócico, cesárea, fórceps/vacuum), presentación (cefálica/podálica), características del líquido amniótico (claro/meconial), edad gestacional calculada (semanas + días), peso al nacer (g), longitud (cm), perímetro cefálico (cm), clasificación peso/EG (AEG, PEG, GEG, prematuro, postérmino).
  3. *Valoración inmediata del RN (NOM-007-SSA2-2016)*: APGAR al 1 min, 5 min y 10 min; valoración de dificultad respiratoria mediante escala de Silverman-Andersen (0-10); maniobras de reanimación neonatal aplicadas (estímulos, VPP, intubación, masaje/fármacos); método de estimación de edad gestacional clínica (Capurro, Ballard, USG obstétrico, FUM); observaciones de la transición neonatal.
  4. *Tamizajes y profilaxis neonatal*: Aplicación de Vitamina K intramuscular; profilaxis oftálmica; vacunas al nacer (BCG, Hepatitis B); tamiz metabólico neonatal (tomado/pendiente/resultado); tamiz auditivo neonatal (pasa/no pasa); tamiz cardiaco neonatal (SpO2 pre y post-ductal).
  5. *Exploración física neonatal*: Cordón umbilical (2 arterias + 1 vena, muñón limpio), fontanelas anterior/posterior, integridad del paladar, maniobras de caderas (Ortolani / Barlow), reflejos arcaicos primitivos (moro, succión, búsqueda, prensión), descarte de malformaciones congénitas visibles.
  6. *Alimentación inicial y puerperio*: Lactancia materna precoz / sucedáneos, alojamiento conjunto, emisión de meconio (< 24-48h), primera micción.
  7. *Diagnósticos neonatales, pronóstico y plan de egreso con signos de alarma*.
  8. *Firma del médico neonatólogo / pediatra*.

### 3.4. Notas de Evolución
- **Identificadores:** `doc_evol` (AcheSwift) / `nota_evolucion` (MediSwift) / `printAcheSwiftEvol.ts`.
- **Ubicación en AcheSwift:** `index.html` líneas 6269 a 6397.
- **Estructura:** Encabezado con logotipo institucional, ficha condensada del paciente, signos vitales con cálculo automático de PAM y categoría de IMC, Evolución clínica y actualización (Subjetivo), Resultados de estudios auxiliares de laboratorio y gabinete (Objetivo), Diagnóstico o problemas clínicos actualizados (Análisis), Tratamiento e indicaciones médicas (Plan), Pronóstico y Bloque de firma del médico tratante con cédula.

### 3.5. Notas de Interconsulta
- **Identificadores:** `doc_interconsulta` (AcheSwift) / `sol_interconsulta` (MediSwift) / `printAcheSwiftInterconsulta.ts`.
- **Ubicación en AcheSwift:** `index.html` líneas 6398 a 6550.
- **Estructura:**
  - *Solicitud*: Datos del paciente, servicio emisor, servicio de especialidad solicitada (Traumatología, Cirugía General, Medicina Interna, etc.), motivo de la interconsulta, prioridad (Urgente / Ordinaria), resumen clínico con signos vitales y diagnóstico presuntivo, datos del médico solicitante.
  - *Respuesta*: Reservada para el médico interconsultante con fecha/hora de atención, hallazgos clínicos, diagnóstico definitivo, plan y recomendaciones de manejo, y firma del médico interconsultante.

---

## 4. Análisis de UX, Cálculos Clínicos y Persistencia

### 4.1. Motores de Cálculo de Signos Vitales
En `swifts-clinical-core.js` (`evaluateVitalsScores`):
- **IMC (Índice de Masa Corporal):** Fórmula $\text{peso} / \text{talla}^2$. Categorías: Bajo peso ($<18.5$), Normal ($18.5-24.9$), Sobrepeso ($25.0-29.9$), Obesidad I ($30.0-34.9$), Obesidad II ($35.0-39.9$), Obesidad III ($\ge 40.0$).
- **Presión Arterial Media (PAM):** Extrae automáticamente PAS y PAD con regex `(\d{2,3})\s*[/\-]\s*(\d{2,3})`. Calcula $(\text{PAS} + 2\times\text{PAD})/3$. Clasifica alerta: Normal ($65-105\text{ mmHg}$), Baja ($<65\text{ mmHg}$), Alta ($>105\text{ mmHg}$).
- **Índice de Choque (Shock Index):** $\text{FC} / \text{PAS}$. Alerta de riesgo de choque hemodinámico si $> 0.90$.
- **NEWS2 (National Early Warning Score 2):** Puntaje de alerta temprana agregando FR, SatO2, PAS, FC y Temperatura. Clasifica riesgo en: Bajo ($0-4$), Medio ($5-6$), Alto / Crítico ($\ge 7$).
- **qSOFA:** Evalúa FR $\ge 22$ y PAS $\le 100$. Emite alerta de sepsis si puntaje $\ge 2$.
- **Detector en Vivo de Alergias Medicamentosas Cruzadas:** Cruza dinámicamente las alergias capturadas con el plan terapéutico analizando 5 familias farmacológicas: Penicilinas/Betalactámicos, AINEs/Salicilatos, Sulfas, Quinolonas y Macrólidos.
- **Comparador de Tendencias Históricas:** `getPreviousVisitVitalsForActivePatient()` muestra flechas de tendencia ($\uparrow$, $\downarrow$, $=$) comparando los signos de la visita actual contra la última atención registrada.

### 4.2. Textareas Auto-expandibles y Reactividad
- **En AcheSwift:** Función `autoGrowTextarea(ta)` invocada en cada evento `input` y `focus`, calculando dinámicamente `ta.style.height = 'auto'; ta.style.height = (ta.scrollHeight) + 'px'`. Para impresión, `expandAllTextareasForPrint()` remueve cualquier scroll interno y fija alturas exactas en píxeles.
- **En MediSwift:** Componente `SmartTextarea.tsx` que replica exactamente esta ergonomía evitando scrollbars dobles internos.
- **Autollenado Negativo ("Negar Campos Vacíos"):**
  - Función `autorellenarNegados()` en MediSwift y `autorellenarNegadosAcheSwift()` en `useHistoriaClinicaState.ts`.
  - Respeta campos ya capturados por el médico y únicamente rellena campos vacíos con valores clínicos estandarizados ("Negados", "Sin alteraciones", "No refiere", "No aplica").

### 4.3. Persistencia y Auto-guardado en Firestore
- **En AcheSwift:**
  - Auto-guardado reactivo silencioso con debounce (`guardarLocalSilencioso()`).
  - Sincronización en la nube hacia la colección `hc_pacientes_global` con `mods.setDoc(..., { merge: true })`.
  - Registro de auditoría con `actualizado_server: mods.serverTimestamp()`, `deviceId`, y número de revisión `rev`.
  - Espejo hacia la colección `patients` de MediSwift con mapeo 1:1 de `signosVitales` e `historiaClinicaNom004`.
- **En MediSwift:**
  - Hook reactivo `useHistoriaClinicaState.ts` con persistencia en tiempo real en Firestore.
  - Registro inmutable de bitácora NOM-004 (`Nom004AuditBadge.tsx` y `appendAudit`) registrando usuario, cédula y timestamp exacto.

---

## 5. Análisis de Catálogos Médicos

### 5.1. Catálogo CIE-10 (10,982 Registros Oficiales en Español)
- Archivo local: `cie10-catalog-es.json` (741,327 bytes) presente en la raíz de ambos proyectos.
- Motor de indexación en memoria: `preindexarCieCatalogo()` normaliza diacríticos (NFD) y genera un índice hash en memoria para responder a búsquedas en **menos de 10 milisegundos**, sin expresiones regulares en caliente.
- Motor de frecuencia diagnóstica: Almacena en `localStorage` (`hc_cie_frecuentes`) los códigos diagnosticados por el médico para ordenarlos en los primeros lugares de la lista.
- Sugerencia contextual inteligente: Función `obtenerTextoContextoDocumento()` analiza el motivo de consulta y la exploración para sugerir diagnósticos congruentes de forma automática.

### 5.2. Catálogo CIE-11 (OMS)
- Soporte dual integrado: Selector de radio o botón para conmutar entre CIE-10 y CIE-11.
- Conexión oficial directa con la Organización Mundial de la Salud (OMS): `abrirCIE11OMS()` abre la herramienta de búsqueda oficial de la OMS en español (`https://icd.who.int/browse/2024-01/mms/es#/search/`).

### 5.3. Vademécum y Farmacia
- Catálogo de inventario: `data/pharmacy-inventory.json` (13,414 bytes) con medicamentos, insumos, lotes, fechas de caducidad, stock mínimo y controlados.
- Motor de prescripción `farmacia-rx-engine.js`: Sugerencias automáticas de posología por presentación farmacéutica (tabletas c/8h, suspensiones en ml, ampolletas IM/IV), modal con chips rápidos de frecuencia/duración y sincronización bidireccional entre texto del plan y filas estructuradas de receta.
- En MediSwift: Catálogo en `src/constants/vademecum.ts` y visor interactivo `VademecumViewerModal.tsx`.

---

## 6. Discrepancias Detectadas y Plan de Remediación

### Discrepancia 1: Emojis en Botones de AcheSwift Master
- **Observación:** Se detectaron 22 botones en `index.html` y 2 en `ache_form_jsx.tsx` que utilizan caracteres Unicode/emojis en lugar de iconos vectoriales SVG. Ejemplos:
  - `L4488: <button class="btn-prefill-save">✓ Guardar Selección</button>`
  - `L4489: <button class="btn-prefill-cancel">✕ Cancelar</button>`
  - `L32 (ache_form_jsx.tsx): <button>🏛️ Gestionar Plantillas</button>`
  - `L445 (ache_form_jsx.tsx): <button id="btn_cie11_oms">🌐 OMS CIE-11</button>`
- **Impacto:** Incumple el mandamiento de MediSwift: *"Prohibición de Emojis en Botones (Zero-Emoji Button Policy): PROHIBIDO poner emojis (Unicode) dentro de botones o controles de acción. Usar exclusivamente iconos vectoriales (Lucide React / SVG)"*.
- **Acción Requerida:** Sustituir todos los caracteres emoji en botones por iconos SVG vectoriales limpios y texto claro en español.

### Discrepancia 2: Paridad Pediátrica y Neonatal en Interfaz de MediSwift
- **Observación:** MediSwift posee las utilidades de impresión `printAcheSwiftHcPed.ts` y `printAcheSwiftHcRn.ts`, pero en la pantalla principal de captura (`AcheSwiftDocumentSheet.tsx` y `HistoriaClinicaSuite.tsx`) las opciones de Pediatría y Recién Nacido no muestran los formularios especializados completos de `hc-ped-rn.js`.
- **Acción Requerida:** Integrar en MediSwift las hojas de captura especializadas para Pediatría (`hc_ped`) y Recién Nacido (`hc_rn`), con los bloques de antecedentes perinatales, vacunación, APGAR, Silverman y tamizajes.

### Discrepancia 3: Reglas de Paginación e Impresión Oficial NOM-004
- **Observación:** `printAcheSwiftHc.ts`, `printAcheSwiftEvol.ts`, `printAcheSwiftHcPed.ts` y `printAcheSwiftInterconsulta.ts` carecen de directivas CSS explícitas de corte de página (`page-break-inside: avoid; break-inside: avoid;`) en contenedores `.as-sec`, `.as-grid` y tablas. Además, `printAcheSwiftHc.ts` no imprime el código CLUES institucional ni el sello de bitácora temporal de 15 minutos (NOM-024).
- **Acción Requerida:** Actualizar los generadores de impresión para incluir directivas anti-corte de página, membrete sin cajas (Zero-Box Policy), clave CLUES y pie de página de auditoría NOM-004/NOM-024.

---

## 7. Conclusión y Recomendaciones para Implementación

1. **AcheSwift Maestro como Fuente de Verdad:** Mantener `c:\Users\Jose\OneDrive\Desktop\ache-swift\` como la fuente primaria para el expediente, propagando idénticamente los cambios a `public/ache-swift/` y reflejándolos en `src/components/clinical/`.
2. **Despliegue Dual Validado:** Al implementar las correcciones estéticas y de paridad, desplegar simultáneamente en ambos hostings de Firebase:
   - `mediswift-hospital` (https://mediswift-hospital.web.app)
   - `ache-swift` (https://ache-swift.web.app)
3. **Cero Regresiones de Compilación:** Mantener estricta verificación con `npx tsc -b` y pruebas con Playwright en cada fase de despliegue.
