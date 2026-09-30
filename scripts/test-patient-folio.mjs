/**
 * Folios seriados MDCXLS / MDCXLA
 * Usage: npx tsx scripts/test-patient-folio.mjs
 */
import {
  prefixForInsurer,
  nextFolioSerial,
  folioAdvice,
  folioAssignmentMessage,
  findFolioConflict,
  composeFolio,
  displayFolio,
  folioCompareKey,
  FOLIO_PREFIX_ASEGURADORA,
  FOLIO_PREFIX_PARTICULAR,
} from '../src/utils/patientFolio.ts';

let failed = 0;
let passed = 0;
function assert(cond, msg) {
  if (cond) {
    passed++;
    console.log(`  ok  ${msg}`);
  } else {
    failed++;
    console.error(`  FAIL ${msg}`);
  }
}

console.log('patientFolio');
assert(prefixForInsurer('Quálitas') === FOLIO_PREFIX_ASEGURADORA, 'aseguradora → MDCXLS');
assert(prefixForInsurer('Consultas privadas') === FOLIO_PREFIX_PARTICULAR, 'privada → MDCXLA');
assert(prefixForInsurer('Particular') === FOLIO_PREFIX_PARTICULAR, 'Particular → MDCXLA');
assert(composeFolio('mdcxls', '12') === 'MDCXLS0012', 'compone y rellena serie');
assert(folioCompareKey('MDCXLS0012') === folioCompareKey('MDCXLS12'), '12 y 0012 son el mismo folio');

const roster = [
  { id: 'a', nombre: 'Ana', folioPrefijo: 'MDCXLS', folioNumero: '0001', aseguradora: 'Quálitas' },
  { id: 'c', nombre: 'Ciro', folioPrefijo: 'MDCXLS', folioNumero: '0003', aseguradora: 'Quálitas' },
  { id: 'b', nombre: 'Beto', folioPrefijo: 'MDCXLA', folioNumero: '0001', aseguradora: 'Consultas privadas' },
];

assert(nextFolioSerial(roster, 'MDCXLS') === '0002', 'el hueco 0002 se usa antes que 0004');
assert(nextFolioSerial(roster, 'MDCXLA') === '0002', 'siguiente serie privada');
const advice = folioAdvice(roster, 'MDCXLS');
assert(advice.omittedFolios.join(',') === 'MDCXLS0002', 'lista el folio omitido');
const gap = folioAssignmentMessage(roster, { prefix: 'MDCXLS', serial: '0004' });
assert(gap && !gap.conflict && gap.message.includes('MDCXLS0002'), 'no deja abrir 0004 si falta 0002');
const fill = folioAssignmentMessage(roster, { prefix: 'MDCXLS', serial: '0002' });
assert(fill === null, '0002 omitido sí se puede asignar');
const keepOwn = folioAssignmentMessage(roster, { prefix: 'MDCXLS', serial: '0003', excludeId: 'c' });
assert(keepOwn === null, 'el paciente conserva su folio aunque haya un hueco');

const clash = findFolioConflict(roster, { prefix: 'MDCXLS', serial: '1', excludeId: 'x' });
assert(clash?.id === 'a', 'conflicto con Ana');
assert(findFolioConflict(roster, { prefix: 'MDCXLS', serial: '1', excludeId: 'a' }) === null, 'no conflicto consigo mismo');
assert(displayFolio(roster[0]) === 'MDCXLS0001', 'display folio');
const repeated = folioAssignmentMessage(roster, { prefix: 'MDCXLS', serial: '0001' });
assert(repeated?.conflict?.id === 'a' && repeated.message.includes('Ana') && repeated.message.includes('MDCXLS0002'), 'mensaje de folio repetido');

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
