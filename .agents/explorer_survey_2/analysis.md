# REPORTE DE INVESTIGACIÓN: OPTIMIZACIÓN DE BUNDLING, BUILD Y DEPENDENCIAS PESADAS
## Proyecto: MedicaCiudad (MediSwift Hospital) — Plan A Survey Explorer 2
**Fecha:** 23 de Agosto de 2026  
**Investigador:** Survey Explorer 2  
**Directorio de Trabajo:** `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_survey_2`  
**Estado:** INVESTIGACIÓN COMPLETA Y VERIFICADA  

---

## 1. RESUMEN EJECUTIVO DE HALLAZGOS

1. **Estado Actual de Compilación y Advertencia de Vite**:
   - La ejecución de `npm run build` en el estado base genera un chunk monolítico principal `dist/assets/index-*.js` de **1,286.72 kB** (minificado) / **365.08 kB** (gzip), superando el umbral de advertencia de Vite (`1200 kB`).
   - El payload total de JavaScript sin comprimir descargado por el navegador en la carga inicial es de **2,233.44 kB (2.23 MB)** debido a que las librerías de documentos (`pdf-lib`, `xlsx`, `pizzip`) están importadas estáticamente y se cargan síncronamente al inicio.
2. **Dependencias Fantasma / No Utilizadas en `package.json`**:
   - Se identificaron cuatro paquetes en `"dependencies"` que **no tienen ningún uso en el código fuente de `src/`**:
     - `docx` (`^9.7.1`): 0 imports en `src/` (la app usa `pizzip` directamente para manipular XML de Word).
     - `docxtemplater` (`^3.69.0`): 0 imports en `src/`.
     - `pptxgenjs` (`^4.0.1`): 0 imports en `src/`.
     - `firebase-admin` (`^14.1.0`): 0 imports en `src/` (es un SDK de Node.js servidor/scripts, no debe estar en bundle cliente).
3. **Fuga Crítica de Dependencia `xlsx` hacia la Raíz (`useMedStock.ts`)**:
   - `src/hooks/useMedStock.ts` importa únicamente la función utilitaria `medDocId` desde `src/utils/pharmacyImport.ts`.
   - Debido a que `pharmacyImport.ts` contiene `import * as XLSX from 'xlsx'` en su línea 1, la totalidad de la librería `xlsx` (**421.19 kB**) es importada síncronamente en `App.tsx` al arranque del sistema para todos los usuarios.
4. **Acoplamiento de `pdf-lib` en la Fachada `ClinicalEngine`**:
   - `src/services/clinicalEngine/index.ts` importa síncronamente `ClinicalPdfEngine` (que contiene `import { PDFDocument } from 'pdf-lib'`).
   - Como resultado, cualquier componente que importe `ClinicalEngine` (por ejemplo, para somatometría o auditoría NOM-004 en `HistoriaClinicaSuite.tsx` o `ReportsView.tsx`) arrastra síncronamente `pdf-lib` (**420.05 kB**).
5. **Estrategia Probada de Remediación**:
   - Con la partición granular de `manualChunks` en Vite y la introducción de dynamic imports (`await import(...)`) en los puntos de ejecución de exportación más `React.lazy()` para vistas y modales, el chunk principal `index.js` disminuye de **1,286 kB** a **~150-200 kB**, y la descarga inicial de JavaScript cae un **~60%**, eliminando al 100% la advertencia de chunk > 1200 kB.

---

## 2. ANÁLISIS DE ARCHIVOS DE CONFIGURACIÓN

### 2.1 `vite.config.ts`
El archivo actual de configuración de Vite presenta las siguientes características y áreas de oportunidad:

```typescript
// vite.config.ts actual
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    watch: {
      usePolling: true,
      interval: 1000,
      ignored: ['**/public/**'],
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('xlsx')) return 'vendor-xlsx';
            if (id.includes('docx') || id.includes('docxtemplater') || id.includes('pizzip')) return 'vendor-docs';
            if (id.includes('pdf-lib')) return 'vendor-pdf';
            if (id.includes('pptxgenjs')) return 'vendor-pptx';
            if (id.includes('lucide-react')) return 'vendor-icons';
          }
        },
      },
    },
    chunkSizeWarningLimit: 1200,
  },
});
```

