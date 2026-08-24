import type { PDFForm } from 'pdf-lib';
import type { Patient } from '../types';
import type { NotaMedicaNom004 } from '../types/nom004';
import type { UserProfile } from '../types/auth';
import { physicianFromProfile } from './print.ts';

export function splitPatientName(fullName: string): {
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
} {
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 4) {
    return {
      apellidoPaterno: parts[0],
      apellidoMaterno: parts[1],
      nombres: parts.slice(2).join(' '),
    };
  }
  if (parts.length === 3) {
    return {
      apellidoPaterno: parts[0],
      apellidoMaterno: parts[1],
      nombres: parts[2],
    };
  }
  if (parts.length === 2) {
    return { apellidoPaterno: parts[0], apellidoMaterno: '', nombres: parts[1] };
  }
  return { apellidoPaterno: '', apellidoMaterno: '', nombres: parts[0] ?? '' };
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

export function ingresoDateParts(patient: Patient): { dd: string; mm: string; yy: string } {
  const src = patient.fechaIngreso ? new Date(patient.fechaIngreso) : new Date();
  const valid = !Number.isNaN(src.getTime()) ? src : new Date();
  return {
    dd: String(valid.getDate()).padStart(2, '0'),
    mm: String(valid.getMonth() + 1).padStart(2, '0'),
    yy: String(valid.getFullYear()).slice(-2),
  };
}

export function todayDateParts(): { dd: string; mm: string; yy: string } {
  const today = new Date();
  return {
    dd: String(today.getDate()).padStart(2, '0'),
    mm: String(today.getMonth() + 1).padStart(2, '0'),
    yy: String(today.getFullYear()).slice(-2),
  };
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