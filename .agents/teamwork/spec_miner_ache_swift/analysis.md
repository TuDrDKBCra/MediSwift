# Especificación Técnica Completa: Módulo de Historia Clínica (AcheSwift Reference)

> **Documento de Especificación Autorizada**  
> **Origen de la Fuente Autorizada**: Repositorio AcheSwift (`c:\Users\Jose\OneDrive\Desktop\ache-swift`)  
> **Archivos Fuente Analizados**:  
> - `ache_form_jsx.tsx` (Definición completa de la estructura JSX)  
> - `ache_form.html` (Definición HTML y manejadores nativos)  
> - `ache_style.css` y `index.html` (Reglas de diseño de hoja, CSS variables, `@media print` y scripts clínicos)  
> - `recovered-hc-backup.json` (Modelo de datos real exportado de historias clínicas)  
> - `his-system.js` y `consulta-flow.js` (Lógica de flujo y validación)

---

## 1. Resumen Ejecutivo y Arquitectura

La Historia Clínica de AcheSwift representa el documento médico central de atención hospitalaria y ambulatoria. A diferencia de un formulario plano convencional, está diseñada arquitectónicamente como un **Lienzo de Hoja Membretada (Letter Sheet Canvas)** que emula con absoluta precisión milimétrica una hoja blanca impresa tamaño carta (8.5" × 11").

El documento consta de:
- **14 Secciones Clínicas Principales Numeradas**, organizadas con cintillos de cabecera azul (`--blue: #1F4E79`), subtítulos celestes (`--blue2: #2E75B6`), etiquetas de campos azul claro (`--light: #D6E3F0`) y áreas de contenido con rejillas CSS colapsadas sin margen interno redundante (`gap: 0; border: 1px solid var(--blue);`).
- **184 Campos Discretos** (textos, áreas de texto auto-expandibles, selectores, casillas de verificación sintomática y fechas).
- **Mecanismo Inteligente de Autollenado Negativo (`rellenarVacios`)**, no destructivo, que puebla automáticamente campos vacíos con valores clínicos normalizados ("NEG", "Niega", "Adecuada", "NEGADO", "Sin alteraciones"), adaptándose al género del paciente.
- **Motores Auxiliares de Cálculo Clínico**:
  - Cálculo automático de edad con base en la fecha de nacimiento (`fnac`).
  - Cálculo automático de IMC a partir de peso y talla (con auto-conversión de metros a centímetros).
  - Formateo inteligente y semaforización de Presión Arterial (`120/80`).
  - Integración y búsqueda de diagnósticos CIE-10 / CIE-11 en español con tags acumulativos.
- **Campos Condicionales de Aseguradoras**: Bloque expandible para siniestro, póliza, cinemática de trauma (Quálitas) y tipo de padecimiento (CHUBB).

---

## 2. Features Discovered (Tabla de Características)

| # | Categoría | Feature | Descripción | Inputs | Outputs | Error Behavior | Discovered Via |
|---|-----------|---------|-------------|--------|---------|----------------|----------------|
| 1 | Identificación | Captura Demográfica de 3 Columnas | Ficha de identificación del paciente con desglose de apellidos, nombre, expediente, fechas y CURP | Inputs de texto, fecha, select | Actualización de modelo clínico y nombre completo concatenado | Si CURP no es válido se permite texto libre en mayúsculas | `ache_form_jsx.tsx`:15-62 |
| 2 | Identificación | Aseguradora Condicional | Despliega campos de siniestro, póliza, reporte, cinemática (Quálitas) y padecimiento (CHUBB) según selección de aseguradora | Selección en `#sel_aseg` | Muestra/oculta `#aseg_extra`, `#qualitas_extra`, `#chubb_extra` | En atención particular o consulta privada el bloque permanece oculto | `index.html`:9432-9448 |
| 3 | Identificación | Cálculo Automático de Edad | Calcula años cumplidos a partir de fecha de nacimiento (`fnac`) | `fnac` (YYYY-MM-DD) | `edad` = `"{years} años"` | Si no hay `fnac`, el campo `edad` queda editable manualmente | `index.html`:11072-11090 |
| 4 | Gineco-Obstetricia | Reglas de Género Dinámicas | En pacientes masculinos bloquea y marca como "No aplica" todos los campos gineco-obstétricos; en femeninas desbloquea | `genero` ("Masculino", "Femenino", "Otro") | `go_*` = "No aplica" (si masc) + badge visible + readOnly | No sobrescribe notas atípicas si no es forzado | `index.html`:8889-8959 |
| 5 | Aparatos y Sistemas | Matriz Síntoma-Detalle (9 Sistemas) | 9 filas con checkboxes de síntomas cardinales a la izquierda y textarea de detalle/negación a la derecha | Checkboxes booleanos + textarea | Objeto estructurado de banderas y texto de detalle | Si ningún síntoma es positivo, detalle se puebla con "NEGADO" | `ache_form_jsx.tsx`:262-392 |
| 6 | Somatometría | Cálculo Automático de IMC | Calcula el índice de masa corporal con peso (kg) y talla (cm/m) | `peso` (kg), `talla` (cm o m) | `imc` = `peso / (tallaM²)` con 1 decimal | Si talla < 3 se asume metros y se multiplica por 100; campo siempre de solo lectura | `index.html`:11095-11142 |
| 7 | Signos Vitales | Formateo y Alerta de PA | Inserta automáticamente la diagonal tras 2 o 3 dígitos y detecta crisis hipertensiva o hipotensión | `pa` string (e.g. "12080") | `pa` formateada ("120/80") + badge de estado | Valida rangos sistólica/diastólica sin bloquear texto | `index.html`:10106-10140 |
| 8 | Diagnósticos | Buscador y Tags CIE-10/CIE-11 | Catálogo en español con ponderación por frecuencia de uso del médico, búsqueda por código o nombre y tags dinámicos | Query de búsqueda, selección | Concatenación delimitada por punto y coma en `dx` | Búsqueda insensible a mayúsculas/acentos | `index.html`:8750-8870 |
| 9 | Pronóstico | Selector Rápido + Fundamento | Opciones cerradas (Bueno, Regular, Malo, Reservado, Grave, Otro) más fundamentación clínica en texto libre | Radio buttons + input texto | Valor seleccionado + fundamentación | Por defecto autoselecciona "Bueno" si ninguno marcado | `ache_form_jsx.tsx`:460-472 |
| 10 | Automatización | Autollenado Negativo General | Rellena todos los campos vacíos con su texto normalizado negativo por sección sin tocar campos ya llenos | Click en botón "Autollenado Negativo" | Campos vacíos poblados por sección | Regla estricta: `value.trim() !== ''` nunca se sobreescribe | `index.html`:8962-9058 |
| 11 | UX / Editor | Textareas Auto-expandibles | Textareas crecen verticalmente al escribir (`field-sizing: content` / `scrollHeight`) | Evento input en textareas | Altura ajustada dinámicamente sin scrollbar interno | Altura mínima de 28px garantizada | `index.html`:13887-13926 |
| 12 | Mapeo / Exportación | Generador de Resumen Clínico | Estructura los datos clínicos de la HC para pre-llenar informes médicos de aseguradoras | Toda la Historia Clínica | Objeto `{paciente, medico, clinica, aseguradora}` | Compacta antecedentes negados para evitar "Negado; Negado; Negado" | `index.html`:9465-9553 |
| 13 | Impresión | Hoja LetterSheet Imprimible | Genera salida idéntica para vista previa e impresión física en papel carta oficial | Documento activo | Salida `@media print` limpia sin elementos UI interactivos | Textareas se expanden al 100% de su contenido previo a imprimir | `index.html`:2305-2420, 3650-3850 |

