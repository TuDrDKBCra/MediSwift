/**
 * Pruebas de integridad de la sincronización MediSwift ↔ AcheSwift (bloqueantes 1–7 de la revisión de DE).
 * Uso: npx tsx scripts/test-sync-integridad.mjs
 */
import assert from 'node:assert/strict';
import {
  normalizeSexo,
  acheAseguradoraFrom,
  acheSwiftToMediSwiftPatient,
  mediSwiftToAcheSwiftFormData,
  resolveAchePatientId,
  isAchePatientDocument,
  attachAcheDocumentAsEvent,
  acheReconcileBucketKey,
  resolveImportedPatientId,
  nameDobKey,
  samePersonName,
} from '../src/utils/acheSwiftAdapter.ts';
import {
  tenantScopedPatch,
  readTenantScoped,
  readTenantFormatSettings,
  isMissingLocalLegacyLogo,
} from '../src/utils/tenantScopedSettings.ts';
import { AcheSwiftSyncService } from '../src/services/acheSwiftSyncService.ts';

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ok  ${name}`);
  } catch (err) {
    failed += 1;
    console.log(`  FAIL ${name}\n       ${err && err.message}`);
  }
}

const basePatient = (over = {}) => ({
  id: 'MC-123',
  nombre: 'LOPEZ PEREZ MARIA',
  fechaIngreso: '2026-11-01',
  prioridad: 'Verde',
  estado: 'En consulta',
  aseguradora: 'GNP',
  edad: 40,
  sexo: 'F',
  rev: 1000,
  ...over,
});

console.log('\n[6] Sexo con mapa exacto');
test('Mujer → F (antes M por startsWith)', () => assert.equal(normalizeSexo('Mujer'), 'F'));
test('Femenino / F / fem → F', () => ['Femenino', 'F', 'fem', ' FEMENINO '].forEach((v) => assert.equal(normalizeSexo(v), 'F')));
test('Masculino / M / masc / Hombre → M', () => ['Masculino', 'M', 'masc', 'hombre'].forEach((v) => assert.equal(normalizeSexo(v), 'M')));
test('Otro / vacío / Mixto → ""', () => ['Otro', '', null, undefined, 'Mixto', 'Masculinoo'].forEach((v) => assert.equal(normalizeSexo(v), '')));
test('genero «Otro» conserva el sexo que ya había', () => {
  const p = acheSwiftToMediSwiftPatient({ folio: 'MC-123', nombre: 'LOPEZ PEREZ MARIA', genero: 'Otro' }, basePatient({ sexo: 'F' }));
  assert.equal(p.sexo, 'F');
});
test('genero «Mujer» se guarda F', () => {
  const p = acheSwiftToMediSwiftPatient({ folio: 'X1', nombre: 'ANA', genero: 'Mujer' }, null);
  assert.equal(p.sexo, 'F');
});

console.log('\n[4] Aseguradora vs expediente/folio');
test('HC nueva usa `aseguradora`', () => assert.equal(acheAseguradoraFrom({ _doc_tipo: 'historia_clinica', aseguradora: 'qualitas' }), 'qualitas'));
test('HC vieja: `expediente` cuenta como aseguradora', () => assert.equal(acheAseguradoraFrom({ _doc_tipo: 'historia_clinica', expediente: 'chubb' }), 'chubb'));
test('Laboratorio viejo: `expediente` es folio, no aseguradora', () => {
  ['solicitud_laboratorio', 'solicitud_imagenologia', 'receta_medica'].forEach((t) =>
    assert.equal(acheAseguradoraFrom({ _doc_tipo: t, expediente: 'MC-123' }), ''));
});
test('Adapter: sin aseguradora entrante se conserva la existente', () => {
  const p = acheSwiftToMediSwiftPatient({ folio: 'MC-123', nombre: 'LOPEZ PEREZ MARIA', _doc_tipo: 'historia_clinica' }, basePatient());
  assert.equal(p.aseguradora, 'GNP');
});
test('Adapter: `expediente_folio` nunca se vuelve aseguradora', () => {
  const p = acheSwiftToMediSwiftPatient({ folio: 'MC-123', nombre: 'LOPEZ PEREZ MARIA', expediente_folio: 'MC-123' }, basePatient());
  assert.equal(p.aseguradora, 'GNP');
});
test('MediSwift → Ache no manda `expediente` con la aseguradora', () => {
  const out = mediSwiftToAcheSwiftFormData(basePatient({ acheSwift: { data: { expediente: 'GNP' }, rev: 1, savedAt: '', source: 'ache-swift' } }));
  assert.equal(out.expediente, undefined);
  assert.equal(out.aseguradora, 'GNP');
});

console.log('\n[7] Alta, cama y estado');
test('Alta entrante gana aunque traiga cama', () => {
  const p = acheSwiftToMediSwiftPatient({ folio: 'MC-123', nombre: 'LOPEZ PEREZ MARIA', estado: 'Alta', cama: '12' }, basePatient({ estado: 'Hospitalizado', cama: '12' }));
  assert.equal(p.estado, 'Alta');
  assert.equal(p.hospitalizado, false);
});
test('Paciente con alta no se re-hospitaliza por una cama vieja', () => {
  const p = acheSwiftToMediSwiftPatient({ folio: 'MC-123', nombre: 'LOPEZ PEREZ MARIA', cama: '12' }, basePatient({ estado: 'Alta' }));
  assert.equal(p.estado, 'Alta');
});
test('cama vacía explícita libera la cama', () => {
  const p = acheSwiftToMediSwiftPatient({ folio: 'MC-123', nombre: 'LOPEZ PEREZ MARIA', cama: '' }, basePatient({ estado: 'Hospitalizado', cama: '7' }));
  assert.equal(p.cama, '');
});
test('sin campo cama se conserva la existente', () => {
  const p = acheSwiftToMediSwiftPatient({ folio: 'MC-123', nombre: 'LOPEZ PEREZ MARIA' }, basePatient({ estado: 'Hospitalizado', cama: '7' }));
  assert.equal(p.cama, '7');
});
test('cama nueva hospitaliza', () => {
  const p = acheSwiftToMediSwiftPatient({ folio: 'MC-123', nombre: 'LOPEZ PEREZ MARIA', cama: '3' }, basePatient());
  assert.equal(p.estado, 'Hospitalizado');
  assert.equal(p.cama, '3');
});
test('MediSwift → Ache manda estado, cama y área explícitos', () => {
  const out = mediSwiftToAcheSwiftFormData(basePatient({ estado: 'Alta', area: 'Urgencias' }));
  assert.equal(out.estado, 'Alta');
  assert.equal(out.cama, '');
  assert.equal(out.area, 'Urgencias');
});

console.log('\n[1] Folio del paciente (no el id del documento)');
test('HC con folio → paciente = folio', () => {
  assert.deepEqual(resolveAchePatientId('1731450000000', { tipo: 'HC', folio: 'MC-123', data: { _doc_tipo: 'historia_clinica' } }), { patientId: 'MC-123', isPatientDoc: true });
});
test('folio anidado en data también cuenta', () => {
  assert.equal(resolveAchePatientId('1731', { data: { _doc_tipo: 'historia_clinica', folio: 'MC-9' } }).patientId, 'MC-9');
});
test('HC vieja sin folio → su propio id (como se creó el paciente)', () => {
  assert.equal(resolveAchePatientId('1731', { tipo: 'HC', data: {} }).patientId, '1731');
});
test('Laboratorio sin folio → sin paciente (no crea paciente nuevo)', () => {
  assert.deepEqual(resolveAchePatientId('1732', { tipo: 'Laboratorio', data: { _doc_tipo: 'solicitud_laboratorio' } }), { patientId: '', isPatientDoc: false });
});
test('Receta / nota / interconsulta no son pacientes', () => {
  ['receta_medica', 'nota_evolucion', 'interconsulta_medica', 'consentimiento_informado', 'resumen_medico'].forEach((t) =>
    assert.equal(isAchePatientDocument({ data: { _doc_tipo: t } }), false));
});
test('Doc escrito por MediSwift sí es paciente', () => assert.equal(isAchePatientDocument({ syncedFrom: 'medi-swift', data: { _doc_tipo: 'receta_medica' } }), true));
test('parseAcheSwiftCloudDoc ya no usa el id del documento como folio', () => {
  const parsed = AcheSwiftSyncService.parseAcheSwiftCloudDoc('1732', { data: { _doc_tipo: 'solicitud_laboratorio', nombre: 'X' } });
  assert.equal(parsed.folio, '');
});
test('Solicitud se registra como evento sin tocar la ficha', () => {
  const existing = basePatient({ historiaClinicaNom004: { motivoConsulta: 'Dolor' } });
  const out = attachAcheDocumentAsEvent(existing, { _doc_tipo: 'solicitud_laboratorio', lab_estudios: 'BH, QS', nombre: 'LOPEZ PEREZ MARIA', aseguradora: 'AXA', genero: 'Masculino', rev: 5 }, 'doc-1');
  assert.equal(out.eventosClinicos.length, 1);
  assert.equal(out.eventosClinicos[0].type, 'solicitud_laboratorio');
  assert.equal(out.eventosClinicos[0].acheDocId, 'doc-1');
  assert.equal(out.aseguradora, 'GNP');
  assert.equal(out.sexo, 'F');
  assert.deepEqual(out.historiaClinicaNom004, { motivoConsulta: 'Dolor' });
});
test('El mismo documento no se duplica; una edición actualiza el evento', () => {
  const once = attachAcheDocumentAsEvent(basePatient(), { _doc_tipo: 'receta_medica', dx: 'A', rev: 5 }, 'doc-2');
  const again = attachAcheDocumentAsEvent(once, { _doc_tipo: 'receta_medica', dx: 'A', rev: 5 }, 'doc-2');
  assert.equal(again, once);
  const edited = attachAcheDocumentAsEvent(once, { _doc_tipo: 'receta_medica', dx: 'B', rev: 6 }, 'doc-2');
  assert.equal(edited.eventosClinicos.length, 1);
  assert.equal(edited.eventosClinicos[0].body, 'B');
});

console.log('\n[1] Agrupación nombre + fecha de nacimiento + folio');
test('Dos pacientes con el mismo nombre y folio distinto quedan separados', () => {
  assert.notEqual(acheReconcileBucketKey('Juan Perez', '1990-01-01', 'A'), acheReconcileBucketKey('Juan Perez', '1990-01-01', 'B'));
});
test('Mismo paciente, mismo folio → misma llave (acentos y mayúsculas no importan)', () => {
  assert.equal(acheReconcileBucketKey('Juan Pérez', '1990-01-01T00:00', 'A'), acheReconcileBucketKey('JUAN  PEREZ', '1990-01-01', 'A'));
});
test('Mismo nombre, otra fecha de nacimiento → llaves distintas', () => {
  assert.notEqual(acheReconcileBucketKey('Juan Perez', '1990-01-01', 'A'), acheReconcileBucketKey('Juan Perez', '1985-05-05', 'A'));
});
test('Con folio propio no se une a otro paciente solo por nombre', () => {
  const r = resolveImportedPatientId({
    incomingId: 'B', nombre: 'Juan Perez', fechaNacimiento: '',
    existingIds: new Map([['A', {}]]), nameDobIndex: new Map(), nameIndex: new Map([['juan perez', 'A']]), allowNameOnly: false,
  });
  assert.deepEqual(r, { targetId: 'B', reason: 'new' });
});
test('Nombre + fecha de nacimiento sí une al mismo paciente', () => {
  const r = resolveImportedPatientId({
    incomingId: 'B', nombre: 'Juan Perez', fechaNacimiento: '1990-01-01',
    existingIds: new Map([['A', {}]]), nameDobIndex: new Map([[nameDobKey('Juan Perez', '1990-01-01'), 'A']]), allowNameOnly: false,
  });
  assert.deepEqual(r, { targetId: 'A', reason: 'name_dob' });
});

console.log('\n[2] Rev vieja y nombre distinto se rechazan');
test('rev vieja → stale', () => assert.equal(AcheSwiftSyncService.shouldRejectAchePayload(900, 'LOPEZ PEREZ MARIA', basePatient()), 'stale'));
test('rev igual → stale', () => assert.equal(AcheSwiftSyncService.shouldRejectAchePayload(1000, 'LOPEZ PEREZ MARIA', basePatient()), 'stale'));
test('nombre de otro paciente con el folio prestado → name_mismatch', () =>
  assert.equal(AcheSwiftSyncService.shouldRejectAchePayload(2000, 'GARCIA RUIZ PEDRO', basePatient()), 'name_mismatch'));
test('mismo paciente en otro orden y sin acentos → acepta', () =>
  assert.equal(AcheSwiftSyncService.shouldRejectAchePayload(2000, 'María López Pérez', basePatient()), null));
test('paciente nuevo → acepta', () => assert.equal(AcheSwiftSyncService.shouldRejectAchePayload(2000, 'Quien Sea', null), null));
test('samePersonName tolera segundo nombre faltante', () => assert.equal(samePersonName('LOPEZ PEREZ MARIA', 'LOPEZ PEREZ MARIA JOSE'), true));

console.log('\n[5] Formato por hospital');
test('Escritura anidada formatSettingsByTenant (no llave con punto)', () => {
  const patch = tenantScopedPatch('formatSettingsByTenant', 'hosp-a', { logoHeight: 80 });
  assert.deepEqual(patch, { formatSettingsByTenant: { 'hosp-a': { logoHeight: 80 } } });
  assert.equal(Object.keys(patch).some((k) => k.includes('.')), false);
});
test('Lee el mapa nuevo', () => assert.deepEqual(readTenantFormatSettings({ formatSettingsByTenant: { 'hosp-a': { a: 1 } } }, 'hosp-a'), { a: 1 }));
test('Lee la llave vieja literal con punto', () => assert.deepEqual(readTenantFormatSettings({ 'formatSettingsByTenant.hosp-a': { a: 2 } }, 'hosp-a'), { a: 2 }));
test('Lee la llave vieja de AcheSwift formatSettings_<id>', () => assert.deepEqual(readTenantFormatSettings({ 'formatSettings_hosp-a': { a: 3 } }, 'hosp-a'), { a: 3 }));
test('Otro hospital NO hereda el formato global', () => assert.equal(readTenantFormatSettings({ formatSettings: { a: 9 } }, 'hosp-b'), undefined));
test('Médica de la Ciudad conserva su formato global viejo', () => assert.deepEqual(readTenantFormatSettings({ formatSettings: { a: 9 } }, 'medicaciudad'), { a: 9 }));
test('activeIdByTenant lee mapa y llave vieja', () => {
  assert.equal(readTenantScoped({ activeIdByTenant: { x: 'i1' } }, 'activeIdByTenant', 'x'), 'i1');
  assert.equal(readTenantScoped({ 'activeIdByTenant.x': 'i2' }, 'activeIdByTenant', 'x'), 'i2');
});
test('Logo guardado (URL) no se reemplaza; ruta local vieja sí', () => {
  assert.equal(isMissingLocalLegacyLogo('https://firebasestorage.googleapis.com/x/logo-medicaciudad.png'), false);
  assert.equal(isMissingLocalLegacyLogo('/logo-medicaciudad.png'), true);
  assert.equal(isMissingLocalLegacyLogo('/logo-mediswift.png'), false);
});

console.log(`\n${passed} ok, ${failed} fallidas`);
process.exit(failed ? 1 : 0);
