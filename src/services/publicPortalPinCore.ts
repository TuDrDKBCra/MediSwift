import crypto from 'node:crypto';

export const PORTAL_MAX_PIN_ATTEMPTS = 5;
export const PORTAL_LOCKOUT_WINDOW_MS = 15 * 60 * 1000;

export type PublicPortalPinErrorCode =
  | 'invalid-argument'
  | 'permission-denied'
  | 'resource-exhausted';

export class PublicPortalPinError extends Error {
  public readonly code: PublicPortalPinErrorCode;

  constructor(code: PublicPortalPinErrorCode, message: string) {
    super(message);
    this.name = 'PublicPortalPinError';
    this.code = code;
  }
}

export interface PortalPinAttemptState {
  attempts: number;
  windowStartMs: number;
  lockedUntilMs?: number | null;
}

export interface PortalPublicResultItem {
  id: string;
  type: 'laboratorio' | 'imagenologia';
  studies: string[];
  completedAt: string | null;
  resultsText: string | null;
  resultAttachments: Array<{ name: string; url: string }>;
}

export interface PortalPublicLookupResponse {
  patient: {
    id: string;
    nombre: string;
    folioPrefijo: string;
    folioNumero: string;
  };
  results: PortalPublicResultItem[];
}

export interface PublicPortalPinDeps {
  getAttemptState: (institutionId: string, attemptKey: string) => Promise<PortalPinAttemptState | null>;
  saveAttemptState: (
    institutionId: string,
    attemptKey: string,
    state: PortalPinAttemptState,
  ) => Promise<void>;
  clearAttemptState: (institutionId: string, attemptKey: string) => Promise<void>;
  readPatient: (institutionId: string, patientId: string) => Promise<Record<string, unknown> | null>;
  listCompletedAuxiliaryRequests: (
    institutionId: string,
    patientId: string,
  ) => Promise<Array<Record<string, unknown>>>;
}