---

## 3. Edge Cases (Casos Límite y Comportamientos Observados)

| # | Feature | Input | Observed Behavior |
|---|---------|-------|-------------------|
| 1 | Cambio de Género a Masculino | Usuario selecciona `genero = "Masculino"` con campos de Gineco-Obstetricia vacíos | Se activan las reglas GO: los 17 campos `go_*` se asignan a `"No aplica"`, se marcan con atributo `readOnly` y `data-go-locked="1"`, y se muestra el badge `<span id="go_na_badge">No aplica · paciente masculino</span>`. |
| 2 | Cambio de Género a Femenino | Usuario cambia de `genero = "Masculino"` a `"Femenino"` tras haber tenido bloqueo | Solo los campos que tenían `"No aplica"` debido al bloqueo automático son reseteados a vacío `""` y se remueve `readOnly`; los campos con valores médicos previos reales no se borran. |
| 3 | Captura de Talla en Metros | Usuario introduce `talla = "1.75"` en lugar de `"175"` | El motor detecta `tallaCm > 0 && tallaCm < 3`, lo multiplica automáticamente por 100 convirtiéndolo a `175 cm` y calcula el IMC correctamente sin producir división errónea. |
| 4 | Autollenado Negativo con Campos Parcialmente Llenos | Paciente tiene `ahf_dm = "Madre con DM2"` y los demás antecedentes vacíos | Al ejecutar el autollenado negativo, `ahf_dm` conserva íntegro `"Madre con DM2"`, mientras que `ahf_hta`, `ahf_cardio`, etc., se rellenan con `"NEG"`. |
| 5 | Presión Arterial sin Barra | Usuario escribe `"14090"` en el campo de presión arterial | El formateador `formatBloodPressureInput` inserta la diagonal resultando en `"140/90"`, y `evaluarSignoVital` activa la alerta visual de hipertensión/presión elevada. |
| 6 | Texto Muy Largo en Textareas | Usuario pega 5 párrafos en `padecimiento` o `plan` | `SmartTextarea` auto-calcula `scrollHeight`, ajusta la altura del elemento eliminando la barra de desplazamiento vertical interna, y en impresión expande la cuartilla proporcionalmente sin desbordar. |
| 7 | Selección de Tipo de Atención Particular | Usuario selecciona `"particular"` o `"consulta_privada"` | El bloque `#aseg_extra` se oculta por completo de la pantalla y de la impresión para no mostrar campos innecesarios de siniestros y pólizas. |
| 8 | Impresión con Textareas Compactados | El usuario imprime un documento con campos de texto extensos | El evento `beforeprint` invoca `expandAllTextareasForPrint()`, asignando `height = Math.max(32, scrollHeight + 4) + 'px'`, asegurando que ninguna línea de texto quede oculta ni truncada en el PDF. |

---

## 4. Inventario Exhaustivo de Secciones y Campos

A continuación se detalla cada una de las 14 secciones con sus 184 campos, sus tipos de datos, placeholders y pertenencia a la cuadrícula visual:

### Sección 1: FICHA DE IDENTIFICACIÓN
*Clase de encabezado*: `.sec` ("1. FICHA DE IDENTIFICACIÓN")  
*Contenedor principal*: `.grid.g3` (3 columnas con bordes compartidos `#bcd`)

| # | Clave (`name`) | Etiqueta (`label`) | Tipo | Opciones / Placeholder / Formato | Agrupación / Regla Visual |
|---|----------------|--------------------|------|-----------------------------------|---------------------------|
| 1 | `apellido_paterno` | Apellido paterno | text | "Apellido paterno", `autocomplete="family-name"` | `.field` (Col 1) |
| 2 | `apellido_materno` | Apellido materno | text | "Apellido materno" | `.field` (Col 2) |
| 3 | `nombres` | Nombre(s) | text | "Nombre(s)", `autocomplete="given-name"` | `.field` (Col 3) |
| 4 | `expediente` | Expediente / Aseguradora | select | `""` (— Seleccione tipo de atención —), `consulta_privada`, `particular`, `qualitas`, `chubb` | `.field` (Incluye botón "🏛️ Gestionar Plantillas") |
| 5 | `fecha_hc` | Fecha HC | date | Fecha de elaboración (YYYY-MM-DD) | `.field` |
| 6 | `fnac` | Fecha nacimiento | date | Fecha de nacimiento; dispara `calcularEdad()` | `.field` |
| 7 | `edad` | Edad | text | "Auto si hay F. nac. · o escriba aquí" | `.field` (Calculado o editable) |
| 8 | `curp` | CURP / ID paciente | text | "CURP u otro identificador" (`uppercase`) | `.field` |
| 9 | `alergias_lista` | Alergias (lista) | text | "Ej. Penicilina; AINES" (separar con `;`) | `.field` |
| 10 | `nombre` | (Nombre completo) | hidden | Concatenación automática de Apellidos + Nombres | Campo oculto `#nombre_completo` |

#### Bloque Condicional de Aseguradoras (`#aseg_extra`)
*Se muestra cuando `expediente !== 'consulta_privada'` y `expediente !== 'particular'`*

| # | Clave (`name`) | Etiqueta (`label`) | Tipo | Opciones / Placeholder | Agrupación Visual |
|---|----------------|--------------------|------|------------------------|-------------------|
| 11 | `n_siniestro` | N° Siniestro | text | Folio de siniestro | `.grid.g3 > .field` |
| 12 | `n_poliza` | N° Póliza | text | Número de póliza | `.grid.g3 > .field` |
| 13 | `n_reporte` | N° Reporte | text | Número de reporte cabina | `.grid.g3 > .field` |
| 14 | `n_inciso` | N° Inciso | text | Inciso del vehículo/certificado | `.grid.g3 > .field` |
| 15 | `fecha_ocurrido` | Fecha ocurrido siniestro | date | Fecha del evento (YYYY-MM-DD) | `.grid.g3 > .field` |

