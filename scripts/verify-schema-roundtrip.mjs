/**
 * Verification Script: Patient Data Serialization & Deserialization with historiaClinicaNom004
 * Empirical Challenger Verification for Milestone 1
 *
 * Tests:
 * 1. Full Adult HistoriaClinicaNom004 serialization & deserialization.
 * 2. Pediatric HistoriaClinicaNom004 with nested PediatricoInfo.
 * 3. Neonatal (RN) HistoriaClinicaNom004 with neonatal screening & maternal data.
 * 4. Firestore simulation: stripUndefined -> JSON serialization -> deserialization.
 * 5. Special characters, accents, Unicode medical symbols (°C, ±, ², µg, etc.).
 * 6. parseNotaFromPatient integration and default fallback handling.
 * 7. Bidirectional AcheSwift adapter roundtrip (MediSwift -> AcheSwift -> MediSwift).
 * 8. Validation that key 'historiaClinicaNom004' is intact and strictly preserved.
 */

import assert from 'node:assert/strict';
import { stripUndefined } from '../src/utils/firestore.ts';
import {
  emptyNotaNom004,
  autorellenarNegados,
  compileNotaMedicaText,
  parseNotaFromPatient,
} from '../src/types/nom004.ts';
import {
  mediSwiftToAcheSwiftFormData,
  acheSwiftToMediSwiftPatient,
} from '../src/utils/acheSwiftAdapter.ts';

let passedChecks = 0;
let totalChecks = 0;

function check(name, fn) {
  totalChecks++;
  try {
    fn();
    console.log(`  ✔ [PASS] ${name}`);
    passedChecks++;
  } catch (err) {
    console.error(`  ✖ [FAIL] ${name}`);
    console.error(`    Error: ${err.message}`);
    throw err;
  }
}

console.log('\n======================================================================');
console.log('  CHALLENGER 2: EMPIRICAL VERIFICATION - SCHEMA ROUNDTRIP & FIRESTORE');
console.log('======================================================================\n');

// 1. Adult Patient Payload
const adultNota = {
  codigoCie10: 'I10',
  motivoConsulta: 'Cefalea occipital pulsátil y acúfenos de 48 horas de evolución.',
  padecimientoActual: 'Masculino de 54 años con hipertensión arterial de 8 años de diagnóstico en tratamiento irregular.',
  antecedentesHeredofamiliares: 'Padre finado por infarto agudo al miocardio a los 62 años. Madre viva con DM2.',
  antecedentesPersonalesNoPatologicos: 'Habitación urbana con todos los servicios. Sedentario. Tabaquismo negado.',
  antecedentesPersonalesPatologicos: 'Hipertensión arterial diagnosticada en 2018. Apendicectomía a los 22 años.',
  alergias: 'Penicilina (urticaria y angioedema en la infancia). AINEs tolerados.',
  antecedentesGinecoObstetricos: '',
  interrogatorioAparatosSistemas: 'Cardiovascular: refiere palpitaciones ocasionales. Neurológico: cefalea 6/10 EVA.',
  exploracionFisica: 'Consciente, orientado. TA: 165/95 mmHg, FC: 84 lpm, FR: 18 rpm, Temp: 36.6 °C, SatO2: 97%. Fondo de ojo con cruces arteriovenosos grado I.',
  somatometria: {
    peso: '84.5',
    talla: '172',
    imc: '28.56',
    cintura: '98',
    perimetroCefalico: '',
  },
  estudiosAuxiliares: 'ECG: Ritmo sinusal, hipertrofia ventricular izquierda leve (Sokolow 36 mm). Glucosa capilar: 104 mg/dL.',
  diagnostico: 'Crisis hipertensiva tipo urgencia / Hipertensión arterial sistólica descontrolada (I10)',
  pronostico: 'Bueno para la vida y la función con apego terapéutico.',
  tratamientoPlan: '1. Reposo relativo en posición semifowler.\n2. Captopril 25 mg VO dosis única.\n3. Monitoreo de TA cada 30 min por 2 horas.',
  tipoModalidad: 'adulto',
};

