import type { ClinicalNoteRecord } from '../types/clinicalNote';

export const CLINICAL_NOTE_GRACE_MS = 30 * 60 * 1000;

export type ClinicalNoteGraceReason =
  | 'draft'
  | 'within_grace'
  | 'grace_expired'
  | 'admin_override';

export interface ClinicalNoteGraceEvaluation {
  canEdit: boolean;
  canSoftDelete: boolean;
  canAppendAddendum: boolean;
  withinGrace: boolean;
  graceReferenceMs: number | null;
  remainingMs: number | null;
  reason: ClinicalNoteGraceReason;
}

/**
 * Extrae milisegundos desde Timestamp de Firestore, Date, número o cadena ISO.
 */
export function extractServerOrIsoMs(val: unknown): number {
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number' && Number.isFinite(val)) {
    return val > 0 ? val : 0;
  }
  if (val instanceof Date) {
    const ms = val.getTime();
    return Number.isFinite(ms) ? ms : 0;
  }
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if (typeof obj.toMillis === 'function') {
      const ms = (obj.toMillis as () => number)();
      return Number.isFinite(ms) ? ms : 0;
    }
    const sec =
      typeof obj.seconds === 'number'
        ? obj.seconds
        : typeof obj._seconds === 'number'
          ? obj._seconds
          : null;
    if (sec !== null && Number.isFinite(sec)) {
      const ns =
        typeof obj.nanoseconds === 'number'
          ? obj.nanoseconds
          : typeof obj._nanoseconds === 'number'
            ? obj._nanoseconds
            : 0;
      return sec * 1000 + Math.floor((ns || 0) / 1e6);
    }
  }
  if (typeof val === 'string') {
    const ms = Date.parse(val);
    return Number.isFinite(ms) ? ms : 0;
  }
  return 0;
}

/**
 * Evalúa si una nota clínica está dentro de su plazo de gracia de 30 minutos
 * medido estrictamente desde la firma (`signedAtServer` / `closedAt`), nunca desde `createdAt`.
 */
export function evaluateClinicalNoteGrace(
  note: Partial<ClinicalNoteRecord>,
  nowMs = Date.now(),
  opts?: { isAdmin?: boolean },
): ClinicalNoteGraceEvaluation {
  const isClosed = note.status === 'cerrada' || Boolean(note.isLocked);
  if (!isClosed) {
    return {
      canEdit: true,
      canSoftDelete: true,
      canAppendAddendum: false,
      withinGrace: true,
      graceReferenceMs: null,
      remainingMs: null,
      reason: 'draft',
    };
  }

  const signedMs =
    extractServerOrIsoMs(note.signedAtServer) || extractServerOrIsoMs(note.closedAt);
  const elapsedMs = signedMs > 0 ? nowMs - signedMs : CLINICAL_NOTE_GRACE_MS + 1;
  const withinGrace = signedMs > 0 && elapsedMs >= 0 && elapsedMs < CLINICAL_NOTE_GRACE_MS;
  const remainingMs = withinGrace ? Math.max(0, CLINICAL_NOTE_GRACE_MS - elapsedMs) : 0;
  const isAdmin = opts?.isAdmin === true;

  return {
    canEdit: withinGrace || isAdmin,
    canSoftDelete: withinGrace || isAdmin,
    canAppendAddendum: true,
    withinGrace,
    graceReferenceMs: signedMs > 0 ? signedMs : null,
    remainingMs,
    reason: withinGrace ? 'within_grace' : isAdmin ? 'admin_override' : 'grace_expired',
  };
}
