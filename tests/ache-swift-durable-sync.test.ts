import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_MAX_SYNC_ATTEMPTS,
  buildIdempotencyKey,
  buildSyncOpId,
  deriveSyncUiStatus,
  processSyncOutboxOperation,
  type SyncDeadLetterRecord,
  type SyncMetricsSummary,
  type SyncOpType,
  type SyncOutboxRecord,
  type SyncWorkerDeps,
} from '../src/services/acheSwiftSyncEngine';
import {
  PORTAL_MAX_PIN_ATTEMPTS,
  PublicPortalPinError,
  handlePublicPortalPinLookup,
  type PortalPinAttemptState,
  type PublicPortalPinDeps,
} from '../src/services/publicPortalPinCore';

interface SyncMemoryHarness {
  sourcePatients: Map<string, Record<string, unknown>>;
  destPatients: Map<string, Record<string, unknown>>;
  outbox: Map<string, SyncOutboxRecord>;
  deadLetter: Map<string, SyncDeadLetterRecord>;
  metrics: Map<string, SyncMetricsSummary>;
  destWriteCount: number;
  nextWriteError: unknown;
  deps: SyncWorkerDeps;
}

function createSyncHarness(): SyncMemoryHarness {
  const sourcePatients = new Map<string, Record<string, unknown>>();
  const destPatients = new Map<string, Record<string, unknown>>();
  const outbox = new Map<string, SyncOutboxRecord>();
  const deadLetter = new Map<string, SyncDeadLetterRecord>();
  const metrics = new Map<string, SyncMetricsSummary>();

  const state: SyncMemoryHarness = {
    sourcePatients,
    destPatients,
    outbox,
    deadLetter,
    metrics,
    destWriteCount: 0,
    nextWriteError: null,
    deps: {
      async readSourcePatient(institutionId, patientId) {
        return sourcePatients.get(`${institutionId}/${patientId}`) ?? null;
      },
      async readDestinationPatient(institutionId, patientId) {
        return destPatients.get(`${institutionId}/${patientId}`) ?? null;
      },
      async writeDestinationPatient(institutionId, patientId, payload) {
        if (state.nextWriteError) {
          const err = state.nextWriteError;
          throw err;
        }
        state.destWriteCount += 1;
        const key = `${institutionId}/${patientId}`;
        const prev = destPatients.get(key) || {};
        destPatients.set(key, { ...prev, ...payload });
      },
      async updateOutboxOp(institutionId, opId, patch) {
        const key = `${institutionId}/${opId}`;
        const cur = outbox.get(key);
        if (cur) {
          outbox.set(key, { ...cur, ...patch });
        }
      },
      async writeDeadLetter(institutionId, opId, record) {
        deadLetter.set(`${institutionId}/${opId}`, record);
      },
      async deleteDeadLetter(institutionId, opId) {
        deadLetter.delete(`${institutionId}/${opId}`);
      },
      async refreshMetrics(institutionId, delta) {
        const list = Array.from(outbox.values()).filter((o) => o.institutionId === institutionId);
        const prev = metrics.get(institutionId) || {
          institutionId,
          pendingCount: 0,
          retryingCount: 0,
          deadLetterCount: 0,
          deliveredCount: 0,
          skippedStaleCount: 0,
          lastEventAtMs: null,
          lastDeliveredAtMs: null,
          lastErrorAtMs: null,
          lastErrorCode: null,
          updatedAtMs: delta.nowMs,
        };
        metrics.set(institutionId, {
          ...prev,
          pendingCount: list.filter((o) => o.status === 'pending' || o.status === 'processing').length,
          retryingCount: list.filter((o) => o.status === 'retrying').length,
          deadLetterCount: list.filter((o) => o.status === 'dead_letter').length,
          deliveredCount: prev.deliveredCount + (delta.delivered ? 1 : 0),
          skippedStaleCount: prev.skippedStaleCount + (delta.skippedStale ? 1 : 0),
          lastEventAtMs: delta.nowMs,
          lastDeliveredAtMs: delta.delivered ? delta.nowMs : prev.lastDeliveredAtMs,
          lastErrorAtMs: delta.errorCode ? delta.nowMs : prev.lastErrorAtMs,
          lastErrorCode: delta.delivered ? null : (delta.errorCode ?? prev.lastErrorCode),
          updatedAtMs: delta.nowMs,
        });
      },
    },
  };

  return state;
}

