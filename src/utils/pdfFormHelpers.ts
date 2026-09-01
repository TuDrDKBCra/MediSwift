import type { PDFForm } from 'pdf-lib';
import type { Patient } from '../types';
import type { NotaMedicaNom004 } from '../types/nom004';
import type { UserProfile } from '../types/auth';
import { physicianFromProfile } from './print.ts';
import { calendarDateParts } from './datetime.ts';

import type { StructuredName } from '../types';
export type { StructuredName };

const SINGLE_PREFIX_PARTICLES = new Set([
  'del', 'san', 'santa', 'santo', 'van', 'von', 'da', 'di', 'la', 'las', 'los', 'el', 'mc', 'mac'
]);

export function tokenizeCompound(str: string): string[] {
  const words = (str || '').trim().split(/\s+/).filter(Boolean);
  const result: string[] = [];
  let i = 0;
  while (i < words.length) {
    const w = words[i];
    const wLower = w.toLowerCase();

    // Compuestos de 3 palabras: "de la", "de las", "de los", "de el", "van der", "van den", "van de"
    if (
      (wLower === 'de' || wLower === 'a') &&
      i + 2 < words.length &&
      (words[i + 1].toLowerCase() === 'la' ||
       words[i + 1].toLowerCase() === 'las' ||
       words[i + 1].toLowerCase() === 'los' ||
       words[i + 1].toLowerCase() === 'el')
    ) {
      result.push(`${words[i]} ${words[i + 1]} ${words[i + 2]}`);
      i += 3;
      continue;
    }

    if (
      wLower === 'van' &&
      i + 2 < words.length &&
      (words[i + 1].toLowerCase() === 'der' ||
       words[i + 1].toLowerCase() === 'den' ||
       words[i + 1].toLowerCase() === 'de')
    ) {
      result.push(`${words[i]} ${words[i + 1]} ${words[i + 2]}`);
      i += 3;
      continue;
    }

    // Compuestos de 2 palabras: "de <X>", "del <X>", "san <X>", "santa <X>", etc.
    if ((wLower === 'de' || SINGLE_PREFIX_PARTICLES.has(wLower)) && i + 1 < words.length) {
      result.push(`${words[i]} ${words[i + 1]}`);
      i += 2;
      continue;
    }

    // Conjunción "y" en apellidos (ej. "Ortega y Gasset")
    if (wLower === 'y' && result.length > 0 && i + 1 < words.length) {
      const prev = result.pop()!;
      result.push(`${prev} y ${words[i + 1]}`);
      i += 2;
      continue;
    }

    result.push(w);
    i++;
  }
  return result;
}

