# Análisis de Arquitectura: Previsualización de Impresión y Maquetación de Papel Carta (AcheSwift NOM-004)

**Fecha**: 2026-09-28  
**Autor**: M1 Print Preview & Layout Explorer (`explorer_m1_print_preview`)  
**Proyecto**: MediSwift (Médica de la Ciudad)  
**Directorio de trabajo**: `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_m1_print_preview`  

---

## 1. Resumen Ejecutivo

El objetivo de esta investigación es especificar y diseñar la arquitectura para la **previsualización de impresión** y la **maquetación física en papel tamaño Carta (Letter)** de la Historia Clínica nativa y los documentos clínicos oficiales de MediSwift.

### Hallazgos Principales:
1. **Eliminación de Pop-ups bloqueados**: Históricamente, el sistema recurría a ventanas emergentes (`window.open`) con plantillas HTML estáticas (`printAcheSwiftHc.ts`, `clinicalPrint.ts`). En navegadores modernos (Chrome, Safari, Edge en tablets o laptops), los bloqueadores de ventanas emergentes impiden la apertura fluida y desincronizan las reglas clínicas de React de la versión impresa.
2. **Deficiencias críticas en `@media print` (`src/index.css`)**:
   - La regla actual fuerza `border-color: #cbd5e1 !important;` en inputs y textareas, haciendo que la hoja impresa parezca un formulario web gris en lugar de un documento médico oficial en papel membretado.
   - No existen reglas de prevención de cortes (`break-inside: avoid;` / `break-after: avoid;`), provocando que cabeceras (`.as-sec`), campos (`.as-field`), tablas de signos vitales (`.as-sv`) y firmas médicas queden partidos por la mitad o huérfanos entre páginas.
   - Contenedores ancestros (`#root`, `main`, `.hc-desk`) carecen de `overflow: visible !important; height: auto !important;`, lo que en motores Chromium y WebKit corta la impresión en la primera página ignorando las subsecuentes cuartillas.
3. **Limitación física de etiquetas `<textarea>` en CSS de Impresión**:
   - Una etiqueta HTML `<textarea>` es tratada por los motores de renderizado como un elemento reemplazado atómico. Si un texto clínico largo (ej. Padecimiento Actual o Exploración Física) excede la altura de una página, el navegador **no puede partir un `<textarea>` entre dos hojas**; simplemente trunca el texto o genera barras de desplazamiento estáticas invisibles.
   - **Solución comprobada**: En modo de previsualización e impresión, los campos multilínea deben renderizarse como bloques tipográficos estructurados (`<div className="as-val as-val-multiline">...</div>`) con `white-space: pre-wrap; word-break: break-word;`.
4. **Coordinación entre `LetterSheetCanvas` y la Impresora**:
   - `LetterSheetCanvas` simula en pantalla la proporción 8.5" × 11" (816px × 1056px @ 96 DPI). Sin embargo, la regla `@page { margin: 1.1cm; size: letter; }` deja una altura imprimible neta de ~973px. Ajustando los marcadores visuales de cuartillas y las clases de márgenes (`compacto`, `normal`, `amplio`), la previsualización en pantalla reflejará con exactitud milimétrica la salida en papel físico o PDF.

---

## 2. Inspección Detallada de `LetterSheetCanvas.tsx`

### 2.1 Estructura y Funcionamiento Actual
El componente `LetterSheetCanvas` (`src/components/clinical/LetterSheetCanvas.tsx`) actúa como el contenedor universal de papel blanco para documentos oficiales (AcheSwift y NOM-004):
- **Dimensiones de Pantalla**: `max-w-[816px]`, `minHeight: 1056px` (8.5 × 11 pulgadas a 96 DPI).
- **Sistema de Márgenes Controlados**:
  - `compacto`: `p-2 sm:p-4 md:p-5` (~8mm – 12mm).
  - `normal`: `p-3 sm:p-5 md:p-8` (~12mm – 20mm) — *Valor predeterminado*.
  - `amplio`: `p-4 sm:p-8 md:p-11` (~15mm – 25mm).
  - Persistencia automática en `localStorage('mediswift_letter_margin')`.
- **Detección Dinámica de Cuartillas**:
  - Utiliza `ResizeObserver` sobre `containerRef.current` para medir la altura en tiempo real:
    ```typescript
    const height = entry.contentRect.height;
    const pages = Math.max(1, Math.ceil(height / PAGE_HEIGHT_PX));
    setPageCount(pages);
    ```
