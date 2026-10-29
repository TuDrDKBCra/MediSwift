# Handoff Report — Explorer M3 (Pediatric & Newborn Clinical Formats)

**Agent**: `explorer_m3_ped_rn`  
**Working Directory**: `c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/.agents/teamwork/explorer_m3_ped_rn`  
**Target Recipient**: `orchestrator_4` (`73746b7e-366f-427b-964a-d0bf4ac2c304`)  
**Milestone**: M3 — Adaptación e Integración Paritaria 1:1 en MediSwift (Pediatría y Recién Nacido)

---

## 1. Observation

1. **AcheSwift Master y Réplica `hc-ped-rn.js`**:
   - `c:/Users/Jose/OneDrive/Desktop/ache-swift/hc-ped-rn.js` y `public/ache-swift/hc-ped-rn.js` son 100% idénticos (405 líneas, 29,355 bytes).
   - Inyectan dos paneles HTML oficiales en `#print-area`:
     - `#doc_hc_ped` (`data-doc-kind="hc_ped"`): `HISTORIA CLÍNICA PEDIÁTRICA` (líneas 116–198).
     - `#doc_hc_rn` (`data-doc-kind="hc_rn"`): `HISTORIA CLÍNICA · RECIÉN NACIDO` (líneas 201–287).
   - Definen nombres exactos de campos en el formulario:
     - Pediatría: `tutor_nombre`, `tutor_parentesco`, `tutor_edad`, `tutor_ocupacion`, `tutor_escolaridad`, `tutor_tel`, `motivo`, `padecimiento`, `ped_gesta`, `ped_cpn`, `ped_eg_sem`, `ped_parto`, `ped_peso_nacer`, `ped_apgar`, `ped_perinatal_comp`, `ped_alimentacion`, `ped_ablactacion`, `ped_desarrollo`, `ped_escuela`, `ped_sueno`, `ped_vacunas`, `ahf_dm`, `ahf_asma`, `ahf_mental`, `ahf_otros`, `app_hosp`, `app_qx`, `app_meds`, `app_tx`, `peso`, `talla`, `ped_pc`, `imc`, `fc`, `fr`, `temp`, `sato2`, `pa`, `ped_percentiles`, `habitus`, `ef_cabeza`, `ef_torax`, `ef_cv`, `ef_abd`, `ef_gen`, `ef_ext`, `ef_neuro`, `ef_piel`, `estudios`, `dx`, `pronostico`, `pronostico_fund`, `plan`, `med_firmante_id`, `med_nombre`, `med_cedula`, `med_universidad`, `med_caracter` ("Médico Pediatra"), `med_firma`.
     - Recién Nacido: `rn_madre_nombre`, `rn_madre_edad`, `rn_gesta`, `rn_madre_grupo`, `rn_cpn`, `rn_madre_pat`, `rn_madre_meds`, `rn_fecha_nac`, `rn_lugar`, `rn_parto`, `rn_presentacion`, `rn_la`, `rn_eg`, `rn_peso`, `rn_talla`, `rn_pc`, `rn_clasif`, `rn_apgar1`, `rn_apgar5`, `rn_apgar10`, `rn_silverman`, `rn_reanim`, `rn_metodo_eg`, `rn_reanim_obs`, `rn_vitk`, `rn_oftal`, `rn_vacunas_nac`, `rn_tamiz_met`, `rn_tamiz_aud`, `rn_tamiz_card`, `rn_tamiz_obs`, `rn_lactancia`, `rn_orina_mec`, `rn_cuidados`, `padecimiento`, `peso`, `talla`, `rn_pc_act`, `temp`, `fc`, `fr`, `sato2`, `rn_ictericia`, `habitus`, `ef_cabeza`, `ef_torax`, `ef_cv`, `ef_abd`, `ef_gen`, `ef_ext`, `ef_piel`, `ef_neuro`, `estudios`, `dx`, `pronostico`, `pronostico_fund`, `plan`, `med_caracter` ("Médico Neonatólogo / Pediatra").

2. **Generadores de Impresión en MediSwift**:
   - `src/utils/printAcheSwiftHcPed.ts` (469 líneas) y `src/utils/printAcheSwiftHcRn.ts` (414 líneas) ya están implementados y leen directamente de `patient.acheSwift?.data`:
     - `printAcheSwiftHcPed.ts` (línea 225): `const acheData: Record<string, unknown> = (patient.acheSwift?.data as Record<string, unknown>) || {};`
     - Lee `acheData.ped_gesta`, `acheData.ped_cpn`, `acheData.ped_apgar`, `acheData.ped_vacunas`, etc.
     - `printAcheSwiftHcRn.ts` (línea 225): `const acheData: Record<string, unknown> = (patient.acheSwift?.data as Record<string, unknown>) || {};`
     - Lee `acheData.rn_madre_nombre`, `acheData.rn_apgar1`, `acheData.rn_silverman`, `acheData.rn_vitk`, etc.