function timingSafeEqualsPin(inputPin: string, expectedPin: string): boolean {
  const a = Buffer.from(inputPin, 'utf8');
  const b = Buffer.from(expectedPin, 'utf8');
  if (a.length !== b.length || a.length === 0) {
    // Ejecuta comparación ficticia de longitud constante antes de rechazar
    crypto.timingSafeEqual(Buffer.alloc(16), Buffer.alloc(16));
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

export function buildPortalAttemptKey(institutionId: string, patientId: string): string {
  return crypto
    .createHash('sha256')
    .update(`${institutionId.trim().toLowerCase()}:${patientId.trim()}`)
    .digest('hex')
    .slice(0, 40);
}

export function isSafeFirestoreSegment(value: string, maxLength = 128): boolean {
  if (!value || value.length > maxLength) return false;
  if (value === '.' || value === '..') return false;
  if (value.includes('/') || value.includes('\\')) return false;
  if (/^__.*__$/.test(value)) return false;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return false;
  }
  return true;
}

export async function handlePublicPortalPinLookup(
  deps: PublicPortalPinDeps,
  input: { institutionId?: unknown; patientId?: unknown; pin?: unknown },
  nowMs = Date.now(),
): Promise<PortalPublicLookupResponse> {
  const institutionId = String(input.institutionId || '').trim().toLowerCase();
  const patientId = String(input.patientId || '').trim();
  const pin = String(input.pin || '').trim();

  if (
    !isSafeFirestoreSegment(institutionId, 128) ||
    !isSafeFirestoreSegment(patientId, 128) ||
    !pin ||
    pin.length > 12
  ) {
    throw new PublicPortalPinError(
      'invalid-argument',
      'Datos incompletos para consultar resultados.',
    );
  }

  const attemptKey = buildPortalAttemptKey(institutionId, patientId);
  const currentAttempt = await deps.getAttemptState(institutionId, attemptKey);

  if (currentAttempt?.lockedUntilMs && nowMs < currentAttempt.lockedUntilMs) {
    throw new PublicPortalPinError(
      'resource-exhausted',
      'Demasiados intentos fallidos. Intenta de nuevo en unos minutos.',
    );
  }

  const windowActive = Boolean(
    currentAttempt && nowMs - currentAttempt.windowStartMs < PORTAL_LOCKOUT_WINDOW_MS,
  );
  const windowStart = windowActive && currentAttempt ? currentAttempt.windowStartMs : nowMs;
  const attemptsInWindow = windowActive && currentAttempt ? currentAttempt.attempts : 0;

  if (attemptsInWindow >= PORTAL_MAX_PIN_ATTEMPTS) {
    await deps.saveAttemptState(institutionId, attemptKey, {
      attempts: attemptsInWindow,
      windowStartMs: windowStart,
      lockedUntilMs: windowStart + PORTAL_LOCKOUT_WINDOW_MS,
    });
    throw new PublicPortalPinError(
      'resource-exhausted',
      'Demasiados intentos fallidos. Intenta de nuevo en unos minutos.',
    );
  }

  const recordFailedAttempt = async () => {
    const nextAttempts = attemptsInWindow + 1;
    await deps.saveAttemptState(institutionId, attemptKey, {
      attempts: nextAttempts,
      windowStartMs: windowStart,
      lockedUntilMs:
        nextAttempts >= PORTAL_MAX_PIN_ATTEMPTS ? windowStart + PORTAL_LOCKOUT_WINDOW_MS : null,
    });
  };

  const patient = await deps.readPatient(institutionId, patientId);
  if (!patient) {
    await recordFailedAttempt();
    throw new PublicPortalPinError(
      'permission-denied',
      'Código de acceso incorrecto o portal no habilitado.',
    );
  }

  const asegNorm = String(patient.aseguradora || '').trim().toLowerCase();
  const isAllowedAseg =
    !asegNorm ||
    asegNorm === 'consultas privadas' ||
    asegNorm === 'consulta privada' ||
    asegNorm === 'consulta_privada' ||
    asegNorm === 'particular';

  if (!isAllowedAseg && !patient.portalAccessEnabled) {
    await recordFailedAttempt();
    throw new PublicPortalPinError(
      'permission-denied',
      'Código de acceso incorrecto o portal no habilitado.',
    );
  }

  const folioNumero = String(patient.folioNumero || '');
  const fallbackPin = (folioNumero || patientId).slice(-4);
  const expectedPin = String(patient.portalPin || fallbackPin).trim();

  if (!timingSafeEqualsPin(pin, expectedPin)) {
    await recordFailedAttempt();
    throw new PublicPortalPinError(
      'permission-denied',
      'Código de acceso incorrecto o portal no habilitado.',
    );
  }

  await deps.clearAttemptState(institutionId, attemptKey).catch(() => {});

  const rawRequests = await deps.listCompletedAuxiliaryRequests(institutionId, patientId);
  const results: PortalPublicResultItem[] = rawRequests
    .filter((req) => req.status === 'completado')
    .map((req) => ({
      id: String(req.id || ''),
      type: req.type === 'imagenologia' ? 'imagenologia' : 'laboratorio',
      studies: Array.isArray(req.studies) ? req.studies.map((s) => String(s)) : [],
      completedAt: typeof req.completedAt === 'string' ? req.completedAt : null,
      resultsText: typeof req.resultsText === 'string' ? req.resultsText : null,
      resultAttachments: Array.isArray(req.resultAttachments)
        ? req.resultAttachments
            .filter((att) => att && typeof att === 'object')
            .map((att) => {
              const item = att as Record<string, unknown>;
              return {
                name: String(item.name || 'Resultado'),
                url: String(item.url || ''),
              };
            })
            .filter((att) => Boolean(att.url))
        : [],
    }));

  return {
    patient: {
      id: String(patient.id || patientId),
      nombre: String(patient.nombre || 'Paciente'),
      folioPrefijo: String(patient.folioPrefijo || 'MDC'),
      folioNumero: folioNumero || patientId,
    },
    results,
  };
}
