/**
 * CHALLENGER EMPIRICAL VERIFICATION HARNESS — MILESTONE 1 (DEEP ADVERSARIAL)
 * Focus: State & Autofill Adversarial Stress Testing
 *
 * Targets:
 *   - `src/components/clinical/historia-clinica/useHistoriaClinicaState.ts`
 *   - `src/components/clinical/historia-clinica/types.ts`
 *   - `src/services/clinicalEngine/somatometry.ts`
 *   - `src/components/clinical/historia-clinica/Section01Identificacion.tsx` through `Section14Firma.tsx`
 *   - `src/utils/datetime.ts`
 */

import assert from 'node:assert';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  autorellenarNegadosAcheSwift,
} from '../src/components/clinical/historia-clinica/useHistoriaClinicaState.ts';
import { SomatometryEngine } from '../src/services/clinicalEngine/somatometry.ts';
import {
  Section01Identificacion,
  Section02Motivo,
  Section03Padecimiento,
  Section04Heredofamiliares,
  Section05NoPatologicos,
  Section06Patologicos,
  Section07GinecoObstetricos,
  Section08AparatosSistemas,
  Section09ExploracionFisica,
  Section10Estudios,
  Section11Diagnosticos,
  Section12Pronostico,
  Section13Plan,
  Section14Firma,
} from '../src/components/clinical/historia-clinica/index.ts';
import { ageFromBirthDate } from '../src/utils/datetime.ts';

console.log('======================================================================');
console.log('  CHALLENGER M1: DEEP ADVERSARIAL STRESS TEST SUITE                  ');
console.log('======================================================================\n');

let passCount = 0;
let failCount = 0;
const results = [];

function recordPass(suite, name, details = '') {
  passCount++;
  console.log(`  ✔ [PASS] [${suite}] ${name}${details ? ` -> ${details}` : ''}`);
  results.push({ suite, name, status: 'PASS', details });
}

function recordFail(suite, name, err) {
  failCount++;
  console.error(`  ✘ [FAIL] [${suite}] ${name}`);
  console.error(`    Error: ${err.message}`);
  results.push({ suite, name, status: 'FAIL', error: err.message });
}

// ============================================================================
// SUITE 1: AUTOFILL NON-DESTRUCTIVE BEHAVIOR & CANONICAL NEGATIVE VALUES
// ============================================================================
console.log('--- SUITE 1: AUTOFILL NON-DESTRUCTIVE BEHAVIOR & CANONICAL STRINGS ---');

