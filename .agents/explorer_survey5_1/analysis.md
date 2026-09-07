# Análisis Arquitectónico y de Diseño: Interfaz de Historia Clínica en Hoja Continua (Estilo Ache-Swift)

**Autor:** Agente Explorador (explorer_survey5_1)  
**Fecha:** 2026-09-04  
**Objetivo:** Investigar el Requerimiento R1 de ORIGINAL_REQUEST.md para transformar la Historia Clínica (HC) de MediSwift desde una interfaz fragmentada y sobrecargada de tarjetas independientes a un lienzo de documento médico continuo en fondo blanco (estilo Google Docs / hoja clínica física institucional de Hospital Médica de la Ciudad y Ache-Swift).

---

## 1. Resumen Ejecutivo

La investigación comparativa entre el proyecto de referencia **Ache-Swift** (`c:\Users\Jose\OneDrive\Desktop\ache-swift`) y la base de código de **MediSwift** (`c:\Users\Jose\Desktop\Proyectos\MedicaCiudad`) revela un contraste fundamental de paradigma en la experiencia de usuario clínica:

1. **Ache-Swift** implementa un modelo de **documento clínico continuo**:
   - Una sola hoja blanca (`.wrap`, fondo `#ffffff`, sombra sutil `0 4px 20px rgba(15, 40, 70, .08)`, ancho óptimo `1020px`) montada sobre un escritorio neutral (`#f1f5f9`).
   - La estructura interna no usa tarjetas separadas con espacios vacíos; utiliza una **geometría tabular médica integrada** (`.grid`, `gap: 0; border: 1px solid #1F4E79;`) con bandas de encabezado azul marino institucional (`.sec`, `#1F4E79`), sub-bandas de guía (`.sub`, `#2E75B6`), etiquetas compactas celestes (`.field label`, `#D6E3F0`) y campos de entrada limpios que crecen automáticamente (`field-sizing: content`).
   - La navegación es lateral y fluida, manteniendo al médico concentrado en la lectura y redacción descansada del expediente como si fuese una hoja física en su escritorio.

2. **MediSwift actual** (`HistoriaClinicaSuite.tsx`):
   - Sufre de **fragmentación vertical severa**: presenta al médico hasta 6 contenedores superiores apilados (`ClinicalCommandCenter`, `TelemetryGlanceBar`, barra de herramientas de 12 botones, modal de auditoría NOM-004 desplegable, cinta horizontal de 11 botones de sección, encabezado exterior de `HisPanel`, banner de Ache-Swift y barra de guardado/formato).
   - Divide la historia clínica en **11 tarjetas flotantes independientes** (`<section className="p-5 rounded-2xl border bg-white dark:bg-slate-900 shadow-sm space-y-3">`), separadas por grandes huecos (`space-y-6`).
   - Cada tarjeta repite controles internos redundantes (botones de "Limpiar", links de "Llenar Negados", chips de texto), lo que genera saltos bruscos al navegar, distrae la atención visual y rompe la continuidad documental.

3. **Propuesta Arquitectónica**:
   - Consolidar la experiencia en un **lienzo continuo centrado** (`max-w-[1020px] bg-white rounded-lg shadow-md`) con márgenes confortables (`p-8 md:p-12`).
   - Reemplazar las 11 tarjetas aisladas por una **hoja continua médica** con jerarquía visual idéntica a Ache-Swift (encabezados `.sec` en `#1F4E79`, sub-encabezados `.sub` en `#2E75B6`, rejilla clínica continua `gap-0 border border-[#1F4E79]`).
   - Mover la navegación a un **panel lateral izquierdo limpio y no intrusivo** (índice de apartados con indicador de avance y scroll spy suave sin saltos de pantalla).
   - Reducir los controles superiores a una **barra de herramientas médica compacta y contextual** (formato, Autorellenar NEG, cambio de modalidad Adulto/Ped/RN, estado de sincronización y descargas).

---

## 2. Deconstrucción de Ache-Swift: Sistema de Hoja Continua

