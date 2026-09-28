# Análisis Técnico: Lógica Clínica, Mapeo de 184 Campos y Estado (Milestone 1)

> **Documento de Investigación Autorizado — M1 Clinical Logic & State Explorer**  
> **Ubicación de Trabajo**: `.agents/teamwork/explorer_m1_clinical_logic/analysis.md`  
> **Fecha**: 2026-09-28  
> **Fuentes analizadas**:  
> - `src/types/nom004.ts` y `src/types.ts` (Modelos de datos `NotaMedicaNom004`, `Patient`, estructuras subyacentes)  
> - `.agents/teamwork/spec_miner_ache_swift/analysis.md` (Inventario canónico de 184 campos)  
> - `src/components/clinical/HistoriaClinicaSuite.tsx` (Manejo de estado, autosave, locks y navegadores)  
> - `src/services/clinicalEngine/somatometry.ts` (Motor de cálculo clínico de somatometría y signos vitales)  
> - `src/utils/printAcheSwiftHc.ts` y `src/utils/acheSwiftAdapter.ts` (Adaptadores y serializadores de impresión)

---

## 1. Resumen Ejecutivo

Para lograr una reconstrucción 100% nativa en React de la Historia Clínica de AcheSwift (sustituyendo el iframe sin perder un solo dato clínico), la capa de lógica médica y gestión de estado debe resolver cuatro pilares fundamentales:

1. **Persistencia y Vinculación Bidireccional de 184 Campos**:  
   Garantizar que todos los campos del lienzo (desde la ficha demográfica y siniestros hasta la firma médica) tengan un mapeo exacto y libre de colisiones en el objeto de estado `nota` (`NotaMedicaNom004`) y `patient` (`Patient`), conservando tanto los valores desagregados en subestructuras (`ahfStructured`, `apnpStructured`, `appStructured`, `agoStructured`, `ipasStructured`, `efStructured`, `somatometria`, `siniestro`, `demograficos`, `acheSwiftData`) como los bloques consolidados para cumplimiento estricto de la NOM-004-SSA3-2012.

2. **Autollenado Negativo No Destructivo (`autorellenarNegados`)**:  
   Implementar un motor que evalúe campo por campo bajo la condición estricta: `if (val == null || String(val).trim() === '')`. Si el médico ya introdujo información, el campo jamás se sobrescribe. Los valores predeterminados aplican la terminología clínica normalizada de AcheSwift ("NEG" en AHF, "Niega" en APP, "Adecuada" en APNP, "NEGADO" en IPAS, "Sin alteraciones" en EF, y el párrafo normativo en Habitus exterior).

3. **Reglas de Género Dinámicas para Gineco-Obstetricia**:  
   Cuando el paciente es de sexo masculino (`patient.sexo === 'M'` o `genero === 'Masculino'`), los 17 campos de la Sección 7 (AGO) se bloquean en modo solo lectura (`readOnly`), se les asigna `"No aplica"`, y se despliega un distintivo visual (`badge`). En pacientes femeninas, los campos se desbloquean y se autollenan con los ceros y siglas obstétricas pertinentes (`G:0 P:0 C:0 A:0`).

4. **Motores de Cálculo de Somatometría y Validación de Signos Vitales**:  
   - Cálculo en tiempo real de IMC con detección inteligente de unidades: si `talla > 3` se divide entre 100 (centímetros a metros), y si `talla <= 3` se usa directamente en metros.
   - Formateador y validador de Presión Arterial (`formatBloodPressureInput`), permitiendo la inserción automática de la diagonal tras escribir dígitos continuos (e.g. `12080` → `120/80`) y evaluando rangos de riesgo mediante `SomatometryEngine`.

---

## 2. Inspección del Modelo de Datos Actual y Brechas Detectadas

### 2.1 Estado Actual en `src/types/nom004.ts`
`NotaMedicaNom004` cuenta con las siguientes propiedades base y subestructuras:
- **Campos macro de texto**: `motivoConsulta`, `padecimientoActual`, `antecedentesHeredofamiliares`, `antecedentesPersonalesNoPatologicos`, `antecedentesPersonalesPatologicos`, `alergias`, `antecedentesGinecoObstetricos`, `interrogatorioAparatosSistemas`, `exploracionFisica`, `somatometria`, `estudiosAuxiliares`, `diagnostico`, `codigoCie10`, `pronostico`, `tratamientoPlan`.
- **Subestructuras existentes**:
  - `SomatometriaInfo`: `{ peso?, talla?, imc?, cintura?, perimetroCefalico? }`
  - `AhfStructured`: `{ dm?, hta?, cardio?, tiroides?, ca?, nefro?, mental?, tb?, asma?, otros? }` (10 campos exactos)
  - `ApnpStructured`: `{ higiene?, alim?, bano?, dientes?, ropa?, vivienda?, hab?, zona?, tabaco?, alcohol?, drogas?, otros? }` (12 campos exactos)
  - `AppStructured`: `{ cirugias?, hosp?, dm?, hta?, tiroides?, ca?, alergias?, trauma?, transf?, infec?, meds?, otros? }` (12 campos exactos)
  - `AgoStructured`: `{ menarca?, ciclos?, fum?, ivsa?, g?, p?, c?, a?, ect?, parejas?, mac?, meno?, pap?, papRes?, emb?, fpp?, otros? }` (17 campos exactos)
  - `IpasStructured`: `{ digestivo?, respiratorio?, cardiovascular?, genitourinario?, nervioso?, musculoEsqueletico?, endocrino?, piel?, hematoLinfatico? }` (9 cadenas de detalle)
  - `EfStructured`: `{ habitus?, piel?, cabeza?, torax?, cardiovascular?, abdomen?, genitales?, extremidades?, neurologico?, columna? }` (10 campos exactos)
  - `SiniestroAseguradoraInfo`: `{ aseguradora?, nSiniestro?, nPoliza?, nReporte?, nInciso?, fechaOcurrido?, cinematica?, planTipo?, tipoPadecimiento?, referido?, cie10?, relacionadoOtro? }` (12 campos)
  - `DemograficosExtra`: `{ apellidoPaterno?, apellidoMaterno?, nombres?, genero?, tel?, direccion?, correo?, etnico?, origen?, ocupacion?, ecivil?, religion?, escolaridad?, hemotipo?, fuente?, servicio? }` (16 campos)
  - `acheSwiftData?: Record<string, any>`: Contenedor comodín ya existente en el tipo para preservar campos directos de AcheSwift.