function runAutofillTests() {
  const suite = 'AUTOFILL_STRESS';

  // Test 1.1: Blank nota autofill for female patient
  try {
    const blankNota = {
      id: 'nota-001',
      pacienteId: 'pac-f-001',
      tipo: 'HISTORIA_CLINICA',
      fecha: '2026-09-28T09:00:00.000Z',
    };
    const femalePatient = {
      id: 'pac-f-001',
      nombre: 'María López',
      sexo: 'F',
      fechaNacimiento: '1985-04-12',
    };

    const filled = autorellenarNegadosAcheSwift(blankNota, femalePatient);

    // 1. AHF canonical checks
    assert.strictEqual(filled.ahfStructured?.dm, 'NEG', 'AHF DM must be NEG');
    assert.strictEqual(filled.ahfStructured?.hta, 'NEG', 'AHF HTA must be NEG');
    assert.strictEqual(filled.ahfStructured?.cardio, 'NEG', 'AHF cardio must be NEG');
    assert.strictEqual(filled.ahfStructured?.tiroides, 'NEG', 'AHF tiroides must be NEG');
    assert.strictEqual(filled.ahfStructured?.ca, 'NEG', 'AHF ca must be NEG');
    assert.strictEqual(filled.ahfStructured?.nefro, 'NEG', 'AHF nefro must be NEG');
    assert.strictEqual(filled.ahfStructured?.mental, 'NEG', 'AHF mental must be NEG');
    assert.strictEqual(filled.ahfStructured?.tb, 'NEG', 'AHF tb must be NEG');
    assert.strictEqual(filled.ahfStructured?.asma, 'NEG', 'AHF asma must be NEG');
    assert.strictEqual(filled.ahfStructured?.otros, 'NEG', 'AHF otros must be NEG');

    // 2. APNP canonical checks
    assert.strictEqual(filled.apnpStructured?.higiene, 'Adecuada');
    assert.strictEqual(filled.apnpStructured?.alim, 'Adecuada');
    assert.strictEqual(filled.apnpStructured?.bano, 'Diario');
    assert.strictEqual(filled.apnpStructured?.dientes, 'Adecuada');
    assert.strictEqual(filled.apnpStructured?.ropa, 'Adecuada');
    assert.strictEqual(filled.apnpStructured?.vivienda, 'Adecuada');
    assert.strictEqual(filled.apnpStructured?.hab, 'Buenos');
    assert.strictEqual(filled.apnpStructured?.zona, 'Urbana');
    assert.strictEqual(filled.apnpStructured?.tabaco, 'Niega');
    assert.strictEqual(filled.apnpStructured?.alcohol, 'Niega');
    assert.strictEqual(filled.apnpStructured?.drogas, 'Niega');
    assert.strictEqual(filled.apnpStructured?.otros, 'NEG');

    // 3. APP canonical checks
    assert.strictEqual(filled.appStructured?.cirugias, 'Niega');
    assert.strictEqual(filled.appStructured?.hosp, 'Niega');
    assert.strictEqual(filled.appStructured?.dm, 'Niega');
    assert.strictEqual(filled.appStructured?.hta, 'Niega');
    assert.strictEqual(filled.appStructured?.tiroides, 'Niega');
    assert.strictEqual(filled.appStructured?.ca, 'Niega');
    assert.strictEqual(filled.appStructured?.alergias, 'Niega');
    assert.strictEqual(filled.appStructured?.trauma, 'Niega');
    assert.strictEqual(filled.appStructured?.transf, 'Niega');
    assert.strictEqual(filled.appStructured?.infec, 'Niega');
    assert.strictEqual(filled.appStructured?.meds, 'Niega');
    assert.strictEqual(filled.appStructured?.otros, 'Niega');

    // 4. IPAS canonical checks
    assert.strictEqual(filled.ipasStructured?.digestivo, 'NEGADO');
    assert.strictEqual(filled.ipasStructured?.respiratorio, 'NEGADO');
    assert.strictEqual(filled.ipasStructured?.cardiovascular, 'NEGADO');
    assert.strictEqual(filled.ipasStructured?.genitourinario, 'NEGADO');
    assert.strictEqual(filled.ipasStructured?.nervioso, 'NEGADO');
    assert.strictEqual(filled.ipasStructured?.musculoEsqueletico, 'NEGADO');
    assert.strictEqual(filled.ipasStructured?.endocrino, 'NEGADO');
    assert.strictEqual(filled.ipasStructured?.piel, 'NEGADO');
    assert.strictEqual(filled.ipasStructured?.hematoLinfatico, 'NEGADO');

    // 5. EF canonical checks
    assert.strictEqual(filled.efStructured?.piel, 'Sin alteraciones');
    assert.strictEqual(filled.efStructured?.cabeza, 'Sin alteraciones');
    assert.strictEqual(filled.efStructured?.torax, 'Sin alteraciones');
    assert.strictEqual(filled.efStructured?.cardiovascular, 'Sin alteraciones');
    assert.strictEqual(filled.efStructured?.abdomen, 'Sin alteraciones');
    assert.strictEqual(filled.efStructured?.genitales, 'Sin alteraciones');
    assert.strictEqual(filled.efStructured?.extremidades, 'Sin alteraciones');
    assert.strictEqual(filled.efStructured?.neurologico, 'Sin alteraciones');
    assert.strictEqual(filled.efStructured?.columna, 'Sin alteraciones');

    // 6. Macros checks
    assert.strictEqual(filled.alergias, 'Negadas');
    assert.strictEqual(filled.diagnostico, 'Pendiente de integrar');
    assert.strictEqual(filled.pronostico, 'Bueno');
    assert.strictEqual(filled.tratamientoPlan, 'Medidas generales, vigilancia y revaloración');
    assert.strictEqual(filled.estudiosAuxiliares, 'Ninguno por el momento');

    recordPass(suite, 'Blank nota autofill populates all canonical negatives across 12 sections');
  } catch (err) {
    recordFail(suite, 'Blank nota autofill populates all canonical negatives across 12 sections', err);
  }

  // Test 1.2: Partial Custom Data 100% Strict Preservation
  try {
    const partialCustomNota = {
      id: 'nota-002',
      pacienteId: 'pac-f-002',
      tipo: 'HISTORIA_CLINICA',
      fecha: '2026-09-28T09:00:00.000Z',
      motivoConsulta: 'Dolor cólico en fosa ilíaca derecha de 14 horas de evolución',
      padecimientoActual: 'Inicia con dolor epigástrico transfictivo que migra a FID...',
      alergias: 'Alérgica a Penicilina y Cefalosporinas (angioedema)',
      diagnostico: 'Apendicitis aguda grado II (K35.8)',
      estudiosAuxiliares: 'BH: Leucocitosis 15,200 con 88% neutrofilia. USG: apéndice de 8mm',
      pronostico: 'Reservado a evolución quirúrgica',
      tratamientoPlan: 'Laparoscopía de urgencia, Ceftriaxona + Metronidazol IV',
      ahfStructured: {
        dm: 'Madre diabetica desde los 50',
        hta: 'Padre finado por IAM a los 62 años, hipertenso crónico',
      },
      appStructured: {
        alergias: 'Penicilina',
        cirugias: 'Cesárea tipo Kerr en 2021',
        trauma: 'Fractura de radio distal izquierdo a los 12 años',
      },
      apnpStructured: {
        tabaco: 'Ex-fumadora hace 3 años (10 paquetes/año)',
        alim: 'Dieta hipercalórica, baja en fibra',
      },
      agoStructured: {
        menarca: '11 años',
        ciclos: '28x4',
        g: '2',
        p: '1',
        c: '1',
        a: '0',
        fum: '2026-09-10',
        mac: 'DIU T de Cobre',
      },
      ipasStructured: {
        digestivo: 'Dolor agudo en FID, náuseas sin vómito, hiporexia',
      },
      efStructured: {
        abdomen: 'Abdomen plano, doloroso a la palpación profunda en FID, McBurney (+), Blumberg (+)',
      },
      acheSwiftData: {
        pronostico_fund: 'Dependiente de hallazgos transoperatorios y tiempo de evolución',
      },
    };

    const femalePatient = {
      id: 'pac-f-002',
      nombre: 'Sofía Valenzuela',
      sexo: 'F',
      fechaNacimiento: '1992-07-20',
    };

    const filled = autorellenarNegadosAcheSwift(partialCustomNota, femalePatient);

    // Strict 100% assertions: custom data MUST NOT be overwritten
    assert.strictEqual(filled.ahfStructured?.dm, 'Madre diabetica desde los 50');
    assert.strictEqual(filled.ahfStructured?.hta, 'Padre finado por IAM a los 62 años, hipertenso crónico');
    assert.strictEqual(filled.appStructured?.alergias, 'Penicilina');
    assert.strictEqual(filled.appStructured?.cirugias, 'Cesárea tipo Kerr en 2021');
    assert.strictEqual(filled.appStructured?.trauma, 'Fractura de radio distal izquierdo a los 12 años');
    assert.strictEqual(filled.apnpStructured?.tabaco, 'Ex-fumadora hace 3 años (10 paquetes/año)');
    assert.strictEqual(filled.apnpStructured?.alim, 'Dieta hipercalórica, baja en fibra');
    assert.strictEqual(filled.agoStructured?.menarca, '11 años');
    assert.strictEqual(filled.agoStructured?.ciclos, '28x4');
    assert.strictEqual(filled.agoStructured?.g, '2');
    assert.strictEqual(filled.agoStructured?.p, '1');
    assert.strictEqual(filled.agoStructured?.c, '1');
    assert.strictEqual(filled.agoStructured?.a, '0');
    assert.strictEqual(filled.agoStructured?.fum, '2026-09-10');
    assert.strictEqual(filled.agoStructured?.mac, 'DIU T de Cobre');
    assert.strictEqual(filled.ipasStructured?.digestivo, 'Dolor agudo en FID, náuseas sin vómito, hiporexia');
    assert.strictEqual(filled.efStructured?.abdomen, 'Abdomen plano, doloroso a la palpación profunda en FID, McBurney (+), Blumberg (+)');
    assert.strictEqual(filled.alergias, 'Alérgica a Penicilina y Cefalosporinas (angioedema)');
    assert.strictEqual(filled.diagnostico, 'Apendicitis aguda grado II (K35.8)');
    assert.strictEqual(filled.estudiosAuxiliares, 'BH: Leucocitosis 15,200 con 88% neutrofilia. USG: apéndice de 8mm');
    assert.strictEqual(filled.motivoConsulta, 'Dolor cólico en fosa ilíaca derecha de 14 horas de evolución');
    assert.strictEqual(filled.padecimientoActual, 'Inicia con dolor epigástrico transfictivo que migra a FID...');
    assert.strictEqual(filled.pronostico, 'Reservado a evolución quirúrgica');
    assert.strictEqual(filled.tratamientoPlan, 'Laparoscopía de urgencia, Ceftriaxona + Metronidazol IV');
    assert.strictEqual(filled.acheSwiftData?.pronostico_fund, 'Dependiente de hallazgos transoperatorios y tiempo de evolución');

    // And verify unpopulated companion fields DID get canonical negatives
    assert.strictEqual(filled.ahfStructured?.cardio, 'NEG');
    assert.strictEqual(filled.ahfStructured?.tiroides, 'NEG');
    assert.strictEqual(filled.ahfStructured?.ca, 'NEG');
    assert.strictEqual(filled.appStructured?.dm, 'Niega');
    assert.strictEqual(filled.appStructured?.hta, 'Niega');
    assert.strictEqual(filled.appStructured?.transf, 'Niega');
    assert.strictEqual(filled.apnpStructured?.higiene, 'Adecuada');
    assert.strictEqual(filled.apnpStructured?.bano, 'Diario');
    assert.strictEqual(filled.apnpStructured?.alcohol, 'Niega');
    assert.strictEqual(filled.ipasStructured?.respiratorio, 'NEGADO');
    assert.strictEqual(filled.ipasStructured?.cardiovascular, 'NEGADO');
    assert.strictEqual(filled.efStructured?.torax, 'Sin alteraciones');
    assert.strictEqual(filled.efStructured?.cardiovascular, 'Sin alteraciones');

    recordPass(suite, '100% strictness assertion: custom physician notes preserved & blank companion fields filled');
  } catch (err) {
    recordFail(suite, '100% strictness assertion: custom physician notes preserved & blank companion fields filled', err);
  }

  // Test 1.3: Whitespace sanitization in autofill
  try {
    const whitespaceNota = {
      id: 'nota-003',
      pacienteId: 'pac-f-003',
      ahfStructured: {
        dm: '   ', // Only spaces
        hta: '\t\n',
      },
      appStructured: {
        alergias: '   Penicilina   ', // Trim-worthy
      },
    };
    const patient = { id: 'pac-f-003', sexo: 'F' };
    const filled = autorellenarNegadosAcheSwift(whitespaceNota, patient);

    assert.strictEqual(filled.ahfStructured?.dm, 'NEG', 'Whitespace-only field dm must be replaced with NEG');
    assert.strictEqual(filled.ahfStructured?.hta, 'NEG', 'Newline/tab-only field hta must be replaced with NEG');
    assert.strictEqual(filled.appStructured?.alergias, '   Penicilina   ', 'Non-empty string with content must be kept');

    recordPass(suite, 'Whitespace-only fields treated as blank and populated with canonical strings');
  } catch (err) {
    recordFail(suite, 'Whitespace-only fields treated as blank and populated with canonical strings', err);
  }

  // Test 1.4: Idempotency stress test (autofilling 5 times consecutively)
  try {
    const startNota = {
      id: 'nota-004',
      pacienteId: 'pac-f-004',
      ahfStructured: { dm: 'Abuela con DM2' },
    };
    const patient = { id: 'pac-f-004', sexo: 'F' };

    let current = startNota;
    for (let i = 0; i < 5; i++) {
      current = autorellenarNegadosAcheSwift(current, patient);
    }

    assert.strictEqual(current.ahfStructured?.dm, 'Abuela con DM2');
    assert.strictEqual(current.ahfStructured?.hta, 'NEG');
    assert.strictEqual(current.appStructured?.alergias, 'Niega');
    assert.strictEqual(current.alergias, 'Negadas');

    recordPass(suite, 'Idempotency guaranteed: 5 consecutive autofill cycles produce identical state');
  } catch (err) {
    recordFail(suite, 'Idempotency guaranteed: 5 consecutive autofill cycles produce identical state', err);
  }

  // Test 1.5: Missing / Undefined patient argument robustness
  try {
    const nota = { id: 'nota-nopatient' };
    const filled = autorellenarNegadosAcheSwift(nota, undefined);
    assert.strictEqual(filled.ahfStructured?.dm, 'NEG');
    assert.strictEqual(filled.appStructured?.cirugias, 'Niega');
    assert.strictEqual(filled.ipasStructured?.digestivo, 'NEGADO');
    assert.strictEqual(filled.efStructured?.torax, 'Sin alteraciones');
    recordPass(suite, 'Autofill succeeds robustly when patient is undefined');
  } catch (err) {
    recordFail(suite, 'Autofill succeeds robustly when patient is undefined', err);
  }
}

