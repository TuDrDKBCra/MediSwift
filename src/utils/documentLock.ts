/** Ventana de gracia para editar/borrar un documento clínico (luego queda bloqueado). */
export const DOCUMENT_GRACE_MS = 30 * 60 * 1000;

export type DocumentLockState = 'grace' | 'locked';

export function documentCreatedMs(iso?: string): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? t : 0;
}

export function documentLockState(createdAt?: string, now = Date.now()): DocumentLockState {
  const t = documentCreatedMs(createdAt);
  if (!t) return 'grace'; // documento nuevo / sin fecha → editable
  return now - t < DOCUMENT_GRACE_MS ? 'grace' : 'locked';
}

export function documentGraceRemainingMs(createdAt?: string, now = Date.now()): number {
  const t = documentCreatedMs(createdAt);
  if (!t) return 0;
  return Math.max(0, t + DOCUMENT_GRACE_MS - now);
}

export function formatGraceRemaining(createdAt?: string, now = Date.now()): string {
  if (!documentCreatedMs(createdAt)) return 'Editable · documento nuevo';
  const ms = documentGraceRemainingMs(createdAt, now);
  if (ms <= 0) return 'Bloqueado';
  const min = Math.ceil(ms / 60_000);
  return min === 1 ? '1 minuto para editar' : `${min} minutos para editar`;
}

export function canEditDocument(createdAt?: string, isAdmin = false, now = Date.now()): boolean {
  if (isAdmin) return true;
  return documentLockState(createdAt, now) === 'grace';
}

export function canDeleteDocument(createdAt?: string, isAdmin = false, now = Date.now()): boolean {
  return canEditDocument(createdAt, isAdmin, now);
}

/** Borrado físico prohibido por NOM-004: solo se permite borrado lógico (soft delete) con bitácora. */
export function canHardDeleteDocument(_isAdmin: boolean): boolean {
  return false;
}
