import type { Patient } from '../types';
import { insurerDisplayName } from './insurerDisplay';
import { displayFolio } from './patientFolio';

export type CobroFilter =
  | 'all'
  | 'pendiente'
  | 'al_corriente'
  | 'sin_cuenta'
  | 'en_revision'
  | 'finiquitado';

export interface PatientFilterState {
  query: string;
  estado: string;
  aseguradora: string;
  prioridad: string;
  cobro: CobroFilter;
}

export const EMPTY_PATIENT_FILTERS: PatientFilterState = {
  query: '',
  estado: 'all',
  aseguradora: 'all',
  prioridad: 'all',
  cobro: 'all',
};

export const COBRO_FILTER_LABEL: Record<CobroFilter, string> = {
  all: 'Todo cobro',
  pendiente: 'Saldo pendiente de pagar',
  al_corriente: 'Cuenta al corriente',
  sin_cuenta: 'Sin cuenta registrada',
  en_revision: 'Trámite en revisión',
  finiquitado: 'Finiquitado',
};

export interface FinanceSnapshot {
  cargos: number;
  abonos: number;
  autorizado: number;
  saldoPorPagar: number;
  tramite: string;
  hasAccount: boolean;
  pending: boolean;
}

export function financeSnapshot(p: Patient): FinanceSnapshot {
  const f = p.finanzas;
  const cargos = (f?.cargos || []).reduce((s, c) => s + Number(c.monto || 0), 0);
  const abonos = (f?.abonos || []).reduce((s, a) => s + Number(a.monto || 0), 0);
  const autorizado = Number(f?.montoInicial || 0);
  const saldoPorPagar = cargos - abonos;
  const tramite = String(f?.estadoTramite || '');
  const hasAccount = cargos > 0 || abonos > 0 || autorizado > 0 || Boolean(f?.numeroAutorizacion);
  const pending = hasAccount && saldoPorPagar > 0.005 && tramite !== 'Finiquitado';
  return { cargos, abonos, autorizado, saldoPorPagar, tramite, hasAccount, pending };
}

export function uniqueInsurers(patients: Patient[]): string[] {
  const canonicalMap = new Map<string, string>();
  for (const p of patients) {
    const raw = (p.aseguradora || 'Particular').trim() || 'Particular';
    const canonical = insurerDisplayName(raw);
    const key = canonical.trim().toLowerCase();
    if (!canonicalMap.has(key)) {
      canonicalMap.set(key, canonical);
    }
  }
  return Array.from(canonicalMap.values()).sort((a, b) => a.localeCompare(b, 'es'));
}

const NEGATIVE_ALLERGY_RE =
  /^(ningun[ao]?|negad[ao]s?|neg\.?|no(\s+refiere)?|sin\s+alergias?|sin\s+antecedentes?|n\/?a|nkda|ninguna\s+conocida|[-—.]+)$/i;

export function normalizeSearchText(s: string): string {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function extractPositivePatientAllergy(p: Patient): string {
  const acheAlerg = (p.acheSwift?.data as Record<string, unknown> | undefined)?.alergias_lista;
  const raw = String(p.historiaClinicaNom004?.alergias || acheAlerg || '').trim();
  if (!raw || NEGATIVE_ALLERGY_RE.test(raw)) return '';
  return raw;
}

function haystack(p: Patient): string {
  const f = p.finanzas;
  const folio = displayFolio(p);
  const alergia = extractPositivePatientAllergy(p);
  return normalizeSearchText(
    [
      folio === '—' ? '' : folio,
      p.nombre,
      p.id,
      p.folioPrefijo,
      p.folioNumero,
      `${p.folioPrefijo || ''}${p.folioNumero || ''}`,
      p.aseguradora,
      insurerDisplayName(p.aseguradora || 'Particular'),
      p.curp,
      String(p.telefono ?? ''),
      p.poliza,
      p.siniestro,
      p.estado,
      p.medicoAtencion,
      String(p.medicoTratante ?? ''),
      p.camaLabel,
      p.habitacion,
      p.diagnostico,
      p.historiaClinicaNom004?.codigoCie10,
      p.historiaClinicaNom004?.diagnostico,
      alergia,
      f?.numeroAutorizacion,
      f?.estadoTramite,
      ...(f?.cargos || []).map((c) => c.concepto),
    ]
      .filter(Boolean)
      .join(' '),
  );
}

export function matchesPatientQuery(p: Patient, query: string): boolean {
  const q = normalizeSearchText(query);
  if (!q) return true;
  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const hay = haystack(p);
  return tokens.every((t) => hay.includes(t));
}

export function matchesCobro(p: Patient, cobro: CobroFilter): boolean {
  if (cobro === 'all') return true;
  const snap = financeSnapshot(p);
  if (cobro === 'pendiente') return snap.pending;
  if (cobro === 'al_corriente') return snap.hasAccount && !snap.pending;
  if (cobro === 'sin_cuenta') return !snap.hasAccount;
  if (cobro === 'en_revision') return snap.tramite === 'En revisión';
  if (cobro === 'finiquitado') return snap.tramite === 'Finiquitado';
  return true;
}

export function applyPatientFilters(
  patients: Patient[],
  filters: PatientFilterState,
  opts?: { includeAnulados?: boolean },
): Patient[] {
  const includeAnulados = opts?.includeAnulados === true;
  return patients.filter((p) => {
    if (!includeAnulados && p.anulado) return false;
    if (!matchesPatientQuery(p, filters.query)) return false;
    if (filters.estado !== 'all' && p.estado !== filters.estado) return false;
    if (filters.aseguradora !== 'all') {
      const a = (p.aseguradora || 'Particular').trim() || 'Particular';
      if (
        a !== filters.aseguradora &&
        insurerDisplayName(a).toLowerCase() !== insurerDisplayName(filters.aseguradora).toLowerCase()
      ) {
        return false;
      }
    }
    if (filters.prioridad !== 'all' && p.prioridad !== filters.prioridad) return false;
    if (!matchesCobro(p, filters.cobro)) return false;
    return true;
  });
}

export function formatMoneyMx(n: number): string {
  return n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
}
