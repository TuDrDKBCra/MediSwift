# Análisis Exhaustivo: Integración de Hojas Pediátrica y Recién Nacido (AcheSwift ↔ MediSwift)

**Autor**: Explorer M3 (`explorer_m3_ped_rn`)  
**Fecha**: 2026-10-28  
**Repositorio**: MediSwift (`c:/Users/Jose/Desktop/Proyectos/MedicaCiudad`)  
**AcheSwift Master**: `c:/Users/Jose/OneDrive/Desktop/ache-swift`  
**AcheSwift Replica**: `public/ache-swift`  

---

## 1. Resumen Ejecutivo

Este análisis desglosa los requerimientos clínicos, esquemas de datos, algoritmos de cálculo e integración de componentes en React para lograr la **paridad absoluta 1:1** de las Historias Clínicas Especializadas de **Pediatría (`hc_ped` / `nota_hc_ped`)** y **Recién Nacido (`hc_rn` / `nota_hc_rn`)** dentro de MediSwift, replicando la estructura de AcheSwift (`public/ache-swift/hc-ped-rn.js`).

Actualmente, MediSwift cuenta con los motores de impresión oficiales (`printAcheSwiftHcPed.ts` y `printAcheSwiftHcRn.ts`), los cálculos matemáticos clínicos en `SomatometryEngine` (APGAR, Silverman-Andersen, IMC), y los botones de cambio de modalidad en la barra de herramientas (`Adulto`, `Ped`, `RN`). Sin embargo, en el lienzo de captura interactiva (`HistoriaClinicaSuite.tsx` y `AcheSwiftDocumentSheet.tsx`):
1. Al seleccionar `nota_hc_ped` o `nota_hc_rn`, el sistema delega en `ClinicalFormatFormView`, que es un formulario plano de textareas genéricas diseñado para órdenes auxiliares (laboratorio/imagen), en lugar de renderizar la hoja membretada de papel blanco (`LetterSheetCanvas` / `.as-doc`).
2. Al conmutar a modalidad `Ped` o `RN`, el componente `AcheSwiftHistoriaClinicaSheet.tsx` solo renderiza las 14 secciones del adulto (con antecedentes ginecoobstétricos para mujeres y sin antecedentes perinatales ni hitos de desarrollo).
3. `AcheSwiftDocumentSheet.tsx` carece de ramas dedicadas para `nota_hc_ped` y `nota_hc_rn`, cayendo en un fallback genérico cuando se visualizan desde `FormatoEditorModal.tsx`.

La solución consiste en crear las subsecciones modulares pediátricas y neonatales en `src/components/clinical/historia-clinica/`, habilitar el soporte de `modalidad` en `AcheSwiftHistoriaClinicaSheet.tsx`, integrarlas en `HistoriaClinicaSuite.tsx` y `AcheSwiftDocumentSheet.tsx`, y enlazar la persistencia automática bidireccional en Firestore (`patient.acheSwift.data` y `historiaClinicaNom004`).

---

## 2. Levantamiento de Requerimientos de AcheSwift (`hc-ped-rn.js`)

Se verificó que `c:/Users/Jose/OneDrive/Desktop/ache-swift/hc-ped-rn.js` y `public/ache-swift/hc-ped-rn.js` son idénticos byte por byte (405 líneas, 29,355 bytes). El archivo implementa dos plantillas hospitalarias:

