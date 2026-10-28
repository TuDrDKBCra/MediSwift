import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import * as E from '../src/engine/insurance/index.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const app = initializeApp({
  credential: applicationDefault(),
  projectId: 'mediswift-hospital'
});
const d = getFirestore(app);

async function run() {
  console.log('--- Iniciando migración de aseguradoras en Firestore (mediswift-hospital) ---');
  
  // 1. Cargar legado actual
  const legacySnap = await d.doc('settings/aseguradoras').get();
  if (!legacySnap.exists) {
    throw new Error('No se encontró el documento settings/aseguradoras en Firestore.');
  }
  const legacyData = legacySnap.data();
  const legacyInsurers = Array.isArray(legacyData?.insurers) ? legacyData.insurers : [];
  console.log(`Leídos ${legacyInsurers.length} aseguradoras desde settings/aseguradoras.`);

  const now = Date.now();
  const stamp = new Date(now).toISOString().replace(/[:.]/g, '-');

  // 2. Crear respaldo en settings_backup
  await d.doc(`settings_backup/aseguradoras_${stamp}`).set({
    insurers: legacyInsurers,
    backedUpAt: now,
    note: 'Respaldo automático previo a migración del motor de aseguradoras'
  });
  console.log(`Respaldo creado en settings_backup/aseguradoras_${stamp}`);

  // 3. Planificar migración con el motor
  const plan = E.planMigration(legacyInsurers, { now });
  console.log('Reporte del plan:', JSON.stringify(plan.report, null, 2));

  // 4. Leer existentes para evitar sobreescritura accidental
  const existing = { insurers: new Map(), formats: new Map(), versions: new Set() };
  for (const s of (await d.collection('insurers').get()).docs) existing.insurers.set(s.id, s.data());
  for (const s of (await d.collectionGroup('formats').get()).docs) existing.formats.set(`${s.ref.parent.parent.id}/${s.id}`, s.data());
  for (const s of (await d.collectionGroup('versions').get()).docs) {
    const f = s.ref.parent.parent; existing.versions.add(`${f.parent.parent.id}/${f.id}/${s.id}`);
  }

  // 5. Reconciliar operaciones
  const ops = E.reconcileMigration(plan, existing);
  const tally = ops.reduce((a, o) => ((a[`${o.kind}:${o.decision}`] = (a[`${o.kind}:${o.decision}`] ?? 0) + 1), a), {});
  console.log('Operaciones a ejecutar:', tally);

  // Marcar estado en progreso
  await d.doc('settings/insurers_migration').set({
    status: 'migrating',
    startedAt: now,
    schemaVersion: E.ENGINE_SCHEMA_VERSION
  }, { merge: true });

  const clean = (o) => JSON.parse(JSON.stringify(o));
  let written = 0;

  for (const op of ops) {
    if (op.decision === 'noop' || op.decision === 'skip-edited') continue;
    const ref = d.doc(op.path);

    if (op.kind === 'version' || op.kind === 'history') {
      let created = true;
      await ref.create(clean(op.data)).catch((e) => {
        if (e.code !== 6) throw e; // ALREADY_EXISTS
        created = false;
      });
      if (!created) continue;
    } else {
      await ref.set(clean(op.data), { merge: true });
    }
    written++;
    console.log(`[${written}/${ops.length}] Guardado: ${op.path}`);
  }

  // 6. Marcar estado completado
  await d.doc('settings/insurers_migration').set({
    status: 'done',
    startedAt: now,
    completedAt: Date.now(),
    schemaVersion: E.ENGINE_SCHEMA_VERSION,
    legacyReadOnlyUntil: now + (90 * 24 * 60 * 60 * 1000) // 90 días
  }, { merge: true });

  console.log(`\n¡Migración completada con éxito! Se escribieron ${written} documentos.`);
}

run().catch((err) => {
  console.error('Error durante la migración:', err);
  process.exit(1);
});