### 2.2 Brechas Detectadas y Soluciones Técnicas
1. **Casillas de Verificación de Síntomas Cardinales de IPAS (54 Checkboxes)**:
   - *Brecha*: `IpasStructured` solo tiene los 9 campos de texto de detalle (`digestivo`, `respiratorio`, etc.), pero la Sección 8 incluye 54 checkboxes booleanos (`dig_dolor`, `dig_naus`, `resp_tos`, etc.).
   - *Solución*: Se aprovecha `nota.acheSwiftData` o una propiedad `flags?: Record<string, boolean>` en `IpasStructured`. En el componente React `AcheSwiftHistoriaClinicaSheet`, cada checkbox se enlaza a `nota.acheSwiftData?.[key]` (o `nota.ipasFlags?.[key]`), persistiendo limpiamente en Firestore.
2. **Función `emptyNotaNom004()` y `parseNotaFromPatient()`**:
   - *Brecha*: La función `parseNotaFromPatient()` actual recorre `Object.keys(base)`. Si `base` no inicializa `ahfStructured`, `apnpStructured`, etc., un objeto estructurado previo podría no serializarse correctamente o convertirse a string si se procesa indiscriminadamente.
   - *Solución*: Asegurar que `parseNotaFromPatient` mantenga intactos los objetos hijos y devuelva copias profundas sin llamar a `asPlainText` sobre objetos estructurados.
3. **Persistencia en Firestore y Prevención de `undefined`**:
   - Firestore rechaza valores `undefined`. Toda propiedad sin capturar debe almacenarse como `""` (cadena vacía) o ser omitida mediante `stripUndefined` antes de guardar.

---

## 3. Matriz Definitiva de Mapeo de los 184 Campos

A continuación se detalla la vinculación canónica de los 184 campos entre el formulario AcheSwift y la estructura React/TypeScript de MediSwift:

### Sección 1: Ficha de Identificación (Campos 1 a 34)
| # | Clave AcheSwift | Etiqueta | Ruta en `nota` / `patient` | Tipo Control | Autollenado Negativo |
|---|-----------------|----------|----------------------------|--------------|----------------------|
| 1 | `apellido_paterno` | Apellido paterno | `patient.apellidoPaterno` / `nota.demograficos.apellidoPaterno` | Text | — (No aplica) |
| 2 | `apellido_materno` | Apellido materno | `patient.apellidoMaterno` / `nota.demograficos.apellidoMaterno` | Text | — (No aplica) |
| 3 | `nombres` | Nombre(s) | `patient.primerNombre` / `nota.demograficos.nombres` | Text | — (No aplica) |
| 4 | `expediente` | Expediente / Aseguradora | `patient.aseguradora` / `nota.siniestro.aseguradora` | Select | — (No aplica) |
| 5 | `fecha_hc` | Fecha HC | `patient.fechaIngreso` (YYYY-MM-DD) | Date | Hoy (si vacío) |
| 6 | `fnac` | Fecha nacimiento | `patient.fechaNacimiento` | Date | — (No aplica) |
| 7 | `edad` | Edad | `patient.edad` (calculada de `fnac`) | Text | Calculada auto |
| 8 | `curp` | CURP / ID paciente | `patient.curp` | Text | — (No aplica) |
| 9 | `alergias_lista` | Alergias (lista) | `nota.alergias` | Text | `"Negadas"` |
| 10 | `nombre` | Nombre completo (oculto) | `patient.nombre` (concatenado) | Hidden | Auto |
| 11 | `n_siniestro` | N° Siniestro | `patient.siniestro` / `nota.siniestro.nSiniestro` | Text | — (Excluido) |
| 12 | `n_poliza` | N° Póliza | `patient.poliza` / `nota.siniestro.nPoliza` | Text | — (Excluido) |
| 13 | `n_reporte` | N° Reporte | `nota.siniestro.nReporte` | Text | — (Excluido) |
| 14 | `n_inciso` | N° Inciso | `nota.siniestro.nInciso` | Text | — (Excluido) |
| 15 | `fecha_ocurrido` | Fecha ocurrido | `nota.siniestro.fechaOcurrido` | Date | — (Excluido) |
| 16 | `cinematica` | Cinemática trauma (Quálitas) | `nota.siniestro.cinematica` | Select | — (Excluido) |
| 17 | `plan_tipo` | Tipo plan manejo (Quálitas) | `nota.siniestro.planTipo` | Select | — (Excluido) |
| 18 | `tipo_padecimiento` | Tipo padecimiento (CHUBB) | `nota.siniestro.tipoPadecimiento` | Select | — (Excluido) |
| 19 | `referido` | Referido por otro médico | `nota.siniestro.referido` | Text | — (Excluido) |
| 20 | `cie10` | Código CIE-10 (CHUBB) | `nota.siniestro.cie10` / `nota.codigoCie10` | Text | — (Excluido) |
| 21 | `relacionado_otro` | Relacionado con otro pad. | `nota.siniestro.relacionadoOtro` | Select | — (Excluido) |
| 22 | `genero` | Género | `patient.sexo` / `nota.demograficos.genero` | Select | — (No aplica) |
| 23 | `tel` | Teléfono | `patient.telefono` / `nota.demograficos.tel` | Tel | — (Excluido) |
| 24 | `direccion` | Dirección | `patient.direccion` / `nota.demograficos.direccion` | Text | — (Excluido) |
| 25 | `correo` | Correo electrónico | `nota.demograficos.correo` | Email | — (Excluido) |
| 26 | `etnico` | Grupo étnico | `nota.demograficos.etnico` | Text | — (Excluido) |
| 27 | `origen` | Lugar de origen | `nota.demograficos.origen` | Text | — (Excluido) |
| 28 | `ocupacion` | Ocupación | `patient.ocupacion` / `nota.demograficos.ocupacion` | Text | — (Excluido) |
| 29 | `ecivil` | Estado civil | `patient.estadoCivil` / `nota.demograficos.ecivil` | Text | — (Excluido) |
| 30 | `religion` | Religión | `nota.demograficos.religion` | Text | — (Excluido) |
| 31 | `escolaridad` | Escolaridad | `nota.demograficos.escolaridad` | Text | — (Excluido) |
| 32 | `hemotipo` | Hemotipo | `patient.grupoSanguineo` / `nota.demograficos.hemotipo` | Text | — (Excluido) |
| 33 | `fuente` | Fuente de información | `nota.demograficos.fuente` | Text | `"Directa"` (si vacío) |
| 34 | `servicio` | Servicio / Cuarto | `patient.camaLabel` / `nota.demograficos.servicio` | Text | — (Excluido) |

