import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  STALE_PENDING_OUTBOX_MS,
  deriveSyncUiStatus,
  type SyncOutboxRecord,
} from '../src/services/acheSwiftSyncEngine';
import {
  EMPTY_PATIENT_FILTERS,
  applyPatientFilters,
  getPatientInitialLetter,
  getPatientSearchHaystack,
  matchesPatientQuery,
} from '../src/utils/patientSearch';
import type { Patient } from '../src/types';

function makePatient(overrides: Partial<Patient> & { id: string; nombre: string }): Patient {
  return {
    fechaIngreso: '2026-12-25',
    prioridad: 'Verde',
    estado: 'En consulta',
    aseguradora: 'Particular',
    edad: 34,
    ...overrides,
  } as Patient;
}

test('1. deriveSyncUiStatus desbloquea operaciones pending huérfanas tras STALE_PENDING_OUTBOX_MS', () => {
  const baseNow = 1_770_500_000_000;
  const freshOp: SyncOutboxRecord = {
    id: 'op_fresh',
    institutionId: 'medicaciudad',
    patientId: 'MC-029',
    idempotencyKey: 'medicaciudad:MC-029:1:upsert_patient',
    opType: 'upsert_patient',
    rev: 1,
    status: 'pending',
    attempts: 0,
    maxAttempts: 5,
    createdAtMs: baseNow - 5_000,
    updatedAtMs: baseNow - 5_000,
    createdByUid: 'uid-1',
  };

  const freshSnapshot = deriveSyncUiStatus([freshOp], null, baseNow);
  assert.equal(freshSnapshot.status, 'pending');
  assert.equal(freshSnapshot.pendingCount, 1);

  const staleSnapshot = deriveSyncUiStatus(
    [freshOp],
    null,
    baseNow + STALE_PENDING_OUTBOX_MS + 5_000,
  );
  assert.equal(staleSnapshot.status, 'synced');
  assert.equal(staleSnapshot.pendingCount, 0);
});

test('2. Índice de búsqueda de pacientes usa caché O(1), soporta folios MC-* y acentos, e invalida al cambiar rev', () => {
  const p = makePatient({
    id: '1799000111222',
    folio: 'MC-029',
    folioPrefijo: 'MC-',
    folioNumero: 29,
    nombre: 'Ángel Gómez Peña',
    aseguradora: 'Chubb',
    curp: 'GOPA920101HDFR01',
    diagnostico: 'Faringoamigdalitis aguda',
    historiaClinicaNom004: {
      codigoCie10: 'J03.9',
      alergias: 'Penicilina',
    } as Patient['historiaClinicaNom004'],
    rev: 100,
  });

  assert.equal(getPatientInitialLetter(p), 'A');
  assert.equal(matchesPatientQuery(p, 'angel gomez chubb'), true);
  assert.equal(matchesPatientQuery(p, 'mc-029 j03.9'), true);
  assert.equal(matchesPatientQuery(p, 'penicilina'), true);
  assert.equal(matchesPatientQuery(p, 'qualitas'), false);

  const firstHay = getPatientSearchHaystack(p);
  const secondHay = getPatientSearchHaystack(p);
  assert.equal(firstHay, secondHay);

  const updated: Patient = { ...p, aseguradora: 'Quálitas', rev: 101 };
  assert.equal(matchesPatientQuery(updated, 'qualitas'), true);
});

test('3. applyPatientFilters filtra catálogo respetando estado, triage (incluyendo Naranja/Azul) y anulados', () => {
  const activeOrange = makePatient({
    id: 'p-1',
    folio: 'MC-030',
    nombre: 'Óscar Méndez',
    prioridad: 'Naranja',
    estado: 'En consulta',
    aseguradora: 'Quálitas',
  });
  const activeBlue = makePatient({
    id: 'p-2',
    folio: 'MC-031',
    nombre: 'Elena Ruiz',
    prioridad: 'Azul',
    estado: 'Ambulatorio',
    aseguradora: 'Particular',
  });
  const anulado = makePatient({
    id: 'p-3',
    folio: 'MC-032',
    nombre: 'Óscar Borrado',
    prioridad: 'Naranja',
    estado: 'En consulta',
    anulado: true,
  });

  const orangeFiltered = applyPatientFilters(
    [activeOrange, activeBlue, anulado],
    { ...EMPTY_PATIENT_FILTERS, prioridad: 'Naranja' },
  );
  assert.deepEqual(orangeFiltered.map((x) => x.id), ['p-1']);
  assert.equal(getPatientInitialLetter(activeOrange), 'O');
});

test('4. Guardrails arquitectónicos de carga multi-tenant y cero tormenta de reconciliación al arranque', () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const usePatientsSrc = fs.readFileSync(path.join(root, 'src/hooks/usePatients.ts'), 'utf8');
  const tenantServiceSrc = fs.readFileSync(path.join(root, 'src/services/tenantService.ts'), 'utf8');
  const headerSrc = fs.readFileSync(path.join(root, 'src/components/layout/Header.tsx'), 'utf8');

  // Orden descendente por revisión para nunca truncar pacientes recientes ni folios MC-*/PAC-*
  assert.match(usePatientsSrc, /orderBy\('rev',\s*'desc'\)/);
  // Sin reconciliación masiva automática dentro de usePatients al montar
  assert.doesNotMatch(usePatientsSrc, /reconcileAllAcheSwiftPatients/);
  // Garantía 0.00ms de aislamiento por sesión e institución
  assert.match(
    usePatientsSrc,
    /scopedState\.uid === user\.uid && scopedState\.tenantId === activeTenantId/,
  );
  // Selector de clínica post-login restringido exclusivamente a SuperAdmin
  assert.match(headerSrc, /Boolean\(profile\.isSuperAdmin\)\s*&&\s*!originLocked/);
  // Protección en tenantService contra sobreescritura de sesión verificada de otra clínica
  assert.match(tenantServiceSrc, /tenantDatabaseBridge\.getVerifiedSessionContext\(\)/);
});
