# Motor format-core (NOM-004 / NOM-024)

## Overview
El motor `format-core` es el núcleo clínico computacional compartido de MediSwift. Es una biblioteca pura (sin dependencias de DOM, React o Firebase) responsable de la integridad semántica, validación determinista, resolución de esquemas maestros y pipeline de captura para expedientes clínicos bajo las normas oficiales mexicanas NOM-004-SSA3-2012 y NOM-024-SSA3-2012.

## Interface
- **Tipos y Contratos (`types.ts`)**:
  - `MasterSchemaField`, `MasterSchema`, `FormatResolvedSchema`, `ExtensionOp`
  - `ClinicalDocumentRecord`, `ClinicalDocumentOverlay`, `FieldProvenance`
  - `BlockEditOverlay`, `IntercalatedNote`
- **Esquema Maestro (`masterSchemas.ts`)**:
  - `HISTORIA_CLINICA_MASTER_SCHEMA`: Esquema canónico inmutable de **184 campos clínicos**.
  - `CLINICAL_MASTER_SCHEMAS`: Catálogo de 10 formatos oficiales (`historia_clinica`, `nota_evolucion`, `sol_interconsulta`, `sol_lab`, `sol_imagen`, `nota_receta`, `nota_resumen`, `sol_consentimiento`, `hc_ped`, `hc_rn`).
  - `CLINICAL_MACROS`: Expansiones deterministas para hallazgos y exploraciones físicas (`.efnormal`, `.faringo`, `.abdomen`, `.neuro`, `.cardio`, `.control`, `.trauma`, `.alta`).
- **Validador y Resolución (`extensionValidator.ts`)**:
  - `validateExtension(base, ext)`: Ejecuta las reglas **R1 a R7** (prohíbe eliminar campos base, alterar tipos base, colisiones de IDs, etc.).
  - `resolveSchema(base, extensions)`: Resuelve y congela el esquema final computando el hash criptográfico SHA-256 (`resolvedSchemaHash`).
- **Pipeline de Ejecución (`runtimeEngine.ts`)**:
  - `applyChange(docState, fieldKey, value, src, options)`: Pipeline secuencial de 5 pasos:
    1. Normalización clínica (PA, cálculo automático de edad/IMC, regla de género masculino donde `go_* = 'No aplica'`).
    2. Guards de identidad y coherencia demográfica.
    3. Expansión determinista de macros en campos de texto.
    4. Autollenado negativo no destructivo.
    5. Resguardo incondicional de campos desconocidos en `orphanedValues`.

## Invariants
1. **Inmutabilidad Canónica de 184 Campos**: Ninguna extensión institucional puede renombrar, eliminar ni cambiar el tipo de los 184 campos madre de Historia Clínica.
2. **Cero Pérdida de Datos (`orphanedValues`)**: Todo campo presente en el payload que no pertenezca al esquema activo se preserva en `orphanedValues` para evitar pérdida de datos durante migraciones.
3. **Preservación de Género**: Si el sexo cambia a Masculino, los campos `go_*` se marcan como `'No aplica'` para impresión pero se preservan sus datos subyacentes sin borrarlos físicamente.
4. **Ventana de Gracia NOM-004 (30 Minutos)**: Vencidos 30 minutos (`30 * 60 * 1000`) desde `signedAt`, el documento entra en estado bloqueado inmutable y solo admite notas intercaladas / adendas.
5. **Pureza Funcional**: Ningún archivo dentro de `format-core/` puede importar React, `window`, `document`, Firebase SDK o librerías con efectos secundarios.

## Side Effects
- Es una capa puramente funcional y determinista en memoria.
- La persistencia transaccional y bitácora de auditoría son delegadas a `clinicalDocumentsService.ts`.

## Verification
- Run: `npx tsc -b`