### Sección 2: Motivo de Consulta (Campo 35)
| # | Clave AcheSwift | Etiqueta | Ruta en `nota` | Tipo Control | Autollenado Negativo |
|---|-----------------|----------|----------------|--------------|----------------------|
| 35 | `motivo` | Motivo principal | `nota.motivoConsulta` | SmartTextarea | — (No autollenar texto libre médico) |

### Sección 3: Padecimiento Actual (Campo 36)
| # | Clave AcheSwift | Etiqueta | Ruta en `nota` | Tipo Control | Autollenado Negativo |
|---|-----------------|----------|----------------|--------------|----------------------|
| 36 | `padecimiento` | Padecimiento actual | `nota.padecimientoActual` | SmartTextarea | — (No autollenar texto libre médico) |

### Sección 4: Antecedentes Heredofamiliares (Campos 37 a 46)
| # | Clave AcheSwift | Etiqueta | Ruta en `nota` | Tipo Control | Autollenado Negativo |
|---|-----------------|----------|----------------|--------------|----------------------|
| 37 | `ahf_dm` | Diabetes mellitus | `nota.ahfStructured.dm` | Text | `"NEG"` |
| 38 | `ahf_hta` | Hipertensión arterial | `nota.ahfStructured.hta` | Text | `"NEG"` |
| 39 | `ahf_cardio` | Cardiopatías | `nota.ahfStructured.cardio` | Text | `"NEG"` |
| 40 | `ahf_tiroides` | Tiroidopatías | `nota.ahfStructured.tiroides` | Text | `"NEG"` |
| 41 | `ahf_ca` | Cáncer | `nota.ahfStructured.ca` | Text | `"NEG"` |
| 42 | `ahf_nefro` | Nefropatías | `nota.ahfStructured.nefro` | Text | `"NEG"` |
| 43 | `ahf_mental` | Enf. mentales/psiquiátricas | `nota.ahfStructured.mental` | Text | `"NEG"` |
| 44 | `ahf_tb` | Tuberculosis | `nota.ahfStructured.tb` | Text | `"NEG"` |
| 45 | `ahf_asma` | Asma / Alergias | `nota.ahfStructured.asma` | Text | `"NEG"` |
| 46 | `ahf_otros` | Otros antecedentes | `nota.ahfStructured.otros` | Text | `"NEG"` |
*Nota de consolidación*: Si `nota.antecedentesHeredofamiliares` está vacío, compilar: `"Heredofamiliares interrogados y negados para diabetes mellitus, hipertensión arterial, cardiopatías, nefropatías, neoplasias o enfermedades infectocontagiosas de relevancia."`

### Sección 5: Antecedentes Personales No Patológicos (Campos 47 a 58)
| # | Clave AcheSwift | Etiqueta | Ruta en `nota` | Tipo Control | Autollenado Negativo |
|---|-----------------|----------|----------------|--------------|----------------------|
| 47 | `apnp_higiene` | Hábitos higiénicos | `nota.apnpStructured.higiene` | Text | `"Adecuada"` |
| 48 | `apnp_alim` | Alimentación adecuada | `nota.apnpStructured.alim` | Text | `"Adecuada"` |
| 49 | `apnp_bano` | Baño diario | `nota.apnpStructured.bano` | Text | `"Diario"` |
| 50 | `apnp_dientes` | Lavado dental diario | `nota.apnpStructured.dientes` | Text | `"Adecuada"` |
| 51 | `apnp_ropa` | Cambio de ropa diario | `nota.apnpStructured.ropa` | Text | `"Adecuada"` |
| 52 | `apnp_vivienda` | Vivienda tipo/servicios | `nota.apnpStructured.vivienda` | Text | `"Adecuada"` |
| 53 | `apnp_hab` | N° habitantes / hacinamiento | `nota.apnpStructured.hab` | Text | `"Buenos"` |
| 54 | `apnp_zona` | Zona (urbana / rural) | `nota.apnpStructured.zona` | Text | `"Urbana"` |
| 55 | `apnp_tabaco` | Tabaquismo | `nota.apnpStructured.tabaco` | Text | `"Niega"` |
| 56 | `apnp_alcohol` | Alcoholismo | `nota.apnpStructured.alcohol` | Text | `"Niega"` |
| 57 | `apnp_drogas` | Drogas / sustancias | `nota.apnpStructured.drogas` | Text | `"Niega"` |
| 58 | `apnp_otros` | Otros hábitos | `nota.apnpStructured.otros` | Text | `"NEG"` |
*Nota de consolidación*: Si `nota.antecedentesPersonalesNoPatologicos` está vacío, compilar: `"Habitación con servicios básicos completos. Hábitos higiénico-dietéticos adecuados. Toxicomanías interrogadas y negadas."`

### Sección 6: Antecedentes Personales Patológicos (Campos 59 a 70)
| # | Clave AcheSwift | Etiqueta | Ruta en `nota` | Tipo Control | Autollenado Negativo |
|---|-----------------|----------|----------------|--------------|----------------------|
| 59 | `app_cirugias` | Cirugías previas | `nota.appStructured.cirugias` | Text | `"Niega"` |
| 60 | `app_hosp` | Hospitalizaciones | `nota.appStructured.hosp` | Text | `"Niega"` |
| 61 | `app_dm` | Diabetes mellitus | `nota.appStructured.dm` | Text | `"Niega"` |
| 62 | `app_hta` | Hipertensión arterial | `nota.appStructured.hta` | Text | `"Niega"` |
| 63 | `app_tiroides` | Tiroidopatías | `nota.appStructured.tiroides` | Text | `"Niega"` |
| 64 | `app_ca` | Cáncer | `nota.appStructured.ca` | Text | `"Niega"` |
| 65 | `app_alergias` | Alergias patológicas | `nota.appStructured.alergias` | Text | `"Niega"` |
| 66 | `app_trauma` | Traumatismos/fracturas | `nota.appStructured.trauma` | Text | `"Niega"` |
| 67 | `app_transf` | Transfusiones | `nota.appStructured.transf` | Text | `"Niega"` |
| 68 | `app_infec` | Enf. infectocontagiosas | `nota.appStructured.infec` | Text | `"Niega"` |
| 69 | `app_meds` | Medicamentos actuales | `nota.appStructured.meds` | Text | `"Niega"` |
| 70 | `app_otros` | Otros antecedentes | `nota.appStructured.otros` | Text | `"Niega"` |
*Nota de consolidación*: Si `nota.antecedentesPersonalesPatologicos` está vacío, compilar: `"Patologías crónico-degenerativas, quirúrgicos, traumáticos, alérgicos y transfusionales interrogados y negados."`

