// Pruebas de las reglas del motor de aseguradoras contra el EMULADOR (nunca producción).
// Firestore: se prueba el firestore.rules REAL del repo (ya incluye el bloque del motor + cierres de DE).
// Storage: (1) storage.rules REAL, solo lo que la app necesita para subir/leer plantillas; (2) el BORRADOR de
// docs/insurer-engine/storage.rules.draft (NO desplegado) combinado en memoria, como referencia del endurecimiento futuro.
//   npx firebase emulators:exec --only firestore,storage --project demo-test \
//     --config scripts/emulator/firebase.test.json "node scripts/test-insurer-rules.mjs"
// Requiere @firebase/rules-unit-testing (instalar con --no-save). No modifica ningún archivo de reglas.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { setDoc, getDoc, updateDoc, deleteDoc, doc, setLogLevel } from 'firebase/firestore';
import { ref, uploadBytes, getBytes, deleteObject } from 'firebase/storage';

setLogLevel('silent');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (p) => fs.readFileSync(path.join(root, p), 'utf8');

// Firestore: el archivo real ya contiene el motor.
const FS_RULES = rd('firestore.rules');
if (!FS_RULES.includes('match /insurers/{id}')) throw new Error('firestore.rules no contiene el bloque del motor');

// Storage: reemplazar el bloque `match /aseguradoras/{allPaths=**} {...}` por el borrador.
const stReal = rd('storage.rules');
const stDraft = rd('docs/insurer-engine/storage.rules.draft');
const blockRe = /\n\s*match \/aseguradoras\/\{allPaths=\*\*\} \{[\s\S]*?\n\s*\}\n/;
if (!blockRe.test(stReal)) throw new Error('no se encontró el bloque aseguradoras en storage.rules');
const ST_RULES = stReal.replace(blockRe, '\n' + stDraft + '\n');
// El borrador redefine isCoordSeguros (no existe en el real) pero NO redefine isActiveAdmin: ya existe. OK.

const env = await initializeTestEnvironment({
  projectId: 'demo-test',
  firestore: { rules: FS_RULES, host: '127.0.0.1', port: 8080 },
  storage: { rules: ST_RULES, host: '127.0.0.1', port: 9199 },
});

const ROLES = { coord: 'coordinadora_seguros', admin: 'administradora', medico: 'medico', enfer: 'enfermeria', recep: 'recepcion', director: 'director' };
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  for (const [uid, role] of Object.entries(ROLES)) await setDoc(doc(db, 'users', uid), { role, activo: true });
  await setDoc(doc(db, 'users', 'coordOff'), { role: 'coordinadora_seguros', activo: false });
  // datos base
  await setDoc(doc(db, 'insurers/qualitas'), { name: 'Quálitas', rev: 1, priority: 1, activa: true, integrationStatus: 'ready' });
  await setDoc(doc(db, 'insurers/qualitas/formats/informe'), { name: 'Informe', rev: 1, currentVersion: 1, active: true, archived: false });
  await setDoc(doc(db, 'insurers/qualitas/formats/informe/versions/v1'), { status: 'published', rev: 1, map: {} });
  await setDoc(doc(db, 'insurers/qualitas/formats/informe/versions/v2'), { status: 'draft', rev: 1, map: {} });
  await setDoc(doc(db, 'insurers/qualitas/formats/informe/versions/v3'), { status: 'proposed', rev: 1, map: {} });
  await setDoc(doc(db, 'insurers/qualitas/formats/informe/history/h1'), { at: 1 });
  await setDoc(doc(db, 'insurers/qualitas/history/h1'), { at: 1 });
  await setDoc(doc(db, 'settings_backup/x'), { a: 1 });
  await setDoc(doc(db, 'settings/insurers_migration'), { status: 'dual_read' });
  await setDoc(doc(db, 'settings/insurance_ai'), { enabled: false });
  await setDoc(doc(db, 'ai_mapping_runs/r1'), { a: 1 });
  await setDoc(doc(db, 'mapping_feedback/f1'), { a: 1 });
});
const as = (uid) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext());
const F = (uid) => as(uid).firestore();
const S = (uid) => as(uid).storage();