function seedOutboxOp(
  h: SyncMemoryHarness,
  params: {
    institutionId: string;
    patientId: string;
    rev: number;
    opType?: SyncOpType;
    maxAttempts?: number;
    actorNombre?: string;
    motivo?: string;
    purgado?: boolean;
  },
): SyncOutboxRecord {
  const opType = params.opType || 'upsert_patient';
  const id = buildSyncOpId(params.patientId, params.rev, opType);
  const op: SyncOutboxRecord = {
    id,
    institutionId: params.institutionId,
    patientId: params.patientId,
    idempotencyKey: buildIdempotencyKey(params.institutionId, params.patientId, params.rev, opType),
    opType,
    rev: params.rev,
    status: 'pending',
    attempts: 0,
    maxAttempts: params.maxAttempts ?? DEFAULT_MAX_SYNC_ATTEMPTS,
    createdAtMs: 1_770_000_000_000,
    updatedAtMs: 1_770_000_000_000,
    createdByUid: 'user-medico-1',
    actorNombre: params.actorNombre ?? null,
    motivo: params.motivo ?? null,
    purgado: params.purgado ?? false,
  };
  h.outbox.set(`${params.institutionId}/${id}`, op);
  return op;
}

test('1. Reintento tras desconexión con backoff exponencial hasta entregar', async () => {
  const h = createSyncHarness();
  h.sourcePatients.set('clinic-a/p-101', {
    id: 'p-101',
    institutionId: 'clinic-a',
    nombre: 'Pérez Luna, Sofía',
    fechaNacimiento: '1991-03-15',
    rev: 100,
  });
  const op = seedOutboxOp(h, { institutionId: 'clinic-a', patientId: 'p-101', rev: 100 });

  // Desconexión transitoria en intento 1 y 2
  h.nextWriteError = Object.assign(new Error('Service unavailable'), { code: 'unavailable' });
  const r1 = await processSyncOutboxOperation(h.deps, op, 10_000);
  assert.equal(r1.outcome, 'retrying');
  assert.equal(r1.attempts, 1);
  assert.equal(r1.nextRetryAtMs, 12_000);

  const stored1 = h.outbox.get(`clinic-a/${op.id}`)!;
  assert.equal(stored1.status, 'retrying');

  const r2 = await processSyncOutboxOperation(h.deps, stored1, 15_000);
  assert.equal(r2.outcome, 'retrying');
  assert.equal(r2.attempts, 2);
  assert.equal(r2.nextRetryAtMs, 19_000); // backoff exponencial: 2000 * 2^(2-1) = 4000ms

  // Reconexión en intento 3 -> entregado
  h.nextWriteError = null;
  const stored2 = h.outbox.get(`clinic-a/${op.id}`)!;
  const r3 = await processSyncOutboxOperation(h.deps, stored2, 20_000);
  assert.equal(r3.outcome, 'delivered');
  assert.equal(r3.wroteDestination, true);
  assert.equal(h.destPatients.get('clinic-a/p-101')?.rev, 100);

  const ui = deriveSyncUiStatus(
    Array.from(h.outbox.values()),
    h.metrics.get('clinic-a') ?? null,
  );
  assert.equal(ui.status, 'synced');
  assert.equal(ui.deliveredCount, 1);
  assert.equal(ui.lastErrorCode, null);
});

