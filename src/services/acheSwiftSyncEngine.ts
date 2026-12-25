export type SyncOpType = 'upsert_patient' | 'trash_patient' | 'restore_patient' | 'purge_patient';

export type SyncOpStatus = 'pending' | 'processing' | 'delivered' | 'retrying' | 'dead_letter';

export type SyncErrorKind = 'transient' | 'permanent';

export interface SyncOutboxRecord {
  id: string;
  institutionId: string;
  patientId: string;
  idempotencyKey: string;
  opType: SyncOpType;
  rev: number;
  status: SyncOpStatus;
  attempts: number;
  maxAttempts: number;
  createdAtMs: number;
  createdByUid: string;
  updatedAtMs: number;
  nextRetryAtMs?: number | null;
  deliveredAtMs?: number | null;
  deadLetteredAtMs?: number | null;
  deliveryOutcome?: 'written' | 'skipped_stale_rev' | null;
  lastErrorCode?: string | null;
  lastErrorKind?: SyncErrorKind | null;
  lastErrorMessage?: string | null;
  actorNombre?: string | null;
  motivo?: string | null;
  purgado?: boolean;
}

export interface SyncDeadLetterRecord {
  id: string;
  institutionId: string;
  patientId: string;
  idempotencyKey: string;
  opType: SyncOpType;
  rev: number;
  attempts: number;
  errorCode: string;
  errorKind: SyncErrorKind;
  errorMessage: string;
  failedAtMs: number;
  createdByUid: string;
}

export interface SyncMetricsSummary {
  institutionId: string;
  pendingCount: number;
  retryingCount: number;
  deadLetterCount: number;
  deliveredCount: number;
  skippedStaleCount: number;
  lastEventAtMs: number | null;
  lastDeliveredAtMs: number | null;
  lastErrorAtMs: number | null;
  lastErrorCode: string | null;
  updatedAtMs: number;
}

export interface SyncUiStatus {
  status: 'synced' | 'pending' | 'error';
  pendingCount: number;
  retryingCount: number;
  deadLetterCount: number;
  deliveredCount: number;
  lastDeliveredAtMs: number | null;
  lastErrorCode: string | null;
}

export interface SyncWorkerDeps {
  readSourcePatient: (
    institutionId: string,
    patientId: string,
  ) => Promise<Record<string, unknown> | null>;
  readDestinationPatient: (
    institutionId: string,
    patientId: string,
  ) => Promise<Record<string, unknown> | null>;
  writeDestinationPatient: (
    institutionId: string,
    patientId: string,
    payload: Record<string, unknown>,
  ) => Promise<void>;
  updateOutboxOp: (
    institutionId: string,
    opId: string,
    patch: Partial<SyncOutboxRecord>,
  ) => Promise<void>;
  writeDeadLetter: (
    institutionId: string,
    opId: string,
    record: SyncDeadLetterRecord,
  ) => Promise<void>;
  deleteDeadLetter: (institutionId: string, opId: string) => Promise<void>;
  refreshMetrics: (
    institutionId: string,
    delta: {
      delivered?: boolean;
      skippedStale?: boolean;
      errorCode?: string | null;
      nowMs: number;
    },
  ) => Promise<void>;
}

export interface SyncProcessResult {
  opId: string;
  institutionId: string;
  patientId: string;
  outcome:
    | 'delivered'
    | 'skipped_stale_rev'
    | 'already_delivered'
    | 'retrying'
    | 'dead_letter';
  wroteDestination: boolean;
  attempts: number;
  nextRetryAtMs?: number | null;
  errorCode?: string | null;
  errorKind?: SyncErrorKind | null;
}

export const DEFAULT_MAX_SYNC_ATTEMPTS = 5;
export const DEFAULT_RETRY_BASE_MS = 2_000;
export const DEFAULT_RETRY_MAX_MS = 300_000;

export function normalizeSyncInstitutionId(raw: unknown): string {
  return String(raw || '')
    .trim()
    .toLowerCase();
}

