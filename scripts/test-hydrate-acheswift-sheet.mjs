/**
 * Hidratación del visor nativo: AcheSwift gana sobre el stub NOM-004.
 * El segundo nombre no es motivo de consulta.
 */
import assert from 'node:assert/strict';
import {
  overlayNonEmpty,
  firstNonEmpty,
  firstClinicalText,
  isPatientNameLeak,
  hydrateNotaFromAcheSwift,
  parseNotaHydratedFromPatient,
  retainAcheSwiftFicha,
  mergeAcheSwiftForSave,
  mergePatientSignos,
  acheSwiftVitalsFromSignos,
} from '../src/utils/hydrateAcheSwiftSheet.ts';
import { mediSwiftToAcheSwiftFormData } from '../src/utils/acheSwiftAdapter.ts';

const asMotivo = 'Accidente automovilistico impacto por alcance por tractocamión y frontal';
const asPad =
  'Acude paciente Masculino de 29 años por haber presentado accidente automovilístico.';

const patient = {
  id: 'MC-20260914-1910-159',
  nombre: 'Salcedo Farías José Fabián',
  historiaClinicaNom004: {
    motivoConsulta: 'Fabián ',
    padecimientoActual: 'Si ',
    acheSwiftData: { motivo: 'Fabián ', padecimiento: 'Si ' },
  },
  acheSwift: {
    data: { motivo: asMotivo, padecimiento: asPad, apellido_paterno: 'Salcedo' },
    rev: 1,
    savedAt: '2026-09-28T06:38:46.422Z',
    source: 'ache-swift',
  },
};

const hydrated = parseNotaHydratedFromPatient(patient, '');
assert.equal(hydrated.motivoConsulta, asMotivo);
assert.equal(hydrated.padecimientoActual, asPad);
assert.equal(hydrated.acheSwiftData.motivo, asMotivo);
assert.equal(hydrated.acheSwiftData.padecimiento, asPad);

const overlay = overlayNonEmpty(
  { motivo: 'Fabián', vacio: 'keep' },
  { motivo: asMotivo, vacio: '', extra: 'sí' },
);
assert.equal(overlay.motivo, asMotivo);
assert.equal(overlay.vacio, 'keep');
assert.equal(overlay.extra, 'sí');

assert.equal(firstNonEmpty('', '  ', asMotivo), asMotivo);

const ficha = retainAcheSwiftFicha({
  motivo: asMotivo,
  apellido_paterno: 'Salcedo',
  padecimiento: asPad,
});
assert.equal(ficha.apellido_paterno, 'Salcedo');
assert.equal(ficha.motivo, undefined);

const saved = mergeAcheSwiftForSave(patient, {
  ...hydrated,
  acheSwiftData: { ...hydrated.acheSwiftData, motivo: 'Motivo editado en la hoja' },
});
assert.equal(saved.motivo, 'Motivo editado en la hoja');
assert.equal(saved.padecimiento, asPad);

const notaOnly = hydrateNotaFromAcheSwift(
  { motivoConsulta: 'Cefalea', padecimientoActual: '' },
  { id: 'x', nombre: 'Paciente', acheSwift: { data: {}, rev: 1, savedAt: '', source: 'medi-swift' } },
);
assert.equal(notaOnly.motivoConsulta, 'Cefalea');

const nuevo = {
  id: 'nuevo-hc',
  nombre: 'José Fabián Salcedo Farías',
  primerNombre: 'José',
  segundoNombre: 'Fabián',
  apellidoPaterno: 'Salcedo',
  apellidoMaterno: 'Farías',
  mecanismo: 'Accidente automovilístico',
  historiaClinicaNom004: {
    motivoConsulta: 'Fabián',
    acheSwiftData: { motivo: 'Fabián', nombres: 'José' },
  },
};

assert.equal(isPatientNameLeak('Fabián', nuevo), true);
assert.equal(isPatientNameLeak('José Fabián', nuevo), true);
assert.equal(isPatientNameLeak('Accidente automovilístico', nuevo), false);
assert.equal(
  firstClinicalText(nuevo, 'Fabián', 'José Fabián', nuevo.mecanismo),
  'Accidente automovilístico',
);

