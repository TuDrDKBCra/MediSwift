import type { Patient } from '../types';
import { isAnulado } from './auditLog';

export const FOLIO_PREFIX_ASEGURADORA = 'MDCXLS';
export const FOLIO_PREFIX_PARTICULAR = 'MDCXLA';

export const PREDEFINED_FOLIO_PREFIXES = [
  { prefix: 'MDCXLS', label: 'MDCXLS — Aseguradoras' },
  { prefix: 'MDCXLA', label: 'MDCXLA — Consulta privada' },
  { prefix: 'HOSP', label: 'HOSP — Hospitalización' },
  { prefix: 'URG', label: 'URG — Urgencias' },
  { prefix: 'AMB', label: 'AMB — Ambulatorio' },
  { prefix: 'EXT', label: 'EXT — Consulta externa' },
  { prefix: 'PART', label: 'PART — Particular' },
] as const;

export type FolioPrefix = string;

const PRIVATE_INSURERS = new Set([
  '',
  'particular',
  'consultas privadas',
  'consulta privada',
  'privado',
]);

export function isPrivateConsultation(aseguradora?: string): boolean {
  const a = (aseguradora || '').trim().toLowerCase();
  return PRIVATE_INSURERS.has(a) || a.includes('consulta privada');
}

export function prefixForInsurer(aseguradora?: string): FolioPrefix {
  return isPrivateConsultation(aseguradora) ? FOLIO_PREFIX_PARTICULAR : FOLIO_PREFIX_ASEGURADORA;
}

export function prefixLabel(prefix: string): string {
  const p = (prefix || '').trim().toUpperCase();
  if (p === FOLIO_PREFIX_ASEGURADORA) return 'Aseguradora';
  if (p === FOLIO_PREFIX_PARTICULAR) return 'Consulta privada';
  return 'Personalizado';
}

export function normalizeFolioPart(value?: string | number | null): string {
  return String(value ?? '').trim().toUpperCase().replace(/\s+/g, '');
}

export function padFolioSerial(value?: string | number | null): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  if (/^\d+$/.test(raw)) return raw.padStart(4, '0');
  return raw.toUpperCase();
}

export function composeFolio(prefix?: string | number | null, serial?: string | number | null): string {
  const p = normalizeFolioPart(prefix);
  const n = padFolioSerial(serial);
  if (p && n) return `${p}${n}`;
  return p || n;
}

export function displayFolio(patient: Pick<Patient, 'id'> & {
  folioPrefijo?: string | number | null;
  folioNumero?: string | number | null;
  folio?: unknown;
}): string {
  const composed = composeFolio(patient.folioPrefijo, patient.folioNumero);
  if (composed) return composed;
  if (typeof patient.folio === 'string' && patient.folio.trim()) return patient.folio.trim();
  return patient.id;
}

export function folioCompareKey(value?: string): string {
  const raw = normalizeFolioPart(value);
  const match = raw.match(/^([A-Z]+)(\d+)$/);
  if (!match) return raw;
  return `${match[1]}${String(parseInt(match[2], 10))}`;
}

function numericSerial(serial?: string): number | null {
  const raw = String(serial || '').trim();
  if (!/^\d+$/.test(raw)) return null;
  const n = parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function usedNumericSerials(patients: Patient[], prefix: string, excludeId?: string): number[] {
  const want = normalizeFolioPart(prefix);
  const used: number[] = [];
  for (const patient of patients) {
    if (isAnulado(patient) || (excludeId && patient.id === excludeId)) continue;
    if (normalizeFolioPart(patient.folioPrefijo) !== want) continue;
    const n = numericSerial(String(patient.folioNumero || '').trim());
    if (n) used.push(n);
  }
  return used;
}

export interface FolioAdvice {
  nextSerial: string;
  nextFolio: string;
  omittedSerials: string[];
  omittedFolios: string[];
}

/** El siguiente es el hueco más bajo. Si no hay huecos, el consecutivo al mayor. */
export function folioAdvice(patients: Patient[], prefix: string, excludeId?: string): FolioAdvice {
  const used = usedNumericSerials(patients, prefix, excludeId);
  const max = used.reduce((highest, n) => Math.max(highest, n), 0);
  const taken = new Set(used);
  const omittedSerials: string[] = [];
  for (let n = 1; n <= max; n += 1) {
    if (!taken.has(n)) omittedSerials.push(String(n).padStart(4, '0'));
  }
  const nextSerial = omittedSerials[0] || String(max + 1).padStart(4, '0');
  return {
    nextSerial,
    nextFolio: composeFolio(prefix, nextSerial),
    omittedSerials,
    omittedFolios: omittedSerials.map((serial) => composeFolio(prefix, serial)),
  };
}

export function describeFolioAdvice(advice: FolioAdvice): string {
  if (advice.omittedFolios.length > 0) {
    return `Hay folios omitidos y hay que usarlos para no dejarlos vacíos: ${advice.omittedFolios.join(', ')}. El que sigue es ${advice.nextFolio}.`;
  }
  return `El folio que sigue al anterior es ${advice.nextFolio}.`;
}

export function nextFolioSerial(patients: Patient[], prefix: string, excludeId?: string): string {
  return folioAdvice(patients, prefix, excludeId).nextSerial;
}

/** null si el folio es válido o no se especificó; mensaje solo si hay conflicto real con otro paciente. */
export function folioAssignmentMessage(
  patients: Patient[],
  opts: { prefix?: string; serial?: string; excludeId?: string },
): { message: string; conflict: Patient | null } | null {
  const p = normalizeFolioPart(opts.prefix);
  const s = (opts.serial || '').trim();
  // El folio hospitalario es opcional: si no se asignó o está incompleto, no se bloquea el guardado
  if (!p || !s) return null;

  const serialReady = padFolioSerial(s);
  const advice = folioAdvice(patients, p, opts.excludeId);
  const conflict = findFolioConflict(patients, { prefix: p, serial: serialReady, excludeId: opts.excludeId });
  const attempted = composeFolio(p, serialReady);
  if (conflict) {
    return {
      conflict,
      message: `El folio ${attempted} ya está asignado a ${conflict.nombre}. ${describeFolioAdvice(advice)}`,
    };
  }

  // Permitir la edición libre de la serie y números personalizados sin bloquear
  return null;
}

export function findFolioConflict(
  patients: Patient[],
  opts: { prefix: string; serial: string; excludeId?: string },
): Patient | null {
  const composed = composeFolio(opts.prefix, opts.serial);
  if (!composed) return null;
  const key = folioCompareKey(composed);
  for (const p of patients) {
    if (opts.excludeId && p.id === opts.excludeId) continue;
    if (isAnulado(p)) continue;
    const other = displayFolio(p);
    if (folioCompareKey(other) === key || folioCompareKey(p.id) === key) {
      return p;
    }
  }
  return null;
}

export const generatePatientId = () => {
  const now = new Date();
  const date = now.toISOString().slice(0, 10).replace(/-/g, '');
  const time = now.toTimeString().slice(0, 5).replace(':', '');
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  return `PAC-${date}-${time}-${random}`;
};
