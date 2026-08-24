import type { PDFForm } from 'pdf-lib';
import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import { BRAND_NAME, BRAND_LOCATION } from '../constants/brandMeta.ts';
import {
  buildResumenMedico,
  finalizeForm,
  formatSignosVitales,
  ingresoDateParts,
  patientSexo,
  physicianFields,
  sanitizeWinAnsi,
  splitPatientName,
  todayDateParts,
} from './pdfFormHelpers.ts';

/**
 * Plantilla oficial: public/pdfs/qualitas_informe.pdf
 * (PLANTILLA QUALITAS del usuario — 42 campos Text113–Text154)
 *
 * Mapeo por posición típica del informe médico Quálitas (hoja 1):
 *  Text113–116  Nº siniestro / póliza (fragmentos o completos)
 *  Text117       Nombre completo
 *  Text118       Edad
 *  Text119–120   Sexo M / F (marca X)
 *  Text121–123   Fecha emisión (dd, mm, aaaa)
 *  Text124–126   Fecha atención (dd, mm, aaaa)
 *  Text127–129   Fecha nacimiento (dd, mm, aaaa) si existe
 *  Text130–131   Lugar atención / Lugar residencia
 *  Text132–137   Marcas tipo de servicio (opcional)
 *  Text138       Antecedentes resumidos (línea)
 *  Text139       Resumen médico (área grande)
 *  Text140       Diagnóstico
 *  Text141–143   Plan: Médico / Quirúrgico / Otro (X)
 *  Text144       Detalle otro plan
 *  Text145       Plan de manejo / tratamiento
 *  Text146–151   Médico: nombre, esp., email/tel, tel, cel, cédula
 *  Text152–154   Lugar emisión, firma médico, nombre paciente
 */
function setField(form: PDFForm, name: string, value: string | undefined | null, force = false): void {
  let text = (value ?? '').toString();
  if (!force && !text.trim()) return;
  text = sanitizeWinAnsi(text);
  try {
    const field = form.getTextField(name);
    const max = field.getMaxLength();
    if (max != null && max > 0 && text.length > max) {
      text = text.slice(0, max);
    }
    field.setText(text);
  } catch {
    // campo ausente en variante de plantilla
  }
}

function datePartsFromIso(iso?: string): { dd: string; mm: string; yyyy: string } | null {
  if (!iso?.trim()) return null;
  try {
    const d = new Date(iso.includes('T') ? iso : `${iso}T12:00:00`);
    if (Number.isNaN(d.getTime())) return null;
    return {
      dd: String(d.getDate()).padStart(2, '0'),
      mm: String(d.getMonth() + 1).padStart(2, '0'),
      yyyy: String(d.getFullYear()),
    };
  } catch {
    return null;
  }
}