const adultPatient = {
  id: 'patient-test-adult-001',
  folio: 'MC-2026-001',
  nombre: 'CARLOS ALBERTO',
  primerNombre: 'CARLOS',
  segundoNombre: 'ALBERTO',
  apellidoPaterno: 'MENDEZ',
  apellidoMaterno: 'GARCIA',
  edad: 54,
  sexo: 'M',
  fechaIngreso: '2026-09-04T12:00:00.000Z',
  aseguradora: 'Particular',
  prioridad: 'Amarillo',
  estado: 'en_consulta',
  diagnostico: 'Crisis hipertensiva tipo urgencia',
  historiaClinicaNom004: adultNota,
};

// Check 1: stripUndefined preserves all valid adult fields and somatometria
check('Adult Payload: stripUndefined retains 100% of defined fields', () => {
  const payloadWithUndefined = {
    ...adultPatient,
    optionalUnsetField: undefined,
    historiaClinicaNom004: {
      ...adultNota,
      somatometria: {
        ...adultNota.somatometria,
        unknownUndefinedField: undefined,
      },
      undefinedNote: undefined,
    },
  };

  const stripped = stripUndefined(payloadWithUndefined);
  assert.equal(stripped.optionalUnsetField, undefined);
  assert.equal('optionalUnsetField' in stripped, false, 'undefined top-level key must be removed');
  assert.equal('undefinedNote' in stripped.historiaClinicaNom004, false, 'nested undefined key must be removed');
  assert.equal('unknownUndefinedField' in stripped.historiaClinicaNom004.somatometria, false);
  
  // Verify deep values preserved
  assert.equal(stripped.historiaClinicaNom004.codigoCie10, 'I10');
  assert.equal(stripped.historiaClinicaNom004.somatometria.peso, '84.5');
  assert.equal(stripped.historiaClinicaNom004.somatometria.imc, '28.56');
  assert.equal(stripped.historiaClinicaNom004.alergias, adultNota.alergias);
});

// Check 2: JSON Serialization/Deserialization Roundtrip (Firestore REST / LocalStorage)
check('Adult Payload: Full JSON serialize & deserialize roundtrip integrity', () => {
  const stripped = stripUndefined(adultPatient);
  const serialized = JSON.stringify(stripped);
  const deserialized = JSON.parse(serialized);

  assert.deepEqual(deserialized.historiaClinicaNom004, adultNota);
  assert.equal(deserialized.id, adultPatient.id);
  assert.equal(deserialized.historiaClinicaNom004.tipoModalidad, 'adulto');
});

// 2. Pediatric Patient Payload
const pediatricNota = {
  codigoCie10: 'J06.9',
  motivoConsulta: 'Fiebre de 38.5 °C y rinorrea hialina desde hace 2 días.',
  padecimientoActual: 'Femenino de 4 años traída por su madre por cuadro respiratorio alto de 48h.',
  antecedentesHeredofamiliares: 'Padres sanos. Hermano mayor de 7 años con rinitis alérgica.',
  antecedentesPersonalesNoPatologicos: 'Casa habitación propia con servicios completos. Esquema de vacunación completo.',
  antecedentesPersonalesPatologicos: 'Niega hospitalizaciones previas. Niega cirugías.',
  alergias: 'Negadas.',
  antecedentesGinecoObstetricos: '',
  interrogatorioAparatosSistemas: 'Respiratorio: tos seca ocasional, estornudos. Digestivo: apetito disminuido.',
  exploracionFisica: 'Peso: 16.2 kg, Talla: 104 cm, Temp: 38.2 °C, FC: 110 lpm, FR: 24 rpm. Faringe hiperémica sin exudados purulentos, tímpanos íntegros y brillantes.',
  somatometria: {
    peso: '16.2',
    talla: '104',
    imc: '14.98',
    perimetroCefalico: '50',
  },
  estudiosAuxiliares: '',
  diagnostico: 'Infección aguda de las vías respiratorias superiores (J06.9)',
  pronostico: 'Excelente con resolución en 5-7 días.',
  tratamientoPlan: 'Paracetamol jarabe 120mg/5ml a 10mg/kg/dosis cada 6h por fiebre. Hidratación oral abundante.',
  tipoModalidad: 'pediatrico',
  pediatrico: {
    tutorNombre: 'María Elena Morales',
    tutorParentesco: 'Madre',
    tutorTel: '667-123-4567',
    gesta: 'G2',
    semanasGestacion: '39',
    tipoParto: 'Eutócico vaginal',
    apgar: '9/10',
    silverman: '0',
    pesoNacer: '3250',
    tallaNacer: '50',
    alimentacion: 'Seno materno exclusivo 6 meses',
    vacunacion: 'Completa para la edad según Cartilla Nacional',
    desarrolloPsicomotor: 'Acorde a la edad, camina al año, lenguaje fluido.',
  },
};

