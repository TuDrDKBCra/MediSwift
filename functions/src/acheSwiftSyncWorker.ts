import { getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, type Firestore } from 'firebase-admin/firestore';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import {
  DEFAULT_MAX_SYNC_ATTEMPTS,
  normalizeSyncInstitutionId,
  processSyncOutboxOperation,
  type SyncDeadLetterRecord,
  type SyncOutboxRecord,
  type SyncWorkerDeps,
} from '../../src/services/acheSwiftSyncEngine';

const REGION = process.env.MEDISWIFT_SYNC_REGION || 'us-central1';

const PATIENT_WRITER_ROLES = new Set([
  'administrador',
  'admin_a',
  'admin_b',
  'director',
  'medico',
  'especialista',
  'cirujano',
  'enfermeria',
  'recepcion',
  'recepcionista',
  'coordinacion',
  'coord_seguros',
  'sistemas',
]);

function getSourceFirestore(): Firestore {
  if (!getApps().length) initializeApp();
  return getFirestore();
}

function getDestinationFirestore(sourceDb: Firestore): Firestore {
  const sourceProject = String(
    process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT || 'mediswift-hospital',
  ).trim();
  const targetProject = String(process.env.ACHE_SWIFT_PROJECT_ID || 'ache-swift').trim();

  if (!targetProject || targetProject === sourceProject || process.env.FIRESTORE_EMULATOR_HOST) {
    return sourceDb;
  }

  const appName = `ache-swift-target-${targetProject}`;
  let targetApp = getApps().find((a) => a.name === appName);
  if (!targetApp) {
    targetApp = initializeApp({ projectId: targetProject }, appName);
  }
  return getFirestore(targetApp);
}

export function buildFirestoreSyncWorkerDeps(
  sourceDb: Firestore,
  destDb: Firestore,
): SyncWorkerDeps {
  return {
    async readSourcePatient(institutionId, patientId) {
      const snap = await sourceDb
        .doc(`institutions/${institutionId}/patients/${patientId}`)
        .get();
      return snap.exists ? (snap.data() as Record<string, unknown>) : null;
    },
    async readDestinationPatient(institutionId, patientId) {
      const snap = await destDb
        .doc(`institutions/${institutionId}/patients/${patientId}`)
        .get();
      return snap.exists ? (snap.data() as Record<string, unknown>) : null;
    },
    async writeDestinationPatient(institutionId, patientId, payload) {
      await destDb
        .doc(`institutions/${institutionId}/patients/${patientId}`)
        .set(
          {
            ...payload,
            updatedAt: FieldValue.serverTimestamp(),
            actualizado_server: FieldValue.serverTimestamp(),
          },
          { merge: true },
        );
    },
    async updateOutboxOp(institutionId, opId, patch) {
      await sourceDb
        .doc(`institutions/${institutionId}/sync_outbox/${opId}`)
        .set(patch, { merge: true });
    },
    async writeDeadLetter(institutionId, opId, record: SyncDeadLetterRecord) {
      await sourceDb
        .doc(`institutions/${institutionId}/sync_dead_letter/${opId}`)
        .set(record, { merge: true });
    },
    async deleteDeadLetter(institutionId, opId) {
      await sourceDb
        .doc(`institutions/${institutionId}/sync_dead_letter/${opId}`)
        .delete();
    },
    async refreshMetrics(institutionId, delta) {
      const outboxCol = sourceDb.collection(`institutions/${institutionId}/sync_outbox`);
      const [pendingSnap, processingSnap, retryingSnap, deadSnap] = await Promise.all([
        outboxCol.where('status', '==', 'pending').count().get(),
        outboxCol.where('status', '==', 'processing').count().get(),
        outboxCol.where('status', '==', 'retrying').count().get(),
        outboxCol.where('status', '==', 'dead_letter').count().get(),
      ]);

      const patch: Record<string, unknown> = {
        institutionId,
        pendingCount: pendingSnap.data().count + processingSnap.data().count,
        retryingCount: retryingSnap.data().count,
        deadLetterCount: deadSnap.data().count,
        lastEventAtMs: delta.nowMs,
        updatedAtMs: delta.nowMs,
      };
      if (delta.delivered) {
        patch.deliveredCount = FieldValue.increment(1);
        patch.lastDeliveredAtMs = delta.nowMs;
        patch.lastErrorCode = null;
      }
      if (delta.skippedStale) {
        patch.skippedStaleCount = FieldValue.increment(1);
      }
      if (delta.errorCode) {
        patch.lastErrorAtMs = delta.nowMs;
        patch.lastErrorCode = delta.errorCode;
      }

      await sourceDb
        .doc(`institutions/${institutionId}/sync_metrics/summary`)
        .set(patch, { merge: true });
    },
  };
}

