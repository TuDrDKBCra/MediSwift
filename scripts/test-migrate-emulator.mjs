// Migración settings/aseguradoras → colecciones contra el EMULADOR de Firestore (nunca producción).
//   firebase emulators:exec --only firestore --project demo-test --config scripts/emulator/firebase.test.json \
//     "npx tsx scripts/test-migrate-emulator.mjs"
// Siembra un settings/aseguradoras de ejemplo, corre scripts/migrate-insurers.mjs --apply varias veces y verifica:
// idempotencia, no pisar ediciones, respaldo, y que Quálitas/Chubb llenan igual antes y después de migrar.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PDFDocument } from 'pdf-lib';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import * as E from '../src/engine/insurance/index.ts';
import { fillLegacyBindings, fillBuiltinInsurerPdf, fillFieldsForPatient } from '../src/insurance/fillInsurerPdf.ts';
import { GOLDEN_PATIENT, GOLDEN_PROFILE } from './fixtures/insurerGolden.ts';
import { QUALITAS_FIELD_MAP, CHUBB_FIELD_MAP } from '../src/utils/informeHcMap.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EMU = process.env.FIRESTORE_EMULATOR_HOST;
if (!EMU || /googleapis|firebaseio/.test(EMU)) { console.error('✗ requiere FIRESTORE_EMULATOR_HOST local (emulators:exec)'); process.exit(2); }
process.env.GCLOUD_PROJECT = 'demo-test';
if (!getApps().length) initializeApp({ projectId: 'demo-test' });
const db = getFirestore();
const pdf = (n) => new Uint8Array(fs.readFileSync(path.join(root, 'public/pdfs', n)));

let pass = 0; const fails = [];
async function t(name, fn) { try { await fn(); pass += 1; console.log('  ✓', name); } catch (e) { fails.push(name); console.log('  ✗', name, '\n     ', String(e.message).split('\n').slice(0, 8).join('\n      ')); } }

async function dump(bytes) {
  const doc = await PDFDocument.load(bytes); const out = {};
  for (const f of doc.getForm().getFields()) {
    const n = f.getName();
    if (f.constructor.name === 'PDFTextField') out[n] = f.getText() ?? ''; else if (f.constructor.name === 'PDFCheckBox') out[n] = f.isChecked() ? '[x]' : '';
  }
  return out;
}
const clearAll = () => fetch(`http://${EMU}/emulator/v1/projects/demo-test/databases/(default)/documents`, { method: 'DELETE' }).then((r) => assert.equal(r.status, 200));

function runMigrate(extra = []) {
  const r = spawnSync('npx', ['tsx', 'scripts/migrate-insurers.mjs', ...extra], { cwd: root, env: { ...process.env, GCLOUD_PROJECT: 'demo-test' }, encoding: 'utf8' });
  const out = (r.stdout || '') + (r.stderr || '');
  return { code: r.status, out: r.status === 0 ? out : '…' + out.slice(-900) };
}
const wrote = (out) => Number(/Escritas (\d+) operaciones/.exec(out)?.[1] ?? NaN);

// Estado completo de las colecciones del motor, normalizado (sin respaldos con timestamp).
async function snapshot() {
  const s = {};
  for (const col of ['insurers']) {
    for (const d of (await db.collection(col).get()).docs) s[d.ref.path] = d.data();
  }
  for (const cg of ['formats', 'versions', 'history']) for (const d of (await db.collectionGroup(cg).get()).docs) s[d.ref.path] = d.data();
  return s;
}
const strip = (o) => JSON.parse(JSON.stringify(o, (k, v) => (k === 'finishedAt' || k === 'startedAt' ? undefined : v)));
async function fromFirestore() {
  const insurers = (await db.collection('insurers').get()).docs.map((d) => d.data());
  const formats = (await db.collectionGroup('formats').get()).docs.map((d) => d.data());
  const versions = (await db.collectionGroup('versions').get()).docs.map((d) => ({ insurerId: d.ref.parent.parent.parent.parent.id, formatId: d.ref.parent.parent.id, version: d.data() }));
  return { insurers, formats, versions };
}

const SEED = [
  { id: 'qualitas', nombre: 'Quálitas', formatos: [
    { id: 'uuid-1', nombre: 'Informe médico', pdfStoragePath: 'aseguradoras/qualitas/uuid-1/plantilla.pdf', fieldMap: QUALITAS_FIELD_MAP.map((b) => ({ ...b })) },
    { id: 'uuid-2', nombre: 'Historial clínico', hcUrl: 'https://example.invalid/h.docx' } ] },
  { id: 'chubb', nombre: 'CHUBB', formatos: [{ id: 'uuid-3', nombre: 'Informe médico', fieldMap: CHUBB_FIELD_MAP.map((b) => ({ ...b })) }] },
  { id: 'qualitas-salud', nombre: 'Quálitas Salud', formatos: [{ id: 'uuid-4', nombre: 'Informe de accidentes' }] },
  { id: 'consultas-privadas', nombre: 'Consultas privadas', formatos: [{ id: 'uuid-5', nombre: 'Historia clínica' }] },
  { id: 'mapfre', nombre: 'MAPFRE', formatos: [{ id: 'uuid-6', nombre: 'Informe médico' }] },
];

