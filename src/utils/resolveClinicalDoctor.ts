import type { Patient } from '../types';
import type { NotaMedicaNom004 } from '../types/nom004';
import type { UserProfile } from '../types/auth';
import { loadStoredHospitalDoctors, type HospitalDoctor } from '../hooks/useHospitalDoctors';

export interface ResolvedClinicalDoctor {
  id?: string;
  nombre: string;
  cedula: string;
  especialidad: string;
  universidad: string;
  fecha: string;
}

export function resolveClinicalDoctor(opts: {
  patient: Patient;
  nota?: NotaMedicaNom004 | null;
  acheData?: Record<string, unknown> | null;
  profile?: UserProfile | null;
  vals?: Record<string, string> | null;
  defaultDate?: string;
}): ResolvedClinicalDoctor {
  const { patient, nota, acheData, profile, vals, defaultDate } = opts;
  const tenantId = (patient as { tenantId?: string })?.tenantId || 'medicaciudad';
  const catalog = loadStoredHospitalDoctors(tenantId);

  // 1. Valores explícitos en acheData / nota / vals
  let firmanteId = String(
    acheData?.med_firmante_id ||
    nota?.acheSwiftData?.med_firmante_id ||
    vals?.med_firmante_id ||
    '',
  ).trim();

  let nombre = String(
    acheData?.med_nombre ||
    nota?.acheSwiftData?.med_nombre ||
    vals?.med_nombre ||
    vals?.medico ||
    '',
  ).trim();

  let cedula = String(
    acheData?.med_cedula ||
    nota?.acheSwiftData?.med_cedula ||
    vals?.med_cedula ||
    vals?.cedula ||
    '',
  ).trim();

  let universidad = String(
    acheData?.med_universidad ||
    nota?.acheSwiftData?.med_universidad ||
    vals?.med_universidad ||
    '',
  ).trim();

  let especialidad = String(
    acheData?.med_caracter ||
    nota?.acheSwiftData?.med_caracter ||
    vals?.med_caracter ||
    vals?.especialidad ||
    '',
  ).trim();

  const cleanName = (n: string) =>
    n.toLowerCase().replace(/^(dr\.|dra\.|dr\(a\)\.)\s*/i, '').trim();

  // 2. Si no hay nombre en el documento, buscar por médico asignado al paciente en recepción/atención
  if (!nombre && (patient.medicoAtencion || patient.medicoTratante)) {
    nombre = String(patient.medicoAtencion || patient.medicoTratante || '').trim();
  }

  // 3. Si no hay nombre aún, buscar en la firma registrada de la nota clínica
  if (!nombre && patient.notaFirma?.nombre) {
    nombre = String(patient.notaFirma.nombre).trim();
    if (!cedula && patient.notaFirma.cedula) {
      cedula = String(patient.notaFirma.cedula).trim();
    }
  }

  // 4. Intentar emparejar con el catálogo por ID o por nombre para completar cédula, especialidad o universidad
  let matchedDoc: HospitalDoctor | null = null;
  if (firmanteId) {
    matchedDoc = catalog.find((d) => d.id === firmanteId) || null;
  }
  if (!matchedDoc && nombre) {
    const targetNorm = cleanName(nombre);
    matchedDoc = catalog.find((d) => cleanName(d.nombre) === targetNorm) || null;
  }

  if (matchedDoc) {
    if (!firmanteId) firmanteId = matchedDoc.id;
    if (!nombre) nombre = matchedDoc.nombre;
    if (!cedula && matchedDoc.cedula) cedula = matchedDoc.cedula;
    if (!especialidad && matchedDoc.caracter) especialidad = matchedDoc.caracter;
    if (!universidad && matchedDoc.universidad) universidad = matchedDoc.universidad;
  }

  // 5. Si después de todo sigue sin médico, NO usar el perfil a menos que el usuario sea médico asistencial
  if (!nombre) {
    if ((profile?.role === 'medico' || (profile as any)?.rol === 'medico') && profile?.nombre) {
      nombre = profile.nombre;
      if (!cedula && profile.cedulaProfesional) cedula = profile.cedulaProfesional;
      if (!especialidad && profile.especialidad) especialidad = profile.especialidad;
    } else {
      nombre = 'Médico Tratante';
    }
  }

  if (!cedula) cedula = '—';
  if (!especialidad) especialidad = 'Medicina General';

  const fecha = patient.notaFirma?.at
    ? new Date(patient.notaFirma.at).toLocaleString('es-MX')
    : defaultDate || new Date().toLocaleString('es-MX');

  return {
    id: firmanteId || undefined,
    nombre,
    cedula,
    especialidad,
    universidad,
    fecha,
  };
}