### Sección 7: Antecedentes Gineco-Obstétricos (Campos 71 a 87)
| # | Clave AcheSwift | Etiqueta | Ruta en `nota` | Control | Femenino (Autollenado) | Masculino (Regla Sexo) |
|---|-----------------|----------|----------------|---------|------------------------|-------------------------|
| 71 | `go_menarca` | Menarca | `nota.agoStructured.menarca` | Text | `"N/A"` | `"No aplica"` (Locked) |
| 72 | `go_ciclos` | Ciclos / Ritmo | `nota.agoStructured.ciclos` | Text | `"N/A"` | `"No aplica"` (Locked) |
| 73 | `go_fum` | FUM | `nota.agoStructured.fum` | Text | `""` | `"No aplica"` (Locked) |
| 74 | `go_ivsa` | IVSA | `nota.agoStructured.ivsa` | Text | `"N/A"` | `"No aplica"` (Locked) |
| 75 | `go_g` | Gestas (G) | `nota.agoStructured.g` | Text | `"0"` | `"No aplica"` (Locked) |
| 76 | `go_p` | Partos (P) | `nota.agoStructured.p` | Text | `"0"` | `"No aplica"` (Locked) |
| 77 | `go_c` | Cesáreas (C) | `nota.agoStructured.c` | Text | `"0"` | `"No aplica"` (Locked) |
| 78 | `go_a` | Abortos (A) | `nota.agoStructured.a` | Text | `"0"` | `"No aplica"` (Locked) |
| 79 | `go_ect` | Ectópicos | `nota.agoStructured.ect` | Text | `"Niega"` | `"No aplica"` (Locked) |
| 80 | `go_parejas` | # Parejas | `nota.agoStructured.parejas` | Text | `"N/A"` | `"No aplica"` (Locked) |
| 81 | `go_mac` | MAC | `nota.agoStructured.mac` | Text | `"N/A"` | `"No aplica"` (Locked) |
| 82 | `go_meno` | Menopausia | `nota.agoStructured.meno` | Text | `"N/A"` | `"No aplica"` (Locked) |
| 83 | `go_pap` | Últ. Papanicolau | `nota.agoStructured.pap` | Text | `"N/A"` | `"No aplica"` (Locked) |
| 84 | `go_pap_res` | Resultado Pap | `nota.agoStructured.papRes` | Text | `"N/A"` | `"No aplica"` (Locked) |
| 85 | `go_emb` | Embarazo actual | `nota.agoStructured.emb` | Text | `"Niega"` | `"No aplica"` (Locked) |
| 86 | `go_fpp` | FPP | `nota.agoStructured.fpp` | Text | `""` | `"No aplica"` (Locked) |
| 87 | `go_otros` | Otros / Observaciones | `nota.agoStructured.otros` | Text | `"NEG"` | `"No aplica"` (Locked) |

### Sección 8: Interrogatorio por Aparatos y Sistemas (Campos 88 a 151)
*Estructura*: 9 Sistemas. Cada sistema contiene casillas de síntomas cardinales (`acheSwiftData[clave]` boolean) y un campo de detalle (`nota.ipasStructured[sistema]` string):

| Sistema | Checkboxes Booleanos (`nota.acheSwiftData[key]`) | Detalle (`nota.ipasStructured[key]`) | Autollenado Detalle |
|---------|--------------------------------------------------|--------------------------------------|---------------------|
| **Digestivo** | 88. `dig_dolor`, 89. `dig_naus`, 90. `dig_vom`, 91. `dig_diar`, 92. `dig_estr`, 93. `dig_agr`, 94. `dig_dist`, 95. `dig_mel`, 96. `dig_hem` | 97. `dig_det` (`digestivo`) | `"NEGADO"` |
| **Respiratorio** | 98. `resp_tos`, 99. `resp_disn`, 100. `resp_dolor`, 101. `resp_exp`, 102. `resp_hem`, 103. `resp_sib` | 104. `resp_det` (`respiratorio`) | `"NEGADO"` |
| **Cardiovascular** | 105. `cv_palp`, 106. `cv_dolor`, 107. `cv_disn`, 108. `cv_edema`, 109. `cv_sinc`, 110. `cv_clau` | 111. `cv_det` (`cardiovascular`) | `"NEGADO"` |
| **Genitourinario** | 112. `gu_disu`, 113. `gu_pola`, 114. `gu_hem`, 115. `gu_sec`, 116. `gu_inc`, 117. `gu_lumb`, 118. `gu_disp` | 119. `gu_det` (`genitourinario`) | `"NEGADO"` |
| **Sistema Nervioso** | 120. `sn_cef`, 121. `sn_mar`, 122. `sn_ver`, 123. `sn_conv`, 124. `sn_par`, 125. `sn_deb`, 126. `sn_vis` | 127. `sn_det` (`nervioso`) | `"NEGADO"` |
| **Músculo-Esquelético**| 128. `me_mia`, 129. `me_art`, 130. `me_rig`, 131. `me_lim`, 132. `me_con`, 133. `me_dol` | 134. `me_det` (`musculoEsqueletico`) | `"NEGADO"` |
| **Endócrino / Metab.** | 135. `en_poliu`, 136. `en_polid`, 137. `en_polif`, 138. `en_peso`, 139. `en_temp` | 140. `en_det` (`endocrino`) | `"NEGADO"` |
| **Piel y Anexos** | 141. `piel_pru`, 142. `piel_eru`, 143. `piel_ulc`, 144. `piel_col`, 145. `piel_cab` | 146. `piel_det` (`piel`) | `"NEGADO"` |
| **Hematológico** | 147. `hem_sang`, 148. `hem_equ`, 149. `hem_pet`, 150. `hem_ade` | 151. `hem_det` (`hematoLinfatico`) | `"NEGADO"` |

