# Plan de Implementación: Unificación Visual Swifts (Opción A — Clínica Luminosa + PACS Obsidian)

**Goal:** Unificar visualmente **AcheSwift** (standalone e integrado) y **MediSwift** bajo el sistema de diseño **Opción A ("Clínica Luminosa + PACS Obsidian")**, logrando la limpieza, jerarquía espacial y ergonomía observadas en *Stratos AI* / *ASEEMED RX*, con política multi-tenant híbrida de superficies neutras por defecto, modo oscuro Obsidian en ambos Swifts y preservación absoluta de la hoja clínica blanca.

**Architecture:** Enfoque estricto de capa visual (*UI-only*) siguiendo la regla arquitectónica **AcheSwift-First**: primero se modernizan las variables CSS, el rail, la barra superior y el modo oscuro Obsidian dentro del origen canónico `ache-swift`, se sincronizan hacia `MediSwift/public/ache-swift/` y `public/ache-swift-his/`, y después se aplica la unificación por capas en MediSwift (sistema de tokens + flag híbrido `useCustomShellSurfaces`, shell de 2 zonas, tableros/bandejas, estación de consulta enfocada, visor PACS Obsidian modularizado y caja/seguros). Ninguna tarea altera reglas clínicas NOM-004/024, esquemas de Firestore ni permisos RBAC existentes.

**Tech Stack:** HTML5/CSS3/Vanilla JS (`ache-swift` + Playwright), React 19 + TypeScript 6 + Tailwind CSS 3 + Lucide Icons + Vite 8 (`MediSwift`), Firebase Hosting / Service Workers (`ache-swift/sw.js` y `MediSwift/public/sw.js`).

**Spec:** `docs/superpowers/specs/2026-12-05-unificacion-ui-swifts-design.md`

---

## Global Constraints

1. **AcheSwift-First & Paridad SHA-256:** Toda modificación visual a la hoja o chrome de AcheSwift inicia en `C:\Users\Jose\OneDrive\Desktop\ache-swift\`, pasa su suite de Playwright y se propaga a `MediSwift/public/ache-swift/` y `MediSwift/public/ache-swift-his/` mediante `sync-ache-swift-to-public.mjs` y `snapshot-ache-swift-his.mjs`.
2. **Santuario de Hoja Blanca:** `.as-doc`, `#print-area` y `LetterSheetCanvas` permanecen siempre sobre papel blanco `#FFFFFF` con texto oscuro legible, incluso en Modo Oscuro Obsidian. El token `--as-blue` conserva su vínculo a `--ms-primary` (fallback `#1F4E79`) para respetar el membrete del hospital.
3. **Política Híbrida Multi-Tenant ("Neutro Limpio en Primera Instancia"):** Por defecto (`useCustomShellSurfaces = false`), las 12 paletas y todas las clínicas usan `#F8FAFC`/`#FFFFFF` (claro) y `#090D16`/`#111827` (oscuro Obsidian), pintando solo CTAs, ítem activo, focos y acentos con `--ms-primary`/`--ms-accent`. Valores heredados `#060E18`/`#0B1F3A` sin opt-in explícito se ignoran.
4. **Invariantes de Marca y Ergonomía (`AGENTS.md`):** Logos Zero-Box sin cajitas blancas ni saturación; botones CTA Zero-Emoji (solo Lucide SVG); aislamiento Zero-Flash de `0.00ms` en `index.html`; pesos tipográficos equilibrados (`400/500` cuerpo, `600` títulos; cero `font-bold` global forzado).
5. **Alcance Estricto UI-Only y Presupuesto de Controles:** No introducir flujos sin respaldo funcional actual (`Asociar a orden`, `N/N imágenes comprobadas`, `Deshacer/Rehacer`, `Ángulo`, `Reflejar`, `Recortar`, `ROI`, `Anotar`, `MPR`, `3D MIP`, exportación PDF/video desde PACS o URLs compartibles). Mantener intactos los 5 IDs canónicos de `MODULOS_HIS` (`hub`, `nota`, `solicitudes`, `resultados`, `seguros`), la píldora de identidad de turno en `Header.tsx` y los selectores cubiertos por Playwright (`#his_patient_bar`, `#historial_panel`, `#ache_farmacia_drawer`, `#print-area`).
6. **Cache Bust PWA Dual:** Al cerrar las fases de AcheSwift y MediSwift se incrementan obligatoriamente las versiones de caché de Service Worker (`ache-swift-v207` → `ache-swift-v208` y `mediswift-shell-v217` → `mediswift-shell-v218`).

