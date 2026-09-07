# Handoff Report: R2 Barra de Herramientas de Edición Médica Contextual

**Fecha**: 2026-09-04  
**Agente**: Specification Miner (`spec_miner_survey5_2`)  
**Misión**: Investigación y especificación técnica de R2 para MediSwift.  
**Destinatario**: Agente Orquestador (`f5292f2a-fedd-46be-84ff-165c507233c5`).

---

## 1. Observation

1. **`c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md`**:
   - Líneas 62-64:
     > `### R2. Barra de Herramientas de Edición Médica Contextual`  
     > `Implementar una barra de herramientas de redacción limpia y ágil (formato de texto: negrita, cursiva, viñetas/listas numéricas, títulos de sección, deshacer/rehacer) y botones de inserción rápida para elementos clínicos clave (atajo de signos vitales, buscador/selector de CIE-10, plantillas de exploración física normal y tabla de medicamentos recetados).`
   - Línea 78:
     > `- [ ] La barra de herramientas contextual permite formatear texto e insertar bloques clínicos sin trabas ni saltos bruscos en el scroll.`

2. **`c:\Users\Jose\OneDrive\Desktop\ache-swift\index.html`**:
   - Líneas 808-809:
     > `/* Toolbar superior: oculto — la navegación vive en el rail */`  
     > `body:not(.pdf-export) header.toolbar { display: none !important; }`
   - Líneas 5547-5572: Implementa el buscador CIE-10 interactivo `#cie_search` con `<select id="cie_lista">` embebido sobre el textarea `#dx_textarea`.
   - Líneas 6970-7065: Implementa `iniciarUndoRedo()`, `undoEdit()`, `redoEdit()`, `captureUndoSnap()`, `applyUndoSnap(snap)` con `undoStack` y `redoStack` en memoria, capturando serializaciones JSON completas del formulario cada 450 ms.

3. **`c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\components\clinical\HistoriaClinicaSuite.tsx`**:
   - Líneas 274-294: La función de formato actual es básica:
     ```tsx
     const handleApplyFormatting = (type: 'bold' | 'bullet' | 'upper') => {
       if (fieldsLocked) return;
       const targetKey = lastFocusedField;
       const currentVal = (nota[targetKey] as string) || '';
       if (!currentVal.trim()) return;

       let nextVal = currentVal;
       if (type === 'bold') {
         nextVal = currentVal.startsWith('**') && currentVal.endsWith('**')
           ? currentVal.slice(2, -2)
           : `**${currentVal}**`;
       ...
     ```
     Envuelve **todo** el valor del campo con `**...**` en lugar del texto seleccionado, y no soporta cursiva, listas numeradas ni encabezados H2/H3.
   - Líneas 905-932: Barra de botones rudimentaria (`[ B ]`, `[ • Lista ]`, `[ AA ]`) anidada en el encabezado de estado.

4. **`c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\components\Cie10Search.tsx`**:
   - Líneas 15-28: Define `EMERGENCY_FAST_CHIPS` con 12 diagnósticos prioritarios de urgencias.
   - Líneas 31-57: Cuenta con el hook `useCie10Catalog()` que busca sobre más de 11,000 registros indexados en tiempo real.

5. **`c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\utils\historiaClinicaDocx.ts`**:
   - Líneas 208-221: La plantilla XML oficial de HC espera texto plano en mayúsculas/minúsculas para `exploracionFisica`:
     > `EDAD APARENTE IGUAL A LA CRONOLOGICA, SIN MOVIMIENTOS ANORMALES, MARCHA NORMAL, ACTITUD LIBREMENTE ELEGIDA, COOPERADOR A LA EXPLORACION, ORIENTADO DENTRO LAS TRES ESFERAS. GLASGOW 15`

6. **`c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\package.json`**:
   - Dependencias clave: `react: ^19.2.6`, `lucide-react: ^0.511.0`, `tailwindcss: ^3.4.19`, `vite: ^8.0.12`. No existen editores WYSIWYG pesados de terceros (Quill, TipTap, Slate), por lo que la arquitectura se basa en componentes React controlados.

---

## 2. Logic Chain