### Sección 9: Exploración Física (Campos 152 a 169)
#### 9.1 Signos Vitales y Somatometría (Campos 152 a 159)
| # | Clave AcheSwift | Etiqueta | Ruta en `nota` / `patient` | Control | Cálculo / Formato / Alerta |
|---|-----------------|----------|----------------------------|---------|----------------------------|
| 152 | `peso` | Peso (kg) | `nota.somatometria.peso` / `patient.signosVitales.peso` | Input `decimal` | Dispara cálculo de IMC |
| 153 | `talla` | Talla (cm) | `nota.somatometria.talla` / `patient.signosVitales.talla` | Input `decimal` | Si `< 3` convierte de m a cm |
| 154 | `imc` | IMC (kg/m²) | `nota.somatometria.imc` / `patient.signosVitales.imc` | Read-only | `peso / (tallaM²)` con 1 decimal |
| 155 | `pa` | PA (mmHg) | `patient.signosVitales.ta` | Input text | Auto-inserta barra `120/80` |
| 156 | `fc` | FC (lpm) | `patient.signosVitales.fc` | Input text | Normal: 60 - 100 lpm |
| 157 | `fr` | FR (rpm) | `patient.signosVitales.fr` | Input text | Normal: 12 - 20 rpm |
| 158 | `temp` | Temp (°C) | `patient.signosVitales.temp` | Input text | Normal: 36.0 - 37.4 °C |
| 159 | `sato2` | SatO₂ (%) | `patient.signosVitales.satO2` | Input text | Normal: >= 95% |

#### 9.2 Exploración Física Regional (Campos 160 a 169)
| # | Clave AcheSwift | Etiqueta | Ruta en `nota.efStructured` | Control | Autollenado Negativo |
|---|-----------------|----------|-----------------------------|---------|----------------------|
| 160 | `habitus` | Habitus exterior | `habitus` | SmartTextarea | `"Edad aparente igual a cronológica, marcha normal, actitud libre, cooperador, orientado en tiempo, persona y espacio. Estado general bueno."` |
| 161 | `ef_piel` | Piel y anexos | `piel` | SmartTextarea | `"Sin alteraciones"` |
| 162 | `ef_cabeza` | Cabeza y cuello | `cabeza` | SmartTextarea | `"Sin alteraciones"` |
| 163 | `ef_torax` | Tórax / Pulmones | `torax` | SmartTextarea | `"Sin alteraciones"` |
| 164 | `ef_cv` | Cardiovascular | `cardiovascular` | SmartTextarea | `"Sin alteraciones"` |
| 165 | `ef_abd` | Abdomen | `abdomen` | SmartTextarea | `"Sin alteraciones"` |
| 166 | `ef_gen` | Genitales | `genitales` | SmartTextarea | `"Sin alteraciones"` |
| 167 | `ef_ext` | Extremidades | `extremidades` | SmartTextarea | `"Sin alteraciones"` |
| 168 | `ef_neuro` | Neurológico | `neurologico` | SmartTextarea | `"Sin alteraciones"` |
| 169 | `ef_columna` | Columna / Musculoesq. | `columna` | SmartTextarea | `"Sin alteraciones"` |

### Sección 10: Resultados de Estudios Auxiliares (Campo 170)
| # | Clave AcheSwift | Etiqueta | Ruta en `nota` | Control | Autollenado Negativo |
|---|-----------------|----------|----------------|---------|----------------------|
| 170 | `estudios` | Estudios auxiliares | `nota.estudiosAuxiliares` | SmartTextarea | `"Ninguno por el momento"` |

### Sección 11: Diagnósticos o Problemas Clínicos (Campo 171)
| # | Clave AcheSwift | Etiqueta | Ruta en `nota` | Control | Autollenado Negativo |
|---|-----------------|----------|----------------|---------|----------------------|
| 171 | `dx` | Diagnóstico(s) | `nota.diagnostico` | SmartTextarea | `"Pendiente de integrar"` (solo si vacío) |

### Sección 12: Pronóstico (Campos 172 y 173)
| # | Clave AcheSwift | Etiqueta | Ruta en `nota` | Control | Autollenado Negativo |
|---|-----------------|----------|----------------|---------|----------------------|
| 172 | `pronostico` | Pronóstico | `nota.pronostico` | Radio / Select | `"Bueno"` (si vacío) |
| 173 | `pronostico_fund` | Fundamento | `nota.acheSwiftData.pronostico_fund` | Text | `"Según hallazgos clínicos actuales"` |

### Sección 13: Plan de Manejo e Indicación Terapéutica (Campo 174)
| # | Clave AcheSwift | Etiqueta | Ruta en `nota` | Control | Autollenado Negativo |
|---|-----------------|----------|----------------|---------|----------------------|
| 174 | `plan` | Plan de tratamiento | `nota.tratamientoPlan` | SmartTextarea | `"Medidas generales, vigilancia y revaloración"` |

### Sección 14: Médico Tratante y Establecimiento (Campos 175 a 184)
| # | Clave AcheSwift | Etiqueta | Origen de Datos | Tipo Control | Valor Predeterminado |
|---|-----------------|----------|-----------------|--------------|----------------------|
| 175 | `med_firmante_id` | Médico firmante | `profile.uid` / `patient.notaFirma.uid` | Select | Usuario médico activo |
| 176 | `med_nombre` | Nombre completo | `profile.nombre` / `patient.notaFirma.nombre` | Text | Nombre con título Dr./Dra. |
| 177 | `med_cedula` | Cédula profesional | `profile.cedulaProfesional` | Text | Cédula del perfil |
| 178 | `med_universidad` | Universidad egreso | `profile.universidad` | Text | "UABC", "UNAM", etc. |
| 179 | `med_caracter` | Carácter / Especialidad| `profile.especialidad` | Text | "Médico General" |
| 180 | `med_firma` | Firma digital | `patient.notaFirma.firmaDigital` | Canvas/Text | Trazo o línea |
| 181 | `med_fecha` | Fecha y hora elaboración | `patient.notaFirma.at` / Fecha actual | Datetime | Timestamp local |
| 182 | `med_estab` | Establecimiento | `HOSPITAL_NAME` | Text | "Hospital Médica de la Ciudad" |
| 183 | `med_dom` | Domicilio | `HOSPITAL_ADDRESS` | Text | "Av. Fco. I. Madero 714, Primera, 21100 Mexicali, B.C." |
| 184 | `med_sello` | Sello oficial | `nota.acheSwiftData.med_sello` | Text | "(espacio para sello)" |

---

## 4. Especificación Completa del Autollenado Negativo (`autorellenarNegados`)