### A. Historia Clínica Pediátrica (`#doc_hc_ped` / `hc_ped`)
- **Normativa**: NOM-004-SSA3-2012 y NOM-031-SSA2-1999 (Atención a la salud de la infancia).
- **Membrete**: Membrete oficial del hospital, título `HISTORIA CLÍNICA PEDIÁTRICA`, subtítulo `Adaptación pediátrica (perinatal, vacunas, crecimiento y desarrollo)`.
- **Secciones y campos**:
  1. **Ficha de Identificación**:
     - `apellido_paterno`, `apellido_materno`, `nombres`, `expediente` (aseguradora/particular), `fecha_hc`, `fnac` (dispara `calcularEdad()`), `edad` (texto años/meses/días), `genero`, `curp`, `alergias_lista`, `hemotipo`, `tel`, `direccion`, `etnico`, `servicio` (Pediatría, UCIN, Cunero...), `fuente` (Madre, Padre, Tutor, Expediente).
  2. **1b. Madre / Padre / Tutor Responsable**:
     - `tutor_nombre`: Nombre completo del responsable legal.
     - `tutor_parentesco`: Madre, Padre, Abuelo(a), Tutor legal.
     - `tutor_edad`: Edad del tutor.
     - `tutor_ocupacion`: Ocupación laboral.
     - `tutor_escolaridad`: Grado de estudios.
     - `tutor_tel`: Teléfono alternativo de contacto.
  3. **2. Motivo de Consulta**:
     - `motivo`: Motivo referido por el tutor o el paciente menor.
  4. **3. Padecimiento Actual**:
     - `padecimiento`: Semiología cronológica, tratamientos previos, exposiciones.
  5. **4. Antecedentes Perinatales**:
     - `ped_gesta`: Fórmula obstétrica materna (G P A C).
     - `ped_cpn`: Control prenatal (Adecuado / Inadecuado / Ninguno / Desconocido).
     - `ped_eg_sem`: Edad gestacional al nacimiento en semanas (ej. 38, 40).
     - `ped_parto`: Tipo de parto (Vaginal / Cesárea / Instrumentado / Desconocido).
     - `ped_peso_nacer`: Peso al nacer en gramos (ej. 3200 g).
     - `ped_apgar`: Calificación APGAR 1 min y 5 min (ej. "8/9").
     - `ped_perinatal_comp`: Complicaciones perinatales, estancia en UCIN, fototerapia, etc.
  6. **5. Alimentación y Desarrollo**:
     - `ped_alimentacion`: Seno materno exclusivo / Fórmula / Mixta / Sólidos.
     - `ped_ablactacion`: Edad de inicio de ablactación / destete.
     - `ped_desarrollo`: Hitos del desarrollo psicomotor (sostén cefálico, sedestación, marcha independiente, lenguaje, control de esfínteres).
     - `ped_escuela`: Guardería / grado escolar actual.
     - `ped_sueno`: Patrón de sueño y conducta.
  7. **6. Esquema de Vacunación**:
     - `ped_vacunas`: Registro de Cartilla Nacional de Salud (BCG, Hepatitis B, Hexavalente acelular, Neumococo conjugada, Rotavirus, SRP, DPT, Influenza, COVID-19, pendientes o incompletas).
  8. **7. Antecedentes Heredofamiliares**:
     - `ahf_dm`: Diabetes mellitus, HTA, cardiopatías.
     - `ahf_asma`: Asma bronquial, alergias, rinitis, dermatitis atópica.
     - `ahf_mental`: Convulsiones, epilepsia, padecimientos neurológicos.
     - `ahf_otros`: Otros antecedentes de importancia familiar.
  9. **8. Antecedentes Personales Patológicos**:
     - `app_hosp`: Hospitalizaciones previas y patologías de la infancia.
     - `app_qx`: Intervenciones quirúrgicas o traumatismos.
     - `app_meds`: Medicación habitual y dosis.
     - `app_tx`: Transfusiones previas.
  10. **9. Exploración Física Pediátrica**:
      - **Somatometría**: `peso` (kg), `talla` (cm), `ped_pc` (perímetro cefálico en cm), `imc` (calculado con interpretación nutricional OMS), `fc` (lpm), `fr` (rpm), `temp` (°C), `sato2` (%), `pa` (PA si aplica por edad, mmHg), `ped_percentiles` (Percentil peso/talla/PC: P50, P75...).
      - **Exploración regional**: `habitus` (habitus exterior, facies, estado general), `ef_cabeza` (fontanelas anterior/posterior, suturas, cuello), `ef_torax` (campos pulmonares, patrón respiratorio), `ef_cv` (ruidos cardiacos, soplos, pulsos periféricos), `ef_abd` (megalias, masas, peristalsis), `ef_gen` (genitales externos, descenso testicular, escala de Tanner si puberal), `ef_ext` (extremidades, arcos de movilidad, caderas, columna), `ef_neuro` (reflejos, pares craneales, tono), `ef_piel` (turgencia, exantemas, lesiones).
  11. **10. Estudios Auxiliares**:
      - `estudios`: Laboratorio, imagenología, gabinete.
  12. **Diagnósticos o Problemas Clínicos**:
      - `dx`: Diagnóstico presuntivo o definitivo con código CIE-10/CIE-11.
  13. **Pronóstico**:
      - `pronostico`: Bueno / Regular / Malo / Reservado / Grave.
      - `pronostico_fund`: Fundamento clínico del pronóstico.
  14. **Plan de Manejo e Indicación Terapéutica**:
      - `plan`: Farmacológico, no farmacológico, dosis por peso/superficie, signos de alarma pediátricos y cita de control.
  15. **Médico Tratante y Establecimiento**:
      - `med_firmante_id`, `med_nombre`, `med_cedula`, `med_universidad`, `med_caracter` ("Médico Pediatra"), `med_firma`, `med_fecha`, `med_estab`, `med_dom`, `med_sello`.

