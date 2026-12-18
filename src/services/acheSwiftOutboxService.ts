import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { tenantDatabaseBridge } from './tenantDatabaseBridge';
import {
  DEFAULT_MAX_SYNC_ATTEMPTS,
  buildIdempotencyKey,
  buildSyncOpId,
  normalizeSyncInstitutionId,
  type SyncOpType,
} from './acheSwiftSyncEngine';

export interface EnqueuePatientSyncParams {
  institutionId: string;
  patientId: string;
  rev: number;
  opType: SyncOpType;
  createdByUid: string;
  actorNombre?: string;
  motivo?: string;
  purgado?: boolean;
}

/**
 * Registra una operación durable en `/institutions/{institutionId}/sync_outbox/{opId}`
 * sin PHI para que el worker en Cloud Functions v2 entregue idempotente a AcheSwift.
 */
export async function enqueuePatientSyncOp(params: EnqueuePatientSyncParams): Promise<string> {
  const institutionId = normalizeSyncInstitutionId(
    params.institutionId || tenantDatabaseBridge.getInstitutionId(),
  );
  const patientId = String(params.patientId || '').trim();
  const createdByUid = String(params.createdByUid || '').trim();

  if (!institutionId || !patientId || !createdByUid) {
    throw new Error('Datos insuficientes para encolar sincronización durable.');
  }

  const rev = Math.max(1, Math.floor(Number(params.rev) || Date.now()));
  const opId = buildSyncOpId(patientId, rev, params.opType);
  const idempotencyKey = buildIdempotencyKey(institutionId, patientId, rev, params.opType);
  const nowMs = Date.now();
  const db = tenantDatabaseBridge.getFirestoreForTenant(institutionId);

  const record: Record<string, unknown> = {
    id: opId,
    institutionId,
    patientId,
    idempotencyKey,
    opType: params.opType,
    rev,
    status: 'pending',
    attempts: 0,
    maxAttempts: DEFAULT_MAX_SYNC_ATTEMPTS,
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
    createdByUid,
    createdAt: serverTimestamp(),
  };

  if (params.actorNombre) {
    record.actorNombre = String(params.actorNombre).slice(0, 120);
  }
  if (params.motivo) {
    record.motivo = String(params.motivo).slice(0, 240);
  }
  if (params.purgado === true || params.opType === 'purge_patient') {
    record.purgado = true;
  }

  await setDoc(doc(db, `institutions/${institutionId}/sync_outbox/${opId}`), record, {
    merge: false,
  });

  return opId;
}

export async function requestAuthorizedSyncRetry(
  institutionId: string,
  opId?: string,
): Promise<{
  ok: boolean;
  retriedCount: number;
  deliveredCount: number;
  retryingCount: number;
  deadLetterCount: number;
}> {
  const cleanInst = normalizeSyncInstitutionId(
    institutionId || tenantDatabaseBridge.getInstitutionId(),
  );
  const [{ getFunctions, httpsCallable }, { app }] = await Promise.all([
    import('firebase/functions'),
    import('../lib/firebase'),
  ]);
  const functions = getFunctions(app, 'us-central1');
  const callable = httpsCallable<
    { institutionId: string; opId?: string },
    {
      ok: boolean;
      retriedCount: number;
      deliveredCount: number;
      retryingCount: number;
      deadLetterCount: number;
    }
  >(functions, 'retryAcheSwiftSyncOp');
  const res = await callable({ institutionId: cleanInst, ...(opId ? { opId } : {}) });
  return res.data;
}