export function buildSyncOpId(patientId: string, rev: number, opType: SyncOpType): string {
  const safePid = String(patientId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeRev = Math.max(1, Math.floor(Number(rev) || 1));
  return `${safePid}__${safeRev}__${opType}`;
}

export function buildIdempotencyKey(
  institutionId: string,
  patientId: string,
  rev: number,
  opType: SyncOpType,
): string {
  const inst = normalizeSyncInstitutionId(institutionId);
  const pid = String(patientId || '').trim();
  const safeRev = Math.max(1, Math.floor(Number(rev) || 1));
  return `${inst}:${pid}:${safeRev}:${opType}`;
}

const TRANSIENT_CODES = new Set([
  'unavailable',
  'deadline-exceeded',
  'aborted',
  'resource-exhausted',
  'internal',
  'unknown',
  'cancelled',
  'network',
  'offline',
  'timeout',
  'etimedout',
  'econnreset',
  'econnrefused',
  'enotfound',
  '429',
  '500',
  '502',
  '503',
  '504',
]);

const PERMANENT_CODES = new Set([
  'permission-denied',
  'invalid-argument',
  'failed-precondition',
  'not-found',
  'unauthenticated',
  'already-exists',
  'patient_not_found',
  'cross_tenant_mismatch',
  'identity_mismatch',
  '400',
  '401',
  '403',
  '404',
]);

export function classifySyncError(err: unknown): {
  kind: SyncErrorKind;
  code: string;
  message: string;
} {
  const rawObj = err && typeof err === 'object' ? (err as Record<string, unknown>) : {};
  const rawCode = String(rawObj.code || rawObj.status || '')
    .trim()
    .toLowerCase();
  const rawMsg =
    err instanceof Error
      ? err.message
      : typeof rawObj.message === 'string'
        ? rawObj.message
        : String(err || 'UNKNOWN_SYNC_ERROR');

  if (rawCode && PERMANENT_CODES.has(rawCode)) {
    return {
      kind: 'permanent',
      code: rawCode.toUpperCase(),
      message: rawMsg.slice(0, 180),
    };
  }
  if (rawCode && TRANSIENT_CODES.has(rawCode)) {
    return {
      kind: 'transient',
      code: rawCode.toUpperCase(),
      message: rawMsg.slice(0, 180),
    };
  }

  const msgLower = rawMsg.toLowerCase();
  if (
    msgLower.includes('patient_not_found') ||
    msgLower.includes('cross_tenant_mismatch') ||
    msgLower.includes('identity_mismatch') ||
    msgLower.includes('permission') ||
    msgLower.includes('invalid-argument')
  ) {
    return {
      kind: 'permanent',
      code: rawCode ? rawCode.toUpperCase() : 'PERMANENT_SYNC_ERROR',
      message: rawMsg.slice(0, 180),
    };
  }

  if (
    msgLower.includes('network') ||
    msgLower.includes('timeout') ||
    msgLower.includes('unavailable') ||
    msgLower.includes('offline') ||
    msgLower.includes('econn') ||
    msgLower.includes('503') ||
    msgLower.includes('429')
  ) {
    return {
      kind: 'transient',
      code: rawCode ? rawCode.toUpperCase() : 'TRANSIENT_NETWORK_ERROR',
      message: rawMsg.slice(0, 180),
    };
  }

  return {
    kind: rawObj.permanent === true ? 'permanent' : 'transient',
    code: rawCode ? rawCode.toUpperCase() : 'SYNC_DELIVERY_ERROR',
    message: rawMsg.slice(0, 180),
  };
}

export function computeBackoffMs(
  attempts: number,
  baseMs = DEFAULT_RETRY_BASE_MS,
  maxMs = DEFAULT_RETRY_MAX_MS,
): number {
  const safeAttempts = Math.max(1, Math.floor(Number(attempts) || 1));
  const exp = baseMs * Math.pow(2, safeAttempts - 1);
  return Math.min(maxMs, Math.max(baseMs, Math.round(exp)));
}

function normalizeNameTokens(rawName: unknown): string[] {
  const clean = String(rawName || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim();
  if (!clean) return [];
  return clean.split(/\s+/).filter((t) => t.length >= 2);
}

function extractPatientIdentity(docData: Record<string, unknown>) {
  const nested =
    docData.data && typeof docData.data === 'object'
      ? (docData.data as Record<string, unknown>)
      : {};
  const rawName =
    docData.nombre ||
    [nested.nombres, nested.apellido_paterno, nested.apellido_materno]
      .filter(Boolean)
      .join(' ') ||
    '';
  const rawDob =
    docData.fechaNacimiento ||
    docData.fnac ||
    nested.fnac ||
    nested.fechaNacimiento ||
    '';
  const dob = String(rawDob || '').trim().slice(0, 10);
  const curp = String(docData.curp || nested.curp || '')
    .trim()
    .toUpperCase();
  return {
    id: String(docData.id || '').trim(),
    nameTokens: normalizeNameTokens(rawName),
    dob,
    curp,
  };
}

export function arePatientIdentitiesSafeForSync(
  source: Record<string, unknown>,
  target: Record<string, unknown>,
): boolean {
  const a = extractPatientIdentity(source);
  const b = extractPatientIdentity(target);

  if (a.id && b.id && a.id !== b.id) {
    return false;
  }
  if (a.curp && b.curp && a.curp !== b.curp) {
    return false;
  }
  if (a.dob && b.dob && a.dob !== b.dob) {
    return false;
  }

  const curpMatched = Boolean(a.curp && b.curp && a.curp === b.curp);
  const dobMatched = Boolean(a.dob && b.dob && a.dob === b.dob);

  if (a.nameTokens.length > 0 && b.nameTokens.length > 0) {
    const bSet = new Set(b.nameTokens);
    const shared = a.nameTokens.filter((t) => bSet.has(t));
    if (shared.length === 0 && !curpMatched && !dobMatched) {
      return false;
    }
  }

  return true;
}

export function mergeBitacoraAppendOnly(targetLog: unknown, sourceLog: unknown): Array<Record<string, unknown>> {
  const targetArr = Array.isArray(targetLog) ? (targetLog as Array<Record<string, unknown>>) : [];
  const sourceArr = Array.isArray(sourceLog) ? (sourceLog as Array<Record<string, unknown>>) : [];
  const merged = [...targetArr];
  const seen = new Set(
    targetArr.map((entry) =>
      entry && typeof entry === 'object'
        ? String(entry.id || `${entry.at || ''}|${entry.action || ''}|${entry.actorUid || ''}|${entry.detalle || ''}`)
        : String(entry),
    ),
  );
  for (const entry of sourceArr) {
    if (!entry || typeof entry !== 'object') continue;
    const sig = String(
      entry.id || `${entry.at || ''}|${entry.action || ''}|${entry.actorUid || ''}|${entry.detalle || ''}`,
    );
    if (!seen.has(sig)) {
      seen.add(sig);
      merged.push(entry);
    }
  }
  return merged;
}

function numericRev(docData: Record<string, unknown> | null | undefined): number {
  if (!docData || typeof docData !== 'object') return 0;
  const r = Number(docData.rev ?? docData.revision ?? 0);
  return Number.isFinite(r) ? r : 0;
}

export function buildDestinationSyncPayload(args: {
  op: SyncOutboxRecord;
  sourcePatient: Record<string, unknown>;
  targetPatient: Record<string, unknown> | null;
  nowMs: number;
}): Record<string, unknown> {
  const { op, sourcePatient, targetPatient, nowMs } = args;
  const instId = normalizeSyncInstitutionId(op.institutionId);
  const nowIso = new Date(nowMs).toISOString();
  const mergedBitacora = mergeBitacoraAppendOnly(targetPatient?.bitacora, sourcePatient.bitacora);

  if (op.opType === 'trash_patient' || op.opType === 'purge_patient') {
    const isPurged = op.opType === 'purge_patient' || Boolean(op.purgado) || Boolean(sourcePatient.purgado);
    return {
      ...(targetPatient || {}),
      ...sourcePatient,
      id: op.patientId,
      folio: sourcePatient.folio || op.patientId,
      institutionId: instId,
      clinicId: instId,
      anulado: true,
      papelera: true,
      deleted: true,
      purgado: isPurged,
      anuladoAt: sourcePatient.anuladoAt || nowIso,
      deletedAt: sourcePatient.deletedAt || nowIso,
      purgedAt: isPurged ? (sourcePatient.purgedAt || nowIso) : null,
      anuladoPor: op.actorNombre || sourcePatient.anuladoPor || '',
      anuladoMotivo: op.motivo || sourcePatient.anuladoMotivo || 'Anulación sincronizada',
      deletedReason: op.motivo || sourcePatient.deletedReason || 'Anulación sincronizada',
      bitacora: mergedBitacora,
      rev: op.rev,
      lastModifiedAt: nowIso,
      syncedFrom: 'medi-swift-worker',
      syncIdempotencyKey: op.idempotencyKey,
    };
  }

  if (op.opType === 'restore_patient') {
    const restored: Record<string, unknown> = {
      ...(targetPatient || {}),
      ...sourcePatient,
      id: op.patientId,
      folio: sourcePatient.folio || op.patientId,
      institutionId: instId,
      clinicId: instId,
      anulado: false,
      papelera: false,
      deleted: false,
      purgado: false,
      anuladoAt: null,
      deletedAt: null,
      purgedAt: null,
      anuladoPor: null,
      anuladoMotivo: null,
      deletedReason: null,
      bitacora: mergedBitacora,
      rev: op.rev,
      lastModifiedAt: nowIso,
      syncedFrom: 'medi-swift-worker',
      syncIdempotencyKey: op.idempotencyKey,
    };
    return restored;
  }

  const isPurged = Boolean(sourcePatient.purgado);
  const isAnulado = isPurged || Boolean(sourcePatient.anulado || sourcePatient.papelera || sourcePatient.deleted);

  return {
    ...(targetPatient || {}),
    ...sourcePatient,
    id: op.patientId,
    folio: sourcePatient.folio || op.patientId,
    institutionId: instId,
    clinicId: instId,
    anulado: isAnulado,
    papelera: isAnulado,
    deleted: isAnulado,
    purgado: isPurged,
    ...(isAnulado
      ? {}
      : {
          anuladoAt: null,
          anuladoMotivo: null,
          deletedAt: null,
          purgedAt: null,
        }),
    bitacora: mergedBitacora,
    rev: Math.max(op.rev, numericRev(sourcePatient)),
    lastModifiedAt: nowIso,
    syncedFrom: 'medi-swift-worker',
    syncIdempotencyKey: op.idempotencyKey,
  };
}

/**
 * Procesa una operación de outbox de forma idempotente, con validación de tenant,
 * control de revisiones fuera de orden, clasificación de errores y DLQ.
 */
export async function processSyncOutboxOperation(
  deps: SyncWorkerDeps,
  op: SyncOutboxRecord,
  nowMs = Date.now(),
): Promise<SyncProcessResult> {
  const instId = normalizeSyncInstitutionId(op.institutionId);

  if (op.status === 'delivered') {
    return {
      opId: op.id,
      institutionId: instId,
      patientId: op.patientId,
      outcome: 'already_delivered',
      wroteDestination: false,
      attempts: op.attempts,
    };
  }

  const nextAttempts = (Number(op.attempts) || 0) + 1;
  const maxAttempts = Math.max(1, Number(op.maxAttempts) || DEFAULT_MAX_SYNC_ATTEMPTS);

  await deps.updateOutboxOp(instId, op.id, {
    status: 'processing',
    attempts: nextAttempts,
    updatedAtMs: nowMs,
  });

  const failOp = async (
    err: unknown,
    forcedKind?: SyncErrorKind,
    forcedCode?: string,
  ): Promise<SyncProcessResult> => {
    const classified = classifySyncError(err);
    const kind = forcedKind || classified.kind;
    const code = forcedCode || classified.code;
    const message = classified.message;

    if (kind === 'transient' && nextAttempts < maxAttempts) {
      const nextRetryAtMs = nowMs + computeBackoffMs(nextAttempts);
      await deps.updateOutboxOp(instId, op.id, {
        status: 'retrying',
        attempts: nextAttempts,
        nextRetryAtMs,
        lastErrorCode: code,
        lastErrorKind: 'transient',
        lastErrorMessage: message,
        updatedAtMs: nowMs,
      });
      await deps.refreshMetrics(instId, { errorCode: code, nowMs });
      return {
        opId: op.id,
        institutionId: instId,
        patientId: op.patientId,
        outcome: 'retrying',
        wroteDestination: false,
        attempts: nextAttempts,
        nextRetryAtMs,
        errorCode: code,
        errorKind: 'transient',
      };
    }

    await deps.updateOutboxOp(instId, op.id, {
      status: 'dead_letter',
      attempts: nextAttempts,
      deadLetteredAtMs: nowMs,
      nextRetryAtMs: null,
      lastErrorCode: code,
      lastErrorKind: kind,
      lastErrorMessage: message,
      updatedAtMs: nowMs,
    });
    await deps.writeDeadLetter(instId, op.id, {
      id: op.id,
      institutionId: instId,
      patientId: op.patientId,
      idempotencyKey: op.idempotencyKey,
      opType: op.opType,
      rev: op.rev,
      attempts: nextAttempts,
      errorCode: code,
      errorKind: kind,
      errorMessage: message,
      failedAtMs: nowMs,
      createdByUid: op.createdByUid,
    });
    await deps.refreshMetrics(instId, { errorCode: code, nowMs });
    return {
      opId: op.id,
      institutionId: instId,
      patientId: op.patientId,
      outcome: 'dead_letter',
      wroteDestination: false,
      attempts: nextAttempts,
      errorCode: code,
      errorKind: kind,
    };
  };

  let sourcePatient: Record<string, unknown> | null;
  try {
    sourcePatient = await deps.readSourcePatient(instId, op.patientId);
  } catch (err) {
    return failOp(err);
  }

  if (!sourcePatient) {
    return failOp(
      new Error('PATIENT_NOT_FOUND: El expediente origen no existe en la institución.'),
      'permanent',
      'PATIENT_NOT_FOUND',
    );
  }

  const rawSourceTenant =
    sourcePatient.institutionId || sourcePatient.tenantId || sourcePatient.clinicId;
  if (rawSourceTenant && normalizeSyncInstitutionId(rawSourceTenant) !== instId) {
    return failOp(
      new Error('CROSS_TENANT_MISMATCH: El paciente pertenece a una clínica distinta al tenant autenticado.'),
      'permanent',
      'CROSS_TENANT_MISMATCH',
    );
  }

  let targetPatient: Record<string, unknown> | null;
  try {
    targetPatient = await deps.readDestinationPatient(instId, op.patientId);
  } catch (err) {
    return failOp(err);
  }

  if (targetPatient) {
    if (!arePatientIdentitiesSafeForSync(sourcePatient, targetPatient)) {
      return failOp(
        new Error('IDENTITY_MISMATCH: Colisión de identidad clínica entre origen y destino.'),
        'permanent',
        'IDENTITY_MISMATCH',
      );
    }

    const targetRev = numericRev(targetPatient);
    if (targetRev > op.rev) {
      await deps.updateOutboxOp(instId, op.id, {
        status: 'delivered',
        attempts: nextAttempts,
        deliveredAtMs: nowMs,
        deliveryOutcome: 'skipped_stale_rev',
        nextRetryAtMs: null,
        lastErrorCode: null,
        lastErrorKind: null,
        lastErrorMessage: null,
        updatedAtMs: nowMs,
      });
      await deps.deleteDeadLetter(instId, op.id).catch(() => {});
      await deps.refreshMetrics(instId, { delivered: true, skippedStale: true, nowMs });
      return {
        opId: op.id,
        institutionId: instId,
        patientId: op.patientId,
        outcome: 'skipped_stale_rev',
        wroteDestination: false,
        attempts: nextAttempts,
      };
    }
  }

  const payload = buildDestinationSyncPayload({
    op: { ...op, institutionId: instId },
    sourcePatient,
    targetPatient,
    nowMs,
  });

  try {
    await deps.writeDestinationPatient(instId, op.patientId, payload);
  } catch (err) {
    return failOp(err);
  }

  await deps.updateOutboxOp(instId, op.id, {
    status: 'delivered',
    attempts: nextAttempts,
    deliveredAtMs: nowMs,
    deliveryOutcome: 'written',
    nextRetryAtMs: null,
    deadLetteredAtMs: null,
    lastErrorCode: null,
    lastErrorKind: null,
    lastErrorMessage: null,
    updatedAtMs: nowMs,
  });
  await deps.deleteDeadLetter(instId, op.id).catch(() => {});
  await deps.refreshMetrics(instId, { delivered: true, nowMs });

  return {
    opId: op.id,
    institutionId: instId,
    patientId: op.patientId,
    outcome: 'delivered',
    wroteDestination: true,
    attempts: nextAttempts,
  };
}

export const STALE_PENDING_OUTBOX_MS = 90_000;

export function deriveSyncUiStatus(
  ops: SyncOutboxRecord[],
  metrics: SyncMetricsSummary | null = null,
  nowMs?: number,
): SyncUiStatus {
  let pendingCount = 0;
  let retryingCount = 0;
  let deadLetterCount = 0;
  let lastDeliveredAtMs = metrics?.lastDeliveredAtMs ?? null;
  let lastErrorCode = metrics?.lastErrorCode ?? null;
  const checkWallClockStale = typeof nowMs === 'number' && nowMs > 1_000_000_000_000;

  let opsDeliveredCount = 0;
  for (const op of ops) {
    if (op.status === 'pending' || op.status === 'processing') {
      const opTs = Number(op.updatedAtMs || op.createdAtMs || 0);
      const isStaleWallClock =
        checkWallClockStale && opTs > 1_000_000_000_000 && nowMs - opTs > STALE_PENDING_OUTBOX_MS;
      if (!isStaleWallClock) {
        pendingCount += 1;
      }
    } else if (op.status === 'retrying') {
      retryingCount += 1;
      if (op.lastErrorCode) lastErrorCode = op.lastErrorCode;
    } else if (op.status === 'dead_letter') {
      deadLetterCount += 1;
      if (op.lastErrorCode) lastErrorCode = op.lastErrorCode;
    } else if (op.status === 'delivered') {
      opsDeliveredCount += 1;
      if (op.deliveredAtMs && (!lastDeliveredAtMs || op.deliveredAtMs > lastDeliveredAtMs)) {
        lastDeliveredAtMs = op.deliveredAtMs;
      }
    }
  }

  const deliveredCount = metrics
    ? Math.max(metrics.deliveredCount || 0, opsDeliveredCount)
    : opsDeliveredCount;

  let status: SyncUiStatus['status'] = 'synced';
  if (deadLetterCount > 0 || retryingCount > 0) {
    status = 'error';
  } else if (pendingCount > 0) {
    status = 'pending';
  }

  return {
    status,
    pendingCount,
    retryingCount,
    deadLetterCount,
    deliveredCount,
    lastDeliveredAtMs,
    lastErrorCode,
  };
}