### 4.1 Principio Inviolable de No Sobrescritura
El autollenado debe procesar cada campo de manera no destructiva:
```typescript
const setIfBlank = (currentVal: string | undefined | null, defaultValue: string): string => {
  if (currentVal == null) return defaultValue;
  if (String(currentVal).trim() === '') return defaultValue;
  return currentVal; // Conserva íntegramente el valor introducido por el médico
};
```
Bajo ninguna circunstancia se sobrescribe un campo que contenga texto, aun cuando sea una sola letra o un valor atípico.

### 4.2 Código de Referencia para `autorellenarNegados`
La función debe actualizar tanto los campos desagregados en las subestructuras como las cadenas consolidadas NOM-004:

```typescript
export function autorellenarNegadosAcheSwift(
  nota: NotaMedicaNom004,
  patient?: Patient,
): NotaMedicaNom004 {
  const isMasculino =
    patient?.sexo === 'M' ||
    nota.demograficos?.genero === 'Masculino' ||
    (patient as any)?.genero === 'Masculino';

  const setIfBlank = (curr: string | undefined | null, def: string) =>
    curr != null && String(curr).trim() !== '' ? curr : def;

  // 1. AHF
  const currentAhf = nota.ahfStructured || {};
  const updatedAhf: AhfStructured = {
    dm: setIfBlank(currentAhf.dm, 'NEG'),
    hta: setIfBlank(currentAhf.hta, 'NEG'),
    cardio: setIfBlank(currentAhf.cardio, 'NEG'),
    tiroides: setIfBlank(currentAhf.tiroides, 'NEG'),
    ca: setIfBlank(currentAhf.ca, 'NEG'),
    nefro: setIfBlank(currentAhf.nefro, 'NEG'),
    mental: setIfBlank(currentAhf.mental, 'NEG'),
    tb: setIfBlank(currentAhf.tb, 'NEG'),
    asma: setIfBlank(currentAhf.asma, 'NEG'),
    otros: setIfBlank(currentAhf.otros, 'NEG'),
  };

  // 2. APNP
  const currentApnp = nota.apnpStructured || {};
  const updatedApnp: ApnpStructured = {
    higiene: setIfBlank(currentApnp.higiene, 'Adecuada'),
    alim: setIfBlank(currentApnp.alim, 'Adecuada'),
    bano: setIfBlank(currentApnp.bano, 'Diario'),
    dientes: setIfBlank(currentApnp.dientes, 'Adecuada'),
    ropa: setIfBlank(currentApnp.ropa, 'Adecuada'),
    vivienda: setIfBlank(currentApnp.vivienda, 'Adecuada'),
    hab: setIfBlank(currentApnp.hab, 'Buenos'),
    zona: setIfBlank(currentApnp.zona, 'Urbana'),
    tabaco: setIfBlank(currentApnp.tabaco, 'Niega'),
    alcohol: setIfBlank(currentApnp.alcohol, 'Niega'),
    drogas: setIfBlank(currentApnp.drogas, 'Niega'),
    otros: setIfBlank(currentApnp.otros, 'NEG'),
  };

  // 3. APP
  const currentApp = nota.appStructured || {};
  const updatedApp: AppStructured = {
    cirugias: setIfBlank(currentApp.cirugias, 'Niega'),
    hosp: setIfBlank(currentApp.hosp, 'Niega'),
    dm: setIfBlank(currentApp.dm, 'Niega'),
    hta: setIfBlank(currentApp.hta, 'Niega'),
    tiroides: setIfBlank(currentApp.tiroides, 'Niega'),
    ca: setIfBlank(currentApp.ca, 'Niega'),
    alergias: setIfBlank(currentApp.alergias, 'Niega'),
    trauma: setIfBlank(currentApp.trauma, 'Niega'),
    transf: setIfBlank(currentApp.transf, 'Niega'),
    infec: setIfBlank(currentApp.infec, 'Niega'),
    meds: setIfBlank(currentApp.meds, 'Niega'),
    otros: setIfBlank(currentApp.otros, 'Niega'),
  };

  // 4. AGO (Regla de Género Dinámica)
  const currentAgo = nota.agoStructured || {};
  let updatedAgo: AgoStructured;

  if (isMasculino) {
    updatedAgo = {
      menarca: 'No aplica',
      ciclos: 'No aplica',
      fum: 'No aplica',
      ivsa: 'No aplica',
      g: 'No aplica',
      p: 'No aplica',
      c: 'No aplica',
      a: 'No aplica',
      ect: 'No aplica',
      parejas: 'No aplica',
      mac: 'No aplica',
      meno: 'No aplica',
      pap: 'No aplica',
      papRes: 'No aplica',
      emb: 'No aplica',
      fpp: 'No aplica',
      otros: 'No aplica',
    };
  } else {
    updatedAgo = {
      menarca: setIfBlank(currentAgo.menarca, 'N/A'),
      ciclos: setIfBlank(currentAgo.ciclos, 'N/A'),
      fum: currentAgo.fum || '',
      ivsa: setIfBlank(currentAgo.ivsa, 'N/A'),
      g: setIfBlank(currentAgo.g, '0'),
      p: setIfBlank(currentAgo.p, '0'),
      c: setIfBlank(currentAgo.c, '0'),
      a: setIfBlank(currentAgo.a, '0'),
      ect: setIfBlank(currentAgo.ect, 'Niega'),
      parejas: setIfBlank(currentAgo.parejas, 'N/A'),
      mac: setIfBlank(currentAgo.mac, 'N/A'),
      meno: setIfBlank(currentAgo.meno, 'N/A'),
      pap: setIfBlank(currentAgo.pap, 'N/A'),
      papRes: setIfBlank(currentAgo.papRes, 'N/A'),
      emb: setIfBlank(currentAgo.emb, 'Niega'),
      fpp: currentAgo.fpp || '',
      otros: setIfBlank(currentAgo.otros, 'NEG'),
    };
  }

  // 5. IPAS Detalle
  const currentIpas = nota.ipasStructured || {};
  const updatedIpas: IpasStructured = {
    digestivo: setIfBlank(currentIpas.digestivo, 'NEGADO'),
    respiratorio: setIfBlank(currentIpas.respiratorio, 'NEGADO'),
    cardiovascular: setIfBlank(currentIpas.cardiovascular, 'NEGADO'),
    genitourinario: setIfBlank(currentIpas.genitourinario, 'NEGADO'),
    nervioso: setIfBlank(currentIpas.nervioso, 'NEGADO'),
    musculoEsqueletico: setIfBlank(currentIpas.musculoEsqueletico, 'NEGADO'),
    endocrino: setIfBlank(currentIpas.endocrino, 'NEGADO'),
    piel: setIfBlank(currentIpas.piel, 'NEGADO'),
    hematoLinfatico: setIfBlank(currentIpas.hematoLinfatico, 'NEGADO'),
  };

  // 6. Exploración Física Regional
  const currentEf = nota.efStructured || {};
  const updatedEf: EfStructured = {
    habitus: setIfBlank(
      currentEf.habitus,
      'Edad aparente igual a cronológica, marcha normal, actitud libre, cooperador, orientado en tiempo, persona y espacio. Estado general bueno.',
    ),
    piel: setIfBlank(currentEf.piel, 'Sin alteraciones'),
    cabeza: setIfBlank(currentEf.cabeza, 'Sin alteraciones'),
    torax: setIfBlank(currentEf.torax, 'Sin alteraciones'),
    cardiovascular: setIfBlank(currentEf.cardiovascular, 'Sin alteraciones'),
    abdomen: setIfBlank(currentEf.abdomen, 'Sin alteraciones'),
    genitales: setIfBlank(currentEf.genitales, 'Sin alteraciones'),
    extremidades: setIfBlank(currentEf.extremidades, 'Sin alteraciones'),
    neurologico: setIfBlank(currentEf.neurologico, 'Sin alteraciones'),
    columna: setIfBlank(currentEf.columna, 'Sin alteraciones'),
  };

  // 7. Macros y Conclusiones
  return {
    ...nota,
    ahfStructured: updatedAhf,
    apnpStructured: updatedApnp,
    appStructured: updatedApp,
    agoStructured: updatedAgo,
    ipasStructured: updatedIpas,
    efStructured: updatedEf,
    alergias: setIfBlank(nota.alergias, 'Negadas'),
    antecedentesHeredofamiliares: setIfBlank(
      nota.antecedentesHeredofamiliares,
      'Heredofamiliares interrogados y negados para diabetes mellitus, hipertensión arterial, cardiopatías, nefropatías, neoplasias o enfermedades infectocontagiosas de relevancia.',
    ),
    antecedentesPersonalesNoPatologicos: setIfBlank(
      nota.antecedentesPersonalesNoPatologicos,
      'Habitación con servicios básicos completos. Hábitos higiénico-dietéticos adecuados. Toxicomanías interrogadas y negadas (tabaquismo, alcoholismo, drogas ilícitas negados).',
    ),
    antecedentesPersonalesPatologicos: setIfBlank(
      nota.antecedentesPersonalesPatologicos,
      'Patologías crónico-degenerativas, quirúrgicos, traumáticos, alérgicos y transfusionales interrogados y negados.',
    ),
    antecedentesGinecoObstetricos: isMasculino
      ? 'No aplica · Paciente masculino'
      : setIfBlank(nota.antecedentesGinecoObstetricos, 'G:0 P:0 C:0 A:0. Sin antecedentes gineco-obstétricos patológicos.'),
    interrogatorioAparatosSistemas: setIfBlank(
      nota.interrogatorioAparatosSistemas,
      'Interrogatorio por aparatos y sistemas sin sintomatología aguda ni antecedentes de relevancia referidos (NEGADO en todos los sistemas).',
    ),
    exploracionFisica: setIfBlank(
      nota.exploracionFisica,
      'Habitus exterior: edad aparente igual a cronológica. Exploración física segmentaria sin alteraciones.',
    ),
    estudiosAuxiliares: setIfBlank(nota.estudiosAuxiliares, 'Ninguno por el momento'),
    diagnostico: setIfBlank(nota.diagnostico, 'Pendiente de integrar'),
    pronostico: setIfBlank(nota.pronostico, 'Bueno'),
    tratamientoPlan: setIfBlank(nota.tratamientoPlan, 'Medidas generales, vigilancia y revaloración'),
    acheSwiftData: {
      ...(nota.acheSwiftData || {}),
      pronostico_fund: setIfBlank(nota.acheSwiftData?.pronostico_fund, 'Según hallazgos clínicos actuales'),
    },
  };
}
```

