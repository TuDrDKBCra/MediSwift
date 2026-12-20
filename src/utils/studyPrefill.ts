import type { Patient } from '../types';

export type StudyFormatId = 'sol_lab' | 'sol_imagen';

export interface StudyPrefillNota {
  diagnostico?: string;
  motivoConsulta?: string;
  alergias?: string;
}

/**
 * Construye los valores iniciales autorrellenados desde el expediente del paciente activo
 * para solicitudes de Laboratorio o Imagenología, preservando siempre el vínculo al mismo patientId.
 */
export function buildStudyPrefillFromPatient(
  patient: Patient,
  hcNota: StudyPrefillNota | null | undefined,
  formatId: StudyFormatId,
): Record<string, string> {
  const nombre = String(patient.nombreCompleto || patient.nombre || '').trim();
  const curp = String(patient.curp || '').trim().toUpperCase();
  const edad = patient.edad != null ? String(patient.edad).trim() : '';
  const sexo = String(patient.sexo || '').trim();
  const aseguradora = String(patient.aseguradora || '').trim();
  const diagnostico = String(
    patient.diagnostico || hcNota?.diagnostico || hcNota?.motivoConsulta || '',
  ).trim();
  const alergias = String(
    patient.alergias || hcNota?.alergias || '',
  ).trim();
  const prioridad =
    patient.prioridad === 'Rojo' || patient.prioridad === 'Naranja'
      ? 'Urgente'
      : 'Rutina / Urgente según estado clínico';

  const base: Record<string, string> = {
    patientId: String(patient.id || ''),
    folio: String(patient.folio || patient.id || ''),
    patientNombre: nombre,
    nombre,
    curp,
    patientCurp: curp,
    edad,
    sexo,
    aseguradora,
    alergias,
    prioridad,
  };

  if (formatId === 'sol_lab') {
    return {
      ...base,
      diagnostico: diagnostico || 'Sospecha diagnóstica / Control evolutivo hospitalario',
      ...(patient.solicitudes?.lab ? { estudios: patient.solicitudes.lab } : {}),
      ...(patient.solicitudes?.labNotas ? { indicacionesMuestra: patient.solicitudes.labNotas } : {}),
    };
  }

  return {
    ...base,
    diagnosticoPresuntivo: diagnostico || 'Estudio de extensión y correlación clínico-radiológica',
    diagnostico: diagnostico || 'Estudio de extensión y correlación clínico-radiológica',
    ...(patient.solicitudes?.imaging ? { estudios: patient.solicitudes.imaging } : {}),
    ...(patient.solicitudes?.imagingNotas
      ? { indicacionesPreparacion: patient.solicitudes.imagingNotas }
      : {}),
  };
}
