// Regresión de las reglas de Firestore del flujo normal (patients, clinicalNotes, agenda, cola_recepcion,
// hc_pacientes_global, chat, presence, users.create solo admin, pharmacy_requests, settings, roles) contra el EMULADOR.
//   RULES_FILE=firestore.rules npx firebase emulators:exec --only firestore --project demo-final \
//     --config scripts/emulator/firebase.test.json "node scripts/test-rules-regression.mjs"
// Con RULES_SIN_MOTOR=1 se omite el caso que exige que el motor esté presente (para comparar con el archivo sin motor).
import fs from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { setDoc, getDoc, updateDoc, deleteDoc, doc, addDoc, collection, serverTimestamp, setLogLevel, Timestamp } from 'firebase/firestore';
setLogLevel('silent');
const env = await initializeTestEnvironment({ projectId: 'demo-final', firestore: { rules: fs.readFileSync((process.env.RULES_FILE || 'firestore.rules'),'utf8'), host:'127.0.0.1', port:8080 }});
const R = { admin:'administradora', dir:'director', med:'medico', enf:'enfermeria', recep:'recepcion', recepcionista:'recepcionista', farm:'farmacia', coord:'coordinadora_seguros', img:'imagenologia' };
await env.withSecurityRulesDisabled(async (ctx)=>{
  const db=ctx.firestore();
  for (const [u,role] of Object.entries(R)) await setDoc(doc(db,'users',u),{role,activo:true,email:u+'@x'});
  await setDoc(doc(db,'users','inactivo'),{role:'medico',activo:false});
  await setDoc(doc(db,'pharmacy_requests/p1'),{estado:'pendiente'});
  await setDoc(doc(db,'patients/pt1'),{nombre:'X'});
  await setDoc(doc(db,'patients/pt1/clinicalNotes/n1'),{status:'borrador'});
  await setDoc(doc(db,'patients/pt1/clinicalNotes/n2'),{status:'cerrada',addenda:[],createdAtServer:Timestamp.fromMillis(Date.now()-3600e3*5)});
  await setDoc(doc(db,'settings/otro'),{a:1});
  await setDoc(doc(db,'settings/hc_aseguradoras_cat'),{a:1});
  await setDoc(doc(db,'settings/hc_medicos_catalog'),{a:1});
  await setDoc(doc(db,'settings/branding'),{a:1});
});
const as = (u)=> u===null ? env.unauthenticatedContext().firestore() : env.authenticatedContext(u).firestore();
let pass=0; const fails=[];
const t=async(name,fn)=>{ try{ await fn(); pass++; console.log('  ✓',name);}catch(e){fails.push(name); console.log('  ✗',name,'\n     ',String(e.message).split('\n')[0]);} };
const ok=assertSucceeds, no=assertFails;

console.log('\n[users]');
await t('uid sin doc NO crea su users con role administradora', async()=>{ await no(setDoc(doc(as('nuevo'),'users/nuevo'),{role:'administradora',activo:true})); });
await t('uid sin doc NO crea su users con role medico/recepcionista activo', async()=>{ await no(setDoc(doc(as('nuevo'),'users/nuevo'),{role:'medico',activo:true})); await no(setDoc(doc(as('nuevo'),'users/nuevo'),{role:'recepcionista',activo:false})); });
await t('sin sesión NO crea users', async()=>{ await no(setDoc(doc(as(null),'users/x'),{role:'administradora',activo:true})); });
await t('usuario existente NO crea doc de otro uid', async()=>{ await no(setDoc(doc(as('med'),'users/otro'),{role:'administradora',activo:true})); });
await t('administradora SÍ crea usuarios', async()=>{ await ok(setDoc(doc(as('admin'),'users/nuevo2'),{role:'medico',activo:true})); });
await t('director SÍ crea usuarios', async()=>{ await ok(setDoc(doc(as('dir'),'users/nuevo3'),{role:'enfermeria',activo:true})); });
await t('usuario normal NO cambia su role ni activo', async()=>{ await no(updateDoc(doc(as('med'),'users/med'),{role:'administradora'})); await no(updateDoc(doc(as('enf'),'users/enf'),{activo:false})); });
await t('usuario normal SÍ actualiza su perfil (accesibilidad/nombre) sin tocar role/activo', async()=>{ await ok(updateDoc(doc(as('med'),'users/med'),{role:'medico',activo:true,accessibility:{themeMode:'dark'}})); });
await t('usuario normal NO edita el perfil de otro', async()=>{ await no(updateDoc(doc(as('med'),'users/enf'),{role:'medico'})); });
await t('admin SÍ cambia roles; solo admin borra', async()=>{ await ok(updateDoc(doc(as('admin'),'users/enf'),{role:'enfermeria',activo:true})); await no(deleteDoc(doc(as('med'),'users/enf'))); await ok(deleteDoc(doc(as('admin'),'users/nuevo3'))); });
await t('lectura de users: usuario con sesión (igual que v29)', async()=>{ await ok(getDoc(doc(as('med'),'users/admin'))); await no(getDoc(doc(as(null),'users/admin'))); });

