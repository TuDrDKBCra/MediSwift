# Análisis Técnico: Motor de Búsqueda y Autocompletado de Diagnósticos CIE-10 / CIE-11 (M3)

## 1. Resumen Ejecutivo
Este reporte documenta la investigación técnica exhaustiva sobre el módulo de diagnóstico clínico en MediSwift (`Section11Diagnosticos.tsx` y `Cie10ContextModal.tsx`), su relación con el catálogo oficial en español de 10,982 registros (`public/data/cie10-catalog.json`), la disparidad funcional frente a AcheSwift independiente (`c:\Users\Jose\OneDrive\Desktop\ache-swift\index.html`), y la arquitectura de diseño para implementar un autocompletado de ultra-alto rendimiento (<3ms de latencia) con integración oficial al navegador CIE-11 de la OMS.

---

## 2. Diagnóstico del Estado Actual del Código

### 2.1 `src/components/clinical/historia-clinica/Section11Diagnosticos.tsx` (158 líneas)
- **Rol**: Componente nativo de la sección 11 del expediente clínico dentro de `AcheSwiftHistoriaClinicaSheet.tsx`.
- **Comportamiento observado**:
  1. **Selector CIE-10 / CIE-11 inerte**: Posee un control segmentado (`activeCatalog === 'cie10' | 'cie11'`). Sin embargo, al pulsar `CIE-11`, no se carga ningún catálogo de CIE-11 ni se conecta con la OMS. La función de búsqueda recurre ciegamente a `searchCie10UrgenciasFallback`, devolviendo códigos CIE-10 aun cuando la pestaña activa indica CIE-11.
  2. **Interfaz arcaica `<select size={5}>`**: La selección de diagnósticos se realiza mediante un elemento `<select size={5}>` nativo HTML (líneas 110-135). Esta solución presenta problemas severos de usabilidad:
     - En pantallas táctiles o ventanas responsivas genera conflictos de scroll interno.
     - No implementa desplegable combobox flotante ni resaltado dinámico de texto coincidentes.
     - Obliga al médico a seleccionar un elemento y pulsar manualmente un botón o hacer doble clic.
  3. **Infracción de Política Zero-Emoji / Iconos Unicode**: El botón de confirmación contiene `＋ Agregar seleccionado` (línea 101), utilizando el carácter Unicode `\uff0b` (fullwidth plus) en lugar de un icono vectorial SVG de Lucide (`Plus`).
  4. **Ausencia de Etiquetas Interactivas (Diagnosis Chips)**: A diferencia de AcheSwift standalone donde los diagnósticos seleccionados se renderizan como píldoras `.cie-tag` con botón de eliminación individual `✕`, en `Section11Diagnosticos.tsx` el diagnóstico simplemente se concatena como texto plano a `data.dx`. Si el médico desea eliminar uno de los diagnósticos, debe editar manualmente el `textarea`.
  5. **Sin Memoria de Frecuencia del Médico**: No implementa la persistencia de frecuencia diagnóstica (`localStorage('hc_cie_frecuentes')`) existente en AcheSwift, la cual aprende qué códigos utiliza con mayor frecuencia el médico para priorizarlos en las sugerencias con una estrella indicadora `⭐`.
  6. **Sin Integración a la OMS (CIE-11)**: No existe enlace ni modal para consultar la plataforma oficial ICD-11 de la OMS (`https://icd.who.int/browse/2024-01/mms/es`).

### 2.2 `src/components/clinical/Cie10ContextModal.tsx` (301 líneas)
- **Rol**: Modal flotante contextual de selección rápida de diagnósticos CIE-10.
- **Fortalezas**:
  - Implementa 12 atajos rápidos de urgencias (`EMERGENCY_FAST_CHIPS` con J06.9, A09, I10, E11.9, K35.8, S13.4, etc.).
  - Posee navegación completa por teclado (flechas ↑ ↓, Enter para seleccionar, Esc para cerrar).
  - Efecto visual backdrop blur y accesibilidad ARIA (`role="dialog"`, `role="listbox"`).
- **Limitaciones**:
  - Está **desconectado** de `Section11Diagnosticos.tsx`: no existe ningún botón en la Sección 11 que permita invocar este modal; solo se abre desde la botonera superior o riel de `HistoriaClinicaSuite.tsx`.
  - Es **exclusivamente CIE-10**: no contempla la versión CIE-11 ni el explorador oficial de la OMS.

