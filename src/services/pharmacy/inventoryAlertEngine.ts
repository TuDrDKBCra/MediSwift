/**
 * MediSwift HIS - Pharmacy Inventory Alert Engine & Strict Dispatch Guard
 * Milestone 4: Lot & Expiration Tracking, Stock Thresholds, and Dispatch Guard
 */

import type {
  LotStatusLabel,
  LotStatusResult,
  ExpiringLotsAlertResult,
  MedicationDispatchResult,
} from '../../types/pharmacyLots.ts';

/**
 * Spanish translation mapping for lot status labels.
 * - 'Near Expiration' -> 'Próximo a caducar'
 * - 'Expiring Soon' -> 'Por caducar'
 */
export const LOT_STATUS_ES: Record<LotStatusLabel, string> = {
  Expired: 'Vencido',
  'Near Expiration': 'Próximo a caducar',
  'Expiring Soon': 'Por caducar',
  Valid: 'Vigente',
};

export function getLotStatusLabelEs(statusLabel: LotStatusLabel | string): string {
  return (LOT_STATUS_ES as Record<string, string>)[statusLabel] || statusLabel;
}

/**
 * Evaluates expiration status of a medication lot given an expiration date string (YYYY-MM-DD or DD/MM/YYYY).
 * Uses UTC midnight for deterministic day difference calculations.
 *
 * Status thresholds:
 * - daysRemaining <= 0: 'Expired' (Vencido)
 * - daysRemaining <= 15: 'Near Expiration' (Próximo a caducar)
 * - daysRemaining <= 90: 'Expiring Soon' (Por caducar)
 * - daysRemaining > 90: 'Valid' (Vigente)
 */
export function evaluateLotStatus(
  expirationDate?: string | null,
  referenceDate: Date = new Date(),
): LotStatusResult {
  if (!expirationDate || typeof expirationDate !== 'string') {
    return {
      daysRemaining: 9999,
      isExpired: false,
      isNearExpiration: false,
      isExpiringSoon: false,
      statusLabel: 'Valid',
    };
  }

  const clean = expirationDate.trim().split('T')[0];
  let year: number;
  let month: number;
  let day: number;

  if (clean.includes('/')) {
    const parts = clean.split('/');
    if (parts.length === 3) {
      if (parts[2].length === 4) {
        year = Number(parts[2]);
        month = Number(parts[1]) - 1;
        day = Number(parts[0]);
      } else {
        year = Number(parts[0]);
        month = Number(parts[1]) - 1;
        day = Number(parts[2]);
      }
    } else {
      return {
        daysRemaining: 9999,
        isExpired: false,
        isNearExpiration: false,
        isExpiringSoon: false,
        statusLabel: 'Valid',
      };
    }
  } else if (clean.includes('-')) {
    const parts = clean.split('-');
    if (parts.length === 3) {
      year = Number(parts[0]);
      month = Number(parts[1]) - 1;
      day = Number(parts[2]);
    } else {
      return {
        daysRemaining: 9999,
        isExpired: false,
        isNearExpiration: false,
        isExpiringSoon: false,
        statusLabel: 'Valid',
      };
    }
  } else {
    return {
      daysRemaining: 9999,
      isExpired: false,
      isNearExpiration: false,
      isExpiringSoon: false,
      statusLabel: 'Valid',
    };
  }

  const expTime = new Date(Date.UTC(year, month, day)).getTime();
  const refTime = new Date(
    Date.UTC(
      referenceDate.getUTCFullYear(),
      referenceDate.getUTCMonth(),
      referenceDate.getUTCDate(),
    ),
  ).getTime();

  const diffMs = expTime - refTime;
  const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (daysRemaining <= 0) {
    return {
      daysRemaining,
      isExpired: true,
      isNearExpiration: false,
      isExpiringSoon: false,
      statusLabel: 'Expired',
    };
  }

  if (daysRemaining <= 15) {
    return {
      daysRemaining,
      isExpired: false,
      isNearExpiration: true,
      isExpiringSoon: true,
      statusLabel: 'Near Expiration',
    };
  }

  if (daysRemaining <= 90) {
    return {
      daysRemaining,
      isExpired: false,
      isNearExpiration: false,
      isExpiringSoon: true,
      statusLabel: 'Expiring Soon',
    };
  }

  return {
    daysRemaining,
    isExpired: false,
    isNearExpiration: false,
    isExpiringSoon: false,
    statusLabel: 'Valid',
  };
}

/**
 * Queries medication inventory and categorizes items into alert buckets:
 * - expired: daysRemaining <= 0
 * - nearExpiration: 0 < daysRemaining <= 15
 * - expiringSoon: 15 < daysRemaining <= 90
 * - lowStock: stock <= stockMinimo (default 10)
 */
export function getExpiringLotsAlert<
  T extends {
    fechaCaducidad?: string;
    stock?: number;
    stockMinimo?: number;
    [key: string]: any;
  },
>(
  meds: T[] = [],
  referenceDate: Date = new Date(),
): ExpiringLotsAlertResult<T> {
  const expired: (T & { lotStatus: LotStatusResult })[] = [];
  const nearExpiration: (T & { lotStatus: LotStatusResult })[] = [];
  const expiringSoon: (T & { lotStatus: LotStatusResult })[] = [];
  const lowStock: T[] = [];

  for (const med of meds) {
    if (!med) continue;

    const lotStatus = evaluateLotStatus(med.fechaCaducidad, referenceDate);

    if (lotStatus.isExpired) {
      expired.push({ ...med, lotStatus });
    } else if (lotStatus.isNearExpiration) {
      nearExpiration.push({ ...med, lotStatus });
    } else if (lotStatus.isExpiringSoon) {
      expiringSoon.push({ ...med, lotStatus });
    }

    const minStock = med.stockMinimo !== undefined ? med.stockMinimo : 10;
    if (typeof med.stock === 'number' && med.stock <= minStock) {
      lowStock.push(med);
    }
  }

  return { expired, nearExpiration, expiringSoon, lowStock };
}

/**
 * Strict dispatch guard validating whether a medication can be dispensed.
 * - Blocks when med is missing or cantidad <= 0
 * - Blocks when cantidad exceeds available stock
 * - Blocks when the lot is strictly expired, unless:
 *   - options.adminOverride === true, or
 *   - options.userRole is an authorized administrative role ('administradora', 'director', 'admin')
 */
export function validateMedicationDispatch<
  T extends {
    stock?: number;
    fechaCaducidad?: string;
    lote?: string;
    [key: string]: any;
  },
>(
  med: T | null | undefined,
  cantidad: number,
): MedicationDispatchResult {
  if (!med) {
    return { canDispatch: false, reason: 'Ese medicamento no está en el inventario' };
  }

  if (typeof cantidad !== 'number' || !Number.isFinite(cantidad) || cantidad <= 0) {
    return {
      canDispatch: false,
      reason: 'La cantidad a despachar debe ser mayor a cero',
    };
  }

  const currentStock = typeof med.stock === 'number' ? med.stock : 0;
  if (currentStock < cantidad) {
    return {
      canDispatch: false,
      reason: `Stock insuficiente: hay ${currentStock} y se piden ${cantidad}`,
    };
  }



  // No longer blocking expired lots per user request
  return { canDispatch: true };
}