---

## Review Focus

1. **Zero-Flash & Anulación de Fondos Heredados Oscuros (dueño: Task 3):** Un snapshot previo con `bgDark: "#060e18"` o `shellBgDark: "#0B1F3A"` podría pintarse en el primer milisegundo si `index.html`, `bootBrandingSync.ts`, `useThemeMode.ts`, `useAppConfig.ts` o `DesignTokenProvider.tsx` leen `shellBg*` sin verificar `useCustomShellSurfaces === true`. **Verificador:** `npm run test:isolation` (con caso explícito de legado en `scripts/test-zero-flash-isolation.mjs`).
2. **Supresión Total en `?embed=1` y Geometría `#historial_panel` en AcheSwift (dueño: Task 1 y Task 2):** Añadir una barra superior de `52px` y Modo Oscuro Obsidian en `ache-swift/index.html` no debe filtrar fondos oscuros dentro de `html.embed-hc`, pintar de oscuro `#print-area`, ni empujar `#historial_panel` por debajo de `top < 80px`. **Verificador:** `npm run smoke` + `ui_navigation_a11y.spec.js` + `mobile-flush-embed.spec.js` + `npm run test:ache-swift`.
3. **Seguridad Clínica: Identidad de Turno, Borradores y Roles `MODULOS_HIS` (dueño: Task 4 y Task 6):** Compactar la cabecera (`Breadcrumbs` + `Header`), mover `Instalar App` a `UserAccountMenu` y consolidar controles de `HistoriaClinicaSuite` no debe ocultar el indicador de `identity` activa ni omitir confirmación al cambiar de formato con cambios sin guardar. **Verificador:** `npm test` (`scripts/test-e2e-suite.mjs`) + verificación visual en navegador con `identity` activa.
4. **Superposición de Capas, Hit Targets Móviles y Colapso de Paneles (dueño: Task 4, Task 6 y Task 7):** El dock flotante `PacsFloatingDock` y `PacsToolsPopover` en `DicomViewer.tsx`, los paneles laterales colapsables de `UrgenciasWorkspace`/`HistoriaClinicaSuite`, y `AppSidebar.tsx` (`224px` expandido / `68px` colapsado) deben respetar focus traps, `overflowX <= 2px` y botones táctiles `>= 44px`. **Verificador:** `mobile-flush.spec.js` + inspección visual en `1440x900`, `1024x889` y `390x844`.
5. **Desfase de Caché Service Worker y Espejo Público (dueño: Task 2 y Task 9):** Cualquier edición tardía en `ache-swift` sin re-sincronizar hacia `public/ache-swift/` y `public/ache-swift-his/` o sin subir versiones de `sw.js` romperá `test:ache-swift` o servirá estilos viejos. **Verificador:** `npm run test:all && npm run lint && npm run build`.

---

## Plan de Tareas

### Task 1: AcheSwift Standalone — Tokens neutros, Modo Oscuro Obsidian, Rail, Topbar 52px y `#recepcion_panel`
**Repo:** `C:\Users\Jose\OneDrive\Desktop\ache-swift\`
**Files:**
- Modify: `index.html`
- Modify: `mobile-portrait.css`
- Modify: `tests/ui_navigation_a11y.spec.js`
- Modify: `sw.js` (`CACHE = 'ache-swift-v208'`)

**Interfaces:**
- Tokens CSS en `:root` y `html[data-theme="dark"]` (persistido bajo clave `ache_swift_theme_v1` en `localStorage`): `--ms-bg-canvas`, `--ms-surface`, `--ms-surface-alt`, `--ms-border`, `--ms-text`, `--ms-muted` manteniendo `--blue: #1F4E79` y `#print-area, .as-doc { background: #ffffff; color: #0f172a; }`.
- Controles preservados: `#his_patient_bar` (`position: fixed`), `.lr-branch-panel`, `#historial_panel` (`rect.top < 80px`), `#ache_farmacia_drawer` (`z-index < 1050`), `html.embed-hc`.

