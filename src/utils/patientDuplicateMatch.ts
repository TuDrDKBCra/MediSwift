import type { Patient } from '../types';
import { isInUrgenciasQueue } from '../constants/patientStatus';
import { isAnulado } from './auditLog';
import { normalizePersonName } from './acheSwiftAdapter';

export type DuplicateMatchKind =
  | 'name_dob'
  | 'name_exact'
  | 'name_tokens'
  | 'name_partial'
  | 'folio'
  | 'poliza'
  | 'siniestro'
  | 'curp';

export type DuplicateSeverity = 'duplicate' | 'probable' | 'possible';

export interface DuplicateCandidate {
  patient: Patient;
  kind: DuplicateMatchKind;
  severity: DuplicateSeverity;
  score: number;
  reasons: string[];
}

export interface AdmissionMatchQuery {
  nombre?: string;
  fechaNacimiento?: string;
  poliza?: string;
  siniestro?: string;
  curp?: string;
}

const NAME_MIN_CHARS = 3;
const ID_MIN_CHARS = 4;
const DOC_MIN_CHARS = 4;

function compact(value?: string): string {
  return normalizePersonName(value).replace(/\s+/g, '');
}

function nameTokens(nombre?: string): string[] {
  return normalizePersonName(nombre)
    .split(' ')
    .filter((t) => t.length >= 2);
}

function dobKey(value?: string | null): string {
  return String(value || '').trim().slice(0, 10);
}

function exactTokensMatch(queryTokens: string[], patientTokens: string[]): boolean {
  if (queryTokens.length === 0 || patientTokens.length === 0) return false;
  if (queryTokens.length !== patientTokens.length) return false;
  return queryTokens.every((qt) => patientTokens.some((pt) => pt === qt));
}

function partialTokensSubset(queryTokens: string[], patientTokens: string[]): boolean {
  if (queryTokens.length === 0 || patientTokens.length === 0) return false;
  return queryTokens.every((qt) => patientTokens.some((pt) => pt.startsWith(qt) || qt.startsWith(pt)));
}

function kindSeverity(kind: DuplicateMatchKind): DuplicateSeverity {
  if (kind === 'name_dob' || kind === 'folio') return 'duplicate';
  if (kind === 'name_exact' || kind === 'name_tokens' || kind === 'poliza' || kind === 'siniestro') {
    return 'probable';
  }
  return 'possible';
}

/**
 * Busca expedientes existentes que coincidan con lo que se está capturando en recepción.
 * Prioridad: nombre + fecha de nacimiento → folio → nombre exacto → tokens → póliza/siniestro.
 */