*Sub-bloque Quálitas (`#qualitas_extra`, visible si `expediente === 'qualitas'`)*:
| # | Clave (`name`) | Etiqueta (`label`) | Tipo | Opciones | Agrupación Visual |
|---|----------------|--------------------|------|----------|-------------------|
| 16 | `cinematica` | Cinemática de trauma | select | `""` (—), `colision`, `atropello`, `volcadura`, `caida`, `robo`, `otro` | `.grid.g2 > .field` |
| 17 | `plan_tipo` | Tipo plan de manejo | select | `medico`, `hospitalario`, `quirurgico` | `.grid.g2 > .field` |

*Sub-bloque CHUBB (`#chubb_extra`, visible si `expediente === 'chubb'`)*:
| # | Clave (`name`) | Etiqueta (`label`) | Tipo | Opciones | Agrupación Visual |
|---|----------------|--------------------|------|----------|-------------------|
| 18 | `tipo_padecimiento` | Tipo de padecimiento | select | `agudo`, `cronico`, `adquirido`, `congenito` | `.grid.g2 > .field` |
| 19 | `referido` | Referido por otro médico | text | "No" (default) o nombre del médico | `.grid.g2 > .field` |
| 20 | `cie10` | Código CIE-10 | text | "Ej. M54.2" | `.grid.g2 > .field` |
| 21 | `relacionado_otro` | Relacionado con otro padecimiento | select | `""` (No), `"si"` (Sí) | `.grid.g2 > .field` |

#### Datos Sociodemográficos y de Contacto
*Contenedor*: `.grid.g3` (con `margin-top: 4px`)

| # | Clave (`name`) | Etiqueta (`label`) | Tipo | Placeholder / Opciones | Agrupación Visual |
|---|----------------|--------------------|------|------------------------|-------------------|
| 22 | `genero` | Género | select | `""` (—), `Femenino`, `Masculino`, `Otro` | `.field` |
| 23 | `tel` | Teléfono | tel | Teléfono de contacto | `.field` |
| 24 | `direccion` | Dirección | text | Domicilio completo | `.field` (`grid-column: span 2`) |
| 25 | `correo` | Correo | email | Correo electrónico | `.field` |
| 26 | `etnico` | Grupo étnico | text | Grupo o etnia | `.field` |
| 27 | `origen` | Lugar de origen | text | Ciudad / Estado | `.field` |
| 28 | `ocupacion` | Ocupación | text | Profesión u oficio | `.field` |
| 29 | `ecivil` | Estado civil | text | Soltero(a), Casado(a), etc. | `.field` |
| 30 | `religion` | Religión | text | Afiliación religiosa | `.field` |
| 31 | `escolaridad` | Escolaridad | text | Nivel de estudios | `.field` |
| 32 | `hemotipo` | Hemotipo | text | Grupo sanguíneo y Rh | `.field` |
| 33 | `fuente` | Fuente de información | text | "Directa / Familiar / ..." | `.field` |
| 34 | `servicio` | Servicio / Cuarto | text | "Urgencias / Consulta / ..." | `.field` |

---

### Sección 2: MOTIVO DE CONSULTA
*Clase de encabezado*: `.sec` ("2. MOTIVO DE CONSULTA")  
*Contenedor*: `.grid > .field.full`

| # | Clave (`name`) | Etiqueta (`label`) | Tipo | Filas | Comportamiento |
|---|----------------|--------------------|------|-------|----------------|
| 35 | `motivo` | Motivo principal | textarea | 1 | Auto-expandible con SmartTextarea |

---

### Sección 3: PADECIMIENTO ACTUAL (Principio y Evolución)
*Clase de encabezado*: `.sec` ("3. PADECIMIENTO ACTUAL (Principio y Evolución)")  
*Subtítulo*: `.sub` ("Incluir: inicio, evolución cronológica, características, tratamientos previos (convencionales / alternativos / tradicionales)")  
*Contenedor*: `.grid > .field.full`

| # | Clave (`name`) | Etiqueta (`label`) | Tipo | Filas | Comportamiento |
|---|----------------|--------------------|------|-------|----------------|
| 36 | `padecimiento` | Descripción del padecimiento actual | textarea | 1 | Auto-expandible con SmartTextarea |

---

### Sección 4: ANTECEDENTES HEREDOFAMILIARES
*Clase de encabezado*: `.sec` ("4. ANTECEDENTES HEREDOFAMILIARES")  
*Contenedor*: `.grid.g3` (3 columnas con `.full` en el último)

| # | Clave (`name`) | Etiqueta (`label`) | Tipo | Placeholder | Visual | Autollenado Negativo |
|---|----------------|--------------------|------|-------------|--------|----------------------|
| 37 | `ahf_dm` | Diabetes mellitus | text | "NEG / Quién" | `.field` | `"NEG"` |
| 38 | `ahf_hta` | Hipertensión arterial | text | — | `.field` | `"NEG"` |
| 39 | `ahf_cardio` | Cardiopatías | text | — | `.field` | `"NEG"` |
| 40 | `ahf_tiroides` | Tiroidopatías | text | — | `.field` | `"NEG"` |
| 41 | `ahf_ca` | Cáncer | text | — | `.field` | `"NEG"` |
| 42 | `ahf_nefro` | Nefropatías | text | — | `.field` | `"NEG"` |
| 43 | `ahf_mental` | Enf. mentales / psiquiátricas | text | — | `.field` | `"NEG"` |
| 44 | `ahf_tb` | Tuberculosis | text | — | `.field` | `"NEG"` |
| 45 | `ahf_asma` | Asma / Alergias | text | — | `.field` | `"NEG"` |
| 46 | `ahf_otros` | Otros (especificar) | text | — | `.field.full` | `"NEG"` |

---

### Sección 5: ANTECEDENTES PERSONALES NO PATOLÓGICOS
*Clase de encabezado*: `.sec` ("5. ANTECEDENTES PERSONALES NO PATOLÓGICOS")  
*Contenedor*: `.grid.g2` (2 columnas)

