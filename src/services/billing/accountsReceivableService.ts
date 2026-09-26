/**
 * MediSwift Hospital Information System (HIS)
 * Accounts Receivable Service (AR) for Insurance Claims
 *
 * Provides:
 * - Claim creation from patient hospital charges & insurance pre-authorizations
 * - Central in-memory repository for accounts receivable management
 * - Multi-insurer aggregation & aging analysis (0-30, 31-60, 61-90, 90+ days)
 * - Strict claim lifecycle state transitions: 'Pending' -> 'Billed' -> 'Paid' | 'Rejected'
 */

import type { Patient, CargoItem } from '../../types.ts';
import type {
  Claim,
  ClaimStatus,
  ClaimItem,
  AccountsReceivableSummary,
  InsurerAgingSummary,
  InsurerEntity,
} from '../../types/billing.ts';
import { CANONICAL_INSURERS } from '../../types/billing.ts';
import { calculateFinanzasTotals } from '../billingEngine.ts';
import { normalizeInsurerKey } from '../../utils/insurerPriceResolver.ts';

/**
 * Standard SAT ClaveProdServ mapping based on hospital charge category
 */
export function resolveSatClaveProdServ(categoria?: string, concepto?: string): { claveProdServ: string; claveUnidad: string } {
  const cat = (categoria || '').toLowerCase().trim();
  const con = (concepto || '').toLowerCase().trim();

  if (cat === 'laboratorio' || con.includes('laboratorio') || con.includes('biometria') || con.includes('quimica')) {
    return { claveProdServ: '85121800', claveUnidad: 'E48' }; // Laboratorio
  }
  if (cat === 'imagen' || con.includes('rayos x') || con.includes('tac') || con.includes('ultrasonido') || con.includes('resonancia')) {
    return { claveProdServ: '85121900', claveUnidad: 'E48' }; // Radiología e imagen
  }
  if (cat === 'farmacia' || con.includes('ampula') || con.includes('solucion') || con.includes('tableta') || con.includes('mg')) {
    return { claveProdServ: '51101500', claveUnidad: 'H87' }; // Fármacos
  }
  if (cat === 'insumo' || con.includes('jeringa') || con.includes('guantes') || con.includes('gasa') || con.includes('sonda')) {
    return { claveProdServ: '42142900', claveUnidad: 'H87' }; // Material de curación
  }
  if (cat === 'quirofano' || con.includes('quirofano') || con.includes('cirugia')) {
    return { claveProdServ: '85121600', claveUnidad: 'E48' }; // Urgencias y atención hospitalaria
  }
  if (cat === 'consulta' || cat === 'interconsulta' || con.includes('consulta') || con.includes('valoracion')) {
    return { claveProdServ: '85121500', claveUnidad: 'E48' }; // Consulta médica
  }
  // Default general medical care
  return { claveProdServ: '85121600', claveUnidad: 'E48' };
}

/**
 * Pure function: Transitions a claim from its current state to a new state with validation
 */