const hNuevo = parseNotaHydratedFromPatient(nuevo, '');
assert.equal(hNuevo.motivoConsulta, 'Accidente automovilístico');
assert.equal(hNuevo.acheSwiftData.motivo, 'Accidente automovilístico');
assert.equal(hNuevo.acheSwiftData.nombres, 'José Fabián');
assert.equal(hNuevo.acheSwiftData.apellido_paterno, 'Salcedo');
assert.equal(hNuevo.acheSwiftData.apellido_materno, 'Farías');

const savedLeak = mergeAcheSwiftForSave(nuevo, {
  motivoConsulta: 'Fabián',
  acheSwiftData: { motivo: 'Fabián', nombres: 'José' },
});
assert.equal(savedLeak.motivo, 'Accidente automovilístico');
assert.equal(savedLeak.nombres, 'José Fabián');
assert.equal(savedLeak.motivoConsulta, 'Accidente automovilístico');

const asForm = mediSwiftToAcheSwiftFormData(nuevo);
assert.equal(asForm.nombres, 'José Fabián');
assert.equal(asForm.motivo, 'Accidente automovilístico');
assert.equal(asForm.apellido_paterno, 'Salcedo');

const msVitalsPatient = {
  id: 'vitals-ms',
  nombre: 'Paciente Signos',
  signosVitales: { ta: '128/82', fc: '88', fr: '18', temp: '36.8', satO2: '97', peso: '80', talla: '175' },
  historiaClinicaNom004: { motivoConsulta: 'Trauma' },
  acheSwift: { data: { motivo: 'Trauma' }, rev: 1, savedAt: '', source: 'medi-swift' },
};
const fromMs = mergePatientSignos(msVitalsPatient, msVitalsPatient.historiaClinicaNom004, 'ms');
assert.equal(fromMs.ta, '128/82');
assert.equal(fromMs.fc, '88');
const savedMs = mergeAcheSwiftForSave(msVitalsPatient, {
  motivoConsulta: 'Trauma',
  acheSwiftData: { motivo: 'Trauma' },
});
assert.equal(savedMs.pa, '128/82');
assert.equal(savedMs.sv_ta, '128/82');
assert.equal(savedMs.fc, '88');
assert.equal(savedMs.peso, '80');

const asVitalsPatient = {
  id: 'vitals-as',
  nombre: 'Paciente AS',
  signosVitales: {},
  historiaClinicaNom004: { motivoConsulta: 'Dolor' },
  acheSwift: {
    data: { motivo: 'Dolor', pa: '110/70', fc: '72', sato2: '99', peso: '62' },
    rev: 2,
    savedAt: '',
    source: 'ache-swift',
  },
};
const fromAs = mergePatientSignos(asVitalsPatient, asVitalsPatient.historiaClinicaNom004, 'ms');
assert.equal(fromAs.ta, '110/70');
assert.equal(fromAs.fc, '72');
assert.equal(fromAs.satO2, '99');
assert.equal(fromAs.peso, '62');
const hydratedAs = parseNotaHydratedFromPatient(asVitalsPatient, '');
assert.equal(hydratedAs.acheSwiftData.pa, '110/70');
assert.equal(hydratedAs.somatometria.peso, '62');

const asFormMs = mediSwiftToAcheSwiftFormData(msVitalsPatient);
assert.equal(asFormMs.pa, '128/82');
assert.equal(asFormMs.sato2, '97');

const vitalsKeys = acheSwiftVitalsFromSignos({ ta: '120/80', glucosa: '95' });
assert.equal(vitalsKeys.pa, '120/80');
assert.equal(vitalsKeys.sv_ta, '120/80');
assert.equal(vitalsKeys.glucosa, '95');

const dashPatient = {
  id: 'dash',
  nombre: 'Dash',
  signosVitales: { peso: '-', talla: '—', ta: '120/80' },
  acheSwift: { data: { peso: '-', talla: '-' }, rev: 1, savedAt: '', source: 'ache-swift' },
};
const dashSv = mergePatientSignos(dashPatient, null, 'ms');
assert.equal(dashSv.ta, '120/80');
assert.equal(dashSv.peso, '');
assert.equal(dashSv.talla, '');

console.log('PASS hydrateAcheSwiftSheet');