**Steps:**
1. En `tests/ui_navigation_a11y.spec.js`, agregar aserción fallida esperada antes de editar: verificar que exista `#btn_ache_theme_toggle`, que activar `html[data-theme="dark"]` pinte el fondo `body` en `#090d16` manteniendo `#print-area` con fondo blanco `rgb(255, 255, 255)`, y que en `/?embed=1` (`html.embed-hc`) la topbar nueva y el rail tengan `display: none`. Confirmar fallo inicial con `npx playwright test tests/ui_navigation_a11y.spec.js --reporter=list`.
2. En `index.html` (`:root`), unificar tokens de superficie clara (`--bg: #F8FAFC`, `--surface: #FFFFFF`, `--ms-surface-alt: #F1F5F9`, `--ms-border: #E2E8F0`, `--text: #0F172A`, `--muted: #64748B`, conservando `--blue: #1F4E79`) y añadir bloque `html[data-theme="dark"]` con superficie Obsidian (`--bg: #090D16`, `--surface: #111827`, `--ms-surface-alt: #182234`, `--ms-border: rgba(255,255,255,0.09)`, `--text: #F8FAFC`, `--muted: #94A3B8`) excluyendo explícitamente `.as-doc`, `#print-area` y sus campos de impresión para conservar papel blanco `#FFFFFF` (y no aplicar clase oscura cuando `html.embed-hc` esté activo).
3. En `index.html` + `mobile-portrait.css`, reemplazar el degradado azul de 3 tonos en `.his-patient-bar.app-left-rail` y `.toolbar` por `var(--surface)` con borde hairline `1px solid var(--ms-border)` y estado activo sutil tintado con `var(--blue)`, añadir barra superior delgada (`52px`, clase `.as-topbar` oculta en `html.embed-hc`) con acceso a `Ctrl+K`, `#btn_ache_theme_toggle` (Claro/Oscuro Obsidian) y `+ Nuevo documento`, ajustando el `padding-top` del área de contenido para garantizar `#historial_panel` `top < 80px`.
4. En `index.html` (`#recepcion_panel` / `.rec-hero`), eliminar el fondo hero pesado de `.rec-hero`, reestructurarlo como cabecera limpia + tira plana de 4 KPIs (`Pendientes`, `Hoy`, `En cola`, `Nube`) con `tabular-nums` + filtros con bordes `1px`, y actualizar `sw.js` a `CACHE = 'ache-swift-v208'`.
5. Verificar en verde ejecutando: `npx playwright test tests/smoke.spec.js tests/ui_navigation_a11y.spec.js tests/mobile-flush.spec.js tests/mobile-flush-embed.spec.js --reporter=list`.

---