console.log('\n[pharmacy_requests]');
await t('sin doc de usuario / inactivo NO lee ni escribe', async()=>{ await no(getDoc(doc(as('ghost'),'pharmacy_requests/p1'))); await no(updateDoc(doc(as('ghost'),'pharmacy_requests/p1'),{estado:'x'})); await no(setDoc(doc(as('inactivo'),'pharmacy_requests/p9'),{a:1})); });
await t('con sesión pero sin perfil NO borra', async()=>{ await no(deleteDoc(doc(as('ghost'),'pharmacy_requests/p1'))); });
await t('médico/enfermería/farmacia leen, crean y actualizan', async()=>{ for(const u of ['med','enf','farm']){ await ok(getDoc(doc(as(u),'pharmacy_requests/p1'))); await ok(setDoc(doc(as(u),'pharmacy_requests/'+u),{estado:'n'})); await ok(updateDoc(doc(as(u),'pharmacy_requests/p1'),{estado:u})); } });
await t('solo admin/director borran', async()=>{ await no(deleteDoc(doc(as('med'),'pharmacy_requests/p1'))); await no(deleteDoc(doc(as('farm'),'pharmacy_requests/p1'))); await ok(deleteDoc(doc(as('admin'),'pharmacy_requests/med'))); await ok(deleteDoc(doc(as('dir'),'pharmacy_requests/enf'))); });

console.log('\n[settings / plantillas_pdf]');
await t('clínico escribe hc_aseguradoras_cat y hc_medicos_catalog', async()=>{ for(const u of ['med','enf','recep','recepcionista','coord']){ await ok(setDoc(doc(as(u),'settings/hc_aseguradoras_cat'),{a:u})); await ok(setDoc(doc(as(u),'settings/hc_medicos_catalog'),{a:u})); } });
await t('clínico NO escribe otros settings (otro, branding)', async()=>{ for(const u of ['med','enf','recep','coord']){ await no(setDoc(doc(as(u),'settings/otro'),{a:1})); await no(setDoc(doc(as(u),'settings/branding'),{a:1})); } });
await t('admin escribe otros settings; usuario activo los lee', async()=>{ await ok(setDoc(doc(as('admin'),'settings/otro'),{a:2})); await ok(getDoc(doc(as('med'),'settings/otro'))); await no(getDoc(doc(as('ghost'),'settings/otro'))); });
await t('plantillas_pdf: clínico escribe, activo lee, sin perfil no', async()=>{ await ok(setDoc(doc(as('med'),'plantillas_pdf/a'),{x:1})); await ok(getDoc(doc(as('enf'),'plantillas_pdf/a'))); await no(setDoc(doc(as('ghost'),'plantillas_pdf/b'),{x:1})); await no(getDoc(doc(as(null),'plantillas_pdf/a'))); });
await t('insurance_templates: lee activo, escribe admin', async()=>{ await ok(setDoc(doc(as('admin'),'insurance_templates/a'),{x:1})); await ok(getDoc(doc(as('med'),'insurance_templates/a'))); await no(setDoc(doc(as('med'),'insurance_templates/b'),{x:1})); });