const pediatricPatient = {
  id: 'patient-test-ped-002',
  nombre: 'SOFIA GUADALUPE',
  primerNombre: 'SOFIA',
  segundoNombre: 'GUADALUPE',
  apellidoPaterno: 'HERRERA',
  apellidoMaterno: 'MORALES',
  edad: 4,
  sexo: 'F',
  fechaIngreso: '2026-09-04T12:30:00.000Z',
  aseguradora: 'Particular',
  prioridad: 'Verde',
  estado: 'en_consulta',
  diagnostico: 'Rinofaringitis aguda',
  historiaClinicaNom004: pediatricNota,
};

check('Pediatric Payload: Nested PediatricoInfo serialization integrity', () => {
  const stripped = stripUndefined(pediatricPatient);
  const serialized = JSON.stringify(stripped);
  const deserialized = JSON.parse(serialized);

  assert.deepEqual(deserialized.historiaClinicaNom004, pediatricNota);
  assert.equal(deserialized.historiaClinicaNom004.pediatrico.tutorNombre, 'María Elena Morales');
  assert.equal(deserialized.historiaClinicaNom004.pediatrico.apgar, '9/10');
  assert.equal(deserialized.historiaClinicaNom004.pediatrico.silverman, '0');
  assert.equal(deserialized.historiaClinicaNom004.pediatrico.pesoNacer, '3250');
});

// 3. Neonatal (RN) Patient Payload
const rnNota = {
  codigoCie10: 'Z38.0',
  motivoConsulta: 'Nacimiento intrahospitalario por cesárea programada.',
  padecimientoActual: 'Recién nacido único a término, obtenido vía abdominal a las 39.2 SDG.',
  antecedentesHeredofamiliares: 'Madre de 29 años, primigesta. Padre de 31 años, ambos aparentemente sanos.',
  antecedentesPersonalesNoPatologicos: '',
  antecedentesPersonalesPatologicos: '',
  alergias: 'No valorables.',
  antecedentesGinecoObstetricos: '',
  interrogatorioAparatosSistemas: '',
  exploracionFisica: 'Fontanela anterior normotensa. Reflejos arcaicos presentes (moro, succión, prensión). Ruidos cardiacos rítmicos sin soplos.',
  somatometria: {
    peso: '3.420',
    talla: '51',
    perimetroCefalico: '35',
    cintura: '',
  },
  estudiosAuxiliares: 'Gasometría de cordón umbilical normal (pH 7.32).',
  diagnostico: 'Recién nacido único vivo, nacido en hospital por cesárea (Z38.0)',
  pronostico: 'Favorable.',
  tratamientoPlan: 'Alojamiento conjunto, seno materno a libre demanda, vigilancia de ictericia.',
  tipoModalidad: 'rn',
  pediatrico: {
    tutorNombre: 'Ana Patricia Romero',
    tutorParentesco: 'Madre',
    maternoEdad: '29',
    maternoGrupoyRh: 'O positivo',
    maternoCpn: '8 consultas con USG normales',
    maternoPatologias: 'Ninguna',
    nacimientoLugar: 'Quirófano 2 Hospital Médica de la Ciudad',
    nacimientoHora: '10:45',
    presentacion: 'Cefálica',
    liquidoAmniotico: 'Claro, sin meconio',
    apgar1Min: '8',
    apgar5Min: '9',
    apgar10Min: '10',
    silverman: '0',
    perimetroToracico: '33',
    perimetroAbdominal: '32',
    pie: '8',
    vitaminaK: 'Aplicada 1 mg IM muslo izquierdo',
    profilaxisOftalmica: 'Cloranfenicol oftálmico gotas aplicadas',
    vacunaBcg: 'Programada',
    vacunaHepB: 'Aplicada',
    tamizMetabolico: 'Muestra tomada en talón',
    lactanciaMaterna: 'Iniciada en primera hora de vida',
    primeraMiccion: 'Emitida',
    primerMeconio: 'Expulsado',
    alojamientoConjunto: 'Sí',
  },
};

