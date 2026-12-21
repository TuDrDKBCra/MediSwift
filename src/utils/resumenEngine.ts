/**
 * Ache-Swift -> Medi-Swift: Motor Clínico de Resumen Narrativo Dual (SOAP)
 * Genera prosa continua estructurada y formal para aseguradoras y trámites administrativos,
 * con análisis inteligente de negaciones clínicas y adaptación por género y edad.
 */

import type { Patient, RecetaItem, SignosVitales, Solicitudes } from '../types';
import type { NotaMedicaNom004 } from '../types/nom004';
import { BRAND_NAME, BRAND_LOCATION } from '../constants/brandMeta.ts';
import { formatReceptionDateTime } from './datetime.ts';
import { ageLabel } from './patientAge.ts';

export interface ResumenOptions {
  includeClosingStatement?: boolean;
  hospitalName?: string;
  location?: string;
  customText?: string;
}

const NEGATION_PATTERNS = [
  /^(neg|negado|negados|negada|negadas|negativo|negativos|niega|no\s+refiere|no\s+presenta|no\s+aplica|n\/?a|ninguno|ninguna|sin\s+datos|sin\s+antecedentes|aparentemente\s+sano|no)$/i,
  /^niega\b/i,
  /^no\s+(refiere|presenta|cuenta|padece|tiene)\b/i,
  /sin\s+antecedentes\s+(patol[oó]gicos|de\s+importancia|relevantes|heredofamiliares|quir[uú]rgicos)/i,
  /interrogados?\s+y\s+negados?/i,
  /no\s+refiere\s+antecedentes/i,
];

export function isClinicalNegation(text?: string | null): boolean {
  if (!text) return true;
  const clean = text.trim();
  if (!clean || clean.length <= 1) return true;
  return NEGATION_PATTERNS.some((p) => p.test(clean));
}

export function ensurePeriod(text?: string | null): string {
  if (!text) return '';
  const clean = text.trim().replace(/\s+/g, ' ');
  if (!clean) return '';
  return /[.!?…]$/.test(clean) ? clean : `${clean}.`;
}

export function formatFechaLargaEs(fechaIsoOrStr?: string, horaStr?: string): string {
  if (!fechaIsoOrStr) return new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
  const { fecha, hora } = formatReceptionDateTime(fechaIsoOrStr, horaStr);
  
  // Intenta parsear a fecha en español legible
  try {
    const parts = fechaIsoOrStr.split(/[-/T ]/);
    if (parts.length >= 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      if (!isNaN(year) && !isNaN(month) && !isNaN(day)) {
        const d = new Date(year, month, day);
        const meses = [
          'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
          'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
        ];
        const str = `${d.getDate()} de ${meses[d.getMonth()]} de ${d.getFullYear()}`;
        return hora ? `${str} a las ${hora} hrs` : str;
      }
    }
  } catch {
    /* fallback */
  }
  return hora ? `${fecha} a las ${hora} hrs` : (fecha || 'fecha no especificada');
}

/**
 * Procesa signos vitales en prosa gramaticalmente correcta.
 */
export function formatVitalsToNarrative(sv?: SignosVitales): string {
  if (!sv) return '';
  const parts: string[] = [];
  if (sv.ta) parts.push(`presión arterial de ${sv.ta} mmHg`);
  if (sv.fc) parts.push(`frecuencia cardiaca de ${sv.fc} latidos por minuto`);
  if (sv.fr) parts.push(`frecuencia respiratoria de ${sv.fr} respiraciones por minuto`);
  if (sv.temp) parts.push(`temperatura corporal de ${sv.temp} °C`);
  if (sv.glucosa) parts.push(`glucosa capilar de ${sv.glucosa} mg/dL`);
  if (sv.satO2) parts.push(`saturación de oxígeno del ${sv.satO2}% al aire ambiente`);

  if (!parts.length) return '';
  if (parts.length === 1) return parts[0];
  const last = parts.pop()!;
  return `${parts.join(', ')} y ${last}`;
}

/**
 * Sintetiza los antecedentes con discriminación de hallazgos positivos vs negados.
 */
