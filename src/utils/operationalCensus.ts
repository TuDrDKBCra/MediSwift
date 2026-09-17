import type { Patient } from '../types';
import { isInConsultStatus, isWaitingStatus, isInUrgenciasQueue } from '../constants/patientStatus';

/**
 * Contadores operativos compartidos (Inicio / cola / Reportes / camas).
 * Misma definición en todos los módulos; las etiquetas deben citar esta fuente.
 */
export const CENSUS_LABELS = {
  waiting: 'En espera (cola)',
  waitingShort: 'En espera',
  inConsult: 'En consulta',
  active: 'Activos (sin alta)',
  urgentRed: 'Urgentes (Rojo)',
  bedsOccupied: 'Camas ocupadas',
  bedsAvailable: 'Camas libres',
  bedsTotal: 'Camas totales',
  occupancy: 'Ocupación de camas',
} as const;

export function livePatients(patients: Patient[]): Patient[] {
  return patients.filter((p) => isInUrgenciasQueue(p));
}

export function countWaiting(patients: Patient[]): number {
  return livePatients(patients).filter((p) => isWaitingStatus(p.estado)).length;
}

export function countInConsult(patients: Patient[]): number {
  return livePatients(patients).filter((p) => isInConsultStatus(p.estado)).length;
}

export function countActive(patients: Patient[]): number {
  return livePatients(patients).length;
}

export function countUrgentRed(patients: Patient[]): number {
  return livePatients(patients).filter((p) => p.prioridad === 'Rojo').length;
}

export interface BedCensusInput {
  totalBeds: number;
  occupiedBeds: number;
  availableBeds: number;
  occupancyRate: number;
}

export function patientOperationalCensus(patients: Patient[]) {
  return {
    waiting: countWaiting(patients),
    inConsult: countInConsult(patients),
    active: countActive(patients),
    urgentRed: countUrgentRed(patients),
  };
}

/** Siguiente paciente del turno: rojo en espera, luego cola, luego cualquier activo. */
export function nextWaitingPatient(patients: Patient[]): Patient | null {
  const live = livePatients(patients);
  const redWaiting = live.find((p) => p.prioridad === 'Rojo' && isWaitingStatus(p.estado));
  if (redWaiting) return redWaiting;
  const waiting = live.find((p) => isWaitingStatus(p.estado));
  if (waiting) return waiting;
  return live[0] ?? null;
}