export function findAdmissionDuplicates(
  patients: Patient[],
  query: AdmissionMatchQuery,
  opts?: { limit?: number },
): DuplicateCandidate[] {
  const limit = opts?.limit ?? 8;
  const qName = normalizePersonName(query.nombre);
  const qCompact = compact(query.nombre);
  const qTokens = nameTokens(query.nombre);
  const qDob = dobKey(query.fechaNacimiento);
  const qPoliza = compact(query.poliza);
  const qSiniestro = compact(query.siniestro);
  const qCurp = compact(query.curp).slice(0, 18);
  const qLooksLikeFolio = /mc-|\d{6,}/i.test(query.nombre || '');

  const ranked: DuplicateCandidate[] = [];

  for (const patient of patients) {
    if (!patient?.id) continue;
    const pName = normalizePersonName(patient.nombre);
    const pTokens = nameTokens(patient.nombre);
    const pDob = dobKey(patient.fechaNacimiento);
    const pId = String(patient.id).toLowerCase();
    const pFolio = `${patient.folioPrefijo || ''}${patient.folioNumero || ''}`.toLowerCase();
    const pCurp = compact(patient.curp).slice(0, 18);
    const reasons: string[] = [];
    let kind: DuplicateMatchKind | null = null;
    let score = 0;

    const exactName = qName.length >= NAME_MIN_CHARS && pName === qName;
    const sameDob = Boolean(qDob && pDob && qDob === pDob);

    const sameCurp = Boolean(qCurp && pCurp && qCurp === pCurp && qCurp.length >= 10);
    if (sameCurp) {
      kind = 'curp';
      score += 150;
      reasons.push('CURP idéntica');
    } else if (exactName && sameDob) {
      kind = 'name_dob';
      score = 100;
      reasons.push('Mismo nombre y fecha de nacimiento');
    } else if (
      qLooksLikeFolio &&
      qCompact.length >= ID_MIN_CHARS &&
      (pId.includes(qCompact) || pFolio.includes(qCompact))
    ) {
      kind = 'folio';
      score = pId === qCompact || pId === normalizePersonName(query.nombre) ? 98 : 90;
      reasons.push(`Folio ${patient.id}`);
    } else if (exactName) {
      kind = 'name_exact';
      score = 86;
      reasons.push('Mismo nombre');
      if (sameDob) {
        kind = 'name_dob';
        score = 100;
        reasons.push('Misma fecha de nacimiento');
      } else if (qDob && pDob && qDob !== pDob) {
        score -= 8;
        reasons.push('Fecha de nacimiento distinta');
      }
    } else if (qTokens.length >= 2 && exactTokensMatch(qTokens, pTokens)) {
      // Todos los tokens coinciden exactamente (mismo número de nombres y apellidos, ej. orden invertido)
      kind = 'name_tokens';
      score = 76 + Math.min(10, qTokens.length * 2);
      reasons.push('Apellidos y nombres coinciden exactamente');
      if (sameDob) {
        kind = 'name_dob';
        score = 98;
        reasons.push('Misma fecha de nacimiento');
      }
    } else if (qTokens.length >= 2 && partialTokensSubset(qTokens, pTokens)) {
      // Subconjunto de tokens (ej. un paciente con 1 apellido frente a otro con 2 apellidos)
      // NOM-024: NO tratar como duplicado probable; son personas distintas (homónimos con diferente filiación).
      kind = 'name_partial';
      score = 48 + Math.min(6, qTokens.length * 2);
      reasons.push('Coincidencia parcial (estructura de apellidos distinta)');
      if (sameDob && sameCurp) {
        kind = 'name_dob';
        score = 95;
        reasons.push('Misma CURP y fecha de nacimiento');
      }
    } else if (qCompact.length >= 5 && pName.includes(qName)) {
      kind = 'name_partial';
      score = 58 + Math.min(12, qName.length);
      reasons.push('Nombre similar');
      if (sameDob) {
        score += 18;
        reasons.push('Misma fecha de nacimiento');
      }
    } else if (qTokens.length === 1 && qTokens[0].length >= 4) {
      const token = qTokens[0];
      const tokenHit = pTokens.some((pt) => pt.startsWith(token));
      if (tokenHit) {
        kind = 'name_partial';
        score = 48 + Math.min(10, token.length);
        reasons.push('Coincide un apellido o nombre');
        if (sameDob) {
          score += 20;
          reasons.push('Misma fecha de nacimiento');
        }
      }
    }

    if (qPoliza.length >= DOC_MIN_CHARS && compact(patient.poliza) === qPoliza) {
      if (!kind || score < 80) {
        kind = 'poliza';
        score = Math.max(score, 82);
      }
      reasons.push('Misma póliza');
      score += 6;
    }
    if (qSiniestro.length >= DOC_MIN_CHARS && compact(patient.siniestro) === qSiniestro) {
      if (!kind || score < 80) {
        kind = 'siniestro';
        score = Math.max(score, 82);
      }
      reasons.push('Mismo siniestro');
      score += 6;
    }

    if (!kind) continue;

    if (isAnulado(patient)) {
      score -= 18;
      reasons.push('Expediente anulado');
    } else if (isInUrgenciasQueue(patient)) {
      score += 6;
      reasons.push('Ya en atención');
    } else if (patient.estado === 'Alta') {
      reasons.push('Egresado — se puede reingresar con el mismo folio');
    }

    ranked.push({
      patient,
      kind,
      severity: kindSeverity(kind),
      score,
      reasons: Array.from(new Set(reasons)),
    });
  }

  ranked.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (a.patient.nombre || '').localeCompare(b.patient.nombre || '', 'es');
  });

  const seen = new Set<string>();
  const unique: DuplicateCandidate[] = [];
  for (const item of ranked) {
    if (seen.has(item.patient.id)) continue;
    seen.add(item.patient.id);
    unique.push(item);
    if (unique.length >= limit) break;
  }
  return unique;
}

export function hasBlockingDuplicate(matches: DuplicateCandidate[]): boolean {
  return matches.some((m) => m.severity === 'duplicate' && !isAnulado(m.patient));
}

export function hasProbableDuplicate(matches: DuplicateCandidate[]): boolean {
  return matches.some((m) => m.severity === 'probable' && !isAnulado(m.patient));
}
