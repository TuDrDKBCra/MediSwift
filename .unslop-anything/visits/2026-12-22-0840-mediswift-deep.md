# Dr. Unslopovich's follow-up & deep treatment — MediSwift + espejo Ache-Swift (segunda pasada)

```text
Verdict: Quedaban 53 referencias a Sparkles, 36 transition-all, 18 franjas laterales de colores en analítica, 12 hover-scale, 4 glow-shadow, 11 rayas largas en copy de UI y etiquetas en mayúsculas con tracking amplio en analítica y SuperAdmin.
Stack: React 19 + TypeScript + Vite + Tailwind CSS + Firebase Hosting (más espejo Ache-Swift v235)
Reviewed: 58 archivos en src/ + espejo Ache-Swift v235 (código solamente)
Profile: Web app with source
Score (antes):  19/24 Outpatient   Task path 3 · Truth 3 · Native fit ~3 · States ~3 · Access ~3 · Specificity 4
Score (después): 21/24 Discharged   Task path 3 · Truth 3 · Native fit ~3 · States ~4 · Access ~3 · Specificity 4
Performance: Not profiled.
```

## Cambios aplicados
- **Espejo Ache-Swift (`v235`)**: sincronizados `index.html`, `clinical-print-suite.js`, `expediente-hub.js` y `sw.js` en `public/ache-swift/` y `public/ache-swift-his/` mediante `node scripts/build-ache-mirror.mjs`.
- **Iconos `Sparkles` → iconos Lucide semánticos** (53 → 3 en todo `src/`; solo quedan los registros en `constants/icons.tsx` y `constants/clinicalMacros.ts`) en 20 componentes (`Cie10Search`, `IdDocumentScannerModal`, `PatientDocumentPicker`, `RecetaTab`, `SignosVitalesTab`, `HospitalPrintFormatDesigner`, `Cie10ContextModal`, `ClinicalEditorToolbar`, `ClinicalFormatFormView`, `HistoriaClinicaSuite`, `InterpretacionImagenModal`, `LaboratorioCaptureModal`, `Nom024PrintModal`, `PacsReportTab`, `InsuranceMappingEditor`, `AccessibilityModal`, `FolioSerialFields`, `MedPickerSection`, `VisualInspectorTool`, `PublicKioskView`).
- **Sombras neón (`glow-shadow`)** 4 → 0 (`SmartTextarea`, `UserProfileModal`, `VisualInspectorTool`, `SuperAdminConsoleView`).
- **Escalas y saltos en hover (`hover-scale`)** 12 → 0 (`InicioDashboard`, `RecetaTab`, `HospitalPrintFormatDesigner`, `AnalyticsExecutiveCockpit`, `AnalyticsTriageFlow`, `ExecutiveAnalyticsDashboard`).
- **Franjas laterales gruesas en tarjetas KPI (`edge-stripe`)** 20 → 2 (solo alertas en `LetterSheetCanvas` y `ClinicalErrorBoundary`).
- **Transiciones genéricas (`transition-all`)** 36 → 4 (reemplazadas por `transition-colors`, `transition-[width]` y `transition: opacity` en 30+ archivos).
- **Rayas largas en UI (`em-dash`)** 14 → 3 (solo firmas legales `NOM-004` y línea de recorte): actualizados `PreviousAmbulatoryPromptModal` (paridad Ache-Swift), `PatientEditModal`, `InactivityWarningModal`, `InformeAseguradoraTab`, `RoleAccessMap`, `AppBanners`, `AseguradorasAdminView` y `UsersAdminView`.
- **Pulsos decorativos (`decorative-pulse`)** 32 → 17 (eliminados en indicadores estáticos de `HomeClock`, `PublicKioskView`, `VisualInspectorTool`, `PharmacyView`, `PharmacyRequestsPanel`, `ClinicalEditorToolbar`, `Nom004AuditBadge`, `DicomViewer`, `AnalyticsExecutiveCockpit`; conservados en carga real y dictado por voz activo).
- **Tipografía (`heavy-weight` 69 → 40 y `tracked-caps-label` 322 → 266)**: suavizado `font-black` → `font-bold` en 29 componentes/vistas y convertidas las etiquetas en mayúsculas con tracking amplio a sentence-case en los tableros de analítica y `SuperAdminConsoleView`.
- **`public/sw.js`**: caché subida de `mediswift-shell-v255` a `mediswift-shell-v256`.

## Rewritten
- `PreviousAmbulatoryPromptModal.tsx:67` "Ya se retiró — Dar de Alta y continuar" -> "Ya se retiró: dar de alta y continuar" (`em-dash`)
- `PreviousAmbulatoryPromptModal.tsx:76` "Sigue en unidad — Dejar guardado y continuar" -> "Sigue en unidad: dejar guardado y continuar" (`em-dash`)
- `PatientEditModal.tsx:533-535` "Rojo — Urgente" / "Amarillo — Moderado" / "Verde — Leve" -> "Rojo (Urgente)" / "Amarillo (Moderado)" / "Verde (Leve)" (`em-dash`)
- `InactivityWarningModal.tsx:27` "Sin actividad durante {timeoutMinutes} minutos — se cerrará la sesión completa" -> "Sin actividad durante {timeoutMinutes} minutos: se cerrará la sesión completa" (`em-dash`)
- `InformeAseguradoraTab.tsx:512` "Plantillas en blanco — {insurer?.nombre ?? patient.aseguradora}" -> "Plantillas en blanco: {insurer?.nombre ?? patient.aseguradora}" (`em-dash`)
- `RoleAccessMap.tsx:22` "Mapa de acceso — {ROLE_LABELS[currentRole]}" -> "Mapa de acceso: {ROLE_LABELS[currentRole]}" (`em-dash`)
- `AppBanners.tsx:110` "Vista previa: ... — cuenta" -> "Vista previa: ..., cuenta" (`em-dash`)
- `AseguradorasAdminView.tsx:322` "Formatos — {selected.nombre}" -> "Formatos: {selected.nombre}" (`em-dash`)
- `UsersAdminView.tsx:157` "Alta de Personal — Asignación de Usuario y Contraseña" -> "Alta de personal: asignación de usuario y contraseña" (`em-dash`)

## Verificación
- `record.js --check`: `2/2 links, 26/26 fields, 1039/1039 handlers, 3/3 test ids, 40/40 ids, 0/0 routes, 58/58 files` (exit 0).
- `detect.js --platform web` global: **1020 → 981 (pasada 1) → 758 (pasada 2)** (−262 hits totales).

## Not checked
- Performance: no perfilado.
- Revisión visual en navegador real: no ejecutada en este turno.

## Deltas por dimensión
- Task path 3 -> 3
- Truth 3 -> 3
- Native fit ~3 -> ~3
- States ~3 -> ~4
- Access ~3 -> ~3
- Specificity 4 -> 4
