# R2: Barra de Herramientas de Edición Médica Contextual — Análisis Técnico y Especificación

**Fecha**: 2026-09-04  
**Investigador**: Specification Miner & Exploration Agent  
**Objetivo**: Especificar y diseñar la Barra de Herramientas de Edición Médica Contextual para el rediseño continuo de la Historia Clínica en MediSwift con paridad y ergonomía superior inspirada en Ache-Swift.

---

## 1. Contexto y Objetivos del Requerimiento

El requerimiento **R2** de `ORIGINAL_REQUEST.md` establece:
> **R2. Barra de Herramientas de Edición Médica Contextual**:  
> Implementar una barra de herramientas de redacción limpia y ágil (formato de texto: negrita, cursiva, viñetas/listas numéricas, títulos de sección, deshacer/rehacer) y botones de inserción rápida para elementos clínicos clave (atajo de signos vitales, buscador/selector de CIE-10, plantillas de exploración física normal y tabla de medicamentos recetados).  
> *Criterio de Aceptación*: La barra de herramientas contextual permite formatear texto e insertar bloques clínicos sin trabas ni saltos bruscos en el scroll.

---

## 2. Análisis Comparativo: Ache-Swift vs. MediSwift Actual

| Aspecto | Ache-Swift (`c:\Users\Jose\OneDrive\Desktop\ache-swift`) | MediSwift Actual (`MedicaCiudad/src`) | Solución Propuesta para MediSwift R2 |
|---|---|---|---|
| **Paradigma de Edición** | Campos `<textarea>` HTML con clases `.auto-grow` dentro de un formulario continuo `#print-area`. | `<textarea>` aislados con estilos de tarjetas rígidas dentro de `HistoriaClinicaSuite.tsx`. | **Hoja continua estilo documento médico (Google Docs/Notion)** con `<textarea>` auto-ajustables sin bordes duros integrados en un lienzo blanco central. |
| **Barra de Formato de Texto** | No tiene formateo de texto enriquecido por selección. Tenía un header toolbar legacy oculto (`body:not(.pdf-export) header.toolbar { display: none !important; }`) y botones de deshacer/rehacer en el rail lateral. | Tres botones aislados en el header: `[ B ]`, `[ • Lista ]`, `[ AA ]` que envuelven **todo** el valor del campo con `**...**` o `.toUpperCase()`, sin selección de rango. | **Barra Contextual Sticky** con manipulación exacta de rangos (`HTMLTextAreaElement.selectionStart / selectionEnd`): Negrita, Cursiva, Viñetas, Listas numeradas, Encabezados H2/H3. |
| **Deshacer / Rehacer (Undo / Redo)** | Sistema dual: `undoStack` y `redoStack` en memoria capturando snapshots JSON completos con debounce de 450 ms (`captureUndoSnap()` / `applyUndoSnap()`). | Solo deshacer nativo por campo del navegador; si se ejecuta un macro o acción de limpieza, se pierde el historial del documento. | **Pila de Deshacer/Rehacer multinivel**: Deshacer nativo por tecla + pila de instantáneas inmutables a nivel documento (`undoStack` de hasta 30 snapshots de `NotaMedicaNom004`). |
| **Atajo de Signos Vitales** | Los signos se capturan en inputs del formulario (`pa`, `fc`, `fr`, `temp`, `sat`) y se inyectan a texto plano en notas de evolución o interconsultas. | Los signos viven en `patient.signosVitales` y somatometría en `nota.somatometria`. | **Botón de Inserción Rápida**: Inserta en el campo activo un bloque formateado con los signos vitales actuales del paciente o una plantilla estándar de toma de signos si están vacíos. |
| **Buscador / Selector CIE-10** | Input `#cie_search` con `<select id="cie_lista">` embebido debajo de la sección de diagnósticos (línea 5558 `index.html`), con 11,000 códigos cargados en memoria. | Componente `Cie10Search.tsx` con catálogo indexado de 11,000 registros y chips rápidos (`EMERGENCY_FAST_CHIPS`), pero confinado físicamente en la sección 10. | **Acceso Rápido Global desde la Toolbar**: Botón `[ 🔍 CIE-10 ]` que abre un selector/popover flotante rápido en cualquier punto de la nota e inserta el código seleccionado en el cursor o en el bloque diagnóstico. |
| **Exploración Física Normal** | No tiene botón dedicado; depende de campos individuales prellenados manualmente o scripts externos. | No existe botón rápido de "Exploración Física Normal". Solo existe el botón global "Autorellenar NEG" que cubre antecedentes, dejando EF vacía. | **Botón 1-Click `[ 🩺 EF Normal ]`**: Inserta de inmediato la plantilla exhaustiva y médico-legalmente sólida de exploración física normal (Habitus, Cabeza/Cuello, Cardiopulmonar, Abdomen, Extremidades, Neurológico) en `exploracionFisica`. |
| **Tabla de Medicamentos / Receta** | Los medicamentos se redactan como texto libre en el textarea `plan` o en campos de texto aislados. | Existe `RecetaTab.tsx` independiente con `HIGH_FREQUENCY_RX_REGIMENS` y `ClinicalCommandCenter`, pero desconectado de la redacción fluida del Plan de Manejo. | **Botón `[ 💊 Receta / Fármacos ]`**: Menú desplegable que permite insertar esquemas frecuentes o una matriz tabular Markdown formateada en el plan, sincronizando bidireccionalmente con `patient.receta`. |