test('2. Idempotencia ante evento duplicado', async () => {
  const h = createSyncHarness();
  h.sourcePatients.set('clinic-a/p-dup', {
    id: 'p-dup',
    institutionId: 'clinic-a',
    nombre: 'Gómez Lara, Luis',
    rev: 50,
  });
  const op = seedOutboxOp(h, { institutionId: 'clinic-a', patientId: 'p-dup', rev: 50 });

  const first = await processSyncOutboxOperation(h.deps, op, 1_000);
  assert.equal(first.outcome, 'delivered');
  assert.equal(h.destWriteCount, 1);

  const deliveredOp = h.outbox.get(`clinic-a/${op.id}`)!;
  const second = await processSyncOutboxOperation(h.deps, deliveredOp, 2_000);
  assert.equal(second.outcome, 'already_delivered');
  assert.equal(second.wroteDestination, false);
  assert.equal(h.destWriteCount, 1);
});

test('3. Eventos fuera de orden no sobrescriben una revisión más nueva en destino', async () => {
  const h = createSyncHarness();
  h.sourcePatients.set('clinic-a/p-ooo', {
    id: 'p-ooo',
    institutionId: 'clinic-a',
    nombre: 'Navarro Ortiz, Karla',
    dx: 'Dx antiguo rev 7',
    rev: 7,
  });
  h.destPatients.set('clinic-a/p-ooo', {
    id: 'p-ooo',
    institutionId: 'clinic-a',
    nombre: 'Navarro Ortiz, Karla',
    dx: 'Dx reciente rev 10',
    rev: 10,
  });

  const staleOp = seedOutboxOp(h, { institutionId: 'clinic-a', patientId: 'p-ooo', rev: 7 });
  const res = await processSyncOutboxOperation(h.deps, staleOp, 5_000);

  assert.equal(res.outcome, 'skipped_stale_rev');
  assert.equal(res.wroteDestination, false);
  assert.equal(h.destWriteCount, 0);
  assert.equal(h.destPatients.get('clinic-a/p-ooo')?.dx, 'Dx reciente rev 10');
  assert.equal(h.destPatients.get('clinic-a/p-ooo')?.rev, 10);
});

test('4. Errores permanentes y agotamiento de reintentos pasan a dead-letter sin PHI y soportan reintento autorizado', async () => {
  const h = createSyncHarness();
  h.sourcePatients.set('clinic-a/p-dlq', {
    id: 'p-dlq',
    institutionId: 'clinic-a',
    nombre: 'CONFIDENCIAL_NOMBRE_NO_EN_DLQ',
    diagnostico: 'CONFIDENCIAL_DX_NO_EN_DLQ',
    rev: 30,
  });
  const opPerm = seedOutboxOp(h, { institutionId: 'clinic-a', patientId: 'p-dlq', rev: 30 });

  h.nextWriteError = Object.assign(new Error('Permission denied on destination'), {
    code: 'permission-denied',
  });
  const rPerm = await processSyncOutboxOperation(h.deps, opPerm, 1_000);
  assert.equal(rPerm.outcome, 'dead_letter');
  const dlqRecord = h.deadLetter.get(`clinic-a/${opPerm.id}`)!;
  assert.equal(dlqRecord.errorKind, 'permanent');
  assert.equal(dlqRecord.errorCode, 'PERMISSION-DENIED');
  const dlqJson = JSON.stringify(dlqRecord);
  assert.equal(dlqJson.includes('CONFIDENCIAL'), false, 'DLQ nunca debe almacenar PHI');

  // Reintento manual autorizado tras corregir permisos -> entrega y limpia dead-letter
  h.nextWriteError = null;
  const resetOp: SyncOutboxRecord = { ...h.outbox.get(`clinic-a/${opPerm.id}`)!, status: 'pending', attempts: 0 };
  h.outbox.set(`clinic-a/${opPerm.id}`, resetOp);
  const rRetry = await processSyncOutboxOperation(h.deps, resetOp, 2_000);
  assert.equal(rRetry.outcome, 'delivered');
  assert.equal(h.deadLetter.has(`clinic-a/${opPerm.id}`), false);

  // Transitorio agotando maxAttempts=2 -> dead_letter
  const opMax = seedOutboxOp(h, { institutionId: 'clinic-a', patientId: 'p-dlq', rev: 31, maxAttempts: 2 });
  h.nextWriteError = Object.assign(new Error('timeout'), { code: 'deadline-exceeded' });
  const a1 = await processSyncOutboxOperation(h.deps, opMax, 3_000);
  assert.equal(a1.outcome, 'retrying');
  const a2 = await processSyncOutboxOperation(h.deps, h.outbox.get(`clinic-a/${opMax.id}`)!, 7_000);
  assert.equal(a2.outcome, 'dead_letter');
  assert.equal(a2.attempts, 2);
});