- **Límites Visuales de Cuartilla (Soft Page Breaks)**:
  - Cuando `pageCount > 1`, genera cintas divisorias absolutas con borde punteado en tonos ámbar y un icono de tijeras (`✂️`):
    `top: (idx + 1) * 1056px`
    Identificando: `Límite de cuartilla · Fin de Página 1 / Inicio de Página 2`.

### 2.2 Diagnóstico y Mejoras Necesarias en `LetterSheetCanvas`
| Aspecto | Estado Actual | Problema Detectado | Solución Propuesta |
|---------|---------------|-------------------|-------------------|
| **Cálculo de Salto** | `idx * 1056px` fijo | No descuenta el padding superior/inferior del margen activo | Ajustar el cálculo de la altura de corte considerando `paddingTop` y `paddingBottom` o usar la altura útil de página (~980px). |
| **Impresión `@media print`** | `.hc-sheet { padding: 0 !important; }` | Anula el margen seleccionado por el doctor en la barra | Permitir que el margen activo (`compacto`, `normal`, `amplio`) module la sangría o delegue en `@page { margin: ... }`. |
| **Identificador de impresión** | `id="print-area"` | En `HistoriaClinicaSuite.tsx` coexiste con la barra de herramientas | Envolver `#print-area` de modo que en `@media print` solo este nodo y sus hijos sean visibles. |
| **Modo Previsualización** | No existe prop `printPreviewMode` | Solo cambia márgenes | Añadir prop opcional `printPreviewMode?: boolean` para adaptar la interfaz visual a hoja limpia sin controles flotantes de edición. |

---

## 3. Auditoría de `src/index.css`: `@media print` y Clases `.as-*`

### 3.1 Reglas Actuales en `src/index.css` (Líneas 1473–1513)
```css
@media print {
  @page {
    margin: 1.1cm;
    size: letter;
  }
  body, html {
    background: #ffffff !important;
    color: #0f172a !important;
    padding: 0 !important;
    margin: 0 !important;
  }
  header, nav, aside, .print\:hidden, .no-print {
    display: none !important;
  }
  .hc-desk {
    background: #ffffff !important;
    padding: 0 !important;
    margin: 0 !important;
  }
  .hc-sheet {
    box-shadow: none !important;
    max-width: 100% !important;
    border: none !important;
    margin: 0 auto !important;
    padding: 0 !important;
  }
  .hc-sheet input,
  .hc-sheet textarea,
  .hc-sheet select {
    border-color: #cbd5e1 !important;
    background: transparent !important;
    color: #0f172a !important;
    resize: none !important;
  }
  .as-doc,
  .nom-sheet,
  .rx-edit-sheet {
    background: #ffffff !important;
    color: #0f172a !important;
  }
}
```

### 3.2 Defectos Identificados y Correcciones Inmediatas

1. **Bordes Grises Indeseados en Controles**:
   - *Línea 1502*: `border-color: #cbd5e1 !important;` le dice al navegador que dibuje un contorno de caja alrededor de cada input.
   - *Corrección*: En papel membretado impreso debe ser `border: none !important; border-bottom: none !important; box-shadow: none !important;`.

2. **Corte y Fragmentación de Contenido (Falta de `break-inside: avoid`)**:
   - Si no se define `break-inside: avoid;`, el motor de impresión puede cortar un renglón de texto a la mitad horizontalmente entre dos cuartillas.
   - Las secciones `.as-sec` y `.as-sub` deben tener `break-after: avoid;` para que nunca queden solas al fondo de una página con su contenido en la siguiente.
   - La tabla de signos vitales `.as-sv`, los bloques de firmas `.firma-box` y `.as-footer` deben mantenerse íntegros en una misma página.

3. **Truncamiento por `overflow: hidden` en Ancestros**:
   - En aplicaciones de pantalla única (SPA) con Tailwind CSS (`h-screen`, `overflow-hidden`), los contenedores padres como `#root`, `div.flex-col`, `main` bloquean el scroll vertical.
   - Al llamar `window.print()`, Chromium solo imprime lo visible en la ventana (1 página) y descarta el resto del documento.
   - *Corrección obligatoria*:
     ```css
     @media print {
       html, body, #root, #root > div, main, .hc-desk, .hc-sheet {
         height: auto !important;
         min-height: 0 !important;
         overflow: visible !important;
       }
     }
     ```