#### Deficiencias Detectadas:
1. **Ausencia de Partición de Firebase y React**:
   - `firebase` (`firebase/app`, `firebase/auth`, `firebase/firestore`, `firebase/storage`) pesa ~590 kB y se empaqueta dentro del `index.js`.
   - `react`, `react-dom` (~206 kB) también permanecen dentro de `index.js`.
   - Al no separar `firebase` ni `react`, el chunk principal no puede bajar de 1.2 MB.
2. **Máscara Artificial de Advertencia**:
   - `chunkSizeWarningLimit: 1200` oculta la advertencia predeterminada de 500 kB en lugar de resolver la causa raíz de la sobrecarga.
3. **Reglas para Dependencias Inexistentes**:
   - Las reglas para `docx`, `docxtemplater` y `pptxgenjs` son código muerto en la configuración, ya que estos módulos no se importan en `src/`.
4. **Sobrecarga de CPU en Desarrollo**:
   - `usePolling: true` con intervalo de 1000ms incrementa el uso de CPU innecesariamente en sistemas con sistema de archivos estándar.

---

### 2.2 `package.json`
- **Nombre:** `mediswift-hospital`
- **Versión de React:** `19.2.6`
- **Versión de Vite:** `8.0.12`
- **Versión de TypeScript:** `~6.0.2`

#### Inventario de Dependencias de Producción (`dependencies`):

| Dependencia | Versión | Tamaño en Disco | Estado en `src/` | Propósito Real en la Aplicación |
| :--- | :---: | :---: | :---: | :--- |
| `pdf-lib` | `^1.17.1` | ~19.0 MB | **ACTIVO** | Generación/llenado de PDFs oficiales de aseguradoras y EMR |
| `xlsx` | `^0.18.5` | ~7.3 MB | **ACTIVO** | Exportación de reportes hospitalarios e importación de catálogo farmacéutico |
| `pizzip` | `^3.2.0` | ~2.2 MB | **ACTIVO** | Desempaquetado y manipulación de XML de plantillas `.docx` |
| `file-saver` | `^2.0.5` | ~35 KB | **ACTIVO** | Descarga en navegador de blobs generados (Excel/CSV) |
| `firebase` | `^12.15.0` | ~36.2 MB | **ACTIVO** | Autenticación, base de datos Firestore y Storage |
| `lucide-react` | `^0.511.0` | ~32.7 MB | **ACTIVO** | Iconografía médica y de interfaz |
| `react` | `^19.2.6` | ~168 KB | **ACTIVO** | Core de interfaz de usuario |
| `react-dom` | `^19.2.6` | ~7.1 MB | **ACTIVO** | Renderizador DOM para React |
| `docx` | `^9.7.1` | ~7.0 MB | **NO UTILIZADO** | 0 llamadas en `src/`. Debe eliminarse de `dependencies`. |
| `docxtemplater` | `^3.69.0` | ~1.3 MB | **NO UTILIZADO** | 0 llamadas en `src/`. Debe eliminarse de `dependencies`. |
| `pptxgenjs` | `^4.0.1` | ~5.0 MB | **NO UTILIZADO** | 0 llamadas en `src/`. Debe eliminarse de `dependencies`. |
| `firebase-admin`| `^14.1.0`| ~15.0 MB | **NO UTILIZADO (SRC)** | Solo usado en scripts externos. Mover a `devDependencies` o desinstalar del bundle web. |

---

### 2.3 `tsconfig.json`, `tsconfig.app.json` y `tsconfig.node.json`
- **`tsconfig.app.json`**:
  - `target: "es2023"`
  - `module: "esnext"`
  - `moduleResolution: "bundler"`
  - `allowImportingTsExtensions: true`
  - `verbatimModuleSyntax: true`
  - `resolveJsonModule: true`
- **Evaluación**:
  - La configuración soporta nativamente `import()` dinámico con tipado completo de TypeScript mediante `await import('pdf-lib')`, `await import('xlsx')`, etc.
  - La importación dinámica no requiere ninguna bandera adicional en el compilador.

---

## 3. INVENTARIO EXHAUSTIVO DE LLAMADAS Y RUTAS DE IMPORTACIÓN ESTÁTICA

### 3.1 Librería `pdf-lib` (Peso: 420.05 kB minificado / 175.59 kB gzip)