---

### B. Historia Clínica de Recién Nacido (`#doc_hc_rn` / `hc_rn`)
- **Normativa**: NOM-004-SSA3-2012 y NOM-007-SSA2-2016 (Atención del recién nacido).
- **Membrete**: Membrete oficial, título `HISTORIA CLÍNICA · RECIÉN NACIDO`, subtítulo `Atención del RN (valoración, APGAR, tamiz, lactancia)`.
- **Secciones y campos**:
  1. **Ficha de Identificación**: Base compartida.
  2. **1b. Datos de la Madre**:
     - `rn_madre_nombre`: Nombre completo de la madre.
     - `rn_madre_edad`: Edad materna.
     - `rn_gesta`: Gesta / Para / Abortos / Cesáreas (G P A C).
     - `rn_madre_grupo`: Grupo sanguíneo y factor Rh materno (descarte de incompatibilidad ABO/Rh).
     - `rn_cpn`: Control prenatal (Adecuado / Inadecuado / Ninguno).
     - `rn_madre_pat`: Patologías maternas (Diabetes gestacional, preeclampsia, infecciones del tracto urinario, corioamnionitis, RPM).
     - `rn_madre_meds`: Medicamentos, inductores de madurez pulmonar, suplementos o exposiciones gestacionales.
  3. **2. Datos del Parto y Nacimiento**:
     - `rn_fecha_nac`: Fecha y hora exacta de nacimiento (`datetime-local`).
     - `rn_lugar`: Lugar de nacimiento (Hospital / Domicilio / Quirófano / Toco-cirugía).
     - `rn_parto`: Tipo de nacimiento (Vaginal eutócico / Vaginal distócico / Cesárea / Fórceps o vacuum).
     - `rn_presentacion`: Presentación fetal (Cefálica / Podálica / Pélvica / Transversa).
     - `rn_la`: Aspecto del líquido amniótico (Claro / Meconial fluido / Meconial espeso / Hemático / Fétido).
     - `rn_eg`: Edad gestacional (semanas + días, ej. "39 + 2 sem").
     - `rn_peso`: Peso al nacer en gramos (ej. 3150).
     - `rn_talla`: Longitud corporal en centímetros (ej. 50).
     - `rn_pc`: Perímetro cefálico al nacer en cm (ej. 34.5).
     - `rn_clasif`: Clasificación peso/edad gestacional (Adecuado para EG [AEG], Pequeño para EG [PEG], Grande para EG [GEG], Prematuro, Postérmino).
  4. **3. Valoración Inmediata del RN**:
     - `rn_apgar1`: Puntuación APGAR al minuto 1 (0 a 10).
     - `rn_apgar5`: Puntuación APGAR a los 5 minutos (0 a 10).
     - `rn_apgar10`: Puntuación APGAR a los 10 minutos (si requirió reanimación continuada).
     - `rn_silverman`: Escala de dificultad respiratoria Silverman-Andersen (0 a 10, menor es mejor).
     - `rn_reanim`: Maniobras de reanimación neonatal (No / Estímulos táctiles / VPP con mascarilla / Intubación orotraqueal / Masaje cardiaco y fármacos adrenérgicos).
     - `rn_metodo_eg`: Método clínico de estimación de edad gestacional (Capurro somático/neurológico / Ballard nuevo / Ultrasonido obstétrico / FUM).
     - `rn_reanim_obs`: Observaciones de la transición neonatal y estabilidad inicial.
  5. **4. Tamizajes y Profilaxis Neonatal**:
     - `rn_vitk`: Vitamina K profiláctica (Aplicada 1 mg IM / No aplicada / Pendiente).
     - `rn_oftal`: Profilaxis oftálmica (Cloranfenicol / eritromicina: Aplicada / No aplicada).
     - `rn_vacunas_nac`: Vacunación del recién nacido (BCG intradérmica y Hepatitis B monovalente en primeras 12-24h).
     - `rn_tamiz_met`: Tamiz metabólico neonatal (Tomado / Pendiente / Normal / Anormal en seguimiento).
     - `rn_tamiz_aud`: Tamiz auditivo neonatal (Emisiones otoacústicas: Pasa bilateral / No pasa / Retest / Pendiente).
     - `rn_tamiz_card`: Tamiz cardiaco neonatal por oximetría de pulso (SpO₂ preductal y postductal: Normal / Sospechoso / Pendiente).
     - `rn_tamiz_obs`: Observaciones o folios de los tamices.
  6. **5. Alimentación y Cuidados Neonatales**:
     - `rn_lactancia`: Seno materno exclusivo (apego inmediato en primera hora) / Alimentación mixta / Fórmula maternizada / Ayuno o nutrición parenteral.
     - `rn_orina_mec`: Primera micción y primera evacuación de meconio (horas de vida tras nacimiento).
     - `rn_cuidados`: Alojamiento conjunto madre-hijo / Servocuna / Incubadora cerrada / Cuidados de termorregulación y cordón umbilical.
  7. **6. Motivo de Atención / Padecimiento Actual**:
     - `padecimiento`: Motivo de valoración del recién nacido o complicación de la transición.
  8. **7. Exploración Física del Recién Nacido**:
     - **Somatometría actual**: `peso` (actual g o kg), `talla` (longitud actual cm), `rn_pc_act` (PC actual cm), `temp` (°C), `fc` (lpm), `fr` (rpm), `sato2` (%), `rn_ictericia` (escala dérmica de Kramer zonas 1 a 5, o no presenta ictericia).
     - **Exploración por aparatos con enfoque neonatal**:
       - `habitus`: Actividad, tono muscular (postura en flexión), llanto, coloración.
       - `ef_cabeza`: Fontanela anterior normotensa, fontanela posterior, cabalgamiento óseo, caput succedaneum / cefalohematoma, pabellones auriculares, permeabilidad de coanas, paladar íntegro (descarte de fisura).
       - `ef_torax`: Murmullo vesicular bilateral simétrico, tiraje, frecuencia, ruidos cardiacos sin soplos orgánicos.
       - `ef_abd`: Blando, muñón umbilical con 2 arterias y 1 vena sin datos de onfalitis, ausencia de visceromegalias.
       - `ef_gen`: Genitales acordes a sexo biológico, permeabilidad anal confirmada, permeabilidad uretral.
       - `ef_ext`: Simetría de pliegues, maniobras de Ortolani y Barlow negativas para luxación congénita de cadera.
       - `ef_piel`: Eritema tóxico, mancha mongólica sacra, vérnix caseosa, lanugo, milium facial.
       - `ef_neuro`: Reflejos primitivos o arcaicos íntegros (Moro simétrico, succión vigorosa, deglución coordinada, búsqueda, prensión palmar, prensión plantar, marcha automática).
  9. **8. Estudios**: `estudios` (BH, grupo y Rh del bebé con Coombs directo, bilirrubinas séricas, gasometría, rayos X).
  10. **Diagnósticos / Problemas Clínicos**: `dx`.
  11. **Pronóstico**: `pronostico`, `pronostico_fund`.
  12. **Plan de Manejo**: `plan` (cuidados generales, alimentación, datos de alarma neonatal: fiebre, dificultad respiratoria, rechazo al alimento, ictericia marcada, hipoactividad).
  13. **Médico Tratante**: `med_caracter` ("Médico Neonatólogo / Pediatra"), datos de cédula, fecha y establecimiento.