### 2.1. Arquitectura de Vista y Canvas
En `c:\Users\Jose\OneDrive\Desktop\ache-swift\index.html`:
- **Clase de Vista Activa**: `body.app-view-documento`.
- **Estructura del Shell** (líneas 1605-1623 y 5093-5110):
  ```html
  <div class="app-shell" id="app_shell">
    <div class="app-main">
      <!-- Contexto del paciente sobre el documento -->
      <div class="doc-context-bar no-print" id="doc_context_bar">...</div>
      
      <!-- Hoja Continua de Papel Clínico -->
      <div class="wrap">
        <div id="print-area">
          <div id="doc_hc" class="doc-panel">
            ... todas las secciones clínicas continuas ...
          </div>
        </div>
      </div>
    </div>
    <aside class="doc-sidebar">...</aside>
  </div>
  ```
- **Estilos del Canvas y Hoja** (líneas 1349-1353, 1745-1758):
  - `.app-main`: `background: var(--bg); height: 100%; overflow-y: auto; padding: 6px 12px 20px; overscroll-behavior: contain;`
  - `.wrap`: `max-width: 1020px; margin: 12px auto 32px; background: var(--surface); box-shadow: var(--shadow); border-radius: var(--radius); overflow: hidden;`
  - Variables de color raíz:
    - `--surface: #ffffff;` (Fondo blanco de la hoja)
    - `--bg: #f1f5f9;` (Fondo gris neutro pizarra para descanso ocular)
    - `--shadow: 0 4px 20px rgba(15, 40, 70, .08);` (Sombra de elevación física de papel)
    - `--radius: 8px;` (Bordes redondeados de 8px en pantalla, 0 en impresión)
  - `#print-area`: `padding: 12px 16px 18px;` (Márgenes de trabajo interno de la hoja).

### 2.2. Paleta de Colores y Tokens de Identidad
Ache-Swift respeta de manera estricta la identidad institucional de **Hospital Médica de la Ciudad**:
- `--blue: #1F4E79` — Azul marino institucional profundo. Utilizado en todos los encabezados de sección `.sec`, bordes perimetrales de tablas y tipografía de títulos.
- `--blue2: #2E75B6` — Azul secundario médico. Utilizado en sub-encabezados `.sub` e instrucciones clínicas.
- `--light: #D6E3F0` — Tinte celeste pastel. Utilizado como fondo de las etiquetas de campo (`.field label`, `.row-sys .lab`).
- `--yellow: #F3F8FC` — Blanco aperlado / fondo de contraste sutil utilizado en filas de chequeo (`.checks`, `.row-sys .cont`). A pesar del nombre histórico de la variable, su valor hexadecimal es un azul hielo ultra suave (`#F3F8FC`).
- `--text: #0f172a` — Pizarra 900 de alto contraste y legibilidad descansada.
- `--muted: #475569` — Pizarra 600 para metadatos.
- **Ausencia total de verdes ajenos:** Ache-Swift no utiliza encabezados verdes en sus secciones ni botones incongruentes con la marca; los tonos verdes se reservan exclusivamente para estados de éxito (`.saved`, `.estado-firmado: #059669`).

### 2.3. Jerarquía y Geometría de Secciones
Ache-Swift no coloca las secciones en tarjetas separadas con margen exterior. En su lugar, utiliza un formato de **expediente médico formal continuo**:
1. **Encabezado de Sección (`.sec`)**:
   ```css
   .sec {
     background: var(--blue); /* #1F4E79 */
     color: white;
     font-weight: 700;
     font-size: 12px;
     padding: 4px 8px;
     margin: 8px 0 0;
     border-radius: 2px 2px 0 0;
   }
   ```
2. **Sub-encabezado Orientativo (`.sub`)**:
   ```css
   .sub {
     background: var(--blue2); /* #2E75B6 */
     color: white;
     font-size: 10px;
     padding: 3px 8px;
   }
   ```
3. **Rejilla Tabular Integrada (`.grid`)**:
   ```css
   .grid {
     display: grid;
     gap: 0;
     border: 1px solid var(--blue);
     border-top: none;
   }
   .g2 { grid-template-columns: 1fr 1fr; }
   .g3 { grid-template-columns: 1fr 1fr 1fr; }
   .g4 { grid-template-columns: 1fr 1fr 1fr 1fr; }
   ```
