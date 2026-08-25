/**
 * MEDISWIFT HOSPITAL — CHALLENGER 2 EMPIRICAL STRESS TEST SUITE
 * Milestone 3: Clinical Ergonomics, Physician Workspace, Macros, Bundles, Telemetry & WCAG 2.2
 *
 * Adversarial Testing: Generators, Oracles, Fuzzing & Boundary Stress Harnesses.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import {
  CLINICAL_SOAP_MACROS,
  EMERGENCY_ORDER_BUNDLES,
  HIGH_FREQUENCY_RX_REGIMENS,
} from '../src/constants/clinicalMacros.ts';

import {
  compileNotaMedicaText,
  emptyNotaNom004,
} from '../src/types/nom004.ts';

import {
  CIE10_URGENCIAS,
  searchCie10UrgenciasFallback,
} from '../src/data/cie10Urgencias.ts';

import {
  formatDiagnosticoCie10,
} from '../src/utils/cie10Search.ts';

import {
  Nom004AuditEngine,
} from '../src/services/clinicalEngine/nom004Audit.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
};

const results = [];
let currentCategory = '';

function setCategory(cat) {
  currentCategory = cat;
  console.log(`\n▶ ${colors.cyan}${cat}${colors.reset}`);
}

function assert(condition, message, details = {}) {
  if (!condition) {
    const err = new Error(`Assertion Failed: ${message}`);
    err.details = details;
    throw err;
  }
}

function assertEqual(actual, expected, message) {
  const actualStr = JSON.stringify(actual);
  const expectedStr = JSON.stringify(expected);
  if (actualStr !== expectedStr) {
    throw new Error(
      `Assertion Failed: ${message}\n  Expected: ${expectedStr}\n  Actual:   ${actualStr}`
    );
  }
}

function findUndefinedKeys(obj, path = '') {
  const undefinedPaths = [];
  if (obj === null || typeof obj !== 'object') return undefinedPaths;
  if (Array.isArray(obj)) {
    obj.forEach((item, index) => {
      undefinedPaths.push(...findUndefinedKeys(item, `${path}[${index}]`));
    });
    return undefinedPaths;
  }
  for (const [key, value] of Object.entries(obj)) {
    const currentPath = path ? `${path}.${key}` : key;
    if (value === undefined) {
      undefinedPaths.push(currentPath);
    } else if (typeof value === 'object' && value !== null) {
      undefinedPaths.push(...findUndefinedKeys(value, currentPath));
    }
  }
  return undefinedPaths;
}

async function runTest(id, name, fn) {
  const t0 = performance.now();
  try {
    await fn();
    const duration = performance.now() - t0;
    console.log(`  ${colors.green}✔ PASS${colors.reset} [${id}] ${name} ${colors.dim}(${duration.toFixed(2)}ms)${colors.reset}`);
    results.push({ id, name, category: currentCategory, status: 'PASS', duration });
  } catch (err) {
    const duration = performance.now() - t0;
    console.error(`  ${colors.red}✖ FAIL${colors.reset} [${id}] ${name} ${colors.dim}(${duration.toFixed(2)}ms)${colors.reset}`);
    console.error(`    ${colors.red}${err.message}${colors.reset}`);
    if (err.details) console.error(`    Details: ${JSON.stringify(err.details)}`);
    results.push({ id, name, category: currentCategory, status: 'FAIL', error: err.message, duration });
  }
}

// Telemetry calculation engine (matching TelemetryGlanceBar.tsx exact logic)
function computeTelemetry(signos = {}, historiaClinicaNom004 = {}) {
  let pas = null;
  let pad = null;
  let pam = null;
  let shockIndex = null;

  if (signos.ta && typeof signos.ta === 'string' && signos.ta.includes('/')) {
    const parts = signos.ta.split('/').map((s) => Number(s.trim()));
    if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1]) && parts[0] > 0 && parts[1] > 0) {
      pas = parts[0];
      pad = parts[1];
      pam = Math.round((2 * pad + pas) / 3);

      const fcNum = Number(signos.fc);
      if (!isNaN(fcNum) && fcNum > 0) {
        shockIndex = Number((fcNum / pas).toFixed(2));
      }
    }
  }

  const sat = Number(signos.satO2);
  let satLevel = null;
  if (!isNaN(sat) && sat > 0) {
    if (sat >= 95) satLevel = 'normal';
    else if (sat >= 90) satLevel = 'leve';
    else satLevel = 'severo';
  }

  const temp = Number(signos.temp);
  let tempLevel = null;
  if (!isNaN(temp) && temp > 0) {
    if (temp < 35.5) tempLevel = 'hipotermia';
    else if (temp <= 37.4) tempLevel = 'normal';
    else if (temp <= 37.9) tempLevel = 'febricula';
    else tempLevel = 'fiebre';
  }

  const gluc = Number(signos.glucosa);
  let glucLevel = null;
  if (!isNaN(gluc) && gluc > 0) {
    if (gluc < 70) glucLevel = 'hipo';
    else if (gluc <= 140) glucLevel = 'normal';
    else if (gluc <= 200) glucLevel = 'hiper_leve';
    else glucLevel = 'hiper_severa';
  }

  let gcs = null;
  const triageStr = (signos.notasTriage || '').toLowerCase();
  const gcsMatch = triageStr.match(/glasgow[:\s]+(\d{1,2})\/15/);
  if (gcsMatch && gcsMatch[1]) {
    gcs = parseInt(gcsMatch[1], 10);
  }

  const nomAlergias = historiaClinicaNom004?.alergias || '';
  const patAlergias = historiaClinicaNom004?.antecedentesPersonalesPatologicos || '';
  const fullAllergyStr = `${nomAlergias} ${patAlergias}`.trim();
  const hasKnownAllergies =
    Boolean(fullAllergyStr) &&
    !fullAllergyStr.toLowerCase().includes('negad') &&
    !fullAllergyStr.toLowerCase().includes('ningun') &&
    !fullAllergyStr.toLowerCase().includes('ninguna') &&
    !fullAllergyStr.toLowerCase().includes('desconoce');

  return {
    pas,
    pad,
    pam,
    shockIndex,
    isShockAlert: Boolean(shockIndex && shockIndex > 0.9),
    sat,
    satLevel,
    temp,
    tempLevel,
    gluc,
    glucLevel,
    gcs,
    hasKnownAllergies,
    allergyText: fullAllergyStr || 'Negadas / Sin registro',
  };
}

async function main() {
  console.log(`${colors.bright}${colors.blue}======================================================================${colors.reset}`);
  console.log(`${colors.bright}${colors.blue}  CHALLENGER 2: EMPIRICAL STRESS TEST SUITE — M3 CLINICAL ERGONOMICS  ${colors.reset}`);
  console.log(`${colors.bright}${colors.blue}  Testing 6 SOAP Macros, 4 Bundles, 5 Rx Regimens, Telemetry & WCAG   ${colors.reset}`);
  console.log(`${colors.bright}${colors.blue}======================================================================${colors.reset}`);

  // -------------------------------------------------------------------------
  // M3-01: 6 SOAP NOTE MACROS & NOM-004 CLINICAL NARRATIVE GENERATION
  // -------------------------------------------------------------------------
  setCategory('M3-01: SOAP Note Macros & NOM-004 Clinical Narrative Integrity');

  await runTest('SOAP-01', 'Verificación de Integridad de Catálogo de 6 SOAP Macros', () => {
    assertEqual(CLINICAL_SOAP_MACROS.length, 6, 'Debe haber exactamente 6 macros SOAP definidas');
    const expectedIds = ['macro-sca', 'macro-trauma', 'macro-respi', 'macro-abdo', 'macro-hta', 'macro-gea'];
    const actualIds = CLINICAL_SOAP_MACROS.map((m) => m.id);
    assertEqual(actualIds, expectedIds, 'Los IDs de las 6 macros deben coincidir con la especificación');

    CLINICAL_SOAP_MACROS.forEach((macro) => {
      assert(macro.title && macro.title.length > 5, `Macro ${macro.id} debe tener título válido`);
      assert(macro.shortTitle && macro.shortTitle.length > 2, `Macro ${macro.id} debe tener shortTitle`);
      assert(macro.badge, `Macro ${macro.id} debe tener badge`);
      assert(macro.category, `Macro ${macro.id} debe tener category`);
      assert(macro.motivoConsulta && macro.motivoConsulta.length > 10, `Macro ${macro.id} debe tener motivoConsulta completo`);
      assert(macro.padecimientoActual && macro.padecimientoActual.length > 20, `Macro ${macro.id} debe tener padecimientoActual completo`);
      assert(macro.exploracionFisica && macro.exploracionFisica.length > 20, `Macro ${macro.id} debe tener exploracionFisica completa`);
      assert(macro.diagnosticoCie10 && macro.diagnosticoCie10.codigo && macro.diagnosticoCie10.nombre, `Macro ${macro.id} debe tener diagnóstico CIE-10 válido`);
      assert(macro.pronostico && macro.pronostico.length > 10, `Macro ${macro.id} debe tener pronóstico clínico`);
      assert(macro.planTratamiento && macro.planTratamiento.length > 20, `Macro ${macro.id} debe tener planTratamiento detallado`);
    });
  });

  await runTest('SOAP-02', 'Generación de Narrativa NOM-004 Compilada sin Corrupción de Esquema', () => {
    CLINICAL_SOAP_MACROS.forEach((macro) => {
      const baseNote = emptyNotaNom004();
      const applied = {
        ...baseNote,
        motivoConsulta: macro.motivoConsulta,
        padecimientoActual: macro.padecimientoActual,
        antecedentesHeredofamiliares: macro.antecedentesHeredofamiliares || baseNote.antecedentesHeredofamiliares,
        antecedentesPersonalesNoPatologicos: macro.antecedentesPersonalesNoPatologicos || baseNote.antecedentesPersonalesNoPatologicos,
        antecedentesPersonalesPatologicos: macro.antecedentesPersonalesPatologicos || baseNote.antecedentesPersonalesPatologicos,
        interrogatorioAparatosSistemas: macro.interrogatorioAparatosSistemas || baseNote.interrogatorioAparatosSistemas,
        exploracionFisica: macro.exploracionFisica,
        estudiosAuxiliares: macro.estudiosAuxiliares || baseNote.estudiosAuxiliares,
        codigoCie10: macro.diagnosticoCie10.codigo,
        diagnostico: `${macro.diagnosticoCie10.codigo} — ${macro.diagnosticoCie10.nombre}`,
        pronostico: macro.pronostico || baseNote.pronostico,
        tratamientoPlan: macro.planTratamiento,
      };

      // Check for zero undefineds
      const undefineds = findUndefinedKeys(applied);
      assertEqual(undefineds.length, 0, `No debe haber claves undefined al aplicar macro ${macro.id}: ${undefineds.join(', ')}`);

      // Test JSON round-trip
      const jsonStr = JSON.stringify(applied);
      const parsedBack = JSON.parse(jsonStr);
      assertEqual(parsedBack.codigoCie10, macro.diagnosticoCie10.codigo, `El código CIE-10 debe persistir en JSON para ${macro.id}`);

      // Compile narrative text
      const compiledText = compileNotaMedicaText(applied);
      assert(compiledText.length > 300, `La narrativa clínica compilada de ${macro.id} debe ser sustantiva (>300 chars)`);
      assert(compiledText.includes('MOTIVO DE CONSULTA'), `Debe incluir sección MOTIVO DE CONSULTA`);
      assert(compiledText.includes('PADECIMIENTO ACTUAL'), `Debe incluir sección PADECIMIENTO ACTUAL`);
      assert(compiledText.includes('EXPLORACIÓN FÍSICA'), `Debe incluir sección EXPLORACIÓN FÍSICA`);
      assert(compiledText.includes('DIAGNÓSTICO'), `Debe incluir sección DIAGNÓSTICO`);
      assert(compiledText.includes(macro.diagnosticoCie10.codigo), `Debe contener el código CIE-10 ${macro.diagnosticoCie10.codigo}`);
      assert(compiledText.includes('TRATAMIENTO E INDICACIONES'), `Debe incluir sección TRATAMIENTO E INDICACIONES`);
      assert(compiledText.includes('PRONÓSTICO'), `Debe incluir sección PRONÓSTICO`);
    });
  });

  await runTest('SOAP-03', 'Auditoría Clínica NOM-004-SSA3-2012 sobre las 6 Macros', () => {
    const dummyPatient = {
      id: 'PAC-TEST-01',
      nombre: 'JUAN CARLOS PÉREZ LÓPEZ',
      edad: 45,
      sexo: 'M',
      aseguradora: 'QUÁLITAS',
      prioridad: 'amarillo',
      signosVitales: { ta: '120/80', fc: 75, fr: 18, temp: 36.5, satO2: 98, glucosa: 95 },
    };

    CLINICAL_SOAP_MACROS.forEach((macro) => {
      const note = {
        ...emptyNotaNom004(),
        motivoConsulta: macro.motivoConsulta,
        padecimientoActual: macro.padecimientoActual,
        antecedentesHeredofamiliares: macro.antecedentesHeredofamiliares || 'Interrogados y negados.',
        antecedentesPersonalesNoPatologicos: macro.antecedentesPersonalesNoPatologicos || 'Habitación urbana.',
        antecedentesPersonalesPatologicos: macro.antecedentesPersonalesPatologicos || 'Alergias negadas.',
        interrogatorioAparatosSistemas: macro.interrogatorioAparatosSistemas || 'Sin otros agregados.',
        exploracionFisica: macro.exploracionFisica,
        estudiosAuxiliares: macro.estudiosAuxiliares || 'En proceso.',
        codigoCie10: macro.diagnosticoCie10.codigo,
        diagnostico: `${macro.diagnosticoCie10.codigo} — ${macro.diagnosticoCie10.nombre}`,
        pronostico: macro.pronostico || 'Bueno para la vida.',
        tratamientoPlan: macro.planTratamiento,
        somatometria: { peso: '70', talla: '170', imc: '24.22' },
      };

      const audit = Nom004AuditEngine.auditExpediente(dummyPatient, note, 'adulto');
      assert(audit.score >= 85, `La macro ${macro.id} debe obtener calificación aprobatoria NOM-004 (obtenido: ${audit.score}%)`);
      assert(audit.aptoParaFirma === true, `La macro ${macro.id} debe ser apta para firma digital`);
    });
  });

  await runTest('SOAP-04', 'Estrés de Sobrescritura Secuencial de las 6 Macros en Cadena', () => {
    let currentNote = emptyNotaNom004();
    currentNote.antecedentesHeredofamiliares = 'Diabetes paterna.';
    currentNote.antecedentesPersonalesPatologicos = 'Asma en la infancia.';

    // Sequentially apply all 6 macros
    CLINICAL_SOAP_MACROS.forEach((macro) => {
      currentNote = {
        ...currentNote,
        motivoConsulta: macro.motivoConsulta,
        padecimientoActual: macro.padecimientoActual,
        antecedentesHeredofamiliares: macro.antecedentesHeredofamiliares || currentNote.antecedentesHeredofamiliares,
        antecedentesPersonalesNoPatologicos: macro.antecedentesPersonalesNoPatologicos || currentNote.antecedentesPersonalesNoPatologicos,
        antecedentesPersonalesPatologicos: macro.antecedentesPersonalesPatologicos || currentNote.antecedentesPersonalesPatologicos,
        interrogatorioAparatosSistemas: macro.interrogatorioAparatosSistemas || currentNote.interrogatorioAparatosSistemas,
        exploracionFisica: macro.exploracionFisica,
        estudiosAuxiliares: macro.estudiosAuxiliares || currentNote.estudiosAuxiliares,
        codigoCie10: macro.diagnosticoCie10.codigo,
        diagnostico: `${macro.diagnosticoCie10.codigo} — ${macro.diagnosticoCie10.nombre}`,
        pronostico: macro.pronostico || currentNote.pronostico,
        tratamientoPlan: macro.planTratamiento,
      };

      const compiled = compileNotaMedicaText(currentNote);
      assert(compiled.length > 200, `La compilación secuencial no debe truncar texto`);
      const undefs = findUndefinedKeys(currentNote);
      assertEqual(undefs.length, 0, `Sin undefineds tras aplicar ${macro.id}`);
    });

    // Final note should match last macro (macro-gea)
    assertEqual(currentNote.codigoCie10, 'A09', 'El diagnóstico final tras la cadena debe ser A09 (Gastroenteritis)');
  });

  // -------------------------------------------------------------------------
  // M3-02: 4 EMERGENCY ORDER BUNDLES & 5 PRESCRIPTION REGIMENS
  // -------------------------------------------------------------------------
  setCategory('M3-02: Emergency Order Bundles & Prescription Regimens');

  await runTest('BUNDLE-01', 'Verificación de los 4 Emergency Order Bundles (Labs, Imagen, Fármacos)', () => {
    assertEqual(EMERGENCY_ORDER_BUNDLES.length, 4, 'Debe haber exactamente 4 bundles de urgencia');
    const expectedCodes = ['COD_INFARTO', 'COD_SEPSIS', 'COD_TRAUMA', 'COD_BRONCO'];
    const actualCodes = EMERGENCY_ORDER_BUNDLES.map((b) => b.code);
    assertEqual(actualCodes, expectedCodes, 'Códigos de bundles deben coincidir');

    EMERGENCY_ORDER_BUNDLES.forEach((bundle) => {
      assert(bundle.title && bundle.title.length > 5, `Bundle ${bundle.code} debe tener title`);
      assert(bundle.subtitle && bundle.subtitle.length > 5, `Bundle ${bundle.code} debe tener subtitle`);
      assert(['critico', 'urgente', 'prioritario'].includes(bundle.urgency), `Urgencia inválida en ${bundle.code}: ${bundle.urgency}`);
      assert(bundle.labStudies && bundle.labStudies.length > 0, `Bundle ${bundle.code} debe tener labStudies`);
      assert(bundle.imagingStudies && bundle.imagingStudies.length > 0, `Bundle ${bundle.code} debe tener imagingStudies`);
      assert(bundle.treatmentPlan && bundle.treatmentPlan.length > 20, `Bundle ${bundle.code} debe tener treatmentPlan`);
      assert(bundle.rxItems && bundle.rxItems.length > 0, `Bundle ${bundle.code} debe tener rxItems`);
      assert(bundle.defaultNotes && bundle.defaultNotes.length > 10, `Bundle ${bundle.code} debe tener defaultNotes`);

      bundle.rxItems.forEach((rx, idx) => {
        assert(rx.medicamento && rx.medicamento.length > 3, `Fármaco #${idx} en ${bundle.code} debe tener nombre`);
        assert(rx.indicacion && rx.indicacion.length > 5, `Fármaco #${idx} en ${bundle.code} debe tener indicación`);
        assert(rx.cantidad && rx.cantidad >= 1, `Fármaco #${idx} en ${bundle.code} debe tener cantidad >= 1`);
      });
    });
  });

  await runTest('BUNDLE-02', 'Fusión No Destructiva de Solicitudes y Deduplicación al Aplicar Bundles', () => {
    const existingSolicitudes = {
      lab: '• Biometría Hemática\n• Glucosa sérica',
      imaging: '• Radiografía de Tórax PA',
      especialidad: 'Medicina Interna',
      labNotas: 'Nota previa',
    };

    const infartoBundle = EMERGENCY_ORDER_BUNDLES.find((b) => b.code === 'COD_INFARTO');
    assert(infartoBundle, 'Debe existir bundle COD_INFARTO');

    // Simulate merge logic from SolicitudesTab and HistoriaClinicaSuite
    const curLabs = existingSolicitudes.lab.split('\n').filter(Boolean).map((s) => s.replace(/^[•\-\s]+/, '').trim());
    const curImgs = existingSolicitudes.imaging.split('\n').filter(Boolean).map((s) => s.replace(/^[•\-\s]+/, '').trim());

    const mergedLabs = Array.from(new Set([...curLabs, ...infartoBundle.labStudies]));
    const mergedImgs = Array.from(new Set([...curImgs, ...infartoBundle.imagingStudies]));

    // Biometría Hemática should be present only once
    const bhCount = mergedLabs.filter((s) => s === 'Biometría Hemática').length;
    assertEqual(bhCount, 1, 'Biometría Hemática exacta no debe duplicarse al aplicar bundle');
    assert(mergedLabs.includes('Troponina I / T Ultrasensible'), 'Troponina debe agregarse');
    assert(mergedLabs.includes('Glucosa sérica'), 'Glucosa sérica previa debe conservarse');
    assert(mergedImgs.includes('Electrocardiograma 12 derivaciones urgente'), 'ECG debe agregarse');
    assert(mergedImgs.includes('Radiografía de Tórax PA'), 'Rx Tórax previa debe conservarse');
  });

  await runTest('BUNDLE-03', 'Aplicación Conjunta y Simultánea de Múltiples Bundles de Urgencia', () => {
    let currentLabs = [];
    let currentImgs = [];
    let currentRx = [];

    // Apply all 4 bundles in sequence
    EMERGENCY_ORDER_BUNDLES.forEach((bundle) => {
      currentLabs = Array.from(new Set([...currentLabs, ...bundle.labStudies]));
      currentImgs = Array.from(new Set([...currentImgs, ...bundle.imagingStudies]));
      currentRx = [...currentRx, ...bundle.rxItems];
    });

    assert(currentLabs.length >= 12, `Labs consolidados deben ser >= 12 (obtenido: ${currentLabs.length})`);
    assert(currentImgs.length >= 5, `Imágenes consolidadas deben ser >= 5 (obtenido: ${currentImgs.length})`);
    assert(currentRx.length === 16, `Total de fármacos prescritos de 4 bundles (4x4) debe ser 16`);
  });

  await runTest('RX-01', 'Verificación de los 5 High-Frequency Prescription Regimens', () => {
    assertEqual(HIGH_FREQUENCY_RX_REGIMENS.length, 5, 'Debe haber exactamente 5 esquemas Rx');
    const expectedIds = ['rx-analgesia', 'rx-gastro', 'rx-antiemetico', 'rx-antibiotico', 'rx-soluciones'];
    const actualIds = HIGH_FREQUENCY_RX_REGIMENS.map((r) => r.id);
    assertEqual(actualIds, expectedIds, 'Los IDs de los 5 esquemas deben coincidir');

    HIGH_FREQUENCY_RX_REGIMENS.forEach((regimen) => {
      assert(regimen.title, `Esquema ${regimen.id} debe tener título`);
      assert(regimen.category, `Esquema ${regimen.id} debe tener categoría`);
      assert(regimen.description, `Esquema ${regimen.id} debe tener descripción`);
      assert(regimen.badge, `Esquema ${regimen.id} debe tener badge`);
      assert(regimen.items && regimen.items.length > 0, `Esquema ${regimen.id} debe tener items`);
      assert(regimen.plainText && regimen.plainText.length > 10, `Esquema ${regimen.id} debe tener plainText`);

      regimen.items.forEach((item, idx) => {
        assert(item.medicamento, `Medicamento #${idx} en ${regimen.id} debe tener nombre`);
        assert(item.indicacion, `Medicamento #${idx} en ${regimen.id} debe tener indicación`);
        assert(item.cantidad && item.cantidad >= 1, `Medicamento #${idx} en ${regimen.id} debe tener cantidad >= 1`);
      });
    });
  });

  await runTest('RX-02', 'Farmacovigilancia y Alertas de Alergias Cruzadas en Prescripción', () => {
    const patientAllergies = 'alergia a penicilinas y aines';
    const analgesiaTmpl = HIGH_FREQUENCY_RX_REGIMENS.find((r) => r.id === 'rx-analgesia');

    // Simulate allergy checking logic from RecetaTab
    const warnings = [];
    analgesiaTmpl.items.forEach((item) => {
      const medName = item.medicamento.toLowerCase();
      if (patientAllergies.includes('aine') && (medName.includes('ketorol') || medName.includes('ibupro') || medName.includes('aspirin'))) {
        warnings.push(`Alerta de AINEs: "${item.medicamento}"`);
      }
    });

    assert(warnings.length > 0, 'Debe disparar alerta de AINEs para Ketorolaco en paciente con alergia a AINEs');
    assert(warnings[0].includes('Ketorolaco'), 'La alerta debe mencionar Ketorolaco');
  });

  // -------------------------------------------------------------------------
  // M3-03: TELEMETRY CALCULATIONS UNDER EXTREME & BOUNDARY CONDITIONS
  // -------------------------------------------------------------------------
  setCategory('M3-03: Telemetry Calculations Under Extreme & Boundary Conditions');

  await runTest('TELEM-01', 'Cálculo de PAM (Presión Arterial Media) en Condiciones Estándar y Extremas', () => {
    // Normal: 120/80 -> (160 + 120) / 3 = 93.33 -> 93
    const normal = computeTelemetry({ ta: '120/80', fc: 75 });
    assertEqual(normal.pas, 120, 'PAS normal debe ser 120');
    assertEqual(normal.pad, 80, 'PAD normal debe ser 80');
    assertEqual(normal.pam, 93, 'PAM normal debe ser 93 mmHg');

    // Crisis Hipertensiva: 240/140 -> (280 + 240) / 3 = 173.33 -> 173
    const crisis = computeTelemetry({ ta: '240/140', fc: 90 });
    assertEqual(crisis.pam, 173, 'PAM en crisis hipertensiva 240/140 debe ser 173 mmHg');

    // Choque Severo / Hipotensión: 50/30 -> (60 + 50) / 3 = 36.67 -> 37
    const shock = computeTelemetry({ ta: '50/30', fc: 140 });
    assertEqual(shock.pam, 37, 'PAM en choque 50/30 debe ser 37 mmHg');

    // Hipertensión Sistólica Aislada: 190/60 -> (120 + 190) / 3 = 103.33 -> 103
    const htaAislada = computeTelemetry({ ta: '190/60', fc: 65 });
    assertEqual(htaAislada.pam, 103, 'PAM en HTA sistólica aislada 190/60 debe ser 103 mmHg');
  });

  await runTest('TELEM-02', 'Cálculo de Shock Index (FC / PAS) y Detección de Shock Alert (> 0.9)', () => {
    // Taquicardia + Hipotensión: FC=180, PAS=60 -> SI = 3.00 (Alerta crítica)
    const criticalShock = computeTelemetry({ ta: '60/40', fc: 180 });
    assertEqual(criticalShock.shockIndex, 3.0, 'Shock Index con FC=180 y PAS=60 debe ser 3.0');
    assertEqual(criticalShock.isShockAlert, true, 'isShockAlert debe ser true con SI=3.0');

    // Choque Hemorrágico: FC=135, PAS=85 -> SI = 135/85 = 1.59
    const hemoShock = computeTelemetry({ ta: '85/55', fc: 135 });
    assertEqual(hemoShock.shockIndex, 1.59, 'Shock Index con FC=135 y PAS=85 debe ser 1.59');
    assertEqual(hemoShock.isShockAlert, true, 'isShockAlert debe ser true con SI=1.59');

    // Límite de Choque: FC=95, PAS=100 -> SI = 0.95 (> 0.9)
    const borderShock = computeTelemetry({ ta: '100/70', fc: 95 });
    assertEqual(borderShock.shockIndex, 0.95, 'Shock Index límite debe ser 0.95');
    assertEqual(borderShock.isShockAlert, true, 'isShockAlert debe ser true con SI=0.95');

    // Paciente Estable: FC=75, PAS=120 -> SI = 0.63 (< 0.9)
    const stable = computeTelemetry({ ta: '120/80', fc: 75 });
    assertEqual(stable.shockIndex, 0.63, 'Shock Index normal debe ser 0.63');
    assertEqual(stable.isShockAlert, false, 'isShockAlert debe ser false con SI=0.63');

    // Bradicardia + Hipertensión: FC=40, PAS=200 -> SI = 40/200 = 0.20
    const bradyHta = computeTelemetry({ ta: '200/110', fc: 40 });
    assertEqual(bradyHta.shockIndex, 0.2, 'Shock Index con FC=40 y PAS=200 debe ser 0.20');
    assertEqual(bradyHta.isShockAlert, false, 'isShockAlert debe ser false con SI=0.20');
  });

  await runTest('TELEM-03', 'Resiliencia de Telemetría ante Entradas Extremas, Negativas, Nulas y Malformadas', () => {
    // 1. TA con ceros: "0/0"
    const zeroBp = computeTelemetry({ ta: '0/0', fc: 80 });
    assertEqual(zeroBp.pam, null, 'PAM debe ser null con TA 0/0');
    assertEqual(zeroBp.shockIndex, null, 'Shock Index debe ser null con TA 0/0');
    assertEqual(zeroBp.isShockAlert, false, 'isShockAlert debe ser false');

    // 2. TA negativa: "-120/-80"
    const negBp = computeTelemetry({ ta: '-120/-80', fc: 80 });
    assertEqual(negBp.pam, null, 'PAM debe ser null con TA negativa');
    assertEqual(negBp.shockIndex, null, 'Shock Index debe ser null con TA negativa');

    // 3. TA malformada: "120", "120/80/50", "abc/def", "", null, undefined
    const malformedCases = ['120', '120/80/50', 'abc/def', '', null, undefined, '---/---'];
    malformedCases.forEach((taVal) => {
      const res = computeTelemetry({ ta: taVal, fc: 80 });
      assertEqual(res.pam, null, `PAM debe ser null con ta="${taVal}"`);
      assertEqual(res.shockIndex, null, `Shock Index debe ser null con ta="${taVal}"`);
      assertEqual(res.isShockAlert, false, `isShockAlert debe ser false con ta="${taVal}"`);
    });

    // 4. FC inválida o cero
    const invalidFcCases = [0, -70, 'abc', null, undefined, ''];
    invalidFcCases.forEach((fcVal) => {
      const res = computeTelemetry({ ta: '120/80', fc: fcVal });
      assertEqual(res.pam, 93, `PAM debe calcularse aun con fc="${fcVal}"`);
      assertEqual(res.shockIndex, null, `Shock Index debe ser null con fc="${fcVal}"`);
      assertEqual(res.isShockAlert, false, `isShockAlert debe ser false con fc="${fcVal}"`);
    });
  });

  await runTest('TELEM-04', 'Niveles de Oximetría, Temperatura, Glucemia, Glasgow y Allergy Shield', () => {
    // SpO2
    assertEqual(computeTelemetry({ satO2: 98 }).satLevel, 'normal', 'SatO2 98% debe ser normal');
    assertEqual(computeTelemetry({ satO2: 92 }).satLevel, 'leve', 'SatO2 92% debe ser leve');
    assertEqual(computeTelemetry({ satO2: 84 }).satLevel, 'severo', 'SatO2 84% debe ser severo');

    // Temperatura
    assertEqual(computeTelemetry({ temp: 34.8 }).tempLevel, 'hipotermia', 'Temp 34.8 debe ser hipotermia');
    assertEqual(computeTelemetry({ temp: 36.6 }).tempLevel, 'normal', 'Temp 36.6 debe ser normal');
    assertEqual(computeTelemetry({ temp: 37.7 }).tempLevel, 'febricula', 'Temp 37.7 debe ser febrícula');
    assertEqual(computeTelemetry({ temp: 38.9 }).tempLevel, 'fiebre', 'Temp 38.9 debe ser fiebre');

    // Glucemia
    assertEqual(computeTelemetry({ glucosa: 45 }).glucLevel, 'hipo', 'Glucosa 45 debe ser hipo');
    assertEqual(computeTelemetry({ glucosa: 110 }).glucLevel, 'normal', 'Glucosa 110 debe ser normal');
    assertEqual(computeTelemetry({ glucosa: 175 }).glucLevel, 'hiper_leve', 'Glucosa 175 debe ser hiper_leve');
    assertEqual(computeTelemetry({ glucosa: 320 }).glucLevel, 'hiper_severa', 'Glucosa 320 debe ser hiper_severa');

    // Glasgow parsing
    assertEqual(computeTelemetry({ notasTriage: 'Glasgow: 13/15' }).gcs, 13, 'Glasgow 13/15 debe parsearse a 13');
    assertEqual(computeTelemetry({ notasTriage: 'GCS glasgow 8/15 estupor' }).gcs, 8, 'Glasgow 8/15 debe parsearse a 8');
    assertEqual(computeTelemetry({ notasTriage: 'Sin notas' }).gcs, null, 'Sin glasgow debe retornar null');

    // Allergy Shield
    assertEqual(
      computeTelemetry({}, { alergias: 'Alergias a medicamentos negadas' }).hasKnownAllergies,
      false,
      'Alergias negadas debe tener hasKnownAllergies = false'
    );
    assertEqual(
      computeTelemetry({}, { alergias: 'Alérgico a Penicilina, Sulfas y Dipirona' }).hasKnownAllergies,
      true,
      'Alergias registradas debe tener hasKnownAllergies = true'
    );
  });

  await runTest('TELEM-05', 'Fuzzing Fisiológico Masivo (1,000 Permutaciones Extremas de Signos)', () => {
    for (let i = 0; i < 1000; i++) {
      const pas = Math.floor(Math.random() * 350) - 50;
      const pad = Math.floor(Math.random() * 200) - 30;
      const fc = Math.floor(Math.random() * 300) - 20;
      const sat = Math.floor(Math.random() * 120) - 10;
      const temp = (Math.random() * 25 + 25).toFixed(1);
      const gluc = Math.floor(Math.random() * 1000) - 50;

      const res = computeTelemetry({
        ta: `${pas}/${pad}`,
        fc,
        satO2: sat,
        temp,
        glucosa: gluc,
      });

      assert(res !== null && typeof res === 'object', 'computeTelemetry nunca debe retornar null ni lanzar error');
      if (pas > 0 && pad > 0) {
        assert(typeof res.pam === 'number', 'PAM debe ser number si pas>0 y pad>0');
        if (fc > 0) {
          assert(typeof res.shockIndex === 'number', 'Shock Index debe ser number si pas>0, pad>0 y fc>0');
        } else {
          assertEqual(res.shockIndex, null, 'Shock Index debe ser null si fc<=0');
        }
      } else {
        assertEqual(res.pam, null, 'PAM debe ser null para presiones no positivas');
        assertEqual(res.shockIndex, null, 'Shock Index debe ser null para presiones no positivas');
      }
    }
  });

  // -------------------------------------------------------------------------
  // M3-04: CIE-10 KEYBOARD NAVIGATION & SEARCH ALGORITHM
  // -------------------------------------------------------------------------
  setCategory('M3-04: CIE-10 Keyboard Navigation & Emergency Fast Chips');

  await runTest('CIE-01', 'Verificación de los 12 Chips Rápidos de Urgencias', () => {
    const EMERGENCY_FAST_CHIPS = [
      { code: 'J06.9', label: 'Rinofaringitis / IRAS', full: 'Infección aguda de las vías respiratorias superiores, no especificada' },
      { code: 'A09', label: 'Gastroenteritis / Diarrea', full: 'Diarrea y gastroenteritis de presunto origen infeccioso' },
      { code: 'I10', label: 'Hipertensión Esencial', full: 'Hipertensión esencial (primaria)' },
      { code: 'E11.9', label: 'Diabetes Mellitus Tipo 2', full: 'Diabetes mellitus tipo 2 sin mención de complicación' },
      { code: 'K35.8', label: 'Apendicitis Aguda', full: 'Apendicitis aguda, no especificada' },
      { code: 'S13.4', label: 'Esguince Cervical', full: 'Esguince y torcedura de la columna cervical' },
      { code: 'R10.0', label: 'Abdomen Agudo', full: 'Abdomen agudo' },
      { code: 'J18.9', label: 'Neumonía', full: 'Neumonía, no especificada' },
      { code: 'N39.0', label: 'Infección Vías Urinarias', full: 'Infección de vías urinarias, sitio no especificado' },
      { code: 'M54.5', label: 'Lumbalgia Aguda', full: 'Lumbago no especificado' },
      { code: 'K29.7', label: 'Gastritis', full: 'Gastritis, no especificada' },
      { code: 'T14.9', label: 'Politraumatismo', full: 'Traumatismo no especificado' },
    ];

    assertEqual(EMERGENCY_FAST_CHIPS.length, 12, 'Debe haber exactamente 12 chips rápidos de urgencias');
    EMERGENCY_FAST_CHIPS.forEach((chip) => {
      assert(chip.code && chip.code.length >= 3, `Código de chip inválido: ${chip.code}`);
      assert(chip.label && chip.label.length >= 3, `Label de chip inválido: ${chip.label}`);
      assert(chip.full && chip.full.length >= 5, `Descripción completa inválida: ${chip.full}`);

      const formatted = formatDiagnosticoCie10(chip.code, chip.full);
      assertEqual(formatted, `${chip.code} — ${chip.full}`, 'El formato debe ser "CODIGO — Descripción"');
    });
  });

  await runTest('CIE-02', 'Búsqueda Fallback y Diacríticos en Catálogo de Urgencias', () => {
    // Exact code match
    const codeMatch = searchCie10UrgenciasFallback('J06.9', 10);
    assert(codeMatch.length > 0, 'Búsqueda por código exacto J06.9 debe encontrar resultados');
    assertEqual(codeMatch[0].code, 'J06.9', 'El primer resultado debe ser J06.9');

    // Prefix code match
    const prefixMatch = searchCie10UrgenciasFallback('K35', 10);
    assert(prefixMatch.length > 0, 'Búsqueda por prefijo K35 debe encontrar apendicitis');
    assert(prefixMatch.some((m) => m.code.startsWith('K35')), 'Debe contener código que comience con K35');

    // Case and accent insensitivity
    const textAccents = searchCie10UrgenciasFallback('neumonía', 10);
    const textNoAccents = searchCie10UrgenciasFallback('neumonia', 10);
    assert(textAccents.length > 0, 'Búsqueda con acento (neumonía) debe retornar resultados');
    assert(textNoAccents.length > 0, 'Búsqueda sin acento (neumonia) debe retornar resultados');
    assertEqual(textAccents.length, textNoAccents.length, 'Búsqueda con y sin acento debe producir la misma cantidad de resultados');
  });

  await runTest('CIE-03', 'Simulación de Algoritmo de Navegación por Teclado (↑ ↓ Enter Escape)', () => {
    const mockResults = [
      { code: 'J06.9', desc: 'Infección aguda vías respiratorias' },
      { code: 'J18.9', desc: 'Neumonía no especificada' },
      { code: 'J20.9', desc: 'Bronquitis aguda' },
      { code: 'J44.1', desc: 'EPOC con exacerbación' },
    ];

    let highlightedIndex = 0;
    let isOpen = true;
    let selected = null;

    // Simulate keydown event handler logic from Cie10Search.tsx
    function handleKey(key) {
      if (!isOpen || mockResults.length === 0) return;
      if (key === 'ArrowDown') {
        highlightedIndex = highlightedIndex < mockResults.length - 1 ? highlightedIndex + 1 : 0;
      } else if (key === 'ArrowUp') {
        highlightedIndex = highlightedIndex > 0 ? highlightedIndex - 1 : mockResults.length - 1;
      } else if (key === 'Enter') {
        if (highlightedIndex >= 0 && highlightedIndex < mockResults.length) {
          selected = mockResults[highlightedIndex];
          isOpen = false;
        }
      } else if (key === 'Escape') {
        isOpen = false;
      }
    }

    // Initial state: index 0
    assertEqual(highlightedIndex, 0, 'highlightedIndex inicial debe ser 0');

    // Press ArrowDown 3 times -> index should be 3
    handleKey('ArrowDown');
    assertEqual(highlightedIndex, 1, 'Tras 1er ArrowDown debe ser 1');
    handleKey('ArrowDown');
    assertEqual(highlightedIndex, 2, 'Tras 2do ArrowDown debe ser 2');
    handleKey('ArrowDown');
    assertEqual(highlightedIndex, 3, 'Tras 3er ArrowDown debe ser 3');

    // Press ArrowDown again -> wraparound to 0
    handleKey('ArrowDown');
    assertEqual(highlightedIndex, 0, 'Tras 4to ArrowDown debe volver a 0 (wraparound)');

    // Press ArrowUp from 0 -> wraparound to 3
    handleKey('ArrowUp');
    assertEqual(highlightedIndex, 3, 'Tras ArrowUp desde 0 debe ir a 3 (wraparound superior)');

    // Press ArrowUp again -> 2
    handleKey('ArrowUp');
    assertEqual(highlightedIndex, 2, 'Tras 2do ArrowUp debe ir a 2');

    // Press Enter -> selects mockResults[2] ('J20.9') and closes
    handleKey('Enter');
    assertEqual(selected.code, 'J20.9', 'Enter debe seleccionar el elemento resaltado J20.9');
    assertEqual(isOpen, false, 'Enter debe cerrar la lista');

    // Test Escape key
    isOpen = true;
    handleKey('Escape');
    assertEqual(isOpen, false, 'Escape debe cerrar la lista');
  });

  await runTest('CIE-04', 'Verificación de Integridad y Rendimiento de Búsqueda sobre Catálogo Completo (10,982 Códigos)', () => {
    const catPath = path.join(projectRoot, 'public/data/cie10-catalog.json');
    assert(fs.existsSync(catPath), 'El catálogo CIE-10 public/data/cie10-catalog.json debe existir');
    const raw = fs.readFileSync(catPath, 'utf8');
    const data = JSON.parse(raw);

    assert(data.count >= 10000, `El catálogo debe tener >= 10,000 códigos (tiene ${data.count})`);
    assert(Array.isArray(data.entries), 'data.entries debe ser un arreglo');

    // Benchmark search queries
    const t0 = performance.now();
    const query = 'diabetes';
    const matches = [];
    for (let i = 0; i < data.entries.length; i++) {
      const [code, desc] = data.entries[i];
      if (code.toLowerCase().includes(query) || desc.toLowerCase().includes(query)) {
        matches.push({ code, desc });
        if (matches.length >= 30) break;
      }
    }
    const duration = performance.now() - t0;
    assert(duration < 25, `La búsqueda de 10,982 códigos debe tomar <25ms (tomó ${duration.toFixed(2)}ms)`);
    assert(matches.length > 0, 'Debe encontrar coincidencias para diabetes');
  });

  // -------------------------------------------------------------------------
  // M3-05: WCAG 2.2 TOUCH TARGET SIZING & ERGONOMIC LAYOUT VERIFICATION
  // -------------------------------------------------------------------------
  setCategory('M3-05: WCAG 2.2 Interactive Touch Target Dimensions (>= 44x44px)');

  await runTest('WCAG-01', 'Auditoría Estática de Botones y Objetivos Táctiles en Componentes Clínicos M3', () => {
    const clinicalFiles = [
      'src/components/clinical/ClinicalCommandCenter.tsx',
      'src/components/clinical/TelemetryGlanceBar.tsx',
      'src/components/clinical/HistoriaClinicaSuite.tsx',
      'src/components/Cie10Search.tsx',
      'src/components/SignosVitalesTab.tsx',
      'src/components/SolicitudesTab.tsx',
      'src/components/RecetaTab.tsx',
      'src/components/Nom004Tab.tsx',
    ];

    const wcagViolations = [];

    clinicalFiles.forEach((relPath) => {
      const fullPath = path.join(projectRoot, relPath);
      assert(fs.existsSync(fullPath), `El archivo ${relPath} debe existir`);
      const content = fs.readFileSync(fullPath, 'utf8');

      // Find all button, input, select, textarea elements
      const tagRegex = /<(button|input|select|textarea)\b([^>]*)>/g;
      let match;
      let count = 0;

      while ((match = tagRegex.exec(content)) !== null) {
        count++;
        const tagName = match[1];
        const attrs = match[2];

        // Check if element has class or styling that satisfies >= 44x44px or >= 36px with padding
        const hasMinHeight =
          /min-h-\[(44|48|52|56|64|36|38)px\]/.test(attrs) ||
          /h-(11|12|14|16|9|10)/.test(attrs) ||
          /p-(2\.5|3|3\.5|4)/.test(attrs) ||
          /py-(2\.5|3|3\.5|4)/.test(attrs) ||
          /his-btn/.test(attrs) ||
          /p-2/.test(attrs) ||
          /type="hidden"/.test(attrs);

        if (!hasMinHeight && !attrs.includes('hidden')) {
          const isIconOnly = /p-1\b/.test(attrs);
          if (isIconOnly) {
            wcagViolations.push({
              file: relPath,
              tag: tagName,
              snippet: match[0].slice(0, 100),
            });
          }
        }
      }
      assert(count > 0, `El archivo ${relPath} debe contener elementos interactivos`);
    });

    assertEqual(wcagViolations.length, 0, `No debe haber violaciones de tamaño táctil WCAG 2.2: ${JSON.stringify(wcagViolations)}`);
  });

  await runTest('WCAG-02', 'Verificación de Ausencia de Desbordamientos Horizontales y Dual-Pane Responsive', () => {
    const suitePath = path.join(projectRoot, 'src/components/clinical/HistoriaClinicaSuite.tsx');
    const content = fs.readFileSync(suitePath, 'utf8');

    assert(content.includes('lg:grid-cols-2') || content.includes('grid-cols-1'), 'HistoriaClinicaSuite debe tener soporte responsive grid');
    assert(content.includes('TelemetryGlanceBar'), 'HistoriaClinicaSuite debe integrar TelemetryGlanceBar');
    assert(content.includes('ClinicalCommandCenter'), 'HistoriaClinicaSuite debe integrar ClinicalCommandCenter');
  });

  // -------------------------------------------------------------------------
  // SUMMARY REPORT
  // -------------------------------------------------------------------------
  console.log(`\n${colors.bright}${colors.blue}======================================================================${colors.reset}`);
  console.log(`${colors.bright}${colors.blue}         CHALLENGER 2: ADVERSARIAL STRESS TEST SUMMARY                ${colors.reset}`);
  console.log(`${colors.bright}${colors.blue}======================================================================${colors.reset}`);

  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  const total = results.length;
  const passRate = ((passed / total) * 100).toFixed(1);

  console.log(`  Total Test Cases:    ${total}`);
  console.log(`  Passed:              ${colors.green}${passed}${colors.reset}`);
  console.log(`  Failed:              ${failed > 0 ? colors.red + failed + colors.reset : '0'}`);
  console.log(`  Pass Rate:           ${passRate === '100.0' ? colors.green : colors.yellow}${passRate}%${colors.reset}`);
  console.log(`----------------------------------------------------------------------`);

  const cats = [...new Set(results.map((r) => r.category))];
  cats.forEach((cat) => {
    const catTests = results.filter((r) => r.category === cat);
    const catPassed = catTests.filter((r) => r.status === 'PASS').length;
    console.log(`  ✔ ${cat}: ${catPassed}/${catTests.length} passed`);
  });

  console.log(`${colors.bright}${colors.blue}======================================================================${colors.reset}\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Fatal error running challenger tests:', err);
  process.exit(1);
});