1. **Premisa 1**: El modelo de datos de MediSwift almacena cada sección clínica como `string` en `NotaMedicaNom004` (motivo, padecimiento, antecedentes, EF, plan), consumido por exportadores DOCX, PDFs y sincronización con Ache-Swift (`ache_swift_patient_payload`).  
2. **Premisa 2**: Introducir editores basados en HTML rico (`contenteditable` puro) corrompería la exportación DOCX/PDF y provocaría problemas graves de pérdida de cursor en React 19.  
3. **Premisa 3**: Mediante textareas auto-expandibles estilizados como hoja continua sin bordes y la API nativa de Selección del DOM (`HTMLTextAreaElement.selectionStart / selectionEnd`), es posible lograr una experiencia idéntica a Google Docs / Notion sin romper la compatibilidad con Firestore ni con Ache-Swift.  
4. **Premisa 4**: Al utilizar `onMouseDown={(e) => e.preventDefault()}` en todos los botones de la barra de herramientas, el navegador no transfiere el foco del textarea al botón, preservando la posición exacta del cursor y el rango seleccionado.  
5. **Premisa 5**: Una barra sticky fijada en `top-0` del visor continuo resuelve la accesibilidad sin saltos de scroll y proporciona un punto de apoyo visual ergonómico con botones de inserción clínica (Signos vitales, CIE-10 rápido, EF normal, y Receta).  
6. **Conclusión**: R2 debe estructurarse como un componente modular `ClinicalEditorToolbar.tsx` que interactúe con los textareas del lienzo continuo mediante un hook de manipulación de texto (`useClinicalEditor`) y un popover contextual rápido para el catálogo CIE-10.

---

## 3. Caveats

- **CIE-11 OMS**: Ache-Swift tiene un botón experimental `#btn_cie11_oms` que abre una búsqueda externa de la OMS. Para MediSwift R2, la prioridad estricta es el catálogo CIE-10 en español (11,000 registros) que ya está completamente indexado y optimizado en `src/utils/cie10Search.ts`.
- **Compatibilidad Móvil**: En pantallas muy reducidas (< 640px), la barra de herramientas sticky requiere scroll horizontal suave (`overflow-x-auto`) para no colapsar la altura del viewport.
- No se han identificado advertencias adicionales.

---

## 4. Conclusion

La especificación de **R2: Barra de Herramientas de Edición Médica Contextual** está completamente definida y documentada en `analysis.md`. Comprende:
1. **Controles de Formato Markdown Ligero**: Negrita (`Ctrl+B`), Cursiva (`Ctrl+I`), Viñetas (`• `), Listas numeradas (`1. `), Encabezados (`## ` / `### `).
2. **Pila Inmutable de Deshacer/Rehacer**: `undoStack` / `redoStack` a nivel documento con soporte para `Ctrl+Z` y `Ctrl+Y`.
3. **4 Inserciones Clínicas Clave**:
   - Atajo de Signos Vitales (datos reales de `patient.signosVitales` o plantilla en blanco).
   - Selector/Buscador Contextual CIE-10 flotante (`Cie10ContextModal`).
   - Plantilla completa de Exploración Física Normal (Habitus, Cabeza/Cuello, Cardiopulmonar, Abdomen, Extremidades, Neurológico) y variantes pediátricas.
   - Tabla de Medicamentos / Receta sincronizable con `patient.receta`.
4. **Mecánica Técnica Segura**: Uso de `onMouseDown={e => e.preventDefault()}` y `requestAnimationFrame` para garantizar cero saltos de cursor y retención del foco en React.

---

## 5. Verification Method

Para verificar independientemente este análisis y preparar la fase de implementación:

1. **Inspección de Archivos de Análisis**:
   - Leer `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\spec_miner_survey5_2\analysis.md`.
   - Verificar la presencia de la tabla de Features Discovered (F01 a F18) y Edge Cases (E01 a E14).
   - Revisar el algoritmo `formatTextSelection` y los contratos TypeScript propuestos.

2. **Comprobación de Tipos y Construcción del Proyecto**:
   ```pwsh
   cd c:\Users\Jose\Desktop\Proyectos\MedicaCiudad
   npm run build
   ```
   Verificar que `tsc -b` y Vite compilan sin errores.

3. **Condición de Invalidación**:
   Este análisis quedaría invalidado si el proyecto decidiera adoptar un editor estructurado externo basado en bloques AST pesados (como TipTap/ProseMirror) que alterase el esquema de datos `NotaMedicaNom004` de Firestore. Dado que las restricciones exigen estabilidad, ligereza y compatibilidad total con Ache-Swift y exportación DOCX, la solución basada en Selección sobre Textareas continuos es la vía óptima.