### Task 2: Propagación AcheSwift-First al espejo y módulo integrado de MediSwift
**Repo:** `C:\Users\Jose\Desktop\Proyectos\MediSwift\`
**Files:**
- Run: `scripts/sync-ache-swift-to-public.mjs`
- Run: `scripts/snapshot-ache-swift-his.mjs`
- Target synced folders: `public/ache-swift/`, `public/ache-swift-his/`

**Interfaces:** Integridad SHA-256 verificada por `scripts/test-ache-swift-sync.mjs` y exclusión intacta en `?embed=1`.

**Steps:**
1. Sincronizar cambios canónicos desde `ache-swift` hacia MediSwift ejecutando `node scripts/sync-ache-swift-to-public.mjs` y `node scripts/snapshot-ache-swift-his.mjs`.
2. Verificar paridad y ausencia de regresiones de integración con `npm run test:ache-swift`.

---

### Task 3: Sistema de Tokens MediSwift, Política Híbrida (`useCustomShellSurfaces`) y Arranque Zero-Flash `0ms`
**Repo:** `C:\Users\Jose\Desktop\Proyectos\MediSwift\`
**Files:**
- Modify: `src/hooks/useAppConfig.ts`
- Modify: `src/types/tenant.ts`
- Modify: `src/services/tenantService.ts`
- Modify: `src/utils/bootBrandingSync.ts`
- Modify: `src/contexts/DesignTokenProvider.tsx`
- Modify: `src/hooks/useThemeMode.ts`
- Modify: `src/theme/hospitalTheme.ts`
- Modify: `src/index.css`
- Modify: `index.html`
- Modify: `src/views/GeneralSettingsView.tsx`
- Modify: `scripts/test-zero-flash-isolation.mjs`

**Interfaces:**
- Agregar `useCustomShellSurfaces?: boolean` (default `false`) a `AppConfig` (`useAppConfig.ts`), `TenantThemeTokens` (`tenant.ts`) y `BootBrandingEntry` (`bootBrandingSync.ts`).
- `THEME_PRESET_PALETTES`: todas las 12 paletas adoptan `bgLight: '#F8FAFC'`, `surfaceLight: '#FFFFFF'`, `bgDark: '#090D16'`, `surfaceDark: '#111827'` diferenciándose únicamente por `primary`, `navy` y `accent`.
- Función de resolución en `index.html`, `useAppConfig.ts`, `DesignTokenProvider.tsx` y `useThemeMode.ts`: solo lee `shellBg*` / `shellSurface*` / `theme.bg*` si `useCustomShellSurfaces === true`; de lo contrario inyecta `#F8FAFC`/`#FFFFFF` (claro) y `#090D16`/`#111827` (oscuro Obsidian), manteniendo `--as-blue = primary` (fallback `#1F4E79`).

**Steps:**
1. En `scripts/test-zero-flash-isolation.mjs`, agregar un caso de prueba para **Review Focus #1**: simular un `BootBrandingEntry` legado en oscuro con `bgDark: '#060e18'` y `useCustomShellSurfaces: false`, comprobando que el helper/arranque resuelva `--ms-bg-dark` a `#090D16` (Obsidian neutro) y únicamente aplique `#060e18` cuando `useCustomShellSurfaces: true`. Ejecutar `npm run test:isolation` y confirmar fallo inicial antes de implementar.
2. Actualizar `TenantThemeTokens` (`src/types/tenant.ts`), `FLAGSHIP_TENANT.theme` (`src/services/tenantService.ts`), `AppConfig` + `DEFAULT_CONFIG` + los 12 presets de `THEME_PRESET_PALETTES` (`src/hooks/useAppConfig.ts`) y `BootBrandingEntry` (`src/utils/bootBrandingSync.ts`) con los valores neutros de Opción A y el flag `useCustomShellSurfaces: false`.
3. Actualizar `applyAppConfigToDom` (`useAppConfig.ts`), `injectDesignTokensToDOM` (`DesignTokenProvider.tsx`), `applyThemeColor` (`useThemeMode.ts`) y el `<script>` síncrono de arranque en `index.html` para respetar la compuerta `useCustomShellSurfaces === true` sin alterar `--as-blue` ni el aislamiento Zero-Flash multi-tenant.
4. En `src/theme/hospitalTheme.ts` y `src/index.css`, eliminar el `font-bold` global forzado, definir los tokens semánticos de Opción A (`--ms-bg-canvas`, `--ms-surface`, `--ms-surface-alt`, `--ms-border`, `--ms-text`, `--ms-muted`), suavizar los bordes de FullCalendar (`.agenda-calendar .fc`) a hairline `1px solid var(--ms-border)` y limpiar sombras pesadas.
5. En `src/views/GeneralSettingsView.tsx` (bloques `Paletas Institucionales Predefinidas` y `Colores del Tema`), renderizar las tarjetas de paleta mostrando la diferencia de botón/acento primario sobre fondo neutro limpio e introducir el interruptor explícito `"Personalizar superficies manualmente"` (`config.useCustomShellSurfaces`) que muestra/oculta los 4 selectores `shellBgLight`, `shellSurfaceLight`, `shellBgDark` y `shellSurfaceDark`.
6. Verificar con `npx tsc --noEmit` y `npm run test:isolation`.