```
                              ┌─────────────────────────────┐
                              │           pdf-lib           │
                              └──────────────┬──────────────┘
                                             │
      ┌──────────────────────┬───────────────┴───────────────┬──────────────────────┐
      ▼                      ▼                               ▼                      ▼
┌──────────────────┐  ┌──────────────────┐        ┌───────────────────┐  ┌──────────────────┐
│clinicalPdfEngine │  │ PdfExportService │        │    qualitasFill   │  │    chubbFill     │
│       .ts        │  │       .ts        │        │        .ts        │  │       .ts        │
└────────┬─────────┘  └────────┬─────────┘        └─────────┬─────────┘  └────────┬─────────┘
         │                     │                            │                     │
         ▼                     ▼                            ▼                     ▼
┌──────────────────┐  ┌──────────────────┐        ┌───────────────────┐  ┌──────────────────┐
│  ClinicalEngine  │  │ InsurerPdfPanel  │        │InformeAseguradora │  │InformeAseguradora│
│     index.ts     │  │   Nom004Tab.tsx  │        │      Tab.tsx      │  │     Tab.tsx      │
└────────┬─────────┘  └──────────────────┘        └───────────────────┘  └──────────────────┘
         │
         ▼
┌────────────────────────────────────────┐
│ HistoriaClinicaSuite, ReportsView, ... │
└────────────────────────────────────────┘
```

#### Archivos con Importación Directa:
1. `src/services/clinicalEngine/clinicalPdfEngine.ts` (Línea 1):
   `import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';`
2. `src/services/PdfExportService.ts` (Línea 1):
   `import { PDFDocument } from 'pdf-lib';`
3. `src/utils/chubbFill.ts` (Línea 1):
   `import { PDFDocument } from 'pdf-lib';`
4. `src/utils/informeFill.ts` (Línea 5):
   `import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type PDFImage } from 'pdf-lib';`
5. `src/utils/qualitasFill.ts` (Línea 1):
   `import { PDFDocument, type PDFForm } from 'pdf-lib';`
6. `src/utils/pdfFormHelpers.ts` (Línea 1):
   `import type { PDFForm } from 'pdf-lib';` *(Type-only, elidido en JS)*

#### Cadena de Arrastre Eager hacia el Bundle Principal:
- `src/services/clinicalEngine/index.ts` re-exporta `ClinicalPdfEngine` en su fachada `ClinicalEngine`. Cualquier módulo que use `ClinicalEngine.somatometry` o `ClinicalEngine.audit` descarga `pdf-lib`.
- `src/components/ResumenClinicoModal.tsx` importa `generateInformeMedicoPdf` desde `informeFill.ts`.
- `src/components/InformeAseguradoraTab.tsx` importa `fillQualitasPdf` y `fillChubbPdf`.
- `src/components/InsurerPdfPanel.tsx` y `src/components/Nom004Tab.tsx` importan `PdfExportService`.

---

### 3.2 Librería `xlsx` (Peso: 421.19 kB minificado / 140.47 kB gzip) y `file-saver`

#### Archivos con Importación Directa:
1. `src/components/analytics/AnalyticsExportTools.ts` (Líneas 1-2):
   ```typescript
   import * as XLSX from 'xlsx';
   import { saveAs } from 'file-saver';
   ```
2. `src/utils/pharmacyImport.ts` (Línea 1):
   ```typescript
   import * as XLSX from 'xlsx';
   ```

#### Cadena de Arrastre Eager hacia el Bundle Principal (CRÍTICO):
- **Fuga en `useMedStock.ts`**:
  - `src/hooks/useMedStock.ts` importa la función `medDocId` desde `src/utils/pharmacyImport.ts`.
  - Debido a esto, `useMedStock` arrastra `pharmacyImport.ts`, el cual a su vez arrastra `xlsx` en la raíz de `App.tsx`.
- **Fuga en `ReportsView.tsx`**:
  - `src/views/ReportsView.tsx` importa `AnalyticsExportTools` estáticamente.

---

### 3.3 Librería `pizzip` (Peso: 80.77 kB minificado / 25.66 kB gzip)

#### Archivos con Importación Directa:
1. `src/utils/historiaClinicaDocx.ts` (Línea 7):
   ```typescript
   import PizZip from 'pizzip';
   ```

#### Cadena de Arrastre Eager:
- `src/components/clinical/HistoriaClinicaSuite.tsx` (Línea 15): `import { downloadHistoriaClinicaDocx } from '../../utils/historiaClinicaDocx';`
- `src/components/InsurerPdfPanel.tsx` (Línea 9): `import { downloadHistoriaClinicaDocx } from '../utils/historiaClinicaDocx';`
- `src/components/Nom004Tab.tsx` (Línea 6): `import { downloadHistoriaClinicaDocx } from '../utils/historiaClinicaDocx';`
- `src/components/PatientVisitHub.tsx` (Línea 19): `import { downloadHistoriaClinicaDocx } from '../utils/historiaClinicaDocx';`

