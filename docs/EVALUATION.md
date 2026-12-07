# Evaluación Integral de MediSwift / AcheSwift

**Última actualización:** 2026-12-07  
**Alcance:** `MediSwift` (`main`, https://mediswift-hospital.web.app) y `AcheSwift` (`main`, https://ache-swift.web.app).

---

## 1. Resumen Ejecutivo
- **Objetivo:** Auditar y cerrar pendientes de rendimiento (*code-splitting*), accesibilidad (*a11y*), seguridad (`firestore.rules` / `storage.rules`), documentación operativa y paridad entre **MediSwift** y **AcheSwift**.
- **Metodología:** Inspección directa de código, auditoría automatizada con Chrome DevTools MCP + Lighthouse, revisión de reglas Firebase con el checklist `firebase-security-rules-auditor`, medición de *chunks* de Vite y ejecución de suites de regresión.

---

## 2. Cumplimiento de Reglas del Proyecto
| Regla | Cumplida | Comentario |
|---|---|---|
| **AcheSwift-First y Paridad 1:1** | ✅ | Cambios en `ache-swift` validados con Playwright y sincronizados 1:1 hacia `public/ache-swift/` y `public/ache-swift-his/`. |
| **Zero-Emoji en Botones** | ✅ | Controles e iconos exclusivamente con Lucide SVG. |
| **Zero-Box en Logos** | ✅ | `BrandLogo` transparente (`plain`) y `SplashScreen` actualizado a fondo Obsidian `#090D16`. |
| **Aislamiento Multi-Tenant** | ✅ | `/institutions/{institutionId}/...` + `ms:v2:${institutionId}:*` verificado por `test-zero-flash-isolation.mjs` (13/13). |
| **NOM-004 / NOM-024** | ✅ | Hoja clínica blanca (`LetterSheetCanvas` / `.as-doc`), ventana de gracia de 30 min, bitácora append-only y soft delete. |
| **Despliegue Dual Hosting** | ✅ | Documentado en [README.md](file:///c:/Users/Jose/Desktop/Proyectos/MediSwift/README.md) y ejecutado sobre ambos proyectos Firebase Hosting. |

---

## 3. UI/UX y Consistencia Visual (Opción A)
- **Clínica Luminosa + PACS Obsidian:** Unificación completa en ambos Swifts (`--ms-bg-canvas: #F8FAFC` / `#090D16`, `--ms-surface: #FFFFFF` / `#111827`, `--ms-border`, peso tipográfico equilibrado `400/500/600`).
- **SplashScreen (`src/components/SplashScreen.tsx`):** Fondo oscuro actualizado de `#0f1f33` a `var(--ms-bg-canvas, #090D16)` para eliminar el tono marino residual al iniciar sesión en modo oscuro.

---

## 4. Auditoría de Accesibilidad (a11y)
Ejecutada con Chrome DevTools MCP y Lighthouse (`desktop` navigation/snapshot) más verificación DOM de inputs huérfanos, botones sin nombre accesible y jerarquía de encabezados.

### 4.1 MediSwift (`http://127.0.0.1:4173` — Login y Sesión Demo)
- **Lighthouse Accessibility:** **100** (Best Practices: **96–100**).
- **Correcciones aplicadas:**
  - `src/components/LoginScreen.tsx`: promovido `Acceso al Sistema Hospitalario` a `<h1>` (faltaba `h1`), eliminado `tabIndex={-1}` del botón "Ver contraseña" con área táctil `min-w-[44px] min-h-[44px]`, `<select>` de sede subido de `38px` a `min-h-[44px]`, botones Demo/Instalar subidos de `40px` a `min-h-[44px]`, y `<label>` de recordar usuario ajustado a `min-h-[44px]`.
  - `src/components/layout/Header.tsx` y `src/components/UserAccountMenu.tsx`: resueltas 3 advertencias de `label-content-name-mismatch` alineando el texto accesible con el texto visible y marcando `<kbd>Ctrl+K</kbd>` e iniciales con `aria-hidden="true"`.

### 4.2 AcheSwift (`https://ache-swift.web.app/#/pacientes`)
- **Lighthouse Accessibility inicial:** **85** (Best Practices: **100**).
- **5 hallazgos reales detectados y corregidos en `ache-swift/index.html` y `farmacia-rx-engine.js` (`sw.js` → `ache-swift-v209`):**
  1. `aria-hidden-focus`: `#ache_farmacia_drawer` y `#ache_posology_modal` mantenían hijos enfocables dentro de `aria-hidden="true"` al estar cerrados → agregado atributo `inert` mientras permanecen cerrados.
  2. `color-contrast`: `--ms-muted: #64748B` sobre `--ms-surface-alt: #F1F5F9` daba **4.34:1** (< 4.5:1) en 13 nodos → ajustado a `#475569` en modo claro (**7.05:1** sobre `#F1F5F9`).
  3. `label-content-name-mismatch`: 6 botones (`btn_nav_menu`, `btn_nav_doc`, `btn_nav_rec`, `btn_nav_farmacia`, `btn_nav_config`, `btn_topbar_cmd_palette`) tenían `aria-label` distinto al texto visible → eliminado `aria-label` redundante y marcado `.lr-nav-hint` / `<kbd>` con `aria-hidden="true"`.
  4. `label`: `#desde_filter_hist`, `#hasta_filter_hist` y `#chk_hist_master` sin etiqueta asociada → añadidos `for="..."` y `aria-label`.
  5. `landmark-one-main`: faltaba landmark principal → agregado `role="main"` a `#recepcion_panel`, `#config_panel`, `#historial_panel` y `#app_shell`.

---

## 5. Auditoría de Seguridad – Firestore Rules y Storage Rules
Revisión de `firestore.rules` (1,094 líneas) y `storage.rules` (195 líneas) en modo lectura sin despliegue de reglas a producción.

- **Paridad SHA-256:** Idéntica (`31591575C545EF3E6BE234B66C17280BA69D3CF785B0184BE134849540986850` en `firestore.rules` y hash idéntico en `storage.rules` entre `MediSwift` y `ache-swift`).
- **Controles verificados en el árbol canónico (`/institutions/{institutionId}`):**
  - Aislamiento por clínica con `isInstitutionEmployee(institutionId)` y RBAC por rol en `/employees/{uid}`.
  - Bloqueo explícito de auto-escalamiento en `/employees/{uid}` (`role`, `activo`, `institutionId`, `uid` y flags administrativos inmutables en self-update).
  - Gobernanza `isSuperAdmin()` restringida a Custom Claim `superadmin == true` o `/platform_admins/{uid}` activo.
  - Cumplimiento NOM-004 en `clinicalDocuments` y `clinicalNotes`: ventana de gracia única de **30 minutos** contra `request.time`, validación de tipos/tamaños/overlay, `allow delete: if false`, subcolección `/revisions/{n}` append-only y `/audit_logs/{id}` inmutable (`allow update, delete: if false`).
  - Motor de aseguradoras (`/insurers/{id}`) con control optimista `revBumped()` e inmutabilidad de versiones `published`.
- **Riesgos residuales conocidos (transicionales por compatibilidad):**
  - *Moderado:* `/institutions/{institutionId}/patients/{patientId}`, `/config/{configId}` (`get`), `/staff/{staffId}`, `/ache_queue/{id}` y `/audit_logs/{id}` (`create`) conservan `|| isSignedIn()` para estaciones AcheSwift con `signInAnonymously()`.
  - *Moderado:* Se conservan reglas transicionales en colecciones raíz (`/patients`, `/mediswift_patients`, `hosp_*_patients`, `/settings/{docId}`, `/hc_pacientes_global`, `/cola_recepcion`, `/hc_papelera`) hasta completar el retiro del esquema pre-Lote 7/11.
  - *Nota `storage.rules`:* Árbol canónico `/institutions/{institutionId}/...` con límites de tamaño (2–40 MB) y validación MIME; rutas legacy conservadas temporalmente.

---

## 6. Rendimiento y Optimización de Bundle (*Code-Splitting*)
Se convirtió a `React.lazy` + `Suspense` la carga de vistas y componentes pesados que estaban acoplados al *entry bundle*:
- `src/components/layout/AppMainContent.tsx`: `SegurosHub`, `UrgenciasWorkspace`.
- `src/components/layout/UrgenciasWorkspace.tsx`: `ResultadosTab`, `OrdenesYRecetasTab`, `SegurosHub`, `Nom004Tab`.
- `src/components/clinical/ResultadosTab.tsx`: `DicomViewer`.
- `src/App.tsx`: `PublicKioskView`, `PublicPortalView`, `HospitalBrandingModal`, `VisualInspectorTool`.

| Métrica (`dist/assets/`) | Antes | Después | Reducción |
|---|---:|---:|---:|
| Bundle principal (`index-*.js`) | 1,508.7 KB | **543.2 KB** (144.76 KB gzip) | **-64.0%** |
| Warnings de tamaño de Vite (>1,200 KB) | Sí | **0** | Resuelto |

Chunks separados bajo demanda: `SegurosHub` (~122.6 KB), `UrgenciasWorkspace` (~116.9 KB), `ResultadosTab` (~90.2 KB), `DicomViewer` (~80.1 KB), `HospitalBrandingModal` (~48.6 KB), `OrdenesYRecetasTab` (~36.6 kB), `PublicKioskView` (~21.4 kB), `VisualInspectorTool` (~12.5 kB), `PublicPortalView` (~7.5 kB), `Nom004Tab` (~4.7 kB).

---

## 7. Verificación de Suites Automatizadas
- `npx tsc -b`: **0 errores**.
- `npm run test:isolation`: **13/13** en verde.
- `npx tsx scripts/test-ache-swift-sync.mjs`: **59/59** (100%) en verde.
- `npx tsx scripts/test-print-architecture-parity.mjs`: **7/7** en verde.
- `npx tsx scripts/test-patient-delete-sync.mjs`: **5/5** en verde.
- `npx tsx scripts/test-e2e-suite.mjs`: **62/65** en verde (3 fallos pre-existentes `TC-52/54/55` porque `DEFAULT_STAFF_MEMBERS` fue vaciado en Lote 6 bajo la regla Zero-Dummy).
- `AcheSwift` Playwright: `smoke.spec.js` (**2/2**), `ui_navigation_a11y.spec.js` (**3/3**). *(3 specs legacy de `mobile-flush*` y 1 de `tools-panel` esperan llaves/rutas anteriores a multi-tenant).*

---

## 8. Pendientes Pausados (Requieren Aprobación Explícita)
1. **Cloud Functions IA (`functions/`):** Despliegue del motor Gemini/Vertex AI para mapeo de aseguradoras (bloqueado por `deploy:NO-USAR-SIN-APROBACION` y revisión de `docs/insurer-engine/IA-MAPEO.md`).
2. **Adaptador Hito A en AcheSwift:** Conexión de `docs/insurer-engine/ADAPTADOR-ACHESWIFT.md`.
3. **Endurecimiento final de `firestore.rules`:** Retiro de bloques legacy raíz y de `|| isSignedIn()` cuando todas las estaciones AcheSwift usen cuentas nominales por institución.
4. **Lint global (`npm run lint`):** Saneamiento gradual de errores pre-existentes de ESLint en `cloudflare-agents/` y archivos legacy de `src/`.
