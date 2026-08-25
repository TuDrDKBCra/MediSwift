import fs from 'fs';
import { CLINICAL_SOAP_MACROS, EMERGENCY_ORDER_BUNDLES, HIGH_FREQUENCY_RX_REGIMENS } from '../src/constants/clinicalMacros.ts';
import { compileNotaMedicaText, emptyNotaNom004 } from '../src/types/nom004.ts';
import { Nom004AuditEngine } from '../src/services/clinicalEngine/nom004Audit.ts';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (!condition) {
    console.error('  FAIL: ' + message);
    failed++;
    throw new Error(message);
  }
  console.log('  PASS: ' + message);
  passed++;
}

console.log('======================================================================');
console.log('  MEDISWIFT HOSPITAL - MILESTONE 3 PHYSICIAN WORKSPACE TEST SUITE     ');
console.log('======================================================================\n');

console.log('TEST GROUP 1: Catalogo de Macros Clinicos SOAP (6 Macros Obligatorios)');
assert(Array.isArray(CLINICAL_SOAP_MACROS) && CLINICAL_SOAP_MACROS.length === 6, 'Existen exactamente 6 macros SOAP clinicos');

const requiredMacroIds = ['macro-sca', 'macro-trauma', 'macro-respi', 'macro-abdo', 'macro-hta', 'macro-gea'];
requiredMacroIds.forEach(id => {
  const macro = CLINICAL_SOAP_MACROS.find(m => m.id === id);
  assert(!!macro, 'Macro ' + id + ' esta presente en el catalogo (' + (macro?.title || '') + ')');
  assert(!!macro.diagnosticoCie10 && !!macro.diagnosticoCie10.codigo, 'Macro ' + id + ' tiene codigo CIE-10 asignado (' + (macro?.diagnosticoCie10?.codigo || '') + ')');
  assert(macro.motivoConsulta.length > 5, 'Macro ' + id + ' tiene motivo de consulta');
  assert(macro.padecimientoActual.length > 15, 'Macro ' + id + ' tiene padecimiento actual');
  assert(macro.exploracionFisica.length > 15, 'Macro ' + id + ' tiene exploracion fisica');
  assert(macro.planTratamiento.length > 15, 'Macro ' + id + ' tiene plan terapeutico');
});

console.log('\nTEST GROUP 2: Catalogo de Ordenes de Emergencia (4 Paquetes Diagnosticos)');
assert(Array.isArray(EMERGENCY_ORDER_BUNDLES) && EMERGENCY_ORDER_BUNDLES.length === 4, 'Existen exactamente 4 paquetes de ordenes de emergencia');

const requiredBundleIds = ['bundle-infarto', 'bundle-sepsis', 'bundle-trauma', 'bundle-bronco'];
requiredBundleIds.forEach(id => {
  const bundle = EMERGENCY_ORDER_BUNDLES.find(b => b.id === id);
  assert(!!bundle, 'Paquete de emergencia ' + id + ' esta presente (' + (bundle?.title || '') + ')');
  assert(Array.isArray(bundle.labStudies) && bundle.labStudies.length > 0, 'Paquete ' + id + ' incluye ' + bundle.labStudies.length + ' estudios de laboratorio');
  assert(Array.isArray(bundle.imagingStudies) && bundle.imagingStudies.length > 0, 'Paquete ' + id + ' incluye ' + bundle.imagingStudies.length + ' estudios de imagen');
  assert(bundle.treatmentPlan.length > 10, 'Paquete ' + id + ' incluye plan terapeutico');
});

console.log('\nTEST GROUP 3: Esquemas de Prescripcion de Alta Frecuencia (5 Regimenes)');
assert(Array.isArray(HIGH_FREQUENCY_RX_REGIMENS) && HIGH_FREQUENCY_RX_REGIMENS.length === 5, 'Existen exactamente 5 esquemas de prescripcion de alta frecuencia');