---

### Task 4: Shell Global de 2 Zonas (`AppSidebar`, `Header` unificado con Breadcrumbs, `UserAccountMenu` y `MobileBottomNav`)
**Repo:** `C:\Users\Jose\Desktop\Proyectos\MediSwift\`
**Files:**
- Modify: `src/App.tsx`
- Modify: `src/components/layout/AppSidebar.tsx`
- Modify: `src/components/layout/Header.tsx`
- Modify: `src/components/layout/Breadcrumbs.tsx`
- Modify: `src/components/UserAccountMenu.tsx`
- Modify: `src/components/layout/MobileBottomNav.tsx`

**Interfaces:**
- `AppSidebar`: ancho expandido por defecto `224px` en desktop `>= 1024px` (colapsable a `68px` persistido en `mediswift_app_sidebar_pinned_v2`), auto-colapsado en `768–1023px` y drawer deslizante `< 768px`, agrupado en **Operación / Gestión / Cuenta**.
- `Header` (`h-14` / `56px`): integra ruta breadcrumb inline en lugar de montar `<Breadcrumbs />` como fila separada, elimina la tira duplicada de navegación en desktop, conserva botones Atrás/Adelante, `Ctrl+K`, `+ Ingreso`, la píldora de `identity` activa con menú de restablecimiento rápido (**Review Focus #3**), y delega PWA Install.
- `UserAccountMenu`: recibe lógica/botón `Instalar App` (`usePwaInstall`) y diálogo de ayuda Safari/Chrome dentro del menú de cuenta.

**Steps:**
1. Refactorizar `AppSidebar.tsx` con superficie limpia `var(--ms-surface)`, borde derecho `1px solid var(--ms-border)`, logo **Zero-Box**, estado por defecto expandido `224px` en `>= 1024px` (auto-colapsado en tablet `768–1023px`), secciones limpias sin cajitas apiladas, indicador de módulo activo con fondo tintado suave `--ms-primary` y ficha fija de clínica/sede al pie.
2. En `Header.tsx` y `Breadcrumbs.tsx`, retirar la tira horizontal duplicada de módulos en desktop, fusionar una variante compacta inline de `Breadcrumbs` en el lado izquierdo del `Header` de `56px`, conservar visible el badge de `identity` de turno y su menú `Restablecer a cuenta titular`, y reubicar el botón + modal `Instalar App` hacia `UserAccountMenu.tsx`.
3. En `App.tsx`, eliminar el montaje apilado de `<Breadcrumbs />` (L842–856) y `<HisDashboard />` en la vista de consulta para entregar verticalidad directa al área de trabajo.
4. En `MobileBottomNav.tsx`, actualizar el estilo de barra inferior y hoja `Más` con los tokens neutros de Opción A preservando targets `>= 44px` y `FOCUS_RING`.
5. Verificar compilación, lint y regresiones con `npx tsc --noEmit && npm run lint && npm test`.

---

### Task 5: Tablero Operativo (`HomeDashboard`), Listado de Pacientes y Bandeja DICOM
**Repo:** `C:\Users\Jose\Desktop\Proyectos\MediSwift\`
**Files:**
- Modify: `src/components/layout/HomeDashboard.tsx`
- Modify: `src/components/layout/HomeWorklist.tsx`
- Modify: `src/components/layout/HomeDailyItinerary.tsx`
- Modify: `src/components/layout/UrgenciasCensusPanel.tsx`
- Modify: `src/views/PatientsView.tsx`
- Modify: `src/components/dicom/BandejaRadiografias.tsx`
- Modify: `src/views/AuxiliaryView.tsx`

**Interfaces:** Mantener las props y consultas Firestore actuales de `HomeDashboard` (`patients`, `pharmacyRequests`, `medStock`) sin listeners nuevos (`radiografias` / `auxiliary_requests` quedan fuera en esta fase UI-only).

**Steps:**
1. En `HomeDashboard.tsx`, `HomeWorklist.tsx` y `HomeDailyItinerary.tsx`, reestructurar el tablero al patrón Stratos luminoso: cabecera de saludo de 1 línea + CTA `Nuevo Ingreso`; tira plana de **4 KPIs** con `tabular-nums` (`En espera`, `En consulta`, `Activos`, `Pendientes / Caja`); grid 7/5 con lista priorizada de tarjetas de acción (bloque `"Siguiente acción"` sobre `--ms-surface-alt`) a la izquierda y `AgendaCalendar` + `UrgenciasCensusPanel` aligerado a la derecha; barra inferior de etapas que filtra en cliente la lista visible sin nuevas suscripciones Firestore.
2. En `PatientsView.tsx`, aplanar contenedores dobles hacia tabla/tarjetas con bordes hairline `1px solid var(--ms-border)`, encabezados ligeros `12px`, folios monoespaciados y etiquetas de triage sin ruido visual.
3. En `BandejaRadiografias.tsx` y `AuxiliaryView.tsx` (**criterio UI-only**), agrupar visualmente las placas por el campo ya existente `studyInstanceUid` en filas limpias estilo PACS (paciente, modalidad, fecha, conteo de series/instancias cargadas en memoria y botón directo `Abrir Visor PACS Avanzado`), conservando `Importar Estudio DICOM` y el acceso a Stone PACS sin agregar controles ficticios.
4. Verificar con `npx tsc --noEmit && npm run lint && npm test`.

---

### Task 6: Estación de Consulta y Hoja Clínica Enfocada (`UrgenciasWorkspace`, `HisModuleNav` y `HistoriaClinicaSuite`)
**Repo:** `C:\Users\Jose\Desktop\Proyectos\MediSwift\`
**Files:**
- Modify: `src/components/layout/UrgenciasWorkspace.tsx`
- Modify: `src/components/layout/PatientBanner.tsx`
- Modify: `src/components/layout/HisModuleNav.tsx`
- Modify: `src/components/layout/PatientSidebar.tsx`
- Modify: `src/components/layout/PatientQuickToolsRail.tsx`
- Modify: `src/components/clinical/HistoriaClinicaSuite.tsx`
- Modify: `src/components/clinical/ClinicalCommandCenter.tsx`
- Modify: `src/components/clinical/TelemetryGlanceBar.tsx`
- Modify: `src/components/clinical/ClinicalSectionNavRail.tsx`
- Modify: `src/components/clinical/LetterSheetCanvas.tsx`

**Interfaces:**
- `HisModuleNav`: mantiene los 5 IDs canónicos de `MODULOS_HIS` (`hub`, `nota`, `solicitudes`, `resultados`, `seguros`), atajos `1–5`, swipe y filtrado por `ROLE_CONFIG`, presentados en una tira segmentada limpia sobre `--ms-surface-alt`.
- `PatientBanner`: barra de `54px` en `--ms-surface` con nombre/folio tabular, alerta de alergia discreta roja si aplica, signos vitales en línea, cama/estado y acciones `Herramientas` y `Salir`.

**Steps:**
1. En `UrgenciasWorkspace.tsx`, `PatientBanner.tsx`, `HisModuleNav.tsx` y `PatientSidebar.tsx`, sustituir las cabeceras oscuras y con degradado por el cintillo único de `54px`, estilizar `HisModuleNav` como selector segmentado limpio respetando los 5 `MODULOS_HIS` y dar a `PatientSidebar` (`200px` colapsable) superficie `var(--ms-surface)` con bordes `1px`.
2. En `HistoriaClinicaSuite.tsx`, consolidar las barras de acciones superiores en una única barra documental sticky (`48px`) con: selector rápido `Adulto / Pediátrica / RN`, selector de formato conectado a la confirmación de borrador existente (**Review Focus #3**), CTA primario `--ms-primary` (`Imprimir / PDF`) y menú `Más ▾` que absorbe `NEG`, `Informe médico`, `Herramientas`, el toggle de `ClinicalInstitutionBar` / `PatientDocumentedRecordsPanel` y el ajuste de márgenes (`Compacto / Normal / Amplio`).
3. Reubicar `ClinicalCommandCenter`, `TelemetryGlanceBar` y `ClinicalSectionNavRail` en paneles/rieles colapsables coordinados junto a `PatientQuickToolsRail.tsx`, asegurando que el lienzo central blanco `LetterSheetCanvas` + `HistoriaClinicaAcheSwift` ocupe `>= 80%` de la altura en desktop y conserve fondo `#FFFFFF` en Modo Oscuro Obsidian.
4. Verificar con `npx tsc --noEmit && npm run lint && npm test`.