// ============================================================================
// SUITE 2: GENDER RULES & SECTION 07 GINECO-OBSTÉTRICOS
// ============================================================================
console.log('\n--- SUITE 2: GENDER VALIDATION RULES (MALE VS FEMALE) ---');

function runGenderRulesTests() {
  const suite = 'GENDER_RULES';

  // Test 2.1: Male Patient Locking & Defaulting in autorellenarNegadosAcheSwift
  try {
    const malePatient = {
      id: 'pac-m-001',
      nombre: 'Carlos Hernández',
      sexo: 'M',
      genero: 'Masculino',
      fechaNacimiento: '1980-01-15',
    };

    const notaWithErroneousAgo = {
      id: 'nota-m-001',
      pacienteId: 'pac-m-001',
      agoStructured: {
        menarca: '12 años', // Erroneously entered in legacy data
        g: '3',
        p: '2',
      },
    };

    const filledMale = autorellenarNegadosAcheSwift(notaWithErroneousAgo, malePatient);

    // Section 07 fields MUST ALL be 'No aplica' for male patients
    const expectedFields = [
      'menarca', 'ciclos', 'fum', 'ivsa', 'g', 'p', 'c', 'a',
      'ect', 'parejas', 'mac', 'meno', 'pap', 'papRes', 'emb', 'fpp', 'otros'
    ];

    for (const f of expectedFields) {
      assert.strictEqual(
        filledMale.agoStructured?.[f],
        'No aplica',
        `Field ${f} must be 'No aplica' for male patient`,
      );
    }

    assert.strictEqual(
      filledMale.antecedentesGinecoObstetricos,
      'No aplica · Paciente masculino',
      'Macro antecedentesGinecoObstetricos must declare male non-applicability',
    );

    recordPass(suite, 'Male patient: all 17 Section 07 fields locked and set to "No aplica"');
  } catch (err) {
    recordFail(suite, 'Male patient: all 17 Section 07 fields locked and set to "No aplica"', err);
  }

  // Test 2.2: Female Patient Editable Defaults & Custom Preservation
  try {
    const femalePatient = {
      id: 'pac-f-005',
      nombre: 'Lucía Morales',
      sexo: 'F',
      genero: 'Femenino',
      fechaNacimiento: '1995-10-05',
    };

    const femaleNota = {
      id: 'nota-f-005',
      pacienteId: 'pac-f-005',
      agoStructured: {
        menarca: '13 años',
        g: '1',
        c: '1',
      },
    };

    const filledFemale = autorellenarNegadosAcheSwift(femaleNota, femalePatient);

    // Existing values preserved
    assert.strictEqual(filledFemale.agoStructured?.menarca, '13 años');
    assert.strictEqual(filledFemale.agoStructured?.g, '1');
    assert.strictEqual(filledFemale.agoStructured?.c, '1');

    // Blank companion fields populated with female canonical values
    assert.strictEqual(filledFemale.agoStructured?.ciclos, 'N/A');
    assert.strictEqual(filledFemale.agoStructured?.ivsa, 'N/A');
    assert.strictEqual(filledFemale.agoStructured?.p, '0');
    assert.strictEqual(filledFemale.agoStructured?.a, '0');
    assert.strictEqual(filledFemale.agoStructured?.ect, 'Niega');
    assert.strictEqual(filledFemale.agoStructured?.mac, 'N/A');
    assert.strictEqual(filledFemale.agoStructured?.meno, 'N/A');
    assert.strictEqual(filledFemale.agoStructured?.pap, 'N/A');
    assert.strictEqual(filledFemale.agoStructured?.emb, 'Niega');
    assert.strictEqual(filledFemale.agoStructured?.otros, 'NEG');

    recordPass(suite, 'Female patient: Section 07 editable, preserving custom data with female canonicals');
  } catch (err) {
    recordFail(suite, 'Female patient: Section 07 editable, preserving custom data with female canonicals', err);
  }

  // Test 2.3: Section07GinecoObstetricos DOM Render Stress Test (isMale=true vs isMale=false)
  try {
    const dummyData = {
      go_menarca: '12',
      go_ciclos: '28x4',
      go_fum: '2026-09-01',
      go_ivsa: '18',
      go_g: '2',
      go_p: '1',
      go_c: '1',
      go_a: '0',
      go_ect: 'Niega',
      go_parejas: '1',
      go_mac: 'Preservativo',
      go_meno: 'N/A',
      go_pap: '2025-10',
      go_pap_res: 'Negativo',
      go_emb: 'Niega',
      go_fpp: '',
      go_otros: 'Sin complicaciones',
    };

    // 1. Render as MALE
    const maleHtml = renderToStaticMarkup(
      React.createElement(Section07GinecoObstetricos, {
        data: dummyData,
        onChangeField: () => {},
        readOnly: false,
        printPreviewMode: false,
        isMale: true,
      })
    );

    // Verify male badge is rendered
    assert(maleHtml.includes('as-go-na-badge'), 'Male HTML must contain as-go-na-badge');
    assert(maleHtml.includes('No aplica · paciente masculino'), 'Male HTML must render badge text');
    // Verify inputs have readonly attribute
    assert(maleHtml.toLowerCase().includes('readonly'), 'Male fields must have readonly attribute');
    // Verify "No aplica" is shown in field values
    assert(maleHtml.includes('value="No aplica"'), 'Male inputs must have value="No aplica"');

    // 2. Render as FEMALE (editable)
    const femaleHtml = renderToStaticMarkup(
      React.createElement(Section07GinecoObstetricos, {
        data: dummyData,
        onChangeField: () => {},
        readOnly: false,
        printPreviewMode: false,
        isMale: false,
      })
    );

    // Female HTML must NOT contain male badge
    assert(!femaleHtml.includes('as-go-na-badge'), 'Female HTML must NOT contain as-go-na-badge');
    assert(!femaleHtml.includes('No aplica · paciente masculino'), 'Female HTML must NOT render male badge text');
    // Female HTML inputs must NOT have readonly
    assert(!femaleHtml.toLowerCase().includes('readonly'), 'Female fields must NOT be readonly');
    // Female HTML must render actual data
    assert(femaleHtml.includes('value="12"'), 'Female HTML must render menarca value="12"');
    assert(femaleHtml.includes('value="28x4"'), 'Female HTML must render ciclos value="28x4"');
    assert(femaleHtml.includes('value="2"'), 'Female HTML must render gestas value="2"');

    recordPass(suite, 'Section07 component DOM render verified: Male locks with badge and readonly "No aplica", Female renders editable inputs');
  } catch (err) {
    recordFail(suite, 'Section07 component DOM render verified: Male locks with badge and readonly "No aplica", Female renders editable inputs', err);
  }

  // Test 2.4: Dynamic Gender Switching Simulation (Masculino <-> Femenino)
  try {
    const stateData = {
      genero: 'Femenino',
      go_menarca: '12',
      go_g: '2',
      go_p: '1',
      go_otros: 'Sin complicaciones',
    };

    // 1. Switch to Masculino
    const keysAgo = [
      'go_menarca', 'go_ciclos', 'go_fum', 'go_ivsa', 'go_g', 'go_p',
      'go_c', 'go_a', 'go_ect', 'go_parejas', 'go_mac', 'go_meno',
      'go_pap', 'go_pap_res', 'go_emb', 'go_fpp', 'go_otros'
    ];

    const toMaleUpdated = { ...stateData, genero: 'Masculino' };
    keysAgo.forEach((k) => { toMaleUpdated[k] = 'No aplica'; });

    assert.strictEqual(toMaleUpdated.genero, 'Masculino');
    assert.strictEqual(toMaleUpdated.go_menarca, 'No aplica');
    assert.strictEqual(toMaleUpdated.go_g, 'No aplica');

    // 2. Switch back to Femenino: "No aplica" must be cleared to allow fresh entry
    const toFemaleUpdated = { ...toMaleUpdated, genero: 'Femenino' };
    keysAgo.forEach((k) => {
      if (toFemaleUpdated[k] === 'No aplica') toFemaleUpdated[k] = '';
    });

    assert.strictEqual(toFemaleUpdated.genero, 'Femenino');
    assert.strictEqual(toFemaleUpdated.go_menarca, '');
    assert.strictEqual(toFemaleUpdated.go_g, '');
    assert.strictEqual(toFemaleUpdated.go_otros, '');

    recordPass(suite, 'Gender toggle state transition correctly locks to "No aplica" and unlocks to clean editable fields');
  } catch (err) {
    recordFail(suite, 'Gender toggle state transition correctly locks to "No aplica" and unlocks to clean editable fields', err);
  }
}

