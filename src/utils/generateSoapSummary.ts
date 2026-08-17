import type { Patient, RecetaItem, SignosVitales, Solicitudes } from '../types';
import type { NotaMedicaNom004 } from '../types/nom004';
import { BRAND_NAME } from '../constants/brandMeta';
import { formatReceptionDateTime } from './datetime';
import { ageLabel } from './patientAge';

export function formatFechaAtencion(patient: Patient): string {
  const { full, fecha } = formatReceptionDateTime(patient.fechaIngreso, patient.horaRecepcion);
  return full || fecha;
}

function endsWithPeriod(s: string): string {
  const t = s.trim().replace(/\s+/g, ' ');
  if (!t) return '';
  return /[.!?…]$/.test(t) ? t : `${t}.`;
}

function vitalsToProse(sv?: SignosVitales): string {
  if (!sv) return '';
  const parts: string[] = [];
  if (sv.ta) parts.push(`presión arterial de ${sv.ta} mmHg`);
  if (sv.fc) parts.push(`frecuencia cardiaca de ${sv.fc} latidos por minuto`);
  if (sv.fr) parts.push(`frecuencia respiratoria de ${sv.fr} respiraciones por minuto`);
  if (sv.temp) parts.push(`temperatura de ${sv.temp} °C`);
  if (sv.glucosa) parts.push(`glucosa capilar de ${sv.glucosa} mg/dL`);
  if (sv.satO2) parts.push(`saturación de oxígeno del ${sv.satO2}%`);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];
  const last = parts.pop()!;
  return `${parts.join(', ')} y ${last}`;
}

function recetaToProse(receta?: string | RecetaItem[]): string {
  if (!receta) return '';
  if (typeof receta === 'string') {
    const text = receta.trim();
    return text ? `Se prescribe ${text.replace(/\.$/, '')}.` : '';
  }
  if (!receta.length) return '';
  const items = receta
    .map((r) => `${r.medicamento}${r.indicacion ? ` (${r.indicacion})` : ''}`)
    .join('; ');
  return `Se indica tratamiento farmacológico con ${items}.`;
}

function parseStudyList(text?: string): string[] {
  if (!text?.trim()) return [];
  return text
    .split('\n')
    .map((line) => line.replace(/^[•\-\d.)\s]+/, '').trim())
    .filter(Boolean);
}

function solicitudesToProse(sol?: Solicitudes): string {
  if (!sol) return '';
  const parts: string[] = [];
  const lab = parseStudyList(sol.lab);
  if (lab.length) parts.push(`estudios de laboratorio (${lab.join(', ')})`);
  const imaging = parseStudyList(sol.imaging);
  if (imaging.length) parts.push(`estudios de imagen (${imaging.join(', ')})`);
  if (sol.especialidad?.trim()) parts.push(`interconsulta con ${sol.especialidad.trim()}`);
  if (!parts.length) return '';
  const list =
    parts.length === 1
      ? parts[0]
      : `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}`;
  return `Asimismo se solicitan ${list}.`;
}

/**
 * Resumen en prosa para la unidad de derechohabiencia.
 * Sin subtítulos: solo lo relevante al siniestro / padecimiento actual.
 */
export function generateSoapSummary(
  patient: Patient,
  notaOverride?: NotaMedicaNom004 | null,
): string[] {
  const hc = notaOverride ?? patient.historiaClinicaNom004;
  const paragraphs: string[] = [];
  const fecha = formatFechaAtencion(patient);
  const edad =
    ageLabel(patient).replace(/\s*años?/i, '').trim() || String(patient.edad ?? '');

  // 1) Identificación + motivo de atención (siniestro / mecanismo / motivo)
  const contexto =
    hc?.motivoConsulta?.trim() ||
    patient.mecanismo?.trim() ||
    patient.signosVitales?.notasTriage?.trim() ||
    '';

  let intro = `${patient.nombre}, de ${edad} años de edad, acudió al servicio de urgencias de ${BRAND_NAME} el ${fecha}`;
  if (contexto) {
    intro += ` por ${contexto.replace(/\.$/, '')}`;
  }
  intro += '.';
  paragraphs.push(intro);

  // 2) Evolución del padecimiento / hechos del siniestro
  const padecimiento = hc?.padecimientoActual?.trim();
  if (padecimiento) {
    paragraphs.push(endsWithPeriod(padecimiento));
  } else if (patient.mecanismo?.trim() && patient.mecanismo.trim() !== contexto) {
    paragraphs.push(
      endsWithPeriod(
        `El padecimiento se relaciona con ${patient.mecanismo.trim().replace(/\.$/, '')}`,
      ),
    );
  }

  // 3) Hallazgos relevantes (signos + exploración breve, solo si aportan)
  const vitals = vitalsToProse(patient.signosVitales);
  const exploracion = hc?.exploracionFisica?.trim();
  if (vitals && exploracion) {
    paragraphs.push(
      endsWithPeriod(
        `En la valoración se documentaron los siguientes signos vitales: ${vitals}. A la exploración: ${exploracion.replace(/\.$/, '')}`,
      ),
    );
  } else if (vitals) {
    paragraphs.push(
      endsWithPeriod(`En la valoración se documentaron los siguientes signos vitales: ${vitals}`),
    );
  } else if (exploracion) {
    paragraphs.push(endsWithPeriod(`A la exploración física: ${exploracion.replace(/\.$/, '')}`));
  }

  // 4) Impresión diagnóstica (si existe)
  const dxParts = [
    hc?.diagnostico?.trim(),
    hc?.codigoCie10?.trim() ? `código CIE-10 ${hc.codigoCie10.trim()}` : '',
  ].filter(Boolean);
  if (dxParts.length) {
    paragraphs.push(
      endsWithPeriod(`Como impresión diagnóstica se establece ${dxParts.join(', ')}`),
    );
  }

  // 5) Plan terapéutico / receta / estudios relacionados al evento
  const planParts: string[] = [];
  if (hc?.tratamientoPlan?.trim()) {
    planParts.push(hc.tratamientoPlan.trim().replace(/\.$/, ''));
  }
  const rx = recetaToProse(patient.receta);
  if (rx) planParts.push(rx.replace(/\.$/, ''));
  const sol = solicitudesToProse(patient.solicitudes);
  if (sol) planParts.push(sol.replace(/\.$/, ''));

  if (planParts.length) {
    paragraphs.push(endsWithPeriod(`Se indica ${planParts.join('. ')}`));
  } else if (!padecimiento && !dxParts.length) {
    // Solo si no hay casi nada capturado
    paragraphs.push(
      'Se realizó valoración clínica en urgencias y se definieron indicaciones de manejo y seguimiento según evolución.',
    );
  }

  // No incluir antecedentes extensos, gineco, ni listados NOM-004 completos:
  // el resumen es para derechohabiencia / siniestro, no una HC completa.

  return paragraphs.filter(Boolean);
}

export function soapSummaryToHtml(paragraphs: string[]): string {
  return paragraphs.map((p) => `<p class="prose">${escapeHtml(p)}</p>`).join('\n');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