| # | Clave (`name`) | Etiqueta (`label`) | Tipo | Placeholder | Visual | Autollenado Negativo |
|---|----------------|--------------------|------|-------------|--------|----------------------|
| 47 | `apnp_higiene` | Hábitos higiénicos | text | — | `.field` | `"Adecuada"` |
| 48 | `apnp_alim` | Alimentación adecuada | text | — | `.field` | `"Adecuada"` |
| 49 | `apnp_bano` | Baño diario | text | "Sí / No" | `.field` | `"Diario"` |
| 50 | `apnp_dientes` | Lavado dental diario | text | — | `.field` | `"Adecuada"` |
| 51 | `apnp_ropa` | Cambio de ropa diario | text | — | `.field` | `"Adecuada"` |
| 52 | `apnp_vivienda` | Vivienda (tipo / servicios) | text | — | `.field` | `"Adecuada"` |
| 53 | `apnp_hab` | N° habitantes / hacinamiento | text | — | `.field` | `"Buenos"` |
| 54 | `apnp_zona` | Zona (urbana / rural / marginada) | text | — | `.field` | `"Urbana"` |
| 55 | `apnp_tabaco` | Tabaquismo (cig/día · años · ex) | text | — | `.field` | `"Niega"` |
| 56 | `apnp_alcohol` | Alcoholismo (tipo · frec. · cant.) | text | — | `.field` | `"Niega"` |
| 57 | `apnp_drogas` | Drogas / sustancias psicoactivas | text | — | `.field` | `"Niega"` |
| 58 | `apnp_otros` | Otros hábitos / observaciones | text | — | `.field` | `"NEG"` |

---

### Sección 6: ANTECEDENTES PERSONALES PATOLÓGICOS
*Clase de encabezado*: `.sec` ("6. ANTECEDENTES PERSONALES PATOLÓGICOS")  
*Contenedor*: `.grid.g2` (2 columnas con `.full` en medicamentos y otros)

| # | Clave (`name`) | Etiqueta (`label`) | Tipo | Placeholder | Visual | Autollenado Negativo |
|---|----------------|--------------------|------|-------------|--------|----------------------|
| 59 | `app_cirugias` | Cirugías previas | text | "NEGADAS / cuáles" | `.field` | `"Niega"` |
| 60 | `app_hosp` | Hospitalizaciones | text | — | `.field` | `"Niega"` |
| 61 | `app_dm` | Diabetes mellitus | text | — | `.field` | `"Niega"` |
| 62 | `app_hta` | Hipertensión arterial | text | — | `.field` | `"Niega"` |
| 63 | `app_tiroides` | Tiroidopatías | text | — | `.field` | `"Niega"` |
| 64 | `app_ca` | Cáncer | text | — | `.field` | `"Niega"` |
| 65 | `app_alergias` | Alergias (meds / alimentos / otras) | text | — | `.field` | `"Niega"` |
| 66 | `app_trauma` | Traumatismos / fracturas | text | — | `.field` | `"Niega"` |
| 67 | `app_transf` | Transfusiones | text | — | `.field` | `"Niega"` |
| 68 | `app_infec` | Enf. infectocontagiosas | text | — | `.field` | `"Niega"` |
| 69 | `app_meds` | Medicamentos actuales | text | — | `.field.full` | `"Niega"` |
| 70 | `app_otros` | Otros (especificar) | text | — | `.field.full` | `"Niega"` |

---

### Sección 7: ANTECEDENTES GINECO-OBSTÉTRICOS
*Contenedor bloque*: `#sec_go_block.go-section-block[data-go-section="1"]`  
*Clase de encabezado*: `.sec` ("7. ANTECEDENTES GINECO-OBSTÉTRICOS") + `<span id="go_na_badge" class="go-na-badge" hidden>No aplica · paciente masculino</span>`  
*Subtítulo*: `#go_section_hint.sub` ("Completar en pacientes femeninas o cuando sea clínicamente relevante")  
*Contenedor rejilla*: `.grid.g4#go_fields_grid` (4 columnas)

| # | Clave (`name`) | Etiqueta (`label`) | Tipo | Femenino (Autollenado) | Masculino (Regla Sexo) | Visual |
|---|----------------|--------------------|------|------------------------|-------------------------|--------|
| 71 | `go_menarca` | Menarca | text | `"N/A"` | `"No aplica"` (Locked) | `.field` |
| 72 | `go_ciclos` | Ciclos / Ritmo | text | `"N/A"` | `"No aplica"` (Locked) | `.field` |
| 73 | `go_fum` | FUM | text | `""` | `"No aplica"` (Locked) | `.field` |
| 74 | `go_ivsa` | IVSA | text | `"N/A"` | `"No aplica"` (Locked) | `.field` |
| 75 | `go_g` | Gestas (G) | text | `"0"` | `"No aplica"` (Locked) | `.field` |
| 76 | `go_p` | Partos (P) | text | `"0"` | `"No aplica"` (Locked) | `.field` |
| 77 | `go_c` | Cesáreas (C) | text | `"0"` | `"No aplica"` (Locked) | `.field` |
| 78 | `go_a` | Abortos (A) | text | `"0"` | `"No aplica"` (Locked) | `.field` |
| 79 | `go_ect` | Ectópicos | text | `"Niega"` | `"No aplica"` (Locked) | `.field` |
| 80 | `go_parejas` | # Parejas | text | `"N/A"` | `"No aplica"` (Locked) | `.field` |
| 81 | `go_mac` | MAC | text | `"N/A"` | `"No aplica"` (Locked) | `.field` |
| 82 | `go_meno` | Menopausia | text | `"N/A"` | `"No aplica"` (Locked) | `.field` |
| 83 | `go_pap` | Últ. Papanicolau | text | `"N/A"` | `"No aplica"` (Locked) | `.field` |
| 84 | `go_pap_res` | Resultado Pap | text | `"N/A"` | `"No aplica"` (Locked) | `.field` |
| 85 | `go_emb` | Embarazo actual | text | `"Niega"` | `"No aplica"` (Locked) | `.field` |
| 86 | `go_fpp` | FPP | text | `""` | `"No aplica"` (Locked) | `.field` |
| 87 | `go_otros` | Otros / Observaciones | text | `"NEG"` | `"No aplica"` (Locked) | `.field.full` |

---

### Sección 8: INTERROGATORIO POR APARATOS Y SISTEMAS
*Clase de encabezado*: `.sec` ("8. INTERROGATORIO POR APARATOS Y SISTEMAS")  
*Subtítulo*: `.sub` ("Marque lo positivo. Si todo negativo escriba NEGADO y detalle lo positivo.")  
*Estructura de Fila*: Cada sistema se renderiza con `.row-sys` que divide en dos columnas:  
- `.lab`: 160px de ancho, fondo `--light` (`#D6E3F0`), texto en mayúsculas negrita centrado verticalmente.  
- `.cont`: fondo `--yellow` (`#F3F8FC`), que agrupa casillas `.checks` arriba y un `textarea` abajo con placeholder `"Detalle / NEGADO"`.

