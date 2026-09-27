import type { Patient } from '../types';
import { isAnulado } from './auditLog';

export const FOLIO_PREFIX_ASEGURADORA = 'MDCXLS';
export const FOLIO_PREFIX_PARTICULAR = 'MDCXLA';

export type FolioPrefix = typeof FOLIO_PREFIX_ASEGURADORA | typeof FOLIO_PREFIX_PARTICULAR;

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

export function normalizeFolioPart(value?: string): string {
  return (value || '').trim().toUpperCase().replace(/\s+/g, '');
}

export function padFolioSerial(value?: string): string {
  const raw = (value || '').trim();
  if (!raw) return '';
  if (/^\d+$/.test(raw)) return raw.padStart(4, '0');
  return raw.toUpperCase();
}

export function composeFolio(prefix?: string, serial?: string): string {
  const p = normalizeFolioPart(prefix);
  const n = padFolioSerial(serial);
  if (p && n) return `${p}${n}`;
  return p || n;
}

export function displayFolio(patient: Pick<Patient, 'id'> & {
  folioPrefijo?: string;
  folioNumero?: string;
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

export function nextFolioSerial(patients: Patient[], prefix: string): string {
  const want = normalizeFolioPart(prefix);
  let max = 0;
  for (const p of patients) {
    if (isAnulado(p)) continue;
    const pref = normalizeFolioPart(p.folioPrefijo);
    if (pref && pref === want) {
      const n = parseInt(String(p.folioNumero || '').replace(/\D/g, ''), 10);
      if (Number.isFinite(n) && n > max) max = n;
      continue;
    }
    const shown = displayFolio(p);
    const match = normalizeFolioPart(shown).match(new RegExp(`^${want}(\\d+)$`));
    if (match) {
      const n = parseInt(match[1], 10);
      if (Number.isFinite(n) && n > max) max = n;
    }
  }
  return String(max + 1).padStart(4, '0');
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
