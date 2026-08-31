# Survey & Technical Analysis: R4 (Módulo "Seguros y Finanzas" con Recibo/Nota Membretada) & Build Infrastructure

**Explorer:** Explorer 3  
**Date:** 2026-08-31  
**Target Codebases:**
- MediSwift: `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad`
- AcheSwift: `c:\Users\Jose\OneDrive\Desktop\ache-swift`

---

## 1. Executive Summary

This report delivers a deep architectural investigation and concrete implementation blueprint for:
1. **R4: Módulo "Seguros y Finanzas" con Recibo/Nota Membretada:**
   - Restructuring and renaming the top navigation module from "Seguros" to **"Seguros y Finanzas"**.
   - Consolidating the two traditionally separate financial and insurer workflows into a unified, autonomous operational section:
     1. **Cobranza y Cuentas de Pacientes (Billing, Cargos, Abonos, Sincronización Automática con Órdenes Médicas).**
     2. **Informes de Aseguradora y Siniestros (Auditoría Pre-Flight, Autollenado de PDFs CHUBB/Quálitas/Personalizados y Bóveda Documental).**
     3. **Tarifario y Catálogo de Servicios Oficiales.**
   - Designing and specifying a dedicated **Right Sidebar / Split Panel** showing live, reactive itemized price calculations rendered in the exact **Official Hospital Letterhead Receipt format** (*Recibo / Estado de Cuenta Membretado del Hospital Médica de la Ciudad*), matching the visual identity, typography, institutional headers, and footers established in AcheSwift.
2. **Build Infrastructure & TypeScript Verification:**
   - Full audit of `package.json`, `vite.config.ts`, `tsconfig.json`, `tsconfig.app.json`, and build scripts.
   - Comprehensive TypeScript validation (`tsc --noEmit` and `npm run build`).

---

## 2. Deep Dive: Current Architecture vs. R4 Target State

### 2.1 Current File Map & Responsibilities

| File Path | Current Role | Limitations / Changes Required for R4 |
| :--- | :--- | :--- |
| `src/constants/navigation.ts` | Defines `APP_SECTIONS` & `PRIMARY_NAV`. Entry has `id: 'aseguradoras'`, `label: 'Seguros'`, `shortLabel: 'Seg.'`. | Needs `label: 'Seguros y Finanzas'`, `shortLabel: 'Seg. y Fin.'` (or `'Finanzas'`) while preserving `id: 'aseguradoras'` for backwards compatibility with permissions. |
| `src/components/layout/Header.tsx` | Renders top navigation bar across desktop and tablet. | Automatically picks up the new label; verify layout and responsive text wrapping. |
| `src/components/layout/MobileBottomNav.tsx` | Bottom navigation bar on small devices. | Automatically receives updated `shortLabel`. |
| `src/components/layout/AppMainContent.tsx` | Main view router when `activeSection === 'aseguradoras'`. Currently renders `SegurosHub` + optional `ServicePricesView`. | Needs to render the consolidated, full-featured `SegurosFinanzasWorkspace` (or upgraded `SegurosHub`) with split view layout. |
| `src/components/SegurosHub.tsx` | Acts as a simple jump hub / landing page with 3 redirect buttons and a table of patients. | Needs full overhaul into a consolidated, multi-tab operational center (Cobranza + Informes + Tarifario) with split-panel receipt rendering. |
| `src/components/FinanzasTab.tsx` | Patient-level billing editor in Urgencias (`montoInicial`, `numeroAutorizacion`, `cargos`, `abonos`). | Well-structured, supports `syncPatientFinanzas` with clinical orders; can be extracted or embedded directly inside the Seguros y Finanzas workspace. |
| `src/components/InformeAseguradoraTab.tsx` | Patient-level insurer claim PDF filler, pre-flight validator (`InsurerValidator`), and document vault. | Can be embedded and accessed directly inside Seguros y Finanzas for any selected patient without requiring navigation to Urgencias. |
| `src/services/billingEngine.ts` | Contains `syncPatientFinanzas`, `calculateFinanzasTotals`, `matchServicePrice`, `generateAutoCharges`. | Solid calculation engine; provides instant reactive calculations for the live receipt. |
| `src/utils/insurerPriceResolver.ts` | Resolves custom insurer prices vs base tariff. | Used by billing engine and live receipt calculation. |
| `src/utils/print.ts` (`printAccountStatement`) | Prints standard account statement popup. | Needs enhancement to match the exact letterhead layout and styling of AcheSwift formats with dual copy (Original / Copia) and signature blocks. |