export function parseMexicanFullName(input: string): StructuredName {
  const clean = (input || '').trim().replace(/\s+/g, ' ');
  if (!clean) {
    return {
      primerNombre: '',
      segundoNombre: '',
      apellidoPaterno: '',
      apellidoMaterno: '',
      nombres: '',
      nombreCompleto: '',
    };
  }

  // 1. Formato con coma: "Apellidos, Nombres" (ej. "Pérez Gómez, Juan Carlos", "De la Rosa, María")
  if (clean.includes(',')) {
    const parts = clean.split(',');
    const apellidosPart = parts[0].trim();
    const nombresPart = parts.slice(1).join(' ').trim();
    const apTokens = tokenizeCompound(apellidosPart);
    const nomTokens = tokenizeCompound(nombresPart);

    const apellidoPaterno = apTokens[0] || '';
    const apellidoMaterno = apTokens.slice(1).join(' ') || '';
    const primerNombre = nomTokens[0] || '';
    const segundoNombre = nomTokens.slice(1).join(' ') || '';
    const nombres = [primerNombre, segundoNombre].filter(Boolean).join(' ');
    const nombreCompleto = [nombres, apellidoPaterno, apellidoMaterno].filter(Boolean).join(' ');

    return {
      primerNombre,
      segundoNombre,
      apellidoPaterno,
      apellidoMaterno,
      nombres,
      nombreCompleto,
    };
  }

  // 2. Tokenizar agrupando partículas compuestas
  const tokens = tokenizeCompound(clean);

  if (tokens.length === 0) {
    return {
      primerNombre: '',
      segundoNombre: '',
      apellidoPaterno: '',
      apellidoMaterno: '',
      nombres: '',
      nombreCompleto: '',
    };
  }

  if (tokens.length === 1) {
    return {
      primerNombre: tokens[0],
      segundoNombre: '',
      apellidoPaterno: '',
      apellidoMaterno: '',
      nombres: tokens[0],
      nombreCompleto: tokens[0],
    };
  }

  if (tokens.length === 2) {
    // [Nombre, ApellidoPaterno]
    const primerNombre = tokens[0];
    const apellidoPaterno = tokens[1];
    return {
      primerNombre,
      segundoNombre: '',
      apellidoPaterno,
      apellidoMaterno: '',
      nombres: primerNombre,
      nombreCompleto: `${primerNombre} ${apellidoPaterno}`,
    };
  }

  if (tokens.length === 3) {
    // [Nombre, ApellidoPaterno, ApellidoMaterno]
    const primerNombre = tokens[0];
    const apellidoPaterno = tokens[1];
    const apellidoMaterno = tokens[2];
    return {
      primerNombre,
      segundoNombre: '',
      apellidoPaterno,
      apellidoMaterno,
      nombres: primerNombre,
      nombreCompleto: `${primerNombre} ${apellidoPaterno} ${apellidoMaterno}`,
    };
  }

  // 4+ tokens: Los dos últimos son Paterno y Materno; los previos son Nombres
  const apellidoMaterno = tokens.pop() || '';
  const apellidoPaterno = tokens.pop() || '';
  const primerNombre = tokens[0] || '';
  const segundoNombre = tokens.slice(1).join(' ') || '';
  const nombres = tokens.join(' ');
  const nombreCompleto = `${nombres} ${apellidoPaterno} ${apellidoMaterno}`;

  return {
    primerNombre,
    segundoNombre,
    apellidoPaterno,
    apellidoMaterno,
    nombres,
    nombreCompleto,
  };
}

export function splitPatientName(fullName: string): {
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
} {
  const parsed = parseMexicanFullName(fullName);
  return {
    nombres: parsed.nombres,
    apellidoPaterno: parsed.apellidoPaterno,
    apellidoMaterno: parsed.apellidoMaterno,
  };
}

export function formatPatientFullName(
  patient?:
    | Partial<Patient>
    | StructuredName
    | { primerNombre?: string; segundoNombre?: string; apellidoPaterno?: string; apellidoMaterno?: string; nombre?: string; nombreCompleto?: string }
    | null,
): string {
  if (!patient) return '';
  const structured = [
    patient.primerNombre,
    patient.segundoNombre,
    patient.apellidoPaterno,
    patient.apellidoMaterno,
  ]
    .filter(Boolean)
    .map((s) => String(s).trim())
    .filter(Boolean)
    .join(' ');
  if (structured) return structured;
  if ('nombre' in patient && typeof patient.nombre === 'string') return patient.nombre.trim();
  if ('nombreCompleto' in patient && typeof patient.nombreCompleto === 'string') return patient.nombreCompleto.trim();
  return '';
}

export function patientSexo(patient: Patient): string {
  const raw = (patient.sexo as string | undefined)?.trim();
  if (!raw) return '';
  const u = raw.toUpperCase();
  if (u === 'M' || u.startsWith('MASC')) return 'M';
  if (u === 'F' || u.startsWith('FEM')) return 'F';
  return raw;
}

export function formatSignosVitales(patient: Patient): string {
  const sv = patient.signosVitales;
  if (!sv) return '';
  const parts: string[] = [];
  if (sv.ta) parts.push(`TA: ${sv.ta}`);
  if (sv.fc) parts.push(`FC: ${sv.fc} lpm`);
  if (sv.fr) parts.push(`FR: ${sv.fr} rpm`);
  if (sv.temp) parts.push(`T: ${sv.temp} °C`);
  if (sv.glucosa) parts.push(`Glucosa: ${sv.glucosa} mg/dL`);
  if (sv.satO2) parts.push(`Sat O₂: ${sv.satO2}%`);
  if (sv.notasTriage?.trim()) parts.push(sv.notasTriage.trim());
  return parts.join(' · ');
}