---

### Task 7: Modularización y Rediseño PACS Obsidian en `DicomViewer.tsx`
**Repo:** `C:\Users\Jose\Desktop\Proyectos\MediSwift\`
**Files:**
- Modify: `src/components/dicom/DicomViewer.tsx`
- Create: `src/components/dicom/PacsTopBar.tsx`
- Create: `src/components/dicom/PacsFloatingDock.tsx`
- Create: `src/components/dicom/PacsToolsPopover.tsx`
- Create: `src/components/dicom/PacsStudyTab.tsx`
- Create: `src/components/dicom/PacsReportTab.tsx`
- Modify: `src/components/clinical/ImagenologiaTab.tsx`
- Modify: `src/components/clinical/InterpretacionImagenModal.tsx`

**Interfaces:**
- `PacsTab = 'visor' | 'estudio' | 'reporte'`
- `PacsTopBar`: muestra paciente/estudio y contador de corte, conmutador central **`Visor | Estudio | Reporte`**, y derecha con `Stone PACS` + `Cargar Placa` + `Opciones (≡)` (`handleDownloadCapture` PNG, `Carpeta TC`, `Muestra didáctica`, calibración y presets W/L).
- `PacsFloatingDock`: dock flotante de 2 niveles (`rgba(15,23,42,0.88)` + `backdrop-filter: blur(12px)`) con máximo 5 botones principales (`W/L`, `Zoom`, `Pan`, `Regla`, `Herramientas +`), fila inferior contextual (`Cine Play/Pause`, `Atlas Dual`, slider de corte) y apertura de `PacsToolsPopover` para herramientas secundarias reales (`Invertir`, `Rotar`, `Medir ICT`, `Lupa 2.5x`, `Restablecer`).

**Steps:**
1. Extraer la cabecera y las vistas secundarias de `DicomViewer.tsx` hacia `PacsTopBar.tsx`, `PacsStudyTab.tsx` (tabla de `metadata` DICOM decodificada, lista de `slices`, `Cargar Placa / Serie`, `Carpeta TC`, `Muestra didáctica`) y `PacsReportTab.tsx` (checklist `ABCDE` + cotejo `Gemini Vision` con `Copiar Nota Estructurada` y `Transferir al Expediente`, eliminando la columna fija de `384px` en modo Visor).
2. Extraer la barra flotante `PacsFloatingDock.tsx` y el popover `PacsToolsPopover.tsx` exponiendo exclusivamente herramientas reales existentes en `DicomViewer.tsx` (omitiendo funciones no implementadas según Restricción Global #5), con foco visible y cierre con `Escape` (**Review Focus #4**).
3. En `DicomViewer.tsx`, `ImagenologiaTab.tsx` y `InterpretacionImagenModal.tsx`, acoplar el lienzo `#000000` al `~85%` del área visible sobre el marco Obsidian `#090D16` / `#111827`, garantizando `Zero-Overflow` en `1440x900`, `1024x889` y `390x844`.
4. Verificar con `npx tsc --noEmit && npm run lint && npm test`.