| Sistema | Campo Clave Detalle | Autollenado Detalle | Casillas de Verificación (Booleanas: `checked={!!val}`) |
|---------|---------------------|---------------------|---------------------------------------------------------|
| **DIGESTIVO** | `dig_det` | `"NEGADO"` | 88. `dig_dolor` (Dolor)<br>89. `dig_naus` (Náuseas)<br>90. `dig_vom` (Vómito)<br>91. `dig_diar` (Diarrea)<br>92. `dig_estr` (Estreñimiento)<br>93. `dig_agr` (Agruras)<br>94. `dig_dist` (Distensión)<br>95. `dig_mel` (Melena)<br>96. `dig_hem` (Hematemesis) |
| **RESPIRATORIO** | `resp_det` | `"NEGADO"` | 98. `resp_tos` (Tos)<br>99. `resp_disn` (Disnea)<br>100. `resp_dolor` (Dolor torácico)<br>101. `resp_exp` (Expectoración)<br>102. `resp_hem` (Hemoptisis)<br>103. `resp_sib` (Sibilancias) |
| **CARDIOVASCULAR** | `cv_det` | `"NEGADO"` | 105. `cv_palp` (Palpitaciones)<br>106. `cv_dolor` (Dolor precordial)<br>107. `cv_disn` (Disnea esfuerzo)<br>108. `cv_edema` (Edema)<br>109. `cv_sinc` (Síncope)<br>110. `cv_clau` (Claudicación) |
| **GENITOURINARIO** | `gu_det` | `"NEGADO"` | 112. `gu_disu` (Disuria)<br>113. `gu_pola` (Polaquiuria)<br>114. `gu_hem` (Hematúria)<br>115. `gu_sec` (Secreción)<br>116. `gu_inc` (Incontinencia)<br>117. `gu_lumb` (Dolor lumbar)<br>118. `gu_disp` (Dispareunia) |
| **SISTEMA NERVIOSO** | `sn_det` | `"NEGADO"` | 120. `sn_cef` (Cefalea)<br>121. `sn_mar` (Mareo)<br>122. `sn_ver` (Vértigo)<br>123. `sn_conv` (Convulsiones)<br>124. `sn_par` (Parestesias)<br>125. `sn_deb` (Debilidad)<br>126. `sn_vis` (Alt. visión/audición/olfato) |
| **MÚSCULO-ESQUELÉTICO** | `me_det` | `"NEGADO"` | 128. `me_mia` (Mialgias)<br>129. `me_art` (Artralgias)<br>130. `me_rig` (Rigidez)<br>131. `me_lim` (Limitación mov)<br>132. `me_con` (Contractura)<br>133. `me_dol` (Dolor cervical/dorsal/lumbar) |
| **ENDÓCRINO / METAB.** | `en_det` | `"NEGADO"` | 135. `en_poliu` (Poliuria)<br>136. `en_polid` (Polidipsia)<br>137. `en_polif` (Polifagia)<br>138. `en_peso` (Pérdida/ganancia peso)<br>139. `en_temp` (Intol. calor/frío) |
| **PIEL Y ANEXOS** | `piel_det` | `"NEGADO"` | 141. `piel_pru` (Prurito)<br>142. `piel_eru` (Erupciones)<br>143. `piel_ulc` (Úlceras)<br>144. `piel_col` (Cambio coloración)<br>145. `piel_cab` (Caída cabello) |
| **HEMATOLÓGICO** | `hem_det` | `"NEGADO"` | 147. `hem_sang` (Sangrado fácil)<br>148. `hem_equ` (Equimosis)<br>149. `hem_pet` (Petequias)<br>150. `hem_ade` (Adenopatías) |

---

### Sección 9: EXPLORACIÓN FÍSICA
*Clase de encabezado*: `.sec` ("9. EXPLORACIÓN FÍSICA")  
*Subtítulo*: `.sub` ("SIGNOS VITALES Y SOMATOMETRÍA")

#### 9.1 Signos Vitales y Somatometría
*Contenedor*: `.grid.g4` (4 columnas, 2 filas de 4 = 8 campos). Cada campo utiliza el envoltorio `.sv-field-wrap` que contiene el `input` y un sufijo visual `<span class="sv-unit-suffix">`.

| # | Clave (`name`) | Etiqueta (`label`) | Tipo / Inputmode | Placeholder | Sufijo / Unidad | Regla de Validación o Cálculo |
|---|----------------|--------------------|------------------|-------------|-----------------|--------------------------------|
| 152 | `peso` | Peso (kg) | text / `decimal` | "70" | `kg` | Dispara cálculo automático de IMC |
| 153 | `talla` | Talla (cm) | text / `decimal` | "170" | `cm` | Si `< 3`, se multiplica por 100 automáticamente |
| 154 | `imc` | IMC | text | "se calcula solo" | `kg/m²` | **Solo Lectura** (`readOnly`, `tabIndex=-1`, fondo `#eef2f7`), fórmula `peso/(tallaM²)` |
| 155 | `pa` | PA (mmHg) | text | "120/80" | `mmHg` | Autocompleta barra oblicua (`12080` -> `120/80`). Alerta `↑` si sys > 130 o dia > 85; `↓` si sys < 90 |
| 156 | `fc` | FC (lpm) | text | "80" | `lpm` | Alerta `↑` si > 100 (Taquicardia); `↓` si < 60 (Bradicardia) |
| 157 | `fr` | FR (rpm) | text | "16" | `rpm` | Alerta `↑` si > 20 (Taquipnea); `↓` si < 12 (Bradipnea) |
| 158 | `temp` | Temp (°C) | text | "36.5" | `°C` | Alerta `↑` si >= 38.0 (Fiebre) / >= 37.5 (Febrícula); `↓` si < 36.0 |
| 159 | `sato2` | SatO₂ (%) | text | "98" | `%` | Alerta `↓` si < 95 (Desaturación) |

#### 9.2 Exploración Física Regional
*Contenedor*: `.grid` (rejilla donde cada elemento es `.field.full` con `SmartTextarea` auto-expandible, `rows=1`)

| # | Clave (`name`) | Etiqueta (`label`) | Valor Predeterminado en Autollenado |
|---|----------------|--------------------|--------------------------------------|
| 160 | `habitus` | Habitus exterior (edad aparente, marcha, actitud, cooperador, orientación ×3, Glasgow, estado general) | `"Edad aparente igual a cronológica, marcha normal, actitud libre, cooperador, orientado en tiempo, persona y espacio. Estado general bueno."` |
| 161 | `ef_piel` | Piel y anexos | `"Sin alteraciones"` |
| 162 | `ef_cabeza` | Cabeza y cuello | `"Sin alteraciones"` |
| 163 | `ef_torax` | Tórax / Pulmones | `"Sin alteraciones"` |
| 164 | `ef_cv` | Cardiovascular | `"Sin alteraciones"` |
| 165 | `ef_abd` | Abdomen | `"Sin alteraciones"` |
| 166 | `ef_gen` | Genitales | `"Sin alteraciones"` |
| 167 | `ef_ext` | Extremidades | `"Sin alteraciones"` |
| 168 | `ef_neuro` | Neurológico | `"Sin alteraciones"` |
| 169 | `ef_columna` | Columna / Músculo-esquelético | `"Sin alteraciones"` |