await t('settings/insurers_migration, insurance_ai y aseguradoras_frozen: ni admin ni director ni médico escriben (la coordinadora solo escribe insurance_ai, y solo con el motor)', async()=>{ for(const d of ['insurers_migration','insurance_ai','aseguradoras_frozen']){ for(const u of ['admin','dir','med']) await no(setDoc(doc(as(u),'settings/'+d),{a:1})); if(d!=='insurance_ai'||process.env.RULES_SIN_MOTOR) await no(setDoc(doc(as('coord'),'settings/'+d),{a:1})); } if(!process.env.RULES_SIN_MOTOR) await ok(setDoc(doc(as('coord'),'settings/insurance_ai'),{enabled:false})); });
if (!process.env.RULES_SIN_MOTOR) {
  await t('motor: usuarios activos leen insurers; médico/enfermería NO escriben; sin perfil NO lee', async()=>{ await env.withSecurityRulesDisabled(async (ctx)=>{ await setDoc(doc(ctx.firestore(),'insurers/q'),{rev:1}); }); for(const u of ['med','enf','recep']){ await ok(getDoc(doc(as(u),'insurers/q'))); await no(setDoc(doc(as(u),'insurers/n_'+u),{rev:1})); } await no(getDoc(doc(as('ghost'),'insurers/q'))); });
  await t('motor: settings/insurers_migration e insurance_ai no son legibles por médico/enfermería/recepción/farmacia', async()=>{ for(const d of ['insurers_migration','insurance_ai']) for(const u of ['med','enf','recep','farm','img']) await no(getDoc(doc(as(u),'settings/'+d))); });
} else {
  await t('colecciones del motor denegadas (archivo sin motor)', async()=>{ for(const p of ['insurers/q','settings_backup/x','ai_mapping_runs/r','informes_emitidos/i','mapping_feedback/f']){ await no(setDoc(doc(as('admin'),p),{a:1})); await no(getDoc(doc(as('admin'),p))); } });
}

console.log('\n[hc_pacientes_global / cola_recepcion / roles]');
await t('recepcion y recepcionista leen/escriben hc_pacientes_global y cola_recepcion', async()=>{ for(const u of ['recep','recepcionista']){ await ok(setDoc(doc(as(u),'hc_pacientes_global/'+u),{a:1})); await ok(getDoc(doc(as(u),'hc_pacientes_global/'+u))); await ok(setDoc(doc(as(u),'cola_recepcion/'+u),{a:1})); await ok(updateDoc(doc(as(u),'cola_recepcion/'+u),{a:2})); await ok(deleteDoc(doc(as(u),'cola_recepcion/'+u))); } });
await t('hc_pacientes_global / cola_recepcion: sin perfil e imagenología NO escriben; sin perfil no lee', async()=>{ await no(setDoc(doc(as('ghost'),'cola_recepcion/g'),{a:1})); await no(setDoc(doc(as('img'),'hc_pacientes_global/g'),{a:1})); await no(getDoc(doc(as('ghost'),'hc_pacientes_global/recep'))); await ok(getDoc(doc(as('img'),'hc_pacientes_global/recep'))); });
await t('coordinadora_seguros: clinicalWriter (patients, agenda)', async()=>{ await ok(setDoc(doc(as('coord'),'patients/ptC'),{a:1})); await ok(setDoc(doc(as('coord'),'agenda/a1'),{a:1})); await no(setDoc(doc(as('coord'),'users/zzz'),{role:'administradora',activo:true})); });