---

### Task 8: Caja, Seguros y Vistas Secundarias (`SegurosHub`, `FinanzasTab`, `ReportsView`, `HisPanel`)
**Repo:** `C:\Users\Jose\Desktop\Proyectos\MediSwift\`
**Files:**
- Modify: `src/components/clinical/SegurosHub.tsx`
- Modify: `src/components/clinical/FinanzasTab.tsx`
- Modify: `src/views/ReportsView.tsx`
- Modify: `src/components/ui/HisPanel.tsx`

**Interfaces:** Grid responsive de 4 KPIs (`Total Cuenta`, `Cubre Aseguradora`, `Abonado`, `Por Liquidar`) con números `tabular-nums` completos sin `text-overflow: ellipsis` + grid 7/5 con hoja blanca Carta intacta a la derecha.

**Steps:**
1. En `SegurosHub.tsx` y `FinanzasTab.tsx`, reemplazar los 7 mini-recuadros truncados (`DESCU...`, `TOTAL N...`) por el grid legible de **4 tarjetas KPI** (`--ms-surface`, `1px solid var(--ms-border)`), aplanar la columna izquierda (7 cols) en dos bloques limpios (Autorización/Convenio + Tabla de Conceptos/Abonos) y asegurar que la columna derecha (5 cols) mantenga la vista previa de recibo/estado de cuenta sobre hoja blanca `#FFFFFF` aun en Modo Oscuro Obsidian.
2. En `HisPanel.tsx` y `ReportsView.tsx`, homologar tarjetas, bordes hairline `1px` y pesos tipográficos (`400/500/600`) con Opción A.
3. Verificar con `npx tsc --noEmit && npm run lint && npm test`.