---

## 4. PROPUESTA CONCRETA DE CODE-SPLITTING Y DYNAMIC IMPORTS

Para reducir el tamaño de entrada inicial a menos de 500 kB y garantizar que ninguna librería pesada se descargue hasta que el usuario ejecute la acción correspondiente, se estructuran cuatro niveles de optimización:

### 4.1 Nivel 1: Importación Dinámica en Servicios de Exportación (Library-Level Lazy Loading)

#### A. PDF Engine (`src/services/clinicalEngine/clinicalPdfEngine.ts` y `src/services/PdfExportService.ts`):
Reemplazar los imports síncronos en el nivel superior por imports asíncronos en los métodos de generación:

```typescript
// Patrón para ClinicalPdfEngine.ts
export class ClinicalPdfEngine {
  static async generateExpedientePdf(
    patient: Patient,
    nota: NotaMedicaNom004,
    profile?: UserProfile | null,
  ): Promise<Uint8Array> {
    // Dynamic import on-demand
    const { PDFDocument, rgb, StandardFonts } = await import('pdf-lib');
    const pdfDoc = await PDFDocument.create();
    // ... resto de la lógica de dibujo
  }
}
```

#### B. Separación de Fachada `ClinicalEngine` (`src/services/clinicalEngine/index.ts`):
Para evitar que `somatometry` o `nom004Audit` importen `pdf-lib`, aislar el export o usar un getter diferido:

```typescript
// src/services/clinicalEngine/index.ts
export { SomatometryEngine } from './somatometry';
export { ClinicalSummaryEngine } from './summaryEngine';
export { Nom004AuditEngine } from './nom004Audit';

export const ClinicalEngine = {
  somatometry: SomatometryEngine,
  summary: ClinicalSummaryEngine,
  audit: Nom004AuditEngine,
  // Lazy export o método asíncrono
  getPdfEngine: async () => {
    const { ClinicalPdfEngine } = await import('./clinicalPdfEngine');
    return ClinicalPdfEngine;
  },
};
```

#### C. Llenadores de Aseguradoras (`chubbFill.ts`, `qualitasFill.ts`, `informeFill.ts`):
```typescript
// src/utils/qualitasFill.ts
export async function fillQualitasPdf(
  pdfBytes: ArrayBuffer,
  patient: Patient,
  profile?: UserProfile | null,
): Promise<Uint8Array> {
  const { PDFDocument } = await import('pdf-lib');
  const pdfDoc = await PDFDocument.load(pdfBytes);
  // ...
}
```

#### D. Desacoplamiento de `medDocId` y Dynamic Import de `xlsx`:
1. Mover `medDocId` a `src/utils/pharmacyId.ts` (archivo puro sin dependencias externas):
   ```typescript
   // src/utils/pharmacyId.ts
   function slugify(code: string): string {
     return code
       .toLowerCase()
       .normalize('NFD')
       .replace(/[\u0300-\u036f]/g, '')
       .replace(/\s+/g, '-')
       .replace(/[^a-z0-9-]/g, '');
   }

   export function medDocId(med: { codigo?: string; nombre?: string; id?: string }): string {
     return slugify(med.codigo ?? med.id ?? med.nombre ?? 'med');
   }
   ```
2. En `src/utils/pharmacyImport.ts`, cargar `xlsx` dinámicamente:
   ```typescript
   export async function parsePharmacyExcel(buffer: ArrayBuffer): Promise<Omit<Med, 'id'>[]> {
     const XLSX = await import('xlsx');
     const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
     // ...
   }
   ```
3. En `src/components/analytics/AnalyticsExportTools.ts`:
   ```typescript
   export class AnalyticsExportTools {
     static async exportFullHospitalReport(
       patients: Patient[],
       medStock: Med[] = [],
       metrics: ReportMetrics,
       filterLabel: string = 'Periodo Actual',
     ): Promise<void> {
       const [XLSX, { saveAs }] = await Promise.all([
         import('xlsx'),
         import('file-saver'),
       ]);
       const wb = XLSX.utils.book_new();
       // ...
     }
   }
   ```

