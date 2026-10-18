// Pruebas de las reglas de suppliers, purchase_orders y auxiliary_requests contra el EMULADOR (nunca producción).
//   npx firebase emulators:exec --only firestore --project demo-compras \
//     --config scripts/emulator/firebase.test.json "node scripts/test-rules-compras-lab.mjs"
// Roles que escriben, según src/constants/permissions.ts y las vistas PurchasesView / AuxiliaryView:
//   compras y proveedores: farmacia, administradora, director
//   crear solicitudes aux.: medico, cirujano, especialista, enfermeria, administradora, director
//   completar/cancelar:     laboratorio, imagenologia, administradora, director
import fs from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { setDoc, getDoc, getDocs, updateDoc, deleteDoc, doc, collection, query, where, orderBy, serverTimestamp, setLogLevel } from 'firebase/firestore';
setLogLevel('silent');

const env = await initializeTestEnvironment({ projectId: 'demo-compras', firestore: { rules: fs.readFileSync(process.env.RULES_FILE || 'firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } });
const R = {
  admin: 'administradora', dir: 'director', med: 'medico', cir: 'cirujano', esp: 'especialista', enf: 'enfermeria',
  farm: 'farmacia', lab: 'laboratorio', img: 'imagenologia', recep: 'recepcionista', recepcion: 'recepcion', coord: 'coordinadora_seguros',
};
const seed = async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const [u, role] of Object.entries(R)) await setDoc(doc(db, 'users', u), { role, activo: true, email: u + '@x' });
    await setDoc(doc(db, 'users', 'inactivo'), { role: 'farmacia', activo: false });
    await setDoc(doc(db, 'users', 'inactivoLab'), { role: 'laboratorio', activo: false });
    await setDoc(doc(db, 'suppliers/s1'), { nombre: 'Proveedor 1', contacto: 'c', telefono: 't', email: 'e@x', createdAt: 'x', updatedAt: 'x' });
    await setDoc(doc(db, 'purchase_orders/o1'), { supplierId: 's1', supplierNombre: 'Proveedor 1', items: [], status: 'Borrador', requestedBy: 'X', requestedByUid: 'farm', createdAt: 'x', updatedAt: 'x' });
    await setDoc(doc(db, 'auxiliary_requests/a1'), { patientId: 'pt1', patientNombre: 'P', type: 'laboratorio', studies: ['BH'], status: 'pendiente', requestedBy: 'Dr', requestedAt: 'x' });
    await setDoc(doc(db, 'auxiliary_requests/a2'), { patientId: 'pt1', patientNombre: 'P', type: 'imagenologia', studies: ['RX'], status: 'pendiente', requestedBy: 'Dr', requestedAt: 'x' });
    await setDoc(doc(db, 'auxiliary_requests/done'), { patientId: 'pt1', patientNombre: 'P', type: 'laboratorio', studies: ['BH'], status: 'completado', requestedBy: 'Dr', requestedAt: 'x', resultsText: 'ok' });
  });
};
const as = (u) => (u === null ? env.unauthenticatedContext().firestore() : env.authenticatedContext(u).firestore());
let pass = 0; const fails = [];
const t = async (name, fn) => { await seed(); try { await fn(); pass++; console.log('  ✓', name); } catch (e) { fails.push(name); console.log('  ✗', name, '\n     ', String(e.message).split('\n')[0]); } };
const ok = assertSucceeds, no = assertFails;
const ALL = Object.keys(R);
const ghost = 'sinDoc';   // autenticado sin documento en users

