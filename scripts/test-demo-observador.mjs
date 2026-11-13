/**
 * Pruebas del MODO OBSERVADOR (demo): no lee ni escribe datos reales, sin admin, sin credenciales.
 * Uso: npx tsx scripts/test-demo-observador.mjs   (las reglas de servidor: npm run test:demo-rules)
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

// sessionStorage mínimo para Node
class MemStorage {
  constructor() { this.m = new Map(); }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
  clear() { this.m.clear(); }
}
globalThis.sessionStorage = new MemStorage();

const demo = await import('../src/lib/demoSession.ts');
const fsGuard = await import('../src/lib/firestoreDemoGuard.ts');
const stGuard = await import('../src/lib/storageDemoGuard.ts');
const perms = await import('../src/constants/permissions.ts');
const { initializeApp } = await import('firebase/app');
const realFs = await import('@firebase/firestore');
const realSt = await import('@firebase/storage');

let passed = 0;
let failed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  ok  ${name}`);
  } catch (err) {
    failed += 1;
    console.log(`  FAIL ${name}\n       ${err && err.message}`);
  }
}
const within = (p, ms = 1500) =>
  Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`no respondió en ${ms} ms (¿salió a la red?)`)), ms))]);

const setDemo = (on) => {
  globalThis.__MEDISWIFT_DEMO__ = on ? true : undefined;
  if (on) sessionStorage.setItem(demo.DEMO_SESSION_KEY, '1');
  else sessionStorage.removeItem(demo.DEMO_SESSION_KEY);
};

// Firestore apuntado a un puerto cerrado: si alguna llamada llegara al SDK real, no resolvería al instante.
const app = initializeApp({ projectId: 'demo-observador-test', apiKey: 'x', appId: 'x' }, 'demo-test');
const db = realFs.getFirestore(app);
realFs.connectFirestoreEmulator(db, '127.0.0.1', 1);
const st = realSt.getStorage(app, 'gs://demo-observador-test.appspot.com');

console.log('\nModo observador — capa de datos');
setDemo(true);
await test('isDemoSession() activo', () => assert.equal(demo.isDemoSession(), true));
await test('getDoc de paciente real → vacío, sin red', async () => {
  const snap = await within(fsGuard.getDoc(realFs.doc(db, 'patients', 'P1')));
  assert.equal(snap.exists(), false);
  assert.equal(snap.data(), undefined);
});
await test('getDocs de patients → 0 resultados, sin red', async () => {
  const qs = await within(fsGuard.getDocs(realFs.query(realFs.collection(db, 'patients'), realFs.limit(10))));
  assert.equal(qs.size, 0);
  assert.deepEqual(qs.docs, []);
});
await test('onSnapshot(colección) → snapshot vacío', async () => {
  const qs = await within(new Promise((res) => fsGuard.onSnapshot(realFs.collection(db, 'mediswift_patients'), res)));
  assert.equal(qs.empty, true);
});
await test('onSnapshot(doc, {next}) → doc inexistente; unsubscribe es función', async () => {
  let unsub;
  const snap = await within(new Promise((res) => { unsub = fsGuard.onSnapshot(realFs.doc(db, 'settings', 'hospital_customizations'), { next: res }); }));
  assert.equal(snap.exists(), false);
  assert.equal(typeof unsub, 'function');
});
await test('onSnapshot(query, options, cb) → vacío', async () => {
  const qs = await within(new Promise((res) => fsGuard.onSnapshot(realFs.collection(db, 'hc_pacientes_global'), { includeMetadataChanges: true }, res)));
  assert.equal(qs.size, 0);
});
await test('setDoc/updateDoc/deleteDoc no escriben (resuelven sin red)', async () => {
  await within(fsGuard.setDoc(realFs.doc(db, 'patients', 'P1'), { nombre: 'X' }, { merge: true }));
  await within(fsGuard.updateDoc(realFs.doc(db, 'patients', 'P1'), { nombre: 'X' }));
  await within(fsGuard.deleteDoc(realFs.doc(db, 'patients', 'P1')));
});
await test('addDoc devuelve id local sin escribir', async () => {
  const ref = await within(fsGuard.addDoc(realFs.collection(db, 'audit_logs'), { x: 1 }));
  assert.ok(ref.id && ref.path.startsWith('audit_logs/'));
});
await test('writeBatch().commit() y runTransaction() no escriben', async () => {
  const b = fsGuard.writeBatch(db);
  b.set(realFs.doc(db, 'patients', 'A'), { a: 1 }).update(realFs.doc(db, 'patients', 'B'), { b: 1 }).delete(realFs.doc(db, 'patients', 'C'));
  await within(b.commit());
  const out = await within(fsGuard.runTransaction(db, async (tx) => {
    const s = await tx.get(realFs.doc(db, 'patients', 'P1'));
    tx.set(realFs.doc(db, 'patients', 'P1'), { x: 1 });
    return s.exists();
  }));
  assert.equal(out, false);
});
await test('getCountFromServer → 0', async () => {
  const c = await within(fsGuard.getCountFromServer(realFs.collection(db, 'patients')));
  assert.equal(c.data().count, 0);
});
await test('Storage: subir/bajar/borrar rechazado; listAll vacío', async () => {
  const r = realSt.ref(st, 'pacientes/P1/estudios/a.pdf');
  await assert.rejects(within(stGuard.uploadBytes(r, new Uint8Array([1]))), /Modo observador/);
  await assert.rejects(within(stGuard.getDownloadURL(r)), /Modo observador/);
  await assert.rejects(within(stGuard.getBytes(r)), /Modo observador/);
  await assert.rejects(within(stGuard.deleteObject(r)), /Modo observador/);
  const l = await within(stGuard.listAll(realSt.ref(st, 'pacientes')));
  assert.deepEqual(l.items, []);
  const task = stGuard.uploadBytesResumable(r, new Uint8Array([1]));
  const err = await within(new Promise((res) => task.on('state_changed', () => {}, res)));
  assert.match(String(err.message), /Modo observador/);
});

console.log('\nModo observador — sin administración ni ajustes');
await test('perfil local: rol médico, isDemoAccount, sin correo, uid local', () => {
  const p = demo.buildDemoProfile();
  assert.equal(p.role, 'medico');
  assert.equal(p.isDemoAccount, true);
  assert.equal(p.email, '');
  assert.equal(p.uid, demo.DEMO_UID);
});
await test('secciones usuarios/apariencia/configuración/consola bloqueadas (aun con rol administradora)', () => {
  for (const s of ['usuarios', 'apariencia', 'configuracion', 'ceo_console']) {
    assert.equal(perms.canAccessSection('administradora', s), false, s);
    assert.ok(!perms.getAllowedSections('administradora').includes(s), s);
  }
});
await test('acciones de admin bloqueadas (aun con rol administradora)', () => {
  for (const a of ['manageUsers', 'manageFormats', 'manageSystemControl', 'manageStaff', 'manageServicePrices', 'broadcastAnnouncements', 'deletePatient']) {
    assert.equal(perms.canPerform('administradora', a), false, a);
  }
});
await test('capa de servicio: assertNotDemo lanza permission-denied', () => {
  assert.throws(() => demo.assertNotDemo('users.create'), (e) => e.code === 'permission-denied');
});
await test('servicios de ajustes rechazan en demo (membrete, plantillas, catálogo, hospitales)', async () => {
  const { clinicalInstitutionService } = await import('../src/services/clinicalInstitutionService.ts');
  assert.throws(() => clinicalInstitutionService.saveFormatSettings({ fontSize: 9 }), /Modo observador/);
  assert.throws(() => clinicalInstitutionService.saveInstitution({ name: 'X' }), /Modo observador/);
  const tpl = await import('../src/services/insuranceTemplatesService.ts');
  await assert.rejects(tpl.saveInsuranceTemplate({ id: 'x' }), /Modo observador/);
  await assert.rejects(tpl.deleteInsuranceTemplate('x'), /Modo observador/);
  const cat = await import('../src/services/hospitalStudiesCatalogService.ts');
  await assert.rejects(cat.saveHospitalStudiesCatalog({}), /Modo observador/);
  const { tenantService } = await import('../src/services/tenantService.ts');
  assert.throws(() => tenantService.createNewTenant({ id: 'x', name: 'X' }), /Modo observador/);
  assert.throws(() => tenantService.deleteTenant('x'), /Modo observador/);
});
await test('puente AcheSwift: sin sesión anónima ni lectura en demo', async () => {
  const { getAcheSwiftBridge } = await import('../src/lib/acheSwiftFirebase.ts');
  assert.equal(await within(getAcheSwiftBridge()), null);
});

console.log('\nModo observador — sesión temporal');
await test('startDemoSession limpia la pestaña y marca el modo; endDemoSession borra todo', () => {
  setDemo(false);
  sessionStorage.setItem('mediswift_auth_user', '{"uid":"real"}');
  sessionStorage.setItem('ache_swift_patient_payload', '{"folio":"MC-1"}');
  let reloads = 0;
  demo.startDemoSession(() => { reloads += 1; });
  assert.equal(sessionStorage.getItem('mediswift_auth_user'), null);
  assert.equal(sessionStorage.getItem('ache_swift_patient_payload'), null);
  assert.equal(sessionStorage.getItem(demo.DEMO_SESSION_KEY), '1');
  sessionStorage.setItem(demo.DEMO_STORAGE_PREFIX + 'ache_historial', '[{"id":1}]');
  demo.endDemoSession(() => { reloads += 1; });
  assert.equal(sessionStorage.length, 0);
  assert.equal(demo.isDemoSession(), false);
  assert.equal(reloads, 2);
});

console.log('\nFuera del modo observador todo sigue igual');
await test('sin demo: permisos de administradora intactos', () => {
  setDemo(false);
  assert.equal(perms.canAccessSection('administradora', 'usuarios'), true);
  assert.equal(perms.canPerform('administradora', 'manageUsers'), true);
  assert.doesNotThrow(() => demo.assertNotDemo('x'));
});
await test('sin demo: el guard delega al SDK real (getDoc intenta la red)', async () => {
  await assert.rejects(within(fsGuard.getDoc(realFs.doc(db, "patients", "P1")), 1500), /no respondió|offline|unavailable/i);
});

console.log('\nSin credenciales demo en el cliente');
function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|js|mjs)$/.test(f)) out.push(p);
  }
  return out;
}
await test('src/ no usa VITE_DEMO_PASSWORD / VITE_DEMO_EMAIL ni hace login con la cuenta demo', () => {
  const hits = walk('src').filter((p) => /VITE_DEMO_PASSWORD|VITE_DEMO_EMAIL|demo\.password/.test(readFileSync(p, 'utf8')));
  assert.deepEqual(hits, []);
});
await test('la guarda del <head> es idéntica en MediSwift y en AcheSwift', () => {
  const grab = (s) => {
    const i = s.indexOf('/* MODO OBSERVADOR (demo)');
    const j = s.indexOf('</script>', i);
    assert.ok(i > 0 && j > i);
    return s.slice(i, j).split('\n').map((l) => l.trim()).join('\n');
  };
  const ms = grab(readFileSync('index.html', 'utf8'));
  for (const f of ['public/ache-swift/index.html', 'public/ache-swift-his/index.html']) assert.equal(grab(readFileSync(f, 'utf8')), ms, f);
});
await test('vite.config resuelve firebase/firestore y firebase/storage a la capa del observador', () => {
  const v = readFileSync('vite.config.ts', 'utf8');
  assert.match(v, /firebase\\\/firestore\$\/.*firestoreDemoGuard/);
  assert.match(v, /firebase\\\/storage\$\/.*storageDemoGuard/);
});

console.log(`\n${passed} ok, ${failed} fallidas`);
process.exit(failed ? 1 : 0);