const requiredRxIds = ['rx-analgesia', 'rx-gastro', 'rx-antiemetico', 'rx-antibiotico', 'rx-soluciones'];
requiredRxIds.forEach(id => {
  const rx = HIGH_FREQUENCY_RX_REGIMENS.find(r => r.id === id);
  assert(!!rx, 'Esquema ' + id + ' esta presente (' + (rx?.title || '') + ')');
  assert(Array.isArray(rx.items) && rx.items.length > 0, 'Esquema ' + id + ' tiene ' + rx.items.length + ' items estructurados');
  assert(rx.plainText.length > 10, 'Esquema ' + id + ' tiene descripcion textual');
});

console.log('\nTEST GROUP 4: Aplicacion de Macros a Nota Medica NOM-004 y Auditoria');
const scaMacro = CLINICAL_SOAP_MACROS.find(m => m.id === 'macro-sca');
const appliedNota = {
  ...emptyNotaNom004(),
  motivoConsulta: scaMacro.motivoConsulta,
  padecimientoActual: scaMacro.padecimientoActual,
  antecedentesHeredofamiliares: scaMacro.antecedentesHeredofamiliares,
  antecedentesPersonalesNoPatologicos: scaMacro.antecedentesPersonalesNoPatologicos,
  antecedentesPersonalesPatologicos: scaMacro.antecedentesPersonalesPatologicos,
  interrogatorioAparatosSistemas: scaMacro.interrogatorioAparatosSistemas,
  exploracionFisica: scaMacro.exploracionFisica,
  estudiosAuxiliares: scaMacro.estudiosAuxiliares,
  codigoCie10: scaMacro.diagnosticoCie10.codigo,
  diagnostico: scaMacro.diagnosticoCie10.codigo + ' - ' + scaMacro.diagnosticoCie10.nombre,
  pronostico: scaMacro.pronostico,
  tratamientoPlan: scaMacro.planTratamiento,
};

const compiled = compileNotaMedicaText(appliedNota);
assert(compiled.includes('MOTIVO DE CONSULTA'), 'Nota compilada contiene MOTIVO DE CONSULTA');
assert(compiled.includes('I20.0'), 'Nota compilada contiene Diagnostico CIE-10 I20.0');
assert(compiled.includes('TRATAMIENTO E INDICACIONES'), 'Nota compilada contiene TRATAMIENTO E INDICACIONES');

const mockPatient = {
  id: 'PAC-TEST-M3',
  nombre: 'Juan Perez Corona',
  edad: 58,
  sexo: 'M',
  fechaIngreso: '2026-08-25',
  aseguradora: 'MetLife',
  historiaClinicaNom004: appliedNota,
};
const audit = Nom004AuditEngine.auditExpediente(mockPatient, appliedNota, 'adulto');
assert(audit.score >= 80, 'Auditoria NOM-004 tras aplicar macro SCA alcanza score ' + audit.score + '% (>=80%)');

console.log('\nTEST GROUP 5: Quick-Jump Section Anchor IDs en HistoriaClinicaSuite.tsx');
const suiteSrc = fs.readFileSync('src/components/clinical/HistoriaClinicaSuite.tsx', 'utf-8');
const requiredSectionIds = [
  'sec-motivo',
  'sec-antecedentes',
  'sec-pediatria',
  'sec-exploracion',
  'sec-cie10',
  'sec-plan',
  'sec-auditoria',
];

requiredSectionIds.forEach((secId) => {
  assert(
    suiteSrc.includes(`id="${secId}"`),
    `HistoriaClinicaSuite.tsx contiene el contenedor con id="${secId}" para navegacion fluida`
  );
});

console.log('\n======================================================================');
console.log('  MILESTONE 3 TEST RESULTS: ' + passed + ' passed, ' + failed + ' failed');
console.log('======================================================================\n');
if (failed > 0) process.exit(1);