test('5. Dos pacientes con datos similares sincronizan aislados y colisión de identidad en mismo ID va a dead-letter', async () => {
  const h = createSyncHarness();
  h.sourcePatients.set('clinic-a/pac-sim-1', {
    id: 'pac-sim-1',
    institutionId: 'clinic-a',
    nombre: 'Juan López García',
    fechaNacimiento: '1980-01-01',
    rev: 1,
  });
  h.sourcePatients.set('clinic-a/pac-sim-2', {
    id: 'pac-sim-2',
    institutionId: 'clinic-a',
    nombre: 'Juan López García',
    fechaNacimiento: '1995-08-22',
    rev: 1,
  });

  await processSyncOutboxOperation(
    h.deps,
    seedOutboxOp(h, { institutionId: 'clinic-a', patientId: 'pac-sim-1', rev: 1 }),
    1_000,
  );
  await processSyncOutboxOperation(
    h.deps,
    seedOutboxOp(h, { institutionId: 'clinic-a', patientId: 'pac-sim-2', rev: 1 }),
    1_001,
  );
  assert.equal(h.destPatients.get('clinic-a/pac-sim-1')?.fechaNacimiento, '1980-01-01');
  assert.equal(h.destPatients.get('clinic-a/pac-sim-2')?.fechaNacimiento, '1995-08-22');

  // Colisión forzada: mismo ID pero DOB distinta -> IDENTITY_MISMATCH a dead_letter
  h.sourcePatients.set('clinic-a/pac-col', {
    id: 'pac-col',
    institutionId: 'clinic-a',
    nombre: 'Ana María Torres',
    fechaNacimiento: '1982-02-02',
    rev: 5,
  });
  h.destPatients.set('clinic-a/pac-col', {
    id: 'pac-col',
    institutionId: 'clinic-a',
    nombre: 'Pedro Ruiz Díaz',
    fechaNacimiento: '1970-11-11',
    rev: 1,
  });
  const colOp = seedOutboxOp(h, { institutionId: 'clinic-a', patientId: 'pac-col', rev: 5 });
  const colRes = await processSyncOutboxOperation(h.deps, colOp, 2_000);
  assert.equal(colRes.outcome, 'dead_letter');
  assert.equal(colRes.errorCode, 'IDENTITY_MISMATCH');
  assert.equal(h.destPatients.get('clinic-a/pac-col')?.nombre, 'Pedro Ruiz Díaz');
});