function hydrateOutboxRecord(
  id: string,
  institutionId: string,
  raw: Record<string, unknown>,
): SyncOutboxRecord {
  return {
    id,
    institutionId: normalizeSyncInstitutionId(raw.institutionId || institutionId),
    patientId: String(raw.patientId || '').trim(),
    idempotencyKey: String(raw.idempotencyKey || ''),
    opType: (raw.opType as SyncOutboxRecord['opType']) || 'upsert_patient',
    rev: Number(raw.rev || 1),
    status: (raw.status as SyncOutboxRecord['status']) || 'pending',
    attempts: Number(raw.attempts || 0),
    maxAttempts: Number(raw.maxAttempts || DEFAULT_MAX_SYNC_ATTEMPTS),
    createdAtMs: Number(raw.createdAtMs || Date.now()),
    createdByUid: String(raw.createdByUid || ''),
    updatedAtMs: Number(raw.updatedAtMs || Date.now()),
    nextRetryAtMs: (raw.nextRetryAtMs as number | null | undefined) ?? null,
    deliveredAtMs: (raw.deliveredAtMs as number | null | undefined) ?? null,
    deadLetteredAtMs: (raw.deadLetteredAtMs as number | null | undefined) ?? null,
    deliveryOutcome: (raw.deliveryOutcome as SyncOutboxRecord['deliveryOutcome']) ?? null,
    lastErrorCode: (raw.lastErrorCode as string | null | undefined) ?? null,
    lastErrorKind: (raw.lastErrorKind as SyncOutboxRecord['lastErrorKind']) ?? null,
    lastErrorMessage: (raw.lastErrorMessage as string | null | undefined) ?? null,
    actorNombre: (raw.actorNombre as string | null | undefined) ?? null,
    motivo: (raw.motivo as string | null | undefined) ?? null,
    purgado: Boolean(raw.purgado),
  };
}

async function assertAuthorizedRetryCaller(
  db: Firestore,
  institutionId: string,
  uid: string | undefined,
  token: Record<string, unknown> | undefined,
): Promise<void> {
  if (!uid) {
    throw new HttpsError('unauthenticated', 'Debes iniciar sesión para reintentar la sincronización.');
  }
  const empSnap = await db.doc(`institutions/${institutionId}/employees/${uid}`).get();
  if (empSnap.exists) {
    const emp = empSnap.data() || {};
    const empInst = normalizeSyncInstitutionId(emp.institutionId || institutionId);
    const role = String(emp.role || emp.rol || '').trim().toLowerCase();
    if (emp.activo === true && empInst === institutionId && PATIENT_WRITER_ROLES.has(role)) {
      return;
    }
  }
  if (token?.superadmin === true || token?.superAdmin === true) {
    const grantSnap = await db.doc(`institutions/${institutionId}/superadmin_grants/${uid}`).get();
    if (grantSnap.exists && grantSnap.data()?.active === true) {
      return;
    }
  }
  throw new HttpsError(
    'permission-denied',
    'No tienes permiso para reintentar sincronizaciones en esta institución.',
  );
}

export const onAcheSwiftOutboxCreated = onDocumentCreated(
  {
    document: 'institutions/{institutionId}/sync_outbox/{opId}',
    region: REGION,
    memory: '256MiB',
    timeoutSeconds: 60,
  },
  async (event) => {
    const snap = event.data;
    if (!snap) return;
    const institutionId = normalizeSyncInstitutionId(event.params.institutionId);
    const op = hydrateOutboxRecord(snap.id, institutionId, snap.data() as Record<string, unknown>);
    if (!institutionId || !op.patientId) return;

    const sourceDb = getSourceFirestore();
    const destDb = getDestinationFirestore(sourceDb);
    const deps = buildFirestoreSyncWorkerDeps(sourceDb, destDb);
    await processSyncOutboxOperation(deps, op, Date.now());
  },
);