---

## 5. Implementación de las Reglas Dinámicas de Género

### 5.1 Detección del Sexo y Bloqueo de la Sección 7
En el componente `AcheSwiftHistoriaClinicaSheet.tsx`, la condición de bloqueo se deriva reactivamente:
```typescript
const isMasculino = useMemo(() => {
  if (patient.sexo === 'M') return true;
  if (nota.demograficos?.genero === 'Masculino') return true;
  if ((patient as any).genero === 'Masculino') return true;
  return false;
}, [patient.sexo, nota.demograficos?.genero, (patient as any).genero]);
```

### 5.2 Comportamiento en la Interfaz de Usuario
1. **Atributos de los Campos**:
   Si `isMasculino` es verdadero, todos los 17 inputs de Gineco-Obstetricia reciben:
   - `value={isMasculino ? 'No aplica' : nota.agoStructured?.[field] || ''}`
   - `readOnly={isMasculino || readOnly}`
   - `tabIndex={isMasculino ? -1 : undefined}`
   - Clase visual de bloqueo: `bg-slate-100 dark:bg-slate-800 text-slate-500 cursor-not-allowed select-none`
2. **Distintivo Visual de Cabecera**:
   En la cabecera de la Sección 7 se renderiza:
   ```tsx
   <div className="as-sec flex items-center justify-between">
     <span>7. ANTECEDENTES GINECO-OBSTÉTRICOS</span>
     {isMasculino && (
       <span className="ml-2 px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
         No aplica · paciente masculino
       </span>
     )}
   </div>
   ```
3. **Manejo de Transición de Género**:
   Si el usuario modifica el selector de género de "Masculino" a "Femenino", los campos que tenían `"No aplica"` debido al bloqueo automático son restaurados a cadena vacía `""`, permitiendo la captura de antecedentes ginecológicos sin conservar el texto de bloqueo.

---

## 6. Cálculos de Somatometría y Validaciones de Signos Vitales

### 6.1 Cálculo Automático de IMC
El índice de masa corporal se calcula automáticamente mediante la fórmula de Quetelet ($IMC = \frac{peso}{talla^2}$), resolviendo la ambigüedad en la captura de talla (centímetros vs. metros):

