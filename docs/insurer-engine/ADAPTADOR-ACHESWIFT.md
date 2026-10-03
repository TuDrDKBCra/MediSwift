# Adaptador AcheSwift ↔ núcleo del motor de aseguradoras

**Estado (Hito A): documentado, NO implementado.** El núcleo (`src/engine/insurance/`) es agnóstico
(sin React/Firebase) y ya sirve a los dos productos: cada producto aporta un *adaptador* que convierte sus
datos en un `CanonicalContext` plano (`Record<string,string>` con claves canónicas). El núcleo no sabe
de dónde vienen los datos.

| Producto | Repo | Adaptador |
|---|---|---|
| **MediSwift** | este repo | `src/insurance/mediswiftContext.ts` (**hecho**) |
| **AcheSwift** | `/workspace/ache-swift` (vanilla JS, `index.html`) + wrapper APK `/workspace/acheswift-apk` | pendiente (este documento = contrato) |

> En este hito **no se modificó** `/workspace/ache-swift` ni `/workspace/acheswift-apk` (solo lectura).

## Decisiones de Fabián (2 oct 2026)
- **Referencia de mapeo = la vista PDF en vivo** de MediSwift (`SplitInsuranceLiveViewer` + rellenadores). **Los mismos PDF** (`qualitas_informe.pdf`, `chubb_informe.pdf`) se usan en AcheSwift.
- **Plantillas compartidas** entre MediSwift y AcheSwift: **base compartida** (mismo proyecto Firestore/Storage: `insurers/**`). El paquete exportable queda como respaldo/intercambio offline. Consecuencias:
  - AcheSwift debe leer `insurers/{id}/formats/{fid}/versions/{n}` (solo la versión **publicada**) y respetar `enabled:false` por casilla.
  - El `firestore.rules`/`storage.rules` del proyecto compartido debe incluir los bloques de `docs/insurer-engine/*.draft`; AcheSwift (`/workspace/ache-swift/firestore.rules`) **no se modificó**.
  - La IA se usa desde cualquiera de los dos productos vía la misma Cloud Function (`IA-MAPEO.md`).

## Qué usa hoy AcheSwift
`fillQualitasPdf(data, pdfBytes)` y `fillChubbPdf(data, pdfBytes)` (`index.html`, ~l. 9738 y ~9807, con `pdf-lib` por CDN)
leen un objeto `data` con cuatro bloques. Claves encontradas en el código:

| Bloque | Claves usadas |
|---|---|
| `data.paciente` | `nombre`, `nombres`, `apellido_paterno`, `apellido_materno`, `edad`, `genero`/`sexo`, `direccion` |
| `data.clinica` | `fecha_hc`, `fecha_inicio`, `motivo`, `padecimiento`, `diagnosticos`/`dx`, `plan`, `estudios`, `app`, `apnp`, `go`, `perinatales` |
| `data.aseguradora` | `n_siniestro`, `n_poliza`, `cie10`, `cpt`, `fecha_ocurrido`, `fecha_emision`, `fecha_atencion`, `cinematica`, `tipo_padecimiento`, `plan_tipo`, `relacionado_otro`, `referido`, `causa_atencion`, `complicaciones`, `lugar_atencion` |
| `data.medico` | `nombre`, `cedula`, `especialidad`, `rfc`, `celular`, `telefono`, `email`, `lugar_emision` |

Claves nuevas del Hito A que AcheSwift debe alimentar si las tiene: `cpt`, incapacidad (`tipo`, `inicio`, `termino`, `terapias_inicio`), hospitalización (ingreso/egreso con hora) y `medico.rfc/celular`. Sin dato → vacío (el motor no inventa).

## Contrato: `adaptAcheSwiftToCanonical(data) → CanonicalContext`
Propuesta de correspondencia (claves canónicas definidas en `src/engine/insurance/canonical.ts`):

| AcheSwift | Clave canónica |
|---|---|
| `paciente.nombre` (o apellidos + nombres) | `nombreCompleto` (+ `apellidos`, `nombres`) |
| `paciente.edad` / `paciente.genero` | `edad` / `sexo` (+ marcas `sexoM`/`sexoF` según catálogo) |
| `paciente.direccion` | `residenciaPaciente` |
| `clinica.motivo` / `padecimiento` | `motivoConsulta` / `padecimientoActual` |
| `clinica.diagnosticos` + `aseguradora.cie10` | `diagnostico` / `cie10` |
| `clinica.plan` / `estudios` | `plan` / `estudios` |
| `clinica.app` / `apnp` / `go` / `perinatales` | `antecedentesPatologicosLinea` / `antecedentesNoPatologicosResumen` / `antecedentesGinecoObstetricosResumen` / `antecedentesPerinatales` |
| `aseguradora.n_siniestro` / `n_poliza` | `siniestro` / `poliza` |
| `aseguradora.fecha_ocurrido` / `fecha_emision` / `fecha_atencion` | `fechaOcurridoDia/Mes/Anio`, `fechaEmision…`, `fechaAtencion…` (usar `calendarDateParts`) |
| `aseguradora.cinematica` | `cinematica*` (marcas "X") |
| `aseguradora.tipo_padecimiento` | `tipoPadecimientoAgudo/Cronico/Congenito/Adquirido` |
| `aseguradora.plan_tipo` | `planMedico/…` |
| `aseguradora.relacionado_otro` / `referido` | `relacionadoOtroSi/No` / `referidoPor` |
| `medico.*` | `medicoNombre`, `medicoCedula`, `medicoEspecialidad`, `medicoRfc`, `medicoCelular`, `medicoTelefono`, `medicoEmail` |
| *(las 184 claves de la HC nativa)* | `hc.<clave>` (ver `canonical-hc.ts`) |

Reglas del adaptador: devolver `''` cuando no hay dato (el núcleo decide `keep|clear`), **nunca** inventar valores,
marcas con `MARK_ON='X'`. Los textos automáticos de la HC («Pendiente de integrar», «Bueno», «Ninguno por el momento»…) los descarta el núcleo (`isAutoText`) y, además, `stripAutoTexts` en el adaptador de MediSwift antes de armar las prosas; AcheSwift debe hacer lo mismo con su `data` antes de componer resúmenes.

## Cómo conectarlo (cuando se autorice tocar AcheSwift)
1. Empaquetar el núcleo para navegador sin dependencias: `npx esbuild src/engine/insurance/index.ts --bundle --format=iife --global-name=InsurerEngine` (o `scripts/build-ache-mirror.mjs`, ya existe un patrón de espejo). `pdf-lib` ya se carga en AcheSwift por CDN.
2. Escribir `adaptAcheSwiftToCanonical(data)` según la tabla.
3. Reemplazar el cuerpo de `fillQualitasPdf`/`fillChubbPdf` por `InsurerEngine.fillAcroForm(pdfBytes, BUILTIN_TEMPLATES[x].fields, ctx)`; AcheSwift conserva su flujo y su catálogo, pero lee el catálogo único (`INSURER_CATALOG`).
4. Plantillas: o bien **paquete exportable** (`exportTemplatePackage` → JSON con sha256) importado en AcheSwift (si los productos NO comparten base de datos), o lectura de las colecciones `insurers/**` (si la comparten). Decisión pendiente de Fabián/Jose (ver AVANCE-HITO-A.md, preguntas).
5. Prueba de paridad: mismo paciente ficticio en ambos productos → mismos campos llenos (patrón de `scripts/test-insurer-engine.mjs`).