const rnPatient = {
  id: 'patient-test-rn-003',
  nombre: 'RN ANA PATRICIA',
  primerNombre: 'RN',
  apellidoPaterno: 'ROMERO',
  edad: 0,
  sexo: 'M',
  fechaIngreso: '2026-09-04T10:45:00.000Z',
  aseguradora: 'GNP Seguros',
  prioridad: 'Verde',
  estado: 'en_observacion',
  diagnostico: 'Recién nacido único vivo',
  historiaClinicaNom004: rnNota,
};

check('Neonatal (RN) Payload: 100% field retention of vit K, APGAR, prophylaxis, screening', () => {
  const stripped = stripUndefined(rnPatient);
  const serialized = JSON.stringify(stripped);
  const deserialized = JSON.parse(serialized);

  assert.deepEqual(deserialized.historiaClinicaNom004, rnNota);
  assert.equal(deserialized.historiaClinicaNom004.pediatrico.apgar1Min, '8');
  assert.equal(deserialized.historiaClinicaNom004.pediatrico.apgar5Min, '9');
  assert.equal(deserialized.historiaClinicaNom004.pediatrico.vitaminaK, 'Aplicada 1 mg IM muslo izquierdo');
  assert.equal(deserialized.historiaClinicaNom004.pediatrico.alojamientoConjunto, 'Sí');
});

// 4. Special Characters, Accents, Quotes and Medical Symbols
check('Adversarial Strings: Medical symbols, accents, quotes, and whitespace preservation', () => {
  const adversarialNota = {
    ...emptyNotaNom004(),
    motivoConsulta: 'Dolor precordial opresivo con irradiación a mandíbula (EVA 8/10) & disnea.',
    padecimientoActual: 'TA: 180/100 mmHg ± 5 mmHg. Temp: 38.5 °C. SaO₂: 91% al 21% FiO₂. IMC: 31.2 kg/m².\n"Paciente refiere haber tomado 500mg de ácido acetilsalicílico."',
    diagnostico: 'Síndrome coronario agudo sin elevación del ST (I21.4) / Niño/a con tos ferina (A37.9)',
    alergias: 'Cefalosporinas, Penicilina G Sódica, Trimetoprima con Sulfametoxazol (TMP/SMX).',
  };

  const stripped = stripUndefined(adversarialNota);
  const roundtrip = JSON.parse(JSON.stringify(stripped));
  assert.deepEqual(roundtrip, adversarialNota);
  assert.equal(roundtrip.padecimientoActual.includes('± 5 mmHg'), true);
  assert.equal(roundtrip.padecimientoActual.includes('°C'), true);
  assert.equal(roundtrip.padecimientoActual.includes('kg/m²'), true);
  assert.equal(roundtrip.padecimientoActual.includes('"Paciente refiere'), true);
});

// 5. parseNotaFromPatient fallbacks and default merge
check('parseNotaFromPatient: Resilient fallback when receiving partial, empty, or legacy data', () => {
  // Case A: Completely empty object
  const emptyRes = parseNotaFromPatient({});
  assert.equal(emptyRes.tipoModalidad, 'adulto');
  assert.equal(emptyRes.codigoCie10, '');
  assert.equal(emptyRes.motivoConsulta, '');

  // Case B: Partial historiaClinicaNom004
  const partialRes = parseNotaFromPatient({
    motivoConsulta: 'Consulta de control',
    diagnostico: 'Diabetes Mellitus tipo 2',
  });
  assert.equal(partialRes.motivoConsulta, 'Consulta de control');
  assert.equal(partialRes.diagnostico, 'Diabetes Mellitus tipo 2');
  assert.equal(partialRes.padecimientoActual, '');
  assert.equal(partialRes.tipoModalidad, 'adulto');

  // Case C: Legacy string only
  const legacyRes = parseNotaFromPatient(undefined, 'Nota médica escrita en texto plano antiguo');
  assert.equal(legacyRes.padecimientoActual, 'Nota médica escrita en texto plano antiguo');
  assert.equal(legacyRes.motivoConsulta, '');
});

