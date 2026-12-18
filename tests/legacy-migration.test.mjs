import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore, Timestamp, GeoPoint } from 'firebase-admin/firestore';
import { runLegacyMigration } from '../scripts/migrate-legacy-collections.mjs';
import { decodeFirestoreValue } from '../scripts/legacy-migration/rules.mjs';

const EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8088';
process.env.FIRESTORE_EMULATOR_HOST = EMULATOR_HOST;

const PROJECT_ID = 'mediswift-hospital';

function getTestDb() {
  const name = 'legacy-migration-test-runner';
  let app = getApps().find((a) => a.name === name);
  if (!app) {
    app = initializeApp({ projectId: PROJECT_ID }, name);
  }
  return getFirestore(app);
}

const db = getTestDb();

async function clearEmulatorDatabase() {
  const url = `http://${EMULATOR_HOST}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
  const res = await fetch(url, { method: 'DELETE' });
  assert.equal(res.ok, true, `No se pudo limpiar emulador Firestore (${res.status})`);
}

async function seedInstitutions(ids = ['medicaciudad', 'mediswift-flagship', 'nueva-cl-nica']) {
  for (const id of ids) {
    await db.doc(`institutions/${id}`).set({ id, name: `Clínica ${id}`, active: true });
  }
}

beforeEach(async () => {
  await clearEmulatorDatabase();
  await seedInstitutions();
});

test('1. Backup exporta colecciones legadas, destinos y subcolecciones con manifiesto SHA-256 verificable', async () => {
  const createdTs = Timestamp.fromMillis(1765000000123);
  await db.doc('patients/p-bak-1').set({
    id: 'p-bak-1',
    nombre: 'Paciente Respaldo',
    rev: 2,
    createdAt: createdTs,
    coords: new GeoPoint(19.4326, -99.1332),
  });
  await db.doc('patients/p-bak-1/clinicalNotes/note-1').set({
    id: 'note-1',
    tipo: 'evolucion',
    signedAt: createdTs,
  });
  await db.doc('institutions/medicaciudad/patients/p-dest-1').set({
    id: 'p-dest-1',
    nombre: 'Paciente Destino Previo',
    institutionId: 'medicaciudad',
    updatedAt: createdTs,
  });

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-mig-bak-'));
  try {
    const res = await runLegacyMigration({
      project: PROJECT_ID,
      mode: 'backup',
      db,
      backupDir: tmpDir,
      quiet: true,
    });

    assert.equal(res.ok, true);
    assert.equal(fs.existsSync(res.manifestPath), true);

    const manifestDir = path.dirname(res.manifestPath);
    const manifest = JSON.parse(fs.readFileSync(res.manifestPath, 'utf8'));
    assert.equal(manifest.projectId, PROJECT_ID);
    assert.equal(manifest.collectionCounts.patients, 1);
    assert.equal(manifest.destinationCounts.medicaciudad, 1);

    for (const [relFile, expectedHash] of Object.entries(manifest.checksums)) {
      const text = fs.readFileSync(path.join(manifestDir, relFile), 'utf8');
      const actualHash = crypto.createHash('sha256').update(text, 'utf8').digest('hex');
      assert.equal(actualHash, expectedHash, `SHA-256 inválido en ${relFile}`);
    }

    const exportedPatients = JSON.parse(
      fs.readFileSync(path.join(manifestDir, 'collections/patients.json'), 'utf8'),
    );
    assert.equal(exportedPatients.length, 1);
    assert.equal(exportedPatients[0].subdocs.length, 1);
    const decoded = decodeFirestoreValue(exportedPatients[0].data, { Timestamp, GeoPoint, db });
    assert.equal(decoded.createdAt instanceof Timestamp, true);
    assert.equal(decoded.createdAt.toMillis(), createdTs.toMillis());
    assert.equal(decoded.coords instanceof GeoPoint, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('2. Dry-run evalúa el plan sin escribir un solo documento en destino', async () => {
  await db.doc('patients/p-dry-1').set({ id: 'p-dry-1', nombre: 'Paciente Dry 1' });
  await db.doc('patients/p-dry-1/clinicalNotes/n-dry').set({ id: 'n-dry', texto: 'Nota dry' });

  const dryRes = await runLegacyMigration({
    project: PROJECT_ID,
    mode: 'dry-run',
    db,
    quiet: true,
  });

  assert.equal(dryRes.ok, true);
  assert.equal(dryRes.totals.CREATE, 1);
  assert.equal(dryRes.totals.subdocsCREATE, 1);
  assert.equal(dryRes.plannedWrites, 2);

  const destSnap = await db.collection('institutions/medicaciudad/patients').get();
  assert.equal(destSnap.empty, true, 'dry-run jamás debe escribir en destino');
});

test('3. Apply preserva ID, todos los campos, rev, auditoría, soft-delete, Timestamps y subcolecciones recursivas', async () => {
  const deletedAt = Timestamp.fromMillis(1766001234567);
  const signedAt = Timestamp.fromMillis(1765999000000);

  await db.doc('patients/p-fidelity-1').set({
    id: 'p-fidelity-1',
    nombre: 'Gómez Ríos, Valeria',
    fechaNacimiento: '1992-04-12',
    rev: 4,
    anulado: true,
    deleted: true,
    deletedBy: 'admin-1',
    deletedAt,
    auditLog: [
      { action: 'CREATE', by: 'recep-1', at: '2026-01-10T10:00:00Z' },
      { action: 'SOFT_DELETE', by: 'admin-1', at: '2026-01-11T12:00:00Z' },
    ],
    historiaClinicaNom004: { motivoConsulta: 'Cefalea intensa', codigoCie10: 'R51' },
  });
  await db.doc('patients/p-fidelity-1/clinicalNotes/nota-1').set({
    id: 'nota-1',
    tipo: 'urgencias',
    signedAt,
    signedBy: 'Dr. Ortega',
  });
  await db.doc('patients/p-fidelity-1/clinicalDocuments/doc-1').set({
    id: 'doc-1',
    tipo: 'consentimiento',
    createdAt: signedAt,
  });
  await db.doc('insurers/qualitas').set({ id: 'qualitas', nombre: 'Quálitas', rev: 2 });
  await db.doc('insurers/qualitas/formats/informe-medico').set({ id: 'informe-medico', currentVersion: 3 });
  await db.doc('insurers/qualitas/formats/informe-medico/versions/3').set({ version: 3, status: 'published' });

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-mig-fid-'));
  try {
    const bak = await runLegacyMigration({ project: PROJECT_ID, mode: 'backup', db, backupDir: tmpDir, quiet: true });
    const apply = await runLegacyMigration({
      project: PROJECT_ID,
      mode: 'apply',
      db,
      backupManifest: bak.manifestPath,
      confirmApply: true,
      quiet: true,
    });

    assert.equal(apply.ok, true);
    assert.equal(apply.writesExecuted, 6);

    const destPatient = await db.doc('institutions/medicaciudad/patients/p-fidelity-1').get();
    assert.equal(destPatient.exists, true);
    const pData = destPatient.data();
    assert.equal(pData.id, 'p-fidelity-1');
    assert.equal(pData.institutionId, 'medicaciudad');
    assert.equal(pData.rev, 4);
    assert.equal(pData.anulado, true);
    assert.equal(pData.deleted, true);
    assert.equal(pData.deletedBy, 'admin-1');
    assert.equal(pData.deletedAt instanceof Timestamp, true);
    assert.equal(pData.deletedAt.toMillis(), deletedAt.toMillis());
    assert.equal(pData.auditLog.length, 2);
    assert.equal(pData.historiaClinicaNom004.motivoConsulta, 'Cefalea intensa');

    const destNote = await db.doc('institutions/medicaciudad/patients/p-fidelity-1/clinicalNotes/nota-1').get();
    assert.equal(destNote.exists, true);
    assert.equal(destNote.data().signedAt.toMillis(), signedAt.toMillis());

    const destDoc = await db.doc('institutions/medicaciudad/patients/p-fidelity-1/clinicalDocuments/doc-1').get();
    assert.equal(destDoc.exists, true);

    const destInsVersion = await db
      .doc('institutions/medicaciudad/insurers/qualitas/formats/informe-medico/versions/3')
      .get();
    assert.equal(destInsVersion.exists, true);
    assert.equal(destInsVersion.data().status, 'published');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('4. Resolución de duplicados: no degrada rev/timestamp, respeta idénticos y bloquea colisión de identidad', async () => {
  const olderTs = Timestamp.fromMillis(1760000000000);
  const newerTs = Timestamp.fromMillis(1765000000000);

  // Caso A: destino más nuevo (rev 5 > rev 2) -> SKIP_TARGET_NEWER
  await db.doc('patients/p-newer-target').set({
    id: 'p-newer-target',
    nombre: 'López Pérez, Carlos',
    rev: 2,
    diagnostico: 'Versión antigua',
    updatedAt: olderTs,
  });
  await db.doc('institutions/medicaciudad/patients/p-newer-target').set({
    id: 'p-newer-target',
    nombre: 'López Pérez, Carlos',
    institutionId: 'medicaciudad',
    rev: 5,
    diagnostico: 'Versión actualizada en destino',
    updatedAt: newerTs,
  });

  // Caso B: origen más nuevo para mismo paciente (rev 7 > rev 3) -> UPDATE_NEWER
  await db.doc('patients/p-newer-source').set({
    id: 'p-newer-source',
    nombre: 'Sánchez Díaz, Elena',
    fechaNacimiento: '1988-07-20',
    rev: 7,
    diagnostico: 'Versión más reciente en origen',
    updatedAt: newerTs,
  });
  await db.doc('institutions/medicaciudad/patients/p-newer-source').set({
    id: 'p-newer-source',
    nombre: 'Sánchez Díaz, Elena',
    fechaNacimiento: '1988-07-20',
    institutionId: 'medicaciudad',
    rev: 3,
    diagnostico: 'Versión vieja en destino',
    updatedAt: olderTs,
  });

  // Caso C: mismo ID pero personas distintas -> CONFLICT_IDENTITY_MISMATCH (sin rellenar campos vacíos)
  await db.doc('patients/p-collision').set({
    id: 'p-collision',
    nombre: 'María Fernanda Ruiz',
    fechaNacimiento: '1985-05-05',
    telefono: '5511223344',
    rev: 99,
  });
  await db.doc('institutions/medicaciudad/patients/p-collision').set({
    id: 'p-collision',
    nombre: 'Juan Alberto Torres',
    fechaNacimiento: '1990-01-01',
    institutionId: 'medicaciudad',
    alergias: 'Penicilina',
    telefono: '',
    rev: 1,
  });

  // Caso D: idéntico -> SKIP_IDENTICAL
  await db.doc('patients/p-same').set({
    id: 'p-same',
    nombre: 'Idéntico Uno',
    rev: 2,
  });
  await db.doc('institutions/medicaciudad/patients/p-same').set({
    id: 'p-same',
    nombre: 'Idéntico Uno',
    institutionId: 'medicaciudad',
    rev: 2,
  });

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-mig-dup-'));
  try {
    const bak = await runLegacyMigration({ project: PROJECT_ID, mode: 'backup', db, backupDir: tmpDir, quiet: true });
    const apply = await runLegacyMigration({
      project: PROJECT_ID,
      mode: 'apply',
      db,
      backupManifest: bak.manifestPath,
      confirmApply: true,
      quiet: true,
    });

    assert.equal(apply.totals.SKIP_TARGET_NEWER, 1);
    assert.equal(apply.totals.UPDATE_NEWER, 1);
    assert.equal(apply.totals.CONFLICT_IDENTITY_MISMATCH, 1);
    assert.equal(apply.totals.SKIP_IDENTICAL, 1);
    assert.equal(apply.writesExecuted, 1);

    const targetNewer = (await db.doc('institutions/medicaciudad/patients/p-newer-target').get()).data();
    assert.equal(targetNewer.rev, 5);
    assert.equal(targetNewer.diagnostico, 'Versión actualizada en destino');

    const sourceNewer = (await db.doc('institutions/medicaciudad/patients/p-newer-source').get()).data();
    assert.equal(sourceNewer.rev, 7);
    assert.equal(sourceNewer.diagnostico, 'Versión más reciente en origen');

    const collisionDest = (await db.doc('institutions/medicaciudad/patients/p-collision').get()).data();
    assert.equal(collisionDest.nombre, 'Juan Alberto Torres');
    assert.equal(collisionDest.alergias, 'Penicilina');
    assert.equal(collisionDest.telefono, '', 'Jamás debe copiar campos de otro paciente sobre campos vacíos');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('5. Guardia cross-tenant bloquea copia de paciente existente en otra clínica y sí migra colección propia no conflictiva', async () => {
  await db.doc('institutions/medicaciudad/patients/p-mc-1').set({
    id: 'p-mc-1',
    nombre: 'Paciente Exclusivo MC',
    institutionId: 'medicaciudad',
  });
  await db.doc('hosp_nueva-cl-nica_patients/p-mc-1').set({
    id: 'p-mc-1',
    nombre: 'Fuga Histórica MC en prefijo nueva-cl-nica',
  });
  await db.doc('hosp_nueva-cl-nica_meds/med-nc-1').set({
    id: 'med-nc-1',
    nombre: 'Paracetamol 500mg',
    stock: 40,
  });

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-mig-cross-'));
  try {
    const bak = await runLegacyMigration({ project: PROJECT_ID, mode: 'backup', db, backupDir: tmpDir, quiet: true });
    const apply = await runLegacyMigration({
      project: PROJECT_ID,
      mode: 'apply',
      db,
      backupManifest: bak.manifestPath,
      confirmApply: true,
      quiet: true,
    });

    assert.equal(apply.totals.CONFLICT_CROSS_TENANT_DUPLICATE, 1);
    assert.equal(apply.totals.CREATE, 1);
    assert.equal(apply.writesExecuted, 1);

    const leakedPatients = await db.collection('institutions/nueva-cl-nica/patients').get();
    assert.equal(leakedPatients.empty, true, 'nueva-cl-nica/patients no debe recibir registros filtrados de medicaciudad');

    const ownMed = await db.doc('institutions/nueva-cl-nica/meds/med-nc-1').get();
    assert.equal(ownMed.exists, true);
    assert.equal(ownMed.data().institutionId, 'nueva-cl-nica');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('6. Enrutamiento de colecciones operativas y prefijos (cola_recepcion, meds, staff, users)', async () => {
  await db.doc('cola_recepcion/q-1').set({ id: 'q-1', paciente: 'En Cola', institutionId: 'medicaciudad' });
  await db.doc('mediswift_meds/m-fl-1').set({ id: 'm-fl-1', nombre: 'Ibuprofeno' });
  await db.doc('staff/s-mc-1').set({ id: 's-mc-1', nombre: 'Dr. Base' });
  await db.doc('users/u-1').set({ uid: 'u-1', role: 'medico', activo: true, institutionId: 'mediswift-flagship' });

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-mig-ops-'));
  try {
    const bak = await runLegacyMigration({ project: PROJECT_ID, mode: 'backup', db, backupDir: tmpDir, quiet: true });
    const apply = await runLegacyMigration({
      project: PROJECT_ID,
      mode: 'apply',
      db,
      backupManifest: bak.manifestPath,
      confirmApply: true,
      quiet: true,
    });

    assert.equal(apply.writesExecuted, 4);
    assert.equal((await db.doc('institutions/medicaciudad/ache_queue/q-1').get()).exists, true);
    assert.equal((await db.doc('institutions/mediswift-flagship/meds/m-fl-1').get()).exists, true);
    assert.equal((await db.doc('institutions/medicaciudad/staff/s-mc-1').get()).exists, true);
    assert.equal((await db.doc('institutions/mediswift-flagship/employees/u-1').get()).exists, true);
    // La colección origen /users se conserva intacta para login global
    assert.equal((await db.doc('users/u-1').get()).exists, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('7. Idempotencia en doble ejecución de apply y conciliación verify (detecta faltantes)', async () => {
  await db.doc('patients/p-idem-1').set({ id: 'p-idem-1', nombre: 'Paciente Idem', rev: 1 });
  await db.doc('meds/med-idem-1').set({ id: 'med-idem-1', nombre: 'Omeprazol', stock: 12 });

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-mig-idem-'));
  try {
    const bak = await runLegacyMigration({ project: PROJECT_ID, mode: 'backup', db, backupDir: tmpDir, quiet: true });
    const run1 = await runLegacyMigration({
      project: PROJECT_ID,
      mode: 'apply',
      db,
      backupManifest: bak.manifestPath,
      confirmApply: true,
      quiet: true,
    });
    assert.equal(run1.writesExecuted, 2);

    const run2 = await runLegacyMigration({
      project: PROJECT_ID,
      mode: 'apply',
      db,
      backupManifest: bak.manifestPath,
      confirmApply: true,
      quiet: true,
    });
    assert.equal(run2.writesExecuted, 0, 'La segunda ejecución debe ser 100% idempotente (0 escrituras)');
    assert.equal(run2.totals.SKIP_IDENTICAL, 2);

    const verifyOk = await runLegacyMigration({ project: PROJECT_ID, mode: 'verify', db, quiet: true });
    assert.equal(verifyOk.ok, true);
    assert.equal(verifyOk.verified, true);
    assert.equal(verifyOk.pendingWrites, 0);

    // Borrar intencionalmente un registro en destino y comprobar que verify lo detecta
    await db.doc('institutions/medicaciudad/meds/med-idem-1').delete();
    const verifyMissing = await runLegacyMigration({ project: PROJECT_ID, mode: 'verify', db, quiet: true });
    assert.equal(verifyMissing.ok, false);
    assert.equal(verifyMissing.verified, false);
    assert.equal(verifyMissing.pendingWrites, 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('8. Rollback desde respaldo restaura estado exacto previo (dry-run vs confirm-rollback) con Timestamps nativos', async () => {
  const preTs = Timestamp.fromMillis(1764000000999);
  await db.doc('institutions/medicaciudad/patients/p-existing').set({
    id: 'p-existing',
    nombre: 'Existente Antes',
    institutionId: 'medicaciudad',
    rev: 1,
    updatedAt: preTs,
  });
  await db.doc('patients/p-existing').set({
    id: 'p-existing',
    nombre: 'Existente Antes',
    rev: 3,
    updatedAt: Timestamp.fromMillis(1766000000000),
  });
  await db.doc('patients/p-added').set({
    id: 'p-added',
    nombre: 'Nuevo En Migración',
    rev: 1,
  });

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-mig-rb-'));
  try {
    const bak = await runLegacyMigration({ project: PROJECT_ID, mode: 'backup', db, backupDir: tmpDir, quiet: true });
    const apply = await runLegacyMigration({
      project: PROJECT_ID,
      mode: 'apply',
      db,
      backupManifest: bak.manifestPath,
      confirmApply: true,
      quiet: true,
    });
    assert.equal(apply.writesExecuted, 2);
    assert.equal((await db.doc('institutions/medicaciudad/patients/p-added').get()).exists, true);
    assert.equal((await db.doc('institutions/medicaciudad/patients/p-existing').get()).data().rev, 3);

    // Rollback en modo simulación no altera nada
    const rbDry = await runLegacyMigration({
      project: PROJECT_ID,
      mode: 'rollback',
      db,
      backupManifest: bak.manifestPath,
      confirmRollback: false,
      quiet: true,
    });
    assert.equal(rbDry.plannedOps, 2);
    assert.equal(rbDry.writesExecuted, 0);
    assert.equal((await db.doc('institutions/medicaciudad/patients/p-added').get()).exists, true);

    // Rollback confirmado revierte actualización y elimina creados por migración
    const rbApply = await runLegacyMigration({
      project: PROJECT_ID,
      mode: 'rollback',
      db,
      backupManifest: bak.manifestPath,
      confirmRollback: true,
      quiet: true,
    });
    assert.equal(rbApply.writesExecuted, 2);
    assert.equal((await db.doc('institutions/medicaciudad/patients/p-added').get()).exists, false);

    const restored = (await db.doc('institutions/medicaciudad/patients/p-existing').get()).data();
    assert.equal(restored.rev, 1);
    assert.equal(restored.updatedAt instanceof Timestamp, true);
    assert.equal(restored.updatedAt.toMillis(), preTs.toMillis());
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('9. Epoch rev vs updatedAtMs y fusión no destructiva de campos HIS', async () => {
  // Caso 9A: origen con rev epoch ligeramente mayor pero updatedAt más viejo que destino -> SKIP_TARGET_NEWER sin tocar campos HIS
  await db.doc('hc_pacientes_global/p-epoch-stale').set({
    id: 'p-epoch-stale',
    nombre: 'Pacheco Mora, Lucía',
    rev: 1795949601736,
    updatedAt: Timestamp.fromMillis(1795949622258),
    dx: 'Dx legado anterior',
  });
  await db.doc('institutions/medicaciudad/patients/p-epoch-stale').set({
    id: 'p-epoch-stale',
    nombre: 'Pacheco Mora, Lucía',
    institutionId: 'medicaciudad',
    rev: 1795949427094,
    updatedAt: Timestamp.fromMillis(1797453642935),
    dx: 'Dx HIS actualizado',
    historiaClinicaNom004: { motivoConsulta: 'Control postoperatorio', codigoCie10: 'Z09' },
    signosVitales: { fc: 76, ta: '120/80' },
    bitacora: [{ action: 'EDIT', by: 'Dra. Nora' }],
  });

  // Caso 9B: origen genuinamente más reciente -> UPDATE_NEWER preservando llaves HIS y campos no vacíos
  await db.doc('hc_pacientes_global/p-epoch-newer').set({
    id: 'p-epoch-newer',
    nombre: 'Ríos Vega, Mario',
    rev: 1799000000000,
    updatedAt: Timestamp.fromMillis(1799000000000),
    dx: 'Dx actualizado',
    telefono: '',
  });
  await db.doc('institutions/medicaciudad/patients/p-epoch-newer').set({
    id: 'p-epoch-newer',
    nombre: 'Ríos Vega, Mario',
    institutionId: 'medicaciudad',
    rev: 1797000000000,
    updatedAt: Timestamp.fromMillis(1797000000000),
    dx: 'Dx previo',
    telefono: '5512345678',
    historiaClinicaNom004: { motivoConsulta: 'Dolor' },
    signosVitales: { fc: 80 },
  });

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-mig-epoch-'));
  try {
    const bak = await runLegacyMigration({ project: PROJECT_ID, mode: 'backup', db, backupDir: tmpDir, quiet: true });
    const apply = await runLegacyMigration({
      project: PROJECT_ID,
      mode: 'apply',
      db,
      backupManifest: bak.manifestPath,
      confirmApply: true,
      quiet: true,
    });

    assert.equal(apply.totals.SKIP_TARGET_NEWER, 1);
    assert.equal(apply.totals.UPDATE_NEWER, 1);
    assert.equal(apply.writesExecuted, 1);

    const staleDest = (await db.doc('institutions/medicaciudad/patients/p-epoch-stale').get()).data();
    assert.equal(staleDest.dx, 'Dx HIS actualizado');
    assert.equal(staleDest.historiaClinicaNom004.motivoConsulta, 'Control postoperatorio');
    assert.equal(staleDest.signosVitales.fc, 76);
    assert.equal(staleDest.bitacora.length, 1);

    const newerDest = (await db.doc('institutions/medicaciudad/patients/p-epoch-newer').get()).data();
    assert.equal(newerDest.dx, 'Dx actualizado');
    assert.equal(newerDest.telefono, '5512345678', 'Vacío en origen no debe borrar dato poblado en destino');
    assert.equal(newerDest.historiaClinicaNom004.motivoConsulta, 'Dolor', 'Debe conservar historiaClinicaNom004 existente');
    assert.equal(newerDest.signosVitales.fc, 80, 'Debe conservar signosVitales existentes');

    // Idempotencia y conciliación limpia tras UPDATE_NEWER fusionado
    const apply2 = await runLegacyMigration({
      project: PROJECT_ID,
      mode: 'apply',
      db,
      backupManifest: bak.manifestPath,
      confirmApply: true,
      quiet: true,
    });
    assert.equal(apply2.writesExecuted, 0);

    const verify = await runLegacyMigration({ project: PROJECT_ID, mode: 'verify', db, quiet: true });
    assert.equal(verify.ok, true);
    assert.equal(verify.verified, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
