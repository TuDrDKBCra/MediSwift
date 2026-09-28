# Handoff Report — AcheSwift Historia Clínica Reference Specification

**De**: `spec_miner_ache_swift`  
**Para**: `orchestrator_2` / `architect` / `implementer`  
**Fecha**: 2026-09-28T08:27:00Z  
**Tipo**: Hard Handoff (Tarea completa)

---

## 1. Observation (Observaciones Directas)

1. **Estructura y Archivos Canónicos de AcheSwift**:
   - En `c:\Users\Jose\OneDrive\Desktop\ache-swift\ache_form_jsx.tsx` (líneas 6–524) y `ache_form.html` (líneas 6–524), el documento `#doc_hc` contiene exactamente 14 secciones numeradas que abarcan 184 campos individuales (text, date, select, textarea, checkbox, radio).
   - En `c:\Users\Jose\OneDrive\Desktop\ache-swift\index.html` (líneas 8962–9058), la función `rellenarVacios(silent)` define explícitamente el comportamiento y los textos negativos predeterminados para la funcionalidad de Autollenado Negativo:
     - Heredofamiliares: `['ahf_dm','ahf_hta','ahf_cardio','ahf_ca','ahf_tiroides','ahf_asma','ahf_tb','ahf_nefro','ahf_mental','ahf_otros'].forEach(n => setIfEmpty(n, 'NEG'));` (líneas 8973–8974).
     - APP: `['app_dm','app_hta','app_tiroides','app_alergias','app_cirugias','app_transf','app_trauma','app_hosp','app_infec','app_ca','app_meds','app_otros'].forEach(n => setIfEmpty(n, 'Niega'));` (líneas 8977–8978).
     - APNP: `apnp_alim`, `apnp_vivienda`, `apnp_higiene`, `apnp_dientes`, `apnp_ropa` = `'Adecuada'`; `apnp_bano` = `'Diario'`; `apnp_hab` = `'Buenos'`; `apnp_zona` = `'Urbana'`; `apnp_tabaco`, `apnp_alcohol`, `apnp_drogas` = `'Niega'`; `apnp_otros` = `'NEG'` (líneas 8981–8992).
     - Aparatos y Sistemas (detalle): `['dig_det','resp_det','cv_det','gu_det','sn_det','me_det','en_det','piel_det','hem_det'].forEach(n => setIfEmpty(n, 'NEGADO'));` (líneas 8995–8996).
     - Exploración física: `habitus` = `'Edad aparente igual a cronológica, marcha normal, actitud libre, cooperador, orientado en tiempo, persona y espacio. Estado general bueno.'`; `['ef_piel','ef_cabeza','ef_torax','ef_cv','ef_abd','ef_gen','ef_ext','ef_neuro','ef_columna'].forEach(n => setIfEmpty(n, 'Sin alteraciones'));` (líneas 8999–9001).
     - Estudios: `'Ninguno por el momento'` (línea 9004).
     - Pronóstico: `'Según hallazgos clínicos actuales'` y radiobutton default `'Bueno'` (líneas 9030, 9051–9052).
     - Dx y Plan: `'Pendiente de integrar'` y `'Medidas generales, vigilancia y revaloración'` solo si vacíos (líneas 9045–9046).
   - En `index.html` (líneas 8889–8947), `aplicarReglasGeneroGO` y `GO_FIELD_NAMES` controlan el bloqueo de los 17 campos gineco-obstétricos con el valor `'No aplica'` (`readOnly = true`, `data-go-locked = "1"`) cuando el paciente es de sexo masculino.
   - En `index.html` (líneas 11095–11142), la función `calcularIMC` extrae `peso` y `talla`, detecta si la talla fue capturada en metros (`tallaCm < 3`), la convierte a centímetros y calcula el IMC fijándolo en solo lectura con 1 decimal.
   - En `index.html` (líneas 10106–10140), `formatBloodPressureInput` y `evaluarSignoVital` validan y auto-formatean la presión arterial con barras (`120/80`) detectando valores hipertensivos o hipotensivos.
   - En `index.html` (líneas 13887–13926), `autoGrowTextarea` ajusta dinámicamente la altura (`Math.max(28, el.scrollHeight + 2) + 'px'`) eliminando barras de scroll internas, y `expandAllTextareasForPrint` asegura la expansión completa antes de la impresión.
   - En `recovered-hc-backup.json`, se verificó la estructura real JSON que almacena una Historia Clínica completa en producción (`data` con 184 campos mapeados).
   - En `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\components\clinical\AcheSwiftHistoriaClinicaSheet.tsx`, la versión actual es un componente simplificado de 199 líneas que no contiene la granularidad real de AcheSwift (solo agrupaba notas globales), justificando la reconstrucción total solicitada en `ORIGINAL_REQUEST.md`.