let pass = 0; const fails = [];
async function t(name, p) {
  try { await p(); pass += 1; console.log('  ✓', name); } catch (e) { fails.push(name); console.log('  ✗', name, '\n      ', String(e.message).split('\n')[0]); }
}
const OK = assertSucceeds, NO = assertFails;
const P = {
  ins: 'insurers/qualitas', fmt: 'insurers/qualitas/formats/informe',
  v: (n) => `insurers/qualitas/formats/informe/versions/${n}`,
};

console.log('\n[Firestore] insurers/{id}');
await t('coordinadora crea aseguradora', () => OK(setDoc(doc(F('coord'), 'insurers/chubb'), { name: 'Chubb', rev: 1 })));
await t('administradora crea aseguradora', () => OK(setDoc(doc(F('admin'), 'insurers/mapfre'), { name: 'Mapfre', rev: 1 })));
await t('médico NO crea aseguradora', () => NO(setDoc(doc(F('medico'), 'insurers/x1'), { name: 'X', rev: 1 })));
await t('enfermería / recepción / director NO crean aseguradora', async () => {
  for (const u of ['enfer', 'recep', 'director']) await NO(setDoc(doc(F(u), `insurers/x_${u}`), { name: 'X', rev: 1 }));
});
await t('no autenticado NO crea ni lee', async () => {
  await NO(setDoc(doc(F(null), 'insurers/x2'), { name: 'X', rev: 1 }));
  await NO(getDoc(doc(F(null), P.ins)));
});
await t('coordinadora inactiva NO crea', () => NO(setDoc(doc(F('coordOff'), 'insurers/x3'), { name: 'X', rev: 1 })));
await t('cualquier usuario activo lee', async () => { for (const u of ['coord', 'admin', 'medico', 'recep']) await OK(getDoc(doc(F(u), P.ins))); });
await t('coordinadora edita con rev+1', () => OK(updateDoc(doc(F('coord'), P.ins), { name: 'Quálitas S.A.', rev: 2 })));
await t('coordinadora cambia priority/activa/integrationStatus', () => OK(updateDoc(doc(F('coord'), P.ins), { priority: 2, activa: false, integrationStatus: 'beta', rev: 3 })));
await t('escritura sin subir rev se rechaza (concurrencia optimista)', () => NO(updateDoc(doc(F('coord'), P.ins), { name: 'otra', rev: 3 })));
await t('rev saltando +2 se rechaza', () => NO(updateDoc(doc(F('coord'), P.ins), { name: 'otra', rev: 5 })));
await t('administradora edita campos comunes con rev+1', () => OK(updateDoc(doc(F('admin'), P.ins), { name: 'Quálitas MX', rev: 4 })));
await t('administradora NO cambia priority/activa/integrationStatus/sortOrder', async () => {
  let rev = 5;
  for (const k of ['priority', 'activa', 'integrationStatus', 'sortOrder']) await NO(updateDoc(doc(F('admin'), P.ins), { [k]: 9, rev }));
});
await t('médico NO edita aseguradora', () => NO(updateDoc(doc(F('medico'), P.ins), { name: 'hack', rev: 5 })));
await t('nadie borra aseguradoras', async () => { for (const u of ['coord', 'admin', 'director']) await NO(deleteDoc(doc(F(u), P.ins))); });

