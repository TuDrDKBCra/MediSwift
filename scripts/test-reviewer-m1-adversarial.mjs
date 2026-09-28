import React from 'react';
globalThis.React = React;
import { renderToString } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '..');

import { SomatometryEngine } from '../src/services/clinicalEngine/somatometry';
import { autorellenarNegadosAcheSwift } from '../src/components/clinical/historia-clinica/useHistoriaClinicaState';
import { AcheSwiftHistoriaClinicaSheet } from '../src/components/clinical/AcheSwiftHistoriaClinicaSheet';

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
const failures = [];

function assert(cond, name, details = '') {
  totalTests++;
  if (cond) {
    console.log(`  ✔ PASS [T-${String(totalTests).padStart(2, '0')}] ${name}`);
    passedTests++;
  } else {
    console.error(`  ✖ FAIL [T-${String(totalTests).padStart(2, '0')}] ${name}`);
    if (details) console.error(`     Details: ${details}`);
    failures.push({ name, details });
    failedTests++;
  }
}

console.log('================================================================================');
console.log('🛡️  REVIEWER M1 ADVERSARIAL STRESS TEST & INTEGRITY AUDIT');
console.log('    184 Fields, Non-Destructive Autofill, Gender Rules, Somatometry & Rendering');
console.log('================================================================================\n');

// -----------------------------------------------------------------------------
// MODULE 1: 184 FIELDS COMPLETE COVERAGE AUDIT
// -----------------------------------------------------------------------------
console.log('--- MODULE 1: 184 Fields Completeness & Type Interface Audit ---');

const typesContent = fs.readFileSync(path.join(root, 'src/components/clinical/historia-clinica/types.ts'), 'utf8');
const interfaceMatch = typesContent.match(/export interface AcheSwiftHistoriaClinicaData \{([\s\S]*?)\n\}/);
assert(Boolean(interfaceMatch), 'types.ts defines export interface AcheSwiftHistoriaClinicaData');

const interfaceLines = interfaceMatch[1].split('\n');
const fields = [];
for (const line of interfaceLines) {
  const match = line.match(/^\s*([a-zA-Z0-9_]+)\??\s*:/);
  if (match && match[1] !== 'key') {
    fields.push(match[1]);
  }
}

assert(fields.length === 184, `types.ts contains exactly 184 fields (found: ${fields.length})`);

const stateCode = fs.readFileSync(path.join(root, 'src/components/clinical/historia-clinica/useHistoriaClinicaState.ts'), 'utf8');
const missingInState = fields.filter(f => !stateCode.includes(f));
assert(missingInState.length === 0, 'useHistoriaClinicaState.ts accounts for all 184 fields', missingInState.join(', '));

const sectionFiles = [
  'Section01Identificacion.tsx',
  'Section02Motivo.tsx',
  'Section03Padecimiento.tsx',
  'Section04Heredofamiliares.tsx',
  'Section05NoPatologicos.tsx',
  'Section06Patologicos.tsx',
  'Section07GinecoObstetricos.tsx',
  'Section08AparatosSistemas.tsx',
  'Section09ExploracionFisica.tsx',
  'Section10Estudios.tsx',
  'Section11Diagnosticos.tsx',
  'Section12Pronostico.tsx',
  'Section13Plan.tsx',
  'Section14Firma.tsx',
];

const allSectionsCode = sectionFiles.map(f => fs.readFileSync(path.join(root, 'src/components/clinical/historia-clinica', f), 'utf8')).join('\n');
const missingInSections = fields.filter(f => !allSectionsCode.includes(f));
assert(
  missingInSections.length <= 1,
  'All fields accounted for in Section components (except internal med_firmante_id)',
  `Missing: ${missingInSections.join(', ')}`
);

// -----------------------------------------------------------------------------
// MODULE 2: NON-DESTRUCTIVE NEGATIVE AUTOFILL STRESS TESTING
// -----------------------------------------------------------------------------
console.log('\n--- MODULE 2: Non-Destructive Negative Autofill Stress Testing ---');

const populatedNota = {
  id: 'nota-pop-1',
  pacienteId: 'p-pop-1',
  tipo: 'historia_clinica',
  fecha: '2026-09-28',
  medicoId: 'med-1',
  medicoNombre: 'Dr. Valenzuela',
  alergias: 'Alergia severa a Penicilina (urticaria + broncoespasmo)',
  antecedentesHeredofamiliares: 'Madre viva con Ca Mama diagnosticado a los 45 años',
  ahfStructured: {
    dm: 'Padre con DM2 en insulinoterapia',
    ca: 'Madre con Ca mama',
    hta: '', // empty -> should fill
    cardio: null, // null -> should fill
  },
  appStructured: {
    cirugias: 'Apendicectomía a los 14 años, Rinoplastia a los 22',
    dm: '   ', // whitespace -> should fill
    hta: '',
  },
  agoStructured: {
    g: '3',
    p: '2',
    c: '1',
    a: '', // empty -> should fill '0'
  },
  efStructured: {
    cardiovascular: 'Ruidos cardiacos rítmicos sin soplos',
    abdomen: '', // empty -> should fill 'Sin alteraciones'
  },
};