---

### Sección 10: RESULTADOS DE ESTUDIOS DE LABORATORIO, GABINETE Y OTROS
*Clase de encabezado*: `.sec` ("10. RESULTADOS DE ESTUDIOS DE LABORATORIO, GABINETE Y OTROS")  
*Subtítulo*: `.sub` ("Incluir estudios previos y actuales (fechas y hallazgos relevantes)")  
*Contenedor*: `.grid > .field.full`

| # | Clave (`name`) | Etiqueta (`label`) | Tipo | Filas | Autollenado Negativo |
|---|----------------|--------------------|------|-------|----------------------|
| 170 | `estudios` | Estudios | textarea | 1 | `"Ninguno por el momento"` |

---

### Sección 11: DIAGNÓSTICOS O PROBLEMAS CLÍNICOS
*Clase de encabezado*: `.sec` ("11. DIAGNÓSTICOS O PROBLEMAS CLÍNICOS")  
*Contenedor*: `.grid > .field.full`

- **Herramienta interactiva superior** (`.no-print-dx`):
  - Buscador inteligente (`#cie_search`) con búsqueda incremental en español.
  - Lista de coincidencias (`#cie_lista`, `size=8`) ordenada por frecuencia de uso del médico (con estrellita `⭐`).
  - Botones de acción ("＋ Agregar seleccionado", "Actualizar catálogo ES").
  - Contenedor de etiquetas (`#cie_tags`): muestra píldoras interactivas con botón para remover (`×`).
- **Campo de captura clínica**:
  | # | Clave (`name`) | Etiqueta (`label`) | Tipo | Placeholder / Comportamiento | Autollenado |
  |---|----------------|--------------------|------|------------------------------|-------------|
  | 171 | `dx` | Diagnóstico(s) seleccionados | textarea (`#dx_textarea`) | "Se llenan al agregar de la lista (también puedes escribir libremente)" | `"Pendiente de integrar"` (solo si vacío) |

---

### Sección 12: PRONÓSTICO
*Clase de encabezado*: `.sec` ("12. PRONÓSTICO")  
*Contenedor*: `.prognostico-box`

| # | Clave (`name`) | Etiqueta (`label`) | Tipo / Valores | Comportamiento / Autollenado |
|---|----------------|--------------------|----------------|------------------------------|
| 172 | `pronostico` | Pronóstico | radio buttons: `"Bueno"`, `"Regular"`, `"Malo"`, `"Reservado"`, `"Grave"`, `"Otro"` | Autoselecciona `"Bueno"` si ningún radiobutton está marcado |
| 173 | `pronostico_fund` | Fundamento del pronóstico | text (placeholder="Fundamento del pronóstico") | Autollena con `"Según hallazgos clínicos actuales"` |

---

### Sección 13: PLAN DE MANEJO E INDICACIÓN TERAPÉUTICA
*Clase de encabezado*: `.sec` ("13. PLAN DE MANEJO E INDICACIÓN TERAPÉUTICA")  
*Subtítulo*: `.sub` ("Farmacológico + no farmacológico + interconsultas + estudios + recomendaciones + cita de control")  
*Contenedor*: `.grid > .field.full`

| # | Clave (`name`) | Etiqueta (`label`) | Tipo | Filas | Autollenado Negativo |
|---|----------------|--------------------|------|-------|----------------------|
| 174 | `plan` | Plan de manejo | textarea | 1 | `"Medidas generales, vigilancia y revaloración"` (solo si vacío) |

---

### Sección 14: MÉDICO TRATANTE Y ESTABLECIMIENTO
*Clase de encabezado*: `.sec` ("14. MÉDICO TRATANTE")  
*Contenedor*: `.firma-box` (`display: grid; grid-template-columns: 1fr 1fr; gap: 12px; border: 1px solid var(--blue); padding: 12px; background: #EDF3F9;`)

#### Columna 1: DATOS DEL MÉDICO
| # | Clave (`name`) | Etiqueta (`label`) | Tipo | Placeholder / Valor por Defecto |
|---|----------------|--------------------|------|-----------------------------------|
| 175 | `med_firmante_id` | Médico / Médica que firma | select | Selector de catálogo de médicos firmantes |
| 176 | `med_nombre` | Nombre completo | text | "Dr. / Dra. (médico en sesión)" |
| 177 | `med_cedula` | Cédula profesional | text | "Cédula del firmante" |
| 178 | `med_universidad` | Universidad de egreso (opcional) | text | "Ej. UABC, UNAM…" |
| 179 | `med_caracter` | Carácter | text | defaultValue="Médico General" |
| 180 | `med_firma` | Firma | text | "________________________" |

#### Columna 2: DATOS DEL ESTABLECIMIENTO
| # | Clave (`name`) | Etiqueta (`label`) | Tipo | Valor / Placeholder |
|---|----------------|--------------------|------|---------------------|
| 181 | `med_fecha` | Fecha y hora de elaboración | datetime-local | Timestamp de firma / consulta |
| 182 | `med_estab` | Establecimiento / Consultorio | text | "Hospital Médica de la Ciudad" |
| 183 | `med_dom` | Domicilio del establecimiento | text | "Av. Fco. I. Madero 714, Primera, 21100 Mexicali, B.C." |
| 184 | `med_sello` | Sello (si aplica) | text | "(espacio para sello)" |

---

## 5. Especificación del Autollenado Negativo

La función autorizada `rellenarVacios(silent)` en AcheSwift opera bajo los siguientes principios inviolables:

1. **Principio de No Sobrescritura**:
   ```javascript
   const setIfEmpty = (name, value) => {
     const els = document.querySelectorAll('[name="' + name + '"]');
     els.forEach(el => {
       if (el.type === 'checkbox' || el.type === 'radio') return;
       if (el.value != null && String(el.value).trim() !== '') return;
       el.value = value;
     });
   };
   ```
   Si un campo ya contiene cualquier carácter introducido por el médico, se mantiene intacto.

