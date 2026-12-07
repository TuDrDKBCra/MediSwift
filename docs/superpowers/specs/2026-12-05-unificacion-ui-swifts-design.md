# Diseño Maestro de Unificación Visual UI/UX: MediSwift + AcheSwift ("Opción A: Clínica Luminosa + PACS Obsidian")

**Fecha:** 2026-12-05  
**Repositorios cubiertos:**
- **AcheSwift (Prioridad AcheSwift-First):** `C:\Users\Jose\OneDrive\Desktop\ache-swift\` y su réplica embebida `MediSwift\public\ache-swift\`
- **MediSwift (HIS / React):** `C:\Users\Jose\Desktop\Proyectos\MediSwift\`
**Referencia visual aprobada:** Opción A del laboratorio visual interactivo ([laboratorio-visual-swifts.html](file:///C:/Users/Jose/.gemini/antigravity/brain/2b74a220-f332-429f-8332-8805545eaee0/laboratorio-visual-swifts.html)), inspirada en la jerarquía de `Stratos AI` + `ASEEMED RX` (`VID-20261204-WA0050.mp4`).

---

## 1. Intención y Por Qué

Unificar visualmente **MediSwift** y **AcheSwift** (*"Los Swifts"*) bajo un mismo lenguaje de diseño limpio, moderno y de baja fricción cognitiva (**"Calma Clínica"**), conservando intactas todas las reglas clínicas, multi-tenant y normativas existentes.

### Problemas visuales reales diagnosticados hoy
1. **Apilamiento excesivo de barras en consulta:** En `UrgenciasWorkspace.tsx` + `HistoriaClinicaSuite.tsx` se llegan a apilar hasta 8 franjas horizontales (`Header`, `HisDashboard`, `PatientBanner`, `HisModuleNav`, `ClinicalCommandCenter`, `TelemetryGlanceBar`, barra de secciones y cabecera de documento) dejando menos de un tercio de pantalla útil para capturar la historia clínica.
2. **Peso tipográfico y bordes duros globales:** `src/theme/hospitalTheme.ts` fuerza `font-bold` / `font-semibold` en `text`, `muted` e `input`, con bordes marcados (`border-slate-300`, `#94a3b8`) y radios pequeños (`rounded-md`). En `SegurosHub.tsx` / `FinanzasTab.tsx` esto produce cajas anidadas dentro de cajas y etiquetas cortadas (`DESCU...`, `TOTAL N...`, `ASEGUR...`).
3. **Saturación cromática y divergencia entre ambos Swifts:** `ache-swift/index.html` usa un rail con degradado azul de 3 tonos (`#0f172a → #1e3a8a → #1d4ed8`) y estilos propios en `#recepcion_panel`, mientras el modo oscuro de MediSwift tiñe todas las tarjetas de azul marino (`#0B1F3A`) en lugar de neutros profundos descansados.
4. **Visor DICOM saturado:** `src/components/dicom/DicomViewer.tsx` abre por defecto en comparativa dual con Atlas Wikimedia, una barra superior de ~20 botones y un panel lateral fijo de 384 px, mientras `BandejaRadiografias.tsx` es una lista `<ul>` plana sin tarjetas de estado ni flujo claro de asociación.

---

## 2. Metas, No-Metas y Anti-Metas

### Metas
- **Unificar piel, tokens y navegación** entre `AcheSwift` y `MediSwift` con la arquitectura visual de la **Opción A**: carcasa luminosa limpia para operación médica (`ASEEMED RX` + `Stratos AI`) y negro puro con dock flotante para el visor PACS (`PACS Obsidian`).
- **Devolver el 75–80% del alto útil** de la pantalla de consulta a la hoja clínica blanca (`.as-doc` / `LetterSheetCanvas`).
- **Airear tarjetas, KPIs, tablas y finanzas** eliminando `font-bold` indiscriminado, bordes duros, cajas redundantes y cualquier texto truncado en KPIs.
- **Preservar 100% el motor White-Label Multi-Tenant** (`DesignTokenProvider.tsx` / `--ms-*` / `--as-*`): el color primario de cada clínica sigue personalizando focos, estados activos y botones primarios.