---

## 3. R4 Detailed Design & Specifications

### 3.1 Top Navigation Panel Renaming
In `src/constants/navigation.ts`:
```typescript
// Before:
{ id: 'aseguradoras', label: 'Seguros', shortLabel: 'Seg.', icon: NAV_ICONS.aseguradoras }

// After:
{ id: 'aseguradoras', label: 'Seguros y Finanzas', shortLabel: 'Seg. y Fin.', icon: NAV_ICONS.aseguradoras }
```
- **Rationale for keeping `id: 'aseguradoras'`:**
  Retaining the internal key `'aseguradoras'` guarantees that all existing user profiles, role configurations (`ROLE_CONFIG` in `src/constants/permissions.ts`), Firestore documents, and session states continue to function seamlessly without requiring database migrations.

---

### 3.2 Consolidation of Cobranza + Informes de Aseguradora

The new `SegurosFinanzasWorkspace` (upgraded `SegurosHub.tsx`) will be structured as a 2-column or tabbed workspace:

```
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│  HEADER: Seguros y Finanzas — Hospital Médica de la Ciudad                                 │
├──────────────────────────────────────────────────────────────┬──────────────────────────────┤
│  LEFT / MAIN PANEL (Tabs & Controls)                         │  RIGHT PANEL (Live Receipt)  │
│                                                              │                              │
│  [Tab 1: Cobranza y Cuentas] [Tab 2: Informes] [Tab 3: Tarifario] │  ┌────────────────────────┐  │
│                                                              │  │ 🏥 MÉDICA DE LA CIUDAD  │  │
│  • Patient Selector / Filter Bar (Aseguradora, Estatus)       │  │ RECIBO / NOTA DE COBRO │  │
│  • Account Details (Autorización, Monto Inicial, Trámite)     │  │ Folio: REC-2026-0042   │  │
│  • Cargos Editor (Agregar cargo manual / selector tabulador)  │  ├────────────────────────┤  │
│  • Auto-Sync Button: "Sincronizar con Órdenes Médicas"        │  │ Paciente: Juan Pérez   │  │
│  • Abonos Editor (Registrar pagos en caja, anticipos)         │  │ Aseg: Quálitas Salud   │  │
│  • Informes Tab (Pre-flight audit, autollenado Quálitas/CHUBB)│  ├────────────────────────┤  │
│  • Tarifario Tab (Tabulador oficial de precios por convenio)  │  │ Desglose de Servicios  │  │
│                                                              │  │ • Consulta Urg   $800   │  │
│                                                              │  │ • Biometría H.   $350   │  │
│                                                              │  │ • Rx Tórax       $480   │  │
│                                                              │  ├────────────────────────┤  │
│                                                              │  │ TOTAL:        $1,630    │  │
│                                                              │  │ AUTORIZADO:   $1,200    │  │
│                                                              │  │ ABONOS:         $430    │  │
│                                                              │  │ SALDO:            $0    │  │
│                                                              │  ├────────────────────────┤  │
│                                                              │  │ [🖨 Imprimir Recibo]   │  │
│                                                              │  └────────────────────────┘  │
└──────────────────────────────────────────────────────────────┴──────────────────────────────┘
```

---

### 3.3 Design of the Right Panel: Official Hospital-Letterhead Receipt (`HospitalReceiptPanel`)

The right panel must render the official hospital-letterhead receipt in real time. The visual design conforms strictly to the letterhead identity extracted from `ache-swift/index.html` and `src/constants/hospitalBranding.ts`:

#### Letterhead Specifications:
1. **Institutional Header:**
   - **Logo:** `assets/logo-medicaciudad.png` (or embedded base64 `HOSPITAL_LOGO_BASE64` with height `48px`–`54px`).
   - **Hospital Title:** `HOSPITAL MÉDICA DE LA CIUDAD` (Navy `#1F4E79`, font-black, tracking-tight).
   - **Subtitle:** `Cuidamos la vida — Urgencias 24 hrs`.
   - **Location:** `Av. Fco. I. Madero #714, Primera, 21100 Mexicali, B.C. · Tel. (686) 552-5220`.
   - **Receipt Badge / Folio:** `RECIBO OFICIAL DE COBRO Y CARGOS` · `Folio: REC-${patient.id}` · `Fecha: ${formattedDate}`.