---

## 3. Catálogo de Características Descubiertas

### Features Discovered
| # | Categoría | Feature | Descripción | Entradas | Salidas | Comportamiento ante Error | Descubierto Vía |
|---|---|---|---|---|---|---|---|
| F01 | Formato Texto | Negrita (`Bold`) | Envuelve el texto seleccionado en `**texto**`. Si no hay selección, inserta `****` con el cursor al centro. Si ya está en negrita, quita el formato. | `selectionStart`, `selectionEnd`, texto del campo activo. | Texto actualizado con delimitadores markdown `**`, cursor preservado. | Si no hay campo activo, notifica o aplica al último campo enfocado (`lastFocusedField`). | `HistoriaClinicaSuite.tsx:281` + `ORIGINAL_REQUEST.md:62` |
| F02 | Formato Texto | Cursiva (`Italic`) | Envuelve el texto seleccionado en `*texto*` o lo desactiva si ya tiene cursiva. | Texto seleccionado en textarea activa. | Cadena con delimitadores `*`. | Si la selección está vacía, inserta `**` con cursor central. | `ORIGINAL_REQUEST.md:62` |
| F03 | Formato Texto | Lista con Viñetas | Prefija cada línea del bloque o selección con `• `. Si todas ya tienen viñeta, las remueve (toggle). | Líneas seleccionadas o línea actual. | Texto con viñetas estandarizadas `• ` preservando saltos de línea. | Respeta líneas vacías sin agregar viñetas huérfanas. | `HistoriaClinicaSuite.tsx:286` |
| F04 | Formato Texto | Lista Numerada | Prefija cada línea del bloque o selección con numeración correlativa `1. `, `2. `, etc. Si ya está numerada, remueve los números. | Líneas seleccionadas. | Lista numerada secuencialmente. | Renumera correctamente incluso si se inserta en medio de un párrafo. | `ORIGINAL_REQUEST.md:62` |
| F05 | Formato Texto | Encabezados de Sección (H2 / H3) | Prefija la línea activa con `## ` o `### ` o formato de etiqueta clínica destacada (`[TÍTULO]:`). | Posición de cursor en línea actual. | Línea formateada como encabezado de sección médica. | Si la línea ya tiene encabezado, alterna entre H2, H3 o texto normal. | `ORIGINAL_REQUEST.md:62` |
| F06 | Historial | Deshacer Documento (`Undo`) | Revierte el documento al snapshot previo en la pila de cambios. Atajo `Ctrl+Z`. | `undoStack: NotaMedicaNom004[]`. | Restaura el estado anterior de la historia clínica y actualiza `redoStack`. | Deshabilitado si `undoStack.length === 0`. | `ache-swift/index.html:7018` |
| F07 | Historial | Rehacer Documento (`Redo`) | Restaura el cambio revertido más reciente. Atajo `Ctrl+Y` o `Ctrl+Shift+Z`. | `redoStack: NotaMedicaNom004[]`. | Aplica el siguiente estado y lo mueve a `undoStack`. | Deshabilitado si `redoStack.length === 0`. | `ache-swift/index.html:7028` |
| F08 | Inserción Clínica | Inserción de Signos Vitales | Inserta los signos vitales actuales del paciente (`ta`, `fc`, `fr`, `temp`, `satO2`, `peso`) formateados en una línea o tabla en el cursor. | `patient.signosVitales`, `nota.somatometria`. | Bloque de texto clínico estandarizado con valores y unidades. | Si los signos no están capturados, inserta plantilla con guiones de captura rápida (`___/___`). | `SignosVitalesTab.tsx:65` + `ORIGINAL_REQUEST.md:63` |
| F09 | Inserción Clínica | Selector Contextual CIE-10 | Menú desplegable/modal rápido con búsqueda predictiva de 11,000 diagnósticos y chips de urgencias. | Texto de búsqueda o selección de chip. | Inserción de `[CÓDIGO] — [DESCRIPCIÓN]` en la nota y actualización de `codigoCie10`. | Fallback a catálogo de urgencias si el archivo principal no ha cargado. | `Cie10Search.tsx:15` + `ache-swift:5558` |
| F10 | Inserción Clínica | Plantilla "Exploración Física Normal" | Inserta en `exploracionFisica` un examen físico normal completo segmentado (Habitus, Cabeza/Cuello, Cardiopulmonar, Abdomen, Extremidades, Neurológico). | 1-Click desde toolbar. | Texto completo estructurado y defensible en la sección de Exploración Física. | Si el campo ya contenía texto, pregunta si desea anexar o reemplazar para evitar pérdidas accidentales. | `ORIGINAL_REQUEST.md:63` + `historiaClinicaDocx.ts:210` |
| F11 | Inserción Clínica | Variantes de EF Normal (Pediátrica / RN) | Inserta plantilla de examen físico adaptada según la modalidad del paciente (Adulto, Pediátrico con fontanelas/desarrollo, Recién Nacido con APGAR/reflejos). | `modalidad: 'adulto' \| 'pediatrico' \| 'rn'`. | Plantilla ajustada al grupo etario del paciente. | Si la edad es 0, prioriza automáticamente la variante de Recién Nacido. | `hc-ped-rn.js:180` + `HistoriaClinicaSuite.tsx:559` |
| F12 | Inserción Clínica | Tabla de Medicamentos / Receta | Inserta tabla formateada Markdown o lista estructurada de prescripción (`Medicamento \| Dosis \| Vía \| Frecuencia \| Días`) en el Plan de Tratamiento. | 1-Click o selección de régimen. | Tabla Markdown limpia y legible insertada en `tratamientoPlan`. | Sincroniza con el modelo estructurado de `patient.receta`. | `RecetaTab.tsx:38` + `ORIGINAL_REQUEST.md:63` |
| F13 | Inserción Clínica | Regímenes Frecuentes de Prescripción | Menú contextual con los 5 esquemas de alta frecuencia (Analgesia, Gastroprotección, Antieméticos, Antibióticos, Soluciones IV). | Selección de esquema de `HIGH_FREQUENCY_RX_REGIMENS`. | Texto de prescripción formateado + ítems agregados a la receta del paciente. | Respeta medicamentos ya prescritos concatenándolos ordenadamente. | `clinicalMacros.ts:334` |
| F14 | Integración | Botón "Autorellenar NEG" Maestro | Ejecuta el llenado rápido de antecedentes negativos estándar (Heredofamiliares, APNP, APP, Alergias, IPAS). | Estado actual de `nota`. | Rellena únicamente campos negativos vacíos sin sobreescribir datos preexistentes. | No modifica campos que el médico ya haya redactado. | `types/nom004.ts:129` + `ORIGINAL_REQUEST.md:27` |
| F15 | Mecánica Técnica | Retención de Foco (`MouseDown PreventDefault`) | Previene que los botones de la toolbar roben el foco del textarea activo al hacer clic. | Evento `onMouseDown` en botones de toolbar. | El textarea mantiene el foco nativo y la selección de texto activa (`selectionStart/End`). | Funciona homogéneamente en Chrome, Edge, Safari y Firefox. | Estándar DOM W3C Selection API |
| F16 | Mecánica Técnica | Reposición Automática de Cursor | Restaura la posición del cursor o la selección transformada en el siguiente ciclo de render (`requestAnimationFrame`). | Nuevas coordenadas de selección calculadas. | Cursor situado exactamente después del texto formateado o englobando el nuevo bloque. | Evita que el cursor salte al final del textarea tras el render de React. | Patrón de diseño React Controlled Input |
| F17 | Mecánica Técnica | Toolbar Sticky de Hoja Continua | Barra fijada en la parte superior del contenedor (`sticky top-0 z-30`) con sombra suave y fondo blanco translúcido (`backdrop-blur-md`). | Scroll del contenedor del documento. | Toolbar permanentemente accesible sin ocupar espacio dentro de los párrafos del documento. | No produce saltos bruscos de scroll al insertar texto ni al scrollear. | `ORIGINAL_REQUEST.md:78` |
| F18 | Mecánica Técnica | Detección Contextual de Sección Activa | Indicador visual en la toolbar que muestra qué campo clínico está recibiendo las acciones (ej. `Editando: Padecimiento Actual`). | Eventos `onFocus` y `onSelect` de cada textarea. | Etiqueta dinámica con icono y nombre de sección en la barra. | Si ningún campo está enfocado, muestra estado neutral o dirige las acciones al campo relevante por defecto. | Ergonomía Ache-Swift |

