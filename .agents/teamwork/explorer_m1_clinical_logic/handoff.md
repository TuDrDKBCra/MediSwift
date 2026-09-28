# Handoff Report: M1 Clinical Logic & State Explorer

**Date**: 2026-09-28T08:38:00Z  
**Role**: explorer_m1_clinical_logic  
**Handoff Type**: Hard (Investigation and specification completed)

---

## 1. Observation

1. **`src/types/nom004.ts` (Lines 65-222)**:  
   Contiene las interfaces estructuradas de subsecciones clínicas:
   - `SomatometriaInfo` (Líneas 65-71): `peso`, `talla`, `imc`, `cintura`, `perimetroCefalico`.
   - `AhfStructured` (Líneas 73-84): `dm`, `hta`, `cardio`, `tiroides`, `ca`, `nefro`, `mental`, `tb`, `asma`, `otros`.
   - `ApnpStructured` (Líneas 86-99): `higiene`, `alim`, `bano`, `dientes`, `ropa`, `vivienda`, `hab`, `zona`, `tabaco`, `alcohol`, `drogas`, `otros`.
   - `AppStructured` (Líneas 101-114): `cirugias`, `hosp`, `dm`, `hta`, `tiroides`, `ca`, `alergias`, `trauma`, `transf`, `infec`, `meds`, `otros`.
   - `AgoStructured` (Líneas 116-134): `menarca`, `ciclos`, `fum`, `ivsa`, `g`, `p`, `c`, `a`, `ect`, `parejas`, `mac`, `meno`, `pap`, `papRes`, `emb`, `fpp`, `otros`.
   - `IpasStructured` (Líneas 136-146): 9 cadenas de detalle (`digestivo`, `respiratorio`, `cardiovascular`, `genitourinario`, `nervioso`, `musculoEsqueletico`, `endocrino`, `piel`, `hematoLinfatico`).
   - `EfStructured` (Líneas 148-159): `habitus`, `piel`, `cabeza`, `torax`, `cardiovascular`, `abdomen`, `genitales`, `extremidades`, `neurologico`, `columna`.
   - `SiniestroAseguradoraInfo` (Líneas 161-174): 12 campos de aseguradora y cinemática.
   - `DemograficosExtra` (Líneas 176-193): 16 campos sociodemográficos.
   - `NotaMedicaNom004` (Líneas 195-222): Integra las 11 macro-cadenas NOM-004 más todas las subestructuras anteriores y `acheSwiftData?: Record<string, any>`.

2. **`src/types/nom004.ts` (Líneas 267-290)**:  
   La función existente `autorellenarNegados`:
   ```typescript
   export function autorellenarNegados(nota: NotaMedicaNom004): NotaMedicaNom004 {
     const updated = { ...nota };
     if (!fieldText(updated.antecedentesHeredofamiliares)) {
       updated.antecedentesHeredofamiliares = 'Heredofamiliares interrogados y negados...';
     }
     ...
   }
   ```
   Solo rellena 5 cadenas consolidadas (`antecedentesHeredofamiliares`, `antecedentesPersonalesNoPatologicos`, `antecedentesPersonalesPatologicos`, `alergias`, `interrogatorioAparatosSistemas`). **No puebla los campos discretos** (`ahfStructured`, `apnpStructured`, `appStructured`, `agoStructured`, `efStructured`, `estudiosAuxiliares`, `pronostico`, etc.).

3. **`src/components/clinical/AcheSwiftHistoriaClinicaSheet.tsx` (Líneas 1-199)**:  
   Actualmente es un componente mínimo de 199 líneas que solo renderiza 13 campos genéricos y bloques básicos de texto. No cuenta con las 14 secciones ni los 184 campos descubiertos en `spec_miner_ache_swift/analysis.md`.

4. **`src/components/clinical/HistoriaClinicaSuite.tsx` (Líneas 1851-1875)**:  
   Cuando `activeTemplateDef` es nulo (`activeDocumentId === 'hc'`), actualmente renderiza `<AcheSwiftIframe>` dentro de un contenedor en lugar del componente nativo de React `AcheSwiftHistoriaClinicaSheet`.

5. **`src/services/clinicalEngine/somatometry.ts` (Líneas 4-43)**:  
   Ya implementa `SomatometryEngine.calculateImc(pesoKg, tallaCm)` interpretando metros vs centímetros (`talla > 3 ? talla / 100 : talla`) y clasificando en 6 rangos OMS. Además, `calculatePam` evalúa PAM y alertas de hipertensión o hipotensión.

---

## 2. Logic Chain