console.log('\n[Migración] simulación (sin --apply) no escribe');
await clearAll();
await db.doc('settings/aseguradoras').set({ insurers: SEED });
await t('dry-run: código 0 y colecciones vacías', async () => {
  const r = runMigrate(); assert.equal(r.code, 0, r.out);
  assert.equal((await db.collection('insurers').get()).size, 0);
  assert.equal((await db.doc('settings/insurers_migration').get()).exists, false);
});
await t('--apply SIN FIRESTORE_EMULATOR_HOST se rechaza (nunca producción)', () => {
  const env = { ...process.env }; delete env.FIRESTORE_EMULATOR_HOST;
  const r = spawnSync('npx', ['tsx', 'scripts/migrate-insurers.mjs', '--apply'], { cwd: root, env, encoding: 'utf8' });
  assert.equal(r.status, 2, r.stdout + r.stderr);
});

console.log('\n[Migración] --apply (corrida 1)');
let legacyBefore;
await t('aplica, exit 0, respaldo + marca dual_read', async () => {
  legacyBefore = (await db.doc('settings/aseguradoras').get()).data();
  const r = runMigrate(['--apply']); assert.equal(r.code, 0, r.out);
  assert.ok(wrote(r.out) > 0, r.out);
  assert.equal((await db.doc('settings/insurers_migration').get()).data().status, 'dual_read');
  const backups = (await db.collection('settings_backup').get()).docs;
  assert.equal(backups.length, 1); assert.equal(backups[0].data().insurers.length, SEED.length);
});
let snap1;
await t('crea 10 aseguradoras (8 catálogo + 2 extras inactivas), Quálitas/Chubb publicadas v1', async () => {
  snap1 = await snapshot();
  const ins = Object.keys(snap1).filter((p) => /^insurers\/[^/]+$/.test(p));
  assert.equal(ins.length, 10, ins.join(','));
  assert.equal(snap1['insurers/qualitas/formats/informe-medico/versions/1'].status, 'published');
  assert.equal(snap1['insurers/chubb/formats/informe-medico/versions/1'].status, 'published');
  assert.equal(snap1['insurers/qualitas-salud'].activa, false); assert.equal(snap1['insurers/consultas-privadas'].activa, false);
  assert.equal(snap1['insurers/qualitas/formats/informe-medico/versions/1'].fields.length, QUALITAS_FIELD_MAP.length);
});
await t('el documento legado settings/aseguradoras no se modificó', async () => {
  assert.deepEqual((await db.doc('settings/aseguradoras').get()).data(), legacyBefore);
});

console.log('\n[Migración] idempotencia (corridas 2 y 3)');
await t('corrida 2: mismas colecciones, mismos documentos, sin duplicados', async () => {
  const before = Object.keys(snap1).length;
  const r = runMigrate(['--apply']); assert.equal(r.code, 0, r.out);
  const snap2 = await snapshot();
  assert.equal(Object.keys(snap2).length, before, 'cambió la cantidad de documentos');
  const diffs = Object.keys(snap1).filter((k) => JSON.stringify(strip(snap1[k])) !== JSON.stringify(strip(snap2[k])));
  assert.deepEqual(diffs, [], 'documentos con contenido distinto: ' + diffs.join(', '));
  assert.equal((await db.collection('insurers').get()).size, 10);
  assert.equal((await db.collectionGroup('versions').get()).size, Object.keys(snap1).filter((p) => /\/versions\/\d+$/.test(p)).length);
  assert.equal(wrote(r.out), 0, 'la corrida 2 no debió escribir nada: ' + r.out.slice(-200));
});
await t('corrida 3: igual', async () => {
  const r = runMigrate(['--apply']); assert.equal(r.code, 0, r.out);
  assert.deepEqual(strip(await snapshot()), strip(snap1));
});
await t('los respaldos se acumulan 1 por corrida (documentado), el legado sigue intacto', async () => {
  const n = (await db.collection('settings_backup').get()).size; assert.equal(n, 3);
  assert.deepEqual((await db.doc('settings/aseguradoras').get()).data(), legacyBefore);
});
await t('no pisa ediciones: formato Chubb con rev 3 no se reescribe aunque el legado cambie', async () => {
  const ref = db.doc('insurers/chubb/formats/informe-medico');
  await ref.update({ nombre: 'Informe médico (editado)', rev: 3 });
  const changed = structuredClone(SEED); changed[1].formatos[0].fieldMap[0].hcKey = 'edad';
  await db.doc('settings/aseguradoras').set({ insurers: changed });
  const r = runMigrate(['--apply']); assert.equal(r.code, 0, r.out);
  const after = (await ref.get()).data(); assert.equal(after.nombre, 'Informe médico (editado)'); assert.equal(after.rev, 3);
  const v1 = (await db.doc('insurers/chubb/formats/informe-medico/versions/1').get()).data();
  assert.deepEqual(strip(v1), strip(snap1['insurers/chubb/formats/informe-medico/versions/1']), 'la versión (append-only) cambió');
  await db.doc('settings/aseguradoras').set({ insurers: SEED });
});