test('6. Sincronización durable de baja a papelera y restauración conservando bitácora acumulada', async () => {
  const h = createSyncHarness();
  h.sourcePatients.set('clinic-a/p-life', {
    id: 'p-life',
    institutionId: 'clinic-a',
    nombre: 'Vargas Cruz, Elena',
    rev: 10,
    anulado: true,
    papelera: true,
    deleted: true,
    bitacora: [{ id: 'b1', action: 'anulacion', at: '2026-05-01T10:00:00Z' }],
  });
  h.destPatients.set('clinic-a/p-life', {
    id: 'p-life',
    institutionId: 'clinic-a',
    nombre: 'Vargas Cruz, Elena',
    rev: 5,
    bitacora: [{ id: 'b0', action: 'creacion', at: '2026-05-01T09:00:00Z' }],
  });

  const trashOp = seedOutboxOp(h, {
    institutionId: 'clinic-a',
    patientId: 'p-life',
    rev: 10,
    opType: 'trash_patient',
    actorNombre: 'Dra. Gómez',
    motivo: 'Duplicado administrativo',
  });
  const rTrash = await processSyncOutboxOperation(h.deps, trashOp, 10_000);
  assert.equal(rTrash.outcome, 'delivered');
  const trashedDest = h.destPatients.get('clinic-a/p-life')!;
  assert.equal(trashedDest.anulado, true);
  assert.equal(trashedDest.papelera, true);
  assert.equal((trashedDest.bitacora as unknown[]).length, 2);

  // Restaurar
  h.sourcePatients.set('clinic-a/p-life', {
    id: 'p-life',
    institutionId: 'clinic-a',
    nombre: 'Vargas Cruz, Elena',
    rev: 12,
    anulado: false,
    papelera: false,
    deleted: false,
    bitacora: [
      { id: 'b0', action: 'creacion', at: '2026-05-01T09:00:00Z' },
      { id: 'b1', action: 'anulacion', at: '2026-05-01T10:00:00Z' },
      { id: 'b2', action: 'restauracion', at: '2026-05-01T11:00:00Z' },
    ],
  });
  const restoreOp = seedOutboxOp(h, {
    institutionId: 'clinic-a',
    patientId: 'p-life',
    rev: 12,
    opType: 'restore_patient',
    actorNombre: 'Dra. Gómez',
  });
  const rRestore = await processSyncOutboxOperation(h.deps, restoreOp, 12_000);
  assert.equal(rRestore.outcome, 'delivered');
  const restoredDest = h.destPatients.get('clinic-a/p-life')!;
  assert.equal(restoredDest.anulado, false);
  assert.equal(restoredDest.papelera, false);
  assert.equal(restoredDest.deleted, false);
  assert.equal((restoredDest.bitacora as unknown[]).length, 3);
});

test('7. Aislamiento estricto entre tenants rechaza cruce de clínica antes de escribir en destino', async () => {
  const h = createSyncHarness();
  h.sourcePatients.set('clinic-a/p-cross', {
    id: 'p-cross',
    institutionId: 'clinic-b', // discrepancia de tenant
    nombre: 'Paciente Clínica B',
    rev: 1,
  });
  const crossOp = seedOutboxOp(h, {
    institutionId: 'clinic-a',
    patientId: 'p-cross',
    rev: 1,
  });
  const res = await processSyncOutboxOperation(h.deps, crossOp, 1_000);
  assert.equal(res.outcome, 'dead_letter');
  assert.equal(res.errorCode, 'CROSS_TENANT_MISMATCH');
  assert.equal(h.destWriteCount, 0);
  assert.equal(h.destPatients.has('clinic-a/p-cross'), false);

  // Dos tenants con el mismo patientId se escriben de forma totalmente aislada
  h.sourcePatients.set('clinic-a/shared-id', { id: 'shared-id', institutionId: 'clinic-a', nombre: 'Paciente A', rev: 1 });
  h.sourcePatients.set('clinic-b/shared-id', { id: 'shared-id', institutionId: 'clinic-b', nombre: 'Paciente B', rev: 1 });
  await processSyncOutboxOperation(h.deps, seedOutboxOp(h, { institutionId: 'clinic-a', patientId: 'shared-id', rev: 1 }), 2_000);
  await processSyncOutboxOperation(h.deps, seedOutboxOp(h, { institutionId: 'clinic-b', patientId: 'shared-id', rev: 1 }), 2_001);
  assert.equal(h.destPatients.get('clinic-a/shared-id')?.nombre, 'Paciente A');
  assert.equal(h.destPatients.get('clinic-b/shared-id')?.nombre, 'Paciente B');
});