1. De la Observación 1, la totalidad de los 184 campos del formulario de AcheSwift tiene cabida directa y natural dentro de `NotaMedicaNom004` y sus subinterfaces (`ahfStructured`, `apnpStructured`, `appStructured`, `agoStructured`, `ipasStructured`, `efStructured`, `somatometria`, `siniestro`, `demograficos`, y `acheSwiftData` para las 54 casillas de verificación de IPAS).
2. De la Observación 2, la función `autorellenarNegados` actual no es suficiente para los requerimientos de la reconstrucción nativa (R2), ya que deja vacíos los 184 campos discretos de la hoja de papel blanca. Por tanto, se diseñó la especificación formal de `autorellenarNegadosAcheSwift` que evalúa exhaustivamente `val == null || String(val).trim() === ''` antes de asignar los valores por defecto normalizados ("NEG", "Niega", "Adecuada", "NEGADO", "Sin alteraciones", "0", "N/A"), garantizando que los datos existentes nunca sean sobrescritos.
3. De la Observación 3 y 4, para eliminar el iframe sin regresiones, `AcheSwiftHistoriaClinicaSheet.tsx` debe ser implementado desde cero respetando la cuadrícula CSS canónica (`.as-doc`, `.as-sec`, `.as-grid.as-g3`, `.as-row-sys`, etc.), y debe recibir la prop `onChangeNota: (updater: (prev: NotaMedicaNom004) => NotaMedicaNom004) => void` para enlazar bidireccionalmente los 184 campos con el estado de `HistoriaClinicaSuite.tsx`.
4. De la Observación 1 y las especificaciones de AcheSwift, los pacientes de sexo masculino (`patient.sexo === 'M'`) deben bloquear la Sección 7 con `readOnly`, mostrar el badge `"No aplica · paciente masculino"` y fijar el valor de los 17 campos a `"No aplica"`.
5. De la Observación 5, el motor de somatometría `SomatometryEngine` ya resuelve la conversión de metros a centímetros para el IMC y el cálculo de la PAM. La lógica de UI debe integrar `formatBloodPressureInput` para permitir la captura rápida sin necesidad de escribir la barra diagonal (`12080` → `120/80`).

---

## 3. Caveats

- Los 54 checkboxes de la Sección 8 (IPAS) representan síntomas cardinales booleanos. Se acordó mapearlos en `nota.acheSwiftData[key]` para no alterar contratos existentes de `IpasStructured` en otros módulos o bien extender `IpasStructured` con una propiedad `flags?: Record<string, boolean>`.
- Los datos de filiación del médico y del establecimiento (Campos 175-184) se alimentan prioritariamente del `profile` del usuario autenticado y de las constantes institucionales de `hospitalBranding.ts`. Si el médico modifica manualmente estos campos en pantalla, se conservan en `nota.acheSwiftData` para evitar mutar el perfil global del usuario.
- No se encontraron otras áreas no investigadas.

---

## 4. Conclusion

La especificación técnica de lógica clínica, vinculación de 184 campos, autollenado negativo no destructivo, reglas de género dinámicas y somatometría está 100% completada y documentada en `analysis.md`.
El equipo de implementación cuenta con las firmas exactas de TypeScript, los algoritmos de validación y el mapeo campo por campo para construir el componente `AcheSwiftHistoriaClinicaSheet.tsx` e integrarlo en `HistoriaClinicaSuite.tsx`.

---

## 5. Verification Method

Para verificar independientemente la validez y consistencia técnica de esta especificación:
1. **Inspección de Interfaces y Tipos**:  
   Verificar que `src/types/nom004.ts` compile limpiamente con las interfaces `AhfStructured`, `ApnpStructured`, `AppStructured`, `AgoStructured`, `IpasStructured`, `EfStructured`, `SomatometriaInfo`, `SiniestroAseguradoraInfo` y `DemograficosExtra`.
2. **Validación del Algoritmo de Autollenado**:  
   Comprobar en pruebas unitarias o manuales que al ejecutar `autorellenarNegadosAcheSwift(nota, patient)` sobre una nota parcialmente llena (ej. `ahfStructured.dm = 'Madre con DM2'`), el campo `ahfStructured.dm` conserve `'Madre con DM2'`, mientras que los campos vacíos adopten `'NEG'`.
3. **Validación de la Regla de Género**:  
   Verificar que cuando `patient.sexo === 'M'`, todos los campos de `agoStructured` adopten `'No aplica'` y el componente aplique `readOnly={true}`.
4. **Verificación de Compilación del Proyecto**:  
   Ejecutar `npx tsc -b` y `npm run build` en el repositorio para asegurar 0 errores de tipado o empaquetado.