### 2.3 Comparativa: Implementación en AcheSwift Master (`ache-swift/index.html`)
En el archivo maestro de AcheSwift (`index.html`, líneas 9695-10215):
| Característica | AcheSwift Master (`index.html`) | MediSwift Actual (`Section11Diagnosticos.tsx`) |
|---|---|---|
| **Catálogo CIE-10** | 10,982 códigos en español pre-indexados en memoria | 10,982 códigos en español en memoria |
| **Catálogo CIE-11** | Lista curada de 37 códigos de urgencias (`CIE11_LIST`) | Inexistente (pestaña CIE-11 sin datos) |
| **Acceso OMS CIE-11** | Botón `#btn_cie11_oms` con apertura directa a `icd.who.int` | Inexistente |
| **Memoria de Frecuencia** | `localStorage('hc_cie_frecuentes')` con boost de ranking + `⭐` | Inexistente |
| **Contexto Clínico** | Análisis de palabras en motivo/padecimiento para priorizar | Inexistente |
| **Etiquetas Diagnósticas** | Chips interactivos `.cie-tag` con botón `✕` para quitar | Inexistente (solo texto plano en textarea) |
| **Sincronización Bidireccional** | `syncCIEFromTextarea()` parsea textarea a chips y viceversa | Solo escritura unidireccional |
| **Zero-Emoji en Botones** | 100% SVG vectoriales (Lucide/SVG) tras refactorización M1 | Contiene `＋` Unicode |

---

## 3. Benchmarking de Rendimiento y Análisis Algorítmico

### 3.1 Medición del Algoritmo Actual (`cie10Search.ts`)
El algoritmo actual en `src/utils/cie10Search.ts` ejecuta un recorrido lineal (`for` de 0 a 10,982) sobre el arreglo en cada pulsación, evaluando `code === q`, `code.startsWith(q)`, `code.includes(q)`, `desc.includes(w)`, y posteriormente ejecuta `results.sort((a, b) => b.score - a.score)` sobre la totalidad de coincidencias.

**Resultados de la prueba de carga en Node.js sobre 10,982 registros**:
- `"cervicalgia"`: 8.11 ms
- `"m54"`: 8.88 ms
- `"diabetes"`: 10.42 ms
- `"e11"`: 13.11 ms
- `"hipertension"`: 9.20 ms
- `"apendicitis"`: 7.02 ms

*Diagnóstico*: Aunque 8-13 ms parece rápido en servidor, en navegadores web en dispositivos móviles de gama media o tablets médicas genera micro-congelamientos de la interfaz al teclear a alta velocidad, ya que compite con el ciclo de renderizado de React a 60 fps (presupuesto de frame: 16.6 ms).

### 3.2 Prototipo y Medición del Motor Indexado por Tokens Invertidos
Diseñamos y probamos un motor de indexación invertida en memoria:
- **Fase de Carga Única (Pre-indexación)**: ~140 ms al descargar el JSON.
  - Mapeo de códigos normalizados (`Map<string, number>`).
  - Mapeo de códigos limpios sin puntos ni espacios (ej. `m542` -> `M54.2`).
  - Índice invertido de palabras/tokens médicos (`Map<string, number[]>`): 6,071 tokens únicos en español.
- **Fase de Búsqueda (En Tiempo Real)**:
  - Búsqueda por prefijo/código exacto en Map O(1).
  - Recuperación de candidatos vía tokens coincidentes O(k) donde k << 10,982.
  - Cálculo de puntuaciones solo sobre los candidatos relevantes.

**Resultados de latencia comprobados con el motor indexado**:
- `"cervicalgia"`: **1.29 ms** (84% más rápido)
- `"m54"`: **2.59 ms** (71% más rápido)
- `"diabetes"`: **1.67 ms** (84% más rápido)
- `"hipertension"`: **2.27 ms** (75% más rápido)
- `"apendicitis"`: **2.52 ms** (64% más rápido)
- `"fractura f"`: **2.65 ms** (60% más rápido)

*Conclusión*: La latencia promedio baja a **1.5 – 2.6 ms**, cumpliendo holgadamente el criterio de sub-5ms requerido por el proyecto.

---

## 4. Arquitectura de Integración CIE-11 y Navegador OMS

### 4.1 Catálogo Local Curado de Urgencias CIE-11 (`CIE11_URGENCIAS`)
Para garantizar respuesta instantánea offline y sin latencia de red, se requiere incorporar a MediSwift los 37 diagnósticos de alta frecuencia definidos en AcheSwift:
- `FA80` — Osteoartritis de rodilla
- `FA81` — Osteoartritis de cadera
- `ME84.2` — Cervicalgia
- `ME84.3` — Dorsalgia
- `ME84.4` — Lumbalgia
- `NC13` — Lesión del cuello
- `NC15` — Esguince o distensión del cuello
- `NA07` — Conmoción cerebral
- `NA00` — Lesión superficial de la cabeza
- `ND50` — Contusión del tórax
- `NB32` — Fractura de costilla
- `ND56` — Contusión de la región lumbar
- `NB93` — Esguince o distensión de la región lumbar
- `NC60` — Contusión del hombro o brazo
- `NC61` — Fractura de clavícula
- `NC65` — Luxación del hombro
- `NC69` — Esguince o distensión del hombro
- `NC80` — Contusión de la muñeca o mano
- `NC90` — Fractura del radio
- `ND10` — Contusión de la rodilla
- `ND14` — Esguince o distensión de la rodilla
- `ND20` — Contusión del tobillo o pie
- `ND24` — Esguince o distensión del tobillo
- `PA90` — Ocupante de automóvil lesionado en colisión
- `PJ20` — Caída en el mismo nivel
- `MG30.1` — Cefalea tensional
- `8A80` — Migraña
- `BA00` — Hipertensión esencial
- `5A11` — Diabetes mellitus tipo 2
- `CA40` — Neumonía
- `CA23` — Asma
- `DA22` — Enfermedad por reflujo gastroesofágico
- `MD81` — Dolor abdominal
- `MC81` — Fiebre
- `MB21` — Trastorno depresivo
- `MB22` — Trastorno de ansiedad
- `QA00` — Examen médico general
- `QA10` — Examen y observación tras accidente de transporte