3. **Lienzo de Captura y Fallback en `HistoriaClinicaSuite.tsx`**:
   - En `src/components/clinical/HistoriaClinicaSuite.tsx`, línea 2449:
     ```tsx
     {activeTemplateDef ? (
       <ClinicalFormatFormView
         template={activeTemplateDef}
         values={customFormatValues[activeDocumentId] || activeTemplateDef.defaultFields}
         patient={patient}
         profile={profile}
         onChange={handleFormatValueChange}
         onSave={handleSaveActiveFormat}
         onCancel={() => setActiveDocumentId('hc')}
         readOnly={fieldsLocked}
         isSaving={isManualSaving}
       />
     ) : (
       <AcheSwiftHistoriaClinicaSheet
         key={patient.id}
         patient={patient}
         nota={nota}
         onChangeNota={(updater) => setNota(updater)}
         onChange={updateField}
         onSiniestroChange={updateSiniestroField}
         onSavePatient={queuePatientSave}
         profile={profile}
         readOnly={fieldsLocked}
         onAutorellenarNeg={handleAutorellenarNeg}
         printPreviewMode={false}
         institution={activeInstitution}
       />
     )}
     ```
   - Cuando el usuario selecciona `activeDocumentId === 'nota_hc_ped'` o `'nota_hc_rn'`, `activeTemplateDef` es verdadero (`TEMPLATE_NOTA_HC_PED` o `TEMPLATE_NOTA_HC_RN`).
   - Esto causa que MediSwift renderice `ClinicalFormatFormView` (formulario simple con tarjetas para solicitudes auxiliares) en lugar del lienzo blanco de papel continuo con clases nativas de AcheSwift (`LetterSheetCanvas`).
   - Además, al cambiar la píldora de modalidad en la barra superior a `Ped` o `RN` (líneas 1916 y 1930), `modalidad` cambia en el estado, pero `AcheSwiftHistoriaClinicaSheet` (línea 2462) NO recibe la prop `modalidad` y siempre renderiza las 14 secciones del adulto (`Section01Identificacion` a `Section14Firma`, incluyendo ginecoobstetricia para mujeres y sin secciones pediátricas).

4. **Fallback en `AcheSwiftDocumentSheet.tsx`**:
   - En `src/components/clinical/AcheSwiftDocumentSheet.tsx`, líneas 1193–1213:
     `!['sol_lab', 'sol_imagen', 'sol_interconsulta', 'nota_evolucion', 'nota_ingreso', 'nota_hc', 'nota_egreso', 'nota_triage', 'nota_receta', 'nota_resumen'].includes(id)`
   - Los formatos `nota_hc_ped` y `nota_hc_rn` caen en el bucle genérico de bloques de texto cuando se visualizan desde `FormatoEditorModal.tsx`.

5. **Motores de Cálculo Existentes**:
   - `src/services/clinicalEngine/somatometry.ts`:
     - Línea 10: `SomatometryEngine.calculateImc(pesoKg, tallaCm)` calcula IMC y clasificación OMS.
     - Línea 203: `SomatometryEngine.calculateApgar(input: ApgarInput)` calcula APGAR (0–10) y estratifica: Normal ($\ge 7$), Depresión moderada (4–6), Depresión severa (0–3).
     - Línea 223: `SomatometryEngine.calculateSilverman(input: SilvermanInput)` calcula Silverman-Andersen (0–10) y estratifica: Sin dificultad (0), Leve (1–3), Moderada (4–5), Severa ($\ge 6$).

---

## 2. Logic Chain

1. **Premisa**: Para cumplir con el Mandamiento 0 ("Swifts" / Paridad AcheSwift-First) y el Requerimiento R3 / Feature 12 del proyecto, los formatos clínicos pediátricos y neonatales deben verse y comportarse con la misma fidelidad estética y funcional en MediSwift que en AcheSwift independiente (`public/ache-swift/hc-ped-rn.js`).
2. **Causa raíz del problema actual**:
   - `HistoriaClinicaSuite.tsx` trata a `nota_hc_ped` y `nota_hc_rn` como plantillas auxiliares genéricas (`activeTemplateDef`), enviándolas a `ClinicalFormatFormView` en lugar del canvas de hoja blanca (`AcheSwiftHistoriaClinicaSheet`).
   - `AcheSwiftHistoriaClinicaSheet.tsx` no acepta la prop `modalidad`, por lo que incluso al conmutar a `pediatrico` o `rn` mediante los botones de la barra, solo renderiza las 14 secciones estándar de adulto.
   - `useHistoriaClinicaState` ya almacena y propaga cualquier clave dinámica en `data` y `nextNota.acheSwiftData[key]` gracias a `[key: string]: any;` (línea 240 de `types.ts`).