### No-Metas (Fuera de alcance de este rediseño de UI)
- No agregar módulos funcionales nuevos ajenos al diseño (sin call center telefónico IA, sin bots de WhatsApp, sin flujos nuevos de backend, sin enlaces al digitalizador Fujifilm, respetando `AGENTS.md`).
- No reescribir el formulario de 184 campos de AcheSwift ni cambiar esquemas de Firestore, reglas Zero-Trust, `format-core` o `acheSwiftSyncService.ts`.
- No alterar los formatos PDF oficiales de aseguradoras (Quálitas, Chubb) ni el estándar de impresión Carta (`openAsDocWin` / `AS_PRINT_CSS`).

### Anti-Metas (Fallo aunque compile)
- Cambiar el fondo de la hoja clínica oficial (`.as-doc`, `#print-area`, `LetterSheetCanvas`) a oscuro o con colores: **la hoja siempre es papel blanco**.
- Poner cajas, fondos blancos artificiales o píldoras detrás de los logotipos (`Zero-Box Policy`).
- Introducir emojis Unicode en botones o controles interactivos (`Zero-Emoji Policy`).
- Provocar parpadeo de marca/logo al arrancar (`0.00 ms` Zero-Flash) o romper la ocultación total de chrome cuando AcheSwift corre embebido (`?embed=1` / `html.embed-hc`).
- Mantener la navegación duplicada (barra superior pesada + rail lateral compitiendo al mismo tiempo en escritorio).

---

## 3. Restricciones Inquebrantables (`AGENTS.md`)

1. **Prioridad AcheSwift-First y Paridad 1:1:** Los tokens visuales y cambios del shell maestro de AcheSwift se implementan primero en `C:\Users\Jose\OneDrive\Desktop\ache-swift\`, se replican con hash idéntico en `MediSwift\public\ache-swift\` y se espejan en los componentes React de `MediSwift`.
2. **Validación Visual Previa:** Antes de aplicar código productivo definitivo, validar cada cambio estético contra el laboratorio visual interactivo aprobado.
3. **Accesibilidad y Móvil:** Conservar soporte completo para `data-contrast="high"`, `data-font`, `reduce-motion`, foco visible (`WCAG AA/AAA`), área táctil mínima de `44px` en móvil y navegación móvil (`MobileBottomNav.tsx` y cabecera táctil de AcheSwift).
4. **Cero cambio en contratos de rutas/hooks:** Los `AppSection` de `src/constants/navigation.ts`, permisos `canAccessSection`, atajos de teclado (`Ctrl+K`, `1–5`), y eventos `mediswift:navigate` mantienen compatibilidad total.

---

## 4. Enfoques Considerados y Decisión

En el laboratorio visual se compararon 3 direcciones sobre el estado actual:
- **Opción A — Clínica Luminosa + PACS Obsidian (ELEGIDA por José):** Combina sidebar limpio estilo `ASEEMED RX` + barra superior delgada con buscador píldora + tarjetas accionables `Stratos AI` + expediente con hoja blanca dominante + visor PACS negro puro con dock flotante.
- **Opción B — Minimalismo Extremo Stratos AI:** Descartada por ocultar etiquetas de navegación tras iconos colapsados y sustituir tablas médicas largas por carriles Kanban horizontales.
- **Opción C — Solo Superficies sin mover Navegación:** Descartada porque conservaba el problema estructural de las barras horizontales apiladas arriba del expediente.

---

## 5. Especificación de Diseño Visual (Opción A)

### 5.1 Sistema Unificado de Tokens ("Calma Clínica")

Se unifican las variables CSS en `MediSwift/src/index.css`, `MediSwift/src/contexts/DesignTokenProvider.tsx`, `MediSwift/src/theme/hospitalTheme.ts` y `ache-swift/index.html`:

| Token / Superficie | Modo Claro | Modo Oscuro (Obsidian Neutro) | Uso estricto |
|---|---|---|---|
| `--ms-bg-canvas` | `#F8FAFC` | `#090D16` | Fondo general de la app (sustituye azul `#060E18` en oscuro) |
| `--ms-surface` | `#FFFFFF` | `#111827` | Tarjetas, sidebar, topbar, paneles (sustituye `#0B1F3A` en tarjetas oscuras) |
| `--ms-surface-alt` | `#F1F5F9` | `#182234` | Cajas internas secundarias (`Próxima acción`, cabeceras de tabla) |
| `--ms-border` | `#E2E8F0` | `rgba(255,255,255,0.09)` | Bordes hairline `1px` sutiles (sustituye `#94a3b8` / `#cbd5e1` duros) |
| `--ms-text` | `#0F172A` | `#F8FAFC` | Texto principal (peso `400/500`; nunca `font-bold` forzado) |
| `--ms-muted` | `#64748B` | `#94A3B8` | Etiquetas, subtítulos, metadatos |
| `--ms-primary` (dinámico) | Color del hospital (`#2563EB` default flagship o marca del tenant) | Igual con ajuste de contraste AA | **Solo** en ítem activo, borde de foco, chips activos y CTA primario |