---

## 4. Matriz de Casos Extremos (Edge Cases)

| # | Feature | Escenario / Entrada | Comportamiento Observado / Requerido |
|---|---|---|---|
| E01 | Negrita / Cursiva | No hay selección de texto (cursor colapsado). | Inserta `****` o `**` y sitúa el cursor exactamente en el centro (`**|**`) para que el usuario comience a escribir en negrita/cursiva de inmediato. |
| E02 | Negrita / Cursiva | El texto seleccionado ya está formateado (ej. `**hipertensión arterial**`). | Detecta los marcadores envolventes y los elimina, alternando a texto plano (`hipertensión arterial`). |
| E03 | Lista con viñetas | Selección abarca múltiples líneas con espacios en blanco intermedios. | Inserta `• ` únicamente en líneas que contienen texto no vacío, ignorando líneas en blanco para mantener la pulcritud estética. |
| E04 | Lista numerada | El usuario selecciona un párrafo que ya tenía números desordenados (ej. `1. tos\n1. fiebre`). | Normaliza la numeración correlativamente (`1. tos\n2. fiebre`). Si se aplica toggle de nuevo, remueve la numeración completa. |
| E05 | Inserción sin foco | El usuario hace clic en un botón de formato o inserción sin haber enfocado ningún textarea previamente. | Utiliza `lastFocusedField` (por defecto `motivoConsulta` o `exploracionFisica` según la acción). Enfoca el elemento automáticamente y sitúa el cursor al final del contenido existente. |
| E06 | Signos vitales | `patient.signosVitales` solo contiene presión arterial (`120/80`) y frecuencia cardíaca (`75`), con los demás campos vacíos. | Formatea los valores disponibles y omite o coloca guión solo en los faltantes: `[SV] TA: 120/80 mmHg | FC: 75 lpm | FR: — | Temp: — | SpO2: —`. |
| E07 | Exploración normal | El campo `exploracionFisica` ya tiene texto redactado por el médico (ej. "Traumatismo en rodilla derecha"). | No borra el texto previo; muestra opción rápida o anexa la plantilla al final separada por doble salto de línea: `[Hallazgos específicos previos]\n\n[EXPLORACIÓN FÍSICA SISTÉMICA]: ...`. |
| E08 | CIE-10 Selector | El usuario escribe un término con tildes o mayúsculas (ej. "CefalÉa" o "DIABETES"). | El motor de normalización (`norm()` en `cie10Search.ts`) elimina diacríticos y convierte a minúsculas, encontrando coincidencias instantáneas en < 5 ms. |
| E09 | CIE-10 Selector | El usuario navega con teclado (flechas arriba/abajo y Enter) dentro del dropdown. | Previene el comportamiento por defecto de la tecla Enter en el formulario, selecciona el diagnóstico resaltado, lo inserta en la nota y devuelve el foco al textarea. |
| E10 | Tabla de Medicamentos | El usuario inserta una tabla Markdown en `tratamientoPlan` y luego cambia de pestaña. | El texto Markdown permanece intacto en Firestore; al sincronizar con `patient.receta`, el analizador de recetas reconoce las filas y genera los objetos `RecetaItem` para la farmacia. |
| E11 | Deshacer / Rehacer | El médico presiona `Ctrl+Z` repetidamente hasta vaciar la pila de historial. | El botón Deshacer se deshabilita visualmente (`opacity-40 pointer-events-none`) y no lanza excepciones ni altera el estado base. |
| E12 | Deshacer tras nuevo cambio | El médico deshace 2 cambios y luego escribe nuevo texto. | La pila de `redoStack` se vacía de inmediato (comportamiento canónico de historial de edición) y el nuevo estado se apila en `undoStack`. |
| E13 | Viewport pequeño / Móvil | Ancho de pantalla estrecho (pantalla táctil o ventana dividida a la mitad). | La barra de herramientas aplica `overflow-x-auto scrollbar-none` o colapsa los botones menos frecuentes en un menú secundario "Más herramientas", manteniendo siempre visibles Negrita, Viñetas, SV y CIE-10. |
| E14 | Modo lectura / Bloqueado | La sección o documento está bloqueado por otro usuario o en modo `readOnly`. | Toda la barra de herramientas se muestra en estado inactivo / deshabilitado con un badge discreto de solo lectura. |