---

### Task 9: Cache Bust Final PWA, Suite Completa y Auditoría Visual Chrome (Claro + Obsidian + Móvil)
**Repos:** `ache-swift` + `MediSwift`
**Files:**
- Modify: `C:\Users\Jose\Desktop\Proyectos\MediSwift\public\sw.js` (`CACHE = 'mediswift-shell-v218'`)
- Verify sync parity: `MediSwift/scripts/sync-ache-swift-to-public.mjs` & `MediSwift/scripts/snapshot-ache-swift-his.mjs`

**Steps:**
1. Incrementar `CACHE` en `MediSwift/public/sw.js` a `'mediswift-shell-v218'` (y confirmar `'ache-swift-v208'` ya aplicado y sincronizado desde Task 1/Task 2).
2. Ejecutar verificación completa de regresiones y build en **AcheSwift**:
   `npx playwright test tests/smoke.spec.js tests/ui_navigation_a11y.spec.js tests/mobile-flush.spec.js tests/mobile-flush-embed.spec.js tests/tools-panel-and-autosave.spec.js --reporter=list`
3. Ejecutar verificación completa en **MediSwift**:
   `npm run test:all && npm run lint && npm run build`
4. Realizar barrido visual real en navegador con Chrome DevTools (capturas de pantalla en `1440x900`, `1024x889` y `390x844`, tanto en Modo Claro como en Modo Oscuro Obsidian) validando:
   - `Inicio` (Stratos luminoso y Obsidian sin azul sucio `#060E18`),
   - `Pacientes` y `BandejaRadiografias`,
   - `Urgencias` + `HistoriaClinicaSuite` (cintillo `54px`, barra única `48px`, `identity` visible, **hoja Carta `#FFFFFF`**),
   - `DicomViewer` (`Visor` 85% negro puro + `PacsFloatingDock` + `Estudio` + `Reporte` ABCDE/Gemini),
   - `SegurosHub` + `FinanzasTab` (4 KPIs sin truncamiento + recibo blanco),
   - `AcheSwift Standalone` (Claro, Obsidian Oscuro y `?embed=1` limpio).

---

## Verificación Global de Cierre

- `ache-swift`: Playwright `smoke` + `ui_navigation_a11y` + `mobile-flush` + `mobile-flush-embed` + `tools-panel-and-autosave` en verde (`0` pageerrors, `0` 404).
- `MediSwift`: `npm run test:all` (`test:isolation` + `test:e2e-suite.mjs` + `test:ache-swift`), `npm run lint` y `npm run build` en verde (`0` errores TS/ESLint).
- Comprobación explícita de todos los puntos de `Review Focus` #1–#5 y cero archivos pendientes fuera de especificación.
