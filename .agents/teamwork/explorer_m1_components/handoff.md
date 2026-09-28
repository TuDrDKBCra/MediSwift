# Handoff Report: Arquitectura de Componentes M1 (Historia Clínica Nativa)

> **Agente Emisor**: `explorer_m1_components` (M1 Component Architect Explorer)  
> **Destinatario**: `orchestrator_2` / Implementador M1  
> **Fecha**: 2026-09-28  
> **Tipo de Handoff**: Hard (Tarea de Exploración y Diseño Arquitectónico Completa)  

---

## 1. Observation (Observaciones Directas)

1. **Invocación y Dependencia del Iframe en `HistoriaClinicaSuite.tsx`**:
   - Archivo: `src/components/clinical/HistoriaClinicaSuite.tsx`, líneas 1867-1875:
     ```tsx
     <div className="w-full min-w-0 shadow-sm rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden relative bg-white dark:bg-slate-900 transition-all duration-150">
       <AcheSwiftIframe
         ref={acheSwiftIframeRef}
         patient={patient}
         theme={theme}
         readOnly={fieldsLocked}
       />
     </div>
     ```
     La vista principal de la Historia Clínica (`activeDocumentId === 'hc'`) aún delega el renderizado al iframe de `AcheSwiftIframe.tsx`.
   - En contraste, los formatos secundarios (líneas 1853-1865) ya emplean el contenedor oficial `<LetterSheetCanvas id="print-area">` con `<AcheSwiftDocumentSheet>`.

2. **Insuficiencia del Prototipo Previo `AcheSwiftHistoriaClinicaSheet.tsx`**:
   - Archivo: `src/components/clinical/AcheSwiftHistoriaClinicaSheet.tsx`, líneas 140-181:
     El componente solo implementa 13 bloques de texto agregados planos mediante `<Block label="..." />`, omitiendo el desglose de los 184 campos discretos especificados en AcheSwift (faltan las cuadrículas de AHF `ahf_dm`, `ahf_hta`, APNP `apnp_*`, APP `app_*`, los 17 campos de Gineco-Obstetricia `go_*`, los 9 sistemas con sus 54 casillas y detalles, la somatometría completa y la caja de firmas).

3. **Código Monolítico en `HistoriaClinicaAcheSwift.tsx`**:
   - Archivo: `src/components/clinical/HistoriaClinicaAcheSwift.tsx`, líneas 34-45:
     ```tsx
     <div className="ache-swift-theme">
     <div id="doc_hc" className="doc-panel">
       <div className="header">
         <div className="logo-box"><img src="data:image/png;base64,iVBORw..." style={{ height: '90px', width: 'auto' }} /></div>
         <h2>HISTORIA CLÍNICA</h2>
       </div>
       <div className="sec">1. FICHA DE IDENTIFICACIÓN</div>
       <div className="grid g3">
     ```
     Contiene los 184 campos en un solo archivo monolítico de 563 líneas, pero viola `GEMINI.md` al usar clases genéricas sin prefijo `.as-*` (`.header`, `.sec`, `.grid`, `.field`), incluye un string base64 de 30 KB en lugar del asset institucional `logoMedicaCiudadUrl`, y usa `<textarea rows={1}>` nativos sin auto-expansión dinámica.

4. **Estado de Textareas en `SmartTextarea.tsx`**:
   - Archivo: `src/components/clinical/SmartTextarea.tsx`, líneas 22-89:
     Solo gestiona sugerencias en tecla Tab (`MEDICAL_TERMS`). No ajusta `scrollHeight`, carece de soporte para `minRows`/`maxRows` y no elimina el scrollbar interno.

5. **Reglas de Estilo en `src/index.css`**:
   - Archivo: `src/index.css`, líneas 1024-1216:
     Ya existen las reglas de `.as-doc`, `.as-header`, `.as-sec`, `.as-sub`, `.as-grid`, `.as-g2`, `.as-g3`, `.as-g4`, `.as-g6`, `.as-field`, `.as-full`, `.as-block-label`, `.as-block-body`, `.as-footer`, `.as-sv`.
     Faltan reglas específicas para `.as-val`, `.as-row-sys`, `.as-sys-lab`, `.as-sys-cont`, `.as-sys-checks`, `.as-sv-wrap`, `.as-sv-suffix`, `.as-prognostico-box`, `.as-firma-box` y `.as-go-na-badge`.

6. **Especificación Autorizada de AcheSwift (`spec_miner_ache_swift/analysis.md`)**:
   - Archivo: `.agents/teamwork/spec_miner_ache_swift/analysis.md`, secciones 1-7:
     Documenta con exactitud los 184 campos discretos, la lógica de autollenado negativo diferenciado (`"NEG"`, `"Niega"`, `"Adecuada"`, `"NEGADO"`, `"Sin alteraciones"`), el cálculo de IMC y presión arterial, y las reglas de bloqueo para pacientes masculinos.

---

## 2. Logic Chain (Cadena Lógica de Razonamiento)

1. **De la Observación 1 a la necesidad de reemplazo nativo**:
   Dado que `HistoriaClinicaSuite.tsx` carga `<AcheSwiftIframe>` al seleccionar `hc`, y el requerimiento R1 del proyecto exige la erradicación del iframe para eliminar dobles barras de desplazamiento y dependencias externas, la Historia Clínica debe montarse dentro de `<LetterSheetCanvas id="print-area">` utilizando un componente nativo de React (`AcheSwiftHistoriaClinicaSheet.tsx`), imitando la arquitectura de `AcheSwiftDocumentSheet`.