---

## 5. Evaluación de Mecánicas Técnicas: Sticky vs Floating y Textarea vs Contenteditable

### 5.1. ¿Sticky Toolbar o Floating Bubble Toolbar?

#### Análisis de Alternativas:
1. **Floating Bubble Toolbar (Barra Flotante sobre la Selección)**:
   - *Ventaja*: Se ubica justo sobre las palabras seleccionadas.
   - *Desventajas Críticas en Software Clínico*:
     - Se oculta cuando el cursor no está seleccionando texto, impidiendo que el médico use los botones de inserción de bloques (Signos Vitales, CIE-10, EF Normal, Receta) sin antes hacer una selección artificial.
     - Tapa los renglones superiores del texto mientras el médico revisa la redacción.
     - Introduce inestabilidad visual y parpadeos en navegadores y monitores de hospital.
2. **Sticky Contextual Top Toolbar (Barra Fijada Superior)**:
   - *Ventaja*: Siempre visible en la parte superior del visor de documento médico continuo (`sticky top-0 z-20`).
   - *Ergonomía*: Proporciona un punto de apoyo visual fijo idéntico al de suites profesionales (Google Docs, Word Online, Ache-Swift).
   - *Capacidad*: Permite alojar tanto los controles de formato micro (Negrita, Cursiva, Listas) como los disparadores macro (Signos vitales, CIE-10, EF Normal, Receta, Autorellenar NEG, Undo/Redo).
   - *Recomendación*: **Sticky Contextual Toolbar fija sobre el lienzo continuo**.

