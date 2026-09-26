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
  gnp: {
    id: 'gnp',
    nombre: 'GNP',
    razonSocial: 'GRUPO NACIONAL PROVINCIAL, S.A.B.',
    rfc: 'GNP9211244T0',
    regimenFiscal: '601',
    codigoPostal: '04200',
    usoCfdiDefault: 'G03',
    contactoCobranza: 'Ing. Rodrigo Sánchez',
    emailCobranza: 'facturacion.medica@gnp.com.mx',
    telefono: '800-400-9000',
    diasCredito: 45,
    convenioActivo: true,
  },
  axa: {
    id: 'axa',
    nombre: 'AXA',
    razonSocial: 'AXA SEGUROS, S.A. DE C.V.',
    rfc: 'ASE9312108X0',
    regimenFiscal: '601',
    codigoPostal: '03100',
    usoCfdiDefault: 'G03',
    contactoCobranza: 'Lic. Claudia Espinosa',
    emailCobranza: 'recepcion.gastosmedicos@axa.com.mx',
    telefono: '800-900-1292',
    diasCredito: 30,
    convenioActivo: true,
  },
  metlife: {
    id: 'metlife',
    nombre: 'MetLife',
    razonSocial: 'METLIFE MÉXICO, S.A. DE C.V.',
    rfc: 'MME920701F91',
    regimenFiscal: '601',
    codigoPostal: '01376',
    usoCfdiDefault: 'G03',
    contactoCobranza: 'Mtra. Patricia Mendoza',
    emailCobranza: 'reembolsos.hospitales@metlife.com.mx',
    telefono: '800-006-3854',
    diasCredito: 45,
    convenioActivo: true,
  },
  monterrey: {
    id: 'monterrey',
    nombre: 'Seguros Monterrey',
    razonSocial: 'SEGUROS MONTERREY NEW YORK LIFE, S.A. DE C.V.',
    rfc: 'SMN930524IP2',
    regimenFiscal: '601',
    codigoPostal: '06600',
    usoCfdiDefault: 'G03',
    contactoCobranza: 'Lic. Javier Rivas',
    emailCobranza: 'hospitales@mnyl.com.mx',
    telefono: '800-505-4000',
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
  banorte: {
    id: 'banorte',
    nombre: 'Banorte',
    razonSocial: 'SEGUROS BANORTE, S.A. DE C.V.',
    rfc: 'SBG9711247E6',
    regimenFiscal: '601',
    codigoPostal: '64000',
    usoCfdiDefault: 'G03',
    contactoCobranza: 'C.P. Sergio Garza',
    emailCobranza: 'cobranza.medica@banorte.com',
    telefono: '800-500-2500',
    diasCredito: 30,
    convenioActivo: true,
  },
  particular: {
    id: 'particular',
    nombre: 'Particular',
    razonSocial: 'PACIENTE PARTICULAR (PÚBLICO EN GENERAL)',
    rfc: 'XAXX010101000',
    regimenFiscal: '616', // Sin obligaciones fiscales
    codigoPostal: '21100',
    usoCfdiDefault: 'D07', // Pagos por servicios médicos, dentales o gastos hospitalarios
    contactoCobranza: 'Caja del Hospital',
    emailCobranza: 'caja@hospitalmedicadelaciudad.com',
    telefono: '(686) 552-2026',
    diasCredito: 0,
    convenioActivo: false,
  },
};