**Política Híbrida Multi-Tenant ("Neutro Limpio en Primera Instancia"):**
- Todas las clínicas y las 12 paletas predefinidas (`THEME_PRESET_PALETTES`, `FLAGSHIP_TENANT.theme` y fallbacks de arranque `0ms`) usan por defecto las superficies neutras de Opción A (`#F8FAFC`/`#FFFFFF` claro y `#090D16`/`#111827` oscuro), pintando únicamente botones CTA, estados activos, anillos de foco y acentos con `--ms-primary`/`--ms-accent`.
- En `GeneralSettingsView.tsx` se conserva un toggle explícito `"Personalizar superficies manualmente"` (`useCustomShellSurfaces?: boolean`, por defecto `false`) que habilita los 4 selectores manuales (`shellBgLight`, `shellSurfaceLight`, `shellBgDark`, `shellSurfaceDark`). Si el flag es `false`, los snapshots heredados con fondos azul oscuro (`#060E18` / `#0B1F3A`) se ignoran automáticamente a favor de Obsidian neutro.
- El token `--as-blue` de las hojas blancas clínicas (`.as-doc` / `#print-area` / `LetterSheetCanvas`) conserva su vínculo con `--ms-primary` (fallback `#1F4E79`) para mantener la identidad institucional del hospital sobre papel blanco `#FFFFFF`.

**Reglas tipográficas y de geometría:**
- Eliminar `font-bold` de `lightTheme.text`, `lightTheme.muted`, `darkTheme.text`, `darkTheme.muted` y `input` en `src/theme/hospitalTheme.ts`.
- Jerarquía: `400` cuerpo/tablas, `500` etiquetas/inputs/botones secundarios, `600` títulos de tarjeta/sección y CTAs, `600 tabular-nums` en KPIs (`24px–30px`).
- Radios unificados: `12px–16px` (`rounded-xl`/`rounded-2xl`) en tarjetas y modales, `10px–12px` en inputs/botones, `9999px` (`rounded-full`) en tabs segmentados y chips de estado.
- **Modo Alto Contraste (`[data-contrast='high']`):** Conserva bordes de `2px` y alto contraste puro como override explícito de accesibilidad cuando el usuario lo activa.

---

### 5.2 Shell Unificado de 2 Zonas (MediSwift + AcheSwift)

Se elimina la duplicación entre barra superior cargada de módulos (`Header.tsx` links horizontales) y panel lateral (`AppSidebar.tsx`).

#### A. En MediSwift (`Header.tsx` + `AppSidebar.tsx` + `App.tsx`)
1. **Barra Lateral Única (`AppSidebar.tsx` — expandida por defecto a `224px` en desktop `>= 1024px`, colapsable a `68px`; colapsada por defecto en tablet `768–1023px`):**
   - Fondo `--ms-surface` con borde derecho `1px solid var(--ms-border)` (sin degradados ni navy pesado).
   - **Cabecera del Sidebar:** `BrandLogo` transparente (`Zero-Box`) + nombre del hospital/clínica + conmutador de sede (solo si `!originLocked` y SuperAdmin/multi-sede; en modo `68px` colapsado abre popover al clic sobre el monograma).
   - **Grupo `Operación` (ítems directos, píldora suave `--ms-brand-soft` con texto `--ms-primary` en activo):**
     - `Inicio` (Tablero / Recepción)
     - `Admisión` (Consulta / Urgencias)
     - `Agenda`
     - `Pacientes`
     - `Imagenología` / `Laboratorio` (o grupo colapsable `Diagnóstico`)
     - `Farmacia` (con badge limpio numérico)
     - `Seguros y Caja`
   - **Grupo `Gestión` (acordeón limpio según permisos):** `Compras`, `Reportes`, `Comunicación`, `Usuarios`, `Consola CEO`.
   - **Pie del Sidebar:** Tarjeta discreta de sede activa + botón de colapsar + menú de usuario (`UserAccountMenu.tsx`, que absorbe el acceso **`Instalar App`** PWA).