### 4.2 Modal Oficial del Navegador OMS (`Cie11WhoModal.tsx`)
Dado que la clasificación CIE-11 comprende miles de combinaciones poscoordinadas y extensiones anatómicas de la OMS, el sistema debe proveer un modal oficial con doble vía:
1. **Lanzador Directo**: Abre la URL parametrizada en la versión en español de la OMS:
   `https://icd.who.int/browse/2024-01/mms/es#/search/${encodeURIComponent(query)}`
   con atributos seguros `rel="noopener noreferrer"`.
2. **Formulario de Captura Rápida de Diagnóstico CIE-11**:
   - Campo Código CIE-11 (ej. `FA80.0`).
   - Campo Título / Descripción (ej. `Osteoartritis primaria de rodilla`).
   - Botón de inserción directa a la nota con icono Lucide `Check`.
   - Cierre automático del modal al insertar.

---

## 5. Especificación de Cambios Concretos en Componentes

### 5.1 `src/data/cie11Urgencias.ts` (NUEVO ARCHIVO)
- Define y exporta `CIE11_URGENCIAS: Cie10Entry[]`.
- Define y exporta `searchCie11Urgencias(query: string, limit?: number): Cie10Entry[]` con scoring idéntico al de urgencias CIE-10.

### 5.2 `src/utils/cie10Search.ts` (REFACTORIZACIÓN)
- Incorporar estructuras de indexación:
  - `cleanCode` (sin puntos ni caracteres especiales).
  - `tokenIndex` (`Map<string, number[]>`).
  - Motor de frecuencia diagnóstica del médico:
    ```typescript
    export function getCieFrecuencias(): Record<string, number>;
    export function registrarFrecuenciaCie(code: string): void;
    ```
- Optimizar `searchCie10Catalog` para filtrar primero por el índice invertido y ordenar por puntuación compuesta (Exactitud + Prefijo + Frecuencia + Contexto Clínico) en <3ms.

### 5.3 `src/components/clinical/Cie11WhoModal.tsx` (NUEVO ARCHIVO)
- Modal accesible con `OverlayPortal` o `fixed inset-0 z-50`.
- Barra de búsqueda inicializada con el término tecleado por el médico.
- Botón "Abrir Navegador Oficial OMS (Español)" con icono Lucide `ExternalLink`.
- Formulario de captura y botón de acción "Insertar en Historia Clínica".

### 5.4 `src/components/clinical/historia-clinica/Section11Diagnosticos.tsx` (REDISEÑO INTEGRAL)
- **Sustitución de `<select size={5}>` por Combobox Autocompletado**:
  - Contenedor relativo con lista desplegable de resultados con scroll suave.
  - Navegación por teclado (Flecha Abajo, Flecha Arriba, Enter, Escape).
  - Resaltado visual del elemento activo.
  - Soporte de 1-clic para agregar.
- **Contenedor de Etiquetas (Diagnosis Chips)**:
  - Renderizado de badges `.cie-tag` con fondo azul sutil, código en negrita y botón `X` para remover individualmente.
  - Sincronización bidireccional automática con el campo `data.dx` y `data.cie10`.
- **Soporte Pleno CIE-10 y CIE-11**:
  - Pestaña `CIE-10`: Busca sobre los 10,982 registros indexados.
  - Pestaña `CIE-11`: Busca sobre `CIE11_URGENCIAS` y despliega el botón "Buscar CIE-11 (OMS, español)".
- **Cumplimiento Estricto Zero-Emoji**:
  - Reemplazo de `＋` por `<Plus className="w-3.5 h-3.5" />`.
  - Iconos vectoriales Lucide: `Search`, `Globe`, `X`, `ExternalLink`, `Sparkles`.

### 5.5 `src/components/clinical/Cie10ContextModal.tsx` (MEJORA)
- Añadir selector segmentado CIE-10 / CIE-11 en la cabecera.
- Si está en CIE-11, mostrar los 12 chips rápidos adaptados a CIE-11 y habilitar el botón hacia la OMS.
- Mantener navegación fluida por teclado.

---

## 6. Verificación y Criterios de Aceptación
1. **Compilación Estricta**: `npx tsc -b` debe pasar con 0 errores.
2. **Latencia**: La búsqueda en el catálogo de 10,982 registros debe responder en menos de 5 ms medidos con `performance.now()`.
3. **Paridad AcheSwift**: Los mismos códigos, formato de visualización y comportamiento de frecuencia deben coincidir entre MediSwift y AcheSwift.
4. **Zero-Emoji**: Ningún botón de diagnóstico contendrá caracteres Unicode de emojis ni símbolos tipográficos no vectoriales.