export async function fillQualitasPdf(
  pdfBytes: ArrayBuffer,
  patient: Patient,
  profile?: UserProfile | null,
): Promise<Uint8Array> {
  const { PDFDocument } = await import('pdf-lib');
  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const form = pdfDoc.getForm();
  const hc = patient.historiaClinicaNom004;
  const { nombres, apellidoPaterno, apellidoMaterno } = splitPatientName(patient.nombre);
  const fullName = [apellidoPaterno, apellidoMaterno, nombres].filter(Boolean).join(' ').trim() || patient.nombre;
  const today = todayDateParts();
  const todayFull = {
    dd: today.dd,
    mm: today.mm,
    yyyy: String(new Date().getFullYear()),
  };
  const atencion = ingresoDateParts(patient);
  const atencionFull = {
    dd: atencion.dd,
    mm: atencion.mm,
    yyyy: String(new Date(patient.fechaIngreso || Date.now()).getFullYear()),
  };
  const nac = datePartsFromIso(patient.fechaNacimiento);
  const medico = physicianFields(profile);
  const sexo = patientSexo(patient);

  // Identificadores de siniestro / póliza
  setField(form, 'Text113', patient.siniestro ?? '');
  setField(form, 'Text114', patient.poliza ?? '');
  // Text115–116: dejamos libres (folio interno / ref. si se agregan después)
  if (patient.id) setField(form, 'Text116', patient.id.slice(-10));

  // Paciente
  setField(form, 'Text117', fullName);
  setField(form, 'Text118', String(patient.edad ?? ''));

  // Sexo: cajas pequeñas — solo X
  if (sexo === 'M') setField(form, 'Text119', 'X', true);
  if (sexo === 'F') setField(form, 'Text120', 'X', true);

  // Fecha de emisión (hoy)
  setField(form, 'Text121', todayFull.dd);
  setField(form, 'Text122', todayFull.mm);
  setField(form, 'Text123', todayFull.yyyy);

  // Fecha de atención (ingreso)
  setField(form, 'Text124', atencionFull.dd);
  setField(form, 'Text125', atencionFull.mm);
  setField(form, 'Text126', atencionFull.yyyy);

  // Fecha de nacimiento (si hay)
  if (nac) {
    setField(form, 'Text127', nac.dd);
    setField(form, 'Text128', nac.mm);
    setField(form, 'Text129', nac.yyyy);
  }

  // Lugares
  setField(form, 'Text130', BRAND_NAME);
  setField(form, 'Text131', BRAND_LOCATION);

  // Text132–137: marcas de tipo (urgencias = primera casilla si aplica)
  setField(form, 'Text132', 'X', true);

  // Antecedentes (línea corta)
  const ant = [
    hc?.antecedentesPersonalesPatologicos,
    hc?.antecedentesPersonalesNoPatologicos,
    hc?.antecedentesHeredofamiliares,
  ]
    .filter((s) => s?.trim())
    .join(' | ');
  setField(form, 'Text138', ant.slice(0, 200));

  // Resumen médico (área principal)
  const signos = formatSignosVitales(patient);
  const resumenParts = [
    signos ? `Signos vitales: ${signos}` : '',
    hc?.motivoConsulta ? `Motivo: ${hc.motivoConsulta}` : '',
    hc?.padecimientoActual ? `Padecimiento: ${hc.padecimientoActual}` : '',
    hc?.exploracionFisica ? `Exploración: ${hc.exploracionFisica}` : '',
    hc?.estudiosAuxiliares ? `Estudios: ${hc.estudiosAuxiliares}` : '',
    buildResumenMedico(patient, hc),
  ].filter(Boolean);
  setField(form, 'Text139', resumenParts.join('\n\n'));

  // Diagnóstico + CIE-10
  let diag = hc?.diagnostico?.trim() ?? '';
  if (hc?.codigoCie10?.trim()) {
    diag = diag
      ? `${diag}\nCIE-10: ${hc.codigoCie10.trim()}`
      : `CIE-10: ${hc.codigoCie10.trim()}`;
  }
  setField(form, 'Text140', diag);

  // Plan de manejo: marcar "Médico" si hay tratamiento
  if (hc?.tratamientoPlan?.trim()) {
    setField(form, 'Text141', 'X', true);
    setField(form, 'Text145', hc.tratamientoPlan.trim());
  } else if (hc?.pronostico?.trim()) {
    setField(form, 'Text141', 'X', true);
    setField(form, 'Text145', hc.pronostico.trim());
  }

  // Médico tratante
  setField(form, 'Text146', medico.nombre);
  setField(form, 'Text147', medico.especialidad || 'Médico General');
  setField(form, 'Text148', profile?.email ?? '');
  setField(form, 'Text149', profile?.telefono ?? '');
  setField(form, 'Text151', medico.cedula);

  // Cierre
  setField(form, 'Text152', `${BRAND_LOCATION}, ${new Date().toLocaleDateString('es-MX')}`);
  setField(form, 'Text153', medico.nombre);
  setField(form, 'Text154', fullName);

  finalizeForm(form);
  return pdfDoc.save();
}

/** Ruta fija de la plantilla oficial en el hosting. */
export const QUALITAS_TEMPLATE_URL = '/pdfs/qualitas_informe.pdf';