2. **Barra Superior Contextual Delgada (`Header.tsx` — `52px–56px`):**
   - Fondo `--ms-surface`, borde inferior `1px solid var(--ms-border)`, texto `--ms-text`.
   - Izquierda: Botón menú móvil (`< 768px`), flechas `< >` (`goBack` / `goForward`), y **breadcrumb contextual** de módulo/sede actual (se retira `<Breadcrumbs />` como franja separada en `App.tsx` y se retiran del header los botones de navegación de módulos que ahora viven únicamente en `AppSidebar`).
   - Centro: Buscador global tipo píldora **`Buscar paciente, folio o estudio… (Ctrl+K)`** que abre `CommandPalette.tsx`.
   - Derecha: Píldora visible de **identidad de turno activa (`identity` + reset rápido)** por seguridad clínica en equipos compartidos, píldora sutil de estado (`En vivo`), toggle rápido **Tema Claro/Oscuro**, botón **Accesibilidad**, y **1 único botón primario** (`+ Nuevo paciente`).
3. **Móvil (`< 768px`):**
   - `MobileBottomNav.tsx` adopta las mismas superficies `--ms-surface` / `--ms-border` y acento `--ms-primary` (manteniendo los 4 accesos directos + panel `"Más"`).

#### B. En AcheSwift Standalone (`ache-swift/index.html` + `mobile-portrait.css`)
- **Modo normal (standalone) — Claro y Oscuro Obsidian:**
  - `#his_patient_bar.app-left-rail`: Sustituir el degradado azul de 3 tonos (`linear-gradient(180deg, #0f172a ...)`) por superficie limpia `--ms-surface` + borde derecho `1px solid var(--ms-border)` con la misma estructura `Operación` (`Pacientes`, `Consulta / Expediente`, `Recepción`, `Farmacia / Recetas`, `Configuración`), botón de anclar/colapsar discreto, interruptor **Modo Claro / Oscuro Obsidian** (`data-theme="dark"` con `--ms-bg-canvas: #090D16`, `--ms-surface: #111827`, `--ms-surface-alt: #182234`) persistido en `localStorage`, y tarjeta inferior de clínica + estado `sync`.
  - Agregar barra superior delgada (`52px`) coordinada con MediSwift con acceso rápido a selector de tema, paleta `Ctrl+K` y `+ Nuevo documento`.
  - `#recepcion_panel` (`Recepción clínica`): Eliminar `.rec-hero` con fondo pesado; transformarlo en cabecera limpia + tira de 4 KPIs planos (`Pendientes`, `Hoy`, `En cola`, `Nube`) + barra de filtros limpia y tarjetas/tabla aireada.
  - **Protección documental estricta:** Incluso cuando AcheSwift Standalone esté en Modo Oscuro Obsidian, `#print-area` y `.as-doc` permanecen estrictamente sobre papel blanco `#FFFFFF` con texto oscuro legible.
- **Modo embebido (`?embed=1` / `html.embed-hc`):**
  - Intacto: el shell completo de AcheSwift (incluido el tema oscuro de la app y toggles de chrome) permanece oculto con `display: none !important` y solo se muestra `#print-area` (la hoja blanca Carta).

---

### 5.3 Inicio, Recepción y Bandejas (`HomeDashboard.tsx`, `PatientsView.tsx`, `BandejaRadiografias.tsx`)