console.log('\n[Migración] Quálitas y Chubb llenan igual tras migrar');
await t('lectura de compatibilidad desde Firestore → mismo fieldMap legado', async () => {
  const back = E.collectionsToLegacy(await fromFirestore());
  for (const [id, map] of [['qualitas', QUALITAS_FIELD_MAP], ['chubb', CHUBB_FIELD_MAP]]) {
    const f = back.find((b) => b.id === id).formatos.find((x) => x.nombre.startsWith('Informe médico'));
    assert.deepEqual(f.fieldMap.map((b) => [b.pdfField, b.hcKey]), map.map((b) => [b.pdfField, b.hcKey]), id);
  }
});
for (const [id, file, map] of [['qualitas', 'qualitas_informe.pdf', QUALITAS_FIELD_MAP], ['chubb', 'chubb_informe.pdf', CHUBB_FIELD_MAP]]) {
  await t(`${id}: PDF llenado con el mapa migrado (leído de Firestore) == PDF llenado con el mapa legado`, async () => {
    const back = E.collectionsToLegacy(await fromFirestore());
    const migrated = back.find((b) => b.id === id).formatos.find((x) => x.nombre.startsWith('Informe médico')).fieldMap;
    const a = await dump(await fillLegacyBindings(pdf(file), map, GOLDEN_PATIENT, GOLDEN_PROFILE));
    const b = await dump(await fillLegacyBindings(pdf(file), migrated, GOLDEN_PATIENT, GOLDEN_PROFILE));
    assert.deepEqual(b, a);
    assert.ok(Object.values(b).filter(Boolean).length > 15, 'llenó muy pocas casillas');
  });
}

console.log('\n[Migración] sin mapa guardado: semilla de fábrica');
await t('legado vacío → Quálitas/Chubb sembradas; llenan igual que el mapa de fábrica', async () => {
  await clearAll();
  let r = runMigrate(['--apply']); assert.equal(r.code, 0, r.out);
  assert.equal((await db.collection('insurers').get()).size, 8);
  const a1 = await snapshot(); r = runMigrate(['--apply']); assert.equal(r.code, 0, r.out);
  assert.deepEqual(strip(await snapshot()), strip(a1));
  const fx = await fromFirestore();
  for (const [id, file] of [['qualitas', 'qualitas_informe.pdf'], ['chubb', 'chubb_informe.pdf']]) {
    const v = fx.versions.find((x) => x.insurerId === id && x.formatId === 'informe-medico').version;
    assert.equal(v.status, 'published');
    const viaMigrated = await dump((await fillFieldsForPatient(pdf(file), v.fields, GOLDEN_PATIENT, GOLDEN_PROFILE)).bytes);
    const viaBuiltin = await dump(await fillBuiltinInsurerPdf(id, pdf(file), GOLDEN_PATIENT, GOLDEN_PROFILE));
    assert.deepEqual(viaMigrated, viaBuiltin, id);
    assert.ok(Object.values(viaMigrated).filter(Boolean).length >= 30, `${id}: pocas casillas llenas`);
  }
  // La vista de compatibilidad (hcKey plano) pierde transformaciones/marcas: se mide, no se asume.
  const back = E.collectionsToLegacy(fx);
  for (const [id, file] of [['qualitas', 'qualitas_informe.pdf'], ['chubb', 'chubb_informe.pdf']]) {
    const compat = back.find((b) => b.id === id).formatos.find((x) => x.nombre.startsWith('Informe médico')).fieldMap;
    const a = await dump(await fillLegacyBindings(pdf(file), compat, GOLDEN_PATIENT, GOLDEN_PROFILE));
    const b = await dump(await fillBuiltinInsurerPdf(id, pdf(file), GOLDEN_PATIENT, GOLDEN_PROFILE));
    const diff = Object.keys(b).filter((k) => a[k] !== b[k]);
    console.log(`      (compat hcKey vs. fábrica, ${id}: ${diff.length} casillas difieren${diff.length ? ': ' + diff.join(',') : ''})`);
  }
});

console.log(`\n${pass} pasaron, ${fails.length} fallaron`);
if (fails.length) { console.log(fails.map((f) => ' - ' + f).join('\n')); process.exit(1); }