---

## 2. Logic Chain (Cadena Lógica)

1. De la comparación entre `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\components\clinical\AcheSwiftHistoriaClinicaSheet.tsx` (199 líneas) y el código de referencia en `ache_form_jsx.tsx` (531 líneas con 184 campos) se deduce que el componente nativo actual en MediSwift es un boceto preliminar que no cumple con el nivel de detalle clínico ni con el mandato de fidelidad visual de AcheSwift.
2. De la inspección de `ache_style.css` y las secciones CSS de `index.html` (líneas 2158–2290 y 3650–3850), se extrajo la paleta de colores (`--blue: #1F4E79`, `--blue2: #2E75B6`, `--light: #D6E3F0`, `--yellow: #F3F8FC`), las rejillas `.g2`, `.g3`, `.g4`, `.g8` y la disposición de las etiquetas (`label` con fondo celeste e inputs sin bordes internos).
3. Del análisis de `rellenarVacios` y `aplicarReglasGeneroGO`, se determinó que el botón de "Autollenado Negativo" requerido en R2 debe implementar la misma lógica no-destructiva (`if (val.trim() !== '') return`), asegurando coherencia terminológica según el apartado clínico y adaptándose al sexo del paciente.
4. Del análisis de `autoGrowTextarea` en `index.html:13887`, se infiere que los cuadros de texto auto-expandibles de R2 deben implementar un recálculo de altura basado en `scrollHeight` y la propiedad CSS moderna `field-sizing: content`, previniendo barras de scroll dobles.
5. Del análisis de `buildExportData()` en `index.html:9465`, se identificó la matriz de origen estructurada (`paciente`, `medico`, `clinica`, `aseguradora`) requerida para alimentar el Motor de Mapeo Dinámico para Aseguradoras (R3).

---

## 3. Caveats (Advertencias y Limitaciones)

- **CIE-10/11 en React**: El catálogo CIE-10 completo original (`cie10-catalog-es.json`) pesa ~740 KB. En la implementación React se recomienda mantenerlo en un chunk asíncrono o servicio memoizado para no penalizar el bundle inicial.
- **Autollenado Negativo**: El autollenado nunca debe afectar los campos de aseguradora (`n_siniestro`, `n_poliza`, etc.) ni los datos de filiación del paciente.
- No se detectaron otras discrepancias ni dependencias no documentadas.

---

## 4. Conclusion (Conclusión)

La especificación técnica de la Historia Clínica de AcheSwift ha sido extraída en su totalidad y registrada de forma exhaustiva en `analysis.md`. Contiene:
1. El inventario detallado de las 14 secciones y 184 campos con sus etiquetas, tipos, placeholders y nombres canónicos.
2. La tabla de valores negativos por defecto para la función de autollenado.
3. Las reglas de género (bloqueo GO masculino con "No aplica").
4. El cálculo de IMC, edad y formateo de PA.
5. Los estilos CSS nativos (`.as-doc`, `.as-header`, `.as-sec`, `.as-grid`, `.as-field`, `.row-sys`) y el comportamiento de auto-expansión de textareas para su implementación 100% nativa en React dentro de `LetterSheetCanvas`.
6. La estructura de datos y el modelo de exportación para el motor de aseguradoras.

El camino queda despejado para que el Arquitecto diseñe el contrato de componentes y los Desarrolladores procedan a construir `AcheSwiftHistoriaClinicaSheet.tsx` eliminando el iframe.

---

## 5. Verification Method (Método de Verificación)

1. **Inspección de Archivos**:
   - Revisar `analysis.md` en el directorio de trabajo para constatar la correspondencia campo por campo con `c:\Users\Jose\OneDrive\Desktop\ache-swift\ache_form_jsx.tsx`.
   - Verificar la correspondencia de la tabla de autollenado con `c:\Users\Jose\OneDrive\Desktop\ache-swift\index.html` (líneas 8962–9058).
2. **Validación de Datos Reales**:
   - Comparar las claves de `analysis.md` con las propiedades dentro de `data` en `c:\Users\Jose\OneDrive\Desktop\ache-swift\recovered-hc-backup.json`.
3. **Condición de Invalidación**:
   - Este reporte se invalidaría si existiera alguna sección o campo en AcheSwift que no haya sido censado en `analysis.md`. Se verificó que todas las 14 secciones y 184 campos fueron catalogados exhaustivamente.