### 5.2. Textarea vs. Contenteditable: Preservación de Estado de React y Posición del Cursor

#### El Peligro de `contenteditable`:
- El uso de `contenteditable` puro en React provoca pérdida de cursor (el cursor salta al inicio o fin en cada actualización del Virtual DOM).
- Genera marcado HTML arbitrario (`<span style="...">`, `<div>`, `<br>`) que corrompe la sincronización con:
  - El generador de expedientes DOCX oficial (`downloadHistoriaClinicaDocx`).
  - El puente de datos bidireccional con Ache-Swift (`ache_swift_patient_payload`).
  - La impresión de notas médicas y consentimientos.
  - Las reglas de Firestore que esperan `string` de texto plano o markdown ligero.

#### La Solución de Alto Rendimiento: Textareas Auto-Ajustables con Selection API:
Cada apartado de la Historia Clínica (Motivo, Padecimiento, Antecedentes, EF, Plan) se implementa como un `<textarea>` enriquecido y auto-expandible (`min-h-[70px] resize-none overflow-hidden`).
Para interactuar con la Toolbar sin perder el foco ni la selección:

```tsx
// Regla de Oro 1: En cada botón de la Toolbar se usa onMouseDown con preventDefault()
<button
  type="button"
  onMouseDown={(e) => {
    e.preventDefault(); // ¡Evita que el textarea pierda el foco nativo del DOM!
  }}
  onClick={() => applyFormatting('bold')}
>
  ...
</button>
```