1. **`HomeDashboard.tsx` (Estilo Stratos AI + Agenda):**
   - Subheader limpio (`Nombre de Clínica`, rol, reloj digital discreto sin caja pesada).
   - **Tira superior de 4 KPIs limpios (`HomeDashboard.tsx`, usando solo datos ya cargados en memoria):** `En espera`, `En consulta`, `Activos`, `Pendientes / Caja` (derivados de `patients`, `pharmacyRequests` y `medStock`, **sin** suscripciones nuevas a `radiografias` ni `auxiliary_requests` — *decisión de alcance UI-only*).
   - **Grid principal balanceado (12 columnas):**
     - Izquierda (`5 cols`): Unificación visual de `HomeDailyItinerary.tsx` + `HomeWorklist.tsx` en tarjetas limpias *"Próxima acción"* con chip de prioridad/aseguradora, próxima acción en caja `--ms-surface-alt` y un solo botón de acción (`Atender` / `Abrir`) + tarjeta compacta de disponibilidad de camas (`UrgenciasCensusPanel`).
     - Derecha (`7 cols`): `AgendaCalendar.tsx` restilizado con bordes `--ms-border` suaves (eliminando `--fc-border-color: #64748b`).
   - **Tira horizontal filtrable de etapas** al pie (`Todos`, `En espera`, `En consulta`, `Pendiente Cobro`, `Altas hoy`) que filtra **in-situ** las tarjetas de pacientes de la columna izquierda (con acceso directo opcional a `aseguradoras` en cobro pendiente) — *decisión para mantener paridad con el laboratorio visual sin nuevas rutas*.
2. **`PatientsView.tsx` & `ache-swift` `#historial_panel`:**
   - Barra de búsqueda y filtros dentro de una tarjeta limpia única; tabla respirable con filas de altura cómoda, separadores hairline horizontales únicamente (sin rejilla vertical cargada), chips suaves de estado/triage y menú de acciones discreto.
3. **`BandejaRadiografias.tsx` dentro de `AuxiliaryView.tsx` (Estilo ASEEMED RX, estrictamente UI-only):**
   - Sustituir el `<ul>` plano actual por tarjetas limpias agrupadas visualmente por `studyInstanceUid` cuando exista, mostrando los metadatos ya disponibles en `radiografias` (`patientName`, `patientId`, `studyDate`, `studyDescription`), con buscador local por nombre/ID/estudio.
   - Conservar en la cabecera de la bandeja los botones existentes **`Importar Estudio DICOM`** y **`Visor PACS Avanzado`** (`stone`) con la estética limpia de la Opción A.
   - **Diferido fuera de este alcance UI:** No se agregan en esta fase los flujos de backend ni campos que hoy no existen en `upload_instance.py` (`Asociar a orden`, chip `Pendiente de asociar`, conteo `N/N imágenes comprobadas`, `equipo origen`).

---

### 5.4 Expediente Clínico y Hoja Blanca (`UrgenciasWorkspace.tsx`, `PatientBanner.tsx`, `HisModuleNav.tsx`, `HistoriaClinicaSuite.tsx`)

**Objetivo:** Mantener **máximo 2 franjas delgadas** de navegación arriba de la vista clínica, compactar las barras internas del documento en **1 única fila limpia**, y devolver el **75–80% del alto útil** a la hoja blanca Carta:

1. **Sin `HisDashboard.tsx` ni `<Breadcrumbs />` apilados en consulta:** Al tener paciente activo, el breadcrumb vive en `Header.tsx` y el resumen de censo permanece en Inicio / popover de cola.
2. **`PatientBanner.tsx` Unificado (1 sola fila de ~50 px sobre `--ms-surface`):**
   - Izquierda: Nombre del paciente (`font-semibold`), folio `mono`, chip Triage, **chip de Alergias** (único acento semántico rojo si hay alergias), flechas `Anterior / Siguiente`.
   - Derecha: Selector de estado + botón de flujo siguiente + botones compactos para alternar **`Cola`** (`PatientSidebar`) y **`Herramientas / Datos`** (`PatientQuickToolsRail` existente, que absorbe ficha demográfica ampliada y cama bajo demanda).