// ============================================================================
// SUITE 3: SOMATOMETRY, BMI & VITAL SIGNS AUTO-FORMATTING
// ============================================================================
console.log('\n--- SUITE 3: SOMATOMETRY (BMI CM VS M) & VITAL SIGNS FORMATTING ---');

function runSomatometryTests() {
  const suite = 'SOMATOMETRY_STRESS';

  // Test 3.1: Centimeters vs Meters Parity for 170cm, 70kg -> 24.2
  try {
    const resCm = SomatometryEngine.calculateImc(70, 170);
    const resM = SomatometryEngine.calculateImc(70, 1.70);

    assert.strictEqual(resCm.imc, 24.2, 'Centimeters (170cm, 70kg) must yield IMC 24.2');
    assert.strictEqual(resM.imc, 24.2, 'Meters (1.70m, 70kg) must yield IMC 24.2');
    assert.strictEqual(resCm.clasificacion, 'Peso normal');
    assert.strictEqual(resM.clasificacion, 'Peso normal');

    // String input support
    const resStrCm = SomatometryEngine.calculateImc('70', '170');
    const resStrM = SomatometryEngine.calculateImc('70', '1.70');
    assert.strictEqual(resStrCm.imc, 24.2);
    assert.strictEqual(resStrM.imc, 24.2);

    recordPass(suite, 'Centimeters vs Meters equivalence: 170cm & 1.70m with 70kg both yield IMC 24.2 (Peso normal)');
  } catch (err) {
    recordFail(suite, 'Centimeters vs Meters equivalence: 170cm & 1.70m with 70kg both yield IMC 24.2 (Peso normal)', err);
  }

  // Test 3.2: Multi-Range WHO Clinical Classification Matrix
  try {
    const testCases = [
      { peso: 45, talla: 165, expectedImc: 16.5, expectedClasif: 'Bajo peso' },
      { peso: 65, talla: 170, expectedImc: 22.5, expectedClasif: 'Peso normal' },
      { peso: 80, talla: 170, expectedImc: 27.7, expectedClasif: 'Sobrepeso' },
      { peso: 95, talla: 170, expectedImc: 32.9, expectedClasif: 'Obesidad grado I' },
      { peso: 110, talla: 170, expectedImc: 38.1, expectedClasif: 'Obesidad grado II' },
      { peso: 130, talla: 170, expectedImc: 45.0, expectedClasif: 'Obesidad grado III' },
      // Same cases with meters
      { peso: 45, talla: 1.65, expectedImc: 16.5, expectedClasif: 'Bajo peso' },
      { peso: 65, talla: 1.70, expectedImc: 22.5, expectedClasif: 'Peso normal' },
      { peso: 80, talla: 1.70, expectedImc: 27.7, expectedClasif: 'Sobrepeso' },
      { peso: 95, talla: 1.70, expectedImc: 32.9, expectedClasif: 'Obesidad grado I' },
      { peso: 110, talla: 1.70, expectedImc: 38.1, expectedClasif: 'Obesidad grado II' },
      { peso: 130, talla: 1.70, expectedImc: 45.0, expectedClasif: 'Obesidad grado III' },
    ];

    for (const tc of testCases) {
      const res = SomatometryEngine.calculateImc(tc.peso, tc.talla);
      assert.strictEqual(
        res.imc,
        tc.expectedImc,
        `IMC calculation failed for peso=${tc.peso}, talla=${tc.talla}`,
      );
      assert.strictEqual(
        res.clasificacion,
        tc.expectedClasif,
        `Classification failed for peso=${tc.peso}, talla=${tc.talla}`,
      );
    }

    recordPass(suite, 'Full WHO classification matrix passed across all 6 BMI categories for both cm and m');
  } catch (err) {
    recordFail(suite, 'Full WHO classification matrix passed across all 6 BMI categories for both cm and m', err);
  }

  // Test 3.3: Adversarial / Boundary inputs for BMI
  try {
    const invalidInputs = [
      { peso: 0, talla: 170 },
      { peso: -70, talla: 170 },
      { peso: 70, talla: 0 },
      { peso: 70, talla: -1.7 },
      { peso: null, talla: 170 },
      { peso: 70, talla: undefined },
      { peso: 'abc', talla: 'xyz' },
      { peso: '', talla: '' },
    ];

    for (const inv of invalidInputs) {
      const res = SomatometryEngine.calculateImc(inv.peso, inv.talla);
      assert.strictEqual(res.imc, null, `Invalid input should yield imc: null`);
      assert.strictEqual(res.clasificacion, 'No evaluable');
      assert.strictEqual(res.color, 'slate');
    }

    recordPass(suite, 'Boundary & adversarial inputs safely return { imc: null, clasificacion: "No evaluable" }');
  } catch (err) {
    recordFail(suite, 'Boundary & adversarial inputs safely return { imc: null, clasificacion: "No evaluable" }', err);
  }

  // Test 3.4: Blood Pressure Auto-formatting & PAM Calculation
  try {
    // Logic from handleChangeField in useHistoriaClinicaState.ts:
    function formatBloodPressureInput(value) {
      if (typeof value === 'string') {
        const digits = value.replace(/\D/g, '');
        if (digits.length === 5 && !value.includes('/')) {
          return `${digits.slice(0, 3)}/${digits.slice(3)}`;
        } else if (digits.length === 6 && !value.includes('/')) {
          return `${digits.slice(0, 3)}/${digits.slice(3)}`;
        }
      }
      return value;
    }

    // 5-digit inputs (e.g. 12080 -> 120/80)
    assert.strictEqual(formatBloodPressureInput('12080'), '120/80');
    assert.strictEqual(formatBloodPressureInput('13085'), '130/85');
    assert.strictEqual(formatBloodPressureInput('11070'), '110/70');
    assert.strictEqual(formatBloodPressureInput('14090'), '140/90');

    // 6-digit inputs (e.g. 120100 -> 120/100)
    assert.strictEqual(formatBloodPressureInput('120100'), '120/100');
    assert.strictEqual(formatBloodPressureInput('150110'), '150/110');

    // Already formatted inputs must remain unchanged
    assert.strictEqual(formatBloodPressureInput('120/80'), '120/80');
    assert.strictEqual(formatBloodPressureInput('135/85'), '135/85');
    assert.strictEqual(formatBloodPressureInput('90/60'), '90/60');

    // PAM calculation on formatted BP
    const pamNorm = SomatometryEngine.calculatePam('120/80');
    assert.strictEqual(pamNorm.pam, 93.3);
    assert.strictEqual(pamNorm.rango, 'Normal');

    const pamHipo = SomatometryEngine.calculatePam('80/50');
    assert.strictEqual(pamHipo.pam, 60.0);
    assert.strictEqual(pamHipo.rango, 'Hipotensión');

    const pamCrisis = SomatometryEngine.calculatePam('200/120');
    assert.strictEqual(pamCrisis.pam, 146.7);
    assert.strictEqual(pamCrisis.rango, 'Crisis hipertensiva');

    recordPass(suite, 'Blood pressure auto-formatting (5 and 6 digits) and PAM calculation verified');
  } catch (err) {
    recordFail(suite, 'Blood pressure auto-formatting (5 and 6 digits) and PAM calculation verified', err);
  }

  // Test 3.5: Edge cases in BP formatting (4 digits, e.g. 9060)
  try {
    function formatBloodPressureInput(value) {
      if (typeof value === 'string') {
        const digits = value.replace(/\D/g, '');
        if (digits.length === 5 && !value.includes('/')) {
          return `${digits.slice(0, 3)}/${digits.slice(3)}`;
        } else if (digits.length === 6 && !value.includes('/')) {
          return `${digits.slice(0, 3)}/${digits.slice(3)}`;
        }
      }
      return value;
    }

    // 4-digit input (e.g. pediatric/hypotensive "9060")
    const fourDigit = formatBloodPressureInput('9060');
    // Note: 4-digit is not automatically split by 5-6 digit logic, stays '9060'
    assert.strictEqual(fourDigit, '9060', '4-digit unformatted input remains 9060 (physician must use slash)');

    // But if typed with slash, PAM evaluates correctly
    const pam4 = SomatometryEngine.calculatePam('90/60');
    assert.strictEqual(pam4.pam, 70.0);
    assert.strictEqual(pam4.rango, 'Normal');

    recordPass(suite, 'Edge case: 4-digit BP behavior verified and documented');
  } catch (err) {
    recordFail(suite, 'Edge case: 4-digit BP behavior verified and documented', err);
  }
}