3. **Solución arquitectónica**:
   - Desarrollar las 11 subsecciones modulares faltantes en `src/components/clinical/historia-clinica/`:
     - Pediátricas: `SectionPed01bTutor`, `SectionPed04Perinatales`, `SectionPed05AlimentacionDesarrollo`, `SectionPed06Vacunacion`, `SectionPed09ExploracionFisica`.
     - Recién Nacido: `SectionRn01bMadre`, `SectionRn02PartoNacimiento`, `SectionRn03ValoracionInmediata`, `SectionRn04TamizajesProfilaxis`, `SectionRn05AlimentacionCuidados`, `SectionRn07ExploracionFisica`.
   - Modificar `AcheSwiftHistoriaClinicaSheet.tsx` para aceptar `modalidad?: 'adulto' | 'pediatrico' | 'rn'` y renderizar condicionalmente las secciones pediátricas o neonatales según corresponda.
   - Modificar `HistoriaClinicaSuite.tsx` para que cuando `activeDocumentId === 'nota_hc_ped'` o `'nota_hc_rn'`, se considere documento de historia clínica en hoja blanca y se pase la modalidad a `AcheSwiftHistoriaClinicaSheet`, sincronizando la barra de modalidad (`Adulto / Ped / RN`) con el dropdown.
   - Añadir en `AcheSwiftDocumentSheet.tsx` los subcomponentes `PediatricoSheet` y `RecienNacidoSheet` para paridad en `FormatoEditorModal.tsx`.
   - Integrar los cálculos clínicos automáticos (`SomatometryEngine.calculateImc`, `calculateApgar`, `calculateSilverman`) con disparadores limpios mediante iconos vectoriales Lucide, respetando la política Zero-Emoji en botones.

---

## 3. Caveats

- **No Caveats en la estructura de datos**: El hook `useHistoriaClinicaState` ya sincroniza el diccionario plano con `patient.acheSwift.data` y `historiaClinicaNom004`. Las claves utilizadas coinciden 1:1 con las requeridas por los generadores de impresión (`printAcheSwiftHcPed.ts` y `printAcheSwiftHcRn.ts`).
- **Restricción de rol de investigación**: Este reporte es de análisis y diseño arquitectónico (Read-Only). No se modificó ningún archivo de código fuente del proyecto (`src/` ni `public/`). La implementación queda lista para el agente constructor/implementador de M3.

---

## 4. Conclusion

La suite clínica de MediSwift cuenta con todos los cimientos (motores de cálculo en `SomatometryEngine`, generadores de impresión NOM-004 en `printAcheSwiftHcPed.ts`/`printAcheSwiftHcRn.ts`, y estado de modalidad en `HistoriaClinicaSuite.tsx`). La brecha existente se resuelve modularizando las subsecciones pediátricas y neonatales bajo la arquitectura de `AcheField.tsx` y conectándolas en `AcheSwiftHistoriaClinicaSheet.tsx` y `AcheSwiftDocumentSheet.tsx`.

La delimitación exacta de archivos para el agente implementador es:
- **Nuevos archivos modulares**:
  - `src/components/clinical/historia-clinica/SectionPed01bTutor.tsx`
  - `src/components/clinical/historia-clinica/SectionPed04Perinatales.tsx`
  - `src/components/clinical/historia-clinica/SectionPed05AlimentacionDesarrollo.tsx`
  - `src/components/clinical/historia-clinica/SectionPed06Vacunacion.tsx`
  - `src/components/clinical/historia-clinica/SectionPed09ExploracionFisica.tsx`
  - `src/components/clinical/historia-clinica/SectionRn01bMadre.tsx`
  - `src/components/clinical/historia-clinica/SectionRn02PartoNacimiento.tsx`
  - `src/components/clinical/historia-clinica/SectionRn03ValoracionInmediata.tsx`
  - `src/components/clinical/historia-clinica/SectionRn04TamizajesProfilaxis.tsx`
  - `src/components/clinical/historia-clinica/SectionRn05AlimentacionCuidados.tsx`
  - `src/components/clinical/historia-clinica/SectionRn07ExploracionFisica.tsx`
- **Archivos a adaptar**:
  - `src/components/clinical/historia-clinica/index.ts`
  - `src/components/clinical/AcheSwiftHistoriaClinicaSheet.tsx`
  - `src/components/clinical/HistoriaClinicaSuite.tsx`
  - `src/components/clinical/AcheSwiftDocumentSheet.tsx`
  - `src/types/nom004.ts` (enriquecer `compileNotaMedicaText`)

---

## 5. Verification Method

Para verificar independientemente estos hallazgos:
1. **Inspección de código fuente**:
   - Ejecutar `view_file` sobre `public/ache-swift/hc-ped-rn.js` líneas 116–287 y cotejar las claves de campos con `src/utils/printAcheSwiftHcPed.ts` y `src/utils/printAcheSwiftHcRn.ts`.
   - Ejecutar `view_file` sobre `src/components/clinical/HistoriaClinicaSuite.tsx` líneas 2445–2475 para constatar la bifurcación `activeTemplateDef ? <ClinicalFormatFormView> : <AcheSwiftHistoriaClinicaSheet>`.
   - Ejecutar `view_file` sobre `src/services/clinicalEngine/somatometry.ts` líneas 200–240 para verificar la disponibilidad de `calculateApgar` y `calculateSilverman`.
2. **Verificación de Compilación del Proyecto**:
   - Ejecutar en terminal: `npx tsc -b` para comprobar que las definiciones tipadas son consistentes.