3. **`HisModuleNav.tsx` como Selector Segmentado Plano (conservando 100% los IDs de `MODULOS_HIS` y permisos por rol):**
   - Reemplaza la barra `bg-mdc-navy` por una tira ligera sobre `--ms-surface` con píldoras limpias para las 5 pestañas canónicas (`1. Resumen` [`hub`] | `2. Notas y HC` [`nota`] | `3. Órdenes y Recetas` [`solicitudes`] | `4. Resultados` [`resultados`] | `5. Aseguradora y Caja` [`seguros`]), conservando atajos `1–5`, swipe móvil y permisos en `ROLE_CONFIG`.
4. **Hoja Blanca Protagonista + Barra Única de Documento (`HistoriaClinicaSuite.tsx`):**
   - Mantener **1 única barra de acciones de documento limpia** (`Adulto/Ped/RN` + Selector de formato & recuadro de confirmación + `Imprimir / PDF` + `Más ▾` donde se agrupan `NEG`, `Informe médico`, `Herramientas`, `Institución`, `Registros del expediente` y `Márgenes`, en lugar de apilar `ClinicalInstitutionBar`, `PatientDocumentedRecordsPanel` y `LetterSheetCanvas` margin bar encima de la hoja).
   - Mantener `ClinicalCommandCenter` y `TelemetryGlanceBar` accesibles desde el panel lateral colapsable de `Asistente, Signos y Secciones` (coordinado con `ClinicalSectionNavRail.tsx` y `PatientQuickToolsRail.tsx`), dejando el centro libre para la **hoja blanca Carta** (`LetterSheetCanvas` / `AcheSwift` `#print-area`) flotando sobre `--ms-bg-canvas` con `ClinicalEditorToolbar` anclado al pie cuando está activo.

---

### 5.5 Visor PACS / DICOM (`DicomViewer.tsx` → Estética ASEEMED RX Obsidian, UI-only)

1. **Vista por defecto limpia:** Abre en modo **Placa Única (`single`)** sobre negro puro `#000000` con el reporte lateral oculto por defecto (cero Atlas Wikimedia dividiendo pantalla salvo que el médico lo active en `⋯ Más`).
2. **Barra superior mínima (`#090D16`):**
   - Izquierda: Nombre del estudio/paciente + botón de retorno.
   - Centro: **Selector segmentado de 3 píldoras** (**`Visor`** | **`Estudio`** | **`Reporte`**).
   - Derecha: Menú **`Opciones` (`≡`)** con popover limpio usando únicamente las acciones ya existentes hoy en `DicomViewer.tsx`: cambiar motor (**`Visor Multicorte` ↔ `Stone PACS`**), **`Cargar Placa / Serie`**, **`Carpeta TC`**, **`Descargar captura (PNG)`**, **`Comparativa con Atlas`** y **`Cerrar visor`**. *(No se agregan motores de PDF, video MP4 ni rutas URL compartibles en esta fase UI-only).*
3. **Controles flotantes sobre el lienzo (`Visor`):**
   - HUDs discretos y legibles en las esquinas (con opción de ocultarse desde `⋯ Más`). *(Se omiten botones `Deshacer`/`Rehacer` sin motor de historial).*
   - **Dock flotante inferior en 2 niveles (`backdrop-blur-md`, `bg-[#111827]/90`, `border-white/10`):**
     - Nivel superior: Sliders continuos de `Zoom`, `Contraste`, `Brillo`, botones rápidos de ventana (`Estándar`, `Pulmón`, `Hueso`, `Blandos`, `Cerebro`, `RM`) y barra `Corte / Cine` (`< >` + slider + `N / Total` + Play/Pausa + FPS).
     - Nivel inferior: Dock de iconos para las **6 herramientas reales existentes**: `Ventana`, `Mover`, `Zoom`, `Lupa 2.5x`, `Regla`, `Medir ICT`, más el botón **`⋯ Más`**.
   - **Popover `Herramientas` (`⋯ Más`):** Menú flotante con las acciones reales ya implementadas en `DicomViewer.tsx` (`Rotar 90°`, `Invertir LUT`, `Ajustar a pantalla`, `Restablecer`, `Sync visores`, `Comparativa Atlas Dual`, `Descargar captura PNG`).