```tsx
// Regla de Oro 2: Función universal de transformación de texto con restauración de cursor
export function formatTextSelection(
  textarea: HTMLTextAreaElement,
  prefix: string,
  suffix: string = prefix,
  defaultPlaceholder: string = ''
): { newText: string; selectionStart: number; selectionEnd: number } {
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const val = textarea.value;
  const selectedText = val.substring(start, end);

  // Si ya tiene el formato, lo quitamos (Toggle)
  if (
    selectedText.startsWith(prefix) &&
    selectedText.endsWith(suffix) &&
    selectedText.length >= prefix.length + suffix.length
  ) {
    const unwrapped = selectedText.slice(prefix.length, selectedText.length - suffix.length);
    const newText = val.slice(0, start) + unwrapped + val.slice(end);
    return {
      newText,
      selectionStart: start,
      selectionEnd: start + unwrapped.length,
    };
  }

  // Si no hay texto seleccionado, insertamos el delimitador con cursor al centro
  if (start === end) {
    const placeholder = defaultPlaceholder;
    const inserted = `${prefix}${placeholder}${suffix}`;
    const newText = val.slice(0, start) + inserted + val.slice(end);
    const targetPos = start + prefix.length;
    return {
      newText,
      selectionStart: targetPos,
      selectionEnd: targetPos + placeholder.length,
    };
  }

  // Si hay texto seleccionado, lo envolvemos
  const wrapped = `${prefix}${selectedText}${suffix}`;
  const newText = val.slice(0, start) + wrapped + val.slice(end);
  return {
    newText,
    selectionStart: start,
    selectionEnd: start + wrapped.length,
  };
}
```

---

## 6. Arquitectura de Componentes e Interfaces Propuestas

### 6.1. Jerarquía de Componentes

```
HistoriaClinicaSuite (Contenedor Principal de Hoja Continua)
│
├── ClinicalEditorToolbar (Sticky Contextual Toolbar - R2)
│   ├── HistoryGroup (Undo, Redo)
│   ├── FormatGroup (Bold, Italic, Bullets, Numbers, H2/H3)
│   ├── ClinicalInsertGroup
│   │   ├── BtnSignosVitales (Atajo SV)
│   │   ├── BtnCie10Selector (Abre Cie10DropdownModal)
│   │   ├── BtnEfNormal (EF Normal y variantes)
│   │   └── BtnPrescripcion (Tabla Rx y regímenes frecuentes)
│   ├── ActionGroup (Autorellenar NEG, Limpiar, Resumen)
│   └── ActiveSectionBadge (Etiqueta contextual "Editando: [Sección]")
│
├── Cie10ContextModal (Modal/Popover contextual rápido para CIE-10)
│
└── ContinuousDocumentCanvas (Lienzo blanco centrado estilo Google Docs)
    ├── DocHeaderBlock (Membrete Médica de la Ciudad, Folio, Paciente)
    ├── SectionMotivoPadecimiento (Textareas auto-grow integradas)
    ├── SectionAntecedentes (AHF, APNP, APP, Alergias)
    ├── SectionExploracionFisica (Somatometría en vivo + EF)
    ├── SectionDiagnosticosCie10 (Diagnósticos + códigos)
    └── SectionPlanManejo (Tratamiento farmacológico y no farmacológico)
```

### 6.2. Contrato de Interfaces TypeScript