4. **Fidelidad Cromática (`print-color-adjust`)**:
   - Por defecto, navegadores como Google Chrome no imprimen fondos CSS para "ahorrar tinta". Esto elimina el fondo azul marino de `.as-sec` (`#1F4E79`) y el azul claro de las etiquetas de campo `.as-field label` (`#D6E3F0`).
   - *Corrección*: Añadir `-webkit-print-color-adjust: exact !important; print-color-adjust: exact !important;`.

5. **Clases del Sistema Tipográfico AcheSwift (Líneas 1017–1216)**:
   - `.as-doc`: Hoja blanca, `color: #0f172a`, `font-size: 12.5px`, `line-height: 1.4`.
   - `.as-header`: Centrado, borde inferior de 2px azul `#1F4E79`.
   - `.as-sec`: Encabezado de sección, fondo `#1F4E79`, texto blanco, `font-size: 11px`, `text-transform: uppercase`.
   - `.as-sub`: Subsección, fondo `#2E75B6`, texto blanco, `font-size: 10px`.
   - `.as-grid`: Grid con borde exterior de 1px azul `#1F4E79`, sin borde superior.
   - `.as-g2`, `.as-g3`, `.as-g4`, `.as-g6`: 2, 3, 4 y 6 columnas respectivamente.
   - `.as-field`: Columna de campo con borde derecho e inferior `#bcd`.
   - `.as-field label`: Título de campo con fondo `#D6E3F0`, color `#1a3a5c`, `font-size: 9px`.
   - `.as-val`: Contenedor de texto plano para previsualización e impresión.

---

## 4. Diseño del Modo y Modal de Previsualización de Impresión

### 4.1 Principio de Experiencia de Usuario (UX)
El médico no debe "adivinar" cómo se verá la hoja impresa antes de mandar a imprimir o guardar el PDF oficial. La interfaz debe permitir conmutar fluidamente entre el **Modo Edición Ágil** (con textareas auto-expandibles, autocompletado y botones de captura rápida) y el **Modo Vista Previa de Impresión** (simulación fiel de cuartillas con texto tipográfico impreso).

### 4.2 Arquitectura de Doble Acceso (En Lienzo y Modal Dedicado)

Proponemos una arquitectura simétrica y robusta:

```
[ HistoriaClinicaSuite.tsx ]
         │
         ├─── Modo A: Selector en Barra Superior [ ✏️ Edición  |  👁️ Vista Previa ]
         │         │
         │         └──> Conmuta estado `printPreviewMode: boolean`
         │              En `printPreviewMode={true}`:
         │              • Oculta controles de edición flotantes.
         │              • Muestra Banner de Previsualización Oficial.
         │              • Reemplaza inputs/textareas por `.as-val`.
         │              • Muestra botón destacado: [ 🖨️ Mandar a Imprimir (window.print()) ].
         │
         └─── Modo B: Botón de Acción Rápida "Imprimir"
                   │
                   └──> Abre `ClinicalPrintPreviewModal` (o activa `printPreviewMode` + scroll)
                        • Diálogo modal a pantalla completa con fondo de escritorio `#f1f5f9`.
                        • Hoja blanca LetterSheetCanvas centrada con sombra realista.
                        • Botones: [ Cerrar / Editar ], [ Margen ], [ Imprimir Ahora ].
```

### 4.3 Especificación del Banner de Previsualización en Lienzo
Cuando `printPreviewMode === true`, la barra superior de `HistoriaClinicaSuite.tsx` despliega un banner informativo de alta visibilidad:

```tsx
<div className="bg-[#1F4E79] text-white px-4 py-2 rounded-xl flex items-center justify-between shadow-md print:hidden mb-3">
  <div className="flex items-center gap-2">
    <Eye className="w-4 h-4 text-cyan-300" />
    <span className="text-xs font-bold uppercase tracking-wider">
      Vista Previa Oficial de Impresión (Tamaño Carta NOM-004)
    </span>
    <span className="text-[11px] bg-white/20 px-2 py-0.5 rounded-full font-mono">
      {pageCount === 1 ? '1 Cuartilla' : `${pageCount} Cuartillas`}
    </span>
  </div>

  <div className="flex items-center gap-2">
    <button
      type="button"
      onClick={() => setPrintPreviewMode(false)}
      className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold transition flex items-center gap-1.5"
    >
      <Edit3 className="w-3.5 h-3.5" />
      <span>Volver a Editar</span>
    </button>

    <button
      type="button"
      onClick={() => window.print()}
      className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black shadow-sm transition flex items-center gap-1.5"
    >
      <Printer className="w-4 h-4" />
      <span>Mandar a Imprimir (Ctrl+P)</span>
    </button>
  </div>