2. **Patient & Coverage Metadata:**
   - **Paciente:** `${patient.nombre}`
   - **Edad / Sexo:** `${patient.edad} años · ${patient.sexo || '—'}`
   - **Aseguradora / Convenio:** `${patient.aseguradora || 'Particular'}`
   - **No. Póliza / Siniestro:** `${patient.poliza || '—'} / ${patient.siniestro || '—'}`
   - **No. Autorización:** `${finanzas.numeroAutorizacion || '—'}`
   - **Estatus de Trámite:** `${finanzas.estadoTramite}`

3. **Itemized Price Breakdown (Desglose de Servicios y Cargos):**
   - Table with columns: `#`, `Categoría`, `Concepto / Servicio / Procedimiento`, `Tarifa`, `Importe (MXN)`.
   - Category badges: Consultas (`bg-blue-50 text-blue-700`), Laboratorio (`bg-purple-50 text-purple-700`), Imagenología (`bg-sky-50 text-sky-700`), Procedimientos (`bg-amber-50 text-amber-700`), Quirófano (`bg-rose-50 text-rose-700`), Insumos/RPBI (`bg-indigo-50 text-indigo-700`), Hospitalización (`bg-emerald-50 text-emerald-700`), Farmacia (`bg-teal-50 text-teal-700`).
   - Source Tag: `[Órdenes Médicas]` vs `[Manual]`.

4. **Financial Summary Box (Resumen de Cobro y Liquidación):**
   - Subtotal Cargos Hospitalarios: `$${totalCargos.toFixed(2)} MXN`
   - Monto Autorizado por Aseguradora: `$${montoAutorizado.toFixed(2)} MXN`
   - Total Pagos / Abonos Recibidos: `-$${totalAbonos.toFixed(2)} MXN`
   - **Saldo Pendiente / Por Liquidar:** `$${saldoRestante.toFixed(2)} MXN` (styled with large font, emerald badge if zero/settled, amber/rose if pending balance).

5. **Official Footer & Legal Note:**
   - NOM-004-SSA3-2012 / NOM-024-SSA3-2012 Compliance Note.
   - Dual signature lines:
     - `Firma de Caja / Cobranza Hospitalaria`
     - `Firma de Conformidad del Paciente / Responsable`
   - Action Bar:
     - `[🖨 Imprimir Recibo Membretado]`: Triggers full-page letterhead print dialog with CSS media queries.
     - `[🔄 Sincronizar Cargos]`: Executes `syncPatientFinanzas` against clinical orders.

---

### 3.4 Print Engine: `printHospitalReceipt` Implementation

A dedicated print utility `printHospitalReceipt(patient: Patient, logoUrl?: string)` in `src/utils/print.ts` ensures pixel-perfect letterhead printing on 8.5" x 11" (Letter) paper, formatted identically to AcheSwift's print engine:

```html
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Recibo Oficial — ${escapeHtml(patient.nombre)}</title>
  <style>
    @page { margin: 1cm; size: letter portrait; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #0f172a; margin: 0; padding: 16px; font-size: 9.5pt; }
    .header { display: flex; align-items: center; justify-content: space-between; border-bottom: 2.5px solid #1F4E79; padding-bottom: 8px; margin-bottom: 12px; }
    .hosp-logo { height: 48px; width: auto; object-fit: contain; }
    .hosp-title { font-size: 13pt; font-weight: 900; color: #1F4E79; text-transform: uppercase; margin: 0; }
    .hosp-meta { font-size: 7.5pt; color: #475569; margin: 2px 0 0; }
    .recibo-badge { text-align: right; }
    .recibo-badge h2 { font-size: 11pt; font-weight: 800; color: #1F4E79; margin: 0; text-transform: uppercase; }
    .recibo-badge p { font-size: 7.5pt; color: #64748b; margin: 1px 0 0; }
    .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 12px; }
    .meta-box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px; font-size: 8.5pt; background: #f8fafc; }
    .table-charges { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 8.5pt; }
    .table-charges th { background: #f1f5f9; border-bottom: 2px solid #cbd5e1; padding: 5px 8px; text-align: left; font-size: 7.5pt; text-transform: uppercase; color: #1F4E79; }
    .table-charges td { border-bottom: 1px solid #e2e8f0; padding: 5px 8px; }
    .total-box { margin-top: 12px; background: #f8fafc; border: 2px solid #1F4E79; border-radius: 6px; padding: 10px; }
    .sign-row { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 30px; text-align: center; }
    .sign-line { border-top: 1.5px solid #0f172a; width: 200px; margin: 0 auto 4px; }
    .doc-footer { margin-top: 20px; border-top: 1.5px solid #1F4E79; padding-top: 6px; text-align: center; font-size: 7.5pt; color: #64748b; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <!-- Letterhead Header -->
  <div class="header">
    <div style="display:flex;align-items:center;gap:10px;">
      <img src="${logoImg}" alt="Hospital Médica de la Ciudad" class="hosp-logo" />
      <div>
        <h1 class="hosp-title">${HOSPITAL_NAME}</h1>
        <p class="hosp-meta">${HOSPITAL_TAGLINE} · ${HOSPITAL_ADDRESS} · ${HOSPITAL_PHONE}</p>
      </div>
    </div>
    <div class="recibo-badge">
      <h2>Recibo / Nota de Cobro</h2>
      <p>Folio: REC-${patient.id}</p>
      <p>Emisión: ${new Date().toLocaleString('es-MX')}</p>
    </div>
  </div>
  ...
</body>
</html>
```

