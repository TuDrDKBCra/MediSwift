import type { Patient } from '../types';
import type { NotaMedicaNom004 } from './nom004';
import { parseNotaFromPatient } from './nom004';

/** Forma canónica del expediente en el HIS (puente MediSwift ↔ clon Ache-Swift). */
export interface Expediente {
  id: string;
  folio?: string;
  nombre: string;
  fechaNacimiento?: string;
  sexo?: string;
  alergias?: string;
  nota: NotaMedicaNom004;
  acheSwift: Record<string, string>;
  source: 'ache-swift' | 'medi-swift' | 'import';
  rev: number;
  savedAt: string;
}

function asStringMap(raw: Record<string, unknown> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (v == null || v === '') continue;
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
      out[k] = String(v);
    }
  }
  return out;
}

export function patientToExpediente(patient: Patient): Expediente {
  const nota = parseNotaFromPatient(
    patient.historiaClinicaNom004,
    typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
  );
  return {
    id: patient.id,
    folio: typeof patient.folio === 'string' && patient.folio ? patient.folio : patient.id,
    nombre: patient.nombre,
    fechaNacimiento: typeof patient.fechaNacimiento === 'string' ? patient.fechaNacimiento : undefined,
    sexo: typeof patient.sexo === 'string' ? patient.sexo : undefined,
    alergias: typeof patient.alergias === 'string' ? patient.alergias : undefined,
    nota,
    acheSwift: asStringMap(patient.acheSwift?.data),
    source: patient.acheSwift?.source || 'medi-swift',
    rev: Number(patient.acheSwift?.rev || Date.now()),
    savedAt: patient.acheSwift?.savedAt || new Date().toISOString(),
  };
}

export function expedienteToAcheSwiftData(exp: Expediente): Record<string, string> {
  return { ...exp.acheSwift, id: exp.id, folio: exp.folio || exp.id, nombre: exp.nombre };
}