4. **Pestaña `Estudio`:** Tabla limpia de metadatos DICOM ya decodificados en `metadata` + lista/cuadrícula de los `slices` cargados + botones **`Cargar Placa / Serie`**, **`Carpeta TC`** y **`Muestra didáctica`**.
5. **Pestaña `Reporte`:** Reubica el **Reporte Sistemático ABCDE** y el **Cotejo con Gemini Vision** que antes ocupaban 384 px fijos junto a la placa, conservando los botones `Copiar Nota Estructurada` y `Transferir al Expediente`.

---

### 5.6 Caja y Seguros (`SegurosHub.tsx` + `FinanzasTab.tsx`)

1. **Sustituir los 7 mini-cuadros truncados** (`DESCU...`, `TOTAL N...`, `ASEGUR...`, `CARGO P...`, `POR PAG...`) por un **grid de 4 tarjetas KPI legibles** (`Total Cuenta`, `Cubre Aseguradora`, `Abonado`, `Por Liquidar`) en texto completo `tabular-nums`, sin recortes ni elipsis.
2. **Grid equilibrado de 2 columnas (`7 cols` gestión / `5 cols` vista previa):**
   - Columna izquierda: 2 niveles planos sobre `--ms-surface` (Autorización/Convenio + Tabla de Conceptos/Abonos sin cajas anidadas redundantes).
   - Columna derecha: Vista previa del **Recibo / Estado de Cuenta en hoja blanca Carta** (incluso cuando la app está en Modo Oscuro, alineado con el estándar documental).

---

## 6. Decisiones tomadas y puntos abiertos de alcance

### Decisiones fijadas en esta especificación (criterio UI-only)
- **Alcance estricto de interfaz:** Se omiten en esta fase botones/flujos sin respaldo funcional hoy (`Asociar a orden`, `Pendiente de asociar`, `N/N imágenes comprobadas`, `Deshacer/Rehacer` en PACS, `Ángulo`, `Reflejar`, `Recortar`, `ROI`, `Anotar`, `MPR`, `3D MIP`, exportación PDF/video desde PACS y enlaces URL compartibles), reorganizando limpiamente el 100% de las herramientas reales ya existentes (`Stone PACS`, `Cargar Placa/Carpeta TC`, `Lupa 2.5x`, `Regla`, `Medir ICT`, `ABCDE`, `Gemini Vision`).
- **Sidebar expandido por defecto + identidad visible:** `AppSidebar.tsx` inicia expandido (`224px`) en escritorio `>= 1024px` (colapsable a `68px`); la píldora de identidad de turno activa permanece visible en `Header.tsx` por seguridad clínica; `<Breadcrumbs />` se absorbe en `Header.tsx` y `Instalar App` pasa a `UserAccountMenu.tsx`.
- **Modos de `MODULOS_HIS` intactos:** Se conservan los 5 IDs canónicos (`hub`, `nota`, `solicitudes`, `resultados`, `seguros`) y permisos por rol sin romper roles de laboratorio, imagenología ni aseguradoras.
- **Refactor modular interno:** El implementador define los nombres de subcomponentes al modularizar vistas grandes (ej. dividir `DicomViewer.tsx` en `PacsTopBar`, `PacsFloatingDock`, `PacsToolsPopover`, `PacsStudyTab`, `PacsReportTab`) y preserva los selectores de Playwright existentes en `ache-swift/tests/`.

- **Híbrido Multi-Tenant Neutro por Defecto (`useCustomShellSurfaces`):** Por defecto todas las clínicas y presets usan el fondo neutro limpio (claro `#F8FAFC`/`#FFFFFF`, oscuro Obsidian `#090D16`/`#111827`) y `--ms-primary` pinta solo botones/estados activos/acentos; los 4 selectores manuales de superficie en `GeneralSettingsView.tsx` sobreviven detrás de un opt-in explícito (`useCustomShellSurfaces`, default `false`). `--as-blue` sigue vinculado a `--ms-primary` en la hoja clínica blanca.
- **Modo Oscuro Obsidian en AcheSwift Standalone:** Incluido con toggle Claro/Oscuro en `ache-swift/index.html` respetando papel blanco en `#print-area` y exclusión total en `?embed=1`.

---

*Especificación cerrada y lista para el Plan de Implementación en `docs/superpowers/plans/2026-12-05-unificacion-ui-swifts.md`.*