export function buildPadecimientoText(patient: Patient, hc?: NotaMedicaNom004): string {
  const lines: string[] = [];
  const vitals = formatSignosVitales(patient);
  if (vitals) lines.push(`Signos vitales: ${vitals}`);
  if (hc?.padecimientoActual?.trim()) lines.push(hc.padecimientoActual.trim());
  if (hc?.exploracionFisica?.trim()) lines.push(`Exploración: ${hc.exploracionFisica.trim()}`);
  return lines.join('\n');
}

export function buildResumenMedico(patient: Patient, hc?: NotaMedicaNom004): string {
  const sections: string[] = [];
  if (hc?.motivoConsulta?.trim()) sections.push(`Motivo: ${hc.motivoConsulta.trim()}`);
  const pad = buildPadecimientoText(patient, hc);
  if (pad) sections.push(pad);
  if (hc?.estudiosAuxiliares?.trim()) sections.push(`Estudios: ${hc.estudiosAuxiliares.trim()}`);
  if (hc?.interrogatorioAparatosSistemas?.trim()) {
    sections.push(`Interrogatorio: ${hc.interrogatorioAparatosSistemas.trim()}`);
  }
  return sections.join('\n\n');
}

export function recetaText(patient: Patient): string {
  if (Array.isArray(patient.receta)) {
    return patient.receta.map((r) => `• ${r.medicamento} — ${r.indicacion}`).join('\n');
  }
  return typeof patient.receta === 'string' ? patient.receta : '';
}

export function buildTratamientoCompleto(patient: Patient, hc?: NotaMedicaNom004): string {
  const parts: string[] = [];
  if (hc?.tratamientoPlan?.trim()) parts.push(hc.tratamientoPlan.trim());
  const rx = recetaText(patient);
  if (rx.trim()) parts.push(rx.trim());
  return parts.join('\n\n');
}

export function ingresoDateParts(patient: Patient): { dd: string; mm: string; yy: string; yyyy: string } {
  const p = calendarDateParts(patient.fechaIngreso) || calendarDateParts(new Date())!;
  return { dd: p.dd, mm: p.mm, yy: p.yy, yyyy: p.yyyy };
}

export function todayDateParts(): { dd: string; mm: string; yy: string; yyyy: string } {
  const p = calendarDateParts(new Date())!;
  return { dd: p.dd, mm: p.mm, yy: p.yy, yyyy: p.yyyy };
}


export function sanitizeWinAnsi(text: string): string {
  if (!text) return text;
  return text
    .replace(/₂/g, '2')
    .replace(/₁/g, '1')
    .replace(/₃/g, '3')
    .replace(/₀/g, '0')
    .replace(/—/g, '-')
    .replace(/–/g, '-')
    .replace(/“/g, '"')
    .replace(/”/g, '"')
    .replace(/‘/g, "'")
    .replace(/’/g, "'")
    .replace(/•/g, '-');
}

export function setPdfTextField(form: PDFForm, name: string, value: string | undefined | null): void {
  let text = (value ?? '').toString();
  if (!text.trim()) return;
  text = sanitizeWinAnsi(text);
  try {
    form.getTextField(name).setText(text);
  } catch {
    // Campo no presente en esta versión de la plantilla
  }
}

export function physicianFields(profile?: UserProfile | null) {
  const p = physicianFromProfile(profile);
  return {
    nombre: p?.nombre ?? '',
    cedula: p?.cedulaProfesional ?? '',
    especialidad: p?.especialidad ?? 'Médico General',
  };
}

export function detectInsurerTemplate(aseguradora: string): 'qualitas' | 'chubb' | 'mapfre' | null {
  const key = aseguradora.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  // Quálitas y Quálitas Salud → misma plantilla de informe
  if (key.includes('qualitas')) return 'qualitas';
  if (key.includes('chubb')) return 'chubb';
  if (key.includes('mapfre')) return 'mapfre';
  return null;
}

export function finalizeForm(form: PDFForm): void {
  try {
    form.updateFieldAppearances();
  } catch {
    // Algunas plantillas no requieren actualización de apariencias
  }
}