2. **Diferenciación Terminológica por Especialidad**:
   - En **Heredofamiliares** se utiliza la abreviatura médica `"NEG"`.
   - En **Personales Patológicos** se utiliza la tercera persona del singular `"Niega"`.
   - En **Aparatos y Sistemas** se utiliza el participio formal en mayúsculas `"NEGADO"`.
   - En **Exploración Física** se emplea la frase clínica normativa `"Sin alteraciones"`.
   - En **Habitus Exterior** se emplea el párrafo completo estándar:  
     `"Edad aparente igual a cronológica, marcha normal, actitud libre, cooperador, orientado en tiempo, persona y espacio. Estado general bueno."`

3. **Exclusiones de Autollenado**:
   - Campos de póliza, siniestro, reporte o inciso (`n_siniestro`, `n_poliza`, `n_reporte`, `n_inciso`) **NUNCA** se rellenan automáticamente.
   - Datos biográficos directos (nombres, teléfonos, correos) **NUNCA** se rellenan automáticamente.

---

## 6. Especificación de UI, Estilos CSS, Layout y Tipografía

### Variables CSS Oficiales de AcheSwift
```css
:root {
  --blue: #1F4E79;      /* Azul marino institucional: bordes principales, encabezados .sec */
  --blue2: #2E75B6;     /* Azul medio: subtítulos .sub */
  --light: #D6E3F0;     /* Azul hielo pastel: etiquetas de campos label */
  --yellow: #F3F8FC;    /* Fondo suave de cajas de detalle de sistemas y opciones */
  --orange: #EAF2FA;    /* Fondo auxiliar de avisos */
  --text: #0f172a;      /* Texto oscuro estándar (Slate 900) */
  --muted: #475569;     /* Texto secundario (Slate 600) */
  --surface: #ffffff;   /* Fondo blanco puro de la hoja clínica */
  --bg: #f1f5f9;        /* Fondo grisáceo del canvas/escritorio circundante */
  --focus: #ffbf47;     /* Color dorado accesible para foco del teclado */
  --radius: 8px;
  --shadow: 0 4px 20px rgba(15, 40, 70, .08);
}
```

### Tipografía y Dimensiones
- **Familia Tipográfica**: `'Inter', system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;`
- **Tamaño Base en Pantalla**: `13px` para el cuerpo general, `12.5px` para inputs y textareas.
- **Tamaño Base en Impresión**: `9.5pt` a `10pt` para texto clínico; `7pt` a `8pt` para etiquetas en mayúsculas.
- **Interlineado**: `1.35` a `1.45`.

### Sistema de Cuadrícula (CSS Grid)
- `.grid`: `display: grid; gap: 0; border: 1px solid var(--blue); border-top: none;`
- `.g2`: `grid-template-columns: 1fr 1fr;`
- `.g3`: `grid-template-columns: 1fr 1fr 1fr;`
- `.g4`: `grid-template-columns: 1fr 1fr 1fr 1fr;`
- `.g6`: `grid-template-columns: repeat(6, 1fr);`
- `.g8`: `grid-template-columns: repeat(8, 1fr);`
- `.field`: `display: flex; flex-direction: column; border-right: 1px solid #bcd; border-bottom: 1px solid #bcd; min-height: 0;`
- `.field:last-child`: `border-right: none;`
- `.field.full`: `grid-column: 1 / -1; border-right: none;`
- `.field label`: `background: var(--light); font-weight: 700; font-size: 9px; padding: 2px 5px; color: #1a3a5c; text-transform: uppercase; letter-spacing: .2px; line-height: 1.2; border-bottom: 1px solid #c5d4e3;`
- `.field input, .field textarea, .field select`: `border: none; background: #ffffff; padding: 3px 6px; font-size: 12.5px; font-family: inherit; width: 100%; outline: none; resize: none; line-height: 1.35;`

### Fila de Aparatos y Sistemas (`.row-sys`)
```css
.row-sys { 
  display: grid; 
  grid-template-columns: 160px 1fr; 
  border: 1px solid var(--blue); 
  border-top: none; 
}
.row-sys .lab { 
  background: var(--light); 
  font-weight: 700; 
  font-size: 10px; 
  padding: 4px 6px; 
  display: flex; 
  align-items: center; 
  border-right: 1px solid #bcd; 
}
.row-sys .cont { 
  background: var(--yellow); 
  padding: 3px 6px; 
}
.row-sys .cont textarea { 
  width: 100%; 
  border: none; 
  background: transparent; 
  font-size: 12px; 
  min-height: 22px; 
  font-family: inherit; 
  overflow-y: hidden; 
  resize: none; 
}
```

### Formato de Impresión (`@media print`)
```css
@page {
  size: letter portrait;
  margin: 10mm 12mm 12mm 12mm;
}
@media print {
  .no-print, .toolbar, .prefill-hint, #cie_search, #cie_lista, button:not(.keep-print) {
    display: none !important;
  }
  .sec, .sub, .row-sys, .firma-box, .prognostico-box {
    break-inside: avoid !important;
    page-break-inside: avoid !important;
  }
  .field textarea, #print-area textarea, .doc-panel textarea {
    height: auto !important;
    max-height: none !important;
    overflow: visible !important;
    white-space: pre-wrap !important;
    resize: none !important;
  }
}
```

---

## 7. Modelos de Datos, Interfaces TypeScript y JSON