---

## 3. Cálculos Clínicos Automatizados y Motores Disponibles

MediSwift ya cuenta en `src/services/clinicalEngine/somatometry.ts` con funciones analíticas exactas que se deben integrar directamente en los campos interactivos de las hojas pediátrica y neonatal:

### 1. Índice de Masa Corporal Pediátrico (`SomatometryEngine.calculateImc`)
- **Fórmula**: $\text{IMC} = \frac{\text{peso (kg)}}{(\text{talla (m)})^2}$.
- **Comportamiento**: Al ingresar o modificar `peso` o `talla`, se actualiza instantáneamente `imc` y la clasificación en pantalla.
- **Percentiles Pediátricos**: Se acompaña del campo `ped_percentiles` para correlación según curvas oficiales OMS/CDC (P3, P15, P50, P85, P97).

### 2. Puntuación APGAR Neonatal (`SomatometryEngine.calculateApgar`)
Evalúa la adaptación y vitalidad al nacer (a los 1, 5 y 10 minutos):
| Parámetro | 0 puntos | 1 punto | 2 puntos |
|---|---|---|---|
| **Frecuencia Cardíaca** | Ausente (0 lpm) | < 100 lpm | $\ge$ 100 lpm |
| **Esfuerzo Respiratorio** | Ausente | Lento, irregular, llanto débil | Bueno, llanto vigoroso |
| **Tono Muscular** | Flácido, atónico | Cierta flexión de extremidades | Movimientos activos, buena flexión |
| **Irritabilidad Refleja** | Sin respuesta | Mueca / llanto leve al estímulo | Llanto vigoroso, tos o estornudo |
| **Coloración de la Piel** | Azul pálido / cianosis generalizada | Acrocianosis (cuerpo rosado, manos/pies azules) | Completamente sonrosado |