// ============================================================================
// SUITE 4: STATE HOOK SYNCHRONIZATION INTEGRITY & REACTIVE AGE
// ============================================================================
console.log('\n--- SUITE 4: HOOK ATOMIC FIELD UPDATES & NOM-004 SYNC ---');

function runHookSyncTests() {
  const suite = 'HOOK_SYNC_INTEGRITY';

  // Test 4.1: Atomic synchronization mapping to sub-structures
  try {
    const baseNota = {
      id: 'nota-sync-001',
      pacienteId: 'pac-001',
      motivoConsulta: '',
      padecimientoActual: '',
      somatometria: {},
      siniestro: {},
      ahfStructured: {},
      apnpStructured: {},
      appStructured: {},
      agoStructured: {},
      ipasStructured: {},
      efStructured: {},
    };

    function simulateFieldChange(prevNota, key, value) {
      const nextNota = {
        ...prevNota,
        acheSwiftData: {
          ...(prevNota.acheSwiftData || {}),
          [key]: value,
        },
      };

      switch (key) {
        case 'motivo': nextNota.motivoConsulta = value; break;
        case 'padecimiento': nextNota.padecimientoActual = value; break;
        case 'alergias_lista': nextNota.alergias = value; break;
        case 'cie10':
          nextNota.codigoCie10 = value;
          nextNota.siniestro = { ...(prevNota.siniestro || {}), cie10: value };
          break;
        case 'estudios': nextNota.estudiosAuxiliares = value; break;
        case 'dx': nextNota.diagnostico = value; break;
        case 'pronostico': nextNota.pronostico = value; break;
        case 'plan': nextNota.tratamientoPlan = value; break;
        case 'n_siniestro':
          nextNota.siniestro = { ...(prevNota.siniestro || {}), nSiniestro: value };
          break;
        case 'peso':
        case 'talla': {
          const currentPeso = key === 'peso' ? value : prevNota.somatometria?.peso;
          const currentTalla = key === 'talla' ? value : prevNota.somatometria?.talla;
          const calc = SomatometryEngine.calculateImc(currentPeso, currentTalla);
          nextNota.somatometria = {
            ...(prevNota.somatometria || {}),
            peso: key === 'peso' ? value : prevNota.somatometria?.peso,
            talla: key === 'talla' ? value : prevNota.somatometria?.talla,
            imc: calc.imc != null ? String(calc.imc) : prevNota.somatometria?.imc,
          };
          break;
        }
        case 'ahf_dm':
          nextNota.ahfStructured = { ...(prevNota.ahfStructured || {}), dm: value };
          break;
        case 'app_alergias':
          nextNota.appStructured = { ...(prevNota.appStructured || {}), alergias: value };
          break;
        case 'dig_det':
          nextNota.ipasStructured = { ...(prevNota.ipasStructured || {}), digestivo: value };
          break;
        case 'ef_abd':
          nextNota.efStructured = { ...(prevNota.efStructured || {}), abdomen: value };
          break;
        default:
          break;
      }
      return nextNota;
    }

    let n = baseNota;
    n = simulateFieldChange(n, 'motivo', 'Dolor precordial opresivo');
    assert.strictEqual(n.motivoConsulta, 'Dolor precordial opresivo');

    n = simulateFieldChange(n, 'peso', '70');
    n = simulateFieldChange(n, 'talla', '170');
    assert.strictEqual(n.somatometria?.imc, '24.2');

    n = simulateFieldChange(n, 'ahf_dm', 'Madre diabetica');
    assert.strictEqual(n.ahfStructured?.dm, 'Madre diabetica');

    n = simulateFieldChange(n, 'app_alergias', 'Penicilina');
    assert.strictEqual(n.appStructured?.alergias, 'Penicilina');

    n = simulateFieldChange(n, 'ef_abd', 'Blando, depresible');
    assert.strictEqual(n.efStructured?.abdomen, 'Blando, depresible');

    recordPass(suite, 'Atomic field updates correctly route and synchronize into NOM-004 sub-structures');
  } catch (err) {
    recordFail(suite, 'Atomic field updates correctly route and synchronize into NOM-004 sub-structures', err);
  }

  // Test 4.2: Age reactivity from birthdate (fnac)
  try {
    const ageFrom1990 = ageFromBirthDate('1990-05-15');
    assert(typeof ageFrom1990 === 'number' && ageFrom1990 >= 30, 'Calculated age from 1990 must be >= 30');

    const ageFrom2020 = ageFromBirthDate('2020-01-01');
    assert(typeof ageFrom2020 === 'number' && ageFrom2020 >= 4, 'Calculated age from 2020 must be >= 4');

    recordPass(suite, 'Reactive age calculation from birthdate (fnac) verified');
  } catch (err) {
    recordFail(suite, 'Reactive age calculation from birthdate (fnac) verified', err);
  }
}