2. **De la Observación 2 y 3 a la arquitectura modular**:
   Un archivo monolítico con 184 campos, cálculos de IMC/PA, validación de género y 54 checkboxes supera las 2,200 líneas de código, haciendo el mantenimiento y las revisiones propensas a errores. Por tanto, la división en un orquestador (`AcheSwiftHistoriaClinicaSheet.tsx`), un hook de estado clínico (`useHistoriaClinicaState.ts`), un componente atómico (`AcheField.tsx`) y 14 subcomponentes aislados (`Section01Identificacion.tsx` a `Section14Firma.tsx`) maximiza la mantenibilidad, claridad y modularidad.

3. **De la Observación 4 al diseño de `AutoExpandTextarea.tsx`**:
   Para cumplir el requerimiento R2 ("los cuadros de captura de texto deben ser auto-expandibles para evitar dobles barras de desplazamiento internas"), se diseña `src/components/common/AutoExpandTextarea.tsx`. Este calcula `textarea.scrollHeight` con `useLayoutEffect`, establece `overflow-y: hidden`, integra `field-sizing: content` de CSS, respeta `minRows`/`maxRows` y garantiza que en `@media print` la altura se expanda al 100% del contenido.

4. **De la Observación 5 y `GEMINI.md` a la especificación de clases CSS**:
   El Mandamiento 1 de `GEMINI.md` exige aplicar fielmente las clases CSS nativas de AcheSwift: `.as-doc`, `.as-header`, `.as-sec`, `.as-grid`, `.as-field`, `.as-val`. Al estandarizar los inputs y textareas con `.as-val`, las filas de sistemas con `.as-row-sys`, y los bloques de firma con `.as-firma-box` dentro de `src/index.css`, se garantiza cumplimiento legal, estético y visual exacto.

---

## 3. Caveats (Advertencias y Consideraciones)

1. **Compatibilidad con Datos Previos de Firestore**:
   En registros antiguos guardados en Firestore, la información de la historia clínica puede estar almacenada en `patient.notaMedica` (texto plano concatenado), en `patient.historiaClinicaNom004` (objeto estructurado), o en `patient.acheSwift.data`. El hook `useHistoriaClinicaState` debe usar `mediSwiftToAcheSwiftFormData(patient, nota)` de `src/utils/acheSwiftAdapter.ts` para hidratar los 184 campos de forma segura sin perder datos.
2. **Propiedad CSS `field-sizing: content`**:
   Es soportada en Chromium 123+ (Chrome, Edge). Para navegadores que no la soporten (Firefox o Safari antiguos), el cálculo imperativo en `useLayoutEffect` mediante `scrollHeight` actúa como garantía universal infalible.

---

## 4. Conclusion (Conclusión y Dictamen de Diseño)

Se ha diseñado la arquitectura completa para la reconstrucción nativa de la Historia Clínica en MediSwift:
1. **Componente Común**: `src/components/common/AutoExpandTextarea.tsx` que previene dobles scrollbars y auto-expande el texto dinámicamente.
2. **Paquete Modular Clínico**: `src/components/clinical/historia-clinica/` compuesto por:
   - `types.ts`
   - `useHistoriaClinicaState.ts`
   - `AcheField.tsx`
   - 14 componentes de sección (`Section01Identificacion.tsx` a `Section14Firma.tsx`)
   - `index.ts`
3. **Orquestador Principal**: `src/components/clinical/AcheSwiftHistoriaClinicaSheet.tsx` que se inserta dentro de `<LetterSheetCanvas id="print-area">` en `HistoriaClinicaSuite.tsx`.
4. **Hojas de Estilo**: Reglas canónicas `.as-*` documentadas en `analysis.md` para su adición en `src/index.css`.

---

## 5. Verification Method (Método de Verificación Independiente)

El implementador o evaluador puede verificar independientemente este diseño mediante:

1. **Inspección de Archivos Documentados**:
   - Leer `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_m1_components\analysis.md` para comprobar la especificación de clases CSS, props e interfaces.
2. **Verificación de Tipos TypeScript**:
   - Una vez creados los archivos propuestos, ejecutar en la raíz del proyecto:
     ```powershell
     npx tsc -b
     ```
     Criterio de éxito: Cero errores de TypeScript.
3. **Verificación de Compilación de Producción**:
   - Ejecutar:
     ```powershell
     npm run build
     ```
     Criterio de éxito: Build completado con éxito (`dist/` generado sin advertencias críticas).
4. **Verificación Visual de UI en Navegador**:
   - Cargar un paciente en `HistoriaClinicaSuite`.
   - Constatar que la hoja se renderiza en papel blanco tamaño carta (816px) dentro de `LetterSheetCanvas`.
   - Probar escribir un texto largo en `padecimientoActual`: verificar que el textarea crece verticalmente sin scrollbar interno.
   - Presionar "Autollenado Negativo": verificar que los campos vacíos se pueblan con los textos clínicos estándar sin sobrescribir los campos con contenido previo.
   - Cambiar género a "Masculino": verificar que los campos de Gineco-Obstetricia se bloquean en `"No aplica"` con el badge visible.