console.log('\n[Firestore] formats');
await t('coord y admin crean formato', async () => {
  await OK(setDoc(doc(F('coord'), 'insurers/qualitas/formats/f2'), { rev: 1, active: false }));
  await OK(setDoc(doc(F('admin'), 'insurers/qualitas/formats/f3'), { rev: 1, active: false }));
});
await t('médico NO crea formato', () => NO(setDoc(doc(F('medico'), 'insurers/qualitas/formats/f4'), { rev: 1 })));
await t('coordinadora publica (currentVersion) / archiva / activa', async () => {
  await OK(updateDoc(doc(F('coord'), P.fmt), { currentVersion: 2, rev: 2 }));
  await OK(updateDoc(doc(F('coord'), P.fmt), { archived: true, rev: 3 }));
  await OK(updateDoc(doc(F('coord'), P.fmt), { active: false, rev: 4 }));
});
await t('administradora NO cambia currentVersion/active/archived', async () => {
  for (const k of ['currentVersion', 'active', 'archived']) await NO(updateDoc(doc(F('admin'), P.fmt), { [k]: k === 'currentVersion' ? 9 : k === 'active' ? true : false, rev: 5 }));
});
await t('administradora edita nombre del formato con rev+1', () => OK(updateDoc(doc(F('admin'), P.fmt), { name: 'Informe médico', rev: 5 })));
await t('médico NO edita formato; nadie borra formato', async () => {
  await NO(updateDoc(doc(F('medico'), P.fmt), { name: 'x', rev: 6 }));
  await NO(deleteDoc(doc(F('coord'), P.fmt)));
});

console.log('\n[Firestore] versions (append-only)');
await t('administradora crea versión draft y proposed', async () => {
  await OK(setDoc(doc(F('admin'), P.v('v10')), { status: 'draft', rev: 1 }));
  await OK(setDoc(doc(F('admin'), P.v('v11')), { status: 'proposed', rev: 1 }));
});
await t('administradora NO crea versión published/archived/approved', async () => {
  for (const s of ['published', 'archived', 'approved']) await NO(setDoc(doc(F('admin'), P.v('vx_' + s)), { status: s, rev: 1 }));
});
await t('coordinadora crea versión published', () => OK(setDoc(doc(F('coord'), P.v('v12')), { status: 'published', rev: 1 })));
await t('médico NO crea versión', () => NO(setDoc(doc(F('medico'), P.v('v13')), { status: 'draft', rev: 1 })));
await t('administradora edita draft y propone (draft→proposed)', async () => {
  await OK(updateDoc(doc(F('admin'), P.v('v2')), { map: { a: 1 } }));
  await OK(updateDoc(doc(F('admin'), P.v('v2')), { status: 'proposed' }));
});
await t('administradora NO publica (proposed→published)', () => NO(updateDoc(doc(F('admin'), P.v('v3')), { status: 'published' })));
await t('administradora NO aprueba/archiva ni toca versión publicada', async () => {
  await NO(updateDoc(doc(F('admin'), P.v('v3')), { status: 'approved' }));
  await NO(updateDoc(doc(F('admin'), P.v('v1')), { map: { hack: 1 } }));
  await NO(updateDoc(doc(F('admin'), P.v('v1')), { status: 'draft' }));
});
await t('coordinadora aprueba/publica (proposed→published) y archiva', async () => {
  await OK(updateDoc(doc(F('coord'), P.v('v3')), { status: 'published' }));
  await OK(updateDoc(doc(F('coord'), P.v('v1')), { status: 'archived' }));
});
await t('NADIE borra versiones (publicadas o no)', async () => {
  for (const u of ['coord', 'admin', 'director', 'medico']) for (const v of ['v1', 'v2', 'v3']) await NO(deleteDoc(doc(F(u), P.v(v))));
});
await t('no autenticado no lee ni escribe versiones', async () => {
  await NO(getDoc(doc(F(null), P.v('v1')))); await NO(setDoc(doc(F(null), P.v('z')), { status: 'draft', rev: 1 }));
});

