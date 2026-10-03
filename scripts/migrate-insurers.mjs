// Migración idempotente settings/aseguradoras → colecciones insurers/** (motor de aseguradoras, Hito A).
//
//   Simulación (por defecto, NO escribe nada, NO toca Firestore):
//     npx tsx scripts/migrate-insurers.mjs --input /ruta/aseguradoras-export.json
//     (el JSON es el documento exportado: { "insurers": [...] } o directamente el arreglo)
//     Sin --input usa el catálogo de 8 aseguradoras + mapas de fábrica (migración "en blanco").
//
//   Aplicar SOLO contra el EMULADOR de Firestore:
//     FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npx tsx scripts/migrate-insurers.mjs --apply [--input ...]
//     Sin --input, lee settings/aseguradoras del emulador. Con FIRESTORE_EMULATOR_HOST ausente, --apply se RECHAZA
//     (este script nunca escribe en producción). Antes de escribir guarda respaldo de settings/aseguradoras
//     (settings_backup/aseguradoras_<ts> y scripts/out/) y marca settings/insurers_migration.
//
// Corte (solo emulador): --apply --cutover → status 'cutover'; el documento legado queda 90 días SOLO LECTURA
//   (settings/insurers_migration.legacyReadOnlyUntil = +90 d); retirarlo después exige autorización explícita.
// Idempotente: reejecutar no duplica ni pisa ediciones (rev > 1 → "skip-edited"); las versiones son append-only.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as E from '../src/engine/insurance/index.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const val = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const apply = flag('--apply');
const input = val('--input');
const emu = process.env.FIRESTORE_EMULATOR_HOST;

if (apply && !emu) {
  console.error('✗ --apply requiere FIRESTORE_EMULATOR_HOST (solo emulador). Este script nunca escribe en producción.');
  process.exit(2);
}
if (apply && /firebaseio\.com|googleapis\.com/.test(emu)) {
  console.error('✗ FIRESTORE_EMULATOR_HOST no parece un emulador local.'); process.exit(2);
}

let db;
async function getDb() {
  if (db) return db;
  const { initializeApp, getApps } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');
  if (!getApps().length) initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'demo-insurer-engine' });
  db = getFirestore();
  return db;
}

async function loadLegacy() {
  if (input) {
    const raw = JSON.parse(fs.readFileSync(path.resolve(input), 'utf8'));
    return Array.isArray(raw) ? raw : (raw.insurers ?? []);
  }
  if (emu) {
    const snap = await (await getDb()).doc('settings/aseguradoras').get();
    return snap.exists ? (snap.data().insurers ?? []) : [];
  }
  return [];
}

const legacy = await loadLegacy();
const now = Date.now();
const plan = E.planMigration(legacy, { now });
console.log('— Informe del plan —');
console.log(JSON.stringify(plan.report, null, 2));

let existing = { insurers: new Map(), formats: new Map(), versions: new Set() };
if (emu) {
  const d = await getDb();
  for (const s of (await d.collection('insurers').get()).docs) existing.insurers.set(s.id, s.data());
  for (const s of (await d.collectionGroup('formats').get()).docs) existing.formats.set(`${s.ref.parent.parent.id}/${s.id}`, s.data());
  for (const s of (await d.collectionGroup('versions').get()).docs) {
    const f = s.ref.parent.parent; existing.versions.add(`${f.parent.parent.id}/${f.id}/${s.id}`);
  }
}
const ops = E.reconcileMigration(plan, existing);
const tally = ops.reduce((a, o) => ((a[`${o.kind}:${o.decision}`] = (a[`${o.kind}:${o.decision}`] ?? 0) + 1), a), {});
console.log('— Operaciones —'); console.log(tally);

if (!apply) {
  console.log('\nSimulación: no se escribió nada. Para aplicar en el emulador: FIRESTORE_EMULATOR_HOST=… --apply');
  process.exit(0);
}

const d = await getDb();
const stamp = new Date(now).toISOString().replace(/[:.]/g, '-');
const outDir = path.join(root, 'scripts/out'); fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, `aseguradoras-backup-${stamp}.json`), JSON.stringify(legacy, null, 2));
await d.doc(`settings_backup/aseguradoras_${stamp}`).set({ insurers: legacy, backedUpAt: now, note: 'respaldo previo a migración del motor' });
await d.doc('settings/insurers_migration').set({ status: 'migrating', startedAt: now, schemaVersion: E.ENGINE_SCHEMA_VERSION }, { merge: true });

const clean = (o) => JSON.parse(JSON.stringify(o));
let written = 0;
for (const op of ops) {
  if (op.decision === 'noop' || op.decision === 'skip-edited') continue;
  const ref = d.doc(op.path);
  if (op.kind === 'version' || op.kind === 'history') {
    // append-only (las reglas prohíben update): si ya existe (ALREADY_EXISTS = 6) no se reescribe ni cambia su fecha
    let created = true;
    await ref.create(clean(op.data)).catch((e) => { if (e.code !== 6) throw e; created = false; });
    if (!created) continue;
  } else await ref.set(clean(op.data), { merge: false });
  written += 1;
}
await d.doc('settings/insurers_migration').set({ status: 'dual_read', finishedAt: Date.now(), written }, { merge: true });
console.log(`✓ Escritas ${written} operaciones en el emulador. Estado: dual_read (la app lee colecciones y mantiene compatibilidad).`);
if (flag('--cutover')) {
  const ret = E.legacyRetention(Date.now());
  await d.doc('settings/insurers_migration').set({ status: 'cutover', cutoverAt: ret.cutoverAt, legacyReadOnlyUntil: ret.readOnlyUntil, legacyRetentionDays: E.LEGACY_RETENTION_DAYS }, { merge: true });
  console.log(`✓ Corte registrado. settings/aseguradoras queda SOLO LECTURA ${E.LEGACY_RETENTION_DAYS} días (hasta ${new Date(ret.readOnlyUntil).toISOString().slice(0, 10)}).`);
}