export function buildAntecedentesNarrative(
  hc?: NotaMedicaNom004 | null,
  patientAlergias?: string,
): string {
  if (!hc) {
    if (patientAlergias && !isClinicalNegation(patientAlergias)) {
      return `Refiere antecedentes de alergias: ${patientAlergias.trim()}. Demás antecedentes patológicos negados o no referidos.`;
    }
    return 'Sin antecedentes patológicos o heredo-familiares de relevancia referidos al momento de la valoración.';
  }

  const ahf = hc.antecedentesHeredofamiliares?.trim();
  const apnp = hc.antecedentesPersonalesNoPatologicos?.trim();
  const app = hc.antecedentesPersonalesPatologicos?.trim();

  const isAhfNeg = isClinicalNegation(ahf);
  const isApnpNeg = isClinicalNegation(apnp);
  const isAppNeg = isClinicalNegation(app);

  const positivos: string[] = [];
  const negados: string[] = [];

  if (ahf && !isAhfNeg) {
    positivos.push(`Antecedentes heredo-familiares: ${ensurePeriod(ahf).replace(/\.$/, '')}`);
  } else {
    negados.push('heredo-familiares');
  }

  if (app && !isAppNeg) {
    positivos.push(`Antecedentes personales patológicos: ${ensurePeriod(app).replace(/\.$/, '')}`);
  } else {
    negados.push('patológicos personales (diabetes, hipertensión, cardiopatías, cirugías previas o alergias)');
  }

  if (apnp && !isApnpNeg) {
    positivos.push(`Hábitos no patológicos: ${ensurePeriod(apnp).replace(/\.$/, '')}`);
  }

  if (patientAlergias && !isClinicalNegation(patientAlergias) && !app?.toLowerCase().includes(patientAlergias.toLowerCase())) {
    positivos.push(`Alergias documentadas: ${patientAlergias.trim()}`);
  }

  if (positivos.length > 0) {
    let result = positivos.join('. ') + '.';
    if (negados.length > 0) {
      result += ` Niega antecedentes ${negados.join(' y ')}.`;
    }
    return result;
  }

  return 'Interrogados y negados antecedentes heredo-familiares y patológicos personales de importancia (sin antecedentes de diabetes mellitus, hipertensión arterial, alergias medicamentosas, eventos quirúrgicos o traumatismos previos).';
}

/**
 * Traduce recetas médicas a prosa continua.
 */
export function formatRecetaToNarrative(receta?: string | RecetaItem[]): string {
  if (!receta) return '';
  if (typeof receta === 'string') {
    const text = receta.trim();
    if (!text || isClinicalNegation(text)) return '';
    return `Se prescribe tratamiento farmacológico consistente en: ${text.replace(/\.$/, '')}.`;
  }
  if (!Array.isArray(receta) || !receta.length) return '';
  const valid = receta.filter((r) => r.medicamento?.trim());
  if (!valid.length) return '';
  const items = valid
    .map((r) => `${r.medicamento.trim()}${r.indicacion ? ` (${r.indicacion.trim()})` : ''}`)
    .join('; ');
  return `Se prescribe manejo farmacológico consistente en: ${items}.`;
}

/**
 * Traduce solicitudes de laboratorio e imagen a prosa continua.
 */