export const processAcheSwiftSyncRetries = onSchedule(
  {
    schedule: 'every 2 minutes',
    region: REGION,
    memory: '256MiB',
    timeoutSeconds: 120,
  },
  async () => {
    const sourceDb = getSourceFirestore();
    const destDb = getDestinationFirestore(sourceDb);
    const deps = buildFirestoreSyncWorkerDeps(sourceDb, destDb);
    const nowMs = Date.now();

    const snap = await sourceDb
      .collectionGroup('sync_outbox')
      .where('status', '==', 'retrying')
      .where('nextRetryAtMs', '<=', nowMs)
      .limit(50)
      .get();

    const stalePendingCutoffMs = nowMs - 60_000;
    const processedPaths = new Set<string>();

    for (const docSnap of snap.docs) {
      processedPaths.add(docSnap.ref.path);
      const parentInst = docSnap.ref.parent.parent?.id || '';
      const institutionId = normalizeSyncInstitutionId(parentInst);
      if (!institutionId) continue;
      const op = hydrateOutboxRecord(
        docSnap.id,
        institutionId,
        docSnap.data() as Record<string, unknown>,
      );
      await processSyncOutboxOperation(deps, op, Date.now());
    }

    // Also recover stale 'pending' ops (>60s) in case onDocumentCreated missed or crashed
    const instsSnap = await sourceDb.collection('institutions').get();
    let staleProcessed = 0;
    for (const instDoc of instsSnap.docs) {
      if (staleProcessed >= 50) break;
      const institutionId = normalizeSyncInstitutionId(instDoc.id);
      if (!institutionId) continue;
      const pendingSnap = await sourceDb
        .collection(`institutions/${institutionId}/sync_outbox`)
        .where('status', '==', 'pending')
        .limit(25)
        .get();
      for (const docSnap of pendingSnap.docs) {
        if (staleProcessed >= 50) break;
        if (processedPaths.has(docSnap.ref.path)) continue;
        const raw = docSnap.data() as Record<string, unknown>;
        const updatedAtMs = Number(raw.updatedAtMs || raw.createdAtMs || 0);
        if (updatedAtMs > stalePendingCutoffMs) continue;
        const op = hydrateOutboxRecord(docSnap.id, institutionId, raw);
        await processSyncOutboxOperation(deps, op, Date.now());
        staleProcessed += 1;
      }
    }
  },
);

function isSafeFirestoreSegment(value: string, maxLength = 128): boolean {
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

export const retryAcheSwiftSyncOp = onCall(
  {
    region: REGION,
    memory: '256MiB',
    timeoutSeconds: 60,
  },
  async (request) => {
    const data = (request.data || {}) as { institutionId?: unknown; opId?: unknown };
    const institutionId = normalizeSyncInstitutionId(data.institutionId);
    if (!isSafeFirestoreSegment(institutionId, 128)) {
      throw new HttpsError('invalid-argument', 'institutionId requerido o inválido.');
    }

    const requestedOpId = typeof data.opId === 'string' ? data.opId.trim() : '';
    if (requestedOpId && !isSafeFirestoreSegment(requestedOpId, 200)) {
      throw new HttpsError('invalid-argument', 'opId inválido.');
    }

    const sourceDb = getSourceFirestore();
    await assertAuthorizedRetryCaller(
      sourceDb,
      institutionId,
      request.auth?.uid,
      request.auth?.token as Record<string, unknown> | undefined,
    );

    const destDb = getDestinationFirestore(sourceDb);
    const deps = buildFirestoreSyncWorkerDeps(sourceDb, destDb);
    const nowMs = Date.now();

    const opsToRetry: SyncOutboxRecord[] = [];

    if (requestedOpId) {
      const singleSnap = await sourceDb
        .doc(`institutions/${institutionId}/sync_outbox/${requestedOpId}`)
        .get();
      if (singleSnap.exists) {
        opsToRetry.push(
          hydrateOutboxRecord(
            singleSnap.id,
            institutionId,
            singleSnap.data() as Record<string, unknown>,
          ),
        );
      }
    } else {
      const [deadSnap, retrySnap, pendingSnap] = await Promise.all([
        sourceDb
          .collection(`institutions/${institutionId}/sync_outbox`)
          .where('status', '==', 'dead_letter')
          .limit(25)
          .get(),
        sourceDb
          .collection(`institutions/${institutionId}/sync_outbox`)
          .where('status', '==', 'retrying')
          .limit(25)
          .get(),
        sourceDb
          .collection(`institutions/${institutionId}/sync_outbox`)
          .where('status', '==', 'pending')
          .limit(25)
          .get(),
      ]);
      for (const d of [...deadSnap.docs, ...retrySnap.docs, ...pendingSnap.docs]) {
        opsToRetry.push(
          hydrateOutboxRecord(d.id, institutionId, d.data() as Record<string, unknown>),
        );
      }
    }

    let deliveredCount = 0;
    let retryingCount = 0;
    let deadLetterCount = 0;

    for (const op of opsToRetry) {
      const resetOp: SyncOutboxRecord = {
        ...op,
        status: 'pending',
        attempts: 0,
        nextRetryAtMs: null,
        updatedAtMs: nowMs,
      };
      await deps.updateOutboxOp(institutionId, op.id, {
        status: 'pending',
        attempts: 0,
        nextRetryAtMs: null,
        updatedAtMs: nowMs,
      });
      const res = await processSyncOutboxOperation(deps, resetOp, Date.now());
      if (res.outcome === 'delivered' || res.outcome === 'skipped_stale_rev' || res.outcome === 'already_delivered') {
        deliveredCount += 1;
      } else if (res.outcome === 'retrying') {
        retryingCount += 1;
      } else if (res.outcome === 'dead_letter') {
        deadLetterCount += 1;
      }
    }

    return {
      ok: true,
      institutionId,
      retriedCount: opsToRetry.length,
      deliveredCount,
      retryingCount,
      deadLetterCount,
    };
  },
);
