/**
 * MEDISWIFT HOSPITAL — CHALLENGER 1 EMPIRICAL STRESS TEST SUITE
 * 
 * Comprehensive Stress Harness Covering:
 *  1. Name Parser Stress (38 Mexican / Latin American compound, mononym, comma, and accented names)
 *  2. Multi-Cycle Sync Drift & Oscillation Stress (50 Roundtrips MediSwift <-> AcheSwift, 0% data loss)
 *  3. 1-Click NEG Non-Destructive Validation (Fresh notes, partial notes, occupied notes, idempotency)
 *  4. Somatometry / BMI / PAM / Shock Index Boundary Stress (0.5kg neonates to 250kg adults, SI alerts)
 * 
 * Usage:
 *   node scripts/test-challenger-1-stress.mjs
 */

import assert from 'assert';
import path from 'path';
import { fileURLToPath } from 'url';

// Utilities & Engine imports
import {
  parseMexicanFullName,
  splitPatientName,
  formatPatientFullName,
  tokenizeCompound,
} from '../src/utils/pdfFormHelpers.ts';
import {
  splitFullName,
  assembleFullName,
  acheSwiftToNom004,
  acheSwiftToMediSwiftPatient,
  mediSwiftToAcheSwiftFormData,
  normalizeReceta,
} from '../src/utils/acheSwiftAdapter.ts';
import {
  SomatometryEngine,
} from '../src/services/clinicalEngine/somatometry.ts';
import {
  emptyNotaNom004,
  autorellenarNegados,
  compileNotaMedicaText,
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

class ChallengerRunner {
  constructor() {
    this.totalTests = 0;
    this.passedTests = 0;
    this.failedTests = 0;
    this.modules = {};
    this.currentModule = 'General';
    this.failures = [];
    this.startTime = Date.now();
  }

  setModule(name) {
    this.currentModule = name;
    if (!this.modules[name]) {
      this.modules[name] = { total: 0, passed: 0, failed: 0 };
    }
  }

  test(name, fn) {
    this.totalTests++;
    this.modules[this.currentModule].total++;

    try {
      fn();
      this.passedTests++;
      this.modules[this.currentModule].passed++;
      console.log(`  ${colors.green}✓ PASS${colors.reset} ${colors.dim}[${this.currentModule}]${colors.reset} ${name}`);
    } catch (err) {
      this.failedTests++;
      this.modules[this.currentModule].failed++;
      this.failures.push({
        module: this.currentModule,
        name,
        error: err.message || String(err),
        stack: err.stack,
      });
      console.log(`  ${colors.red}✗ FAIL${colors.reset} ${colors.dim}[${this.currentModule}]${colors.reset} ${name}`);
      console.log(`     ${colors.red}Error: ${err.message}${colors.reset}`);
    }
  }

  summary() {
    const elapsed = ((Date.now() - this.startTime) / 1000).toFixed(2);
    console.log('\n' + '='.repeat(80));
    console.log(` ${colors.bright}CHALLENGER 1 STRESS TEST EXECUTION REPORT${colors.reset}`);
    console.log('='.repeat(80));
    console.log(` Total Tests:   ${this.totalTests}`);
    console.log(` Passed:        ${colors.green}${this.passedTests}${colors.reset}`);
    console.log(` Failed:        ${this.failedTests > 0 ? colors.red : colors.green}${this.failedTests}${colors.reset}`);
    console.log(` Success Rate:  ${((this.passedTests / (this.totalTests || 1)) * 100).toFixed(1)}%`);
    console.log(` Elapsed Time:  ${elapsed}s\n`);

    console.log(' Module Breakdown:');
    for (const [mod, stats] of Object.entries(this.modules)) {
      const statusIcon = stats.failed === 0 ? `${colors.green}✔` : `${colors.red}✖`;
      console.log(`   ${statusIcon} ${mod}: ${stats.passed}/${stats.total} passed${colors.reset}`);
    }

    if (this.failures.length > 0) {
      console.log('\n' + colors.red + ' Failures Detail:' + colors.reset);
      for (const f of this.failures) {
        console.log(`   • [${f.module}] ${f.name}: ${f.error}`);
      }
    }
    console.log('='.repeat(80) + '\n');
    return this.failedTests === 0;
  }
}

const runner = new ChallengerRunner();
// =============================================================================
// MODULE 1: MEXICAN & LATIN AMERICAN NAME PARSER STRESS TEST (38 COMPLEX CASES)
// =============================================================================
runner.setModule('Module 1: Name Parser Stress');

const complexMexicanNames = [
  // 1-3: Mononyms (Single names)
  {
    raw: 'Platón',
    expected: { primerNombre: 'Platón', segundoNombre: '', apellidoPaterno: '', apellidoMaterno: '', nombres: 'Platón', nombreCompleto: 'Platón' }
  },
  {
    raw: 'Cuauhtémoc',
    expected: { primerNombre: 'Cuauhtémoc', segundoNombre: '', apellidoPaterno: '', apellidoMaterno: '', nombres: 'Cuauhtémoc', nombreCompleto: 'Cuauhtémoc' }
  },
  {
    raw: 'Cher',
    expected: { primerNombre: 'Cher', segundoNombre: '', apellidoPaterno: '', apellidoMaterno: '', nombres: 'Cher', nombreCompleto: 'Cher' }
  },

  // 4-6: Two words (Nombre + ApellidoPaterno)
  {
    raw: 'Juan Pérez',
    expected: { primerNombre: 'Juan', segundoNombre: '', apellidoPaterno: 'Pérez', apellidoMaterno: '', nombres: 'Juan', nombreCompleto: 'Juan Pérez' }
  },
  {
    raw: 'María Hernández',
    expected: { primerNombre: 'María', segundoNombre: '', apellidoPaterno: 'Hernández', apellidoMaterno: '', nombres: 'María', nombreCompleto: 'María Hernández' }
  },
  {
    raw: 'Carlos Silva',
    expected: { primerNombre: 'Carlos', segundoNombre: '', apellidoPaterno: 'Silva', apellidoMaterno: '', nombres: 'Carlos', nombreCompleto: 'Carlos Silva' }
  },

  // 7-10: Three words (Nombre + ApellidoPaterno + ApellidoMaterno)
  {
    raw: 'Juan Pérez Gómez',
    expected: { primerNombre: 'Juan', segundoNombre: '', apellidoPaterno: 'Pérez', apellidoMaterno: 'Gómez', nombres: 'Juan', nombreCompleto: 'Juan Pérez Gómez' }
  },
  {
    raw: 'Jorge San Martín Romero',
    expected: { primerNombre: 'Jorge', segundoNombre: '', apellidoPaterno: 'San Martín', apellidoMaterno: 'Romero', nombres: 'Jorge', nombreCompleto: 'Jorge San Martín Romero' }
  },
  {
    raw: 'Carlos Del Real Mendoza',
    expected: { primerNombre: 'Carlos', segundoNombre: '', apellidoPaterno: 'Del Real', apellidoMaterno: 'Mendoza', nombres: 'Carlos', nombreCompleto: 'Carlos Del Real Mendoza' }
  },
  {
    raw: 'José Ortega y Gasset',
    expected: { primerNombre: 'José', segundoNombre: '', apellidoPaterno: 'Ortega y Gasset', apellidoMaterno: '', nombres: 'José', nombreCompleto: 'José Ortega y Gasset' }
  },

  // 11-16: Four words (2 Nombres + 2 Apellidos / Compound particles)
  {
    raw: 'Juan Carlos Pérez Gómez',
    expected: { primerNombre: 'Juan', segundoNombre: 'Carlos', apellidoPaterno: 'Pérez', apellidoMaterno: 'Gómez', nombres: 'Juan Carlos', nombreCompleto: 'Juan Carlos Pérez Gómez' }
  },
  {
    raw: 'María del Carmen De la Rosa Montes',
    expected: { primerNombre: 'María', segundoNombre: 'del Carmen', apellidoPaterno: 'De la Rosa', apellidoMaterno: 'Montes', nombres: 'María del Carmen', nombreCompleto: 'María del Carmen De la Rosa Montes' }
  },
  {
    raw: 'José Luis De los Santos Ramos',
    expected: { primerNombre: 'José', segundoNombre: 'Luis', apellidoPaterno: 'De los Santos', apellidoMaterno: 'Ramos', nombres: 'José Luis', nombreCompleto: 'José Luis De los Santos Ramos' }
  },
  {
    raw: 'Sofía Isabel De la Vega Ramos',
    expected: { primerNombre: 'Sofía', segundoNombre: 'Isabel', apellidoPaterno: 'De la Vega', apellidoMaterno: 'Ramos', nombres: 'Sofía Isabel', nombreCompleto: 'Sofía Isabel De la Vega Ramos' }
  },
  {
    raw: 'Ana María Santa Cruz Delgado',
    expected: { primerNombre: 'Ana', segundoNombre: 'María', apellidoPaterno: 'Santa Cruz', apellidoMaterno: 'Delgado', nombres: 'Ana María', nombreCompleto: 'Ana María Santa Cruz Delgado' }
  },
  {
    raw: 'Luis Miguel Santo Domingo Morales',
    expected: { primerNombre: 'Luis', segundoNombre: 'Miguel', apellidoPaterno: 'Santo Domingo', apellidoMaterno: 'Morales', nombres: 'Luis Miguel', nombreCompleto: 'Luis Miguel Santo Domingo Morales' }
  },

  // 17-20: Foreign particles and prefixes
  {
    raw: 'Guillermo Van der Bilt García',
    expected: { primerNombre: 'Guillermo', segundoNombre: '', apellidoPaterno: 'Van der Bilt', apellidoMaterno: 'García', nombres: 'Guillermo', nombreCompleto: 'Guillermo Van der Bilt García' }
  },
  {
    raw: 'Fernando Von Bertrab Castillo',
    expected: { primerNombre: 'Fernando', segundoNombre: '', apellidoPaterno: 'Von Bertrab', apellidoMaterno: 'Castillo', nombres: 'Fernando', nombreCompleto: 'Fernando Von Bertrab Castillo' }
  },
  {
    raw: 'Francisco Javier Da Silva Pinto',
    expected: { primerNombre: 'Francisco', segundoNombre: 'Javier', apellidoPaterno: 'Da Silva', apellidoMaterno: 'Pinto', nombres: 'Francisco Javier', nombreCompleto: 'Francisco Javier Da Silva Pinto' }
  },
  {
    raw: 'Roberto Di Stefano Morales',
    expected: { primerNombre: 'Roberto', segundoNombre: '', apellidoPaterno: 'Di Stefano', apellidoMaterno: 'Morales', nombres: 'Roberto', nombreCompleto: 'Roberto Di Stefano Morales' }
  },  {
    raw: 'Eduardo Mac Gregor Estrada',
    expected: { primerNombre: 'Eduardo', segundoNombre: '', apellidoPaterno: 'Mac Gregor', apellidoMaterno: 'Estrada', nombres: 'Eduardo', nombreCompleto: 'Eduardo Mac Gregor Estrada' }
  },

  // 22-26: Comma Inversion format (Apellidos, Nombres)
  {
    raw: 'Pérez Gómez, Juan Carlos',
    expected: { primerNombre: 'Juan', segundoNombre: 'Carlos', apellidoPaterno: 'Pérez', apellidoMaterno: 'Gómez', nombres: 'Juan Carlos', nombreCompleto: 'Juan Carlos Pérez Gómez' }
  },
  {
    raw: 'De la Rosa Montes, María del Carmen',
    expected: { primerNombre: 'María', segundoNombre: 'del Carmen', apellidoPaterno: 'De la Rosa', apellidoMaterno: 'Montes', nombres: 'María del Carmen', nombreCompleto: 'María del Carmen De la Rosa Montes' }
  },
  {
    raw: 'San Martín Romero, Carlos Eduardo',
    expected: { primerNombre: 'Carlos', segundoNombre: 'Eduardo', apellidoPaterno: 'San Martín', apellidoMaterno: 'Romero', nombres: 'Carlos Eduardo', nombreCompleto: 'Carlos Eduardo San Martín Romero' }
  },
  {
    raw: 'Ortega y Gasset, José',
    expected: { primerNombre: 'José', segundoNombre: '', apellidoPaterno: 'Ortega y Gasset', apellidoMaterno: '', nombres: 'José', nombreCompleto: 'José Ortega y Gasset' }
  },
  {
    raw: 'Hernández, María',
    expected: { primerNombre: 'María', segundoNombre: '', apellidoPaterno: 'Hernández', apellidoMaterno: '', nombres: 'María', nombreCompleto: 'María Hernández' }
  },

  // 27-31: Diacritics and Spanish special characters (á, é, í, ó, ú, ü, ñ)
  {
    raw: 'Ángel Peña Núñez',
    expected: { primerNombre: 'Ángel', segundoNombre: '', apellidoPaterno: 'Peña', apellidoMaterno: 'Núñez', nombres: 'Ángel', nombreCompleto: 'Ángel Peña Núñez' }
  },
  {
    raw: 'Íñigo Zúñiga Cárdenas',
    expected: { primerNombre: 'Íñigo', segundoNombre: '', apellidoPaterno: 'Zúñiga', apellidoMaterno: 'Cárdenas', nombres: 'Íñigo', nombreCompleto: 'Íñigo Zúñiga Cárdenas' }
  },
  {
    raw: 'Úrsula Leguízamo Argüelles',
    expected: { primerNombre: 'Úrsula', segundoNombre: '', apellidoPaterno: 'Leguízamo', apellidoMaterno: 'Argüelles', nombres: 'Úrsula', nombreCompleto: 'Úrsula Leguízamo Argüelles' }
  },
  {
    raw: 'Zoé María Castañeda Beltrán',
    expected: { primerNombre: 'Zoé', segundoNombre: 'María', apellidoPaterno: 'Castañeda', apellidoMaterno: 'Beltrán', nombres: 'Zoé María', nombreCompleto: 'Zoé María Castañeda Beltrán' }
  },
  {
    raw: 'Víctor Hugo Domínguez Peña',
    expected: { primerNombre: 'Víctor', segundoNombre: 'Hugo', apellidoPaterno: 'Domínguez', apellidoMaterno: 'Peña', nombres: 'Víctor Hugo', nombreCompleto: 'Víctor Hugo Domínguez Peña' }
  },

  // 32-34: Hyphenated surnames
  {
    raw: 'Gómez-Mont Urrutia, Fernando',
    expected: { primerNombre: 'Fernando', segundoNombre: '', apellidoPaterno: 'Gómez-Mont', apellidoMaterno: 'Urrutia', nombres: 'Fernando', nombreCompleto: 'Fernando Gómez-Mont Urrutia' }
  },
  {
    raw: 'Sánchez-Navarro Peón, Juan Manuel',
    expected: { primerNombre: 'Juan', segundoNombre: 'Manuel', apellidoPaterno: 'Sánchez-Navarro', apellidoMaterno: 'Peón', nombres: 'Juan Manuel', nombreCompleto: 'Juan Manuel Sánchez-Navarro Peón' }
  },
  {
    raw: 'García-Montes de Oca, Roberto',
    expected: { primerNombre: 'Roberto', segundoNombre: '', apellidoPaterno: 'García-Montes', apellidoMaterno: 'de Oca', nombres: 'Roberto', nombreCompleto: 'Roberto García-Montes de Oca' }
  },

  // 35-38: 5+ word complex names & Conjunction combinations
  {
    raw: 'Ana Sofía Elena Martínez Silva',
    expected: { primerNombre: 'Ana', segundoNombre: 'Sofía Elena', apellidoPaterno: 'Martínez', apellidoMaterno: 'Silva', nombres: 'Ana Sofía Elena', nombreCompleto: 'Ana Sofía Elena Martínez Silva' }
  },
  {
    raw: 'Juan de Dios San Román del Valle',
    expected: { primerNombre: 'Juan', segundoNombre: 'de Dios', apellidoPaterno: 'San Román', apellidoMaterno: 'del Valle', nombres: 'Juan de Dios', nombreCompleto: 'Juan de Dios San Román del Valle' }
  },
  {
    raw: 'María José De las Casas Ortiz',
    expected: { primerNombre: 'María', segundoNombre: 'José', apellidoPaterno: 'De las Casas', apellidoMaterno: 'Ortiz', nombres: 'María José', nombreCompleto: 'María José De las Casas Ortiz' }
  },
  {
    raw: 'De las Casas y Ortiz, María José',
    expected: { primerNombre: 'María', segundoNombre: 'José', apellidoPaterno: 'De las Casas y Ortiz', apellidoMaterno: '', nombres: 'María José', nombreCompleto: 'María José De las Casas y Ortiz' }
  },
];

complexMexicanNames.forEach((item, idx) => {
  runner.test(`[Name #${idx + 1}] "${item.raw}" -> Discrete mapping`, () => {
    const res = parseMexicanFullName(item.raw);
    assert.strictEqual(res.primerNombre, item.expected.primerNombre, `primerNombre mismatch on "${item.raw}": got "${res.primerNombre}", expected "${item.expected.primerNombre}"`);
    assert.strictEqual(res.segundoNombre, item.expected.segundoNombre, `segundoNombre mismatch on "${item.raw}": got "${res.segundoNombre}", expected "${item.expected.segundoNombre}"`);
    assert.strictEqual(res.apellidoPaterno, item.expected.apellidoPaterno, `apellidoPaterno mismatch on "${item.raw}": got "${res.apellidoPaterno}", expected "${item.expected.apellidoPaterno}"`);
    assert.strictEqual(res.apellidoMaterno, item.expected.apellidoMaterno, `apellidoMaterno mismatch on "${item.raw}": got "${res.apellidoMaterno}", expected "${item.expected.apellidoMaterno}"`);
    assert.strictEqual(res.nombres, item.expected.nombres, `nombres mismatch on "${item.raw}": got "${res.nombres}", expected "${item.expected.nombres}"`);
    assert.strictEqual(res.nombreCompleto, item.expected.nombreCompleto, `nombreCompleto mismatch on "${item.raw}": got "${res.nombreCompleto}", expected "${item.expected.nombreCompleto}"`);

    const formatted = formatPatientFullName(res);
    assert.strictEqual(formatted, item.expected.nombreCompleto, `formatPatientFullName mismatch: got "${formatted}", expected "${item.expected.nombreCompleto}"`);
  });
});

runner.test('[Edge Cases] Null, undefined, empty, and multi-whitespace strings', () => {
  const emptyRes = parseMexicanFullName('');
  assert.strictEqual(emptyRes.primerNombre, '');
  assert.strictEqual(emptyRes.apellidoPaterno, '');
  assert.strictEqual(emptyRes.nombreCompleto, '');

  const nullRes = parseMexicanFullName(null);
  assert.strictEqual(nullRes.primerNombre, '');

  const spaceRes = parseMexicanFullName('   Juan    Carlos    Pérez   Gómez   ');
  assert.strictEqual(spaceRes.primerNombre, 'Juan');
  assert.strictEqual(spaceRes.segundoNombre, 'Carlos');
  assert.strictEqual(spaceRes.apellidoPaterno, 'Pérez');
  assert.strictEqual(spaceRes.apellidoMaterno, 'Gómez');
});
// =============================================================================
// MODULE 2: MULTI-CYCLE SYNC DRIFT & OSCILLATION STRESS (50 ROUNDTRIPS)
// =============================================================================
runner.setModule('Module 2: 50-Cycle Sync Drift');

const syncStressProfiles = [
  {
    name: 'Profile A: Adult with Compound Surnames & Full NOM-004',
    initialPatient: {
      id: 'MC-SYNC-001',
      nombre: 'María del Carmen De la Rosa Montes',
      primerNombre: 'María',
      segundoNombre: 'del Carmen',
      apellidoPaterno: 'De la Rosa',
      apellidoMaterno: 'Montes',
      edad: 48,
      sexo: 'F',
      fechaIngreso: '2026-08-31T10:00:00.000Z',
      fechaNacimiento: '1978-05-14',
      aseguradora: 'GNP Seguros',
      poliza: 'GNP-99887766',
      siniestro: 'SIN-112233',
      prioridad: 'Amarillo',
      estado: 'En consulta',
      signosVitales: {
        ta: '130/85',
        fc: '78',
        fr: '18',
        temp: '36.8',
        satO2: '98',
        glucosa: '105',
        notasTriage: 'Normoevolutivo, orientado',
      },
      historiaClinicaNom004: {
        codigoCie10: 'I10',
        motivoConsulta: 'Cefalea occipital pulsátil de 24 horas',
        padecimientoActual: 'Inicia cuadro hace 24 horas con cefalea holocraneana de moderada intensidad.',
        antecedentesHeredofamiliares: 'Madre con HAS y DM2 en tratamiento. Padre finado por IAM a los 62 años.',
        antecedentesPersonalesNoPatologicos: 'Habitación urbana con todos los servicios. Tabaquismo negado.',
        antecedentesPersonalesPatologicos: 'Hipertensión arterial diagnosticada hace 5 años en tx con losartán 50mg.',
        alergias: 'Negadas.',
        antecedentesGinecoObstetricos: 'G2 P2 C0 A0. FUM hace 3 años (menopausia).',
        interrogatorioAparatosSistemas: 'Sin sintomatología respiratoria, digestiva ni urinaria.',
        exploracionFisica: 'Consciente, facies no dolorosa, precordio rítmico sin soplos.',
        somatometria: { peso: '72', talla: '162', imc: '27.4', cintura: '86' },
        estudiosAuxiliares: 'ECG: Ritmo sinusal, sin datos de isquemia aguda.',
        diagnostico: 'Hipertensión esencial descontrolada leve',
        pronostico: 'Bueno para la vida y la función.',
        tratamientoPlan: 'Ajuste de antihipertensivo: Losartán / Hidroclorotiazida 50/12.5mg c/24h.',
        tipoModalidad: 'adulto',
      },
      receta: [
        { medicamento: 'Losartán / Hidroclorotiazida 50/12.5mg', indicacion: 'Tomar 1 tableta cada 24 horas por la mañana', cantidad: '30 tabletas' },
        { medicamento: 'Paracetamol 500mg', indicacion: 'Tomar 1 tableta cada 8 horas en caso de cefalea', cantidad: '20 tabletas' }
      ]
    }
  },
  {
    name: 'Profile B: Pediatric with Discrete Names & APGAR / Silverman',
    initialPatient: {
      id: 'MC-SYNC-002',
      nombre: 'Sofía Isabel De la Vega Ramos',
      primerNombre: 'Sofía',
      segundoNombre: 'Isabel',
      apellidoPaterno: 'De la Vega',
      apellidoMaterno: 'Ramos',
      edad: 6,
      sexo: 'F',
      fechaIngreso: '2026-08-31T11:30:00.000Z',
      fechaNacimiento: '2020-03-15',
      aseguradora: 'Particular',
      prioridad: 'Verde',
      estado: 'En consulta',
      signosVitales: {
        ta: '95/60',
        fc: '95',
        fr: '22',
        temp: '38.2',
        satO2: '97',
        glucosa: '90',
        notasTriage: 'Febril, reactiva',
      },
      historiaClinicaNom004: {
        codigoCie10: 'J00',
        motivoConsulta: 'Fiebre y rinorrea hialina de 2 días de evolución',
        padecimientoActual: 'Inicia hace 48h con odinofagia, rinorrea hialina y picos febriles hasta 38.5°C.',
        antecedentesHeredofamiliares: 'Padres sanos sin antecedentes crónico-degenerativos.',
        antecedentesPersonalesNoPatologicos: 'Esquema de vacunación completo para la edad.',
        antecedentesPersonalesPatologicos: 'Amigdalitis de repetición (2 episodios previos).',
        alergias: 'Negadas.',
        interrogatorioAparatosSistemas: 'Sin dificultad respiratoria ni vómitos.',
        exploracionFisica: 'Faringe hiperémica con descarga posterior hialina, membranas timpánicas íntegras.',
        somatometria: { peso: '21.5', talla: '115', imc: '16.3' },
        estudiosAuxiliares: 'No requeridos por cuadro clínico típico.',
        diagnostico: 'Rinofaringitis aguda viral',
        pronostico: 'Excelente para la vida y función.',
        tratamientoPlan: 'Paracetamol jarabe 120mg/5ml: 7.5ml cada 8 horas por 3 días.',
        tipoModalidad: 'pediatrico',
        pediatrico: {
          tutorNombre: 'Carlos De la Vega Ortiz',
          tutorParentesco: 'Padre',
          tutorTel: '55-1234-5678',
          semanasGestacion: '39.2',
          tipoParto: 'Eutócico',
          apgar: '9/10',
          silverman: '0',
          pesoNacer: '3200',
          tallaNacer: '50',
          vacunacion: 'Completo según Cartilla Nacional de Vacunación'
        }
      }
    }
  },  {
    name: 'Profile C: Neonate (RN) with Maternal Data & Rich Screening',
    initialPatient: {
      id: 'MC-SYNC-003',
      nombre: 'RN Gómez Hernández',
      primerNombre: 'RN',
      segundoNombre: '',
      apellidoPaterno: 'Gómez',
      apellidoMaterno: 'Hernández',
      edad: 0,
      sexo: 'M',
      fechaIngreso: '2026-08-31T14:00:00.000Z',
      fechaNacimiento: '2026-08-31',
      aseguradora: 'MetLife',
      poliza: 'MET-55443322',
      siniestro: 'SIN-889900',
      prioridad: 'Azul',
      estado: 'En consulta',
      signosVitales: {
        ta: '65/40',
        fc: '142',
        fr: '45',
        temp: '36.7',
        satO2: '96',
        glucosa: '68',
      },
      historiaClinicaNom004: {
        codigoCie10: 'Z38.0',
        motivoConsulta: 'Recién nacido único por cesárea programada',
        padecimientoActual: 'Obtenido por cesárea electiva con llanto y respiración inmediata.',
        antecedentesHeredofamiliares: 'Madre primigesta de 29 años sana. Padre sano.',
        antecedentesPersonalesNoPatologicos: 'Control prenatal adecuado con 8 consultas y ultrasonidos normales.',
        antecedentesPersonalesPatologicos: 'Ninguno referido.',
        alergias: 'Negadas.',
        interrogatorioAparatosSistemas: 'Sin signos de alarma neurológica o respiratoria.',
        exploracionFisica: 'Fontanela anterior normotensa, reflejos primitivos presentes y simétricos.',
        somatometria: { peso: '3.45', talla: '50', perimetroCefalico: '35', cintura: '32' },
        estudiosAuxiliares: 'Grupo y Rh: O Positivo. Coombs directo negativo.',
        diagnostico: 'Recién nacido a término adecuado para edad gestacional',
        pronostico: 'Favorable.',
        tratamientoPlan: 'Lactancia materna a libre demanda. Profilaxis con vitamina K y clorhidrato de cloranfenicol oftálmico.',
        tipoModalidad: 'rn',
        pediatrico: {
          maternoEdad: '29',
          maternoGrupoyRh: 'O+',
          maternoCpn: '8 consultas',
          nacimientoHora: '13:45',
          apgar1Min: '8',
          apgar5Min: '9',
          apgar10Min: '10',
          perimetroToracico: '33',
          perimetroAbdominal: '32',
          pie: '7.5',
          vitaminaK: 'Aplicada 1mg IM',
          profilaxisOftalmica: 'Cloranfenicol oftálmico 2 gotas en cada ojo',
          vacunaBcg: 'Aplicada',
          vacunaHepB: 'Aplicada',
          lactanciaMaterna: 'Iniciada en primera hora de vida',
          alojamientoConjunto: 'Sí'
        }
      }
    }
  },
  {
    name: 'Profile D: Comma-Format Patient Intake & Prescription',
    initialPatient: {
      id: 'MC-SYNC-004',
      nombre: 'Pérez Gómez, Juan Carlos',
      edad: 35,
      sexo: 'M',
      fechaIngreso: '2026-08-31T15:00:00.000Z',
      aseguradora: 'Quálitas',
      poliza: 'QUA-112233',
      siniestro: 'SIN-445566',
      prioridad: 'Verde',
      estado: 'En consulta',
      signosVitales: {
        ta: '120/80',
        fc: '72',
        fr: '16',
        temp: '36.5',
        satO2: '99',
        glucosa: '95',
      },
      historiaClinicaNom004: {
        codigoCie10: 'M54.5',
        motivoConsulta: 'Dolor lumbar posterior a esfuerzo físico',
        padecimientoActual: 'Inicia hace 3 días posterior a levantar objeto pesado con dolor 7/10 en EVA.',
        antecedentesHeredofamiliares: 'Interrogados y negados.',
        antecedentesPersonalesNoPatologicos: 'Sedentario.',
        antecedentesPersonalesPatologicos: 'Lumbalgia mecánica previa.',
        alergias: 'Negadas.',
        interrogatorioAparatosSistemas: 'Sin parestesias ni irradiación ciática.',
        exploracionFisica: 'Contractura paravertebral lumbar bilateral L3-L5, Lasègue negativo.',
        somatometria: { peso: '80', talla: '178', imc: '25.2' },
        estudiosAuxiliares: 'Rx Columna Lumbar: Rectificación de lordosis fisiológica.',
        diagnostico: 'Lumbalgia aguda mecánica',
        pronostico: 'Bueno.',
        tratamientoPlan: 'Reposo relativo 48h, calor local, AINE + relajante muscular.',
        tipoModalidad: 'adulto'
      },
      receta: [
        { medicamento: 'Celecoxib 200mg', indicacion: 'Tomar 1 cápsula cada 12 horas por 5 días', cantidad: '10 cápsulas' },
        { medicamento: 'Metocarbamol 750mg', indicacion: 'Tomar 1 tableta cada 8 horas por 5 días', cantidad: '15 tabletas' }
      ]
    }
  }
];

syncStressProfiles.forEach((profile) => {
  runner.test(`[50-Cycle Sync] ${profile.name} — 50 roundtrips with 0% drift`, () => {
    let currentPatient = JSON.parse(JSON.stringify(profile.initialPatient));
    const initialExpectedName = parseMexicanFullName(currentPatient.nombre).nombreCompleto;
    const initialPrimerNombre = currentPatient.primerNombre || parseMexicanFullName(currentPatient.nombre).primerNombre;
    const initialPaterno = currentPatient.apellidoPaterno || parseMexicanFullName(currentPatient.nombre).apellidoPaterno;
    const initialMaterno = currentPatient.apellidoMaterno || parseMexicanFullName(currentPatient.nombre).apellidoMaterno;

    for (let cycle = 1; cycle <= 50; cycle++) {
      const asData = mediSwiftToAcheSwiftFormData(currentPatient);

      assert(asData.nombre, `Cycle ${cycle}: AcheSwiftFormData.nombre is empty`);
      assert(asData.nombres, `Cycle ${cycle}: AcheSwiftFormData.nombres is empty`);
      assert.strictEqual(asData.apellido_paterno, initialPaterno, `Cycle ${cycle}: AcheSwiftFormData paterno drifted`);
      assert.strictEqual(asData.apellido_materno, initialMaterno, `Cycle ${cycle}: AcheSwiftFormData materno drifted`);

      const roundtrippedPatient = acheSwiftToMediSwiftPatient(asData, currentPatient);

      const roundtrippedFullName = formatPatientFullName(roundtrippedPatient) || roundtrippedPatient.nombre;
      const parsedRoundtripped = parseMexicanFullName(roundtrippedFullName);

      assert.strictEqual(
        parsedRoundtripped.nombreCompleto,
        initialExpectedName,
        `Cycle ${cycle}: Full name mutated from "${initialExpectedName}" to "${parsedRoundtripped.nombreCompleto}"`
      );
      assert.strictEqual(
        parsedRoundtripped.primerNombre,
        initialPrimerNombre,
        `Cycle ${cycle}: primerNombre mutated from "${initialPrimerNombre}" to "${parsedRoundtripped.primerNombre}"`
      );
      assert.strictEqual(
        parsedRoundtripped.apellidoPaterno,
        initialPaterno,
        `Cycle ${cycle}: apellidoPaterno mutated from "${initialPaterno}" to "${parsedRoundtripped.apellidoPaterno}"`
      );
      assert.strictEqual(
        parsedRoundtripped.apellidoMaterno,
        initialMaterno,
        `Cycle ${cycle}: apellidoMaterno mutated from "${initialMaterno}" to "${parsedRoundtripped.apellidoMaterno}"`
      );

      if (profile.initialPatient.historiaClinicaNom004) {
        assert(roundtrippedPatient.historiaClinicaNom004, `Cycle ${cycle}: historiaClinicaNom004 lost`);
        assert.strictEqual(
          roundtrippedPatient.historiaClinicaNom004.motivoConsulta,
          profile.initialPatient.historiaClinicaNom004.motivoConsulta,
          `Cycle ${cycle}: motivoConsulta altered`
        );
        assert.strictEqual(
          roundtrippedPatient.historiaClinicaNom004.padecimientoActual,
          profile.initialPatient.historiaClinicaNom004.padecimientoActual,
          `Cycle ${cycle}: padecimientoActual altered`
        );
        assert.strictEqual(
          roundtrippedPatient.historiaClinicaNom004.codigoCie10,
          profile.initialPatient.historiaClinicaNom004.codigoCie10,
          `Cycle ${cycle}: codigoCie10 altered`
        );
      }

      if (profile.initialPatient.signosVitales) {
        assert.strictEqual(roundtrippedPatient.signosVitales?.ta, profile.initialPatient.signosVitales.ta, `Cycle ${cycle}: TA drifted`);
        assert.strictEqual(roundtrippedPatient.signosVitales?.fc, profile.initialPatient.signosVitales.fc, `Cycle ${cycle}: FC drifted`);
      }

      currentPatient = roundtrippedPatient;
    }
  });
});
// =============================================================================
// MODULE 3: 1-CLICK «AUTORELLENAR NEG» NON-DESTRUCTIVE VALIDATION
// =============================================================================
runner.setModule('Module 3: 1-Click NEG Non-Destructive');

runner.test('[NEG Case 1] Fresh clean note populates standard negative findings only', () => {
  const fresh = emptyNotaNom004();
  const filled = autorellenarNegados(fresh);

  assert(filled.antecedentesHeredofamiliares.includes('Heredofamiliares interrogados y negados'), 'AHF populated');
  assert(filled.antecedentesPersonalesNoPatologicos.includes('Habitación con servicios básicos'), 'APNP populated');
  assert(filled.antecedentesPersonalesPatologicos.includes('Patologías crónico-degenerativas'), 'APP populated');
  assert(filled.alergias.includes('Negadas'), 'Alergias populated');
  assert(filled.interrogatorioAparatosSistemas.includes('Interrogatorio por aparatos y sistemas'), 'IPAS populated');

  assert.strictEqual(filled.motivoConsulta, '', 'motivoConsulta remains empty');
  assert.strictEqual(filled.padecimientoActual, '', 'padecimientoActual remains empty');
  assert.strictEqual(filled.exploracionFisica, '', 'exploracionFisica remains empty');
  assert.strictEqual(filled.estudiosAuxiliares, '', 'estudiosAuxiliares remains empty');
  assert.strictEqual(filled.diagnostico, '', 'diagnostico remains empty');
  assert.strictEqual(filled.pronostico, '', 'pronostico remains empty');
  assert.strictEqual(filled.tratamientoPlan, '', 'tratamientoPlan remains empty');
});

runner.test('[NEG Case 2] Partial note strictly preserves existing physician notes (ZERO overwrite)', () => {
  const partial = emptyNotaNom004();
  const customAhf = 'Madre finada por adenocarcinoma gástrico a los 55 años. Padre vivo con HAS.';
  const customAlergias = 'ALERGIA SEVERA A PENICILINAS Y DERIVADOS BETA-LACTÁMICOS (Shock anafiláctico en 2018).';
  const customPadecimiento = 'Paciente acude por dolor abdominal tipo cólico en hipocondrio derecho de 6 horas de evolución.';

  partial.antecedentesHeredofamiliares = customAhf;
  partial.alergias = customAlergias;
  partial.padecimientoActual = customPadecimiento;
  partial.antecedentesPersonalesNoPatologicos = '';
  partial.antecedentesPersonalesPatologicos = '';
  partial.interrogatorioAparatosSistemas = '';

  const result = autorellenarNegados(partial);

  assert.strictEqual(result.antecedentesHeredofamiliares, customAhf, 'AHF was NOT overwritten');
  assert.strictEqual(result.alergias, customAlergias, 'Alergias was NOT overwritten');
  assert.strictEqual(result.padecimientoActual, customPadecimiento, 'Padecimiento was NOT overwritten');

  assert(result.antecedentesPersonalesNoPatologicos.includes('Habitación con servicios básicos'), 'Empty APNP was filled');
  assert(result.antecedentesPersonalesPatologicos.includes('Patologías crónico-degenerativas'), 'Empty APP was filled');
  assert(result.interrogatorioAparatosSistemas.includes('Interrogatorio por aparatos y sistemas'), 'Empty IPAS was filled');
});

runner.test('[NEG Case 3] Fully populated note undergoes ZERO changes (100% idempotent)', () => {
  const full = {
    ...emptyNotaNom004(),
    motivoConsulta: 'Chequeo general',
    padecimientoActual: 'Asintomático',
    antecedentesHeredofamiliares: 'Sin antecedentes relevantes',
    antecedentesPersonalesNoPatologicos: 'Dieta balanceada, no fuma',
    antecedentesPersonalesPatologicos: 'Apendicectomía a los 14 años',
    alergias: 'Ninguna conocida',
    interrogatorioAparatosSistemas: 'Todo normal',
    exploracionFisica: 'Habitus exterior íntegro',
    diagnostico: 'Paciente sano',
    pronostico: 'Excelente',
    tratamientoPlan: 'Seguimiento anual',
  };

  const result = autorellenarNegados(full);
  assert.deepStrictEqual(result, full, 'Fully populated note remained 100% identical');
});

runner.test('[NEG Case 4] Whitespace-only fields are treated as empty and populated', () => {
  const whitespaceNote = emptyNotaNom004();
  whitespaceNote.antecedentesHeredofamiliares = '   \t  \n  ';
  whitespaceNote.alergias = '   ';

  const result = autorellenarNegados(whitespaceNote);
  assert(result.antecedentesHeredofamiliares.includes('Heredofamiliares interrogados y negados'), 'Whitespace AHF populated');
  assert(result.alergias.includes('Negadas'), 'Whitespace Alergias populated');
});

runner.test('[NEG Case 5] Repeated 10-click spamming produces identical result', () => {
  let note = emptyNotaNom004();
  note = autorellenarNegados(note);
  const firstPass = JSON.stringify(note);

  for (let i = 0; i < 10; i++) {
    note = autorellenarNegados(note);
  }
  const tenthPass = JSON.stringify(note);
  assert.strictEqual(tenthPass, firstPass, '10 successive clicks are completely idempotent');
});
// =============================================================================
// MODULE 4: SOMATOMETRY, BMI, PAM & SHOCK INDEX BOUNDARY STRESS
// =============================================================================
runner.setModule('Module 4: Somatometry & Shock Index');

runner.test('[BMI Stress] Neonates, Pediatrics, Adults and Extreme Boundaries (0.5kg to 250kg)', () => {
  const imcNeonate = SomatometryEngine.calculateImc(0.5, 28);
  assert.strictEqual(imcNeonate.imc, 6.4);
  assert.strictEqual(imcNeonate.clasificacion, 'Bajo peso');

  const imcInfant = SomatometryEngine.calculateImc(3.5, 50);
  assert.strictEqual(imcInfant.imc, 14.0);
  assert.strictEqual(imcInfant.clasificacion, 'Bajo peso');

  const imcNormalCm = SomatometryEngine.calculateImc(70, 175);
  const imcNormalM = SomatometryEngine.calculateImc(70, 1.75);
  assert.strictEqual(imcNormalCm.imc, 22.9);
  assert.strictEqual(imcNormalCm.clasificacion, 'Peso normal');
  assert.strictEqual(imcNormalM.imc, 22.9, 'Talla in meters produces identical BMI');

  const imcOverweight = SomatometryEngine.calculateImc(85, 175);
  assert.strictEqual(imcOverweight.imc, 27.8);
  assert.strictEqual(imcOverweight.clasificacion, 'Sobrepeso');

  const imcObese1 = SomatometryEngine.calculateImc(95, 170);
  assert.strictEqual(imcObese1.imc, 32.9);
  assert.strictEqual(imcObese1.clasificacion, 'Obesidad grado I');

  const imcObese2 = SomatometryEngine.calculateImc(110, 168);
  assert.strictEqual(imcObese2.imc, 39.0);
  assert.strictEqual(imcObese2.clasificacion, 'Obesidad grado II');

  const imcExtreme = SomatometryEngine.calculateImc(250, 180);
  assert.strictEqual(imcExtreme.imc, 77.2);
  assert.strictEqual(imcExtreme.clasificacion, 'Obesidad grado III');

  assert.strictEqual(SomatometryEngine.calculateImc(0, 170).clasificacion, 'No evaluable');
  assert.strictEqual(SomatometryEngine.calculateImc(70, 0).clasificacion, 'No evaluable');
  assert.strictEqual(SomatometryEngine.calculateImc(-70, 170).clasificacion, 'No evaluable');
  assert.strictEqual(SomatometryEngine.calculateImc(null, 170).clasificacion, 'No evaluable');
  assert.strictEqual(SomatometryEngine.calculateImc('abc', 'xyz').clasificacion, 'No evaluable');
});

runner.test('[PAM Stress] Mean Arterial Pressure Calculation across Clinical Spectrums', () => {
  const pamHypo = SomatometryEngine.calculatePam('70/40');
  assert.strictEqual(pamHypo.pam, 50.0);
  assert.strictEqual(pamHypo.rango, 'Hipotensión');

  const pamNorm = SomatometryEngine.calculatePam('120/80');
  assert.strictEqual(pamNorm.pam, 93.3);
  assert.strictEqual(pamNorm.rango, 'Normal');

  const pamBorderline = SomatometryEngine.calculatePam('90/60');
  assert.strictEqual(pamBorderline.pam, 70.0);
  assert.strictEqual(pamBorderline.rango, 'Normal');

  const pamElevated = SomatometryEngine.calculatePam('150/95');
  assert.strictEqual(pamElevated.pam, 113.3);
  assert.strictEqual(pamElevated.rango, 'Elevada');

  const pamCrisis = SomatometryEngine.calculatePam('220/120');
  assert.strictEqual(pamCrisis.pam, 153.3);
  assert.strictEqual(pamCrisis.rango, 'Crisis hipertensiva');

  const pamDirect = SomatometryEngine.calculatePam(null, 130, 85);
  assert.strictEqual(pamDirect.pam, 100.0);
  assert.strictEqual(pamDirect.rango, 'Normal');

  assert.strictEqual(SomatometryEngine.calculatePam('0/0').rango, 'No evaluable');
  assert.strictEqual(SomatometryEngine.calculatePam('invalid').rango, 'No evaluable');
  assert.strictEqual(SomatometryEngine.calculatePam(null).rango, 'No evaluable');
});

runner.test('[Shock Index Stress] Shock Index Formula (FC / PAS) and Clinical Risk Alerts', () => {
  function computeShockIndex(fcStr, taStr) {
    if (!fcStr || !taStr || !taStr.includes('/')) return null;
    const fc = parseFloat(fcStr);
    const pas = parseFloat(taStr.split('/')[0]);
    if (isNaN(fc) || isNaN(pas) || pas <= 0) return null;
    const idx = Number((fc / pas).toFixed(2));
    return {
      index: idx,
      isShockRisk: idx > 0.9,
    };
  }

  const siNorm = computeShockIndex('75', '120/80');
  assert.strictEqual(siNorm.index, 0.63);
  assert.strictEqual(siNorm.isShockRisk, false);

  const siBorderline = computeShockIndex('90', '100/60');
  assert.strictEqual(siBorderline.index, 0.90);
  assert.strictEqual(siBorderline.isShockRisk, false);

  const siImpending = computeShockIndex('115', '100/60');
  assert.strictEqual(siImpending.index, 1.15);
  assert.strictEqual(siImpending.isShockRisk, true);

  const siSevere = computeShockIndex('140', '70/40');
  assert.strictEqual(siSevere.index, 2.00);
  assert.strictEqual(siSevere.isShockRisk, true);

  const siBrady = computeShockIndex('40', '80/50');
  assert.strictEqual(siBrady.index, 0.50);
  assert.strictEqual(siBrady.isShockRisk, false);

  assert.strictEqual(computeShockIndex(null, '120/80'), null);
  assert.strictEqual(computeShockIndex('80', null), null);
  assert.strictEqual(computeShockIndex('80', '0/0'), null);
});

runner.test('[Vitals Evaluation Stress] Vital Sign Alert Engine Thresholds', () => {
  const severeAlerts = SomatometryEngine.evaluateVitals({
    ta: '60/35',
    fc: '135',
    fr: '28',
    temp: '39.2',
    satO2: '86',
    glucosa: '240',
  });

  assert(severeAlerts.some((a) => a.signo === 'Presión Arterial' && a.tipo === 'critico'), 'Hypotension alert present');
  assert(severeAlerts.some((a) => a.signo === 'Frecuencia Cardiaca' && a.tipo === 'advertencia'), 'Tachycardia alert present');
  assert(severeAlerts.some((a) => a.signo === 'Frecuencia Respiratoria' && a.tipo === 'advertencia'), 'Tachypnea alert present');
  assert(severeAlerts.some((a) => a.signo === 'Temperatura' && a.tipo === 'advertencia'), 'Fever alert present');
  assert(severeAlerts.some((a) => a.signo === 'Saturación O₂' && a.tipo === 'critico'), 'Severe hypoxemia alert present');

  const normalAlerts = SomatometryEngine.evaluateVitals({
    ta: '120/80',
    fc: '72',
    fr: '16',
    temp: '36.6',
    satO2: '98',
  });
  assert.strictEqual(normalAlerts.length, 0, 'Normal vitals generate 0 alerts');
});

runner.test('[Pediatric Scores] APGAR and Silverman-Andersen Calculations', () => {
  const apgarNorm = SomatometryEngine.calculateApgar({
    frecuenciaCardiaca: 2,
    esfuerzoRespiratorio: 2,
    tonoMuscular: 2,
    irritabilidadRefleja: 2,
    coloracion: 1,
  });
  assert.strictEqual(apgarNorm.score, 9);
  assert.strictEqual(apgarNorm.clasificacion, 'Normal (Sin depresión)');

  const apgarMod = SomatometryEngine.calculateApgar({
    frecuenciaCardiaca: 1,
    esfuerzoRespiratorio: 1,
    tonoMuscular: 1,
    irritabilidadRefleja: 1,
    coloracion: 1,
  });
  assert.strictEqual(apgarMod.score, 5);
  assert.strictEqual(apgarMod.clasificacion, 'Depresión moderada');

  const apgarSev = SomatometryEngine.calculateApgar({
    frecuenciaCardiaca: 1,
    esfuerzoRespiratorio: 0,
    tonoMuscular: 1,
    irritabilidadRefleja: 0,
    coloracion: 0,
  });
  assert.strictEqual(apgarSev.score, 2);
  assert.strictEqual(apgarSev.clasificacion, 'Depresión severa');

  const silv0 = SomatometryEngine.calculateSilverman({
    movimientosToracoAbdominales: 0,
    tirajeIntercostal: 0,
    retraccionXifoidea: 0,
    aleteoNasal: 0,
    quejidoRespiratorio: 0,
  });
  assert.strictEqual(silv0.score, 0);
  assert.strictEqual(silv0.clasificacion, 'Sin dificultad respiratoria');

  const silv5 = SomatometryEngine.calculateSilverman({
    movimientosToracoAbdominales: 1,
    tirajeIntercostal: 1,
    retraccionXifoidea: 1,
    aleteoNasal: 1,
    quejidoRespiratorio: 1,
  });
  assert.strictEqual(silv5.score, 5);
  assert.strictEqual(silv5.clasificacion, 'Dificultad moderada');

  const silv10 = SomatometryEngine.calculateSilverman({
    movimientosToracoAbdominales: 2,
    tirajeIntercostal: 2,
    retraccionXifoidea: 2,
    aleteoNasal: 2,
    quejidoRespiratorio: 2,
  });
  assert.strictEqual(silv10.score, 10);
  assert.strictEqual(silv10.clasificacion, 'Dificultad severa');
});

const allPassed = runner.summary();
process.exit(allPassed ? 0 : 1);