```typescript
export function computeImcFromInputs(
  pesoRaw: string | number | undefined | null,
  tallaRaw: string | number | undefined | null,
): { imc: string; clasificacion: string; color: string } {
  if (!pesoRaw || !tallaRaw) return { imc: '', clasificacion: 'No evaluable', color: 'slate' };

  const peso = typeof pesoRaw === 'string' ? parseFloat(pesoRaw.replace(',', '.')) : pesoRaw;
  let talla = typeof tallaRaw === 'string' ? parseFloat(tallaRaw.replace(',', '.')) : tallaRaw;

  if (isNaN(peso) || isNaN(talla) || peso <= 0 || talla <= 0) {
    return { imc: '', clasificacion: 'No evaluable', color: 'slate' };
  }

  // Detección de unidad: si es mayor a 3, el médico escribió centímetros (e.g. 175). Convertir a metros.
  if (talla > 3) {
    talla = talla / 100;
  }

  // Rango fisiológico admisible de talla en metros (0.3m a 2.5m)
  if (talla < 0.3 || talla > 2.5) {
    return { imc: '', clasificacion: 'Talla fuera de rango', color: 'rose' };
  }

  const imcVal = Math.round((peso / (talla * talla)) * 10) / 10;
  const imcStr = imcVal.toFixed(1);

  if (imcVal < 18.5) return { imc: imcStr, clasificacion: 'Bajo peso', color: 'amber' };
  if (imcVal < 25.0) return { imc: imcStr, clasificacion: 'Peso normal', color: 'emerald' };
  if (imcVal < 30.0) return { imc: imcStr, clasificacion: 'Sobrepeso', color: 'amber' };
  if (imcVal < 35.0) return { imc: imcStr, clasificacion: 'Obesidad I', color: 'orange' };
  if (imcVal < 40.0) return { imc: imcStr, clasificacion: 'Obesidad II', color: 'rose' };
  return { imc: imcStr, clasificacion: 'Obesidad III (Mórbida)', color: 'rose' };
}
```

### 6.2 Formateo y Validación de Presión Arterial (PA / TA)
Para emular el comportamiento de `formatBloodPressureInput` descubierto en AcheSwift:
1. **Auto-inserción de Diagonal**:
   ```typescript
   export function formatBloodPressureInput(val: string): string {
     const clean = val.replace(/[^\d/]/g, '');
     if (clean.includes('/')) {
       const parts = clean.split('/');
       return `${parts[0].slice(0, 3)}/${parts[1].slice(0, 3)}`;
     }
     // Si escribe 4 dígitos consecutivos (e.g. "9060" -> "90/60")
     if (clean.length === 4) {
       return `${clean.slice(0, 2)}/${clean.slice(2, 4)}`;
     }
     // Si escribe 5 dígitos consecutivos (e.g. "12080" -> "120/80")
     if (clean.length === 5) {
       return `${clean.slice(0, 3)}/${clean.slice(3, 5)}`;
     }
     return clean;
   }
   ```
2. **Validación de Formato y Alerta Clínica**:
   - Expresión Regular canónica: `/^(\d{2,3})\/(\d{2,3})$/`
   - Cálculo de PAM (Presión Arterial Media): $PAM = PAD + \frac{PAS - PAD}{3}$
   - Si $PAS > 140$ o $PAD > 90$ → Alerta `↑ HTA` (color ámbar).
   - Si $PAS \ge 180$ o $PAD \ge 120$ → Alerta `🚨 Crisis Hipertensiva` (color rojo).
   - Si $PAS < 90$ o $PAD < 60$ → Alerta `↓ Hipotensión` (color azul).

---

## 7. Flujo de Estado React y Persistencia en Firestore

### 7.1 Gestión de Estado en `AcheSwiftHistoriaClinicaSheet`
Para cumplir la arquitectura estipulada en `PROJECT.md`:
```typescript
export interface AcheSwiftHistoriaClinicaSheetProps {
  patient: Patient;
  nota: NotaMedicaNom004;
  onChangeNota: (updater: (prev: NotaMedicaNom004) => NotaMedicaNom004) => void;
  readOnly?: boolean;
  onAutorellenarNeg?: () => void;
  printPreviewMode?: boolean;
}
```

Cada campo emite actualizaciones inmutables:
- **Campos raíz**: `onChangeNota(prev => ({ ...prev, [field]: value }))`
- **Campos estructurados**:
  ```typescript
  const updateAhf = (subField: keyof AhfStructured, val: string) => {
    onChangeNota(prev => ({
      ...prev,
      ahfStructured: {
        ...(prev.ahfStructured || {}),
        [subField]: val
      }
    }));
  };
  ```
- **Signos vitales**: Sincronización simultánea a `nota.somatometria` y al estado del paciente `patient.signosVitales`.

### 7.2 Autoguardado con Debounce (1200ms) y Prevención de Pérdida de Datos
En `HistoriaClinicaSuite.tsx`, el efecto de autoguardado continuo:
1. Genera una copia local inmediata en `localStorage` (`mediswift_draft_hc_${patient.id}`).
2. Dispara `upsertDraftNote` a Firestore para mantener un borrador en la nube sin cerrar la nota legal.
3. Al pulsar "Guardar" manual, compila el texto completo con `compileNotaMedicaText` y persiste en el documento del paciente `patient.historiaClinicaNom004`.
4. Mediante `stripUndefined`, elimina cualquier clave `undefined` evitando errores de rechazo en Firestore.

---

## 8. Conclusiones y Próximos Pasos para Implementación

1. **El modelo actual soporta los 184 campos**: Las subestructuras `ahfStructured`, `apnpStructured`, `appStructured`, `agoStructured`, `ipasStructured`, `efStructured`, `somatometria`, `siniestro` y `demograficos` ya están tipadas en `src/types/nom004.ts`. Solo se requiere utilizar `acheSwiftData` para los 54 checkboxes de síntomas cardinales de IPAS o extender el tipo `IpasStructured`.
2. **`autorellenarNegados` debe actualizarse**: La versión actual en `src/types/nom004.ts` solo puebla 5 cadenas macro. Debe ser reemplazada o complementada con `autorellenarNegadosAcheSwift` para poblar los campos discretos respetando los datos existentes.
3. **El componente `AcheSwiftHistoriaClinicaSheet.tsx` debe reescribirse**: Actualmente es un placeholder simplificado de 199 líneas. Debe contener las 14 secciones con los 184 campos, el contenedor `.as-doc` dentro de `LetterSheetCanvas`, y las clases CSS autorizadas.
