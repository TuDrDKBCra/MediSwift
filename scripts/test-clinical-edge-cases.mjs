/**
 * MEDISWIFT HOSPITAL / ACHE-SWIFT — Clinical Data Integrity & Adversarial Edge Case Verifier
 * Challenger 2 Verification Harness for Extreme Clinical Values, Complex Obstetric/Pediatric Schemas,
 * Strict Firestore Serialization (Zero Undefineds), and Multi-Note Evolution Timeline Integrity.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import {
  splitFullName,
  assembleFullName,
  acheSwiftToNom004,
  acheSwiftToMediSwiftPatient,
  mediSwiftToAcheSwiftFormData,
  normalizeReceta,
} from '../src/utils/acheSwiftAdapter.ts';
import {
  stripUndefined,
} from '../src/utils/firestore.ts';
import {
  makeClinicalEvent,
  appendClinicalEvent,
  hasHistoriaClinicaInicial,
  groupEventsByDay,
} from '../src/utils/clinicalEvents.ts';
import {
  SomatometryEngine,
} from '../src/services/clinicalEngine/somatometry.ts';
import {
  Nom004AuditEngine,
} from '../src/services/clinicalEngine/nom004Audit.ts';
import {
  compileNotaMedicaText,
  emptyNotaNom004,
} from '../src/types/nom004.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
  if (actual !== expected) {
    throw new Error(
      `Assertion Failed: ${message}\n  Expected: ${JSON.stringify(expected)}\n  Actual:   ${JSON.stringify(actual)}`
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

async function runAdversarialTest(id, name, fn) {
  const t0 = performance.now();
  try {
    await fn();
    const duration = performance.now() - t0;
    results.push({ id, name, category: currentCategory, passed: true, duration });
    console.log(`  ${colors.green}✔ PASS${colors.reset} [${id}] ${name} ${colors.dim}(${duration.toFixed(2)}ms)${colors.reset}`);
  } catch (err) {
    const duration = performance.now() - t0;
    results.push({ id, name, category: currentCategory, passed: false, duration, error: err.message, stack: err.stack });
    console.error(`  ${colors.red}✖ FAIL${colors.reset} [${id}] ${name} ${colors.dim}(${duration.toFixed(2)}ms)${colors.reset}`);
    console.error(`    ${colors.red}${err.message}${colors.reset}`);
  }
}

async function runClinicalIntegrityVerificationSuite() {
  console.log('\n' + '='.repeat(80));
  console.log('  CHALLENGER 2: ADVERSARIAL CLINICAL DATA INTEGRITY & EDGE CASE VERIFIER');
  console.log('  Testing Extreme Clinical Ranges, Complex AGO/Pediatrics, Zero Undefineds & Timeline');
  console.log('='.repeat(80));

  // =========================================================================
  // CATEGORY 1: Extreme & Unusual Vital Signs
  // =========================================================================
  setCategory('CAT-01: Signos Vitales Extremos y Crisis Fisiológicas');

  await runAdversarialTest('CHAL-VS01', 'Crisis Hipertensiva Grado 3 (TA 240/140, SatO2 65%, FC 210, Glucosa 550)', () => {
    const extremeData = {
      folio: 'MC-CRISIS-01',
      nombre: 'Donaciano Estrada Méndez',
      edad: 68,
      genero: 'Masculino',
      pa: '240/140',
      fc: '210',
      fr: '42',
      temp: '40.8',
      sato2: '65',
      glucosa: '550',
      peso: '142.5',
      talla: '168',
      motivo: 'Emergencia hipertensiva con edema agudo pulmonar',
      diagnostico: 'Crisis hipertensiva tipo emergencia con falla ventricular',
      cie10: 'I11.0',
    };

    const patient = acheSwiftToMediSwiftPatient(extremeData);

    assertEqual(patient.signosVitales?.ta, '240/140', 'TA extrema preservada');
    assertEqual(patient.signosVitales?.satO2, '65', 'SatO2 65% hipoxia severa preservada');
    assertEqual(patient.signosVitales?.fc, '210', 'FC 210 taquicardia supraventricular preservada');
    assertEqual(patient.signosVitales?.glucosa, '550', 'Glucosa 550 hiperosmolar preservada');
    assertEqual(patient.historiaClinicaNom004?.somatometria?.peso, '142.5', 'Peso 142.5kg preservado');

    // Round-trip check
    const backToAs = mediSwiftToAcheSwiftFormData(patient);
    assertEqual(backToAs.pa, '240/140', 'PA roundtrip');
    assertEqual(backToAs.sato2, '65', 'SatO2 roundtrip');
    assertEqual(backToAs.glucosa, '550', 'Glucosa roundtrip');
  });

  await runAdversarialTest('CHAL-VS02', 'Choque Profundo / Hipotermia Extrema (TA 50/30, Temp 31.2 °C, FC 32, Glucosa 24)', () => {
    const shockData = {
      folio: 'MC-SHOCK-01',
      nombre: 'Ignacio Fuentes Solís',
      edad: 75,
      genero: 'Hombre',
      sv_ta: '50/30',
      sv_fc: '32',
      sv_fr: '6',
      sv_temp: '31.2',
      sv_sato2: '70',
      sv_glucosa: '24',
      motivo: 'Estado de choque distributivo e hipotermia accidental',
      diagnostico: 'Choque séptico / Hipotermia severa',
      cie10: 'R57.2',
    };

    const patient = acheSwiftToMediSwiftPatient(shockData);
    assertEqual(patient.signosVitales?.ta, '50/30', 'TA 50/30');
    assertEqual(patient.signosVitales?.fc, '32', 'FC 32');
    assertEqual(patient.signosVitales?.temp, '31.2', 'Temp 31.2');
    assertEqual(patient.signosVitales?.glucosa, '24', 'Glucosa 24');

    const backToAs = mediSwiftToAcheSwiftFormData(patient);
    assertEqual(backToAs.sv_ta, '50/30', 'sv_ta roundtrip');
    assertEqual(backToAs.sv_temp, '31.2', 'sv_temp roundtrip');
  });

  await runAdversarialTest('CHAL-VS03', 'Signos Vitales Completamente Ausentes o Vacíos (Missing Vitals Resiliency)', () => {
    const missingVitalsData = {
      folio: 'MC-NO-VITALS-01',
      nombre: 'Silvia Nohemy Juárez',
      edad: 24,
      genero: 'Femenino',
      motivo: 'Consulta dermatológica de control',
      diagnostico: 'Dermatitis atópica',
      cie10: 'L20.9',
    };

    const patient = acheSwiftToMediSwiftPatient(missingVitalsData);
    assert(patient.signosVitales !== undefined, 'Objeto signosVitales siempre inicializado');
    assertEqual(patient.signosVitales?.ta, '', 'TA vacía como string');
    assertEqual(patient.signosVitales?.fc, '', 'FC vacía como string');
    assertEqual(patient.signosVitales?.satO2, '', 'satO2 vacía como string');

    const backToAs = mediSwiftToAcheSwiftFormData(patient);
    assert(!findUndefinedKeys(backToAs).length, 'No undefineds en formData');
  });

  // =========================================================================
  // CATEGORY 2: Complex Obstetric Formulas (AGO)
  // =========================================================================
  setCategory('CAT-02: Fórmulas Obstétricas Complejas y Antecedentes Gineco-Obstétricos');

  await runAdversarialTest('CHAL-AGO01', 'Gran Multigesta: G:7 P:3 C:2 A:1 Ect:1 con MPF y Menopausia Tardía', () => {
    const agoComplexData = {
      folio: 'MC-AGO-COMPLEX-01',
      nombre: 'María de los Ángeles Ramírez Saldaña',
      edad: 46,
      genero: 'Mujer',
      go_menarca: '11',
      go_ciclos: '30x5 regular',
      go_fum: '2026-06-12',
      go_ivsa: '16',
      go_g: '7',
      go_p: '3',
      go_c: '2',
      go_a: '1',
      go_ect: '1',
      go_parejas: '2',
      go_mac: 'Salpingoclasia bilateral (OTB 2018)',
      go_meno: 'En transición climatérica',
      go_pap: 'DOCP clase I 2025 sin atipias',
      motivo: 'Revisión ginecológica periódica y mastografía',
      diagnostico: 'Supervisión de embarazo de alto riesgo / climatérico',
      cie10: 'Z35.8',
    };

    const nom = acheSwiftToNom004(agoComplexData);
    assert(nom.antecedentesGinecoObstetricos.includes('G:7 P:3 C:2 A:1 Ect:1'), 'Fórmula obstétrica compleja con ectópico');
    assert(nom.antecedentesGinecoObstetricos.includes('Menarca: 11'), 'Menarca');
    assert(nom.antecedentesGinecoObstetricos.includes('Salpingoclasia bilateral'), 'MPF');
    assert(nom.antecedentesGinecoObstetricos.includes('En transición climatérica'), 'Menopausia');

    const patient = acheSwiftToMediSwiftPatient(agoComplexData);
    assertEqual(patient.historiaClinicaNom004?.antecedentesGinecoObstetricos, nom.antecedentesGinecoObstetricos, 'Preservado en Patient');

    const backToAs = mediSwiftToAcheSwiftFormData(patient);
    assertEqual(backToAs.antecedentesGinecoObstetricos, nom.antecedentesGinecoObstetricos, 'Preservado en AcheSwiftFormData');
  });

  await runAdversarialTest('CHAL-AGO02', 'Primigesta Joven con Cero Paridad (G:1 P:0 C:0 A:0 Ect:0)', () => {
    const primiData = {
      folio: 'MC-PRIMI-01',
      nombre: 'Valeria Nicole Pineda',
      edad: 19,
      genero: 'F',
      go_menarca: '13',
      go_fum: '2026-07-01',
      go_g: '1',
      go_p: '0',
      go_c: '0',
      go_a: '0',
      motivo: 'Control prenatal inicial',
      cie10: 'Z34.0',
    };

    const nom = acheSwiftToNom004(primiData);
    assert(nom.antecedentesGinecoObstetricos.includes('G:1 P:0 C:0 A:0'), 'Fórmula G:1 P:0 C:0 A:0 correcta');
  });

  // =========================================================================
  // CATEGORY 3: Pediatric & Neonatal Somatometry, Apgar & Silverman
  // =========================================================================
  setCategory('CAT-03: Somatometría Pediátrica, APGAR y Escala de Silverman-Andersen');

  await runAdversarialTest('CHAL-PED01', 'Recién Nacido Prematuro Extremo (SDG 26.4, APGAR 3/7, Silverman 6, Peso 820g)', () => {
    const preemieData = {
      folio: 'MC-PREEMIE-01',
      nombre: 'Hijo de Andrea Treviño (RN Prematuro)',
      edad: 0,
      genero: 'M',
      tipoModalidad: 'rn',
      tutor_nombre: 'Andrea Treviño González',
      tutor_parentesco: 'Madre',
      tutor_tel: '+52 81 8300 9988',
      semanas_gestacion: '26.4',
      tipo_parto: 'Cesárea urgente por desprendimiento prematuro de placenta',
      apgar_1: 3,
      apgar_5: 7,
      silverman: 6,
      peso_nacer: 820,
      talla_nacer: 33,
      perimetro_cefalico: '23.5',
      complicaciones_perinatales: 'Síndrome de dificultad respiratoria del prematuro (SDR), requerimiento de surfactante exógeno',
      motivo: 'Atención de parto prematuro extremo en UCIN',
      diagnostico: 'Recién nacido extremadamente prematuro con membrana hialina',
      cie10: 'P07.2',
    };

    const nom = acheSwiftToNom004(preemieData);
    assertEqual(nom.tipoModalidad, 'rn', 'Modalidad Recién Nacido');
    assert(nom.pediatrico !== undefined, 'Estructura pediátrico presente');
    assertEqual(nom.pediatrico?.apgar, '3/7', 'APGAR combinado 3/7');
    assertEqual(nom.pediatrico?.silverman, '6', 'Silverman 6 (dificultad respiratoria severa)');
    assertEqual(nom.pediatrico?.pesoNacer, '820', 'Peso al nacer 820g');
    assertEqual(nom.pediatrico?.tallaNacer, '33', 'Talla al nacer 33cm');
    assertEqual(nom.pediatrico?.semanasGestacion, '26.4', 'Semanas gestación 26.4');
    assertEqual(nom.somatometria?.perimetroCefalico, '23.5', 'Perímetro cefálico 23.5 cm');

    const patient = acheSwiftToMediSwiftPatient(preemieData);
    assertEqual(patient.historiaClinicaNom004?.pediatrico?.silverman, '6', 'Silverman en Patient');

    const backToAs = mediSwiftToAcheSwiftFormData(patient);
    assertEqual(backToAs.silverman, '6', 'Silverman en AcheSwiftFormData');
    assertEqual(backToAs.apgar, '3/7', 'Apgar en AcheSwiftFormData');
  });

  await runAdversarialTest('CHAL-PED02', 'Lactante Mayor: Vacunación Completa, Desarrollo Psicomotor y Somatometría', () => {
    const lactanteData = {
      folio: 'MC-LACT-01',
      nombre: 'Mateo Sebastián Morales Cano',
      edad: 1,
      genero: 'Masculino',
      tipoModalidad: 'pediatrico',
      tutorNombre: 'Claudia Cano Garza',
      tutorParentesco: 'Madre',
      peso: '10.2',
      talla: '76',
      perimetroCefalico: '46.5',
      ped_alimentacion: 'Seno materno complementado con ablactación adecuada',
      ped_vacunacion: 'Esquema nacional completo para 12 meses (BCG, HepB, Hexavalente, Rotavirus, Neumococo, SRP)',
      desarrollo_psicomotor: 'Camina con apoyo, pinza fina presente, dice bisílabos intencionados (mamá, papá)',
      motivo: 'Control de niño sano de 1 año',
      diagnostico: 'Supervisión de salud del niño sano',
      cie10: 'Z00.1',
    };

    const nom = acheSwiftToNom004(lactanteData);
    assertEqual(nom.tipoModalidad, 'pediatrico', 'Modalidad Pediátrico');
    assert(nom.pediatrico?.vacunacion.includes('Esquema nacional completo'), 'Vacunación');
    assert(nom.pediatrico?.desarrolloPsicomotor.includes('Camina con apoyo'), 'Desarrollo psicomotor');
    assertEqual(nom.somatometria?.perimetroCefalico, '46.5', 'Perímetro cefálico 46.5');

    const patient = acheSwiftToMediSwiftPatient(lactanteData);
    const backToAs = mediSwiftToAcheSwiftFormData(patient);
    assertEqual(backToAs.vacunacion, nom.pediatrico?.vacunacion, 'Vacunación roundtrip');
    assertEqual(backToAs.desarrolloPsicomotor, nom.pediatrico?.desarrolloPsicomotor, 'Desarrollo psicomotor roundtrip');
  });

  // =========================================================================
  // CATEGORY 4: Multi-drug Prescriptions with Special Characters & Unicode
  // =========================================================================
  setCategory('CAT-04: Recetas Complejas, Caracteres Especiales y Formateo Farmacológico');

  await runAdversarialTest('CHAL-RX01', 'Receta Multi-Fármaco con Caracteres Especiales (µg, ®, quotes, newlines, fórmulas)', () => {
    const complexPrescription = [
      {
        medicamento: 'Levotiroxina Sódica (Eutirox®) 100 µg tabletas',
        indicacion: 'Tomar 1 tableta (100 µg) en ayuno estricto con 200mL de agua pura, 30 min antes del desayuno.',
        cantidad: 1,
        medId: 'med-levo-100',
      },
      {
        medicamento: 'Solución Glucosada 5% + KCl 20 mEq/L (Fórmula "Pediátrica Especial")',
        indicacion: 'Infusión IV continua a razón de 45 mL/hr ± 5 mL/hr por bomba de infusión.',
        cantidad: 3,
        medId: 'med-sg-kcl',
      },
      {
        medicamento: 'Ceftriaxona Disódica / Sulbactam 1g / 500mg IV',
        indicacion: 'Aplicar 1.5g IV cada 12 horas diluido en 100mL de SF 0.9% para pasar en 30 minutos.\nNota: Vigilar sitio de punción por posible flebitis.',
        cantidad: 6,
      },
      {
        medicamento: 'Salbutamol Suspensión en Aerosol 100 mcg/dosis',
        indicacion: 'Realizar 2 disparos (200 mcg) cada 6-8 hrs vía inhalatoria con aerocámara espaciadora.',
        cantidad: 1,
      },
      {
        medicamento: 'Ketorolaco Trometamina / Trometamol 30mg/mL solución inyectable',
        indicacion: '1 ampolleta IM o IV lenta cada 8 horas por máximo 48 horas en caso de dolor EVA > 6/10.',
        cantidad: 2,
      },
    ];

    const normalized = normalizeReceta(complexPrescription);
    assert(Array.isArray(normalized), 'Normalizado como array');
    assertEqual(normalized.length, 5, '5 medicamentos preservados');
    assert(normalized[0].medicamento.includes('100 µg'), 'Símbolo micro');
    assert(normalized[0].medicamento.includes('Eutirox®'), 'Símbolo registrado');
    assert(normalized[1].medicamento.includes('"Pediátrica Especial"'), 'Comillas dobles en nombre');
    assert(normalized[2].indicacion.includes('\n'), 'Salto de línea preservado en indicaciones');

    const patient = acheSwiftToMediSwiftPatient({
      folio: 'MC-RX-MULTI-01',
      nombre: 'Guillermo Peña & Cía.',
      receta: complexPrescription,
    });

    assertEqual(patient.receta?.length, 5, '5 fármacos en MediSwift Patient');

    const backToAs = mediSwiftToAcheSwiftFormData(patient);
    assert(Array.isArray(backToAs.receta), 'Receta en AcheSwiftFormData');
    assertEqual(backToAs.receta.length, 5, '5 fármacos devueltos');
    assertEqual(backToAs.receta[0].medicamento, complexPrescription[0].medicamento, 'Medicamento 1 intacto');
    assertEqual(backToAs.receta[2].indicacion, complexPrescription[2].indicacion, 'Indicación con newline intacta');
  });

  await runAdversarialTest('CHAL-RX02', 'Receta entregada como texto plano multilinea o array mixto de strings y objetos', () => {
    const mixedRx = [
      'Paracetamol 500mg VO c/8h',
      { med: 'Ibuprofeno 400mg', ind: '1 tableta con alimentos c/8h si hay dolor' },
      'Omeprazol 20mg en ayunas',
    ];

    const normalized = normalizeReceta(mixedRx);
    assert(Array.isArray(normalized), 'Arreglo mixto normalizado');
    assertEqual(normalized.length, 3, '3 medicamentos');
    assertEqual(normalized[0].medicamento, 'Paracetamol 500mg VO c/8h', 'String convertido a RecetaItem');
    assertEqual(normalized[1].medicamento, 'Ibuprofeno 400mg', 'Objeto convertido a RecetaItem');
    assertEqual(normalized[2].medicamento, 'Omeprazol 20mg en ayunas', 'String convertido a RecetaItem');
  });

  // =========================================================================
  // CATEGORY 5: Strict Undefined Stripping & Serialization Safety
  // =========================================================================
  setCategory('CAT-05: Eliminación Estricta de Undefineds y Serialización Firestore');

  await runAdversarialTest('CHAL-UND01', 'Verificación de Cero Undefineds en todo el árbol de AcheSwiftFormData', () => {
    const rawPatient = {
      id: 'MC-UNDEF-TEST-01',
      nombre: 'Prueba Libre de Undefined',
      edad: 30,
      sexo: 'M',
      signosVitales: { ta: '120/80', fc: '75', satO2: undefined },
      historiaClinicaNom004: {
        ...emptyNotaNom004(),
        motivoConsulta: 'Chequeo rutinario',
        pediatrico: undefined,
        antecedentesGinecoObstetricos: undefined,
      },
    };

    const asFormData = mediSwiftToAcheSwiftFormData(rawPatient);
    const undefinedKeys = findUndefinedKeys(asFormData);

    assertEqual(undefinedKeys.length, 0, `Cero campos undefined en AcheSwiftFormData (Encontrados: ${undefinedKeys.join(', ')})`);

    // Ensure JSON.stringify produces valid Firestore payload without losing valid strings
    const jsonStr = JSON.stringify(asFormData);
    const parsed = JSON.parse(jsonStr);
    assertEqual(parsed.nombre, 'Prueba Libre de Undefined', 'JSON parseable intacto');
    assertEqual(parsed.pa, '120/80', 'PA intacto');
  });

  await runAdversarialTest('CHAL-UND02', 'StripUndefined Recursivo con Arrays y Objetos Anidados Profundos', () => {
    const deepObject = {
      a: 1,
      b: undefined,
      c: [
        { c1: 'ok', c2: undefined },
        undefined,
        { c3: [undefined, { c4: 'nestedOk', c5: undefined }] }
      ],
      d: {
        d1: {
          d2: {
            d3: undefined,
            d4: 'deepValue',
          }
        }
      }
    };

    const cleaned = stripUndefined(deepObject);
    const undefs = findUndefinedKeys(cleaned);
    assertEqual(undefs.length, 0, 'Cero undefineds en estructuras recursivas profundas');
    assertEqual(cleaned.d.d1.d2.d4, 'deepValue', 'Valores válidos no se alteran');
    assertEqual(cleaned.c[0].c1, 'ok', 'Valores de array preservados');
  });

  // =========================================================================
  // CATEGORY 6: Round-Trip Lossless Transformation & NOM-004 Integrity
  // =========================================================================
  setCategory('CAT-06: Round-Trip sin Pérdida de Datos (Ache-Swift ↔ MediSwift ↔ NOM-004)');

  await runAdversarialTest('CHAL-RT01', 'Ida y Vuelta de Expediente Clínico Completo con 100% de Campos NOM-004', () => {
    const fullSourceData = {
      folio: 'MC-FULL-ROUNDTRIP-01',
      nombres: 'José Fernando',
      apellido_paterno: 'García',
      apellido_materno: 'de la Garza',
      edad: 42,
      genero: 'Masculino',
      fnac: '1984-03-22',
      expediente: 'GNP Seguros',
      aseguradora: 'GNP Seguros',
      n_poliza: 'GNP-883311-A',
      n_siniestro: 'SIN-GNP-9900',
      pa: '128/82',
      fc: '74',
      fr: '16',
      temp: '36.6',
      sato2: '98',
      glucosa: '94',
      peso: '77.0',
      talla: '174',
      cintura: '86',
      perimetroCefalico: '56.5',
      motivo: 'Evaluación integral por cuadro gastrointestinal recurrente',
      padecimiento: 'Paciente masculino de 42 años con dolor epigástrico urente de 3 semanas...',
      ahf_dm: 'Madre',
      ahf_hta: 'Padre',
      ahf_ca: 'Tío paterno (Ca gástrico)',
      apnp_tabaco: 'Ex-fumador (suspendió hace 4 años)',
      apnp_alcohol: 'Ocasional 1 copa/mes',
      apnp_vivienda: 'Casa propia urbana con todos los servicios',
      app_cirugias: 'Apendicectomía laparoscópica en 2015',
      app_dm: 'Negada',
      app_hta: 'Negada',
      app_alergias: 'Sulfas',
      alergias_lista: 'Sulfonamidas (rash cutáneo)',
      habitus: 'Constitución normolínea, orientado, bien hidratado',
      ef_piel: 'Turgente, normotérmica, sin lesiones activas',
      ef_abd: 'Abdomen blando, dolor leve en epigastrio a la palpación media, ruidos hidroaéreos normales',
      estudios: 'Endoscopia digestiva alta (2026-08-10): Gastritis antral erosiva moderada. Test de ureasa positivo.',
      diagnostico: 'Gastritis crónica antral por Helicobacter pylori',
      cie10: 'K29.5',
      pronostico: 'Excelente tras erradicación bacteriana',
      plan_tratamiento: 'Esquema cuádruple: Esomeprazol 40mg c/12h + Subcitrato de Bismuto 120mg c/6h + Metronidazol 500mg c/8h + Tetraciclina 500mg c/6h por 14 días.',
      receta: [
        { medicamento: 'Esomeprazol 40mg cápsulas', indicacion: '1 cápsula en ayunas y 1 cápsula antes de cenar por 14 días', cantidad: 2 },
        { medicamento: 'Metronidazol 500mg tabletas', indicacion: '1 tableta cada 8 horas con alimentos por 14 días', cantidad: 3 },
      ],
    };

    // Step 1: Ache-Swift -> MediSwift Patient
    const patient = acheSwiftToMediSwiftPatient(fullSourceData);

    // Step 2: MediSwift Patient -> AcheSwiftFormData
    const exportedAs = mediSwiftToAcheSwiftFormData(patient);

    // Step 3: AcheSwiftFormData -> NotaMedicaNom004
    const nom004 = acheSwiftToNom004(exportedAs);

    // Field-by-field verification
    assertEqual(exportedAs.folio, fullSourceData.folio, 'Folio');
    assertEqual(exportedAs.nombre, 'García de la Garza José Fernando', 'Nombre ensamblado');
    assertEqual(exportedAs.pa, fullSourceData.pa, 'PA');
    assertEqual(exportedAs.fc, fullSourceData.fc, 'FC');
    assertEqual(exportedAs.cie10, fullSourceData.cie10, 'CIE-10');
    assertEqual(exportedAs.diagnostico, fullSourceData.diagnostico, 'Diagnóstico');
    assertEqual(exportedAs.peso, fullSourceData.peso, 'Peso');
    assertEqual(exportedAs.talla, fullSourceData.talla, 'Talla');
    assertEqual(exportedAs.cintura, fullSourceData.cintura, 'Cintura');
    assertEqual(exportedAs.perimetroCefalico, fullSourceData.perimetroCefalico, 'Perímetro Cefálico');

    // NOM-004 verification
    assertEqual(nom004.codigoCie10, fullSourceData.cie10, 'NOM-004 CIE-10');
    assertEqual(nom004.diagnostico, fullSourceData.diagnostico, 'NOM-004 Diagnóstico');
    assertEqual(nom004.alergias, fullSourceData.alergias_lista, 'NOM-004 Alergias');
    assert(nom004.antecedentesHeredofamiliares.includes('DM: Madre'), 'NOM-004 AHF DM');
    assert(nom004.antecedentesHeredofamiliares.includes('Cáncer: Tío paterno'), 'NOM-004 AHF Cáncer');
    assert(nom004.antecedentesPersonalesPatologicos.includes('Cirugías: Apendicectomía'), 'NOM-004 APP Cirugías');
  });

  // =========================================================================
  // CATEGORY 7: Consecutive Multi-Note Evolution & Timeline Integrity
  // =========================================================================
  setCategory('CAT-07: Trazabilidad de Notas Consecutivas de Evolución y Preservación de HC Inicial');

  await runAdversarialTest('CHAL-EVO01', 'Preservación de HC Inicial a través de 4 Notas de Evolución Consecutivas', () => {
    // Admission patient with complete initial Historia Clínica
    const initialPatient = {
      id: 'MC-EVO-MULTI-01',
      nombre: 'Beatriz Eugenia Salgado',
      edad: 55,
      sexo: 'F',
      fechaIngreso: '2026-08-20',
      estado: 'Hospitalizado',
      aseguradora: 'AXA Seguros',
      historiaClinicaCompleta: true,
      historiaClinicaNom004: {
        ...emptyNotaNom004(),
        motivoConsulta: 'Dolor abdominal agudo y fiebre de 39°C',
        padecimientoActual: 'Inicia con cuadro compatible con colecistitis litiásica aguda...',
        antecedentesPersonalesPatologicos: 'Diabetes mellitus tipo 2 controlada con Metformina',
        diagnostico: 'Colecistitis aguda litiásica Grado II',
        codigoCie10: 'K80.0',
        tratamientoPlan: 'Colecistectomía laparoscópica de urgencia + Cefoxitina 1g IV c/8h.',
      },
      signosVitales: { ta: '135/85', fc: '92', temp: '38.8', satO2: '96', glucosa: '140' },
      eventosClinicos: [
        makeClinicalEvent({
          type: 'historia_clinica',
          title: 'Historia Clínica y Nota de Ingreso a Urgencias',
          body: 'Paciente ingresa por urgencias con cuadro de colecistitis aguda...',
          createdBy: 'Dr. Alejandro Peña (Urgencias)',
        }),
      ],
    };

    assert(hasHistoriaClinicaInicial(initialPatient), 'HC Inicial verificada presente');
    assertEqual(initialPatient.eventosClinicos.length, 1, '1 evento inicial');

    // Note 1: Nota de Evolución Postquirúrgica (Día 1)
    const evo1 = {
      folio: 'MC-EVO-MULTI-01',
      _doc_tipo: 'nota_evolucion',
      ne_titulo: 'Nota de Evolución Postquirúrgica Inmediata (Día 1)',
      ne_resumen: 'Paciente en sala de recuperación post colecistectomía laparoscópica sin incidentes. Sin sangrado activo.',
      medico_nombre: 'Dr. Carlos Villagómez (Cirugía General)',
      pa: '120/75',
      fc: '78',
      temp: '36.8',
    };
    const pAfterEvo1 = acheSwiftToMediSwiftPatient(evo1, initialPatient);

    assertEqual(pAfterEvo1.eventosClinicos?.length, 2, '2 eventos tras Evo 1');
    assertEqual(pAfterEvo1.historiaClinicaNom004?.motivoConsulta, 'Dolor abdominal agudo y fiebre de 39°C', 'HC inicial motivo intacto tras Evo 1');
    assertEqual(pAfterEvo1.historiaClinicaNom004?.codigoCie10, 'K80.0', 'CIE-10 inicial intacto tras Evo 1');
    assertEqual(pAfterEvo1.signosVitales?.ta, '120/75', 'TA actualizada a Evo 1');

    // Note 2: Nota de Evolución Día 2
    const evo2 = {
      folio: 'MC-EVO-MULTI-01',
      _doc_tipo: 'nota_evolucion',
      ne_titulo: 'Nota de Evolución — Día 2 de Hospitalización',
      ne_resumen: 'Tolerando vía oral a líquidos claros. Heridas quirúrgicas limpias sin datos de infección. Canaliza gases.',
      medico_nombre: 'Dra. Daniela Ramos (Piso 3)',
      pa: '118/72',
      fc: '72',
      temp: '36.5',
    };
    const pAfterEvo2 = acheSwiftToMediSwiftPatient(evo2, pAfterEvo1);

    assertEqual(pAfterEvo2.eventosClinicos?.length, 3, '3 eventos tras Evo 2');
    assertEqual(pAfterEvo2.historiaClinicaNom004?.motivoConsulta, 'Dolor abdominal agudo y fiebre de 39°C', 'HC inicial motivo intacto tras Evo 2');
    assertEqual(pAfterEvo2.signosVitales?.ta, '118/72', 'TA actualizada a Evo 2');

    // Note 3: Nota de Interconsulta Nutrición
    const evo3 = {
      folio: 'MC-EVO-MULTI-01',
      _doc_tipo: 'nota_evolucion',
      ne_titulo: 'Nota de Interconsulta — Nutrición Clínica',
      ne_resumen: 'Se indica plan dietético hipograso con progresión a dieta blanda baja en colecistoquinéticos.',
      medico_nombre: 'Lic. Mariana Cruz (Nutrición)',
      pa: '118/72',
    };
    const pAfterEvo3 = acheSwiftToMediSwiftPatient(evo3, pAfterEvo2);

    assertEqual(pAfterEvo3.eventosClinicos?.length, 4, '4 eventos tras Interconsulta');
    assertEqual(pAfterEvo3.historiaClinicaNom004?.diagnostico, 'Colecistitis aguda litiásica Grado II', 'Diagnóstico inicial intacto');

    // Note 4: Nota de Alta Médica
    const evo4 = {
      folio: 'MC-EVO-MULTI-01',
      _doc_tipo: 'nota_evolucion',
      ne_titulo: 'Nota de Egreso Hospitalario / Alta por Mejoría',
      ne_resumen: 'Paciente afebril, tolerando dieta sólida, heridas en proceso de cicatrización adecuada. Se otorga alta médica.',
      medico_nombre: 'Dr. Carlos Villagómez',
      pa: '120/80',
    };
    const pAfterEvo4 = acheSwiftToMediSwiftPatient(evo4, pAfterEvo3);

    assertEqual(pAfterEvo4.eventosClinicos?.length, 5, '5 eventos en total en la línea de tiempo');
    assertEqual(pAfterEvo4.historiaClinicaNom004?.motivoConsulta, 'Dolor abdominal agudo y fiebre de 39°C', 'HC inicial motivo 100% inalterado');
    assertEqual(pAfterEvo4.historiaClinicaNom004?.codigoCie10, 'K80.0', 'CIE-10 inicial 100% inalterado');
    assert(pAfterEvo4.historiaClinicaCompleta, 'Flag historiaClinicaCompleta preservada');
  });

  // =========================================================================
  // CATEGORY 8: Randomized Fuzzing Stress Test (1,000 Iterations)
  // =========================================================================
  setCategory('CAT-08: Fuzzing Adversario Masivo (1,000 Payloads Aleatorios)');

  await runAdversarialTest('CHAL-FUZZ01', '1,000 mutaciones aleatorias de payloads clínicos sin excepciones ni cuelgues', () => {
    const bloodPressures = ['120/80', '240/140', '50/30', '0/0', '', '999/999', '110/70 mmHg', 'N/A', null, undefined];
    const heartRates = ['80', '220', '25', '0', '', '140 bpm', null, undefined];
    const temperatures = ['36.5', '42.5', '30.0', '0', '37 °C', '', null, undefined];
    const weights = ['70', '0.45', '350', '-10', '70 kg', '', null, undefined];
    const heights = ['170', '28', '240', '1.70', '170 cm', '', null, undefined];
    const names = [
      'Juan Pérez',
      'María José de la O-Gómez',
      'Dr. "El Especialista" & Hnos.',
      '   ',
      'X',
      'Paciente con nombre extremadamente largo que sobrepasa los trescientos caracteres para probar desbordamientos de buffer en interfaces y serializadores de base de datos hospitalaria',
      null,
      undefined,
    ];

    // JIT warm-up
    for (let w = 0; w < 50; w++) {
      const p = acheSwiftToMediSwiftPatient({ folio: `W-${w}`, nombre: 'Warmup', pa: '120/80', edad: 30 });
      mediSwiftToAcheSwiftFormData(p);
    }

    const t0 = performance.now();
    let processed = 0;

    for (let i = 0; i < 1000; i++) {
      const fuzzPayload = {
        folio: `MC-FUZZ-${i}`,
        nombre: names[i % names.length],
        pa: bloodPressures[i % bloodPressures.length],
        fc: heartRates[(i * 3) % heartRates.length],
        temp: temperatures[(i * 5) % temperatures.length],
        peso: weights[(i * 7) % weights.length],
        talla: heights[(i * 11) % heights.length],
        edad: (i % 120) - 5,
        receta: i % 2 === 0 ? [{ med: `Med-${i}`, ind: `Ind-${i}` }] : `Receta string ${i}`,
        motivo: `Motivo fuzz ${i} <tag>${i}</tag>`,
        cie10: i % 3 === 0 ? 'J00' : 'I10',
      };

      const patient = acheSwiftToMediSwiftPatient(fuzzPayload);
      const exportedAs = mediSwiftToAcheSwiftFormData(patient);
      const nom004 = acheSwiftToNom004(exportedAs);

      assert(patient.id !== undefined, 'Patient ID generado');
      assert(exportedAs.folio !== undefined, 'Exported folio presente');
      assert(nom004.motivoConsulta !== undefined, 'NOM-004 motivo presente');

      const undefs = findUndefinedKeys(exportedAs);
      assert(undefs.length === 0, 'Cero undefineds en payload fuzzeado');

      processed++;
    }

    const duration = performance.now() - t0;
    assertEqual(processed, 1000, '1,000 iteraciones procesadas');
    assert(duration < 500, `1,000 fuzzed payloads procesados en ${duration.toFixed(2)}ms (< 500ms, avg ${(duration / 1000).toFixed(3)}ms)`);
  });

  // =========================================================================
  // SUMMARY
  // =========================================================================
  console.log('\n' + '='.repeat(80));
  console.log('         CHALLENGER 2: ADVERSARIAL VERIFICATION SUMMARY');
  console.log('='.repeat(80));

  const total = results.length;
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  const rate = total > 0 ? ((passed / total) * 100).toFixed(1) : '0';

  console.log(`  Total Adversarial Tests: ${total}`);
  console.log(`  ${colors.green}Passed:                  ${passed}${colors.reset}`);
  if (failed > 0) {
    console.log(`  ${colors.red}Failed:                  ${failed}${colors.reset}`);
  } else {
    console.log(`  Failed:                  0`);
  }
  console.log(`  Fidelity Pass Rate:      ${rate}%`);
  console.log('-'.repeat(80));

  const categories = [...new Set(results.map((r) => r.category))];
  for (const cat of categories) {
    const catTests = results.filter((r) => r.category === cat);
    const catPassed = catTests.filter((r) => r.passed).length;
    const allPass = catPassed === catTests.length;
    const icon = allPass ? `${colors.green}✔${colors.reset}` : `${colors.red}✖${colors.reset}`;
    console.log(`  ${icon} ${cat.padEnd(65)} ${catPassed}/${catTests.length} passed`);
  }

  console.log('='.repeat(80) + '\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runClinicalIntegrityVerificationSuite().catch((err) => {
  console.error('Fatal error in challenger 2 harness:', err);
  process.exit(1);
});
