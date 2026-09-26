# Specification & Architectural Discovery Report: Billing, Insurance Claims & CFDI 4.0 Mock Integration

**Agent:** `spec_miner_survey7_2`  
**Working Directory:** `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\spec_miner_survey7_2`  
**Date / Timestamp:** 2026-09-18T09:50:00Z  
**Target Milestone:** Administrative & Operational Expansion (Survey 2 — R1 & R5)  
**Authoritative Sources:**
- `ORIGINAL_REQUEST.md` (specifically requirements ## 2026-09-18T09:22:00Z: R1, R5, Programmatic Verification R1)
- `DISPATCH.md` in `.agents/spec_miner_survey7_2/`
- `project_analysis_report.md` (Section 6.1: Facturación Electrónica Hospitalaria CFDI 4.0 & PAC Integration)
- `src/services/billingEngine.ts`
- `src/utils/insurerPriceResolver.ts`
- `src/constants/services.ts`
- `src/constants/aseguradoras.ts`
- `src/constants/hospitalBranding.ts`
- `src/types.ts` & `src/types/settings.ts`
- `src/components/FinanzasTab.tsx`
- `src/components/insurance/InsuranceSiniestrosPanel.tsx`
- `src/components/insurance/HospitalReceiptPanel.tsx`
- `src/components/analytics/AnalyticsRevenueCycle.tsx`
- `src/services/dgisXmlService.ts` & `src/utils/clinicalPdfEngine.ts`
- `scripts/test-e2e-suite.mjs` (Module M07: Finanzas y Cobranza & Lifecycle tests)

---

## 1. Executive Summary

This report establishes the authoritative specification for **Requirement R1 (Billing & Insurance Management)** and **Requirement R5 (Controlled External APIs / Mock Sandbox)**.

### Core Objectives:
1. **Accounts Receivable (AR) & Insurance Claims System**:
   - Provide institutional tracking of pending, billed, paid, and rejected insurance claims grouped by insurance company (aseguradora) and convenio.
   - Model the financial lifecycle between Patient, Hospital, and Insurer: Carta de Garantía (Authorized Amount), Deductible (Deducible), Co-pay / Co-insurance (Coaseguro), Out-of-Pocket Cap (Tope de Coaseguro), Patient Responsibility, and Insurer Net Payable.
2. **Fiscal Invoice (CFDI 4.0 & PDF) Architecture**:
   - Comply with the Mexican Tax Authority (SAT) CFDI version 4.0 specification, including official SAT catalogs (`ClaveProdServ`, `ClaveUnidad`, `UsoCFDI`, `ObjetoImpuesto`, `FormaPago`, `MetodoPago`, `RegimenFiscal`).
   - Structure standard XML digital invoice stamping (Timbre Fiscal Digital v1.1, UUID v4, SelloCFD, SelloSAT, Cadena Original, CBB/QR code).
   - Generate vector PDF invoices via `pdf-lib` (pure TypeScript/JavaScript, running headless in Node.js and the browser without DOM dependencies).
3. **Controlled Sandbox / Mock PAC API**:
   - Implement the CFDI stamping logic through a deterministic mock/sandbox service (`cfdiMockService.ts`), completely isolating development from live SAT PAC production endpoints while guaranteeing exact schema parity.
   - Satisfy **Programmatic Verification (R1)**: A test script executes the mock CFDI generation, stamping, and XML/PDF export, immediately transitioning the internal Accounts Receivable claim state from `'Pending'` to `'Billed'`.

---

## 2. Current Codebase State & Asset Inventory

### 2.1 Existing Services and Engines

| Path | Purpose & Discovered Capabilities | Relevant Functions / Types |
|---|---|---|
| `src/services/billingEngine.ts` | Complete financial engine: catalog price lookup with insurer agreement discounts, automatic charge generation from clinical orders & clinical note NLP, charge merging, and financial totals breakdown. | `matchServicePrice()`, `generateAutoCharges()`, `mergeFinanzasAutoCharges()`, `syncPatientFinanzas()`, `calculateFinanzasTotals()`, `DetailedFinanzasTotals` |
| `src/utils/insurerPriceResolver.ts` | Normalizes insurer names into canonical keys and resolves agreed tariffs from `ServicePrice.preciosPorAseguradora`. | `normalizeInsurerKey()`, `DEFAULT_TABULADOR_INSURERS`, `resolveServicePrice()` |
| `src/constants/services.ts` | Master hospital fee schedule containing base prices for consultations, specialty interconsultations, procedures, operating rooms, hospital beds, and surgical supplies/RPBI. | `DEFAULT_SERVICE_PRICES`, `slug()` |
| `src/constants/aseguradoras.ts` | Catalog of insurers and agreements (Quálitas, Quálitas Salud, General de Seguros, Convenio Láser, Convenio Farms LLC, MAPFRE, Consultas Privadas). | `ASEGURADORAS_CON_FORMATOS`, `isOnlyHistoriaClinicaInsurer()` |
| `src/constants/hospitalBranding.ts` | Institutional hospital metadata (legal name, address, phone, logo Base64). | `HOSPITAL_NAME`, `HOSPITAL_ADDRESS`, `HOSPITAL_LOGO_BASE64` |
| `src/components/FinanzasTab.tsx` | Patient-level billing workspace: itemized charges, tabulador search, manual charge addition, payment recording, and guarantee letter semaphore. | `FinanzasTab`, `BLANK_FINANZAS` |
| `src/components/insurance/InsuranceSiniestrosPanel.tsx` | Guarantee letter (Carta de Garantía) consumption monitor: authorized amount vs. charges, consumption percentage bar, and over-limit warnings. | `InsuranceSiniestrosPanel` |
| `src/components/insurance/HospitalReceiptPanel.tsx` | Live preview and printing of hospital receipt / note of charges (`REC-${patient.id}`). | `HospitalReceiptPanel` |
| `src/components/analytics/AnalyticsRevenueCycle.tsx` | Hospital-wide revenue matrix aggregating charges, payments, and balances grouped by insurer (`p.aseguradora`). | `AnalyticsRevenueCycle` |
| `src/services/dgisXmlService.ts` | XML generator reference demonstrating clean schema-compliant XML generation in TypeScript. | `DgisXmlService.generateXml()`, `escapeXml()` |
| `src/utils/clinicalPdfEngine.ts` | Pure `pdf-lib` vector PDF generation reference (creating PDFDocument, embedding fonts, drawing lines/text/boxes, calculating heights). | `ClinicalPdfEngine.generateExpedientePdf()` |
| `package.json` | Already includes `pdf-lib: ^1.17.1` (headless PDF engine) and `tsx: ^4.23.12` (Node execution engine). | Dependencies |

### 2.2 Existing Data Models

1. **`Patient` (`src/types.ts`)**:
   - `aseguradora`: string (e.g. `'Quálitas'`, `'Chubb'`, `'GNP'`, `'Particular'`)
   - `poliza`?: string (Insurance policy number)
   - `siniestro`?: string (Insurance claim/accident tracking number)
   - `montoInicial` (inside `finanzas`): Authorized amount from guarantee letter (Carta Garantía)
   - `finanzas`?: `Finanzas`

2. **`Finanzas` (`src/types.ts`)**:
   - `montoInicial`: number (authorized amount)
   - `numeroAutorizacion`: string (claim authorization code)
   - `estadoTramite`: `'En revisión' | 'Autorizado' | 'Rechazado' | 'Finiquitado'`
   - `cargos`: `CargoItem[]`
   - `abonos`: `{ monto: number; fecha: string; concepto?: string }[]`
   - `descuentoPorcentaje`?: number; `descuentoMonto`?: number
   - `aplicaIva`?: boolean; `ivaPorcentaje`?: number
   - `deducible`?: number; `coaseguroPorcentaje`?: number; `topeCoaseguro`?: number
   - `observaciones`?: string; `deletedAutoSourceKeys`?: string[]

3. **`CargoItem` (`src/types.ts`)**:
   - `id`?: string; `concepto`: string; `monto`: number; `categoria`?: string; `cantidad`?: number
   - `precioUnitario`?: number; `descuento`?: number; `autoGenerated`?: boolean; `sourceType`?: string; `sourceKey`?: string; `fecha`?: string; `notas`?: string

4. **Identified Architectural Gaps**:
   - The current data structures track billing solely inside each patient record (`patient.finanzas`).
   - There is no central **`Claim`** model representing an accounts receivable claim document.
   - There is no claim status lifecycle supporting the explicit **`'Pending' | 'Billed' | 'Paid' | 'Rejected'`** state machine required by R1.
   - There is no dedicated **Accounts Receivable Service** to manage cross-patient claims, aging buckets (0-30d, 31-60d, 61-90d, 90d+), and payment reconciliation.
   - Fiscal invoice (CFDI 4.0) generation and sandbox digital stamping are currently documented as future architectural plans in `project_analysis_report.md` (§ 6.1), but have not yet been instantiated as code.

---

## 3. Detailed Specification: Accounts Receivable & Insurance Claims (R1)

### 3.1 Domain Models Specification

```typescript
export type ClaimStatus = 'Pending' | 'Billed' | 'Paid' | 'Rejected';

export interface InsurerEntity {
  id: string;
  nombre: string;
  razonSocial: string;
  rfc: string;
  regimenFiscal: string; // e.g. "601"
  codigoPostal: string;
  usoCfdiDefault: string; // e.g. "G03"
  contactoCobranza?: string;
  emailCobranza?: string;
  telefono?: string;
  diasCredito?: number; // e.g. 30, 45, 60
  convenioActivo: boolean;
}

export interface ClaimItem {
  id: string;
  concepto: string;
  categoria: string;
  claveProdServ: string; // SAT catalog: e.g. "85121600"
  claveUnidad: string;   // SAT catalog: e.g. "E48", "H87"
  cantidad: number;
  precioUnitario: number;
  descuento: number;
  importe: number;
  aplicaIva: boolean;
  ivaMonto: number;
}

export interface Claim {
  id: string;                      // e.g. "CLM-2026-0001"
  patientId: string;
  patientFolio: string;
  patientNombre: string;
  insurerId: string;
  insurerNombre: string;
  poliza: string;
  siniestro: string;
  numeroAutorizacion: string;
  fechaIngreso: string;
  fechaEgreso?: string;
  
  // Financial Breakdowns
  montoAutorizadoCarta: number;    // Carta de garantía
  subtotalBruto: number;
  descuentoTotal: number;
  ivaTotal: number;
  totalNeto: number;
  
  // Insurer vs Patient Split
  deducible: number;
  coaseguroPorcentaje: number;
  coaseguroMonto: number;
  cargoAseguradora: number;        // Reclamable amount to insurer
  cargoPaciente: number;           // Out-of-pocket for patient
  totalAbonosPaciente: number;
  saldoPendientePaciente: number;
  
  // Claim Status & Invoicing
  status: ClaimStatus;             // Strictly 'Pending' | 'Billed' | 'Paid' | 'Rejected'
  createdAt: string;
  billedAt?: string;
  paidAt?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  
  // Fiscal CFDI Link
  cfdiUuid?: string;               // SAT Folio Fiscal UUID
  cfdiFolio?: string;              // Internal invoice number e.g. "FAC-1001"
  cfdiSerie?: string;              // e.g. "A"
  
  items: ClaimItem[];
  notas?: string;
}

export interface AccountsReceivableSummary {
  totalClaims: number;
  totalPendingAmount: number;
  totalBilledAmount: number;
  totalPaidAmount: number;
  totalRejectedAmount: number;
  byInsurer: Record<string, {
    insurerName: string;
    claimsCount: number;
    pendingCount: number;
    pendingAmount: number;
    billedCount: number;
    billedAmount: number;
    paidCount: number;
    paidAmount: number;
    averageClaimAmount: number;
  }>;
  aging: {
    current_0_30: number;
    days_31_60: number;
    days_61_90: number;
    over_90: number;
  };
}
```

### 3.2 Canonical Insurers Catalog with Fiscal Metadata

| Insurer ID | Canonical Name | Official RFC | Régimen Fiscal | Código Postal | Uso CFDI | Default Credit Terms |
|---|---|---|---|---|---|---|
| `qualitas` | Quálitas Compañía de Seguros, S.A. de C.V. | `QSE931209T59` | 601 (General de Ley PM) | 14210 | G03 | 30 días |
| `chubb` | CHUBB Seguros México, S.A. | `ABA910729731` | 601 (General de Ley PM) | 06600 | G03 | 30 días |
| `gnp` | Grupo Nacional Provincial, S.A.B. | `GNP9211244T0` | 601 (General de Ley PM) | 04200 | G03 | 45 días |
| `axa` | AXA Seguros, S.A. de C.V. | `ASE9312108X0` | 601 (General de Ley PM) | 03100 | G03 | 30 días |
| `metlife` | MetLife México, S.A. de C.V. | `MME920701F91` | 601 (General de Ley PM) | 01376 | G03 | 45 días |
| `monterrey` | Seguros Monterrey New York Life, S.A. de C.V. | `SMN930524IP2` | 601 (General de Ley PM) | 06600 | G03 | 30 días |
| `mapfre` | MAPFRE México, S.A. | `MME930602B80` | 601 (General de Ley PM) | 06500 | G03 | 30 días |
| `banorte` | Seguros Banorte, S.A. de C.V. | `SBG9711247E6` | 601 (General de Ley PM) | 64000 | G03 | 30 días |
| `particular` | Paciente Particular (Público en General) | `XAXX010101000` | 616 (Sin obligaciones fiscales) | 21100 | D07 | Contado (PUE) |

---

## 4. Detailed Specification: Fiscal Invoicing (CFDI 4.0 & PDF Generation)

### 4.1 Mexican SAT CFDI 4.0 Technical Requirements

In strict adherence to SAT Anexo 20 (CFDI versión 4.0):

1. **Hospital Emitter (Emisor)**:
   - **RFC**: `HMC160301ABC` (Sandbox test fallback: `EKU9003173C9`)
   - **Nombre / Razón Social**: `HOSPITAL MÉDICA DE LA CIUDAD S.A. DE C.V.`
   - **Régimen Fiscal**: `601` (General de Ley Personas Morales)
   - **Lugar de Expedición**: `21100` (Mexicali, B.C.)

2. **Receiver (Receptor)**:
   - **Corporate Insurer**: RFC of the insurance company, corporate legal name matching SAT SAT-LCO exact uppercase spelling, DomicilioFiscalReceptor (Postal Code), RegimenFiscalReceptor `601`, UsoCFDI `G03` (Gastos en general).
   - **Individual Patient**: Taxpayer RFC or generic `XAXX010101000`, full uppercase patient name, patient postal code, RegimenFiscalReceptor `616` or `605`, UsoCFDI `D07` (Honorarios médicos, dentales y gastos hospitalarios).

3. **SAT Catalog Bindings**:
   - `ClaveProdServ`:
     - `85121600`: Servicios médicos de urgencias, hospitalización y atención médica integral
     - `85121500`: Servicios de consulta médica general y de especialidades
     - `85121800`: Servicios de análisis clínicos y laboratorio médico
     - `85121900`: Servicios de imagenología y radiología médica
     - `51101500`: Medicamentos y fármacos hospitalarios
     - `42142900`: Insumos quirúrgicos, material de curación y apósitos
     - `85122100`: Terapia respiratoria e intervenciones en consultorio
   - `ClaveUnidad`:
     - `E48`: Unidad de servicio (consultas, estudios, días de estancia)
     - `H87`: Pieza / Medicamento / Consumible
   - `ObjetoImpuesto`:
     - `02`: Sí objeto de impuesto (aplica desglose de IVA)
     - `01`: No objeto de impuesto (para conceptos puros exentos por Art. 15 Fracc. XIV Ley del IVA)
   - `MetodoPago` & `FormaPago`:
     - Insurance claims billed to accounts receivable: `MetodoPago = "PPD"` (Pago en parcialidades o diferido), `FormaPago = "99"` (Por definir).
     - Out-of-pocket cash/card settlements: `MetodoPago = "PUE"` (Pago en una sola exhibición), `FormaPago = "01"` (Efectivo), `"03"` (Transferencia), or `"04"` (Tarjeta de crédito).

4. **Digital Stamping (Timbre Fiscal Digital 1.1)**:
   - `UUID`: Random RFC4122 v4 UUID formatted as `8-4-4-4-12` hex characters (e.g. `4F6A8B9C-1D2E-4F3A-8B9C-1D2E3F4A5B6C`).
   - `FechaTimbrado`: ISO timestamp (e.g. `2026-09-18T09:50:00`).
   - `RfcProvCertif`: PAC RFC identifier (e.g. `SED1102088J7` / `SAT970701NN3`).
   - `NoCertificadoSAT`: 20-digit mock certificate series (e.g. `00001000000504465028`).
   - `NoCertificadoEmisor`: 20-digit hospital certificate series (e.g. `00001000000508932451`).
   - `SelloCFD`: Base64 simulated RSA-SHA256 signature over original chain.
   - `SelloSAT`: Base64 simulated SAT authorization signature.
   - `CadenaOriginalEmisor`: Pipe string compliant with SAT Annex 20:  
     `||4.0|HMC|1001|2026-09-18T09:50:00|99|15000.00|MXN|17400.00|I|PPD|21100|HMC160301ABC|HOSPITAL MÉDICA DE LA CIUDAD S.A. DE C.V.|601|...||`
   - `QR Code URL`: Official SAT verification string:  
     `https://verificacfdi.facturaelectronica.sat.gob.mx/default.aspx?id=${uuid}&re=${rfcEmisor}&rr=${rfcReceptor}&tt=${total}&fe=${sello8}`

### 4.2 CFDI 4.0 XML Specification

```xml
<?xml version="1.0" encoding="UTF-8"?>
<cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.sat.gob.mx/cfd/4 http://www.sat.gob.mx/sitio_internet/cfd/4/cfdv40.xsd"
  Version="4.0"
  Serie="FAC"
  Folio="1001"
  Fecha="2026-09-18T09:50:00"
  Sello="MOCK_SELLO_CFD_BASE64_HASH_DATA"
  FormaPago="99"
  NoCertificado="00001000000508932451"
  Certificado="MOCK_CERTIFICADO_BASE64_BYTES"
  SubTotal="15000.00"
  Descuento="0.00"
  Moneda="MXN"
  Total="17400.00"
  TipoDeComprobante="I"
  Exportacion="01"
  MetodoPago="PPD"
  LugarExpedicion="21100">
  <cfdi:Emisor
    Rfc="HMC160301ABC"
    Nombre="HOSPITAL MÉDICA DE LA CIUDAD S.A. DE C.V."
    RegimenFiscal="601" />
  <cfdi:Receptor
    Rfc="QSE931209T59"
    Nombre="QUÁLITAS COMPAÑÍA DE SEGUROS, S.A. DE C.V."
    DomicilioFiscalReceptor="14210"
    RegimenFiscalReceptor="601"
    UsoCFDI="G03" />
  <cfdi:Conceptos>
    <cfdi:Concepto
      ClaveProdServ="85121600"
      NoIdentificacion="SRV-001"
      Cantidad="1.00"
      ClaveUnidad="E48"
      Unidad="Servicio"
      Descripcion="Atención de urgencias, hospitalización y valoración clínica (Paciente: Mario López · Siniestro: SIN-200 · Póliza: POL-100)"
      ValorUnitario="15000.00"
      Importe="15000.00"
      Descuento="0.00"
      ObjetoImp="02">
      <cfdi:Impuestos>
        <cfdi:Traslados>
          <cfdi:Traslado
            Base="15000.00"
            Impuesto="002"
            TipoFactor="Tasa"
            TasaOCuota="0.160000"
            Importe="2400.00" />
        </cfdi:Traslados>
      </cfdi:Impuestos>
    </cfdi:Concepto>
  </cfdi:Conceptos>
  <cfdi:Impuestos TotalImpuestosTrasladados="2400.00">
    <cfdi:Traslados>
      <cfdi:Traslado
        Base="15000.00"
        Impuesto="002"
        TipoFactor="Tasa"
        TasaOCuota="0.160000"
        Importe="2400.00" />
    </cfdi:Traslados>
  </cfdi:Impuestos>
  <cfdi:Complemento>
    <tfd:TimbreFiscalDigital xmlns:tfd="http://www.sat.gob.mx/TimbreFiscalDigital"
      xsi:schemaLocation="http://www.sat.gob.mx/TimbreFiscalDigital http://www.sat.gob.mx/sitio_internet/cfd/TimbreFiscalDigital/TimbreFiscalDigitalv11.xsd"
      Version="1.1"
      UUID="4F6A8B9C-1D2E-4F3A-8B9C-1D2E3F4A5B6C"
      FechaTimbrado="2026-09-18T09:50:00"
      RfcProvCertif="SED1102088J7"
      SelloCFD="MOCK_SELLO_CFD_BASE64_HASH_DATA"
      NoCertificadoSAT="00001000000504465028"
      SelloSAT="MOCK_SELLO_SAT_BASE64_HASH_DATA" />
  </cfdi:Complemento>
</cfdi:Comprobante>
```

### 4.3 PDF Generation Specification (Representación Impresa)

The PDF generation utilizes `pdf-lib` (embedded in project dependencies) to construct a standard Mexican CFDI invoice graphic layout:
1. **Document Dimensions & Fonts**: Standard Letter (`[612, 792]` points), Standard Helvetica / HelveticaBold.
2. **Institutional Header**:
   - Hospital name: "Hospital Médica de la Ciudad", RFC, Tax Regime, Address, Phone.
   - Fiscal box (upper right): Type of Voucher ("I - Ingreso"), Folio Fiscal (UUID), Certificado SAT, Certificado Emisor, Date and Time of Emission and Certification.
3. **Receptor & Policy Reference**:
   - Insurer or Patient name, RFC, Tax Regime, Postal Code, Uso CFDI.
   - Policy Number (Póliza), Claim Number (Siniestro), Authorization Number (No. Autorización).
4. **Table of Concepts**:
   - Columns: Clave SAT, Cantidad, Unidad, Descripción, Precio Unitario, Descuento, IVA, Importe.
5. **Totals Section**:
   - Subtotal, Descuento, IVA (16%), Total (en número y en letra: *"Diecisiete mil cuatrocientos pesos 00/100 M.N."*).
   - Forma de pago (`99 - Por definir`), Método de pago (`PPD - Pago en parcialidades o diferido`).
6. **Fiscal Footnotes & Security Stamps**:
   - Cadena Original del Complemento de Certificación del SAT (wrapped in 6pt font).
   - Sello Digital del Emisor & Sello Digital del SAT.
   - CBB (Código de Barras Bidimensional) box or QR Code placeholder.
   - Mandatory SAT legend: *"Este documento es una representación impresa de un CFDI versión 4.0"*.

---

## 5. Detailed Specification: Controlled Sandbox / Mock API (R5 & R1)

### 5.1 Architecture & Sandboxing Strategy

To satisfy **R5** (*"build the integration logic but route the final execution through a mock API or sandbox environment to prevent issuing real fiscal documents during development"*):
1. **No External Network Calling**: The service must never attempt real HTTP calls to SAT or live PAC servers in dev/test environments.
2. **Simulation Fidelity**: The mock API service will compute all actual XML tags, validate required SAT fields, compute taxes with precision (`toFixed(2)`), generate standard UUID v4 strings, simulate digital signatures using reproducible cryptographic hashes, and render standard binary PDF documents.
3. **Service Interface (`cfdiMockService.ts`)**:

```typescript
export interface CfdiInvoiceRequest {
  claim: Claim;
  serie?: string;
  formaPago?: string;
  metodoPago?: string;
  receptorRfc?: string;
  receptorNombre?: string;
  receptorRegimen?: string;
  receptorCp?: string;
  receptorUsoCfdi?: string;
}

export interface CfdiInvoiceResult {
  success: boolean;
  uuid: string;
  folio: string;
  serie: string;
  fechaTimbrado: string;
  xml: string;
  pdfBytes: Uint8Array;
  qrUrl: string;
  cadenaOriginal: string;
  selloEmisor: string;
  selloSat: string;
  noCertificadoSat: string;
  noCertificadoEmisor: string;
  status: 'Stamped' | 'Simulated';
}

export class CfdiMockService {
  /**
   * Generates CFDI 4.0 XML and PDF, performs sandbox digital stamping,
   * and returns complete fiscal artifacts.
   */
  static async stampInvoice(request: CfdiInvoiceRequest): Promise<CfdiInvoiceResult>;

  /**
   * Transitions an accounts receivable claim to 'Billed' upon successful stamping,
   * linking the generated UUID, folio, and timestamps.
   */
  static transitionClaimToBilled(claim: Claim, invoiceResult: CfdiInvoiceResult): Claim;

  /**
   * Simulates CFDI cancellation with official SAT cancellation motives (01, 02, 03, 04).
   */
  static async cancelInvoice(uuid: string, motivo: '01' | '02' | '03' | '04'): Promise<{ success: boolean; uuid: string; motivo: string }>;
}
```

### 5.2 Programmatic Verification (R1) Verification Flow

```
[Seeded Claim: Status = 'Pending']
             │
             ▼
[Call: CfdiMockService.stampInvoice(request)]
             │
             ├─► 1. Validates claim items and fiscal data
             ├─► 2. Builds compliant CFDI 4.0 XML string
             ├─► 3. Generates UUID v4 & mock digital signatures
             ├─► 4. Generates binary PDF with pdf-lib
             │
             ▼
[Call: CfdiMockService.transitionClaimToBilled(claim, invoiceResult)]
             │
             ├─► Asserts claim.status === 'Pending'
             ├─► Sets claim.status = 'Billed'
             ├─► Records claim.billedAt = timestamp
             ├─► Links claim.cfdiUuid = invoiceResult.uuid
             ├─► Links claim.cfdiFolio = invoiceResult.folio
             │
             ▼
[Resulting Claim: Status = 'Billed']
```

---

## 6. Features Discovered

| # | Category | Feature | Description | Inputs | Outputs | Error Behavior | Discovered Via |
|---|---|---|---|---|---|---|---|
| 1 | Billing | Tariff Price Resolution | Resolves service price from base price or insurer-specific agreement tariff. | `ServicePrice`, `insurerName` | Resolved price, `isCustom` flag, canonical key | Falls back to base tariff or default category price | `src/utils/insurerPriceResolver.ts` |
| 2 | Billing | Automatic Charge Generation | Generates hospital charges automatically from lab/imaging orders, specialty consults, bed stays, and clinical note NLP. | `Patient`, `ServicePrice[]` | `CargoItem[]` with `autoGenerated: true` | Gracefully returns empty array if no orders or clinical procedures found | `src/services/billingEngine.ts:129` |
| 3 | Billing | Financial Total Calculations | Computes subtotal, discounts, IVA (16%), authorized insurance amount, deductible, co-pay (coaseguro), and net patient balance. | `Finanzas`, `insurerName` | `DetailedFinanzasTotals` | Clamps discounts to subtotal; clamps balances to 0 minimum | `src/services/billingEngine.ts:621` |
| 4 | Billing | Silent Background Finanzas Sync | Automatically keeps patient charges in sync with clinical orders and stay changes while preserving manual charges. | `Patient`, `ServicePrice[]` | Merged `Patient.finanzas` | Deleted auto-items in `deletedAutoSourceKeys` are never re-added | `src/services/billingEngine.ts:535` |
| 5 | Insurance | Carta de Garantía Semaphore | Real-time visual semaphore tracking percentage of authorized amount consumed by hospital charges. | `Patient`, `Theme` | Progress bar, green/yellow/red alert badge | Flags red pulsating alert when expenses exceed authorized limit | `src/components/insurance/InsuranceSiniestrosPanel.tsx` |
| 6 | Invoicing | Hospital Official Receipt Printing | Prints official hospital statement/receipt with institutional logo, breakdown of services, abonos, and signatures. | `Patient`, `Finanzas` | Formatted printable HTML window | Alerts if popups blocked in browser | `src/utils/print.ts:1118` |
| 7 | Accounts Receivable | Revenue Cycle Analytics | Cross-patient financial analytics aggregating charges, abonos, and pending balances by insurer. | `Patient[]` | Multi-insurer recovery rates, average ticket, pending saldo | Defaults to 0 / empty state if patients array is empty | `src/components/analytics/AnalyticsRevenueCycle.tsx` |
| 8 | Claims | Claim Entity & Status Lifecycle | Structured insurance claim tracking with strict state transitions: `'Pending'` -> `'Billed'` -> `'Paid'` or `'Rejected'`. | Patient data, charges, policy/claim numbers | `Claim` record | Rejects invalid transitions (e.g. attempting to bill an already billed claim) | `ORIGINAL_REQUEST.md` (§ R1) & `spec_report.md` |
| 9 | Invoicing | CFDI 4.0 XML Generation | Generates compliant SAT CFDI 4.0 XML string with `Emisor`, `Receptor`, itemized `Conceptos`, and `Impuestos`. | `Claim`, fiscal metadata | XML string compliant with SAT Annex 20 | Throws validation error if RFC or mandatory fields missing | `project_analysis_report.md` (§ 6.1) |
| 10 | Invoicing | CFDI 4.0 Mock Digital Stamping | Simulates SAT PAC stamping: assigns UUID v4, date, SelloCFD, SelloSAT, and Cadena Original. | CFDI data | Stamped `TimbreFiscalDigital` record | Rejects missing claim items or negative total | `ORIGINAL_REQUEST.md` (§ R1, R5) |
| 11 | Invoicing | Headless CFDI PDF Generation | Generates official PDF invoice (Representación Impresa) using `pdf-lib` with vector typography, tables, and SAT metadata. | Stamped CFDI data | `Uint8Array` (binary PDF buffer) | Encodes WinAnsi characters safely | `src/utils/clinicalPdfEngine.ts` |
| 12 | Sandboxing | Claim Transition to 'Billed' | Sandbox API endpoint that validates stamping and updates claim state from `'Pending'` to `'Billed'`. | `claimId`, `CfdiInvoiceResult` | Updated `Claim` with `status: 'Billed'`, `billedAt`, `cfdiUuid` | Fails if claim is not in `'Pending'` status | `ORIGINAL_REQUEST.md` (Programmatic Verification R1) |
| 13 | Claims | Accounts Receivable Tracking by Insurer | Service to query, filter, and aggregate pending vs. billed vs. paid claims with aging analysis (0-30d, 31-60d, 61-90d, 90d+). | Filter params (`insurerId`, `status`) | `AccountsReceivableSummary` | Returns zeroed summaries on empty sets | `ORIGINAL_REQUEST.md` (§ R1) |

---

## 7. Edge Cases

| # | Feature | Input | Observed / Expected Behavior |
|---|---|---|---|
| 1 | Service Price Resolver | Insurer with accents or mixed casing (e.g. `'Quálitas Seguros México'`) | Normalized by `normalizeInsurerKey()` to `'qualitas'`, correctly matching the tariff agreement table. |
| 2 | Service Price Resolver | Unrecognized insurer name (e.g. `'Seguros La Paz'`) | Normalizes to slug and cleanly falls back to `'particular'` base tariff with `isCustom: false`. |
| 3 | Financial Totals | Global discount greater than subtotal (e.g. subtotal $1,000, discount $1,500) | `descuentoMonto` is clamped to `subtotalBruto` ($1,000), ensuring `subtotalConDescuento` never drops below 0. |
| 4 | Financial Totals | Patient with insurer but authorized amount is 0 (carta aún no autorizada) | Entire total is computed under `cargoAseguradora = cubierto`, and `saldoRestante = totalNeto - totalAbonos` without throwing NaN or division by zero. |
| 5 | Carta Garantía Monitor | Accrued hospital charges exceed authorized amount by >100% | Percent used clamped to 100% in bar; over-limit alert displays red badge *"Límite Excedido (Requiere Ampliación)"*. |
| 6 | Automatic Charges | Patient with deleted auto-charge (present in `deletedAutoSourceKeys`) | `mergeFinanzasAutoCharges()` filters out the key, ensuring user-deleted automatic items are not resurrected on re-sync. |
| 7 | CFDI Fiscal Validation | Generic public RFC (`XAXX010101000`) for private patient | Requires RegimenFiscal `616` (Sin obligaciones fiscales) or `605`, UsoCFDI `D07` or `S01`, and DomicilioFiscal matching hospital postal code `21100`. |
| 8 | CFDI Sandbox Stamping | Multiple items with 0% vs 16% IVA | Correctly separates bases and taxes in `<cfdi:Traslado>` blocks, calculating total taxes accurately. |
| 9 | State Machine Transition | Calling `transitionClaimToBilled` on a claim already in `'Billed'` or `'Paid'` state | Throws strict state error: *"Cannot transition claim [CLM-ID] to Billed: current status is [status]"*. |
| 10 | PDF Generation | Headless execution in Node.js environment (`npm test` / tsx script) | `pdf-lib` creates the binary document and saves `Uint8Array` with valid `%PDF-1.7` header and correct byte length without referencing `window` or `document`. |
| 11 | Accounts Receivable | Insurer with multiple claims: 2 pending, 1 billed, 1 paid | Correctly distributes counts and amounts into separate buckets (`pendingAmount`, `billedAmount`, `paidAmount`) and updates recovery rate. |
| 12 | Special Characters in Patient Name | Patient name containing quotes or ampersands (e.g. `O'Connor & Smith`) | `escapeXml()` sanitizes values to `O&apos;Connor &amp; Smith`, preventing XML parse corruptions. |

---

## 8. Programmatic Verification Strategy for R1

The acceptance criteria explicitly state:
> **Programmatic Verification (R1)**: A script or test function successfully simulates generating a fiscal invoice (CFDI) and updates the internal accounts receivable state to "Billed".

### 8.1 Verification Implementation Plan
1. **Target Test Script**: `scripts/test-billing-cfdi-sandbox.mjs` (can also be hooked into `scripts/test-e2e-suite.mjs`).
2. **Execution Command**: `node --experimental-strip-types scripts/test-billing-cfdi-sandbox.mjs` or `npm test`.
3. **Test Steps**:
   - **Step 1 (Seed Claim)**: Instantiate a mock patient with insurance (`Quálitas`), policy `POL-2026-99`, siniestro `SIN-8842`, authorized amount $20,000.00, and 3 hospital charges ($12,000.00 total).
   - **Step 2 (Initialize AR)**: Register the claim in the Accounts Receivable system. Verify its initial state is strictly `'Pending'`.
   - **Step 3 (Invoke Sandbox Stamping)**: Call `CfdiMockService.stampInvoice({ claim })`.
     - Verify returned `xml` contains `Version="4.0"`, `Rfc="QSE931209T59"`, and `<tfd:TimbreFiscalDigital>`.
     - Verify returned `uuid` is a valid 36-character UUID string.
     - Verify returned `pdfBytes` is a `Uint8Array` of length > 5,000 bytes starting with `%PDF-`.
   - **Step 4 (Transition State)**: Call `CfdiMockService.transitionClaimToBilled(claim, invoiceResult)`.
     - Verify `claim.status === 'Billed'`.
     - Verify `claim.billedAt` is populated.
     - Verify `claim.cfdiUuid === invoiceResult.uuid`.
   - **Step 5 (Verify AR Tracking)**: Query the Accounts Receivable summary. Verify the claim moved out of the `'Pending'` bucket and into the `'Billed'` bucket for `Quálitas`.
