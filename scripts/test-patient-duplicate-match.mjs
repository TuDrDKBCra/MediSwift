/**
 * Coincidencias de nuevo ingreso: no duplicar expediente/folio.
 * Usage: node --experimental-strip-types scripts/test-patient-duplicate-match.mjs
 */
import {
  findAdmissionDuplicates,
  hasBlockingDuplicate,
  hasProbableDuplicate,
} from '../src/utils/patientDuplicateMatch.ts';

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

function p(partial) {
  return {
    id: 'MC-20260101-1000-100',
    nombre: 'PEREZ GARCIA JUAN',
    fechaIngreso: '2026-01-01T10:00:00.000Z',
    prioridad: 'Verde',
    estado: 'Alta',
    aseguradora: 'Qualitas',
    edad: 40,
    fechaNacimiento: '1985-04-12',
    ...partial,
  };
}

const roster = [
  p({}),
  p({
    id: 'MC-20260301-0900-200',
    nombre: 'PEREZ GARCIA MARIA',
    fechaNacimiento: '1990-02-02',
    estado: 'En consulta',
    poliza: 'Q-998877',
    siniestro: 'SIN-55',
  }),
  p({
    id: 'MC-20260401-1100-300',
    nombre: 'LOPEZ HERNANDEZ ANA',
    fechaNacimiento: '2001-11-11',
    estado: 'Registrado',
  }),
];

console.log('patientDuplicateMatch');

{
  const hits = findAdmissionDuplicates(roster, {
    nombre: 'Perez Garcia Juan',
    fechaNacimiento: '1985-04-12',
  });
  assert(hits[0]?.patient.id === 'MC-20260101-1000-100', 'nombre + DOB reutiliza el mismo folio');
  assert(hits[0]?.kind === 'name_dob', 'kind name_dob');
  assert(hasBlockingDuplicate(hits), 'bloquea alta nueva con mismo nombre y DOB');
}

{
  const hits = findAdmissionDuplicates(roster, { nombre: 'juan perez' });
  assert(hits.some((h) => h.patient.nombre.includes('JUAN')), 'tokens desordenados encuentran a Juan');
  assert(hits[0].patient.id === 'MC-20260101-1000-100', 'Juan rankea sobre Maria Perez');
  assert(hasProbableDuplicate(hits), 'nombre+apellido probable no deja registrar a ciegas');
}

{
  const hits = findAdmissionDuplicates(roster, { nombre: 'Perez Garcia Maria' });
  assert(hits[0]?.patient.id === 'MC-20260301-0900-200', 'nombre exacto de Maria');
  assert(hasProbableDuplicate(hits), 'homónimo por nombre es probable');
}

{
  const hits = findAdmissionDuplicates(roster, { nombre: 'MC-20260401-1100-300' });
  assert(hits[0]?.kind === 'folio', 'búsqueda por folio');
  assert(hits[0]?.patient.nombre.includes('ANA'), 'folio apunta a Ana');
}

{
  const hits = findAdmissionDuplicates(roster, { nombre: 'x', poliza: 'Q-998877' });
  assert(hits[0]?.patient.id === 'MC-20260301-0900-200', 'póliza encuentra expediente');
}

{
  const hits = findAdmissionDuplicates(roster, { nombre: 'ab' });
  assert(hits.length === 0, 'menos de 3 caracteres no dispara búsqueda por nombre');
}

{
  const hits = findAdmissionDuplicates(roster, {
    nombre: 'Perez Garcia Juan',
    fechaNacimiento: '1999-01-01',
  });
  assert(hits[0]?.kind !== 'name_dob', 'DOB distinta no marca duplicado duro');
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