4. **Celdas de Captura (`.field`)**:
   ```css
   .field {
     display: flex;
     flex-direction: column;
     border-right: 1px solid #bcd;
     border-bottom: 1px solid #bcd;
     min-height: 0;
   }
   .field label {
     background: var(--light); /* #D6E3F0 */
     font-weight: 700;
     font-size: 9px;
     padding: 2px 5px;
     color: #1a3a5c;
     text-transform: uppercase;
     letter-spacing: .2px;
     line-height: 1.2;
   }
   .field input, .field textarea, .field select {
     border: none;
     background: #ffffff;
     padding: 3px 6px;
     font-size: 12.5px;
     font-family: inherit;
     width: 100%;
     outline: none;
     resize: none;
     line-height: 1.35;
   }
   .field textarea {
     min-height: 28px;
     field-sizing: content; /* Crece automáticamente según el texto */
   }
   .field input:focus, .field textarea:focus {
     background: #e8f1fa;
     box-shadow: inset 0 0 0 2px rgba(31, 78, 121, .25);
   }
   ```
5. **Filas de Interrogatorio por Sistemas (`.row-sys`)**:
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
   ```
6. **Bloque de Firma y Establecimiento (`.firma-box`)**:
   - Grid `1fr 1fr`, fondo `#EDF3F9`, borde `#1F4E79`, con espacio para sello y firma del médico tratante con su cédula.

---

## 3. Diagnóstico de la Implementación Actual en MediSwift

Archivo analizado: `src/components/clinical/HistoriaClinicaSuite.tsx` (1,934 líneas).

### 3.1. Causas de la Fragmentación y Sobrecarga Visual

| Componente / Elemento Actual | Ubicación en Código | Problema Observado | Impacto en la Experiencia |
|---|---|---|---|
| **Pila de 6 Barras Superiores** | Líneas 626–824 | Se acumulan en vertical: `ClinicalCommandCenter` (627), `TelemetryGlanceBar` (636), barra de 12 botones/selectores (638-760), panel de auditoría desplegado (764-782) y cinta horizontal de secciones (794-822). | Consume entre 350px y 500px de altura de pantalla antes de que el médico pueda leer el primer renglón clínico. |
| **Cinta de Navegación Horizontal** | Líneas 794–822 | 11 botones alargados en un carrusel horizontal con scroll lateral. | Obliga a scrollear horizontalmente para encontrar secciones finales (CIE-10, Plan); compite visualmente con el contenido. |
| **Envoltorio Pesado `HisPanel`** | Líneas 827–874 | `HisPanel` añade un borde grueso de tarjeta, un título gigante con la etiqueta normativa `"Historia clínica NOM-004"`, subtítulo y barra de acciones duplicada (`SectionLockActions`). | Añade una caja de dashboard sobre otra caja, distanciando el diseño de un documento real. |
| **11 Tarjetas Aisladas Flotantes** | Líneas 936–1876 | Cada sección es un `<section id="..." className="p-5 rounded-2xl border ... shadow-sm space-y-3">`. | Fragmenta la historia en 11 "widgets" independientes con `rounded-2xl` y huecos enormes (`space-y-6`), impidiendo la lectura continua tipo documento. |
| **Controles Redundantes Repetidos** | Líneas 982, 1054, 1113, 1177, 1566 | Enlaces como `[Llenar Negados]` y `[Limpiar]` repetidos en 5 tarjetas diferentes, además del botón principal "NEG" de la barra superior. | Desorden visual y botones duplicados que saturan la interfaz. |
| **Menciones Normativas Explícitas** | Líneas 828, 940, 1871 | Textos visibles como `"Historia clínica NOM-004"` y `"NOM-004-SSA3-2012 / NOM-024-SSA3-2012"` en el encabezado y pie de página. | Viola directamente el requisito R3 de ORIGINAL_REQUEST.md. |
| **Saltos Bruscos de Scroll** | Líneas 380–386 | `scrollToSection` usa `el.scrollIntoView({ behavior: 'smooth', block: 'start' })` sobre elementos con alturas variables y barras superiores que los tapan parcialmente. | El usuario experimenta saltos bruscos y desorientación al alternar entre secciones. |

---

## 4. Especificación Arquitectónica: Lienzo de Hoja Continua (Google Docs Style)

Para lograr la paridad visual con Ache-Swift y cumplir R1, MediSwift debe reestructurar `HistoriaClinicaSuite.tsx` adoptando la siguiente arquitectura:

### 4.1. Estructura de Contenedores y Lienzo

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ 1. BARRA DE HERRAMIENTAS CONTEXTUAL SUPERIOR (Sticky · Altura 44px)        │
│ [Adulto|Ped|RN] [Autorellenar NEG] │ [B] [I] [•] [1.] │ [CIE-10] [PDF] [Word]│ [☁️ Guardado] │
├────────────────────────┬────────────────────────────────────────────────────┤
│ 2. PANEL LATERAL       │ 3. LIENZO CONTINUO (Fondo #f1f5f9 · Scroll Suave)   │
│    DE NAVEGACIÓN       │                                                    │
│    (Ancho 220px)       │  ┌──────────────────────────────────────────────┐  │
│                        │  │ 4. HOJA CLÍNICA CONTINUA (Fondo #ffffff)    │  │
│  [Progreso: 85%]       │  │    max-w-[1020px], shadow-md, rounded-lg     │  │
│  ─────────────         │  │                                              │  │
│  1. Identificación     │  │  [Encabezado Hospital Médica de la Ciudad]   │  │
│  2. Motivo Consulta    │  │  1. FICHA DE IDENTIFICACIÓN (Grid azul)      │  │
│  3. Padecimiento Actual│  │  2. MOTIVO DE CONSULTA                       │  │
│  4. Heredofamiliares   │  │  3. PADECIMIENTO ACTUAL                      │  │
│  5. No Patológicos     │  │  4. ANTECEDENTES HEREDOFAMILIARES (AHF)      │  │
│  6. Patológicos & Aler │  │  5. PERSONALES NO PATOLÓGICOS (APNP)         │  │
│  7. Gineco-Obstétricos │  │  6. PERSONALES PATOLÓGICOS Y ALERGIAS (APP) │  │
│  8. Aparatos y Sistemas│  │  7. GINECO-OBSTÉTRICOS (si aplica)           │  │
│  9. Exploración Física │  │  8. INTERROGATORIO POR APARATOS Y SISTEMAS   │  │
│  10. Estudios Auxiliar │  │  9. EXPLORACIÓN FÍSICA Y SIGNOS VITALES      │  │
│  11. Diagnósticos CIE  │  │  10. RESULTADOS DE ESTUDIOS AUXILIARES       │  │
│  12. Pronóstico & Plan │  │  11. DIAGNÓSTICO CIE-10 Y CLÍNICO            │  │
│  13. Médico y Firma    │  │  12. PRONÓSTICO Y PLAN TERAPÉUTICO           │  │
│                        │  │  13. MÉDICO TRATANTE Y FIRMA                 │  │
│                        │  └──────────────────────────────────────────────┘  │
└────────────────────────┴────────────────────────────────────────────────────┘
```

### 4.2. Flujo Secuencial de Secciones Clínicas

1. **Encabezado Oficial del Documento**:
   - Logotipo oficial de Hospital Médica de la Ciudad en SVG/PNG.
   - Título oficial: `"HISTORIA CLÍNICA GENERAL"` (o `"HISTORIA CLÍNICA PEDIÁTRICA"` / `"HISTORIA CLÍNICA DE RECIÉN NACIDO"` según la modalidad activa).
   - Folio del expediente y fecha/hora de elaboración.

2. **Ficha de Identificación del Paciente**:
   - Rejilla continua estilo Ache-Swift (`.grid.g3` / `.g4`):
     - Primer apellido, Segundo apellido, Nombre(s) (separados estrictamente, sin traslapes).
     - Fecha de nacimiento, Edad (cálculo automático), Sexo, Estado civil, Ocupación.
     - Teléfono, Dirección, Correo.
     - Aseguradora / Particular, N° Póliza, N° Siniestro.
     - Alergias destacadas en la ficha inicial.

3. **Motivo de Consulta**:
   - Encabezado `.sec`: `2. MOTIVO DE CONSULTA`.
   - Área de texto continua sin bordes exteriores, auto-ajustable.

4. **Padecimiento Actual (Principio y Evolución)**:
   - Encabezado `.sec`: `3. PADECIMIENTO ACTUAL`.
   - Sub-banda `.sub`: `Inicio, evolución cronológica, características, tratamientos previos y estado actual`.
   - Área de texto amplia, cómoda para redacción narrativa sin restricciones de altura.

5. **Antecedentes Heredofamiliares (AHF)**:
   - Encabezado `.sec`: `4. ANTECEDENTES HEREDOFAMILIARES`.
   - Rejilla 3 columnas (`g3`): Diabetes Mellitus, Hipertensión Arterial, Cardiopatías, Tiroidopatías, Cáncer, Nefropatías, Enfermedades Mentales, Tuberculosis, Asma/Alergias, Otros.

6. **Antecedentes Personales No Patológicos (APNP)**:
   - Encabezado `.sec`: `5. ANTECEDENTES PERSONALES NO PATOLÓGICOS`.
   - Rejilla 2 columnas (`g2`): Hábitos higiénicos, Alimentación, Baño, Vivienda y servicios, Tabaquismo, Alcoholismo, Toxicomanías, Vacunas, Otros hábitos.

7. **Antecedentes Personales Patológicos (APP) y Alergias**:
   - Encabezado `.sec`: `6. ANTECEDENTES PERSONALES PATOLÓGICOS Y ALERGIAS`.
   - Rejilla 2 columnas (`g2`): Cirugías previas, Hospitalizaciones, Diabetes, Hipertensión, Alergias medicamentosas/alimentarias, Traumatismos, Transfusiones, Medicamentos actuales.

8. **Antecedentes Gineco-Obstétricos (AGO)** *(Condicional: solo visible si el sexo es femenino)*:
   - Encabezado `.sec`: `7. ANTECEDENTES GINECO-OBSTÉTRICOS`.
   - Rejilla 4 columnas (`g4`): Menarca, Ciclos/Ritmo, FUM, IVSA, Gestas, Partos, Cesáreas, Abortos, Ectópicos, Parejas, MAC, Menopausia, Papanicolau, FPP.

9. **Módulo Pediátrico / Recién Nacido (RN)** *(Condicional: solo visible si la modalidad es Pediátrico o RN)*:
   - Encabezado `.sec`: `MÓDULO CLÍNICO PEDIÁTRICO / RECIÉN NACIDO`.
   - Datos del tutor, CPN, Semanas de gestación, Tipo de parto, APGAR 1'/5'/10', Silverman, Somatometría neonatal, Tamizajes y vacunas.

10. **Interrogatorio por Aparatos y Sistemas (IPAS)**:
    - Encabezado `.sec`: `8. INTERROGATORIO POR APARATOS Y SISTEMAS`.
    - Estructura `.row-sys` (columna izquierda de 160px con etiqueta celeste `#D6E3F0` y columna derecha con checkboxes comunes en fondo `#F3F8FC` + textarea para detallar hallazgos o escribir NEGADO).
    - Sistemas: Digestivo, Respiratorio, Cardiovascular, Genitourinario, Sistema Nervioso, Músculo-esquelético, Endócrino/Metabólico, Piel y Anexos, Hematológico.

11. **Exploración Física y Signos Vitales / Somatometría**:
    - Encabezado `.sec`: `9. EXPLORACIÓN FÍSICA`.
    - Sub-banda `.sub`: `SIGNOS VITALES Y SOMATOMETRÍA`.
    - Rejilla de Signos Vitales (4 o 8 columnas integradas con unidades sufijas): Peso (kg), Talla (cm), IMC (kg/m² auto-calculado), PA (mmHg), PAM (mmHg auto), FC (lpm), FR (rpm), Temp (°C), SatO2 (%).
    - Áreas de exploración segmentaria: Habitus exterior, Cabeza y cuello, Tórax/Pulmones, Cardiovascular, Abdomen, Extremidades, Neurológico, Columna.

12. **Resultados de Estudios de Laboratorio, Gabinete y Auxiliares**:
    - Encabezado `.sec`: `10. RESULTADOS DE ESTUDIOS DE LABORATORIO Y GABINETE`.
    - Laboratorio clínico, Radiografías, Tomografías, Ultrasonido, Electrocardiograma, etc.

13. **Diagnósticos o Problemas Clínicos (CIE-10 / CIE-11)**:
    - Encabezado `.sec`: `11. DIAGNÓSTICOS O PROBLEMAS CLÍNICOS`.
    - Buscador integrado en español de CIE-10 con selector de códigos rápidos, chips interactivos de diagnósticos añadidos y textarea descriptivo.

14. **Pronóstico y Plan de Manejo Terapéutico**:
    - Encabezado `.sec`: `12. PRONÓSTICO Y PLAN TERAPÉUTICO`.
    - Pronóstico: opciones en botones de radio (`Bueno`, `Regular`, `Malo`, `Reservado a evolución`, `Grave`) + fundamento.
    - Plan de manejo e indicaciones: farmacológico, no farmacológico, estudios solicitados, citas e interconsultas.

15. **Médico Tratante, Firma y Pie Institucional**:
    - Encabezado `.sec`: `13. MÉDICO TRATANTE Y REGISTRO CLÍNICO`.
    - Caja de firma (`.firma-box`): Nombre del médico firmante, Cédula profesional, Especialidad, Fecha y hora de elaboración, Domicilio de la unidad, Línea de firma y sello.
    - Pie estático oficial: Hospital Médica de la Ciudad · Mexicali, B.C. · Confidencial.

---

## 5. Navegación Fluida sin Saltos Bruscos

### 5.1. Mecanismo de Scroll Spy y Navegación Lateral
- **Panel Lateral Fijo / Sticky (`ClinicalDocumentNav`)**:
  - Ancho de 200px a 240px, ubicado a la izquierda del lienzo continuo.
  - Lista vertical de apartados numerados con indicador de estado (icono verde para completo, punto ámbar para parcial, círculo gris para vacío).
  - Barra superior de progreso (`0%` a `100%`) que refleja el avance real del expediente.
- **Scroll Suave y Preciso**:
  - Utilizar `element.scrollIntoView({ behavior: 'smooth', block: 'start' })`.
  - Configurar en CSS `scroll-margin-top: 56px` en cada encabezado de sección `.sec` para evitar que la barra de herramientas superior tape el título de la sección al desplazarse.
- **Detección Bidireccional de Sección Activa (`IntersectionObserver`)**:
  - Utilizar un `IntersectionObserver` vinculado al contenedor de scroll con `rootMargin: '-10% 0px -70% 0px'`.
  - Conforme el médico navega con la rueda del ratón o el teclado, el panel lateral resalta automáticamente la sección en foco sin forzar saltos de vista.

---

## 6. Paridad de Estilos CSS (Clases y Tokens)

Para lograr paridad visual idéntica con Ache-Swift en el código de MediSwift (usando Tailwind y CSS utilitario o módulos CSS):

```css
/* Paleta Oficial Médica de la Ciudad (Estilo Ache-Swift) */
:root {
  --hc-navy-primary: #1F4E79;
  --hc-navy-secondary: #2E75B6;
  --hc-tint-header: #D6E3F0;
  --hc-tint-row: #F3F8FC;
  --hc-canvas-bg: #f1f5f9;
  --hc-paper-surface: #ffffff;
  --hc-text-primary: #0f172a;
  --hc-text-muted: #475569;
  --hc-border-subtle: #bcd0e4;
}

/* Lienzo de Documento Médico Continuo */
.hc-canvas {
  background-color: var(--hc-canvas-bg);
  width: 100%;
  height: 100%;
  overflow-y: auto;
  padding: 16px 24px 48px;
  scroll-behavior: smooth;
}

/* Hoja Blanca Médica (Estilo Google Docs / Papel Físico) */
.hc-sheet {
  max-width: 1020px;
  margin: 0 auto;
  background-color: var(--hc-paper-surface);
  box-shadow: 0 4px 20px rgba(15, 40, 70, 0.08), 0 1px 3px rgba(0, 0, 0, 0.05);
  border-radius: 8px;
  padding: 24px 32px 36px;
  box-sizing: border-box;
}

/* Encabezado Principal de Sección */
.hc-sec-header {
  background-color: var(--hc-navy-primary);
  color: #ffffff;
  font-weight: 700;
  font-size: 12px;
  padding: 5px 10px;
  margin-top: 14px;
  border-radius: 3px 3px 0 0;
  letter-spacing: 0.3px;
  text-transform: uppercase;
  scroll-margin-top: 56px;
}

/* Sub-encabezado de Ayuda / Instrucción */
.hc-sub-header {
  background-color: var(--hc-navy-secondary);
  color: #ffffff;
  font-size: 10.5px;
  padding: 3px 10px;
}

/* Rejilla Tabular Integrada (Sin huecos entre celdas) */
.hc-grid {
  display: grid;
  gap: 0;
  border: 1px solid var(--hc-navy-primary);
  border-top: none;
}

/* Celda de Campo Clínico */
.hc-field {
  display: flex;
  flex-direction: column;
  border-right: 1px solid var(--hc-border-subtle);
  border-bottom: 1px solid var(--hc-border-subtle);
}
.hc-field:last-child {
  border-right: none;
}

/* Título de Campo Celeste */
.hc-field-label {
  background-color: var(--hc-tint-header);
  color: #1a3a5c;
  font-weight: 700;
  font-size: 9.5px;
  padding: 2px 6px;
  text-transform: uppercase;
  letter-spacing: 0.2px;
  line-height: 1.25;
}

/* Entrada de Texto Plana y Cómoda */
.hc-field-input {
  border: none !important;
  background-color: #ffffff;
  padding: 4px 8px;
  font-size: 13px;
  color: var(--hc-text-primary);
  outline: none !important;
  width: 100%;
  font-family: inherit;
  line-height: 1.4;
}
.hc-field-input:focus {
  background-color: #eef5fc;
  box-shadow: inset 0 0 0 2px rgba(31, 78, 121, 0.25);
}

/* Textareas Auto-ajustables */
.hc-field-textarea {
  min-height: 32px;
  resize: none;
  field-sizing: content;
}
```

---

## 7. Mapeo de Componentes y Recomendaciones de Refactorización

### 7.1. Componentes Involucrados
1. `src/components/clinical/HistoriaClinicaSuite.tsx`:
   - Transformar su JSX principal eliminando el envoltorio `HisPanel` y las 11 tarjetas `rounded-2xl`.
   - Incorporar el layout de dos columnas: Columna izquierda (`ClinicalDocumentNav`) y Columna derecha (`hc-canvas` con `hc-sheet`).
   - Reemplazar las 6 barras apiladas por una única barra de herramientas compacta (`ClinicalDocumentToolbar`).
   - Retener intacta toda la lógica de estado: `nota`, `updateField`, `autorellenarNegados`, autoguardado en Firestore, sincronización con `AcheSwiftSyncService` y adaptadores.
2. `src/components/clinical/ClinicalCommandCenter.tsx`:
   - Dejar de renderizarlo como un bloque vertical permanente que ocupa 180px de pantalla.
   - Convertirlo en un menú o modal contextual ("Asistente Clínico") accesible desde un botón en la barra superior.
3. `src/components/clinical/TelemetryGlanceBar.tsx`:
   - Integrar sus métricas fisiológicas directamente en la barra de signos vitales de la hoja de exploración física o como un tooltip flotante opcional, evitando que reste espacio vertical fijo.
4. `src/types/nom004.ts`:
   - Ya contiene la estructura de datos canónica `NotaMedicaNom004`. Mantener total compatibilidad sin alterar nombres de propiedades para no afectar Firestore ni la sincronización con Ache-Swift.

---

## 8. Conclusiones y Próximos Pasos

1. **Viabilidad Técnica:** 100% viable y segura. MediSwift ya cuenta con todos los datos necesarios en `NotaMedicaNom004`, el servicio de sincronización `AcheSwiftSyncService` y las funciones de cálculo somatométrico. La transformación es fundamentalmente de **presentación, ergonomía visual y estructura de canvas**.
2. **Impacto:** Elimina por completo la fatiga visual del médico, sustituyendo un laberinto de tarjetas y barras por una hoja blanca limpia, ágil y con identidad institucional azul marino Médica de la Ciudad.
3. **Puntos Críticos para el Plan de Implementación:**
   - Preservar el autoguardado a Firestore en tiempo real con debounce de 1.5s.
   - Garantizar compatibilidad estricta con la exportación a PDF oficial y Word.
   - Mantener el botón de 1-click **«Autorellenar NEG»** en la barra superior.
   - Realizar la limpieza de menciones "NOM 004, NOM 024" en títulos y leyendas visuales (R3).