### Estructura TypeScript de Datos de Historia Clínica (`AcheSwiftHistoriaClinicaData`)
```typescript
export interface AcheSwiftHistoriaClinicaData {
  // Identificación
  apellido_paterno: string;
  apellido_materno: string;
  nombres: string;
  nombre?: string;
  expediente: 'consulta_privada' | 'particular' | 'qualitas' | 'chubb' | string;
  fecha_hc: string;
  fnac: string;
  edad: string;
  curp: string;
  alergias_lista: string;
  genero: 'Femenino' | 'Masculino' | 'Otro' | '';
  tel: string;
  direccion: string;
  correo: string;
  etnico: string;
  origen: string;
  ocupacion: string;
  ecivil: string;
  religion: string;
  escolaridad: string;
  hemotipo: string;
  fuente: string;
  servicio: string;

  // Aseguradoras (Siniestros / Pólizas)
  n_siniestro?: string;
  n_poliza?: string;
  n_reporte?: string;
  n_inciso?: string;
  fecha_ocurrido?: string;
  cinematica?: 'colision' | 'atropello' | 'volcadura' | 'caida' | 'robo' | 'otro' | '';
  plan_tipo?: 'medico' | 'hospitalario' | 'quirurgico' | '';
  tipo_padecimiento?: 'agudo' | 'cronico' | 'adquirido' | 'congenito' | '';
  referido?: string;
  cie10?: string;
  relacionado_otro?: 'si' | '' | boolean;

  // Motivo y Padecimiento
  motivo: string;
  padecimiento: string;

  // AHF
  ahf_dm: string;
  ahf_hta: string;
  ahf_cardio: string;
  ahf_tiroides: string;
  ahf_ca: string;
  ahf_nefro: string;
  ahf_mental: string;
  ahf_tb: string;
  ahf_asma: string;
  ahf_otros: string;

  // APNP
  apnp_higiene: string;
  apnp_alim: string;
  apnp_bano: string;
  apnp_dientes: string;
  apnp_ropa: string;
  apnp_vivienda: string;
  apnp_hab: string;
  apnp_zona: string;
  apnp_tabaco: string;
  apnp_alcohol: string;
  apnp_drogas: string;
  apnp_otros: string;

  // APP
  app_cirugias: string;
  app_hosp: string;
  app_dm: string;
  app_hta: string;
  app_tiroides: string;
  app_ca: string;
  app_alergias: string;
  app_trauma: string;
  app_transf: string;
  app_infec: string;
  app_meds: string;
  app_otros: string;

  // Gineco-Obstétricos
  go_menarca: string;
  go_ciclos: string;
  go_fum: string;
  go_ivsa: string;
  go_g: string;
  go_p: string;
  go_c: string;
  go_a: string;
  go_ect: string;
  go_parejas: string;
  go_mac: string;
  go_meno: string;
  go_pap: string;
  go_pap_res: string;
  go_emb: string;
  go_fpp: string;
  go_otros: string;

  // Interrogatorio por Aparatos y Sistemas (Banderas booleanas y detalles)
  dig_dolor: boolean; dig_naus: boolean; dig_vom: boolean; dig_diar: boolean;
  dig_estr: boolean; dig_agr: boolean; dig_dist: boolean; dig_mel: boolean;
  dig_hem: boolean; dig_det: string;

  resp_tos: boolean; resp_disn: boolean; resp_dolor: boolean;
  resp_exp: boolean; resp_hem: boolean; resp_sib: boolean; resp_det: string;

  cv_palp: boolean; cv_dolor: boolean; cv_disn: boolean;
  cv_edema: boolean; cv_sinc: boolean; cv_clau: boolean; cv_det: string;

  gu_disu: boolean; gu_pola: boolean; gu_hem: boolean; gu_sec: boolean;
  gu_inc: boolean; gu_lumb: boolean; gu_disp: boolean; gu_det: string;

  sn_cef: boolean; sn_mar: boolean; sn_ver: boolean; sn_conv: boolean;
  sn_par: boolean; sn_deb: boolean; sn_vis: boolean; sn_det: string;

  me_mia: boolean; me_art: boolean; me_rig: boolean; me_lim: boolean;
  me_con: boolean; me_dol: boolean; me_det: string;

  en_poliu: boolean; en_polid: boolean; en_polif: boolean;
  en_peso: boolean; en_temp: boolean; en_det: string;

  piel_pru: boolean; piel_eru: boolean; piel_ulc: boolean;
  piel_col: boolean; piel_cab: boolean; piel_det: string;

  hem_sang: boolean; hem_equ: boolean; hem_pet: boolean;
  hem_ade: boolean; hem_det: string;

  // Exploración Física - Somatometría
  peso: string;
  talla: string;
  imc: string;
  pa: string;
  fc: string;
  fr: string;
  temp: string;
  sato2: string;

  // Exploración Física Regional
  habitus: string;
  ef_piel: string;
  ef_cabeza: string;
  ef_torax: string;
  ef_cv: string;
  ef_abd: string;
  ef_gen: string;
  ef_ext: string;
  ef_neuro: string;
  ef_columna: string;

  // Estudios, Diagnósticos, Pronóstico y Plan
  estudios: string;
  dx: string;
  pronostico: 'Bueno' | 'Regular' | 'Malo' | 'Reservado' | 'Grave' | 'Otro';
  pronostico_fund: string;
  plan: string;

  // Médico y Establecimiento
  med_firmante_id?: string;
  med_nombre: string;
  med_cedula: string;
  med_universidad?: string;
  med_caracter: string;
  med_firma: string;
  med_fecha: string;
  med_estab: string;
  med_dom: string;
  med_sello: string;

  _doc_tipo?: 'historia_clinica';
}
```

### Estructura de Registro Almacenable en Firestore / Backup
```json
{
  "id": 1785649235626,
  "fecha": "2026-08-01",
  "nombre": "García García Efrén",
  "edad": "65 años",
  "genero": "Masculino",
  "aseguradora": "Particular",
  "dx": "W19 Caída no especificada",
  "tipo": "HC",
  "patientKey": "garcía garcía efrén",
  "data": {
    "apellido_paterno": "García",
    "apellido_materno": "García",
    "nombres": "Efrén",
    "fecha_hc": "2026-08-01",
    "edad": "65 años",
    "genero": "Masculino",
    "motivo": "Lumbalgia",
    "padecimiento": "Acude masculino tras caída...",
    "ahf_dm": "NEG",
    "ahf_hta": "NEG",
    "app_dm": "Niega",
    "app_hta": "Niega",
    "apnp_higiene": "Adecuada",
    "dig_det": "NEGADO",
    "peso": "83",
    "talla": "163",
    "imc": "31.2",
    "pa": "160/68",
    "fc": "79",
    "fr": "16",
    "temp": "36.5",
    "sato2": "99",
    "habitus": "Edad aparente igual a cronológica...",
    "ef_piel": "Sin alteraciones",
    "dx": "W19 Caída no especificada",
    "pronostico": "Bueno",
    "pronostico_fund": "Sin datos clínicos de trauma o secuelas.",
    "plan": "Medidas generales, vigilancia...",
    "med_nombre": "Dr. José Fabián Salcedo Farías",
    "med_cedula": "000000019-CP",
    "_doc_tipo": "historia_clinica"
  }
}
```

---

## 8. Recomendaciones para el Arquitecto e Implementador

1. **Reemplazo Directo de `AcheSwiftIframe.tsx`**:
   Crear el componente nativo de React `AcheSwiftHistoriaClinicaSheet.tsx` que renderice exactamente el árbol DOM de `doc_hc` descubierto en esta especificación, envuelto en `<LetterSheetCanvas id="print-area">`.
2. **Textareas**:
   Reutilizar o extender `SmartTextarea` para aplicar `field-sizing: content` e implementar el resize automático con `scrollHeight`.
3. **Botón de Autollenado Negativo**:
   Añadir un botón en la barra de herramientas o en la parte superior del lienzo con la etiqueta `"Autollenado Negativo"`, que ejecute la lógica de `rellenarVacios` respetando estrictamente los datos ya introducidos.
4. **Motor de Aseguradoras**:
   El objeto devuelto por `buildExportData()` constituye la base canónica para mapear campos de origen a cualquier formato de informe médico de aseguradora en Firebase (R3).