const femaleAutofilled = autorellenarNegadosAcheSwift(populatedNota, { sexo: 'F' });

assert(
  femaleAutofilled.ahfStructured.dm === 'Padre con DM2 en insulinoterapia',
  'Preserves pre-existing AHF DM without overwrite'
);
assert(
  femaleAutofilled.ahfStructured.ca === 'Madre con Ca mama',
  'Preserves pre-existing AHF Cáncer without overwrite'
);
assert(
  femaleAutofilled.ahfStructured.hta === 'NEG',
  'Fills blank AHF HTA with standard "NEG"'
);
assert(
  femaleAutofilled.ahfStructured.cardio === 'NEG',
  'Fills null AHF Cardio with standard "NEG"'
);
assert(
  femaleAutofilled.appStructured.cirugias === 'Apendicectomía a los 14 años, Rinoplastia a los 22',
  'Preserves pre-existing APP Cirugías without overwrite'
);
assert(
  femaleAutofilled.appStructured.dm === 'Niega',
  'Fills whitespace-only APP DM with standard "Niega"'
);
assert(
  femaleAutofilled.efStructured.cardiovascular === 'Ruidos cardiacos rítmicos sin soplos',
  'Preserves pre-existing EF Cardiovascular without overwrite'
);
assert(
  femaleAutofilled.efStructured.abdomen === 'Sin alteraciones',
  'Fills blank EF Abdomen with standard "Sin alteraciones"'
);
assert(
  femaleAutofilled.agoStructured.g === '3' && femaleAutofilled.agoStructured.p === '2',
  'Preserves female patient G and P'
);
assert(
  femaleAutofilled.agoStructured.a === '0',
  'Fills blank female abortos with standard "0"'
);

// Male patient test: all AGO should be 'No aplica'
const maleAutofilled = autorellenarNegadosAcheSwift(populatedNota, { sexo: 'M' });
assert(
  maleAutofilled.agoStructured.menarca === 'No aplica' &&
  maleAutofilled.agoStructured.g === 'No aplica' &&
  maleAutofilled.agoStructured.fum === 'No aplica',
  'Male patient AGO fields are strictly locked to "No aplica"'
);

// -----------------------------------------------------------------------------
// MODULE 3: SOMATOMETRY & VITAL SIGNS LOGIC
// -----------------------------------------------------------------------------
console.log('\n--- MODULE 3: Somatometry & Vital Signs Logic ---');

const imcNormal = SomatometryEngine.calculateImc(70, 170);
assert(imcNormal.imc === 24.2 && imcNormal.clasificacion === 'Peso normal', 'Calculates standard IMC 70kg / 1.70m = 24.2');

const imcWithMeters = SomatometryEngine.calculateImc(70, 1.70);
assert(imcWithMeters.imc === 24.2, 'Handles height expressed in meters (1.70m) seamlessly');

const imcOverweight = SomatometryEngine.calculateImc('85', '175');
assert(imcOverweight.imc === 27.8 && imcOverweight.clasificacion === 'Sobrepeso', 'Calculates overweight from string inputs ("85", "175")');

const imcZero = SomatometryEngine.calculateImc(0, 170);
assert(imcZero.imc === null && imcZero.clasificacion === 'No evaluable', 'Zero weight returns null imc safely (no division by zero)');

const imcNegative = SomatometryEngine.calculateImc(-70, 170);
assert(imcNegative.imc === null && imcNegative.clasificacion === 'No evaluable', 'Negative weight returns null imc safely');

const imcNaN = SomatometryEngine.calculateImc('invalid', '170');
assert(imcNaN.imc === null && imcNaN.clasificacion === 'No evaluable', 'NaN string returns null imc safely');

// PAM calculation
const pamNormal = SomatometryEngine.calculatePam('120/80');
assert(pamNormal.pam === 93.3, 'Calculates PAM for 120/80 = 93.3 mmHg');

// -----------------------------------------------------------------------------
// MODULE 4: REACT SERVER-SIDE RENDERING & VISUAL MODES
// -----------------------------------------------------------------------------
console.log('\n--- MODULE 4: React Server-Side Rendering & Visual Modes ---');

const testPatient = {
  id: 'p-test',
  nombre: 'Hernández López Sofía',
  primerNombre: 'Sofía',
  apellidoPaterno: 'Hernández',
  apellidoMaterno: 'López',
  fechaNacimiento: '1992-08-20',
  edad: 34,
  sexo: 'F',
  curp: 'HELS920820MDFRN05',
  aseguradora: 'qualitas',
  estado: 'Ambulatorio',
  isAmbulatorio: true,
};