---

## 4. Build Infrastructure & TypeScript Verification

### 4.1 Configuration Verification
- **`package.json`**:
  - Main build command: `node scripts/bundle-ache-firebase.mjs && npm run build:cie10 && tsc -b && vite build`.
  - Core dependencies: React 19.2.6, Lucide React 0.511.0, Firebase 12.15.0, pdf-lib 1.17.1, docx 9.7.1, docxtemplater 3.69.0, xlsx 0.18.5, pptxgenjs 4.0.1.
  - Dev dependencies: TypeScript ~6.0.2, Vite ^8.0.12, Tailwind CSS ^3.4.19, @vitejs/plugin-react ^6.0.1.
- **`tsconfig.app.json`**:
  - `target: es2023`, `moduleResolution: bundler`, `allowImportingTsExtensions: true`, `verbatimModuleSyntax: true`, `noUnusedLocals: true`, `noUnusedParameters: true`.
- **`vite.config.ts`**:
  - `manualChunks` configured cleanly for `vendor-react`, `vendor-firebase`, `vendor-xlsx`, `vendor-docs`, `vendor-pdf`, `vendor-pptx`, `vendor-icons`.

### 4.2 TypeScript & Build Verification Results
- Executed `npx tsc --noEmit`: **0 errors**.
- Executed `npm run build`:
  - `bundle-ache-firebase.mjs`: Bundles successfully to `public/ache-swift/assets/firebase-bundle.js`.
  - `build:cie10`: Successfully generates `public/data/cie10-catalog.json` (10,982 codes, ~628 KB).
  - `tsc -b`: Exits with 0 errors.
  - `vite build`: Successfully builds all chunks to `dist/`.

### 4.3 Potential Blockers & Prevention Guidelines
1. **Unused Imports / Variables:**
   Because `"noUnusedLocals": true` and `"noUnusedParameters": true` are active, any unused variable will fail `tsc -b`. Always keep imports clean.
2. **Type Imports with `verbatimModuleSyntax`:**
   Always use `import type { ... }` when importing interfaces or type aliases.
3. **Chunk Size Limits:**
   Vite warns if a chunk exceeds 600 kB. Large libraries (XLSX, docx, pdf-lib, pptxgenjs) are correctly separated in `vite.config.ts`.

---

## 5. Concrete Recommendations for the Implementer

1. **Step 1 — Navigation Update:**
   Edit `src/constants/navigation.ts`: Change label of `aseguradoras` entry in `APP_SECTIONS` to `'Seguros y Finanzas'` and `shortLabel` to `'Seg. y Fin.'`.
2. **Step 2 — Receipt Component:**
   Create `src/components/insurance/HospitalReceiptPanel.tsx`:
   - Interactive letterhead receipt component displaying live totals, itemized services, badges, and print trigger.
3. **Step 3 — Workspace Refactoring:**
   Upgrade `src/components/SegurosHub.tsx`:
   - Implement split layout: Left side contains Tabbed view (Cuentas/Cobranza, Informes de Aseguradora, Tarifario), Right side displays `HospitalReceiptPanel` for the selected patient.
   - Embed `FinanzasTab` and `InformeAseguradoraTab` directly into the sub-tabs so users have zero friction.
4. **Step 4 — Print Utility:**
   Add `printHospitalReceipt` to `src/utils/print.ts` to support instant printable letterhead receipts.
5. **Step 5 — Verification:**
   Run `npm run build` to confirm 0 TypeScript / bundling errors.

---
*Report prepared by Explorer 3.*