test('8. Portal público vía backend PIN bloquea fuerza bruta y devuelve solo estudios completados sin campos sensibles', async () => {
  const attempts = new Map<string, PortalPinAttemptState>();
  const deps: PublicPortalPinDeps = {
    async getAttemptState(inst, key) {
      return attempts.get(`${inst}/${key}`) ?? null;
    },
    async saveAttemptState(inst, key, state) {
      attempts.set(`${inst}/${key}`, state);
    },
    async clearAttemptState(inst, key) {
      attempts.delete(`${inst}/${key}`);
    },
    async readPatient(inst, pid) {
      if (inst === 'clinic-a' && pid === 'pac-portal-1') {
        return {
          id: 'pac-portal-1',
          nombre: 'Salazar Ortiz, Lucía',
          aseguradora: 'Particular',
          folioPrefijo: 'MDC',
          folioNumero: '20260042',
          portalPin: '4829',
          historiaClinicaNom004: { diagnostico: 'NO_DEBE_SALIR' },
          signosVitales: { fc: 80 },
        };
      }
      return null;
    },
    async listCompletedAuxiliaryRequests(inst, pid) {
      if (inst !== 'clinic-a' || pid !== 'pac-portal-1') return [];
      return [
        {
          id: 'req-done',
          type: 'laboratorio',
          status: 'completado',
          studies: ['Biometría Hemática'],
          completedAt: '2026-06-01T12:00:00Z',
          resultsText: 'Valores dentro de rango',
          resultAttachments: [{ name: 'bh.pdf', url: 'https://example.test/bh.pdf' }],
        },
        {
          id: 'req-pending',
          type: 'imagenologia',
          status: 'pendiente',
          studies: ['RX Tórax'],
        },
      ];
    },
  };

  for (let i = 1; i <= PORTAL_MAX_PIN_ATTEMPTS; i++) {
    await assert.rejects(
      () => handlePublicPortalPinLookup(deps, { institutionId: 'clinic-a', patientId: 'pac-portal-1', pin: '0000' }, 1_000 + i),
      (err: unknown) => err instanceof PublicPortalPinError && err.code === 'permission-denied',
    );
  }

  // Intento #6 (aunque ponga PIN correcto) queda bloqueado temporalmente
  await assert.rejects(
    () => handlePublicPortalPinLookup(deps, { institutionId: 'clinic-a', patientId: 'pac-portal-1', pin: '4829' }, 2_000),
    (err: unknown) => err instanceof PublicPortalPinError && err.code === 'resource-exhausted',
  );

  // Tras expirar ventana de bloqueo, PIN correcto funciona y limpia datos sensibles
  const okRes = await handlePublicPortalPinLookup(
    deps,
    { institutionId: 'clinic-a', patientId: 'pac-portal-1', pin: '4829' },
    2_000 + 16 * 60 * 1000,
  );
  assert.equal(okRes.patient.nombre, 'Salazar Ortiz, Lucía');
  assert.equal('portalPin' in okRes.patient, false);
  assert.equal('historiaClinicaNom004' in okRes.patient, false);
  assert.equal(okRes.results.length, 1);
  assert.equal(okRes.results[0].id, 'req-done');

  // Seguridad: rechaza path traversal ('/', '..'), caracteres de control (\x00-\x1f, \x7f) y doc IDs reservados de Firestore ('__...__') antes de tocar Firestore
  for (const badInput of [
    { institutionId: 'clinic-a', patientId: '__reserved_id__', pin: '4829' },
    { institutionId: 'clinic-a', patientId: 'pac/sub/doc', pin: '4829' },
    { institutionId: 'clinic-a', patientId: '..', pin: '4829' },
    { institutionId: 'clinic-a', patientId: 'pac\u0000null', pin: '4829' },
    { institutionId: 'clinic-a', patientId: 'pac\u001fctrl', pin: '4829' },
    { institutionId: 'clinic-a', patientId: 'pac\u007fdel', pin: '4829' },
    { institutionId: 'clinic-a/evil', patientId: 'pac-portal-1', pin: '4829' },
    { institutionId: '__admin__', patientId: 'pac-portal-1', pin: '4829' },
  ]) {
    await assert.rejects(
      () => handlePublicPortalPinLookup(deps, badInput, 999_999),
      (err: unknown) => err instanceof PublicPortalPinError && err.code === 'invalid-argument',
    );
  }
});