console.log('\n[Firestore] versions: cierre «una versión publicada no se reescribe»');
await t('coordinadora NO reescribe una versión publicada (contenido, mismo status ni vuelta a draft)', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), 'insurers/qualitas/formats/informe/versions/vp'), { status: 'published', rev: 1, map: { a: 1 } }); });
  await NO(updateDoc(doc(F('coord'), P.v('vp')), { map: { hack: 1 } }));
  await NO(updateDoc(doc(F('coord'), P.v('vp')), { status: 'published', map: { hack: 1 } }));
  await NO(updateDoc(doc(F('coord'), P.v('vp')), { status: 'draft' }));
  await NO(updateDoc(doc(F('coord'), P.v('vp')), { status: 'proposed' }));
});
await t('coordinadora SÍ archiva una publicada (solo status/archivedBy/archivedAt)', () =>
  OK(updateDoc(doc(F('coord'), P.v('vp')), { status: 'archived', archivedBy: 'coord', archivedAt: 1 })));
await t('coordinadora NO aprovecha el archivado para reescribir el contenido', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), 'insurers/qualitas/formats/informe/versions/vq'), { status: 'published', rev: 1, map: { a: 1 } }); });
  await NO(updateDoc(doc(F('coord'), P.v('vq')), { status: 'archived', archivedBy: 'coord', archivedAt: 1, map: { hack: 1 } }));
});
await t('coordinadora sigue editando/publicando versiones no publicadas (draft, proposed, archived)', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), 'insurers/qualitas/formats/informe/versions/vd'), { status: 'draft', rev: 1, map: {} }); });
  await OK(updateDoc(doc(F('coord'), P.v('vd')), { map: { b: 1 } }));
  await OK(updateDoc(doc(F('coord'), P.v('vd')), { status: 'proposed' }));
  await OK(updateDoc(doc(F('coord'), P.v('vd')), { status: 'published' }));
});
await t('administradora tampoco toca versiones publicadas ni archivadas', async () => {
  await NO(updateDoc(doc(F('admin'), P.v('vd')), { map: { hack: 1 } }));
  await NO(updateDoc(doc(F('admin'), P.v('vp')), { map: { hack: 1 } }));
});

