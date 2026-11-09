/**
 * MediSwift Hospital Information System (HIS)
 * Billing, Accounts Receivable & CFDI 4.0 Domain Models
 */

export type ClaimStatus = 'Pending' | 'Billed' | 'Paid' | 'Rejected';

export interface InsurerEntity {
  id: string;
  nombre: string;
  razonSocial: string;
  rfc: string;
  regimenFiscal: string; // e.g. "601" (General de Ley Personas Morales)
  codigoPostal: string;
  usoCfdiDefault: string; // e.g. "G03" (Gastos en general)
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
  cfdiSerie?: string;              // e.g. "FAC"

  items: ClaimItem[];
  notas?: string;
}

export interface InsurerAgingSummary {
  insurerName: string;
  claimsCount: number;
  pendingCount: number;
  pendingAmount: number;
  billedCount: number;
  billedAmount: number;
  paidCount: number;
  paidAmount: number;
  averageClaimAmount: number;
}

export interface AccountsReceivableSummary {
  totalClaims: number;
  totalPendingAmount: number;
  totalBilledAmount: number;
  totalPaidAmount: number;
  totalRejectedAmount: number;
  byInsurer: Record<string, InsurerAgingSummary>;
  aging: {
    current_0_30: number;
    days_31_60: number;
    days_61_90: number;
    over_90: number;
  };
}

export interface CfdiInvoiceRequest {
  claim: Claim;
  serie?: string;
  folio?: string;
  formaPago?: string; // SAT Formas de Pago: e.g. "99" (Por definir), "03" (Transferencia)
  metodoPago?: string; // SAT Método de Pago: e.g. "PPD" (Parcialidades o diferido), "PUE" (Una sola exhibición)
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

/**
 * Institutional Insurers Catalog with Fiscal Metadata
 */
export const CANONICAL_INSURERS: Record<string, InsurerEntity> = {
  qualitas: {
    id: 'qualitas',
    nombre: 'Quálitas',
    razonSocial: 'QUÁLITAS COMPAÑÍA DE SEGUROS, S.A. DE C.V.',
    rfc: 'QSE931209T59',
    regimenFiscal: '601',
    codigoPostal: '14210',
    usoCfdiDefault: 'G03',
    contactoCobranza: 'Lic. Mariana Morales',
    emailCobranza: 'siniestros.medica@qualitas.com.mx',
    telefono: '800-800-2880',
    diasCredito: 30,
    convenioActivo: true,
  },
  chubb: {
    id: 'chubb',
    nombre: 'CHUBB',
    razonSocial: 'CHUBB SEGUROS MÉXICO, S.A.',
    rfc: 'ABA910729731',
    regimenFiscal: '601',
    codigoPostal: '06600',
    usoCfdiDefault: 'G03',
    contactoCobranza: 'C.P. Fernando Valenzuela',
    emailCobranza: 'proveedores.hospitales@chubb.com',
    telefono: '800-223-2001',
    diasCredito: 30,
    convenioActivo: true,
  },
  'general-seguros': {
    id: 'general-seguros',
    nombre: 'General de Seguros',
    razonSocial: 'GENERAL DE SEGUROS, S.A.B.',
    rfc: 'GSE720216J38',
    regimenFiscal: '601',
    codigoPostal: '03300',
    usoCfdiDefault: 'G03',
    contactoCobranza: 'Atención a Proveedores Médicos',
    emailCobranza: 'siniestros@generaldeseguros.com.mx',
    telefono: '800-288-4747',
    diasCredito: 30,
    convenioActivo: true,
  },
  'convenio-laser': {
    id: 'convenio-laser',
    nombre: 'Convenio Láser',
    razonSocial: 'CONVENIO LÁSER',
    rfc: 'XAXX010101000',
    regimenFiscal: '601',
    codigoPostal: '21100',
    usoCfdiDefault: 'G03',
    contactoCobranza: 'Coordinación de Convenios',
    emailCobranza: '',
    telefono: '',
    diasCredito: 30,
    convenioActivo: true,
  },
  'convenio-farms': {
    id: 'convenio-farms',
    nombre: 'Convenio Farms LLC',
    razonSocial: 'CONVENIO FARMS LLC',
    rfc: 'XEXX010101000',
    regimenFiscal: '616',
    codigoPostal: '21100',
    usoCfdiDefault: 'G03',
    contactoCobranza: 'Coordinación Internacional',
    emailCobranza: '',
    telefono: '',
    diasCredito: 30,
    convenioActivo: true,
  },
  mapfre: {
    id: 'mapfre',
    nombre: 'MAPFRE',
    razonSocial: 'MAPFRE MÉXICO, S.A.',
    rfc: 'MME930602B80',
    regimenFiscal: '601',
    codigoPostal: '06500',
    usoCfdiDefault: 'G03',
    contactoCobranza: 'Lic. Gabriela Vega',
    emailCobranza: 'cuentas.medicas@mapfre.com.mx',
    telefono: '800-849-8585',
    diasCredito: 30,
    convenioActivo: true,
  },
  particular: {
    id: 'particular',
    nombre: 'Particular',
    razonSocial: 'PACIENTE PARTICULAR (PÚBLICO EN GENERAL)',
    rfc: 'XAXX010101000',
    regimenFiscal: '616',
    codigoPostal: '21100',
    usoCfdiDefault: 'D07',
    contactoCobranza: 'Caja del Hospital',
    emailCobranza: '',
    telefono: '',
    diasCredito: 0,
    convenioActivo: false,
  },
  'consultas-privadas': {
    id: 'consultas-privadas',
    nombre: 'Consulta privada',
    razonSocial: 'CONSULTA PRIVADA (PÚBLICO EN GENERAL)',
    rfc: 'XAXX010101000',
    regimenFiscal: '616',
    codigoPostal: '21100',
    usoCfdiDefault: 'D07',
    contactoCobranza: 'Caja del Hospital',
    emailCobranza: '',
    telefono: '',
    diasCredito: 0,
    convenioActivo: false,
  },
};