```typescript
/**
 * Tipos y Contratos para la Barra de Herramientas de Edición Médica Contextual
 */

export type FormatType = 'bold' | 'italic' | 'bullet' | 'number' | 'h2' | 'h3';

export type ClinicalTemplateType = 'ef_normal_adulto' | 'ef_normal_ped' | 'ef_normal_rn';

export interface ClinicalEditorToolbarProps {
  /** Clave del campo actualmente enfocado en el lienzo continuo */
  activeFieldKey: keyof NotaMedicaNom004;
  
  /** Título legible del campo activo (ej. "Exploración Física") */
  activeFieldLabel: string;
  
  /** Si los campos están bloqueados para edición */
  readOnly?: boolean;
  
  /** Estado de si es posible deshacer */
  canUndo: boolean;
  
  /** Estado de si es posible rehacer */
  canRedo: boolean;
  
  /** Callbacks de edición y formato */
  onApplyFormat: (type: FormatType) => void;
  onUndo: () => void;
  onRedo: () => void;
  
  /** Callbacks de inserción clínica directa */
  onInsertSignosVitales: () => void;
  onOpenCie10Selector: () => void;
  onInsertEfNormal: (variant?: ClinicalTemplateType) => void;
  onInsertPrescripcion: (templateText?: string) => void;
  onAutorellenarNeg: () => void;
  
  /** Tema visual de la aplicación */
  theme: Theme;
}

/**
 * Plantillas clínicas estándar para inserción
 */
export interface ClinicalQuickInsertTemplates {
  efNormalAdulto: string;
  efNormalPediatrico: string;
  efNormalRecienNacido: string;
  tablaRecetaVacia: string;
  signosVitalesTemplate: (sv: Partial<SignosVitales>) => string;
}
```

---

## 7. Plantillas Médicas Exactas para Inserción Rápida

### 7.1. Plantilla Médica Oficial: "Exploración Física Normal" (Adulto)
```markdown
HABITUS EXTERIOR: Paciente consciente, orientado en sus tres esferas neurológicas (tiempo, espacio y persona), edad aparente concordante con la cronológica, actitud libremente elegida, marcha eubásica, cooperador a la exploración física. Sin movimientos anormales, temblores ni facies dolorosa. Escala de Glasgow 15/15.
CABEZA Y CUELLO: Normocéfalo, sin hundimientos ni exostosis óseas. Pupilas isocóricas, normorreactivas a la luz y acomodación. Narinas permeables sin secreciones patológicas. Mucosas orales bien hidratadas, orofaringe sin hiperemia ni exudados amigdalinos. Cuello cilíndrico, móvil, simétrico, sin ingurgitación yugular ni soplos carotídeos. Glándula tiroides y ganglios cervicales no palpables.
TÓRAX Y CARDIOPULMONAR: Tórax normolíneo y simétrico, adecuada amplexión y amplexación en ambos hemitórax. Murmullo vesicular conservado en todos los campos pulmonares, sin estertores, sibilancias ni frotes pleurales. Ruidos cardíacos rítmicos, de buen tono e intensidad, sin soplos, galopes ni desdoblamientos audibles.
ABDOMEN: Plano, blando, depresible, no doloroso a la palpación superficial ni profunda, sin masas palpables ni visceromegalias (hígado y bazo no palpables). Ruidos hidroaéreos presentes, de frecuencia e intensidad normales. Sin datos de irritación peritoneal (signo de rebote / Blumberg negativo).
EXTREMIDADES: Íntegras, simétricas, normotróficas. Arcos de movilidad articular activos y pasivos completos en las cuatro extremidades. Fuerza muscular 5/5 en escala de Daniels bilateral. Pulsos periféricos (radiales, femorales, pedios) presentes, sincrónicos y de buena amplitud. Llenado capilar < 2 segundos. Sin edema ni signos de trombosis venosa.
NEUROLÓGICO: Alerta, reactivo. Funciones mentales superiores preservadas. Pares craneales evaluados sin alteraciones. Reflejos osteotendinosos simétricos ++/++++ bilateral. Sensibilidad táctil, dolorosa y propioceptiva conservadas. Sin signos meníngeos (Kernig y Brudzinski negativos). Sin datos de focalización motora ni sensitiva.
```

