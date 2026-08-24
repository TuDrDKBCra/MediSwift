import type { Patient } from '../types';
import type { NotaMedicaNom004 } from '../types/nom004';
import {
  buildSoapNarrativeParagraphs,
  formatFechaLargaEs,
  type ResumenOptions,
} from './resumenEngine.ts';

export function formatFechaAtencion(patient: Patient): string {
  return formatFechaLargaEs(patient.fechaIngreso, patient.horaRecepcion);
}

/**
 * Resumen en prosa continua para la unidad de derechohabiencia / aseguradoras.
 * Utiliza el nuevo motor inteligente de redacción narrativa SOAP.
 */
export function generateSoapSummary(
  patient: Patient,
  notaOverride?: NotaMedicaNom004 | null,
  options?: ResumenOptions,
): string[] {
  return buildSoapNarrativeParagraphs(patient, notaOverride, options);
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