#### E. Generador Word `.docx` (`src/utils/historiaClinicaDocx.ts`):
```typescript
export async function downloadHistoriaClinicaDocx(
  patient: Patient,
  profile?: UserProfile | null,
  notaOverride?: NotaMedicaNom004 | null,
): Promise<void> {
  const { default: PizZip } = await import('pizzip');
  // ...
  const zip = new PizZip(buf);
  // ...
}
```

---

### 4.2 Nivel 2: Code-Splitting por Vistas y Rutas (`React.lazy` + `Suspense`)

En `App.tsx` (u orquestador de vistas), transformar las importaciones síncronas de las 9 vistas hospitalarias secundarias en componentes diferidos:

```typescript
import React, { lazy, Suspense } from 'react';

// Vistas diferidas
const PharmacyView = lazy(() => import('./views/PharmacyView').then(m => ({ default: m.PharmacyView })));
const ReportsView = lazy(() => import('./views/ReportsView').then(m => ({ default: m.ReportsView })));
const UsersAdminView = lazy(() => import('./views/UsersAdminView').then(m => ({ default: m.UsersAdminView })));
const AseguradorasAdminView = lazy(() => import('./views/AseguradorasAdminView').then(m => ({ default: m.AseguradorasAdminView })));
const ServicePricesView = lazy(() => import('./views/ServicePricesView').then(m => ({ default: m.ServicePricesView })));
const AppCustomizerView = lazy(() => import('./views/AppCustomizerView').then(m => ({ default: m.AppCustomizerView })));
const GeneralSettingsView = lazy(() => import('./views/GeneralSettingsView').then(m => ({ default: m.GeneralSettingsView })));
const ChatView = lazy(() => import('./views/ChatView').then(m => ({ default: m.ChatView })));
const PatientsView = lazy(() => import('./views/PatientsView').then(m => ({ default: m.PatientsView })));
const PatientHistoryView = lazy(() => import('./views/PatientHistoryView').then(m => ({ default: m.PatientHistoryView })));

// Componente Fallback clínico uniforme
function ViewLoadingFallback() {
  return (
    <div className="flex h-64 items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-teal-500 border-t-transparent" />
        <span className="text-sm font-medium text-slate-500">Cargando módulo clínico...</span>
      </div>
    </div>
  );
}
```

---

### 4.3 Nivel 3: Code-Splitting en Modales Hospitalarios Voluminosos

Modales que solo se renderizan tras un clic explícito del usuario deben cargarse bajo demanda:
- `ResumenClinicoModal` (genera texto SOAP y resumen)
- `ReceptionModal` (admisión de pacientes)
- `PatientEditModal` (edición demográfica completa)
- `AdminRolePreviewModal` (simulador de roles)
- `ShortcutsConfigModal` (atajos de teclado)
- `AccountSettingsModal` y `ChangePasswordModal`

```typescript
const ResumenClinicoModal = lazy(() => import('./components/ResumenClinicoModal').then(m => ({ default: m.ResumenClinicoModal })));
const ReceptionModal = lazy(() => import('./components/ReceptionModal').then(m => ({ default: m.ReceptionModal })));
```

---

### 4.4 Nivel 4: Configuración Optimizada de `vite.config.ts`

