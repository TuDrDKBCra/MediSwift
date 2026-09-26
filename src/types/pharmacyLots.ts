/**
 * Pharmacy Lots, Expiration Tracking & Dispatch Models
 * MediSwift HIS - Milestone 4
 */

export type LotStatusLabel = 'Expired' | 'Near Expiration' | 'Expiring Soon' | 'Valid';

export interface LotStatusResult {
  daysRemaining: number;
  isExpired: boolean;
  isNearExpiration: boolean;
  isExpiringSoon: boolean;
  statusLabel: LotStatusLabel;
}

export interface MedicationLot {
  lotNumber: string;
  expirationDate: string; // YYYY-MM-DD
  stock: number;
  isNearExpiration?: boolean;
  isExpired?: boolean;
  statusLabel?: LotStatusLabel;
}

export interface ExpiringLotsAlertResult<T = any> {
  expired: (T & { lotStatus: LotStatusResult })[];
  nearExpiration: (T & { lotStatus: LotStatusResult })[];
  expiringSoon: (T & { lotStatus: LotStatusResult })[];
  lowStock: T[];
}

export interface MedicationDispatchOptions {
  adminOverride?: boolean;
  userRole?: string;
}

export interface MedicationDispatchResult {
  canDispatch: boolean;
  reason?: string;
  adminOverrideApplied?: boolean;
  isExpired?: boolean;
}
