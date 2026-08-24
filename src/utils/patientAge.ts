import type { Patient } from '../types';
import { ageFromBirthDate } from './datetime.ts';

/** Edad en años al día de hoy; prioriza fecha de nacimiento si existe. */
export function getPatientAge(patient: Pick<Patient, 'fechaNacimiento' | 'edad'>): number {
  if (patient.fechaNacimiento?.trim()) {
    return ageFromBirthDate(patient.fechaNacimiento) ?? patient.edad ?? 0;
  }
  return patient.edad ?? 0;
}

export function ageLabel(patient: Pick<Patient, 'fechaNacimiento' | 'edad'>): string {
  const years = getPatientAge(patient);
  return `${years} año${years === 1 ? '' : 's'}`;
}

export function withSyncedAge<T extends Partial<Patient>>(patient: T): T {
  if (!patient.fechaNacimiento?.trim()) return patient;
  return { ...patient, edad: getPatientAge(patient as Patient) };
}