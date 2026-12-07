# MediSwift Clinical Platform (HIS / EMR)

Plataforma hospitalaria y expediente clínico electrónico **multi-tenant Zero-Trust** con sincronización bidireccional 1:1 con **AcheSwift** (PWA maestra de historia clínica e impresión oficial).

- **MediSwift (Producción):** https://mediswift-hospital.web.app (proyecto Firebase `mediswift-hospital`)
- **AcheSwift (Producción independiente):** https://ache-swift.web.app (proyecto Firebase `ache-swift`, repositorio `TuDrDKBCra/ache-swift`)

---

## Arquitectura del Ecosistema ("Los Swifts")

1. **Prioridad AcheSwift-First y Paridad 1:1**
   - AcheSwift (`C:\Users\Jose\OneDrive\Desktop\ache-swift`) define el estándar maestro de captura, formato Carta oficial (`.as-doc`), macros clínicas y reportes.
   - Sus archivos canónicos se replican hacia `public/ache-swift/` y `public/ache-swift-his/` mediante scripts de sincronización verificados por SHA-256.
2. **Aislamiento Multi-Tenant Zero-Trust (`/institutions/{institutionId}`)**
   - Datos operativos, configuraciones (`design`, `operations`, `service_prices`, `catalogs`), empleados (`/employees/{uid}`), bitácora NOM-024 (`/audit_logs`) y archivos de Storage aislados por institución.
   - Resolución de dominio previo al login (`/domain_routes`), branding síncrono **0.00 ms** (`bootBrandingSync.ts` + `DesignTokenProvider.tsx`) y frontera `TenantWorkspaceBoundary`.
3. **Motor Clínico `format-core` y Cumplimiento NOM-004 / NOM-024**
   - Esquema maestro de **184 campos** (`src/engine/format-core/`) con validación R1–R7, resguardo de claves huérfanas (`orphanedValues`), ventana de gracia post-firma de **30 minutos**, revisiones append-only, adendas y borrado estrictamente lógico (*soft delete*).
4. **Módulos Principales**
   - **Clínica:** Inicio/Tablero operativo, Admisión/Urgencias, Agenda, Pacientes y Mapa de Camas, Historia Clínica (`HistoriaClinicaSuite`), Laboratorio, Imagenología y Visor DICOM PACS Obsidian (`DicomViewer`), Farmacia y Compras.
   - **Aseguradoras y Finanzas:** `SegurosHub`, `FinanzasTab`, tarifarios, recibo hospitalario blanco e informes PDF oficiales (**Quálitas** y **Chubb**).
   - **Gobierno y Administración:** RBAC granular, gestión de usuarios, personalizador de marca/apariencia, consola CEO y consola SuperAdmin.

---

## Stack Tecnológico

- **Frontend:** React 19, TypeScript 6, Vite 8, Tailwind CSS 3, Lucide Icons, FullCalendar, Chart.js.
- **Backend / Datos:** Firebase 12 (Auth + Custom Claims, Cloud Firestore, Cloud Storage, Firebase Hosting).
- **Documentos & Utilidades:** `pdf-lib`, `docx`, `docxtemplater`, `xlsx`, `pptxgenjs`, `tesseract.js`.
- **Móvil / Edge (auxiliares):** Capacitor 8 (`android/`), `cloudflare-agents/`, `flutter_mediswift/`, `functions/` (motor IA aseguradoras, **sin desplegar** hasta aprobación explícita).

---

## Comandos Principales

```powershell
# Desarrollo local
npm run dev

# Verificación de tipos y linter
npx tsc -b
npm run lint

# Suites de pruebas
npm run test:isolation      # Aislamiento multi-tenant y 0ms zero-flash
npm run test                # Suite E2E (scripts/test-e2e-suite.mjs)
npm run test:ache-swift     # Paridad SHA-256 y puente AcheSwift
npm run test:all            # Ejecuta las tres suites en secuencia

# Sincronización AcheSwift -> MediSwift
node scripts/sync-ache-swift-to-public.mjs
node scripts/snapshot-ache-swift-his.mjs
node scripts/build-ache-mirror.mjs

# Compilación de producción
npm run build
```

---

## Despliegue Dual Seguro (Firebase Hosting)

En Windows con Node 24+ anteponer `$env:NODE_OPTIONS="--dns-result-order=ipv4first"` para evitar timeouts IPv6. Cuando un cambio afecta la interfaz, incrementar primero la versión de caché del Service Worker (`public/sw.js` y `ache-swift/sw.js`).

### 1. Publicar AcheSwift Independiente (si hubo cambios en AcheSwift)
```powershell
$env:NODE_OPTIONS="--dns-result-order=ipv4first"
cd "c:\Users\Jose\OneDrive\Desktop\ache-swift"
npx playwright test tests/smoke.spec.js tests/ui_navigation_a11y.spec.js --reporter=list
npx firebase deploy --only hosting --project ache-swift --non-interactive
```

### 2. Propagar Espejo, Verificar y Publicar MediSwift
```powershell
$env:NODE_OPTIONS="--dns-result-order=ipv4first"
cd "c:\Users\Jose\Desktop\Proyectos\MediSwift"
node scripts/sync-ache-swift-to-public.mjs
node scripts/snapshot-ache-swift-his.mjs
npx tsc -b
npm run lint
npm run test:all
npm run build
npx firebase deploy --only hosting --project mediswift-hospital --non-interactive
```

> **Nota:** Desplegar únicamente `hosting` salvo instrucción explícita para reglas (`firestore.rules`, `storage.rules`) o funciones.