console.log('\n[Firestore] history / migración / IA / auditoría');
await t('history: coord y admin leen y crean; médico no lee ni crea', async () => {
  for (const base of ['insurers/qualitas/history', 'insurers/qualitas/formats/informe/history']) {
    await OK(getDoc(doc(F('coord'), `${base}/h1`))); await OK(getDoc(doc(F('admin'), `${base}/h1`)));
    await NO(getDoc(doc(F('medico'), `${base}/h1`)));
    await OK(setDoc(doc(F('admin'), `${base}/hnew_a`), { at: 2 })); await OK(setDoc(doc(F('coord'), `${base}/hnew_c`), { at: 2 }));
    await NO(setDoc(doc(F('medico'), `${base}/hnew_m`), { at: 2 }));
  }
});
await t('history es inmutable (sin update ni delete)', async () => {
  for (const u of ['coord', 'admin']) { await NO(updateDoc(doc(F(u), 'insurers/qualitas/history/h1'), { at: 9 })); await NO(deleteDoc(doc(F(u), 'insurers/qualitas/history/h1'))); }
});
await t('settings_backup: lee solo coordinadora; nadie escribe desde cliente', async () => {
  await OK(getDoc(doc(F('coord'), 'settings_backup/x'))); await NO(getDoc(doc(F('admin'), 'settings_backup/x')));
  await NO(setDoc(doc(F('coord'), 'settings_backup/y'), { a: 1 })); await NO(setDoc(doc(F('admin'), 'settings_backup/y'), { a: 1 }));
});
await t('settings/insurers_migration: lectura coord/admin/director, escritura nadie; médico/enfermería/recepción NO leen (cierre DE)', async () => {
  for (const u of ['coord', 'admin', 'director']) await OK(getDoc(doc(F(u), 'settings/insurers_migration')));
  for (const u of ['medico', 'enfer', 'recep', 'coordOff']) await NO(getDoc(doc(F(u), 'settings/insurers_migration')));
  await NO(getDoc(doc(F(null), 'settings/insurers_migration')));
  await NO(setDoc(doc(F('coord'), 'settings/insurers_migration'), { status: 'x' }));
});
await t('ai_mapping_runs: lee coordinadora; nadie escribe', async () => {
  await OK(getDoc(doc(F('coord'), 'ai_mapping_runs/r1'))); await NO(getDoc(doc(F('admin'), 'ai_mapping_runs/r1')));
  await NO(setDoc(doc(F('coord'), 'ai_mapping_runs/r2'), { a: 1 }));
});
await t('settings/insurance_ai: lee coord/admin/director; escribe solo coordinadora; médico no lee (cierre DE)', async () => {
  for (const u of ['admin', 'coord', 'director']) await OK(getDoc(doc(F(u), 'settings/insurance_ai')));
  for (const u of ['medico', 'enfer', 'recep']) await NO(getDoc(doc(F(u), 'settings/insurance_ai')));
  await OK(setDoc(doc(F('coord'), 'settings/insurance_ai'), { enabled: true }));
});
await t('settings/insurance_ai: administradora y director NO escriben (regla genérica de settings excluida)', async () => {
  await NO(setDoc(doc(F('admin'), 'settings/insurance_ai'), { enabled: true })); await NO(setDoc(doc(F('director'), 'settings/insurance_ai'), { enabled: true }));
});
await t('settings/insurers_migration: administradora y director NO escriben', async () => {
  await NO(setDoc(doc(F('admin'), 'settings/insurers_migration'), { status: 'x' })); await NO(setDoc(doc(F('director'), 'settings/insurers_migration'), { status: 'x' }));
});
await t('settings genérico sigue igual: administradora escribe otros settings; activos los leen', async () => {
  await OK(setDoc(doc(F('admin'), 'settings/otro'), { a: 1 }));
  for (const u of ['medico', 'recep', 'enfer']) await OK(getDoc(doc(F(u), 'settings/otro')));
});
await t('settings/aseguradoras_frozen: nadie escribe; usuarios activos siguen leyendo', async () => {
  for (const u of ['admin', 'director', 'coord', 'medico']) await NO(setDoc(doc(F(u), 'settings/aseguradoras_frozen'), { a: 1 }));
  await OK(getDoc(doc(F('medico'), 'settings/aseguradoras_frozen')));
});
await t('informes_emitidos: clinicalWriter crea; nadie edita/borra', async () => {
  await OK(setDoc(doc(F('medico'), 'informes_emitidos/i1'), { a: 1 })); await NO(updateDoc(doc(F('medico'), 'informes_emitidos/i1'), { a: 2 }));
  await NO(deleteDoc(doc(F('admin'), 'informes_emitidos/i1')));
});
await t('mapping_feedback: coord/admin crean; médico no', async () => {
  await OK(setDoc(doc(F('coord'), 'mapping_feedback/fa'), { a: 1 })); await NO(setDoc(doc(F('medico'), 'mapping_feedback/fb'), { a: 1 }));
});