export function transitionClaim(
  claim: Claim,
  newStatus: ClaimStatus,
  metadata?: {
    billedAt?: string;
    cfdiUuid?: string;
    cfdiFolio?: string;
    cfdiSerie?: string;
    paidAt?: string;
    rejectedAt?: string;
    rejectionReason?: string;
    notas?: string;
  },
): Claim {
  const currentStatus = claim.status;

  if (currentStatus === newStatus) {
    return {
      ...claim,
      ...metadata,
    };
  }

  // State machine validation
  if (currentStatus === 'Pending') {
    if (newStatus !== 'Billed' && newStatus !== 'Rejected') {
      throw new Error(`Transición inválida: No es posible pasar de 'Pending' a '${newStatus}'.`);
    }
  } else if (currentStatus === 'Billed') {
    if (newStatus !== 'Paid' && newStatus !== 'Rejected') {
      throw new Error(`Transición inválida: No es posible pasar de 'Billed' a '${newStatus}'.`);
    }
  } else if (currentStatus === 'Paid') {
    throw new Error(`Transición inválida: El siniestro ya se encuentra liquidado ('Paid') y no puede modificarse.`);
  } else if (currentStatus === 'Rejected') {
    if (newStatus !== 'Pending') {
      throw new Error(`Transición inválida: Un reclamo rechazado ('Rejected') solo puede reabrirse a 'Pending'.`);
    }
  }

  const updated: Claim = {
    ...claim,
    status: newStatus,
  };

  const now = new Date().toISOString();

  if (newStatus === 'Billed') {
    updated.billedAt = metadata?.billedAt || now;
    if (metadata?.cfdiUuid) updated.cfdiUuid = metadata.cfdiUuid;
    if (metadata?.cfdiFolio) updated.cfdiFolio = metadata.cfdiFolio;
    if (metadata?.cfdiSerie) updated.cfdiSerie = metadata.cfdiSerie;
  } else if (newStatus === 'Paid') {
    updated.paidAt = metadata?.paidAt || now;
  } else if (newStatus === 'Rejected') {
    updated.rejectedAt = metadata?.rejectedAt || now;
    updated.rejectionReason = metadata?.rejectionReason || 'Rechazado por dictamen de auditoría médica de la aseguradora';
  }

  if (metadata?.notas) {
    updated.notas = updated.notas ? `${updated.notas}\n${metadata.notas}` : metadata.notas;
  }

  return updated;
}

/**
 * Creates a Claim domain object from a Patient record and financial totals
 */
export function createClaimFromPatient(
  patient: Patient,
  options?: {
    claimId?: string;
    insurerId?: string;
    notas?: string;
    itemsOverride?: ClaimItem[];
  },
): Claim {
  const canonicalKey = normalizeInsurerKey(patient.aseguradora || 'particular');
  const insurerMeta: InsurerEntity =
    CANONICAL_INSURERS[canonicalKey] ||
    CANONICAL_INSURERS.particular;

  const totals = calculateFinanzasTotals(patient.finanzas, patient.aseguradora);

  // Derive claim items from patient.finanzas.cargos or generate standard items
  let items: ClaimItem[] = [];

  if (options?.itemsOverride && options.itemsOverride.length > 0) {
    items = options.itemsOverride;
  } else if (patient.finanzas?.cargos && patient.finanzas.cargos.length > 0) {
    items = patient.finanzas.cargos.map((cargo: CargoItem, idx: number) => {
      const { claveProdServ, claveUnidad } = resolveSatClaveProdServ(cargo.categoria, cargo.concepto);
      const qty = Number(cargo.cantidad || 1);
      const unit = Number(cargo.precioUnitario || cargo.monto || 0);
      const desc = Number(cargo.descuento || 0);
      const importe = Math.max(0, qty * unit - desc);
      const aplicaIva = Boolean(patient.finanzas?.aplicaIva);
      const ivaPct = patient.finanzas?.ivaPorcentaje !== undefined ? patient.finanzas.ivaPorcentaje : 16;
      const ivaMonto = aplicaIva ? Number(((importe * ivaPct) / 100).toFixed(2)) : 0;

      return {
        id: cargo.id || `CLM-ITM-${idx + 1}`,
        concepto: cargo.concepto || 'Servicio Hospitalario',
        categoria: cargo.categoria || 'Atención General',
        claveProdServ,
        claveUnidad,
        cantidad: qty,
        precioUnitario: unit,
        descuento: desc,
        importe,
        aplicaIva,
        ivaMonto,
      };
    });
  } else {
    // If no individual charges, create item from totalNeto
    const importe = totals.totalNeto > 0 ? totals.totalNeto : 1000;
    items = [
      {
        id: 'CLM-ITM-001',
        concepto: `Atención hospitalaria y servicios médicos integrales (${patient.nombre})`,
        categoria: 'Atención Médica',
        claveProdServ: '85121600',
        claveUnidad: 'E48',
        cantidad: 1,
        precioUnitario: importe,
        descuento: 0,
        importe,
        aplicaIva: Boolean(patient.finanzas?.aplicaIva),
        ivaMonto: patient.finanzas?.aplicaIva ? Number(((importe * 16) / 100).toFixed(2)) : 0,
      },
    ];
  }

  const patientFolio =
    patient.folioPrefijo && patient.folioNumero
      ? `${patient.folioPrefijo}-${patient.folioNumero}`
      : patient.id;

  const now = new Date();
  const year = now.getFullYear();
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const claimId = options?.claimId || `CLM-${year}-${randomSuffix}`;

  return {
    id: claimId,
    patientId: patient.id,
    patientFolio,
    patientNombre: patient.nombre,
    insurerId: insurerMeta.id,
    insurerNombre: insurerMeta.nombre,
    poliza: patient.poliza || 'POL-PENDIENTE',
    siniestro: patient.siniestro || 'SIN-PENDIENTE',
    numeroAutorizacion: patient.finanzas?.numeroAutorizacion || 'AUT-PROV',
    fechaIngreso: patient.fechaIngreso || now.toISOString().split('T')[0],
    fechaEgreso: undefined,

    // Financial Breakdowns
    montoAutorizadoCarta: totals.montoAutorizado,
    subtotalBruto: totals.subtotalBruto,
    descuentoTotal: totals.descuentoMonto,
    ivaTotal: totals.ivaMonto,
    totalNeto: totals.totalNeto,

    // Insurer vs Patient Split
    deducible: totals.deducible,
    coaseguroPorcentaje: patient.finanzas?.coaseguroPorcentaje || 0,
    coaseguroMonto: totals.coaseguro,
    cargoAseguradora: totals.cargoAseguradora,
    cargoPaciente: totals.cargoPaciente,
    totalAbonosPaciente: totals.totalAbonos,
    saldoPendientePaciente: totals.saldoPendientePaciente,

    // Lifecycle
    status: 'Pending',
    createdAt: now.toISOString(),
    items,
    notas: options?.notas || patient.finanzas?.observaciones,
  };
}