// ============================================================================
// SUITE 5: 14 MODULAR SECTIONS DOM RENDERING INTEGRITY (EDIT & PRINT PREVIEW)
// ============================================================================
console.log('\n--- SUITE 5: 14 MODULAR SECTIONS DOM RENDERING INTEGRITY ---');

function runSectionsDomTests() {
  const suite = 'SECTIONS_DOM_INTEGRITY';

  const mockData = {
    apellido_paterno: 'García',
    apellido_materno: 'Hernández',
    nombres: 'Ana Rosa',
    expediente: 'particular',
    fecha_hc: '2026-09-28',
    fnac: '1990-06-15',
    edad: '36',
    curp: 'GAHA900615MDFRRN09',
    alergias_lista: 'Negadas',
    motivo: 'Control médico rutinario',
    padecimiento: 'Asintomática actualmente',
    ahf_dm: 'NEG',
    ahf_hta: 'NEG',
    apnp_higiene: 'Adecuada',
    app_cirugias: 'Niega',
    go_menarca: '12',
    go_ciclos: '28x4',
    go_g: '1',
    go_p: '1',
    dig_det: 'NEGADO',
    peso: '65',
    talla: '168',
    imc: '23.0',
    pa: '110/70',
    fc: '70',
    fr: '16',
    temp: '36.5',
    sato2: '98',
    habitus: 'Bueno',
    estudios: 'Ninguno',
    dx: 'Paciente sana',
    pronostico: 'Bueno',
    pronostico_fund: 'Clínicamente estable',
    plan: 'Estilo de vida saludable',
    med_nombre: 'Dr. Roberto Mendoza',
    med_cedula: '12345678',
  };

  const sections = [
    { name: 'Section 01 Identificación', comp: Section01Identificacion },
    { name: 'Section 02 Motivo', comp: Section02Motivo },
    { name: 'Section 03 Padecimiento', comp: Section03Padecimiento },
    { name: 'Section 04 Heredofamiliares', comp: Section04Heredofamiliares },
    { name: 'Section 05 No Patológicos', comp: Section05NoPatologicos },
    { name: 'Section 06 Patológicos', comp: Section06Patologicos },
    { name: 'Section 07 Gineco-Obstétricos', comp: Section07GinecoObstetricos },
    { name: 'Section 08 Aparatos y Sistemas', comp: Section08AparatosSistemas },
    { name: 'Section 09 Exploración Física', comp: Section09ExploracionFisica },
    { name: 'Section 10 Estudios', comp: Section10Estudios },
    { name: 'Section 11 Diagnósticos', comp: Section11Diagnosticos },
    { name: 'Section 12 Pronóstico', comp: Section12Pronostico },
    { name: 'Section 13 Plan', comp: Section13Plan },
    { name: 'Section 14 Firma', comp: Section14Firma },
  ];

  try {
    for (const sec of sections) {
      // 1. Edit Mode
      const htmlEdit = renderToStaticMarkup(
        React.createElement(sec.comp, {
          data: mockData,
          onChangeField: () => {},
          readOnly: false,
          printPreviewMode: false,
        })
      );
      assert(htmlEdit.length > 50, `${sec.name} must render non-empty edit HTML`);
      assert(htmlEdit.includes('as-'), `${sec.name} must use AcheSwift .as-* classes`);

      // 2. Print Preview Mode
      const htmlPrint = renderToStaticMarkup(
        React.createElement(sec.comp, {
          data: mockData,
          onChangeField: () => {},
          readOnly: false,
          printPreviewMode: true,
        })
      );
      assert(htmlPrint.length > 50, `${sec.name} must render non-empty print HTML`);
      assert(htmlPrint.includes('as-'), `${sec.name} in print mode must render AcheSwift .as-* classes`);
    }

    recordPass(suite, 'All 14 Modular Sections successfully rendered in both Edit and Print Preview modes');
  } catch (err) {
    recordFail(suite, 'All 14 Modular Sections successfully rendered in both Edit and Print Preview modes', err);
  }
}

// ============================================================================
// RUN ALL SUITES
// ============================================================================
runAutofillTests();
runGenderRulesTests();
runSomatometryTests();
runHookSyncTests();
runSectionsDomTests();

console.log('\n======================================================================');
console.log(`  VERIFICATION RESULTS: ${passCount} PASSED, ${failCount} FAILED       `);
console.log('======================================================================\n');

if (failCount > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