console.log('\n[Storage BORRADOR en memoria, NO desplegado] aseguradoras/**');
const pdf = new Uint8Array([37, 80, 68, 70]);
await env.withSecurityRulesDisabled(async (ctx) => {
  await uploadBytes(ref(ctx.storage(), 'aseguradoras/qualitas/informe/v1/plantilla.pdf'), pdf);
  await uploadBytes(ref(ctx.storage(), 'aseguradoras/qualitas/informe/draft/plantilla.pdf'), pdf);
});
const R = (uid, p) => ref(S(uid), p);
const DRAFT = 'aseguradoras/qualitas/informe/draft/plantilla.pdf';
const PUB = 'aseguradoras/qualitas/informe/v1/plantilla.pdf';
const NEWPUB = 'aseguradoras/qualitas/informe/v2/plantilla.pdf';
await t('usuarios activos leen; no autenticado no', async () => {
  await OK(getBytes(R('medico', PUB))); await OK(getBytes(R('recep', DRAFT))); await NO(getBytes(R(null, PUB)));
});
await t('coordinadora y administradora escriben borradores', async () => {
  await OK(uploadBytes(R('coord', DRAFT), pdf)); await OK(uploadBytes(R('admin', DRAFT), pdf));
  await OK(uploadBytes(R('admin', 'aseguradoras/qualitas/informe/draft/otro.pdf'), pdf));
});
await t('médico/enfermería/recepción NO escriben borradores', async () => {
  for (const u of ['medico', 'enfer', 'recep']) await NO(uploadBytes(R(u, DRAFT), pdf));
});
await t('solo coordinadora crea publicadas (v{n}); administradora no', async () => {
  await OK(uploadBytes(R('coord', NEWPUB), pdf)); await NO(uploadBytes(R('admin', 'aseguradoras/qualitas/informe/v3/plantilla.pdf'), pdf));
  await NO(uploadBytes(R('medico', 'aseguradoras/qualitas/informe/v4/plantilla.pdf'), pdf));
});
await t('nadie sobrescribe ni borra una publicada', async () => {
  for (const u of ['coord', 'admin']) {
    await NO(uploadBytes(R(u, PUB), pdf)).catch((e) => { throw new Error(`${u}: sobrescribir publicada fue permitido`); });
    await NO(deleteObject(R(u, PUB))).catch((e) => { throw new Error(`${u}: borrar publicada fue permitido`); });
  }
});
await t('no autenticado no escribe', async () => { await NO(uploadBytes(R(null, DRAFT), pdf)); });
await t('coordinadora inactiva no escribe', async () => { await NO(uploadBytes(R('coordOff', DRAFT), pdf)); });
await t('segmento de versión desconocido no es escribible por médico', () => NO(uploadBytes(R('medico', 'aseguradoras/qualitas/informe/zzz/plantilla.pdf'), pdf)));
await t('legado v1 (≤3 segmentos): sigue permitido a roles clínicos (documentado)', async () => {
  await OK(uploadBytes(R('admin', 'aseguradoras/qualitas/legacy.pdf'), pdf));
  await OK(uploadBytes(R('medico', 'aseguradoras/qualitas/informe/legacy.pdf'), pdf));
});

await env.cleanup();

// ── Storage REAL (storage.rules sin tocar): lo mínimo que la app necesita para subir/leer plantillas del motor ──
console.log('\n[Storage REAL] rutas que usa insurersRepository (draft/ y v{n}/)');
const env2 = await initializeTestEnvironment({
  projectId: 'demo-test',
  firestore: { rules: FS_RULES, host: '127.0.0.1', port: 8080 },
  storage: { rules: stReal, host: '127.0.0.1', port: 9199 },
});
await env2.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  for (const [uid, role] of Object.entries(ROLES)) await setDoc(doc(db, 'users', uid), { role, activo: true });
  await uploadBytes(ref(ctx.storage(), 'aseguradoras/qualitas/informe/v1/plantilla.pdf'), pdf);
});
const R2 = (uid, p) => ref(env2.authenticatedContext(uid).storage(), p);
await t('REAL: coordinadora y administradora suben borrador (draft/plantilla.pdf)', async () => {
  for (const u of ['coord', 'admin']) await OK(uploadBytes(R2(u, 'aseguradoras/qualitas/informe/draft/plantilla.pdf'), pdf));
});
await t('REAL: coordinadora publica copiando a v{n}/plantilla.pdf', () => OK(uploadBytes(R2('coord', 'aseguradoras/qualitas/informe/v2/plantilla.pdf'), pdf)));
await t('REAL: usuarios activos (médico, recepción) leen la plantilla publicada para generar el informe', async () => {
  for (const u of ['medico', 'recep', 'enfer']) await OK(getBytes(R2(u, 'aseguradoras/qualitas/informe/v1/plantilla.pdf')));
  await NO(getBytes(ref(env2.unauthenticatedContext().storage(), 'aseguradoras/qualitas/informe/v1/plantilla.pdf')));
});
await env2.cleanup();
console.log(`\n${pass} pasaron, ${fails.length} fallaron`);
if (fails.length) { console.log(fails.map((f) => ' - ' + f).join('\n')); process.exit(1); }