/**
 * Calculates hospital Accounts Receivable summary with aging buckets
 */
export function calculateAccountsReceivableSummary(
  claims: Claim[],
  asOfDate: Date | string = new Date(),
): AccountsReceivableSummary {
  const refDate = typeof asOfDate === 'string' ? new Date(asOfDate) : asOfDate;
  const refTime = refDate.getTime();

  let totalPendingAmount = 0;
  let totalBilledAmount = 0;
  let totalPaidAmount = 0;
  let totalRejectedAmount = 0;

  const byInsurer: Record<string, InsurerAgingSummary> = {};

  const aging = {
    current_0_30: 0,
    days_31_60: 0,
    days_61_90: 0,
    over_90: 0,
  };

  for (const claim of claims) {
    // Determine target amount for the claim (claim amount to insurer)
    const amount = Number(claim.cargoAseguradora || claim.totalNeto || 0);

    // Track status totals
    if (claim.status === 'Pending') {
      totalPendingAmount += amount;
    } else if (claim.status === 'Billed') {
      totalBilledAmount += amount;
    } else if (claim.status === 'Paid') {
      totalPaidAmount += amount;
    } else if (claim.status === 'Rejected') {
      totalRejectedAmount += amount;
    }

    // Insurer grouping
    const insurerKey = claim.insurerId || 'particular';
    if (!byInsurer[insurerKey]) {
      byInsurer[insurerKey] = {
        insurerName: claim.insurerNombre || insurerKey,
        claimsCount: 0,
        pendingCount: 0,
        pendingAmount: 0,
        billedCount: 0,
        billedAmount: 0,
        paidCount: 0,
        paidAmount: 0,
        averageClaimAmount: 0,
      };
    }

    const ins = byInsurer[insurerKey];
    ins.claimsCount += 1;

    if (claim.status === 'Pending') {
      ins.pendingCount += 1;
      ins.pendingAmount += amount;
    } else if (claim.status === 'Billed') {
      ins.billedCount += 1;
      ins.billedAmount += amount;
    } else if (claim.status === 'Paid') {
      ins.paidCount += 1;
      ins.paidAmount += amount;
    }

    // Aging analysis for active accounts receivable (Pending or Billed claims)
    if (claim.status === 'Pending' || claim.status === 'Billed') {
      const claimDate = new Date(claim.createdAt);
      const diffTime = Math.max(0, refTime - claimDate.getTime());
      const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays <= 30) {
        aging.current_0_30 += amount;
      } else if (diffDays <= 60) {
        aging.days_31_60 += amount;
      } else if (diffDays <= 90) {
        aging.days_61_90 += amount;
      } else {
        aging.over_90 += amount;
      }
    }
  }

  // Compute averages
  for (const key of Object.keys(byInsurer)) {
    const item = byInsurer[key];
    const totalAmount = item.pendingAmount + item.billedAmount + item.paidAmount;
    item.averageClaimAmount = item.claimsCount > 0 ? Number((totalAmount / item.claimsCount).toFixed(2)) : 0;
    item.pendingAmount = Number(item.pendingAmount.toFixed(2));
    item.billedAmount = Number(item.billedAmount.toFixed(2));
    item.paidAmount = Number(item.paidAmount.toFixed(2));
  }

  return {
    totalClaims: claims.length,
    totalPendingAmount: Number(totalPendingAmount.toFixed(2)),
    totalBilledAmount: Number(totalBilledAmount.toFixed(2)),
    totalPaidAmount: Number(totalPaidAmount.toFixed(2)),
    totalRejectedAmount: Number(totalRejectedAmount.toFixed(2)),
    byInsurer,
    aging: {
      current_0_30: Number(aging.current_0_30.toFixed(2)),
      days_31_60: Number(aging.days_31_60.toFixed(2)),
      days_61_90: Number(aging.days_61_90.toFixed(2)),
      over_90: Number(aging.over_90.toFixed(2)),
    },
  };
}