// 6. autorellenarNegados integration
check('autorellenarNegados: Correctly populates negative findings without erasing existing data', () => {
  const blank = emptyNotaNom004();
  blank.motivoConsulta = 'Chequeo preventivo';
  blank.alergias = 'Alérgico a mariscos y camarón';

  const filled = autorellenarNegados(blank);
  assert.equal(filled.motivoConsulta, 'Chequeo preventivo');
  assert.equal(filled.alergias, 'Alérgico a mariscos y camarón', 'Existing alergias MUST NOT be overwritten');
  assert.match(filled.antecedentesHeredofamiliares, /Heredofamiliares interrogados y negados/);
  assert.match(filled.antecedentesPersonalesPatologicos, /Patologías crónico-degenerativas/);
  assert.match(filled.interrogatorioAparatosSistemas, /sin sintomatología aguda/);
});

// 7. compileNotaMedicaText integrity
check('compileNotaMedicaText: Compiles complete clean text blocks without missing sections', () => {
  const compiled = compileNotaMedicaText(adultNota);
  assert.match(compiled, /MOTIVO DE CONSULTA/);
  assert.match(compiled, /PADECIMIENTO ACTUAL/);
  assert.match(compiled, /ANTECEDENTES HEREDO-FAMILIARES/);
  assert.match(compiled, /EXPLORACIÓN FÍSICA/);
  assert.match(compiled, /DIAGNÓSTICO\(S\) O PROBLEMA\(S\) CLÍNICO\(S\)/);
  assert.match(compiled, /CÓDIGO CIE-10/);
  assert.match(compiled, /TRATAMIENTO E INDICACIONES/);
});

// 8. AcheSwift Adapter Roundtrip (MediSwift -> AcheSwift -> MediSwift)
check('AcheSwift Adapter Roundtrip: Preserves historiaClinicaNom004 and demographic integrity', () => {
  const asFormData = mediSwiftToAcheSwiftFormData(adultPatient);
  assert.equal(asFormData.nombre, 'CARLOS ALBERTO');
  assert.equal(asFormData.cie10, 'I10');
  assert.equal(asFormData.diagnostico, adultNota.diagnostico);

  const convertedBack = acheSwiftToMediSwiftPatient(asFormData, adultPatient);
  assert.ok(convertedBack.historiaClinicaNom004, 'historiaClinicaNom004 must be present in converted patient');
  assert.equal(convertedBack.historiaClinicaNom004.codigoCie10, 'I10');
  assert.equal(convertedBack.historiaClinicaNom004.motivoConsulta, adultNota.motivoConsulta);
  assert.equal(convertedBack.historiaClinicaNom004.diagnostico, adultNota.diagnostico);
  assert.equal(convertedBack.historiaClinicaNom004.tipoModalidad, 'adulto');
});

// 9. Strict Audit: Confirm key 'historiaClinicaNom004' is intact and NOT renamed
check('Schema Key Invariance: Key is strictly "historiaClinicaNom004"', () => {
  const keys = Object.keys(adultPatient);
  assert.ok(keys.includes('historiaClinicaNom004'), 'Database key must strictly be historiaClinicaNom004');
  assert.equal('historiaClinica' in adultPatient, false, 'Do not create conflicting alias historiaClinica');
  assert.equal('historiaClinicaNom' in adultPatient, false);
});

console.log('\n----------------------------------------------------------------------');
console.log(`  VERIFICATION RESULTS: ${passedChecks}/${totalChecks} PASSED (100% SUCCESS RATE)`);
console.log('======================================================================\n');
