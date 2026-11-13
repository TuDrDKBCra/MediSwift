/**
 * Pruebas de reglas (emulador local, proyecto "demo-*" que nunca toca producción):
 * el modo observador y la cuenta demo antigua NO pueden leer ni escribir datos reales.
 *
 *   npm run test:demo-rules
 * (= firebase emulators:exec --only firestore,storage --project demo-mediswift-rules "node scripts/test-demo-rules.mjs")
 * Requiere Java 11+ en PATH.
 */
import { readFileSync } from 'node:fs';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, collection, getDocs } from 'firebase/firestore';
import { ref, uploadString, getBytes } from 'firebase/storage';

const PROJECT = process.env.GCLOUD_PROJECT || 'demo-mediswift-rules';
if (!PROJECT.startsWith('demo-')) {
  console.error('Solo se permite un proyecto demo-* del emulador.');
  process.exit(1);
}

const env = await initializeTestEnvironment({
  projectId: PROJECT,
  firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  storage: { rules: readFileSync('storage.rules', 'utf8') },
});

await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'users/medico1'), { uid: 'medico1', role: 'medico', activo: true, email: 'dr.uno@mediswift.com' });
  await setDoc(doc(db, 'users/demoLegacy'), {
    uid: 'demoLegacy', role: 'administradora', activo: true, isDemoAccount: true, email: 'demo@mediswift.com',
  });
  await setDoc(doc(db, 'users/demoFlag'), { uid: 'demoFlag', role: 'administradora', activo: true, isDemoAccount: true, email: 'otro@mediswift.com' });
  await setDoc(doc(db, 'patients/P1'), { nombre: 'PACIENTE REAL', folio: 'P1' });
  await setDoc(doc(db, 'mediswift_patients/P2'), { nombre: 'PACIENTE REAL 2' });
  await setDoc(doc(db, 'hc_pacientes_global/H1'), { nombre: 'HC REAL' });
  await setDoc(doc(db, 'settings/hospital_customizations'), { membrete: 'real' });
  await setDoc(doc(db, 'staff/S1'), { nombre: 'Staff' });
  await uploadString(ref(ctx.storage(), 'pacientes/P1/estudios/a.pdf'), 'x', 'raw', { contentType: 'application/pdf' });
});

const observador = env.unauthenticatedContext(); // el modo observador no inicia sesión
const legacyDemo = env.authenticatedContext('demoLegacy', { email: 'demo@mediswift.com', firebase: { sign_in_provider: 'password' } });
const legacyDemoUpper = env.authenticatedContext('demoLegacy', { email: 'Demo@MediSwift.com', firebase: { sign_in_provider: 'password' } });
const demoClaim = env.authenticatedContext('anonDemo', { demo: true, firebase: { sign_in_provider: 'anonymous' } });
const demoFlag = env.authenticatedContext('demoFlag', { email: 'otro@mediswift.com', firebase: { sign_in_provider: 'password' } });
const medico = env.authenticatedContext('medico1', { email: 'dr.uno@mediswift.com', firebase: { sign_in_provider: 'password' } });
const acheAnon = env.authenticatedContext('acheStation', { firebase: { sign_in_provider: 'anonymous' } });

const results = [];
async function t(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
  } catch (e) {
    results.push({ name, ok: false, err: e?.message || String(e) });
  }
}

const demoActors = { observador, legacyDemo, legacyDemoUpper, demoClaim, demoFlag };
for (const [who, ctx] of Object.entries(demoActors)) {
  const db = ctx.firestore();
  await t(`${who}: no lee patients`, () => assertFails(getDoc(doc(db, 'patients/P1'))));
  await t(`${who}: no lista patients`, () => assertFails(getDocs(collection(db, 'patients'))));
  await t(`${who}: no lee mediswift_patients`, () => assertFails(getDoc(doc(db, 'mediswift_patients/P2'))));
  await t(`${who}: no crea paciente`, () => assertFails(setDoc(doc(db, 'patients/NEW'), { nombre: 'X' })));
  await t(`${who}: no modifica paciente`, () => assertFails(updateDoc(doc(db, 'patients/P1'), { nombre: 'X' })));
  await t(`${who}: no lee HC AcheSwift`, () => assertFails(getDoc(doc(db, 'hc_pacientes_global/H1'))));
  await t(`${who}: no escribe HC AcheSwift`, () => assertFails(setDoc(doc(db, 'hc_pacientes_global/H2'), { nombre: 'X' })));
  await t(`${who}: no lee settings/membrete`, () => assertFails(getDoc(doc(db, 'settings/hospital_customizations'))));
  await t(`${who}: no escribe settings/membrete`, () => assertFails(setDoc(doc(db, 'settings/hospital_customizations'), { membrete: 'x' })));
  await t(`${who}: no lee usuarios`, () => assertFails(getDoc(doc(db, 'users/medico1'))));
  await t(`${who}: no crea usuarios`, () => assertFails(setDoc(doc(db, 'users/nuevo'), { role: 'administradora', activo: true })));
  await t(`${who}: no lee staff`, () => assertFails(getDoc(doc(db, 'staff/S1'))));
  await t(`${who}: no escribe audit_logs`, () => assertFails(setDoc(doc(db, 'audit_logs/a1'), { x: 1 })));
  await t(`${who}: no lee archivos de pacientes (Storage)`, () => assertFails(getBytes(ref(ctx.storage(), 'pacientes/P1/estudios/a.pdf'))));
  await t(`${who}: no sube archivos (Storage)`, () =>
    assertFails(uploadString(ref(ctx.storage(), 'pacientes/P1/estudios/b.pdf'), 'x', 'raw', { contentType: 'application/pdf' })));
}
await t('cuenta demo antigua no puede quitarse isDemoAccount', () =>
  assertFails(updateDoc(doc(legacyDemo.firestore(), 'users/demoLegacy'), { isDemoAccount: false })));
await t('usuario real no puede marcarse/desmarcarse isDemoAccount', () =>
  assertFails(updateDoc(doc(medico.firestore(), 'users/medico1'), { isDemoAccount: true })));

// Controles: los usuarios reales y las estaciones AcheSwift siguen funcionando.
await t('control: médico real lee paciente', () => assertSucceeds(getDoc(doc(medico.firestore(), 'patients/P1'))));
await t('control: médico real escribe paciente', () => assertSucceeds(setDoc(doc(medico.firestore(), 'patients/P3'), { nombre: 'Y' })));
await t('control: médico real edita su teléfono', () => assertSucceeds(updateDoc(doc(medico.firestore(), 'users/medico1'), { telefono: '1' })));
await t('control: médico real lee archivo (Storage)', () => assertSucceeds(getBytes(ref(medico.storage(), 'pacientes/P1/estudios/a.pdf'))));
await t('control: estación AcheSwift anónima escribe HC', () => assertSucceeds(setDoc(doc(acheAnon.firestore(), 'hc_pacientes_global/H3'), { nombre: 'Z' })));
await t('control: estación AcheSwift anónima lee settings', () => assertSucceeds(getDoc(doc(acheAnon.firestore(), 'settings/hospital_customizations'))));

await env.cleanup();
let failed = 0;
for (const r of results) {
  if (!r.ok) failed += 1;
  console.log(`  ${r.ok ? 'ok  ' : 'FAIL'} ${r.name}${r.ok ? '' : '  → ' + r.err}`);
}
console.log(`\n${results.length - failed} ok, ${failed} fallidas`);
process.exit(failed ? 1 : 0);