console.log('\n[regresión flujo de sincronización]');
await t('patients: clínico crea/actualiza; nadie borra; sin perfil no lee', async()=>{ for(const u of ['med','enf','recep','recepcionista']){ await ok(setDoc(doc(as(u),'patients/p_'+u),{n:1})); await ok(updateDoc(doc(as(u),'patients/p_'+u),{n:2})); await no(deleteDoc(doc(as(u),'patients/p_'+u))); } await ok(getDoc(doc(as('img'),'patients/pt1'))); await no(getDoc(doc(as('ghost'),'patients/pt1'))); await no(setDoc(doc(as('ghost'),'patients/g'),{n:1})); });
await t('clinicalNotes: crear borrador/cerrada, editar borrador, cerrada fuera de gracia solo con addenda+1', async()=>{
  const d=as('med');
  await ok(setDoc(doc(d,'patients/pt1/clinicalNotes/nn'),{status:'borrador'}));
  await ok(setDoc(doc(d,'patients/pt1/clinicalNotes/nc'),{status:'cerrada'}));
  await no(setDoc(doc(d,'patients/pt1/clinicalNotes/nx'),{status:'otro'}));
  await ok(updateDoc(doc(d,'patients/pt1/clinicalNotes/n1'),{status:'cerrada'}));
  await no(updateDoc(doc(d,'patients/pt1/clinicalNotes/n2'),{texto:'edit'}));
  await ok(updateDoc(doc(d,'patients/pt1/clinicalNotes/n2'),{addenda:[{t:1}],updatedAt:1}));
  await no(updateDoc(doc(d,'patients/pt1/clinicalNotes/n2'),{addenda:[{t:1}],updatedAt:1,extra:1}));
  await ok(updateDoc(doc(as('admin'),'patients/pt1/clinicalNotes/n2'),{texto:'admin'}));
  await no(deleteDoc(doc(as('enf'),'patients/pt1/clinicalNotes/n2')));
  await ok(deleteDoc(doc(as('admin'),'patients/pt1/clinicalNotes/n2')));
  await no(getDoc(doc(as('ghost'),'patients/pt1/clinicalNotes/n1')));
});
await t('consentimientos: crear borrador/cerrada, editar solo borrador', async()=>{ const d=as('med'); await ok(setDoc(doc(d,'patients/pt1/consentimientos/c1'),{status:'borrador'})); await ok(updateDoc(doc(d,'patients/pt1/consentimientos/c1'),{status:'cerrada'})); await no(updateDoc(doc(d,'patients/pt1/consentimientos/c1'),{x:1})); });
await t('agenda, beds: clínico escribe; sin perfil no', async()=>{ for(const u of ['med','recep','recepcionista']){ await ok(setDoc(doc(as(u),'agenda/g_'+u),{a:1})); await ok(setDoc(doc(as(u),'beds/b_'+u),{a:1})); } await no(setDoc(doc(as('ghost'),'agenda/x'),{a:1})); await no(setDoc(doc(as('img'),'beds/x'),{a:1})); });
await t('chat_messages: activo crea; edita/borra solo el autor o admin', async()=>{ await ok(setDoc(doc(as('med'),'chat_messages/m1'),{fromUid:'med',t:'hola'})); await ok(updateDoc(doc(as('med'),'chat_messages/m1'),{t:'edit'})); await no(updateDoc(doc(as('enf'),'chat_messages/m1'),{t:'x'})); await no(setDoc(doc(as('ghost'),'chat_messages/m2'),{fromUid:'ghost'})); await ok(deleteDoc(doc(as('admin'),'chat_messages/m1'))); });
await t('presence: cada uno escribe la suya; activos leen', async()=>{ await ok(setDoc(doc(as('med'),'presence/med'),{on:1})); await no(setDoc(doc(as('med'),'presence/enf'),{on:1})); await ok(getDoc(doc(as('enf'),'presence/med'))); await no(getDoc(doc(as('ghost'),'presence/med'))); });
await t('meds, med_stock_movements, announcements, staff', async()=>{ await ok(setDoc(doc(as('farm'),'meds/m'),{a:1})); await no(setDoc(doc(as('recep'),'meds/m'),{a:1})); await ok(setDoc(doc(as('med'),'med_stock_movements/s'),{a:1})); await no(updateDoc(doc(as('med'),'med_stock_movements/s'),{a:2})); await ok(setDoc(doc(as('admin'),'announcements/a'),{a:1})); await no(setDoc(doc(as('med'),'announcements/a'),{a:1})); await ok(getDoc(doc(as('med'),'staff/x'))); await ok(setDoc(doc(as('med'),'staff/x'),{a:1})); await ok(setDoc(doc(as('admin'),'staff/y'),{a:1})); await no(setDoc(doc(as('enf'),'staff/x'),{a:1})); });
await t('radiografias: lectura activa, escritura nunca; colección no listada denegada', async()=>{ await ok(getDoc(doc(as('med'),'radiografias/r'))); await no(setDoc(doc(as('admin'),'radiografias/r'),{a:1})); await no(setDoc(doc(as('admin'),'coleccion_desconocida/x'),{a:1})); });

console.log(`\n${pass} pasaron, ${fails.length} fallaron`);
await env.cleanup();
if(fails.length){ console.log(fails.map(f=>' - '+f).join('\n')); process.exit(1);} 
