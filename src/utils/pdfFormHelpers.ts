import type { PDFForm } from 'pdf-lib';
import type { Patient } from '../types';
import type { NotaMedicaNom004 } from '../types/nom004';
import type { UserProfile } from '../types/auth';
import { physicianFromProfile } from './print.ts';
import { calendarDateParts } from './datetime.ts';
import { sanitizeClinicalText, sanitizeForPdf } from './sanitizer.ts';

import type { StructuredName } from '../types';
export type { StructuredName };

const SINGLE_PREFIX_PARTICLES = new Set([
  'del', 'san', 'santa', 'santo', 'van', 'von', 'da', 'di', 'la', 'las', 'los', 'el', 'mc', 'mac'
]);

export function tokenizeCompound(str: unknown): string[] {
  const raw = typeof str === 'string' ? str : (str ? String(str) : '');
  const words = raw.trim().split(/\s+/).filter(Boolean);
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

function foldNameToken(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

const COMMON_MEXICAN_GIVEN_NAMES = new Set([
  'juan', 'jose', 'maria', 'jesus', 'francisco', 'carlos', 'luis', 'antonio',
  'jorge', 'alejandro', 'manuel', 'miguel', 'pedro', 'angel', 'fernando',
  'david', 'daniel', 'victor', 'arturo', 'roberto', 'mario', 'eduardo',
  'javier', 'sergio', 'ricardo', 'raul', 'enrique', 'guadalupe', 'ana',
  'rosa', 'carmen', 'patricia', 'laura', 'teresa', 'adriana', 'veronica',
  'claudia', 'martha', 'elizabeth', 'monica', 'gabriela', 'silvia', 'yolanda',
  'alejandra', 'elena', 'hector', 'ramon', 'rafael', 'martin', 'salvador',
  'guillermo', 'cesar', 'oscar', 'ignacio', 'marcos', 'julio', 'alberto',
  'humberto', 'felipe', 'gonzalo', 'alfonso', 'gustavo', 'esteban', 'jaime',
  'bernardo', 'ernesto', 'hugo', 'rodolfo', 'rodrigo', 'adolfo', 'joaquin',
  'paola', 'diana', 'karla', 'valeria', 'vanessa', 'daniela', 'andrea', 'fatima'
]);

function isGivenName(token: string): boolean {
  if (!token) return false;
  return COMMON_MEXICAN_GIVEN_NAMES.has(foldNameToken(token));
}

export function parseMexicanFullName(input: unknown): StructuredName {
  const raw = typeof input === 'string' ? input : (input ? String(input) : '');
  const clean = raw.trim().replace(/\s+/g, ' ');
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
    const is0Given = isGivenName(tokens[0]);
    const is1Given = isGivenName(tokens[1]);

    if (!is0Given && is1Given) {
      // Orden clínico: [ApellidoPaterno, Nombre] (ej. "Pérez Juan")
      return {
        primerNombre: tokens[1],
        segundoNombre: '',
        apellidoPaterno: tokens[0],
        apellidoMaterno: '',
        nombres: tokens[1],
        nombreCompleto: `${tokens[1]} ${tokens[0]}`,
      };
    }

    // Orden estándar: [Nombre, ApellidoPaterno] (ej. "Juan Pérez")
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
    const is0Given = isGivenName(tokens[0]);
    const is1Given = isGivenName(tokens[1]);
    const is2Given = isGivenName(tokens[2]);

    // Caso 1: Dos nombres de pila + 1 solo apellido (ej. "Jorge Francisco Avilés" o "Juan Carlos Pérez")
    // NOM-024: Paciente sin apellido materno. Jamás rellenar ni inventar materno.
    if (is0Given && is1Given && !is2Given) {
      return {
        primerNombre: tokens[0],
        segundoNombre: tokens[1],
        apellidoPaterno: tokens[2],
        apellidoMaterno: '',
        nombres: `${tokens[0]} ${tokens[1]}`,
        nombreCompleto: `${tokens[0]} ${tokens[1]} ${tokens[2]}`,
      };
    }

    // Caso 2: Orden clínico con 1 solo apellido (ej. "Avilés Jorge Francisco")
    if (!is0Given && is1Given && is2Given) {
      return {
        primerNombre: tokens[1],
        segundoNombre: tokens[2],
        apellidoPaterno: tokens[0],
        apellidoMaterno: '',
        nombres: `${tokens[1]} ${tokens[2]}`,
        nombreCompleto: `${tokens[1]} ${tokens[2]} ${tokens[0]}`,
      };
    }

    // Caso 3: Orden clínico con dos apellidos + 1 nombre (ej. "Pérez Gómez Juan")
    if (!is0Given && !is1Given && is2Given) {
      return {
        primerNombre: tokens[2],
        segundoNombre: '',
        apellidoPaterno: tokens[0],
        apellidoMaterno: tokens[1],
        nombres: tokens[2],
        nombreCompleto: `${tokens[2]} ${tokens[0]} ${tokens[1]}`,
      };
    }

    // Caso 4 estándar: [Nombre, ApellidoPaterno, ApellidoMaterno] (ej. "Juan Pérez Gómez")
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

  if (tokens.length === 4) {
    const is0Given = isGivenName(tokens[0]);
    const is1Given = isGivenName(tokens[1]);
    const is2Given = isGivenName(tokens[2]);
    const is3Given = isGivenName(tokens[3]);

    // Orden clínico: [Paterno, Materno, PrimerNombre, SegundoNombre] (ej. "Avilés Zepeda Jorge Francisco")
    if ((!is0Given || !is1Given) && (is2Given && is3Given)) {
      return {
        primerNombre: tokens[2],
        segundoNombre: tokens[3],
        apellidoPaterno: tokens[0],
        apellidoMaterno: tokens[1],
        nombres: `${tokens[2]} ${tokens[3]}`,
        nombreCompleto: `${tokens[2]} ${tokens[3]} ${tokens[0]} ${tokens[1]}`,
      };
    }

    // Orden estándar: [PrimerNombre, SegundoNombre, Paterno, Materno] (ej. "Jorge Francisco Avilés Zepeda")
    if ((is0Given && is1Given) && (!is2Given || !is3Given)) {
      return {
        primerNombre: tokens[0],
        segundoNombre: tokens[1],
        apellidoPaterno: tokens[2],
        apellidoMaterno: tokens[3],
        nombres: `${tokens[0]} ${tokens[1]}`,
        nombreCompleto: `${tokens[0]} ${tokens[1]} ${tokens[2]} ${tokens[3]}`,
      };
    }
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

export function splitPatientName(fullName: unknown): {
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

function nameTokens(value: string): string[] {
  return value.split(/\s+/).map((part) => part.trim()).filter(Boolean);
}

/** Quita un apellido que repite el nombre (p. ej. «Ficticio Prueba Ficticio»). */
function dropRepeatedSurname(parts: { nombres: string; apellidoPaterno: string; apellidoMaterno: string }) {
  const given = new Set(nameTokens(parts.nombres).map(foldNameToken));
  const apellidoPaterno = parts.apellidoPaterno.trim();
  let apellidoMaterno = parts.apellidoMaterno.trim();
  if (apellidoMaterno && (given.has(foldNameToken(apellidoMaterno)) || foldNameToken(apellidoMaterno) === foldNameToken(apellidoPaterno))) {
    apellidoMaterno = '';
  }
  if (apellidoPaterno && given.has(foldNameToken(apellidoPaterno))) {
    const kept = nameTokens(parts.nombres).filter((token) => foldNameToken(token) !== foldNameToken(apellidoPaterno));
    return {
      nombres: (kept.join(' ') || nameTokens(parts.nombres)[0] || '').trim(),
      apellidoPaterno: '',
      apellidoMaterno,
    };
  }
  return { nombres: parts.nombres.trim(), apellidoPaterno, apellidoMaterno };
}

type NameSource = {
  primerNombre?: string;
  segundoNombre?: string;
  apellidoPaterno?: string;
  apellidoMaterno?: string;
  nombres?: string;
  nombre?: string;
  nombreCompleto?: string;
};

/**
 * Nombre clínico único para la nota, la réplica y el PDF.
 * Si el apellido repite el nombre, o falta y `nombre` trae las dos partes, parte `nombre`.
 */
export function clinicalNameParts(source?: NameSource | null): {
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  nombreCompleto: string;
} {
  const empty = { nombres: '', apellidoPaterno: '', apellidoMaterno: '', nombreCompleto: '' };
  if (!source) return empty;
  const primer = String(source.primerNombre || '').trim();
  const segundo = String(source.segundoNombre || '').trim();
  const explicitNombresProvided = Boolean(primer || segundo);
  const structuredNombres = [primer, segundo].filter(Boolean).join(' ') || String(source.nombres || '').trim();
  const apellidoPaterno = String(source.apellidoPaterno || '').trim();
  const apellidoMaterno = String(source.apellidoMaterno || '').trim();
  const nombre = String(source.nombre || source.nombreCompleto || '').trim();
  const given = new Set(nameTokens(structuredNombres).map(foldNameToken));
  const surnameRepeatsGiven = [apellidoPaterno, apellidoMaterno].some((part) =>
    part && nameTokens(part).some((token) => given.has(foldNameToken(token))),
  );
  const surnameMissing = !apellidoPaterno && nameTokens(nombre).length >= 2;

  let parts = { nombres: structuredNombres, apellidoPaterno, apellidoMaterno };
  // Only fallback to full name parsing if they DID NOT explicitly provide primer/segundo names
  if (!explicitNombresProvided && (surnameRepeatsGiven || surnameMissing || !structuredNombres) && nombre) {
    parts = dropRepeatedSurname(splitPatientName(nombre));
  } else {
    parts = dropRepeatedSurname(parts);
  }
  if (!parts.nombres && !parts.apellidoPaterno && nombre) {
    parts = dropRepeatedSurname(splitPatientName(nombre));
  }
  const nombreCompleto = [parts.nombres, parts.apellidoPaterno, parts.apellidoMaterno].filter(Boolean).join(' ');
  return { ...parts, nombreCompleto };
}

export function formatPatientFullName(
  patient?:
    | Partial<Patient>
    | StructuredName
    | NameSource
    | null,
): string {
  if (!patient) return '';
  return clinicalNameParts(patient).nombreCompleto;
}

export function patientSexo(patient: Patient): string {
  const raw = typeof patient?.sexo === 'string' ? patient.sexo.trim() : (patient?.sexo ? String(patient.sexo).trim() : '');
  if (!raw) return '';
  const u = raw.toUpperCase();
  if (u === 'M' || u.startsWith('MASC')) return 'M';
  if (u === 'F' || u.startsWith('FEM')) return 'F';
  return raw;
}

export function formatSignosVitales(patient: Patient): string {
  const sv = patient?.signosVitales;
  if (!sv) return '';
  const parts: string[] = [];
  if (sv.ta) parts.push(`TA: ${sv.ta}`);
  if (sv.fc) parts.push(`FC: ${sv.fc} lpm`);
  if (sv.fr) parts.push(`FR: ${sv.fr} rpm`);
  if (sv.temp) parts.push(`T: ${sv.temp} °C`);
  if (sv.glucosa) parts.push(`Glucosa: ${sv.glucosa} mg/dL`);
  if (sv.satO2) parts.push(`Sat O₂: ${sv.satO2}%`);
  const notas = typeof sv.notasTriage === 'string' ? sv.notasTriage.trim() : (sv.notasTriage ? String(sv.notasTriage).trim() : '');
  if (notas) parts.push(notas);
  return parts.join(' · ');
}

export function buildPadecimientoText(patient: Patient, hc?: NotaMedicaNom004): string {
  const lines: string[] = [];
  const vitals = formatSignosVitales(patient);
  if (vitals) lines.push(`Signos vitales: ${vitals}`);
  const pad = typeof hc?.padecimientoActual === 'string' ? hc.padecimientoActual.trim() : (hc?.padecimientoActual ? String(hc.padecimientoActual).trim() : '');
  if (pad) lines.push(pad);
  const ef = typeof hc?.exploracionFisica === 'string' ? hc.exploracionFisica.trim() : (hc?.exploracionFisica ? String(hc.exploracionFisica).trim() : '');
  if (ef) lines.push(`Exploración: ${ef}`);
  return lines.join('\n');
}

export function buildResumenMedico(patient: Patient, hc?: NotaMedicaNom004): string {
  const sections: string[] = [];
  const motivo = typeof hc?.motivoConsulta === 'string' ? hc.motivoConsulta.trim() : (hc?.motivoConsulta ? String(hc.motivoConsulta).trim() : '');
  if (motivo) sections.push(`Motivo: ${motivo}`);
  const pad = buildPadecimientoText(patient, hc);
  if (pad) sections.push(pad);
  const est = typeof hc?.estudiosAuxiliares === 'string' ? hc.estudiosAuxiliares.trim() : (hc?.estudiosAuxiliares ? String(hc.estudiosAuxiliares).trim() : '');
  if (est) sections.push(`Estudios: ${est}`);
  const inter = typeof hc?.interrogatorioAparatosSistemas === 'string' ? hc.interrogatorioAparatosSistemas.trim() : (hc?.interrogatorioAparatosSistemas ? String(hc.interrogatorioAparatosSistemas).trim() : '');
  if (inter) {
    sections.push(`Interrogatorio: ${inter}`);
  }
  return sections.join('\n\n');
}

export function recetaText(patient: Patient): string {
  if (Array.isArray(patient?.receta)) {
    return patient.receta.map((r) => `• ${r?.medicamento || ''} — ${r?.indicacion || ''}`).join('\n');
  }
  return typeof patient?.receta === 'string' ? patient.receta : (patient?.receta ? String(patient.receta) : '');
}

export function buildTratamientoCompleto(patient: Patient, hc?: NotaMedicaNom004): string {
  const parts: string[] = [];
  const plan = typeof hc?.tratamientoPlan === 'string' ? hc.tratamientoPlan.trim() : (hc?.tratamientoPlan ? String(hc.tratamientoPlan).trim() : '');
  if (plan) parts.push(plan);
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
  text = sanitizeForPdf(sanitizeClinicalText(text));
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

export function detectInsurerTemplate(aseguradora?: string | null): 'qualitas' | 'chubb' | 'pemex' | 'mapfre' | null {
  const key = String(aseguradora ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  // Quálitas y Quálitas Salud → misma plantilla de informe
  if (key.includes('qualitas')) return 'qualitas';
  if (key.includes('chubb')) return 'chubb';
  if (key.includes('pemex') || key.includes('amhi')) return 'pemex';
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