</div>
```

---

## 5. Especificación Técnica: Textareas y Controles en Previsualización e Impresión

### 5.1 El Problema del `<textarea>` y la Solución `.as-val`
- En modo edición, el usuario necesita una caja de texto interactiva.
- En modo previsualización e impresión, el `<textarea>` debe convertirse en un contenedor tipográfico de texto continuo:

```tsx
interface FieldProps {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  rows?: number;
  readOnly?: boolean;
  printPreviewMode?: boolean;
  full?: boolean;
}

export function AcheSwiftField({
  label,
  value,
  onChange,
  rows = 1,
  readOnly,
  printPreviewMode = false,
  full,
}: FieldProps) {
  const displayVal = value?.trim() ? value : (printPreviewMode ? '—' : '');

  return (
    <div className={`as-field ${full ? 'as-full' : ''}`}>
      <label>{label}</label>

      {printPreviewMode ? (
        // MODO PREVISUALIZACIÓN E IMPRESIÓN: Texto limpio sin bordes de formulario
        <div
          className={`as-val ${rows > 1 ? 'as-val-multiline' : ''}`}
          style={{ minHeight: rows > 1 ? `${rows * 20}px` : '22px' }}
        >
          {displayVal}
        </div>
      ) : rows > 1 ? (
        // MODO EDICIÓN MULTILÍNEA: Textarea con auto-expansión sin scrollbars
        <AutoExpandTextarea
          value={value}
          minRows={rows}
          readOnly={readOnly}
          onChange={(e) => onChange?.(e.target.value)}
        />
      ) : (
        // MODO EDICIÓN MONOLÍNEA: Input nativo
        <input
          type="text"
          value={value}
          readOnly={readOnly}
          onChange={(e) => onChange?.(e.target.value)}
        />
      )}
    </div>
  );
}
```

### 5.2 Componente `AutoExpandTextarea.tsx`
El componente debe cumplir estrictamente con el contrato de `PROJECT.md` (Línea 52):

```typescript
export interface AutoExpandTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  minRows?: number;
  maxRows?: number;
}
```

**Mecanismo de Auto-Expansión**:
1. Utiliza `useRef<HTMLTextAreaElement>`.
2. En cada render o evento `onChange`, ajusta dinámicamente `style.height`:
   ```typescript
   useEffect(() => {
     const el = textareaRef.current;
     if (!el) return;
     el.style.height = 'auto'; // Resetea para medir scrollHeight real
     const lineH = 20; // 20px aproximado por renglón
     const minH = (minRows || 2) * lineH;
     const newH = Math.max(minH, el.scrollHeight);
     el.style.height = `${newH}px`;
   }, [value, minRows]);
   ```
3. Estilos CSS intrínsecos: `overflow-y: hidden; resize: none; width: 100%;`.
4. **Beneficio directo**: Cero barras de desplazamiento verticales internas dentro de la caja de texto. Al crecer el campo hacia abajo, el `ResizeObserver` de `LetterSheetCanvas` actualiza el conteo de cuartillas y la posición de los cortes inmediatamente.

### 5.3 Manejo de Casillas de Verificación y Desplegables
- **Desplegables (`<select>`)**: En previsualización e impresión, se renderiza la etiqueta de la opción seleccionada (ej. `Femenino`, `Colisión`, `Particular`) dentro de `.as-val`, suprimiendo la flecha del desplegable.
- **Casillas de verificación (`checkbox`)**: En las secciones de antecedentes patológicos (APP) e IPAS, se sustituyen por glifos tipográficos oficiales AcheSwift:
  - Seleccionado: `☑` (azul marino negrita `#0369a1`).
  - No seleccionado: `☐` (gris suave `#94a3b8`).

---

## 6. Homologación con `AcheSwiftDocumentSheet.tsx` y Otros Formatos

