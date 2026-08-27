/**
 * Folios seriados MDCXLS / MDCXLA
 * Usage: npx tsx scripts/test-patient-folio.mjs
 */
import {
  prefixForInsurer,
  nextFolioSerial,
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
  { id: 'a', nombre: 'Ana', folioPrefijo: 'MDCXLS', folioNumero: '0003', aseguradora: 'Quálitas' },
  { id: 'b', nombre: 'Beto', folioPrefijo: 'MDCXLA', folioNumero: '0001', aseguradora: 'Consultas privadas' },
];

assert(nextFolioSerial(roster, 'MDCXLS') === '0004', 'siguiente serie aseguradora');
assert(nextFolioSerial(roster, 'MDCXLA') === '0002', 'siguiente serie privada');

const clash = findFolioConflict(roster, { prefix: 'MDCXLS', serial: '3', excludeId: 'x' });
assert(clash?.id === 'a', 'conflicto con Ana');
assert(findFolioConflict(roster, { prefix: 'MDCXLS', serial: '3', excludeId: 'a' }) === null, 'no conflicto consigo mismo');
assert(displayFolio(roster[0]) === 'MDCXLS0003', 'display folio');

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