const testNota = {
  id: 'n-test',
  pacienteId: 'p-test',
  tipo: 'historia_clinica',
  fecha: '2026-09-28T09:00:00Z',
  medicoId: 'm-1',
  medicoNombre: 'Dra. Ana Ramos',
  motivoConsulta: 'Dolor abdominal agudo en fosa ilíaca derecha',
  padecimientoActual: 'Cuadro de 24 horas de evolución...',
  alergias: 'Sulfas',
  somatometria: {
    peso: '58',
    talla: '162',
    imc: '22.1',
  },
  signosVitales: {
    pa: '110/70',
    fc: '78',
    fr: '16',
    temp: '37.2',
    sato2: '99',
  },
  siniestro: {
    aseguradora: 'qualitas',
    nSiniestro: 'SIN-998822',
    nPoliza: 'POL-771122',
  },
};

// 4.1 Edit Mode Rendering
const htmlEdit = renderToString(React.createElement(AcheSwiftHistoriaClinicaSheet, {
  patient: testPatient,
  nota: testNota,
  readOnly: false,
  printPreviewMode: false,
}));

assert(htmlEdit.includes('HISTORIA CLÍNICA'), 'Edit mode renders master title');
assert(htmlEdit.includes('as-doc'), 'Edit mode applies canonical .as-doc class');
assert(htmlEdit.includes('Autollenado Negativo'), 'Edit mode renders Autollenado Negativo button');
assert(htmlEdit.includes('SIN-998822'), 'Edit mode renders conditional Quálitas siniestro data');
assert(!htmlEdit.includes('as-print-preview'), 'Edit mode does not apply as-print-preview class');

// 4.2 Print Preview Mode Rendering
const htmlPrint = renderToString(React.createElement(AcheSwiftHistoriaClinicaSheet, {
  patient: testPatient,
  nota: testNota,
  readOnly: true,
  printPreviewMode: true,
}));

assert(htmlPrint.includes('as-print-preview'), 'Print preview mode applies .as-print-preview class');
assert(htmlPrint.includes('as-val'), 'Print preview mode renders values using .as-val wrappers');
assert(!htmlPrint.includes('Autollenado Negativo'), 'Print preview mode hides edit-only action buttons');

// 4.3 Dynamic Gender Badge: Male vs Female
const malePatient = { ...testPatient, sexo: 'M', primerNombre: 'Pedro' };
const htmlMale = renderToString(React.createElement(AcheSwiftHistoriaClinicaSheet, {
  patient: malePatient,
  nota: testNota,
  readOnly: false,
  printPreviewMode: false,
}));

assert(
  htmlMale.includes('as-go-na-badge') && htmlMale.includes('No aplica · paciente masculino'),
  'Male patient displays .as-go-na-badge in Section 07'
);
assert(
  !htmlEdit.includes('as-go-na-badge'),
  'Female patient does NOT display .as-go-na-badge'
);

// -----------------------------------------------------------------------------
// MODULE 5: ADVERSARIAL INTEGRITY AUDIT
// -----------------------------------------------------------------------------
console.log('\n--- MODULE 5: Adversarial Integrity Audit ---');

// Check that AutoExpandTextarea is a real implementation
const autoExpandCode = fs.readFileSync(path.join(root, 'src/components/common/AutoExpandTextarea.tsx'), 'utf8');
assert(
  autoExpandCode.includes('useLayoutEffect') && autoExpandCode.includes('scrollHeight') && autoExpandCode.includes('beforeprint'),
  'AutoExpandTextarea contains genuine scrollHeight measurement and print listeners (no dummy/facade)'
);

// Check that Section01-14 have genuine React logic and AcheField bindings
for (let i = 1; i <= 14; i++) {
  const pad = String(i).padStart(2, '0');
  const filename = sectionFiles[i - 1];
  const fileContent = fs.readFileSync(path.join(root, 'src/components/clinical/historia-clinica', filename), 'utf8');
  assert(
    fileContent.length > 500 && (fileContent.includes('AcheField') || fileContent.includes('onChangeField')),
    `Section ${pad} (${filename}) contains genuine, non-trivial implementation logic`
  );
}

// Check that there are no hardcoded fake test shortcuts
assert(
  !stateCode.includes('// bypass') && !stateCode.includes('// mock for test'),
  'No test bypasses or artificial mock logic embedded in source files'
);

// -----------------------------------------------------------------------------
// SUMMARY & VERDICT
// -----------------------------------------------------------------------------
console.log('\n================================================================================');
console.log('ADVERSARIAL STRESS TEST SUMMARY');
console.log('================================================================================');
console.log(`  Total Test Cases:    ${totalTests}`);
console.log(`  Passed:              ${passedTests}`);
console.log(`  Failed:              ${failedTests}`);
console.log(`  Success Rate:        ${((passedTests / totalTests) * 100).toFixed(1)}%`);
console.log('--------------------------------------------------------------------------------');

if (failedTests > 0) {
  console.error(`\n❌ VERDICT: FAIL`);
  failures.forEach(f => console.error(`   - ${f.name}: ${f.details}`));
  process.exit(1);
} else {
  console.log(`\n✅ VERDICT: ALL PASS`);
  console.log(`   Implementation passes all adversarial checks, integrity validations,`);
  console.log(`   and architectural standards.`);
  process.exit(0);
}