export function formatSolicitudesToNarrative(sol?: Solicitudes): string {
  if (!sol) return '';
  const parts: string[] = [];
  if (sol.lab?.trim() && !isClinicalNegation(sol.lab)) {
    const labs = sol.lab.split('\n').map((l) => l.replace(/^[•\-\d.)\s]+/, '').trim()).filter(Boolean);
    if (labs.length) parts.push(`estudios de laboratorio (${labs.join(', ')})`);
  }
  if (sol.imaging?.trim() && !isClinicalNegation(sol.imaging)) {
    const img = sol.imaging.split('\n').map((l) => l.replace(/^[•\-\d.)\s]+/, '').trim()).filter(Boolean);
    if (img.length) parts.push(`estudios de imagenología (${img.join(', ')})`);
  }
  if (sol.especialidad?.trim() && !isClinicalNegation(sol.especialidad)) {
    parts.push(`interconsulta especializada con ${sol.especialidad.trim()}`);
  }
  if (!parts.length) return '';
  const str = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}`;
  return `Se solicita la realización de ${str}.`;
}

/**
 * Genera el resumen médico completo en párrafos de prosa fluida SOAP.
 */
export function buildSoapNarrativeParagraphs(
  patient: Patient,
  notaOverride?: NotaMedicaNom004 | null,
  options?: ResumenOptions,
): string[] {
  const hc = notaOverride ?? patient.historiaClinicaNom004;
  const hospital = options?.hospitalName || BRAND_NAME;
  const location = options?.location || BRAND_LOCATION;
  const paragraphs: string[] = [];

  const edadStr = ageLabel(patient).replace(/\s*años?/i, '').trim() || String(patient.edad ?? 'no especificada');
  const generoWord = patient.sexo === 'F' ? 'femenina' : patient.sexo === 'M' ? 'masculino' : 'paciente';
  const fechaAtencion = formatFechaLargaEs(patient.fechaIngreso, patient.horaRecepcion);

  // 1. Identificación y Padecimiento Actual (S / Motivo)
  const motivo = hc?.motivoConsulta?.trim() || patient.signosVitales?.notasTriage?.trim() || '';
  const padecimiento = hc?.padecimientoActual?.trim() || (typeof patient.notaMedica === 'string' ? patient.notaMedica.trim() : '') || '';
  const mecanismo = patient.mecanismo?.trim() || '';

  let p1 = `Se presenta a valoración médica en el servicio de urgencias de ${hospital}${location ? ` (${location})` : ''} paciente ${generoWord} de ${edadStr} años de edad, atendido(a) el día ${fechaAtencion}.`;
  
  if (motivo) {
    p1 += ` Motivo de atención: ${ensurePeriod(motivo).replace(/\.$/, '')}.`;
  }
  if (padecimiento) {
    p1 += ` Padecimiento actual: ${ensurePeriod(padecimiento)}`;
  } else if (mecanismo) {
    p1 += ` El cuadro clínico se encuentra relacionado con mecanismo de siniestro/accidente consistente en: ${ensurePeriod(mecanismo)}`;
  }
  paragraphs.push(p1);

  // 2. Antecedentes Clínicos Relevantes (O / Background)
  const p2 = buildAntecedentesNarrative(hc, typeof patient.alergias === 'string' ? patient.alergias : undefined);
  if (p2) {
    paragraphs.push(p2);
  }

  // 3. Exploración Física y Signos Vitales (O)
  const vitalsText = formatVitalsToNarrative(patient.signosVitales);
  const exploracion = hc?.exploracionFisica?.trim() || '';
  const interrogatorioSistemas = hc?.interrogatorioAparatosSistemas?.trim() || '';

  let p3 = 'A la exploración física se documenta paciente consciente, orientado(a) en sus tres esferas neurológicas, con regular estado general.';
  if (vitalsText) {
    p3 += ` Signos vitales registrados al ingreso: ${vitalsText}.`;
  }
  if (exploracion) {
    p3 += ` Hallazgos a la exploración dirigida: ${ensurePeriod(exploracion)}`;
  }
  if (interrogatorioSistemas && !isClinicalNegation(interrogatorioSistemas)) {
    p3 += ` Interrogatorio por aparatos y sistemas: ${ensurePeriod(interrogatorioSistemas)}`;
  }
  paragraphs.push(p3);

  // 4. Impresión Diagnóstica (A)
  const dx = hc?.diagnostico?.trim() || '';
  const cie = hc?.codigoCie10?.trim() || '';
  const pronostico = hc?.pronostico?.trim() || '';

  let p4: string;
  if (dx) {
    p4 = `Impresión diagnóstica y problemas clínicos: ${ensurePeriod(dx).replace(/\.$/, '')}`;
    if (cie) {
      p4 += ` (clasificación CIE-10: ${cie})`;
    }
    p4 += '. Se fundamenta el diagnóstico con base en la historia clínica, signos y síntomas evaluados.';
  } else {
    p4 = 'Impresión diagnóstica: Cuadro clínico en estudio y bajo protocolo de manejo en urgencias.';
  }
  if (pronostico && !isClinicalNegation(pronostico)) {
    p4 += ` Pronóstico médico: ${ensurePeriod(pronostico)}`;
  }
  paragraphs.push(p4);

  // 5. Plan Terapéutico, Estudios e Indicaciones (P)
  const planTx = hc?.tratamientoPlan?.trim() || '';
  const rxText = formatRecetaToNarrative(patient.receta);
  const solText = formatSolicitudesToNarrative(patient.solicitudes);
  const estudiosAux = hc?.estudiosAuxiliares?.trim() || '';

  const planItems: string[] = [];
  if (planTx && !isClinicalNegation(planTx)) {
    planItems.push(ensurePeriod(planTx));
  }
  if (rxText) {
    planItems.push(rxText);
  }
  if (solText) {
    planItems.push(solText);
  }
  if (estudiosAux && !isClinicalNegation(estudiosAux)) {
    planItems.push(`Resultados de estudios auxiliares reportados: ${ensurePeriod(estudiosAux)}`);
  }

  let p5: string;
  if (planItems.length > 0) {
    p5 = `Plan de manejo e indicación médica: ${planItems.join(' ')}`;
  } else {
    p5 = 'Plan de manejo: Se indican medidas generales de soporte, reposo relativo, vigilancia estrecha de signos de alarma y seguimiento médico por consulta externa.';
  }
  paragraphs.push(p5);

  // 6. Cierre Formal para Derechohabiencia
  if (options?.includeClosingStatement !== false) {
    paragraphs.push(
      'Se expide el presente resumen médico a solicitud del interesado y para los fines clínicos y legales que correspondan.',
    );
  }

  return paragraphs.filter((p) => p.trim().length > 0);
}

/**
 * Convierte los párrafos de resumen a texto plano con saltos dobles.
 */
export function soapNarrativeToPlainText(paragraphs: string[]): string {
  return paragraphs.join('\n\n');
}

/**
 * Convierte texto plano de resumen a arreglo de párrafos.
 */
export function plainTextToSoapParagraphs(text: string): string[] {
  if (!text || !text.trim()) return [];
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}