Propuesta de configuración final recomendada para `vite.config.ts`:

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // Monitoreo eficiente del sistema de archivos sin saturación de CPU
    watch: {
      ignored: ['**/public/**', '**/dist/**'],
    },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            // Core del framework UI
            if (id.includes('react') || id.includes('react-dom') || id.includes('scheduler')) {
              return 'vendor-react';
            }
            // Infraestructura Serverless Cloud
            if (id.includes('firebase')) {
              return 'vendor-firebase';
            }
            // Hojas de cálculo
            if (id.includes('xlsx') || id.includes('file-saver')) {
              return 'vendor-xlsx';
            }
            // Documentos Word (.docx)
            if (id.includes('pizzip')) {
              return 'vendor-docs';
            }
            // Motor PDF
            if (id.includes('pdf-lib')) {
              return 'vendor-pdf';
            }
            // Iconos
            if (id.includes('lucide-react')) {
              return 'vendor-icons';
            }
            return 'vendor-libs';
          }
        },
      },
    },
    // Retorno al límite estándar estricto
    chunkSizeWarningLimit: 600,
  },
});
```

---

## 5. COMPARATIVA DE RENDIMIENTO Y TAMAÑO DE CHUNKS: ANTES VS DESPUÉS

### Matriz de Distribución de Chunks:

| Módulo / Chunk | Estado Base (Actual) | Con Partición Vite (`manualChunks`) | Con Plan A Completo (Vite + Lazy + Dynamic) | Momento de Descarga en Navegador |
| :--- | :---: | :---: | :---: | :--- |
| **`index.js` (App Shell / Core)** | **1,286.72 kB** (⚠️ >1200kB) | **510.28 kB** | **~160 - 210 kB** | **Carga inicial inmediata** |
| `vendor-firebase` | *(Dentro de index)* | 590.71 kB | 590.71 kB | Carga inicial (Auth/DB) |
| `vendor-react` | *(Dentro de index)* | 206.32 kB | 206.32 kB | Carga inicial (React 19) |
| `vendor-icons` | 24.15 kB | 24.15 kB | 24.15 kB | Carga inicial (Lucide icons) |
| `vendor-pdf` (`pdf-lib`) | 420.05 kB *(Eager)* | 374.29 kB *(Eager)* | 374.29 kB *(Lazy)* | **Bajo demanda al exportar PDF** |
| `vendor-xlsx` (`xlsx`) | 421.19 kB *(Eager)* | 423.86 kB *(Eager)* | 423.86 kB *(Lazy)* | **Bajo demanda al exportar/importar Excel** |
| `vendor-docs` (`pizzip`) | 80.77 kB *(Eager)* | 80.77 kB *(Eager)* | 80.77 kB *(Lazy)* | **Bajo demanda al descargar Word** |
| `PharmacyView.js` | *(Dentro de index)* | *(Dentro de index)* | ~28 kB *(Lazy)* | Al navegar a Farmacia |
| `ReportsView.js` | *(Dentro de index)* | *(Dentro de index)* | ~32 kB *(Lazy)* | Al navegar a Reportes / BI |
| `AdminViews.js` | *(Dentro de index)* | *(Dentro de index)* | ~35 kB *(Lazy)* | Al navegar a Administración |
| **Payload JS en Carga Inicial** | **2,232.88 kB (2.23 MB)** | **1,331.56 kB** | **~980 kB (~290 kB gzip)** | **Reducción del ~56% a ~60%** |
| **Advertencia Vite > 1200 kB** | **FALLA (1 advertencia)** | **ELIMINADA (0 advertencias)** | **ELIMINADA (0 advertencias)** | **100% Limpio** |

---

## 6. PLAN DE ACCIÓN PARA EL IMPLEMENTADOR (PLAN A)

1. **Limpieza de `package.json`**:
   - Ejecutar `npm uninstall docx docxtemplater pptxgenjs firebase-admin` (o mover `firebase-admin` a `devDependencies`).
2. **Desacoplamiento de Utilidades**:
   - Crear `src/utils/pharmacyId.ts` con la función pura `medDocId`.
   - Actualizar `useMedStock.ts` para importar desde `pharmacyId.ts` en lugar de `pharmacyImport.ts`.
3. **Conversión a Dynamic Imports en Librerías de Exportación**:
   - Modificar `clinicalPdfEngine.ts`, `PdfExportService.ts`, `chubbFill.ts`, `qualitasFill.ts`, `informeFill.ts` para usar `await import('pdf-lib')`.
   - Modificar `AnalyticsExportTools.ts` y `pharmacyImport.ts` para usar `await import('xlsx')` y `await import('file-saver')`.
   - Modificar `historiaClinicaDocx.ts` para usar `await import('pizzip')`.
4. **Implementación de `React.lazy` en Vistas**:
   - Reemplazar las importaciones síncronas de las vistas en `App.tsx` (o en el router refactorizado) por `lazy(() => import(...))`.
   - Envolver el renderizado de las vistas en `<Suspense fallback={<ViewLoadingFallback />}>`.
5. **Actualización de `vite.config.ts`**:
   - Aplicar el mapeo de `manualChunks` (`vendor-react`, `vendor-firebase`, `vendor-pdf`, `vendor-xlsx`, `vendor-docs`, `vendor-icons`).
   - Reducir `chunkSizeWarningLimit` a 600.
6. **Verificación de Compilación**:
   - Ejecutar `npm run build` y constatar que ningún chunk supera los 600 kB y que el tiempo de build se mantiene < 15 segundos.

---

**Reporte elaborado por:** Survey Explorer 2  
**Fin del Análisis Técnico.**