Para garantizar un comportamiento 100% uniforme en todo el sistema:
1. `AcheSwiftDocumentSheet.tsx` (utilizado para Nota de Evolución, Nota de Egreso, Solicitudes de Laboratorio, etc.) actualmente cuenta con la función `Field` y `Block`.
2. Se debe agregar la propiedad `printPreviewMode?: boolean` en `Props` de `AcheSwiftDocumentSheet.tsx`.
3. Ambos componentes compartirán:
   - Idéntica envoltura dentro de `LetterSheetCanvas`.
   - Idéntico comportamiento de salto de página.
   - Idéntico menú de márgenes (`compacto`, `normal`, `amplio`).
   - Idéntica compatibilidad con `window.print()`.

---

## 7. Paquete de Estilos CSS Propuesto para `src/index.css`

Este bloque reemplazará y ampliará las líneas 1473–1513 de `src/index.css`:

```css
/* ==========================================================================
   MEDISWIFT CLINICAL DOCUMENT PRINT & LETTER SHEET STYLES
   Cumplimiento estricto NOM-004 / NOM-024 / AcheSwift Carta (Letter)
   ========================================================================== */

/* Estilos de valor limpio para previsualización e impresión */
.as-doc .as-val {
  padding: 4px 6px;
  font-size: 11.5px;
  line-height: 1.35;
  min-height: 22px;
  color: #0f172a;
  background: transparent;
  white-space: pre-wrap;
  word-break: break-word;
}
.as-doc .as-val-multiline {
  min-height: 48px;
}
.as-doc .as-val-empty {
  color: #94a3b8;
  font-style: italic;
}

@media print {
  @page {
    size: letter portrait;
    margin: 10mm 12mm 12mm 12mm;
  }

  /* 1. Forzar color exacto para mantener fondos azules institucionales */
  * {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  /* 2. Limpieza total de pantalla y eliminación de alturas fijas / overflow */
  html,
  body,
  #root,
  #root > div,
  main,
  .hc-desk,
  .hc-sheet {
    background: #ffffff !important;
    color: #0f172a !important;
    padding: 0 !important;
    margin: 0 !important;
    height: auto !important;
    min-height: 0 !important;
    overflow: visible !important;
    box-shadow: none !important;
    border: none !important;
  }

  /* 3. Ocultar todos los elementos de interfaz, navegación, herramientas y modales */
  header,
  nav,
  aside,
  .print\:hidden,
  .no-print,
  .clinical-editor-toolbar,
  .clinical-command-center,
  .telemetry-glance-bar,
  button,
  [role="dialog"] > div:first-child:not(.print-container) {
    display: none !important;
  }

  /* 4. Hoja clínica LetterSheetCanvas en modo impresión */
  .hc-sheet {
    max-width: 100% !important;
    width: 100% !important;
    margin: 0 auto !important;
    padding: 0 !important;
  }

  /* 5. Prevención de cortes de página desordenados */
  .as-doc .as-header {
    break-inside: avoid !important;
    page-break-inside: avoid !important;
    break-after: avoid !important;
    page-break-after: avoid !important;
  }

  .as-doc .as-sec,
  .as-doc .as-sub,
  .as-doc .as-block-label {
    break-after: avoid !important;
    page-break-after: avoid !important;
  }

  .as-doc .as-field,
  .as-doc .as-grid,
  .as-doc .as-sv,
  .as-doc .as-prio,
  .as-doc .firma-box,
  .as-doc .as-footer {
    break-inside: avoid !important;
    page-break-inside: avoid !important;
  }

  /* 6. Eliminación de bordes de controles web residuales */
  .hc-sheet input,
  .hc-sheet textarea,
  .hc-sheet select {
    border: none !important;
    border-bottom: none !important;
    background: transparent !important;
    color: #0f172a !important;
    box-shadow: none !important;
    outline: none !important;
    resize: none !important;
    padding: 3px 6px !important;
  }

  .hc-sheet textarea {
    height: auto !important;
    overflow: visible !important;
  }
}
```

---

## 8. Conclusión

La arquitectura especificada resuelve de forma integral y definitiva los requerimientos del usuario:
1. Elimina la dependencia de popups `window.open` que los navegadores bloquean.
2. Garantiza que las cajas de texto crezcan dinámicamente sin scrollbars internas en modo edición (`AutoExpandTextarea`).
3. Permite al médico visualizar con fidelidad milimétrica la hoja Carta antes de imprimir (`printPreviewMode`).
4. Reemplaza los controles de formulario por texto tipográfico nítido (`.as-val`) en la previsualización e impresión.
5. Dota a la aplicación de un motor de impresión CSS `@media print` inmune al truncamiento de páginas y cortes arbitrarios de encabezados y firmas.
