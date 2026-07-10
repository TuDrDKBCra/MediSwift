import type { Patient, RecetaItem, SignosVitales, Solicitudes } from '../types';
import { formatReceptionDateTime } from './datetime';

export function formatFechaAtencion(patient: Patient): string {
  const { full, fecha } = formatReceptionDateTime(patient.fechaIngreso, patient.horaRecepcion);
  return full || fecha;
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
    return text ? `Se prescribe: ${text.replace(/\.$/, '')}.` : '';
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
  if (lab.length) {
    parts.push(`estudios de laboratorio (${lab.join(', ')})`);
  }
  const imaging = parseStudyList(sol.imaging);
  if (imaging.length) {
    parts.push(`estudios de imagen (${imaging.join(', ')})`);
  }
  if (sol.especialidad?.trim()) {
    parts.push(`interconsulta con ${sol.especialidad.trim()}`);
  }

  if (!parts.length) return '';

  const list =
    parts.length === 1
      ? parts[0]
      : `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}`;

  const notas = [sol.labNotas, sol.imagingNotas].filter((n) => n?.trim()).join(' ');
  let prose = `Asimismo, se solicitan ${list}.`;
  if (notas.trim()) {
    prose += ` ${notas.trim().replace(/\.$/, '')}.`;
  }
  return prose;
}

/** Genera párrafos en prosa con estructura SOAP, sin encabezados de sección. */
export function generateSoapSummary(patient: Patient): string[] {
  const paragraphs: string[] = [];
  const nota = (typeof patient.notaMedica === 'string' ? patient.notaMedica : '').trim();
  const fecha = formatFechaAtencion(patient);

  let subj = `${patient.nombre}, de ${patient.edad} años de edad, acudió al servicio de urgencias de Médica de la Ciudad el ${fecha}`;
  const motivo = patient.mecanismo?.trim();
  const triage = patient.signosVitales?.notasTriage?.trim();
  if (motivo) {
    subj += ` en contexto de ${motivo.replace(/\.$/, '')}`;
  } else if (triage) {
    subj += `; al ingreso refirió ${triage.replace(/\.$/, '')}`;
  }
  subj += '.';
  paragraphs.push(subj);

  const vitals = vitalsToProse(patient.signosVitales);
  if (vitals) {
    paragraphs.push(
      `Durante la valoración se documentaron los siguientes signos vitales: ${vitals}.`,
    );
  } else {
    paragraphs.push(
      'Se realizó interrogatorio dirigido y exploración física acorde al cuadro clínico referido.',
    );
  }

  if (nota) {
    paragraphs.push(nota.endsWith('.') ? nota : `${nota}.`);
  } else {
    paragraphs.push(
      'Con base en los hallazgos clínicos obtenidos, se estableció impresión diagnóstica y se definió conducta terapéutica acorde a protocolos de urgencias.',
    );
  }

  const plan = [recetaToProse(patient.receta), solicitudesToProse(patient.solicitudes)]
    .filter(Boolean)
    .join(' ');

  if (plan) {
    paragraphs.push(plan);
  } else if (!nota) {
    paragraphs.push(
      'Se indicó manejo de soporte, vigilancia clínica estrecha y recomendaciones de seguimiento ambulatorio según evolución.',
    );
  }

  return paragraphs;
}

export function soapSummaryToHtml(paragraphs: string[]): string {
  return paragraphs
    .map((p) => `<p class="prose">${escapeHtml(p)}</p>`)
    .join('\n');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}