const supplier = (n = 'Nuevo') => ({ nombre: n, contacto: 'c', telefono: 't', email: 'e@x', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
const order = (uid, status = 'Borrador') => ({ supplierId: 's1', supplierNombre: 'Proveedor 1', items: [{ medId: 'm', medicamento: 'Med', cantidad: 2 }], status, requestedBy: 'Fulano', requestedByUid: uid, createdAt: 'x', updatedAt: 'x' });
const auxReq = (type = 'laboratorio', status = 'pendiente') => ({ patientId: 'pt1', patientNombre: 'P', type, studies: ['BH'], priority: 'rutina', status, requestedBy: 'Dr', requestedAt: new Date().toISOString(), updatedAt: serverTimestamp(), notes: '' });
const complete = { status: 'completado', completedBy: 'Tec', completedAt: new Date().toISOString(), resultsText: 'Normal', resultAttachments: [], updatedAt: serverTimestamp() };

console.log('\n[suppliers]');
await t('lectura: todo rol activo lee; sin documento, inactivo y no autenticado no', async () => {
  for (const u of ALL) await ok(getDoc(doc(as(u), 'suppliers/s1')));
  for (const u of ALL) await ok(getDocs(collection(as(u), 'suppliers')));
  await no(getDoc(doc(as(ghost), 'suppliers/s1'))); await no(getDoc(doc(as('inactivo'), 'suppliers/s1'))); await no(getDoc(doc(as(null), 'suppliers/s1')));
  await no(getDocs(collection(as(ghost), 'suppliers'))); await no(getDocs(collection(as(null), 'suppliers')));
});
await t('crear (setDoc merge como saveSupplier): farmacia, administradora y director SÍ', async () => {
  for (const u of ['farm', 'admin', 'dir']) await ok(setDoc(doc(as(u), 'suppliers/n_' + u), supplier(u), { merge: true }));
});
await t('actualizar proveedor existente: farmacia, administradora y director SÍ', async () => {
  for (const u of ['farm', 'admin', 'dir']) await ok(setDoc(doc(as(u), 'suppliers/s1'), { nombre: 'Editado ' + u, updatedAt: 'y' }, { merge: true }));
});
await t('crear/actualizar: los demás roles NO (médico, cirujano, especialista, enfermería, lab, imagen, recepción, coordinadora)', async () => {
  for (const u of ['med', 'cir', 'esp', 'enf', 'lab', 'img', 'recep', 'recepcion', 'coord']) {
    await no(setDoc(doc(as(u), 'suppliers/x_' + u), supplier(u)));
    await no(updateDoc(doc(as(u), 'suppliers/s1'), { nombre: 'hack' }));
  }
});
await t('crear/actualizar: sin documento, inactivo y no autenticado NO', async () => {
  for (const u of [ghost, 'inactivo', null]) { await no(setDoc(doc(as(u), 'suppliers/g'), supplier())); await no(updateDoc(doc(as(u), 'suppliers/s1'), { nombre: 'x' })); }
});
await t('nombre debe ser texto', async () => {
  await no(setDoc(doc(as('farm'), 'suppliers/bad'), { ...supplier(), nombre: 123 })); await no(setDoc(doc(as('farm'), 'suppliers/bad2'), { contacto: 'c' }));
});
await t('borrar: solo administradora y director', async () => {
  for (const u of ['farm', 'med', 'enf', 'lab', 'img', 'recep', 'coord', ghost, 'inactivo', null]) await no(deleteDoc(doc(as(u), 'suppliers/s1')));
  await ok(deleteDoc(doc(as('admin'), 'suppliers/s1')));
  await seed(); await ok(deleteDoc(doc(as('dir'), 'suppliers/s1')));
});

console.log('\n[purchase_orders]');
await t('lectura: todo rol activo lee; sin documento, inactivo y no autenticado no', async () => {
  for (const u of ALL) { await ok(getDoc(doc(as(u), 'purchase_orders/o1'))); await ok(getDocs(collection(as(u), 'purchase_orders'))); }
  for (const u of [ghost, 'inactivo', null]) { await no(getDoc(doc(as(u), 'purchase_orders/o1'))); await no(getDocs(collection(as(u), 'purchase_orders'))); }
});
await t('crear orden (saveOrder): farmacia, administradora y director SÍ, con su propio requestedByUid', async () => {
  for (const u of ['farm', 'admin', 'dir']) await ok(setDoc(doc(collection(as(u), 'purchase_orders')), order(u), { merge: true }));
});
await t('crear orden: NO con requestedByUid de otra persona (suplantación)', async () => {
  await no(setDoc(doc(as('farm'), 'purchase_orders/spoof'), order('admin'))); await no(setDoc(doc(as('farm'), 'purchase_orders/spoof2'), order('')));
});
await t('crear orden: NO con estado inválido', async () => {
  await no(setDoc(doc(as('farm'), 'purchase_orders/bad'), order('farm', 'Hackeada')));
});
await t('crear orden: los demás roles NO (médico, enfermería, lab, imagen, recepción, coordinadora, etc.)', async () => {
  for (const u of ['med', 'cir', 'esp', 'enf', 'lab', 'img', 'recep', 'recepcion', 'coord']) await no(setDoc(doc(as(u), 'purchase_orders/x_' + u), order(u)));
});
await t('crear orden: sin documento, inactivo y no autenticado NO', async () => {
  await no(setDoc(doc(as(ghost), 'purchase_orders/g'), order(ghost))); await no(setDoc(doc(as('inactivo'), 'purchase_orders/g'), order('inactivo'))); await no(setDoc(doc(as(null), 'purchase_orders/g'), order('x')));
});
await t('cambiar estado (updateOrderStatus, con sentAt/receivedAt): farmacia, administradora y director SÍ', async () => {
  for (const [u, st] of [['farm', 'Enviada'], ['admin', 'Recibida Parcial'], ['dir', 'Completada']]) await ok(updateDoc(doc(as(u), 'purchase_orders/o1'), { status: st, updatedAt: 'y', sentAt: 'y', receivedAt: 'y' }));
});
await t('cambiar estado: estado inválido NO; los demás roles, sin documento, inactivo y anónimo NO', async () => {
  await no(updateDoc(doc(as('farm'), 'purchase_orders/o1'), { status: 'Otro' }));
  for (const u of ['med', 'enf', 'lab', 'img', 'recep', 'coord', ghost, 'inactivo', null]) await no(updateDoc(doc(as(u), 'purchase_orders/o1'), { status: 'Completada' }));
});
await t('borrar: solo administradora y director', async () => {
  for (const u of ['farm', 'med', 'enf', 'lab', 'img', 'recep', 'coord', ghost, 'inactivo', null]) await no(deleteDoc(doc(as(u), 'purchase_orders/o1')));
  await ok(deleteDoc(doc(as('admin'), 'purchase_orders/o1')));
  await seed(); await ok(deleteDoc(doc(as('dir'), 'purchase_orders/o1')));
});

console.log('\n[auxiliary_requests]');
await t('lectura: todo rol activo lee (incluidas las consultas del hook con where/orderBy); sin documento, inactivo y anónimo no', async () => {
  for (const u of ALL) {
    await ok(getDoc(doc(as(u), 'auxiliary_requests/a1')));
    await ok(getDocs(query(collection(as(u), 'auxiliary_requests'), where('type', '==', 'laboratorio'), orderBy('requestedAt', 'desc'))));
    await ok(getDocs(query(collection(as(u), 'auxiliary_requests'), where('patientId', '==', 'pt1'))));
  }
  for (const u of [ghost, 'inactivo', null]) { await no(getDoc(doc(as(u), 'auxiliary_requests/a1'))); await no(getDocs(collection(as(u), 'auxiliary_requests'))); }
});
await t('crear solicitud (HC / Solicitudes, laboratorio e imagenología): médico, cirujano, especialista, enfermería, admin y director SÍ', async () => {
  for (const u of ['med', 'cir', 'esp', 'enf', 'admin', 'dir']) { await ok(setDoc(doc(as(u), 'auxiliary_requests/l_' + u), auxReq('laboratorio'))); await ok(setDoc(doc(as(u), 'auxiliary_requests/i_' + u), auxReq('imagenologia'))); }
});
await t('crear resultado externo ya completado (ExternalResultModal): médico SÍ', async () => {
  await ok(setDoc(doc(as('med'), 'auxiliary_requests/ext'), { ...auxReq('laboratorio', 'completado'), completedBy: 'Dr', completedAt: 'x', resultsText: 'r', resultAttachments: [] }));
});
await t('crear solicitud: tipo o estado inválidos NO', async () => {
  await no(setDoc(doc(as('med'), 'auxiliary_requests/t1'), auxReq('otro'))); await no(setDoc(doc(as('med'), 'auxiliary_requests/t2'), auxReq('laboratorio', 'cancelado'))); await no(setDoc(doc(as('med'), 'auxiliary_requests/t3'), auxReq('laboratorio', 'basura')));
});
await t('crear solicitud: farmacia, recepción, coordinadora NO; sin documento, inactivo y anónimo NO', async () => {
  for (const u of ['farm', 'recep', 'recepcion', 'coord', ghost, 'inactivo', null]) await no(setDoc(doc(as(u), 'auxiliary_requests/x_' + u), auxReq()));
});
await t('completar/capturar resultado (completeRequest): laboratorio, imagenología, médico, enfermería, admin y director SÍ', async () => {
  await ok(updateDoc(doc(as('lab'), 'auxiliary_requests/a1'), complete));
  await ok(updateDoc(doc(as('img'), 'auxiliary_requests/a2'), complete));
  await seed();
  await ok(updateDoc(doc(as('med'), 'auxiliary_requests/a1'), complete));
  await ok(updateDoc(doc(as('admin'), 'auxiliary_requests/a1'), complete));
  await ok(updateDoc(doc(as('dir'), 'auxiliary_requests/a2'), complete));
});
await t('cancelar pendiente (cancelRequest, con notes): laboratorio y admin SÍ', async () => {
  const c = { status: 'cancelado', completedBy: 'Tec', completedAt: 'x', updatedAt: serverTimestamp(), notes: 'Muestra insuficiente' };
  await ok(updateDoc(doc(as('lab'), 'auxiliary_requests/a1'), c)); await ok(updateDoc(doc(as('admin'), 'auxiliary_requests/a2'), c));
});
await t('completar: farmacia, recepción, coordinadora NO; sin documento, inactivo y anónimo NO', async () => {
  for (const u of ['farm', 'recep', 'recepcion', 'coord', ghost, 'inactivo', 'inactivoLab', null]) await no(updateDoc(doc(as(u), 'auxiliary_requests/a1'), complete));
});
await t('editar estudio completado: personal autorizado con parametricData SÍ, pero NO alterar paciente ni tipo', async () => {
  await ok(updateDoc(doc(as('lab'), 'auxiliary_requests/done'), {
    resultsText: 'editado',
    parametricData: [{ id: '1', parametro: 'Glucosa', resultado: '95', unidades: 'mg/dL', referencia: '70-100' }],
    updatedAt: serverTimestamp(),
  }));
  await ok(updateDoc(doc(as('admin'), 'auxiliary_requests/done'), {
    resultsText: 'editado admin',
    updatedAt: serverTimestamp(),
  }));
  await no(updateDoc(doc(as('lab'), 'auxiliary_requests/a1'), { ...complete, status: 'otro' }));
  await no(updateDoc(doc(as('lab'), 'auxiliary_requests/a1'), { ...complete, patientId: 'ptOtro' }));
  await no(updateDoc(doc(as('lab'), 'auxiliary_requests/a1'), { ...complete, type: 'imagenologia' }));
});
await t('borrar: solo administradora y director', async () => {
  for (const u of ['med', 'enf', 'lab', 'img', 'farm', 'recep', 'coord', ghost, 'inactivo', null]) await no(deleteDoc(doc(as(u), 'auxiliary_requests/a1')));
  await ok(deleteDoc(doc(as('admin'), 'auxiliary_requests/a1')));
  await seed(); await ok(deleteDoc(doc(as('dir'), 'auxiliary_requests/a1')));
});

console.log('\n[no se abrió nada más]');
await t('colecciones sin regla siguen denegadas (auxiliary_requests_x, compras_x)', async () => {
  await no(getDoc(doc(as('admin'), 'compras_x/1'))); await no(setDoc(doc(as('admin'), 'otra_cosa/1'), { a: 1 }));
});

console.log(`\n${pass} pasaron, ${fails.length} fallaron`);
if (fails.length) { console.log('FALLARON:\n - ' + fails.join('\n - ')); }
await env.cleanup();
process.exit(fails.length ? 1 : 0);