/**
 * Singleton repository and manager for Accounts Receivable
 */
export class AccountsReceivableService {
  private static claimsStore: Map<string, Claim> = new Map();

  /**
   * Registers or updates a claim in the AR repository
   */
  static registerClaim(claim: Claim): Claim {
    if (!claim.id) {
      throw new Error('No se puede registrar un siniestro sin identificador ID.');
    }
    const cloned = JSON.parse(JSON.stringify(claim));
    this.claimsStore.set(claim.id, cloned);
    return cloned;
  }

  /**
   * Retrieves a claim by ID
   */
  static getClaim(id: string): Claim | undefined {
    const claim = this.claimsStore.get(id);
    return claim ? JSON.parse(JSON.stringify(claim)) : undefined;
  }

  /**
   * Lists all registered claims
   */
  static getAllClaims(): Claim[] {
    return Array.from(this.claimsStore.values()).map((c) => JSON.parse(JSON.stringify(c)));
  }

  /**
   * Filters claims by insurer ID
   */
  static getClaimsByInsurer(insurerId: string): Claim[] {
    const norm = normalizeInsurerKey(insurerId);
    return this.getAllClaims().filter((c) => normalizeInsurerKey(c.insurerId) === norm);
  }

  /**
   * Filters claims by status
   */
  static getClaimsByStatus(status: ClaimStatus): Claim[] {
    return this.getAllClaims().filter((c) => c.status === status);
  }

  /**
   * Transitions an existing claim's status with validation
   */
  static transitionClaimStatus(
    claimId: string,
    newStatus: ClaimStatus,
    metadata?: {
      billedAt?: string;
      cfdiUuid?: string;
      cfdiFolio?: string;
      cfdiSerie?: string;
      paidAt?: string;
      rejectedAt?: string;
      rejectionReason?: string;
      notas?: string;
    },
  ): Claim {
    const existing = this.getClaim(claimId);
    if (!existing) {
      throw new Error(`Siniestro con ID ${claimId} no encontrado en Cuentas por Cobrar.`);
    }

    const updated = transitionClaim(existing, newStatus, metadata);
    this.claimsStore.set(claimId, updated);
    return updated;
  }

  /**
   * Computes accounts receivable summary and aging buckets
   */
  static getSummary(asOfDate?: Date | string): AccountsReceivableSummary {
    return calculateAccountsReceivableSummary(this.getAllClaims(), asOfDate);
  }

  /**
   * Removes a claim from the store
   */
  static removeClaim(id: string): boolean {
    return this.claimsStore.delete(id);
  }

  /**
   * Resets all registered claims (useful for unit/integration tests)
   */
  static clear(): void {
    this.claimsStore.clear();
  }
}