test('9. Guardrails estáticos de Fase 4 (outbox durable, portal backend y cero emojis en botones)', () => {
  const usePatientsSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/hooks/usePatients.ts'), 'utf8');
  assert.equal(
    usePatientsSrc.includes('void AcheSwiftSyncService.syncPatientToAcheSwiftCloud'),
    false,
    'usePatients.ts no debe usar void syncPatientToAcheSwiftCloud',
  );
  assert.equal(
    usePatientsSrc.includes('enqueuePatientSyncOp'),
    true,
    'usePatients.ts debe encolar operaciones en acheSwiftOutboxService',
  );
  assert.equal(
    usePatientsSrc.includes('scopedState.uid === user.uid && scopedState.tenantId === activeTenantId'),
    true,
    'Se debe mantener intacto el guardrail síncrono de scopedState',
  );

  const portalSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/views/PublicPortalView.tsx'), 'utf8');
  assert.equal(portalSrc.includes('verifyPublicPortalPin'), true);
  assert.equal(portalSrc.includes('mediswift_patients'), false);
  assert.equal(portalSrc.includes('allowUnauthenticated'), false);
  assert.equal(portalSrc.includes('getDoc('), false);

  const pillSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/layout/AcheSwiftSyncStatusPill.tsx'),
    'utf8',
  );
  assert.equal(/[\u{1F300}-\u{1FAFF}]/u.test(pillSrc), false, 'Prohibido usar emojis en AcheSwiftSyncStatusPill');

  const workerSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'functions/src/acheSwiftSyncWorker.ts'),
    'utf8',
  );
  const rolesMatch = workerSrc.match(/const\s+PATIENT_WRITER_ROLES\s*=\s*new\s+Set\(\[([\s\S]*?)\]\)/);
  assert.ok(rolesMatch, 'acheSwiftSyncWorker.ts debe definir PATIENT_WRITER_ROLES');
  assert.equal(rolesMatch[1].includes("'administradora'"), true, "PATIENT_WRITER_ROLES debe incluir 'administradora'");
  assert.equal(rolesMatch[1].includes("'coordinadora_seguros'"), true, "PATIENT_WRITER_ROLES debe incluir 'coordinadora_seguros'");
  assert.equal(workerSrc.includes("'clinicalDocuments'"), true, 'worker debe replicar subcolección clinicalDocuments');
  assert.equal(workerSrc.includes("'clinicalNotes'"), true, 'worker debe replicar subcolección clinicalNotes');
  assert.equal(workerSrc.includes("'consentimientos'"), true, 'worker debe replicar subcolección consentimientos');
});

test('10. Opción 1A: Firestore canónico compartido sin signInAnonymously en ambos Swifts', () => {
  const stripComments = (src: string) =>
    src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const bridgeSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/lib/acheSwiftFirebase.ts'),
    'utf8',
  );
  assert.equal(stripComments(bridgeSrc).includes('signInAnonymously'), false, 'acheSwiftFirebase.ts no debe usar signInAnonymously');
  assert.equal(bridgeSrc.includes('tenantDatabaseBridge'), true, 'acheSwiftFirebase.ts debe usar tenantDatabaseBridge');

  const acheHtmlPath = fs.existsSync(path.resolve(process.cwd(), '../ache-swift/index.html'))
    ? path.resolve(process.cwd(), '../ache-swift/index.html')
    : path.resolve(process.cwd(), 'public/ache-swift/index.html');
  const acheHtml = fs.readFileSync(acheHtmlPath, 'utf8');
  const cfgMatch = acheHtml.match(/function ensureAcheSwiftFirebaseConfig\(\)[\s\S]{0,1200}/);
  assert.ok(cfgMatch, 'AcheSwift debe definir ensureAcheSwiftFirebaseConfig');
  assert.equal(cfgMatch[0].includes("projectId: 'mediswift-hospital'"), true, 'ensureAcheSwiftFirebaseConfig debe apuntar a mediswift-hospital');
  const msBridgeMatch = acheHtml.match(/async function ensureMediSwiftBridge\(\)[\s\S]{0,1200}/);
  assert.ok(msBridgeMatch, 'AcheSwift debe definir ensureMediSwiftBridge');
  assert.equal(stripComments(msBridgeMatch[0]).includes('signInAnonymously'), false, 'ensureMediSwiftBridge no debe llamar signInAnonymously');
});