### 7.2. Plantilla Médica Oficial: "Signos Vitales y Somatometría"
```markdown
[SIGNOS VITALES] TA: {ta} mmHg | FC: {fc} lpm | FR: {fr} rpm | Temp: {temp} °C | SpO2: {satO2}% | Glucemia: {glucosa} mg/dL | Peso: {peso} kg | Talla: {talla} m | IMC: {imc} kg/m²
```

### 7.3. Plantilla Médica Oficial: "Tabla de Medicamentos / Receta"
```markdown
| Medicamento y Concentración | Dosis y Vía | Frecuencia | Duración | Indicaciones Adicionales |
|---|---|---|---|---|
| Paracetamol 500 mg tabletas | 1 tableta VO | Cada 8 horas | Por 3 días | Tomar después de alimentos |
| Ketorolaco 10 mg tabletas | 1 tableta VO | Cada 8 horas | Por 3 días | En caso de dolor moderado |
| Omeprazol 20 mg cápsulas | 1 cápsula VO | Cada 24 horas | Por 14 días | Por las mañanas en ayunas |
```

---

## 8. Recomendaciones de Diseño Visual y Ergonomía

1. **Paleta de Colores Oficial Médica de la Ciudad**:
   - Fondo de la hoja continua: Blanco puro `#FFFFFF` centrado sobre fondo de aplicación gris quirúrgico muy claro `bg-slate-100 dark:bg-slate-950`.
   - Barra de herramientas: Blanco translúcido con desenfoque de fondo `bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 shadow-xs`.
   - Botones primarios y activos: Azul médico institucional `#0B2F64` o `#1F4E79`.
   - Eliminación estricta de tonos verdes discordantes en encabezados y botones genéricos, reservando el color verde exclusivamente para badges clínicos positivos (ej. "Signos estables", "Guardado exitoso").
2. **Agrupamiento Funcional de Botones**:
   - **Bloque 1 (Historial)**: `[ ↩ Deshacer ]` `[ ↪ Rehacer ]`.
   - **Separador vertical**: `h-5 w-px bg-slate-200`.
   - **Bloque 2 (Formato Tipográfico)**: `[ B ]` `[ I ]` `[ • Lista ]` `[ 1. Lista ]` `[ H2 ]`.
   - **Separador vertical**: `h-5 w-px bg-slate-200`.
   - **Bloque 3 (Clínica Rápida)**:
     - `[ 💓 Signos ]`: Con badge de valores actuales.
     - `[ 🔍 CIE-10 ]`: Con atajo de teclado rápido.
     - `[ 🩺 EF Normal ]`: Con menú desplegable de variantes (Adulto, Ped, RN).
     - `[ 💊 Receta ]`: Con menú de esquemas rápidos.
   - **Bloque 4 (Acción de Llenado)**: `[ ⚡ Autorellenar NEG ]` (botón maestro conservado por R4).
3. **Indicador Visual de Contexto**:
   - Un pill discreto en el extremo izquierdo o derecho: `Editando: Exploración Física` que confirma al médico exactamente qué campo recibirá la acción.

---

## 9. Conclusión y Recomendación de Implementación

La implementación de la **Barra de Herramientas de Edición Médica Contextual (R2)** debe realizarse mediante:
1. Una nueva unidad de componente `ClinicalEditorToolbar.tsx` en `src/components/clinical/`.
2. Un hook de utilidades de selección y edición `useClinicalEditor.ts` que implemente el manejo seguro de `selectionStart/End`, prevención de pérdida de foco con `onMouseDown`, y pila inmutable de deshacer/rehacer a nivel documento.
3. Un modal/popover ligero `Cie10ContextModal.tsx` que permita invocar la búsqueda de CIE-10 en cualquier momento de la redacción sin tener que scrollear hasta la sección 10.
4. Integración fluida en `HistoriaClinicaSuite.tsx` y en el lienzo continuo sobre fondo blanco (**R1**), garantizando total persistencia en Firestore y sincronización con Ache-Swift.