- **Interpretación**:
  - **7 a 10 puntos**: Normal (Sin depresión cardiorrespiratoria).
  - **4 a 6 puntos**: Depresión neonatal moderada.
  - **0 a 3 puntos**: Depresión neonatal severa (requiere reanimación avanzada).

### 3. Escala Silverman-Andersen (`SomatometryEngine.calculateSilverman`)
Evalúa la gravedad de la dificultad respiratoria en el recién nacido (NOM-007). **A menor puntuación, mejor estado ventilatorio**:
| Criterio | 0 puntos | 1 punto | 2 puntos |
|---|---|---|---|
| **Movimientos toracoabdominales** | Rítmicos y regulares | Tórax inmóvil, abdomen en movimiento | Balanceo / disociación toracoabdominal |
| **Tiraje intercostal** | Ausente | Discreto / apenas visible | Marcado y constante |
| **Retracción xifoidea** | Ausente | Discreta / apenas visible | Marcada |
| **Aleteo nasal** | Ausente | Discreto | Acentuado |
| **Quejido espiratorio** | Ausente | Audible con estetoscopio | Audible a distancia sin estetoscopio |

- **Interpretación**:
  - **0 puntos**: Sin dificultad respiratoria.
  - **1 a 3 puntos**: Dificultad respiratoria leve.
  - **4 a 5 puntos**: Dificultad respiratoria moderada.
  - **$\ge$ 6 puntos**: Dificultad respiratoria severa.

---

## 4. Diseño de la Arquitectura de Componentes en React

Para mantener **cero regresiones en la Historia Clínica de Adulto** y cumplir estrictamente los mandamientos de MediSwift y AcheSwift, se recomienda la siguiente arquitectura limpia y desacoplada:

```
src/components/clinical/
├── historia-clinica/
│   ├── Section01Identificacion.tsx      (Compartido Adulto/Ped/RN)
│   ├── Section02Motivo.tsx              (Compartido)
│   ├── Section03Padecimiento.tsx        (Compartido)
│   ├── Section04Heredofamiliares.tsx    (Compartido)
│   ├── Section06Patologicos.tsx         (Compartido)
│   ├── Section10Estudios.tsx            (Compartido)
│   ├── Section11Diagnosticos.tsx        (Compartido)
│   ├── Section12Pronostico.tsx          (Compartido)
│   ├── Section13Plan.tsx                (Compartido)
│   ├── Section14Firma.tsx               (Compartido)
│   │
│   │── [NUEVAS SECCIONES PEDIÁTRICAS]
│   ├── SectionPed01bTutor.tsx
│   ├── SectionPed04Perinatales.tsx
│   ├── SectionPed05AlimentacionDesarrollo.tsx
│   ├── SectionPed06Vacunacion.tsx
│   ├── SectionPed09ExploracionFisica.tsx
│   │
│   │── [NUEVAS SECCIONES RECIÉN NACIDO]
│   ├── SectionRn01bMadre.tsx
│   ├── SectionRn02PartoNacimiento.tsx
│   ├── SectionRn03ValoracionInmediata.tsx  (APGAR & Silverman interactivos)
│   ├── SectionRn04TamizajesProfilaxis.tsx
│   ├── SectionRn05AlimentacionCuidados.tsx
│   └── SectionRn07ExploracionFisica.tsx     (Somatometría RN, Kramer, Reflejos)
│
├── AcheSwiftHistoriaClinicaSheet.tsx   (Orquestador que acepta modalidad: 'adulto' | 'pediatrico' | 'rn')
├── AcheSwiftDocumentSheet.tsx          (Implementa PediatricoSheet y RecienNacidoSheet para FormatoEditorModal)
└── HistoriaClinicaSuite.tsx            (Enrutamiento de activeDocumentId y modalidad)
```

### Integración en `AcheSwiftHistoriaClinicaSheet.tsx`
Se amplía la interfaz de props:
```typescript
export interface AcheSwiftHistoriaClinicaSheetProps {
  patient: Patient;
  nota: NotaMedicaNom004;
  modalidad?: 'adulto' | 'pediatrico' | 'rn';
  onChangeNota?: (updater: (prev: NotaMedicaNom004) => NotaMedicaNom004) => void;
  onChange?: (key: keyof NotaMedicaNom004, value: string) => void;
  onSiniestroChange?: (field: string, value: string) => void;
  onSavePatient?: (partial: Partial<Patient>) => void;
  profile?: UserProfile | null;
  readOnly?: boolean;
  onAutorellenarNeg?: () => void;
  printPreviewMode?: boolean;
  wrapWithCanvas?: boolean;
  institution?: ClinicalInstitution;
}
```

En el cuerpo del componente:
1. El título del membrete conmuta según `modalidad`:
   - `'adulto'`: `HISTORIA CLÍNICA`
   - `'pediatrico'`: `HISTORIA CLÍNICA PEDIÁTRICA` (Subtítulo: `Adaptación pediátrica (perinatal, vacunas, crecimiento y desarrollo)`)
   - `'rn'`: `HISTORIA CLÍNICA · RECIÉN NACIDO` (Subtítulo: `Atención del RN (valoración, APGAR, tamiz, lactancia)`)
2. Renderizado condicional de secciones:
   - Si `modalidad === 'adulto'`: Renderiza exactamente las secciones 01 a 14 vigentes.
   - Si `modalidad === 'pediatrico'`: Renderiza `Section01`, `SectionPed01bTutor`, `Section02`, `Section03`, `SectionPed04Perinatales`, `SectionPed05AlimentacionDesarrollo`, `SectionPed06Vacunacion`, `Section04`, `Section06`, `SectionPed09ExploracionFisica`, `Section10`, `Section11`, `Section12`, `Section13`, `Section14` (carácter: Pediatría).
   - Si `modalidad === 'rn'`: Renderiza `Section01`, `SectionRn01bMadre`, `SectionRn02PartoNacimiento`, `SectionRn03ValoracionInmediata`, `SectionRn04TamizajesProfilaxis`, `SectionRn05AlimentacionCuidados`, `Section02`, `Section03`, `SectionRn07ExploracionFisica`, `Section10`, `Section11`, `Section12`, `Section13`, `Section14` (carácter: Neonatología / Pediatría).

### Integración en `HistoriaClinicaSuite.tsx`
1. **Conmutación Sincronizada de Modalidad y Documento**:
   - Cuando el médico pulsa la píldora `Ped` en la cabecera:
     `setModalidad('pediatrico')` y `setActiveDocumentId('nota_hc_ped')`.
   - Cuando el médico pulsa la píldora `RN`:
     `setModalidad('rn')` y `setActiveDocumentId('nota_hc_rn')`.
   - Cuando el médico pulsa la píldora `Adulto`:
     `setModalidad('adulto')` y `setActiveDocumentId('hc')`.
   - Cuando el médico cambia el selector desplegable de formato a `nota_hc_ped` o `nota_hc_rn`, el estado `modalidad` se sincroniza correspondientemente.
