# Hito 2 — Motor dinámico de mapeo de aseguradoras

Fecha: 2026-09-28  
Proyecto: MediSwift (Médica de la Ciudad)  
Stack: React + TypeScript + Vite + Tailwind + Firebase/Firestore

## Objetivo

Un administrador o médico puede crear formatos de informe para aseguradoras **desde la interfaz**, mapear cada recuadro a un campo de la Historia Clínica nativa (184 claves de `AcheSwiftHistoriaClinicaData`) y ver el informe autollenado en vivo junto a la HC.

## Decisiones cerradas

- Colección Firestore: `insurance_templates` (un documento por formato).
- Cada plantilla tiene `kind`: `'sheet'` (hoja hospitalaria con `LetterSheetCanvas`) o `'pdf'` (PDF oficial de la aseguradora). El admin elige al crear.
- Quálitas/CHUBB **no se rompen**: se siembran como `kind: 'pdf'` con sus plantillas actuales.
- El mapeo usa las **184 claves nativas** (`dx`, `padecimiento`, `ahf_dm`, …) más un grupo pequeño `ficha` (folio HIS, hospital, médico de sesión).
- **No se renombran** `historiaClinicaNom004` ni `NotaMedicaNom004`.
- Editor de mapeo: componente **nuevo** (`InsuranceMappingEditor`). `FormatoEditorModal` sigue siendo para solicitudes/notas clínicas.
- `clinicalTemplates.ts` **no** es la fuente de informes de seguros.
- UI admin: Tailwind HIS. Documentos-papel: `LetterSheetCanvas` + clases `.as-doc`, `.as-header`, `.as-sec`, `.as-grid`, `.as-field`, `.as-val`.
- Sugerencias: función pura local (normalizar + includes/tokens/Levenshtein). Sin llamada a IA.
- Lectura: personal activo. Escritura: `administradora` / `director`.
- Compilación: `npx tsc -b` debe pasar.

## Modelo

```
insurance_templates/{id}
  id, name, insurerKey, kind: 'sheet' | 'pdf'
  fields: [{ id, label, mappedHcField, defaultValue?, multiline? }]
  pdfUrl?, pdfStoragePath?          // solo kind === 'pdf'
  createdAt, updatedAt, createdBy?
```

Catálogo de mapeo: `src/constants/hcFieldCatalog.ts` (etiquetas idénticas a las 14 secciones de la HC nativa).

Resolución de valor: `patient.acheSwift.data[key]` → si vacío, puentes a `historiaClinicaNom004` / ficha del paciente → si vacío, `defaultValue`.

## Piezas

| Pieza | Archivo |
|---|---|
| Tipos | `src/types/insuranceTemplate.ts` |
| Catálogo 184 + ficha | `src/constants/hcFieldCatalog.ts` |
| Sugerencias | `src/utils/hcFieldSuggest.ts` |
| Resolver de valor | `src/utils/resolveMappedHcValue.ts` |
| CRUD + semilla | `src/services/insuranceTemplatesService.ts` |
| Hook `onSnapshot` | `src/hooks/useInsuranceTemplates.ts` |
| Admin lista/CRUD | `src/components/insurance/InsuranceTemplateAdminView.tsx` |
| Tabla campo ↔ HC | `src/components/insurance/InsuranceMappingEditor.tsx` |
| Papel del informe | `src/components/insurance/InsuranceSheetDocument.tsx` |
| Visor partido | evoluciona `SplitInsuranceLiveViewer.tsx` |
| Entrada admin | `AseguradorasAdminView.tsx` abre el editor nuevo |
| Reglas | `firestore.rules` → `match /insurance_templates/{id}` |

## Flujo

1. Admin crea plantilla (nombre, aseguradora, hoja o PDF).
2. Agrega campos; el sistema sugiere `mappedHcField` según la etiqueta.
3. El visor se suscribe a la colección, elige plantilla, inyecta valores vivos.
4. Si `kind === 'sheet'`: hoja AcheSwift. Si `'pdf'`: relleno del PDF.

## Fuera de alcance (Hito 2)

- No reemplazar el llenado 1:1 de AcroForm Quálitas/CHUBB con un motor PDF nuevo.
- No mezclar solicitudes de laboratorio/receta en `insurance_templates`.
- No cambiar claves Firestore de pacientes.

## Criterio de hecho

- CRUD de plantillas en Firestore.
- Dropdown de mapeo con los 184 campos agrupados.
- Sugerencia al agregar un campo.
- Visor partido lee Firestore y autollena.
- `npx tsc -b` exit 0.