2. **Desvío del Lienzo de Hoja Blanca**:
   - En la línea 2449 de `HistoriaClinicaSuite.tsx`:
     ```typescript
     const isSpecializedHc = activeDocumentId === 'nota_hc_ped' || activeDocumentId === 'nota_hc_rn';
     const shouldRenderCustomForm = activeTemplateDef && !isSpecializedHc;
     ```
   - Si `isSpecializedHc` es verdadero, en lugar de renderizar `ClinicalFormatFormView`, se renderiza directamente `AcheSwiftHistoriaClinicaSheet` configurado con la modalidad respectiva.
   - De esta manera, el usuario siempre ve la hoja de papel continuo en formato Carta con las clases nativas de AcheSwift (`.as-doc`, `.as-sec`, `.as-grid`, `.as-field`).

### Integración en `AcheSwiftDocumentSheet.tsx`
Para `FormatoEditorModal.tsx` o cualquier vista que utilice `AcheSwiftDocumentSheet`:
- Implementar los subcomponentes `PediatricoSheet` y `RecienNacidoSheet` dentro de `AcheSwiftDocumentSheet.tsx` (o delegar en `AcheSwiftHistoriaClinicaSheet` con props adaptadas), garantizando que al seleccionar `nota_hc_ped` o `nota_hc_rn` se muestre la hoja membretada idéntica.

---

## 5. Política de Botones sin Emojis (Zero-Emoji Policy)

En estricto apego a las reglas maestras de MediSwift:
- **Prohibición**: Queda prohibido el uso de caracteres Unicode o emojis (ej. 👶, 🍼, 💉, 🩺, 📊, ⚡) en botones, píldoras interactivas o títulos de acción.
- **Implementación**: Usar exclusivamente iconos vectoriales SVG de `lucide-react`:
  - `Baby` para Recién Nacido.
  - `Heart` o `User` para Pediatría y Tutor.
  - `Calculator` para disparar el cálculo interactivo de APGAR y Silverman.
  - `Sparkles` para Autollenado Negativo.
  - `ShieldCheck` para el distintivo de calidad NOM-004.
  - `Activity` para constantes vitales y somatometría.

---

## 6. Sincronización y Persistencia en Firestore

1. **Estructura en Firestore**:
   - Colección `patients/{patientId}`:
     - `historiaClinicaNom004`: Contiene el objeto estructurado `NotaMedicaNom004`, incluyendo `tipoModalidad: modalidad` y `pediatrico: PediatricoInfo`.
     - `acheSwift.data`: Contiene el diccionario plano con todas las claves `ped_*`, `rn_*`, `tutor_*`, `peso`, `talla`, `imc`, etc.
     - `signosVitales`: Constantes vitales actualizadas.
     - `notaMedica`: Texto compilado de la nota oficial.
2. **Compilador de Texto Legal (`compileNotaMedicaText`)**:
   - Si `tipoModalidad === 'pediatrico'`, compilar los bloques de `ANTECEDENTES PERINATALES`, `ALIMENTACIÓN Y DESARROLLO`, `ESQUEMA DE VACUNACIÓN` y somatometría completa.
   - Si `tipoModalidad === 'rn'`, compilar `DATOS DE LA MADRE Y EMBARAZO`, `DATOS DEL PARTO Y NACIMIENTO`, `VALORACIÓN INMEDIATA DEL RECIÉN NACIDO (APGAR / SILVERMAN)` y `TAMIZAJES Y PROFILAXIS`.
3. **Impresión Directa**:
   - Al pulsar "Imprimir", MediSwift llama a `printAcheSwiftHcPed` o `printAcheSwiftHcRn`, los cuales leen directamente `patient.acheSwift.data` y generan el documento en tamaño Carta con membrete limpio, sin cortes de tabla y con la línea de firma de Pediatría o Neonatología.
