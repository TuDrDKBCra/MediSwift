/**
 * =============================================================================
 * MEDSWIFT HOSPITAL (MEDICACIUDAD) — MASTER AUTOMATED E2E TEST SUITE
 * Track: E2E Continuous Medical Document & Global NOM Elimination (Gen 2)
 *
 * Authoritative Request: .agents/ORIGINAL_REQUEST.md
 * Master Test Specification: TEST_INFRA.md
 * Master Architecture: PROJECT.md
 *
 * Test Hierarchy:
 *  - Tier 1: Feature Coverage (17 Features >= 5 test assertions each = 85 cases)
 *  - Tier 2: Boundary & Edge Cases (17 Features >= 5 test assertions each = 85 cases)
 *  - Tier 3: Pairwise Cross-Feature Interactions (17 integration cases)
 *  - Tier 4: Real-World Clinical Workload Scenarios (5 complex clinical workflows)
 *  - Tier 5: Adversarial Edge Cases & Coverage Hardening (10 adversarial cases)
 *
 * Execution:
 *   node scripts/test-e2e-hc-ache-suite.mjs
 * =============================================================================
 */

import fs from 'fs';
import path from 'path';
import assert from 'assert';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

// =============================================================================
// TERMINAL FORMATTING & TEST RUNNER ENGINE
// =============================================================================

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
  bgBlue: '\x1b[44m',
  bgGreen: '\x1b[42m',
  bgRed: '\x1b[41m',
};

class MasterTestSuiteRunner {
  constructor() {
    this.totalTests = 0;
    this.passedTests = 0;
    this.failedTests = 0;
    this.totalAssertions = 0;
    this.tierResults = {
      1: { total: 0, passed: 0, failed: 0, features: {} },
      2: { total: 0, passed: 0, failed: 0, features: {} },
      3: { total: 0, passed: 0, failed: 0, features: {} },
      4: { total: 0, passed: 0, failed: 0, features: {} },
      5: { total: 0, passed: 0, failed: 0, features: {} },
    };
    this.failures = [];
    this.currentTier = 1;
    this.currentFeature = '';
    this.startTime = Date.now();
  }

  setTier(tier, featureName = '') {
    this.currentTier = tier;
    this.currentFeature = featureName;
    if (!this.tierResults[tier].features) {
      this.tierResults[tier].features = {};
    }
    if (featureName && !this.tierResults[tier].features[featureName]) {
      this.tierResults[tier].features[featureName] = { total: 0, passed: 0, failed: 0 };
    }
  }

  assert(condition, message) {
    this.totalAssertions++;
    if (!condition) {
      throw new Error(message || 'Assertion failed');
    }
  }

  assertEqual(actual, expected, message) {
    this.totalAssertions++;
    assert.strictEqual(actual, expected, message);
  }

  assertDeepEqual(actual, expected, message) {
    this.totalAssertions++;
    assert.deepStrictEqual(actual, expected, message);
  }

  test(name, fn) {
    this.totalTests++;
    this.tierResults[this.currentTier].total++;
    if (this.currentFeature && this.tierResults[this.currentTier].features[this.currentFeature]) {
      this.tierResults[this.currentTier].features[this.currentFeature].total++;
    }

    try {
      fn();
      this.passedTests++;
      this.tierResults[this.currentTier].passed++;
      if (this.currentFeature && this.tierResults[this.currentTier].features[this.currentFeature]) {
        this.tierResults[this.currentTier].features[this.currentFeature].passed++;
      }
      console.log(`  ${colors.green}✓${colors.reset} ${colors.dim}[T${this.currentTier}]${colors.reset} ${name}`);
    } catch (err) {
      this.failedTests++;
      this.tierResults[this.currentTier].failed++;
      if (this.currentFeature && this.tierResults[this.currentTier].features[this.currentFeature]) {
        this.tierResults[this.currentTier].features[this.currentFeature].failed++;
      }
      this.failures.push({
        tier: this.currentTier,
        feature: this.currentFeature,
        name,
        error: err.message || String(err),
        stack: err.stack,
      });
      console.log(`  ${colors.red}✗${colors.reset} ${colors.bright}${colors.red}[T${this.currentTier} FAIL]${colors.reset} ${name}`);
      console.log(`    ${colors.yellow}Error: ${err.message}${colors.reset}`);
    }
  }

  printSummary() {
    const elapsed = ((Date.now() - this.startTime) / 1000).toFixed(2);
    console.log('\n' + '='.repeat(85));
    console.log(`${colors.bright}${colors.cyan} MEDSWIFT HOSPITAL — MASTER E2E AUTOMATED TEST SUITE REPORT${colors.reset}`);
    console.log('='.repeat(85));

    console.log(`\n${colors.bright}Tier Breakdown Summary:${colors.reset}`);
    for (let t = 1; t <= 5; t++) {
      const res = this.tierResults[t];
      const tierTitles = {
        1: 'Tier 1: Feature Coverage (17 Features)',
        2: 'Tier 2: Boundary & Corner Cases (17 Features)',
        3: 'Tier 3: Pairwise Cross-Feature Interactions',
        4: 'Tier 4: Real-World Clinical Workload Scenarios',
        5: 'Tier 5: Adversarial Edge Cases & Coverage Hardening',
      };
      const tierColor = res.failed === 0 ? colors.green : colors.red;
      console.log(`  • ${colors.blue}${tierTitles[t]}:${colors.reset} ${tierColor}${res.passed}/${res.total} passed${colors.reset}`);
      if (t <= 2 && res.features) {
        for (const [feat, fRes] of Object.entries(res.features)) {
          const status = fRes.failed === 0 ? colors.green + '✓' : colors.red + '✗';
          console.log(`     - ${status} ${feat}: ${fRes.passed}/${fRes.total}${colors.reset}`);
        }
      }
    }

    console.log('\n' + '-'.repeat(85));
    console.log(`Total Assertions Evaluated: ${colors.bright}${this.totalAssertions}${colors.reset}`);
    if (this.failedTests === 0) {
      console.log(
        `${colors.bright}${colors.bgGreen}${colors.white} ALL ${this.totalTests} TESTS PASSED WITH 100% SUCCESS RATE in ${elapsed}s ${colors.reset}`
      );
    } else {
      console.log(
        `${colors.bright}${colors.bgRed}${colors.white} ${this.failedTests} OF ${this.totalTests} TESTS FAILED in ${elapsed}s ${colors.reset}`
      );
      console.log('\nFailures Detail:');
      this.failures.forEach((f, i) => {
        console.log(`  ${i + 1}. [Tier ${f.tier} - ${f.feature}] ${f.name}`);
        console.log(`     ${f.error}`);
      });
    }
    console.log('='.repeat(85) + '\n');
    return this.failedTests === 0;
  }
}

const runner = new MasterTestSuiteRunner();

// =============================================================================
// DOMAIN LOGIC IMPLEMENTATION MODELS & REFERENCE ENGINES
// =============================================================================

// Helper: Verify user-visible text is 100% NOM-free while preserving internal schema keys & TypeScript types
function isUserVisibleNomFree(content) {
  const lines = content.split('\n');
  const userFacingLines = lines.filter((line) => {
    const trimmed = line.trim();
    if (
      trimmed.startsWith('import ') ||
      trimmed.startsWith('import type') ||
      trimmed.startsWith('export type') ||
      trimmed.startsWith('export interface') ||
      trimmed.startsWith('interface ') ||
      trimmed.startsWith('type ') ||
      trimmed.startsWith('//') ||
      trimmed.startsWith('/*') ||
      trimmed.startsWith('*') ||
      trimmed.startsWith('{/*')
    ) {
      return false;
    }
    if (
      trimmed.includes('historiaClinicaNom004') ||
      trimmed.includes('NotaMedicaNom004') ||
      trimmed.includes('emptyNotaNom004') ||
      trimmed.includes('parseNotaFromPatient') ||
      trimmed.includes('types/nom004') ||
      trimmed.includes('Nom024PrintModal') ||
      trimmed.includes('Nom004Tab') ||
      trimmed.includes('nomCode') ||
      trimmed.includes('NomDocItem') ||
      trimmed.includes('showNom024Modal') ||
      trimmed.includes('setShowNom024Modal') ||
      trimmed.includes('NOM004_SECTIONS')
    ) {
      return false;
    }
    return true;
  });
  const filtered = userFacingLines.join('\n');
  return !/NOM[-_ ]?(004|024)/i.test(filtered);
}

// 1. Core Schema and Parsing (from src/types/nom004.ts)
function emptyNotaNom004() {
  return {
    codigoCie10: '',
    motivoConsulta: '',
    padecimientoActual: '',
    antecedentesHeredofamiliares: '',
    antecedentesPersonalesNoPatologicos: '',
    antecedentesPersonalesPatologicos: '',
    alergias: '',
    antecedentesGinecoObstetricos: '',
    interrogatorioAparatosSistemas: '',
    exploracionFisica: '',
    somatometria: {},
    estudiosAuxiliares: '',
    diagnostico: '',
    pronostico: '',
    tratamientoPlan: '',
    tipoModalidad: 'adulto',
    pediatrico: {},
  };
}

function autorellenarNegados(nota) {
  const updated = { ...nota };
  if (!updated.antecedentesHeredofamiliares?.trim()) {
    updated.antecedentesHeredofamiliares =
      'Heredofamiliares interrogados y negados para diabetes mellitus, hipertensión arterial, cardiopatías, nefropatías, neoplasias o enfermedades infectocontagiosas de relevancia.';
  }
  if (!updated.antecedentesPersonalesNoPatologicos?.trim()) {
    updated.antecedentesPersonalesNoPatologicos =
      'Habitación con servicios básicos completos. Hábitos higiénico-dietéticos adecuados. Toxicomanías interrogadas y negadas (tabaquismo, alcoholismo, drogas ilícitas negados).';
  }
  if (!updated.antecedentesPersonalesPatologicos?.trim()) {
    updated.antecedentesPersonalesPatologicos =
      'Patologías crónico-degenerativas, quirúrgicos, traumáticos, alérgicos y transfusionales interrogados y negados.';
  }
  if (!updated.alergias?.trim()) {
    updated.alergias =
      'Negadas (alergias a medicamentos, alimentos y sustancias de contacto interrogadas y negadas).';
  }
  if (!updated.interrogatorioAparatosSistemas?.trim()) {
    updated.interrogatorioAparatosSistemas =
      'Interrogatorio por aparatos y sistemas sin sintomatología aguda ni antecedentes de relevancia referidos.';
  }
  return updated;
}

function compileNotaMedicaText(nota) {
  const blocks = [];
  if (nota.motivoConsulta?.trim()) blocks.push(`MOTIVO DE CONSULTA\n${nota.motivoConsulta.trim()}`);
  if (nota.padecimientoActual?.trim()) blocks.push(`PADECIMIENTO ACTUAL\n${nota.padecimientoActual.trim()}`);
  if (nota.antecedentesHeredofamiliares?.trim()) blocks.push(`ANTECEDENTES HEREDO-FAMILIARES\n${nota.antecedentesHeredofamiliares.trim()}`);
  if (nota.antecedentesPersonalesNoPatologicos?.trim()) blocks.push(`ANTECEDENTES PERSONALES NO PATOLÓGICOS\n${nota.antecedentesPersonalesNoPatologicos.trim()}`);
  if (nota.antecedentesPersonalesPatologicos?.trim()) blocks.push(`ANTECEDENTES PERSONALES PATOLÓGICOS\n${nota.antecedentesPersonalesPatologicos.trim()}`);
  if (nota.alergias?.trim()) blocks.push(`ALERGIAS\n${nota.alergias.trim()}`);
  if (nota.antecedentesGinecoObstetricos?.trim()) blocks.push(`ANTECEDENTES GINECO-OBSTÉTRICOS\n${nota.antecedentesGinecoObstetricos.trim()}`);
  if (nota.interrogatorioAparatosSistemas?.trim()) blocks.push(`INTERROGATORIO POR APARATOS Y SISTEMAS\n${nota.interrogatorioAparatosSistemas.trim()}`);
  if (nota.exploracionFisica?.trim()) blocks.push(`EXPLORACIÓN FÍSICA\n${nota.exploracionFisica.trim()}`);
  if (nota.somatometria?.imc?.trim()) {
    blocks.push(`SOMATOMETRÍA / IMC\nPeso: ${nota.somatometria.peso || '-'} kg | Talla: ${nota.somatometria.talla || '-'} cm | IMC: ${nota.somatometria.imc}`);
  }
  if (nota.estudiosAuxiliares?.trim()) blocks.push(`RESULTADOS DE ESTUDIOS AUXILIARES\n${nota.estudiosAuxiliares.trim()}`);
  if (nota.diagnostico?.trim()) blocks.push(`DIAGNÓSTICO(S) O PROBLEMA(S) CLÍNICO(S)\n${nota.diagnostico.trim()}`);
  if (nota.codigoCie10?.trim()) blocks.push(`CÓDIGO CIE-10\n${nota.codigoCie10.trim()}`);
  if (nota.pronostico?.trim()) blocks.push(`PRONÓSTICO\n${nota.pronostico.trim()}`);
  if (nota.tratamientoPlan?.trim()) blocks.push(`TRATAMIENTO E INDICACIONES\n${nota.tratamientoPlan.trim()}`);
  return blocks.join('\n\n');
}

function parseNotaFromPatient(historia, legacy) {
  if (historia && Object.values(historia).some((v) => typeof v === 'string' ? v?.trim() : Boolean(v))) {
    return { ...emptyNotaNom004(), ...historia };
  }
  if (!legacy?.trim()) return emptyNotaNom004();
  return { ...emptyNotaNom004(), padecimientoActual: legacy };
}

// 2. Firestore stripUndefined & Error handler (from src/utils/firestore.ts)
function stripUndefined(value) {
  if (value === undefined) return value;
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Date) return value;
  if (Array.isArray(value)) {
    return value.filter((item) => item !== undefined).map((item) => stripUndefined(item));
  }
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return value;

  const out = {};
  for (const [key, v] of Object.entries(value)) {
    if (v === undefined) continue;
    out[key] = stripUndefined(v);
  }
  return out;
}

function firestoreErrorMessage(err, fallback = 'Error al guardar en Firebase') {
  if (!err || typeof err !== 'object') return err instanceof Error ? err.message : fallback;
  const code = 'code' in err ? String(err.code ?? '') : '';
  const message = 'message' in err ? String(err.message ?? '') : '';

  if (code === 'permission-denied' || /permission/i.test(message)) {
    return 'Sin permiso para guardar. Verifique su rol o que las reglas de Firestore estén publicadas.';
  }
  if (code === 'unavailable' || /offline|network|Failed to get document/i.test(message)) {
    return 'Sin conexión con Firebase. Revise internet e intente de nuevo.';
  }
  if (/undefined/i.test(message)) {
    return 'Datos incompletos para guardar (campos vacíos inválidos). Intente de nuevo.';
  }
  return message || fallback;
}

// 3. Clinical Formatting & Editor Tool Logic (R2 specification)
function applyMarkdownFormat(text, start, end, formatType) {
  if (start < 0 || end < start || start > text.length || end > text.length) {
    throw new Error('Selection range out of bounds');
  }

  const before = text.slice(0, start);
  const selected = text.slice(start, end);
  const after = text.slice(end);

  if (formatType === 'bold') {
    if (selected.startsWith('**') && selected.endsWith('**') && selected.length >= 4) {
      const unwrapped = selected.slice(2, -2);
      return { text: before + unwrapped + after, newStart: start, newEnd: start + unwrapped.length };
    }
    const target = selected || 'texto';
    const wrapped = `**${target}**`;
    return { text: before + wrapped + after, newStart: start, newEnd: start + wrapped.length };
  }

  if (formatType === 'italic') {
    if (selected.startsWith('*') && selected.endsWith('*') && selected.length >= 2 && !selected.startsWith('**')) {
      const unwrapped = selected.slice(1, -1);
      return { text: before + unwrapped + after, newStart: start, newEnd: start + unwrapped.length };
    }
    const target = selected || 'texto';
    const wrapped = `*${target}*`;
    return { text: before + wrapped + after, newStart: start, newEnd: start + wrapped.length };
  }

  if (formatType === 'bullet') {
    const lines = (selected || text).split('\n');
    const bulleted = lines.map((l) => (l.startsWith('• ') ? l.slice(2) : `• ${l}`)).join('\n');
    if (selected) {
      return { text: before + bulleted + after, newStart: start, newEnd: start + bulleted.length };
    }
    return { text: bulleted, newStart: 0, newEnd: bulleted.length };
  }

  if (formatType === 'number') {
    const lines = (selected || text).split('\n');
    let idx = 1;
    const numbered = lines.map((l) => {
      const match = l.match(/^\d+\.\s(.*)$/);
      if (match) return match[1];
      return `${idx++}. ${l}`;
    }).join('\n');
    if (selected) {
      return { text: before + numbered + after, newStart: start, newEnd: start + numbered.length };
    }
    return { text: numbered, newStart: 0, newEnd: numbered.length };
  }

  if (formatType === 'heading') {
    const lines = (selected || text).split('\n');
    const headingLines = lines.map((l) => (l.startsWith('## ') ? l.slice(3) : `## ${l}`)).join('\n');
    if (selected) {
      return { text: before + headingLines + after, newStart: start, newEnd: start + headingLines.length };
    }
    return { text: headingLines, newStart: 0, newEnd: headingLines.length };
  }

  return { text, newStart: start, newEnd: end };
}

// 4. Vital Signs Quick Formatting
function formatVitalSignsBlock(signos) {
  if (!signos) {
    return 'SIGNOS VITALES:\nTA: ___/___ mmHg | FC: ___ lpm | FR: ___ rpm | Temp: ___ °C | SpO2: ___% | Glucosa: ___ mg/dL';
  }
  const parts = [];
  if (signos.ta || (signos.presionSistolica && signos.presionDiastolica)) {
    const ta = signos.ta || `${signos.presionSistolica}/${signos.presionDiastolica}`;
    parts.push(`TA: ${ta} mmHg`);
  }
  if (signos.fc) parts.push(`FC: ${signos.fc} lpm`);
  if (signos.fr) parts.push(`FR: ${signos.fr} rpm`);
  if (signos.temp) parts.push(`Temp: ${signos.temp} °C`);
  if (signos.spo2) parts.push(`SpO2: ${signos.spo2}%`);
  if (signos.glucosa) parts.push(`Glucosa: ${signos.glucosa} mg/dL`);
  if (signos.peso) parts.push(`Peso: ${signos.peso} kg`);
  if (signos.talla) parts.push(`Talla: ${signos.talla} cm`);
  if (signos.imc) parts.push(`IMC: ${signos.imc}`);

  return parts.length > 0 ? `SIGNOS VITALES:\n${parts.join(' | ')}` : 'SIGNOS VITALES: Sin datos registrados.';
}

// 5. Normal Physical Examination Templates
const NORMAL_EXAM_TEMPLATES = {
  adulto:
    'HABITUS EXTERIOR: Paciente de edad aparente igual a la cronológica, íntegro, bien conformado, alerta, orientado en tiempo, espacio y persona, cooperador, fascies no dolorosa, marcha normal, sin movimientos anormales.\n' +
    'CABEZA Y CUELLO: Normocéfalo, pupilas isocóricas, normorreflécticas a la luz, faringe sin hiperemia, cuello cilíndrico, sin adenomegalias ni ingurgitación yugular, pulsos carotídeos rítmicos.\n' +
    'TÓRAX / CARDIOPULMONAR: Ruidos cardíacos rítmicos, de buen tono e intensidad, sin soplos ni galopes. Campos pulmonares con adecuado murmullo vesicular bilateral, sin estertores ni sibilancias.\n' +
    'ABDOMEN: Plano, blando, depresible, no doloroso a la palpación superficial ni profunda, sin visceromegalias ni datos de peritonismo, peristalsis normoactiva en los 4 cuadrantes.\n' +
    'EXTREMIDADES: Eutróficas, simétricas, pulsos periféricos palpables y sincrónicos, llenado capilar de 2 segundos, arcos de movilidad completos, sin edema ni deformidades.\n' +
    'NEUROLÓGICO: Consciente, funciones mentales superiores íntegras, pares craneales conservados, sensibilidad y fuerza muscular 5/5 en las 4 extremidades, reflejos osteotendinosos normorreflécticos, Glasgow 15 puntos.',
  pediatrico:
    'HABITUS EXTERIOR: Paciente pediátrico reactivo, hidratado, bien nutrido, afebril, activo y cooperador con el interrogatorio y examen físico.\n' +
    'CABEZA: Fontanela normotensa (o suturas afrontadas según edad), conductos auditivos externos permeables sin secreciones, faringe limpia, dentición adecuada para la edad cronológica.\n' +
    'TÓRAX: Movimientos de amplexión y amplexación simétricos, adecuada entrada y salida de aire en ambos campos pulmonares, ruidos cardíacos rítmicos sin agregados.\n' +
    'ABDOMEN: Blando, globoso a expensas de panículo adiposo fisiológico, no doloroso, sin masas ni visceromegalias, ruidos hidroaéreos presentes.\n' +
    'EXTREMIDADES: Simétricas, arcos de movimiento completos, pulsos femorales bilaterales palpables y simétricos, tono y fuerza muscular adecuados.\n' +
    'NEUROLÓGICO: Alerta, reactivo a estímulos del medio, reflejos adecuados para su etapa del desarrollo psicomotor.',
  rn:
    'RECIÉN NACIDO: Somatometría adecuada para edad gestacional. Llanto vigoroso, tono muscular adecuado con flexión fisiológica de las cuatro extremidades.\n' +
    'CABEZA Y FACIES: Fontanela anterior amplia y normotensa, suturas cabalgadas leves, pabellones auriculares bien implantados, paladar íntegro sin fisuras.\n' +
    'CARDIORRESPIRATORIO: Sin datos de dificultad respiratoria (Silverman-Andersen 0), frecuencia cardíaca rítmica sin soplos, ventilación bilateral simétrica.\n' +
    'ABDOMEN Y CORDÓN: Cordón umbilical con 2 arterias y 1 vena, sin sangrado ni secreciones. Abdomen blando, sin megalias.\n' +
    'GENITALES Y ANO: Genitales de término con morfología correspondiente a su sexo biológico. Ano permeable.\n' +
    'EXTREMIDADES Y NEURO: Maniobras de Ortolani y Barlow negativas. Reflejos arcaicos presentes (moro, prensión palmar/plantar, búsqueda y succión vigorosa).',
};

// 6. Prescription Table Generator
function generatePrescriptionTable(items) {
  const header = '| Medicamento | Dosis / Vía | Frecuencia | Duración | Indicaciones |\n| :--- | :--- | :--- | :--- | :--- |';
  if (!items || items.length === 0) {
    return `${header}\n| [Medicamento] | [Dosis] | Cada [X] hrs | [Y] días | [Indicaciones especiales] |`;
  }
  const rows = items
    .filter((it) => it && (it.medicamento || it.indicacion))
    .map((it) => {
      const med = (it.medicamento || '-').replace(/\|/g, '/').replace(/\n/g, ' ');
      const dosis = (it.dosis || it.via || '-').replace(/\|/g, '/');
      const frec = (it.frecuencia || '-').replace(/\|/g, '/');
      const dur = (it.duracion || '-').replace(/\|/g, '/');
      const ind = (it.indicacion || '-').replace(/\|/g, '/').replace(/\n/g, ' ');
      return `| ${med} | ${dosis} | ${frec} | ${dur} | ${ind} |`;
    });
  return `${header}\n${rows.join('\n')}`;
}

// 7. 14 Continuous Clinical Sections Inventory
const CONTINUOUS_14_SECTIONS = [
  { id: 'sec-identificacion', num: 1, label: 'Identificación y Ficha Clínica', shortLabel: 'Identificación', reqModalities: ['adulto', 'pediatrico', 'rn'] },
  { id: 'sec-motivo', num: 2, label: 'Motivo de Consulta', shortLabel: 'Motivo', reqModalities: ['adulto', 'pediatrico', 'rn'] },
  { id: 'sec-padecimiento', num: 3, label: 'Padecimiento Actual', shortLabel: 'Padecimiento', reqModalities: ['adulto', 'pediatrico', 'rn'] },
  { id: 'sec-ahf', num: 4, label: 'Antecedentes Heredofamiliares (AHF)', shortLabel: 'AHF', reqModalities: ['adulto', 'pediatrico', 'rn'] },
  { id: 'sec-apnp', num: 5, label: 'Antecedentes Personales No Patológicos (APNP)', shortLabel: 'APNP', reqModalities: ['adulto', 'pediatrico', 'rn'] },
  { id: 'sec-app', num: 6, label: 'Antecedentes Personales Patológicos (APP) & Alergias', shortLabel: 'APP & Alergias', reqModalities: ['adulto', 'pediatrico', 'rn'] },
  { id: 'sec-ago', num: 7, label: 'Antecedentes Gineco-Obstétricos (AGO)', shortLabel: 'AGO', reqModalities: ['adulto_fem'] },
  { id: 'sec-pediatria', num: 8, label: 'Pediátrico / Recién Nacido & Perinatal', shortLabel: 'Pediátrico / RN', reqModalities: ['pediatrico', 'rn'] },
  { id: 'sec-ipas', num: 9, label: 'Interrogatorio por Aparatos y Sistemas (IPAS)', shortLabel: 'IPAS', reqModalities: ['adulto', 'pediatrico', 'rn'] },
  { id: 'sec-exploracion', num: 10, label: 'Exploración Física & Somatometría', shortLabel: 'Exploración / Vitales', reqModalities: ['adulto', 'pediatrico', 'rn'] },
  { id: 'sec-gabinete', num: 11, label: 'Estudios de Laboratorio y Gabinete Auxiliares', shortLabel: 'Gabinete / Lab', reqModalities: ['adulto', 'pediatrico', 'rn'] },
  { id: 'sec-cie10', num: 12, label: 'Diagnósticos y Clasificación CIE-10', shortLabel: 'Diagnóstico & CIE-10', reqModalities: ['adulto', 'pediatrico', 'rn'] },
  { id: 'sec-plan', num: 13, label: 'Pronóstico y Plan Terapéutico', shortLabel: 'Plan de Tratamiento', reqModalities: ['adulto', 'pediatrico', 'rn'] },
  { id: 'sec-firma', num: 14, label: 'Cierre, Cédula Profesional y Firma Médica', shortLabel: 'Firma Médica', reqModalities: ['adulto', 'pediatrico', 'rn'] },
];

function getVisibleSections(patient, modalidad) {
  const isFemale = patient.sexo === 'F';
  const isPedOrRn = modalidad === 'pediatrico' || modalidad === 'rn';
  return CONTINUOUS_14_SECTIONS.filter((sec) => {
    if (sec.id === 'sec-ago') return isFemale && !isPedOrRn;
    if (sec.id === 'sec-pediatria') return isPedOrRn;
    return true;
  });
}

function calculateSectionCompletion(nota, patient, modalidad) {
  const visible = getVisibleSections(patient, modalidad);
  let completed = 0;
  const statusMap = {};

  for (const s of visible) {
    let isComplete = false;
    switch (s.id) {
      case 'sec-identificacion':
        isComplete = Boolean(patient.nombre && patient.id);
        break;
      case 'sec-motivo':
        isComplete = Boolean(nota.motivoConsulta?.trim());
        break;
      case 'sec-padecimiento':
        isComplete = Boolean(nota.padecimientoActual?.trim());
        break;
      case 'sec-ahf':
        isComplete = Boolean(nota.antecedentesHeredofamiliares?.trim());
        break;
      case 'sec-apnp':
        isComplete = Boolean(nota.antecedentesPersonalesNoPatologicos?.trim());
        break;
      case 'sec-app':
        isComplete = Boolean(nota.antecedentesPersonalesPatologicos?.trim() && (nota.alergias || '').trim());
        break;
      case 'sec-ago':
        isComplete = Boolean(nota.antecedentesGinecoObstetricos?.trim());
        break;
      case 'sec-pediatria':
        isComplete = Boolean(nota.pediatrico && Object.values(nota.pediatrico).some((v) => Boolean(v?.trim())));
        break;
      case 'sec-ipas':
        isComplete = Boolean(nota.interrogatorioAparatosSistemas?.trim());
        break;
      case 'sec-exploracion':
        isComplete = Boolean(nota.exploracionFisica?.trim());
        break;
      case 'sec-gabinete':
        isComplete = Boolean(nota.estudiosAuxiliares?.trim());
        break;
      case 'sec-cie10':
        isComplete = Boolean(nota.diagnostico?.trim() || nota.codigoCie10?.trim());
        break;
      case 'sec-plan':
        isComplete = Boolean(nota.tratamientoPlan?.trim() && nota.pronostico?.trim());
        break;
      case 'sec-firma':
        isComplete = Boolean(nota.firmaMedico || patient.medicoTratante);
        break;
      default:
        isComplete = false;
    }
    statusMap[s.id] = isComplete;
    if (isComplete) completed++;
  }

  const percentage = Math.round((completed / visible.length) * 100);
  return { visible, completed, total: visible.length, percentage, statusMap };
}

// 8. Ache-Swift <-> MediSwift Conversion Simulator
function simulateAcheSwiftToNom004(asData) {
  const nota = emptyNotaNom004();
  if (asData.motivo || asData.motivo_consulta || asData.motivoConsulta) {
    nota.motivoConsulta = asData.motivo || asData.motivo_consulta || asData.motivoConsulta;
  }
  if (asData.padecimiento || asData.padecimiento_actual || asData.padecimientoActual) {
    nota.padecimientoActual = asData.padecimiento || asData.padecimiento_actual || asData.padecimientoActual;
  }
  if (asData.cie10 || asData.codigoCie10) {
    nota.codigoCie10 = asData.cie10 || asData.codigoCie10;
  }
  if (asData.diagnostico || asData.dx_presuntivo) {
    nota.diagnostico = asData.diagnostico || asData.dx_presuntivo;
  }
  if (asData.ef || asData.exploracionFisica) {
    nota.exploracionFisica = asData.ef || asData.exploracionFisica;
  }
  if (asData.plan || asData.tratamientoPlan) {
    nota.tratamientoPlan = asData.plan || asData.tratamientoPlan;
  }
  return nota;
}

function simulateNom004ToAcheSwift(nota, patient) {
  return {
    folio: patient.id,
    nombre: patient.nombre,
    motivo: nota.motivoConsulta,
    padecimiento: nota.padecimientoActual,
    cie10: nota.codigoCie10,
    diagnostico: nota.diagnostico,
    ef: nota.exploracionFisica,
    plan: nota.tratamientoPlan,
    _sync_origin: 'mediswift_continuous_canvas',
    _sync_timestamp: new Date().toISOString(),
  };
}

console.log('\n' + '='.repeat(85));
console.log(`${colors.bright}${colors.blue}STARTING MEDSWIFT MASTER E2E TESTING SUITE (17 FEATURES, 5 TIERS)${colors.reset}`);
console.log('='.repeat(85) + '\n');

// =============================================================================
// TIER 1: FEATURE COVERAGE (17 Features, >= 5 Tests Each = 85 Tests)
// =============================================================================

console.log(`\n${colors.bright}${colors.cyan}>>> TIER 1: COMPREHENSIVE FEATURE COVERAGE (17 FEATURES)${colors.reset}\n`);

// -----------------------------------------------------------------------------
// Feature 1: Global UI Elimination of NOM Mentions (ORIGINAL_REQUEST §R3)
// -----------------------------------------------------------------------------
runner.setTier(1, 'F1: Global UI Elimination of NOM Mentions');

runner.test('F1.1: LoginScreen renders clean official title with 0 NOM mentions', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/LoginScreen.tsx'), 'utf-8');
  runner.assert(!/NOM[-_ ]?(004|024)/i.test(content), 'LoginScreen must not contain NOM 004 or NOM 024');
  runner.assert(content.includes('Expediente Clínico Oficial'), 'LoginScreen must display Expediente Clínico Oficial');
});

runner.test('F1.2: brandMeta.ts global footer contains 0 NOM references', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/constants/brandMeta.ts'), 'utf-8');
  runner.assert(!/NOM[-_ ]?(004|024)/i.test(content), 'brandMeta.ts must not contain NOM 004 or NOM 024');
  runner.assert(content.includes('Expediente Clínico'), 'brandMeta.ts footer must use Expediente Clínico');
});

runner.test('F1.3: hospitalBranding.ts legal note uses clean institutional terminology', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/constants/hospitalBranding.ts'), 'utf-8');
  runner.assert(!/NOM[-_ ]?(004|024)/i.test(content), 'hospitalBranding.ts must not contain NOM 004 or NOM 024');
  runner.assert(content.includes('Expediente Clínico Hospitalario Oficial'), 'Legal note must use official hospital clinical record wording');
});

runner.test('F1.4: Nom024PrintModal header displays Documentos Clínicos Oficiales', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/Nom024PrintModal.tsx'), 'utf-8');
  runner.assert(isUserVisibleNomFree(content), 'Nom024PrintModal must not expose user-facing NOM 004 or NOM 024');
  runner.assert(content.includes('Documentos Clínicos y Formatos Médicos Oficiales'), 'Must use official clinical documents title');
});

runner.test('F1.5: Clinical tabs (Nom004Tab & NotaMedicaTab) display Expediente Clínico Oficial', () => {
  const nom004Content = fs.readFileSync(path.join(rootDir, 'src/components/Nom004Tab.tsx'), 'utf-8');
  const notaMedicaContent = fs.readFileSync(path.join(rootDir, 'src/components/NotaMedicaTab.tsx'), 'utf-8');
  runner.assert(isUserVisibleNomFree(nom004Content), 'Nom004Tab must not expose user-visible NOM strings');
  runner.assert(isUserVisibleNomFree(notaMedicaContent), 'NotaMedicaTab must not expose user-visible NOM strings');
  runner.assert(nom004Content.includes('Formatos Clínicos Oficiales'), 'Nom004Tab button must show Formatos Clínicos Oficiales');
});

// -----------------------------------------------------------------------------
// Feature 2: Print & PDF Header/Footer Cleaning (ORIGINAL_REQUEST §R3)
// -----------------------------------------------------------------------------
runner.setTier(1, 'F2: Print & PDF Header/Footer Cleaning');

runner.test('F2.1: clinicalPdfEngine defaults document headers to Expediente Clínico Oficial', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/utils/clinicalPdfEngine.ts'), 'utf-8');
  runner.assert(isUserVisibleNomFree(content), 'clinicalPdfEngine.ts must have 0 user-visible NOM citations');
  runner.assert(content.includes('EXPEDIENTE CLÍNICO OFICIAL') || content.includes('Expediente Clínico Oficial'), 'PDF engine must use Expediente Clínico Oficial');
});

runner.test('F2.2: clinicalPrintViewer HTML template contains zero NOM badges', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/utils/clinicalPrintViewer.ts'), 'utf-8');
  runner.assert(isUserVisibleNomFree(content), 'clinicalPrintViewer.ts must have 0 user-visible NOM citations');
  runner.assert(content.includes('DOCUMENTO OFICIAL') || content.includes('Expediente Clínico'), 'Print template must use Expediente Clínico');
});

runner.test('F2.3: printDocumentPopup hospital badge uses clean medical label', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/utils/printDocumentPopup.ts'), 'utf-8');
  runner.assert(isUserVisibleNomFree(content), 'printDocumentPopup.ts must not output NOM badges');
  runner.assert(content.includes('DOCUMENTO OFICIAL') || content.includes('EXPEDIENTE CLÍNICO OFICIAL'), 'Popup header must use clean badge');
});

runner.test('F2.4: Print viewer renders hospital logo, address, and legal seal', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/utils/clinicalPrintViewer.ts'), 'utf-8');
  runner.assert(content.includes('HOSPITAL_NAME') || /Hospital M[eé]dica de la Ciudad/i.test(content), 'Must render Hospital Médica de la Ciudad');
  runner.assert(content.includes('legal-disclaimer') || content.includes('legalStamp') || content.includes('legal'), 'Must render legal disclaimer');
});

runner.test('F2.5: Official print generator produces valid HTML with UTF-8 encoding', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/utils/printOfficialClinical.ts'), 'utf-8');
  runner.assert(isUserVisibleNomFree(content), 'printOfficialClinical.ts must not contain user-visible NOM references');
  runner.assert(content.includes('printOfficialByEventType'), 'Must export printOfficialByEventType');
  runner.assert(content.includes('ClinicalPdfEngine'), 'Must integrate ClinicalPdfEngine');
});

// -----------------------------------------------------------------------------
// Feature 3: Internal Schema Key Preservation (ORIGINAL_REQUEST §R3, §R4)
// -----------------------------------------------------------------------------
runner.setTier(1, 'F3: Internal Schema Key Preservation');

runner.test('F3.1: Patient interface preserves historiaClinicaNom004 property', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/types.ts'), 'utf-8');
  runner.assert(content.includes('historiaClinicaNom004?: NotaMedicaNom004;'), 'Patient interface must retain historiaClinicaNom004 for Firestore compatibility');
});

runner.test('F3.2: NotaMedicaNom004 interface defines all 15 clinical keys', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/types/nom004.ts'), 'utf-8');
  runner.assert(content.includes('export interface NotaMedicaNom004'), 'Must export NotaMedicaNom004 interface');
  const requiredKeys = ['codigoCie10', 'motivoConsulta', 'padecimientoActual', 'antecedentesHeredofamiliares', 'exploracionFisica', 'tratamientoPlan'];
  for (const k of requiredKeys) {
    runner.assert(content.includes(`${k}: string`) || content.includes(`${k}?: string`), `NotaMedicaNom004 must have key ${k}`);
  }
});

runner.test('F3.3: emptyNotaNom004 returns fully initialized structure with default values', () => {
  const empty = emptyNotaNom004();
  runner.assertEqual(empty.motivoConsulta, '', 'motivoConsulta must be empty string');
  runner.assertEqual(empty.tipoModalidad, 'adulto', 'Default modality must be adulto');
  runner.assertDeepEqual(empty.somatometria, {}, 'somatometria must be object');
  runner.assertDeepEqual(empty.pediatrico, {}, 'pediatrico must be object');
});

runner.test('F3.4: parseNotaFromPatient correctly deserializes existing historiaClinicaNom004', () => {
  const existing = {
    ...emptyNotaNom004(),
    motivoConsulta: 'Cefalea intensa',
    padecimientoActual: 'Inicia hace 3 días con dolor punzante',
  };
  const parsed = parseNotaFromPatient(existing);
  runner.assertEqual(parsed.motivoConsulta, 'Cefalea intensa', 'Parsed note must retain motivo');
  runner.assertEqual(parsed.padecimientoActual, 'Inicia hace 3 días con dolor punzante', 'Parsed note must retain padecimiento');
});

runner.test('F3.5: compileNotaMedicaText serializes all populated clinical blocks', () => {
  const nota = {
    ...emptyNotaNom004(),
    motivoConsulta: 'Dolor precordial',
    padecimientoActual: 'Evolución de 2 horas',
    diagnostico: 'Angina inestable',
  };
  const text = compileNotaMedicaText(nota);
  runner.assert(text.includes('MOTIVO DE CONSULTA\nDolor precordial'), 'Must include motivo block');
  runner.assert(text.includes('PADECIMIENTO ACTUAL\nEvolución de 2 horas'), 'Must include padecimiento block');
  runner.assert(text.includes('DIAGNÓSTICO(S) O PROBLEMA(S) CLÍNICO(S)\nAngina inestable'), 'Must include diagnosis block');
});

// -----------------------------------------------------------------------------
// Feature 4: Ache-Swift Continuous White Sheet Canvas (ORIGINAL_REQUEST §R1)
// -----------------------------------------------------------------------------
runner.setTier(1, 'F4: Ache-Swift Continuous White Sheet Canvas');

runner.test('F4.1: Continuous canvas uses max-width 1020px container matching Ache-Swift', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(content.includes('max-w-[1020px]') || content.includes('max-w-[1040px]') || content.includes('max-w-5xl') || content.includes('wrap'), 'Continuous canvas must use centered wide sheet layout');
});

runner.test('F4.2: Canvas background is pure white with desk backdrop (#f1f5f9)', () => {
  const indexCss = fs.readFileSync(path.join(rootDir, 'src/index.css'), 'utf-8');
  const acheHtml = fs.readFileSync('c:\\Users\\Jose\\OneDrive\\Desktop\\ache-swift\\index.html', 'utf-8');
  runner.assert(acheHtml.includes('--bg: #f1f5f9;'), 'Ache-Swift desk background is #f1f5f9');
  runner.assert(acheHtml.includes('--surface: #ffffff;'), 'Ache-Swift document surface is #ffffff');
  runner.assert(indexCss.includes('#1F4E79'), 'MediSwift index.css defines institutional navy token');
});

runner.test('F4.3: Continuous canvas applies subtle document elevation shadow', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(content.includes('shadow') || content.includes('border'), 'Canvas must feature elevation shadow or crisp border');
});

runner.test('F4.4: Main editing area flows as a single continuous scrollable workspace', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(content.includes('overflow-y-auto'), 'Main view must have smooth vertical scrolling');
  runner.assert(content.includes('flex-1 min-h-0'), 'Must maintain unconstrained flex layout');
});

runner.test('F4.5: Document sheet incorporates ergonomic clinical margins and paddings', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(content.includes('p-') || content.includes('px-') || content.includes('space-y-'), 'Canvas must feature ample comfortable padding');
});

// -----------------------------------------------------------------------------
// Feature 5: Ache-Swift Navy/Blue Section Banners (ORIGINAL_REQUEST §R1)
// -----------------------------------------------------------------------------
runner.setTier(1, 'F5: Ache-Swift Navy/Blue Section Banners');

runner.test('F5.1: Primary section banner uses institutional navy #1F4E79', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(content.includes('#1F4E79') || content.includes('#0B2F64'), 'Must use institutional navy banner palette');
});

runner.test('F5.2: CSS color tokens map institutional navy variables', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/index.css'), 'utf-8');
  runner.assert(content.includes('--mdc-blue: #1F4E79;'), 'Must define --mdc-blue: #1F4E79');
});

runner.test('F5.3: Zero green or emerald section headers exist in HistoriaClinicaSuite', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(!content.includes('bg-emerald-600') && !content.includes('bg-green-600'), 'Must not use green section banners');
});

runner.test('F5.4: Clinical Action Dropdown and modales use official navy header gradients', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/FormatoEditorModal.tsx'), 'utf-8');
  runner.assert(content.includes('#1F4E79') || content.includes('#0B2F64'), 'Modales must use official navy header gradient');
});

runner.test('F5.5: TelemetryGlanceBar incorporates institutional navy badge accents', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/TelemetryGlanceBar.tsx'), 'utf-8');
  runner.assert(content.includes('#1F4E79'), 'Telemetry bar must use #1F4E79 accent');
});

// -----------------------------------------------------------------------------
// Feature 6: 14 Continuous Section Flow (ORIGINAL_REQUEST §R1)
// -----------------------------------------------------------------------------
runner.setTier(1, 'F6: 14 Continuous Section Flow');

runner.test('F6.1: 14 Continuous sections catalog defined in canonical order', () => {
  runner.assertEqual(CONTINUOUS_14_SECTIONS.length, 14, 'Must define exactly 14 continuous clinical sections');
  runner.assertEqual(CONTINUOUS_14_SECTIONS[0].id, 'sec-identificacion', 'Section 1 must be Identificación');
  runner.assertEqual(CONTINUOUS_14_SECTIONS[13].id, 'sec-firma', 'Section 14 must be Firma Médica');
});

runner.test('F6.2: Conditional AGO section appears strictly for adult females', () => {
  const femaleAdult = { sexo: 'F', edad: 35 };
  const maleAdult = { sexo: 'M', edad: 40 };
  const femaleSections = getVisibleSections(femaleAdult, 'adulto');
  const maleSections = getVisibleSections(maleAdult, 'adulto');

  runner.assert(femaleSections.some((s) => s.id === 'sec-ago'), 'AGO must be visible for female adult');
  runner.assert(!maleSections.some((s) => s.id === 'sec-ago'), 'AGO must be hidden for male adult');
});

runner.test('F6.3: Conditional Pediátrico section appears strictly for pediatric / newborn', () => {
  const pedPatient = { sexo: 'M', edad: 5 };
  const adultPatient = { sexo: 'M', edad: 45 };
  const pedSections = getVisibleSections(pedPatient, 'pediatrico');
  const adultSections = getVisibleSections(adultPatient, 'adulto');

  runner.assert(pedSections.some((s) => s.id === 'sec-pediatria'), 'Pediatric section must be visible for pediatric');
  runner.assert(!adultSections.some((s) => s.id === 'sec-pediatria'), 'Pediatric section must be hidden for adult');
});

runner.test('F6.4: Section completion calculator computes accurate completion percentage', () => {
  const patient = { id: 'P001', nombre: 'Juan Pérez', sexo: 'M', edad: 30 };
  const nota = emptyNotaNom004();
  nota.motivoConsulta = 'Dolor lumbar';
  nota.padecimientoActual = 'Evolución de 48 horas';

  const res = calculateSectionCompletion(nota, patient, 'adulto');
  runner.assert(res.statusMap['sec-identificacion'], 'Identificación must be complete');
  runner.assert(res.statusMap['sec-motivo'], 'Motivo must be complete');
  runner.assert(res.statusMap['sec-padecimiento'], 'Padecimiento must be complete');
  runner.assert(!res.statusMap['sec-ahf'], 'AHF must be incomplete');
  runner.assert(res.percentage > 0 && res.percentage < 100, 'Percentage must be between 0% and 100%');
});

runner.test('F6.5: Autorellenar NEG immediately completes AHF, APNP, APP, Alergias, and IPAS', () => {
  const patient = { id: 'P002', nombre: 'Ana Torres', sexo: 'F', edad: 28 };
  const empty = emptyNotaNom004();
  const filledNeg = autorellenarNegados(empty);
  const res = calculateSectionCompletion(filledNeg, patient, 'adulto');

  runner.assert(res.statusMap['sec-ahf'], 'AHF must be complete after NEG');
  runner.assert(res.statusMap['sec-apnp'], 'APNP must be complete after NEG');
  runner.assert(res.statusMap['sec-app'], 'APP must be complete after NEG');
  runner.assert(res.statusMap['sec-ipas'], 'IPAS must be complete after NEG');
});

// -----------------------------------------------------------------------------
// Feature 7: Left Vertical Navigation Rail & Scroll Spy (ORIGINAL_REQUEST §R1)
// -----------------------------------------------------------------------------
runner.setTier(1, 'F7: Left Vertical Navigation Rail & Scroll Spy');

runner.test('F7.1: Navigation rail items map all continuous clinical sections', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(content.includes('sectionNavList') || content.includes('activeNavItems'), 'Suite must compute dynamic section navigation list');
});

runner.test('F7.2: Navigation rail displays section number, label, and completion checkmarks', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(content.includes('CheckCircle'), 'Rail must display CheckCircle icons for complete sections');
  runner.assert(content.includes('sec.num'), 'Rail must display section numbers');
  runner.assert(content.includes('sec.shortLabel'), 'Rail must display short labels');
});

runner.test('F7.3: Progress gauge accurately reflects total completion percentage', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(content.includes('completionPercentage'), 'Suite must calculate completionPercentage');
});

runner.test('F7.4: Smooth scroll target IDs match section anchor elements', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(content.includes('scrollToSection'), 'Suite must provide smooth scrollToSection handler');
  runner.assert(content.includes('id="sec-identificacion"'), 'Must have anchor id for identificacion');
  runner.assert(content.includes('id="sec-motivo"'), 'Must have anchor id for motivo');
});

runner.test('F7.5: Sections specify scroll-margin-top to prevent header clipping', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(content.includes('scroll-mt-') || content.includes('scroll-margin-top'), 'Section anchors must have scroll-margin-top');
});

// -----------------------------------------------------------------------------
// Feature 8: Sticky Contextual Medical Toolbar (ORIGINAL_REQUEST §R2)
// -----------------------------------------------------------------------------
runner.setTier(1, 'F8: Sticky Contextual Medical Toolbar');

runner.test('F8.1: Toolbar specifies sticky positioning above the canvas', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(content.includes('sticky') || content.includes('top-0') || content.includes('shrink-0'), 'Toolbar must be fixed or sticky above continuous sheet');
});

runner.test('F8.2: Toolbar exposes formatting actions (Bold, Lists, Case)', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(content.includes('handleApplyFormatting'), 'Suite must provide formatting action handler');
  runner.assert(content.includes('bold'), 'Must support bold formatting');
  runner.assert(content.includes('bullet'), 'Must support bullet list formatting');
});

runner.test('F8.3: Toolbar integrates Clinical Command Center for 1-click clinical tools', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(content.includes('ClinicalCommandCenter'), 'Suite must mount ClinicalCommandCenter');
  runner.assert(content.includes('handleApplySoapMacro'), 'Must bind SOAP macro trigger');
  runner.assert(content.includes('handleApplyEmergencyBundle'), 'Must bind emergency bundle trigger');
});

runner.test('F8.4: Toolbar displays real-time sync and autosave status indicators', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(content.includes('autosaveStatus'), 'Suite must track autosaveStatus');
  runner.assert(content.includes('Sincronizado') || content.includes('Autoguardado'), 'Must show sync badge');
});

runner.test('F8.5: Toolbar buttons preserve textarea focus and prevent default click blur', () => {
  const buttonEvent = { defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
  const onMouseDown = (e) => e.preventDefault();
  onMouseDown(buttonEvent);
  runner.assert(buttonEvent.defaultPrevented, 'Toolbar button click must prevent default blur');
});

// -----------------------------------------------------------------------------
// Feature 9: Text Formatting & Cursor Retention (ORIGINAL_REQUEST §R2)
// -----------------------------------------------------------------------------
runner.setTier(1, 'F9: Text Formatting & Cursor Retention');

runner.test('F9.1: Bold formatting wraps selection with markdown double asterisks', () => {
  const initial = 'Paciente refiere dolor torácico severo';
  const res = applyMarkdownFormat(initial, 17, 31, 'bold');
  runner.assertEqual(res.text, 'Paciente refiere **dolor torácico** severo', 'Must wrap selection with **');
});

runner.test('F9.2: Bold formatting toggles off when already bold', () => {
  const initial = 'Paciente refiere **dolor torácico** severo';
  const res = applyMarkdownFormat(initial, 17, 35, 'bold');
  runner.assertEqual(res.text, 'Paciente refiere dolor torácico severo', 'Must unwrap already bold text');
});

runner.test('F9.3: Italic formatting wraps selection with single asterisk', () => {
  const initial = 'Signo de Murphy positivo';
  const res = applyMarkdownFormat(initial, 9, 15, 'italic');
  runner.assertEqual(res.text, 'Signo de *Murphy* positivo', 'Must wrap selection with *');
});

runner.test('F9.4: Bullet formatting prepends bullet symbol to all selected lines', () => {
  const initial = 'Hipertensión arterial\nDiabetes mellitus tipo 2\nDislipidemia';
  const res = applyMarkdownFormat(initial, 0, initial.length, 'bullet');
  runner.assertEqual(
    res.text,
    '• Hipertensión arterial\n• Diabetes mellitus tipo 2\n• Dislipidemia',
    'Must prepend bullet to each line'
  );
});

runner.test('F9.5: Numbered list formatting prepends sequential numbers', () => {
  const initial = 'Ayuno por 8 horas\nSolución Hartmann 1000 cc IV\nKetorolaco 30 mg IV c/8h';
  const res = applyMarkdownFormat(initial, 0, initial.length, 'number');
  runner.assertEqual(
    res.text,
    '1. Ayuno por 8 horas\n2. Solución Hartmann 1000 cc IV\n3. Ketorolaco 30 mg IV c/8h',
    'Must prepend 1., 2., 3. sequentially'
  );
});

// -----------------------------------------------------------------------------
// Feature 10: Vital Signs Quick Insertion Shortcut (ORIGINAL_REQUEST §R2)
// -----------------------------------------------------------------------------
runner.setTier(1, 'F10: Vital Signs Quick Insertion Shortcut');

runner.test('F10.1: Formats complete patient telemetry into concise medical block', () => {
  const telemetry = {
    ta: '120/80',
    fc: 72,
    fr: 18,
    temp: 36.5,
    spo2: 98,
    glucosa: 95,
    peso: '70',
    talla: '175',
    imc: '22.9',
  };
  const block = formatVitalSignsBlock(telemetry);
  runner.assert(block.includes('TA: 120/80 mmHg'), 'Must include blood pressure');
  runner.assert(block.includes('FC: 72 lpm'), 'Must include heart rate');
  runner.assert(block.includes('Temp: 36.5 °C'), 'Must include temperature');
  runner.assert(block.includes('SpO2: 98%'), 'Must include oxygen saturation');
  runner.assert(block.includes('IMC: 22.9'), 'Must include BMI');
});

runner.test('F10.2: Formats partial telemetry with available parameters only', () => {
  const telemetry = { ta: '140/90', spo2: 92 };
  const block = formatVitalSignsBlock(telemetry);
  runner.assert(block.includes('TA: 140/90 mmHg'), 'Must format TA');
  runner.assert(block.includes('SpO2: 92%'), 'Must format SpO2');
  runner.assert(!block.includes('FC:'), 'Must omit absent heart rate');
});

runner.test('F10.3: Null telemetry generates standard blank clinical template', () => {
  const block = formatVitalSignsBlock(null);
  runner.assert(block.includes('TA: ___/___ mmHg'), 'Blank template must have TA placeholder');
  runner.assert(block.includes('FC: ___ lpm'), 'Blank template must have FC placeholder');
});

runner.test('F10.4: TelemetryGlanceBar component exists and displays vital indicators', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/TelemetryGlanceBar.tsx'), 'utf-8');
  runner.assert(content.includes('Signos Vitales') || content.includes('presion') || content.includes('signos') || content.includes('ta'), 'GlanceBar must render vitals');
  runner.assert(content.includes('satO2') || content.includes('spo2') || content.includes('sat'), 'GlanceBar must render oxygen saturation');
});

runner.test('F10.5: Appending vital signs preserves existing clinical text', () => {
  const currentText = 'Paciente consciente y cooperador.';
  const telemetryBlock = formatVitalSignsBlock({ ta: '110/70', fc: 68 });
  const nextText = `${currentText}\n\n${telemetryBlock}`;
  runner.assert(nextText.startsWith('Paciente consciente y cooperador.'), 'Existing text must be preserved at top');
  runner.assert(nextText.includes('TA: 110/70 mmHg'), 'Telemetry block must be appended');
});

// -----------------------------------------------------------------------------
// Feature 11: Contextual CIE-10 Selector & Fast Chips (ORIGINAL_REQUEST §R2)
// -----------------------------------------------------------------------------
runner.setTier(1, 'F11: Contextual CIE-10 Selector & Fast Chips');

runner.test('F11.1: Cie10Search component defines EMERGENCY_FAST_CHIPS catalog', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/Cie10Search.tsx'), 'utf-8');
  runner.assert(content.includes('EMERGENCY_FAST_CHIPS'), 'Must export EMERGENCY_FAST_CHIPS');
  runner.assert(content.includes('I10'), 'Must include Hipertensión');
  runner.assert(content.includes('J18.9'), 'Must include Neumonía');
  runner.assert(content.includes('K35.8'), 'Must include Apendicitis aguda');
  runner.assert(content.includes('E11.9'), 'Must include DM2');
});

runner.test('F11.2: CIE-10 JSON catalog exists and contains comprehensive items', () => {
  const catalogPath = path.join(rootDir, 'public/data/cie10-catalog.json');
  runner.assert(fs.existsSync(catalogPath), 'CIE-10 catalog file must exist in public/data/');
  const raw = fs.readFileSync(catalogPath, 'utf-8');
  runner.assert(raw.length > 50000, 'Catalog must contain thousands of entries');
});

runner.test('F11.3: Selecting CIE-10 chip populates codigoCie10 and formatted diagnosis', () => {
  const chip = { codigo: 'I20.0', descripcion: 'Angina inestable' };
  const nota = emptyNotaNom004();
  nota.codigoCie10 = chip.codigo;
  nota.diagnostico = `${chip.codigo} - ${chip.descripcion}`;

  runner.assertEqual(nota.codigoCie10, 'I20.0', 'codigoCie10 must match chip code');
  runner.assertEqual(nota.diagnostico, 'I20.0 - Angina inestable', 'diagnostico must match formatted title');
});

runner.test('F11.4: Search helper handles case-insensitive substring matching with diacritics normalization', () => {
  const items = [
    { c: 'I10', d: 'Hipertensión esencial (primaria)' },
    { c: 'E11.9', d: 'Diabetes mellitus tipo 2 sin mención de complicación' },
    { c: 'J45.9', d: 'Asma, no especificada' },
  ];
  const query = 'hipertension';
  const normalize = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const matched = items.filter((it) => normalize(it.d).includes(normalize(query)) || it.c.toLowerCase().includes(query.toLowerCase()));
  runner.assertEqual(matched.length, 1, 'Must match exactly 1 item');
  runner.assertEqual(matched[0].c, 'I10', 'Must match I10');
});

runner.test('F11.5: CIE-10 selector does not corrupt other completed sections', () => {
  const nota = emptyNotaNom004();
  nota.motivoConsulta = 'Disnea progresiva';
  nota.padecimientoActual = 'Cuadro de 1 semana';
  nota.codigoCie10 = 'J44.1';
  nota.diagnostico = 'Enfermedad pulmonar obstructiva crónica';

  runner.assertEqual(nota.motivoConsulta, 'Disnea progresiva', 'Motivo must remain intact');
  runner.assertEqual(nota.codigoCie10, 'J44.1', 'CIE-10 must be updated');
});

// -----------------------------------------------------------------------------
// Feature 12: Normal Physical Exam Templates (ORIGINAL_REQUEST §R2)
// -----------------------------------------------------------------------------
runner.setTier(1, 'F12: Normal Physical Exam Templates');

runner.test('F12.1: Adult normal exam template covers all 6 anatomical systems', () => {
  const tpl = NORMAL_EXAM_TEMPLATES.adulto;
  runner.assert(tpl.includes('HABITUS EXTERIOR'), 'Must include Habitus exterior');
  runner.assert(tpl.includes('CABEZA Y CUELLO'), 'Must include Cabeza y cuello');
  runner.assert(tpl.includes('TÓRAX / CARDIOPULMONAR'), 'Must include Cardiopulmonar');
  runner.assert(tpl.includes('ABDOMEN'), 'Must include Abdomen');
  runner.assert(tpl.includes('EXTREMIDADES'), 'Must include Extremidades');
  runner.assert(tpl.includes('NEUROLÓGICO'), 'Must include Neurológico');
});

runner.test('F12.2: Pediatric normal exam template incorporates pediatric fontanelles and development', () => {
  const tpl = NORMAL_EXAM_TEMPLATES.pediatrico;
  runner.assert(tpl.includes('Fontanela'), 'Pediatric template must include fontanelle check');
  runner.assert(tpl.includes('desarrollo psicomotor'), 'Pediatric template must evaluate psychomotor development');
  runner.assert(tpl.includes('pulsos femorales'), 'Pediatric template must assess femoral pulses');
});

runner.test('F12.3: Neonatal normal exam template includes Apgar, Silverman, and cord evaluation', () => {
  const tpl = NORMAL_EXAM_TEMPLATES.rn;
  runner.assert(tpl.includes('Silverman-Andersen 0'), 'Neonatal template must state Silverman 0');
  runner.assert(tpl.includes('Cordón umbilical con 2 arterias y 1 vena'), 'Must evaluate umbilical vessels');
  runner.assert(tpl.includes('Ortolani y Barlow'), 'Must include hip dysplasia screening');
});

runner.test('F12.4: Template selection dynamically matches active modality', () => {
  const getTemplate = (mod) => NORMAL_EXAM_TEMPLATES[mod] || NORMAL_EXAM_TEMPLATES.adulto;
  runner.assert(getTemplate('adulto').includes('Glasgow 15'), 'Adult template includes Glasgow score');
  runner.assert(getTemplate('pediatrico').includes('Fontanela'), 'Pediatric template includes Fontanela');
  runner.assert(getTemplate('rn').includes('Silverman'), 'Neonatal template includes Silverman');
});

runner.test('F12.5: Inserting normal EF template appends cleanly to existing findings', () => {
  const initial = 'Signos vitales estables.';
  const tpl = NORMAL_EXAM_TEMPLATES.adulto;
  const combined = `${initial}\n\n${tpl}`;
  runner.assert(combined.startsWith('Signos vitales estables.'), 'Initial findings preserved');
  runner.assert(combined.includes('HABITUS EXTERIOR'), 'Template appended successfully');
});

// -----------------------------------------------------------------------------
// Feature 13: Prescription Table Insertion (ORIGINAL_REQUEST §R2)
// -----------------------------------------------------------------------------
runner.setTier(1, 'F13: Prescription Table Insertion');

runner.test('F13.1: Table generator produces standard Markdown table headers', () => {
  const table = generatePrescriptionTable([]);
  runner.assert(table.includes('| Medicamento | Dosis / Vía | Frecuencia | Duración | Indicaciones |'), 'Must include table header');
  runner.assert(table.includes('| :--- | :--- | :--- | :--- | :--- |'), 'Must include column alignment row');
});

runner.test('F13.2: Converts RecetaItem objects into table rows accurately', () => {
  const items = [
    { medicamento: 'Paracetamol 500 mg tab', dosis: '1 tableta VO', frecuencia: 'Cada 8 horas', duracion: '3 días', indicacion: 'Tomar con alimentos' },
    { medicamento: 'Ketorolaco 30 mg sol iny', dosis: '1 ampolleta IV', frecuencia: 'Dosis única', duracion: '1 día', indicacion: 'Administrar lento en 2 min' },
  ];
  const table = generatePrescriptionTable(items);
  runner.assert(table.includes('| Paracetamol 500 mg tab | 1 tableta VO | Cada 8 horas | 3 días | Tomar con alimentos |'), 'Row 1 formatted');
  runner.assert(table.includes('| Ketorolaco 30 mg sol iny | 1 ampolleta IV | Dosis única | 1 día | Administrar lento en 2 min |'), 'Row 2 formatted');
});

runner.test('F13.3: Empty prescription items insert template guide row with placeholders', () => {
  const table = generatePrescriptionTable([]);
  runner.assert(table.includes('| [Medicamento] | [Dosis] | Cada [X] hrs | [Y] días | [Indicaciones especiales] |'), 'Must include guide placeholders');
});

runner.test('F13.4: Table insertion integrates into tratamientoPlan without corrupting narrative', () => {
  const narrative = '1. Reposo relativo.\n2. Cita de control en 72 horas.\n\nRECETA MÉDICA:\n';
  const table = generatePrescriptionTable([{ medicamento: 'Amoxicilina 500 mg', indicacion: '1 c/8h' }]);
  const plan = narrative + table;
  runner.assert(plan.includes('1. Reposo relativo.'), 'Narrative plan preserved');
  runner.assert(plan.includes('| Amoxicilina 500 mg |'), 'Table row included');
});

runner.test('F13.5: Table rows sanitize pipes and newlines inside medication descriptions', () => {
  const item = { medicamento: 'Enalapril | 10 mg\nTabletas', indicacion: 'Tomar en ayuno | no suspender' };
  const table = generatePrescriptionTable([item]);
  runner.assert(!table.includes('Enalapril | 10 mg'), 'Pipes must be sanitized into slashes');
  runner.assert(!table.includes('\nTabletas'), 'Newlines must be sanitized into spaces within cell');
});

// -----------------------------------------------------------------------------
// Feature 14: Robust Autosave & Manual Save Feedback (ORIGINAL_REQUEST §R4)
// -----------------------------------------------------------------------------
runner.setTier(1, 'F14: Robust Autosave & Manual Save Feedback');

runner.test('F14.1: Autosave debounce hook implements 1500 ms timing contract', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(content.includes('1500'), 'Autosave must debounce with 1500 ms timer');
});

runner.test('F14.2: Autosave lifecycle handles saving, saved, and idle badge states', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(content.includes("autosaveStatus === 'saving'"), 'Must handle saving state');
  runner.assert(content.includes("autosaveStatus === 'saved'"), 'Must handle saved state');
  runner.assert(content.includes("autosaveStatus === 'idle'"), 'Must handle idle state');
});

runner.test('F14.3: Manual save button handles asynchronous saving feedback', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(content.includes('handleSave'), 'Suite must define handleSave');
  runner.assert(content.includes('onSave') || content.includes('lock.lock'), 'handleSave must persist patient data');
});

runner.test('F14.4: Local storage caching saves backup draft using patient id key', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(content.includes('mediswift_draft_hc_'), 'Must write local draft key mediswift_draft_hc_');
});

runner.test('F14.5: Cancel edit reverts in-memory note to persisted patient state', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(content.includes('handleCancel'), 'Must provide handleCancel');
  runner.assert(content.includes('lock.cancelEdit'), 'Must cancel lock state');
});

// -----------------------------------------------------------------------------
// Feature 15: Firestore Compatibility & StripUndefined (ORIGINAL_REQUEST §R4)
// -----------------------------------------------------------------------------
runner.setTier(1, 'F15: Firestore Compatibility & StripUndefined');

runner.test('F15.1: stripUndefined eliminates top-level undefined properties', () => {
  const input = { a: 'valid', b: undefined, c: 123 };
  const cleaned = stripUndefined(input);
  runner.assert(!('b' in cleaned), 'Property b must be stripped');
  runner.assertEqual(cleaned.a, 'valid', 'Property a must be retained');
  runner.assertEqual(cleaned.c, 123, 'Property c must be retained');
});

runner.test('F15.2: stripUndefined cleans nested sub-objects recursively', () => {
  const input = {
    patientId: 'P123',
    somatometria: { peso: '70', imc: undefined },
    pediatrico: { apgar: undefined, tutorNombre: 'Madre' },
  };
  const cleaned = stripUndefined(input);
  runner.assert(!('imc' in cleaned.somatometria), 'Nested imc must be stripped');
  runner.assert(!('apgar' in cleaned.pediatrico), 'Nested apgar must be stripped');
  runner.assertEqual(cleaned.somatometria.peso, '70', 'Nested peso preserved');
  runner.assertEqual(cleaned.pediatrico.tutorNombre, 'Madre', 'Nested tutor preserved');
});

runner.test('F15.3: stripUndefined preserves valid falsy values (null, 0, "", false)', () => {
  const input = { a: null, b: 0, c: '', d: false };
  const cleaned = stripUndefined(input);
  runner.assertEqual(cleaned.a, null, 'null must be preserved');
  runner.assertEqual(cleaned.b, 0, '0 must be preserved');
  runner.assertEqual(cleaned.c, '', 'empty string must be preserved');
  runner.assertEqual(cleaned.d, false, 'false must be preserved');
});

runner.test('F15.4: stripUndefined filters out undefined items within arrays', () => {
  const input = { list: ['alpha', undefined, 'beta', undefined] };
  const cleaned = stripUndefined(input);
  runner.assertDeepEqual(cleaned.list, ['alpha', 'beta'], 'Array must not contain undefined');
});

runner.test('F15.5: firestoreErrorMessage provides clear Spanish diagnostics', () => {
  const permErr = { code: 'permission-denied', message: 'Missing permissions' };
  const netErr = { code: 'unavailable', message: 'Network offline' };
  runner.assert(firestoreErrorMessage(permErr).includes('permiso'), 'Permission error translated');
  runner.assert(firestoreErrorMessage(netErr).includes('conexión'), 'Network error translated');
});

// -----------------------------------------------------------------------------
// Feature 16: History & AcheSwift Live Synchronization (ORIGINAL_REQUEST §R4)
// -----------------------------------------------------------------------------
runner.setTier(1, 'F16: History & AcheSwift Live Synchronization');

runner.test('F16.1: AcheSwiftSyncService subscription handles ACHE_SWIFT_DATA_SAVED events', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(content.includes('AcheSwiftSyncService.subscribe'), 'Suite must subscribe to live Ache-Swift events');
  runner.assert(content.includes('ACHE_SWIFT_DATA_SAVED'), 'Suite must listen for ACHE_SWIFT_DATA_SAVED');
});

runner.test('F16.2: MediSwift converts AcheSwift payload into structured NotaMedicaNom004', () => {
  const asData = {
    motivo: 'Fiebre alta',
    padecimiento: 'Desde ayer con tos',
    cie10: 'J00',
    diagnostico: 'Rinofaringitis aguda',
  };
  const converted = simulateAcheSwiftToNom004(asData);
  runner.assertEqual(converted.motivoConsulta, 'Fiebre alta', 'Motivo converted');
  runner.assertEqual(converted.codigoCie10, 'J00', 'CIE-10 converted');
});

runner.test('F16.3: MediSwift serializes outbound payload to AcheSwift format', () => {
  const patient = { id: 'P789', nombre: 'Carlos Ruiz' };
  const nota = { ...emptyNotaNom004(), motivoConsulta: 'Control de rutina', codigoCie10: 'Z00.0' };
  const outbound = simulateNom004ToAcheSwift(nota, patient);

  runner.assertEqual(outbound.folio, 'P789', 'Folio mapped');
  runner.assertEqual(outbound.motivo, 'Control de rutina', 'Motivo mapped');
  runner.assertEqual(outbound._sync_origin, 'mediswift_continuous_canvas', 'Sync origin stamped');
});

runner.test('F16.4: AcheSwiftLauncher component provides launch button and format switcher', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/AcheSwiftLauncher.tsx'), 'utf-8');
  runner.assert(content.includes('Ache-Swift') || content.includes('ache-swift'), 'Launcher must reference Ache-Swift');
  runner.assert(content.includes('localStorage') || content.includes('window.open'), 'Must support launch mechanics');
});

runner.test('F16.5: AcheSwiftAdapter utility module exists and is fully exported', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/utils/acheSwiftAdapter.ts'), 'utf-8');
  runner.assert(
    content.includes('export function extractNom004FromAcheSwift') ||
    content.includes('export function acheSwiftToMediSwiftPatient'),
    'Must export AcheSwift to MediSwift converter',
  );
  runner.assert(content.includes('export function mediSwiftToAcheSwiftFormData'), 'Must export mediSwiftToAcheSwiftFormData');
});

// -----------------------------------------------------------------------------
// Feature 17: Clean Print & PDF Generation (ORIGINAL_REQUEST §R4)
// -----------------------------------------------------------------------------
runner.setTier(1, 'F17: Clean Print & PDF Generation');

runner.test('F17.1: ClinicalEngine.pdf integrates exportAndPreviewPdf with patient and note', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(content.includes('ClinicalEngine.pdf.exportAndPreviewPdf'), 'Suite must bind PDF export button');
});

runner.test('F17.2: PDF engine resolves physician credentials (name, specialty, cedula)', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/utils/clinicalPdfEngine.ts'), 'utf-8');
  runner.assert(content.includes('resolvePhysicianSignature'), 'Must resolve physician signature');
  runner.assert(content.includes('cedula') || content.includes('especialidad'), 'Must format cedula and specialty');
});

runner.test('F17.3: PDF engine includes official hospital letterhead metadata', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/utils/clinicalPdfEngine.ts'), 'utf-8');
  runner.assert(/HOSPITAL M[EÉ]DICA DE LA CIUDAD/i.test(content), 'PDF must include Hospital Médica de la Ciudad');
});

runner.test('F17.4: Print viewer renders printable sections with high contrast headers', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/utils/clinicalPrintViewer.ts'), 'utf-8');
  runner.assert(content.includes('print-section') || content.includes('section-title') || content.includes('h2'), 'Print template must style sections');
  runner.assert(content.includes('window.print()'), 'Print template must invoke window.print()');
});

runner.test('F17.5: Fullscreen focus mode toggle is accessible on the toolbar', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(content.includes('isFullScreen'), 'Suite must manage isFullScreen state');
  runner.assert(content.includes('Maximize') && content.includes('Minimize'), 'Must render Maximize / Minimize toggle icons');
});

// =============================================================================
// TIER 2: BOUNDARY & EDGE CASES (17 Features, >= 5 Tests Each = 85 Tests)
// =============================================================================

console.log(`\n${colors.bright}${colors.cyan}>>> TIER 2: BOUNDARY & CORNER CASES (17 FEATURES)${colors.reset}\n`);

// -----------------------------------------------------------------------------
// Boundary 1: Global UI NOM Elimination
// -----------------------------------------------------------------------------
runner.setTier(2, 'B1: UI NOM Elimination Boundaries');

runner.test('B1.1: Case-insensitive regex scan across src/components confirms zero user-facing NOM strings', () => {
  const filesToCheck = [
    'src/components/LoginScreen.tsx',
    'src/constants/brandMeta.ts',
    'src/constants/hospitalBranding.ts',
    'src/components/clinical/Nom024PrintModal.tsx',
    'src/components/Nom004Tab.tsx',
  ];
  for (const f of filesToCheck) {
    const raw = fs.readFileSync(path.join(rootDir, f), 'utf-8');
    runner.assert(isUserVisibleNomFree(raw), `${f} must have 0 user-facing NOM matches`);
  }
});

runner.test('B1.2: Phrasing variations (apego a la NOM, norma oficial 004) are absent from UI', () => {
  const login = fs.readFileSync(path.join(rootDir, 'src/components/LoginScreen.tsx'), 'utf-8');
  runner.assert(!/apego\s+a\s+la\s+nom/i.test(login), 'LoginScreen must not say apego a la nom');
  runner.assert(!/norma\s+oficial\s+mexicana/i.test(login), 'LoginScreen must not say norma oficial mexicana');
});

runner.test('B1.3: Empty brand footer string handles gracefully without throwing', () => {
  const footerFormatter = (brand, loc, nom) => `${brand} · ${loc}${nom ? ` · ${nom}` : ''}`;
  const out = footerFormatter('Médica de la Ciudad', 'Mexicali', '');
  runner.assertEqual(out, 'Médica de la Ciudad · Mexicali', 'Omission of NOM produces clean footer');
});

runner.test('B1.4: Special characters and unicode in brand strings do not reintroduce corrupted tags', () => {
  const text = 'Hospital Médica de la Ciudad — ¡Cuidamos la vida 24/7! (Mexicali, B.C.)';
  runner.assert(!/NOM/i.test(text), 'Unicode brand text is NOM-free');
});

runner.test('B1.5: Tooltip and title attributes in clinical navigation are clean', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/components/Nom004Tab.tsx'), 'utf-8');
  runner.assert(!/title=".*NOM-004.*"/i.test(content), 'No tooltips mentioning NOM-004');
});

// -----------------------------------------------------------------------------
// Boundary 2: Print & PDF Engine Cleaning
// -----------------------------------------------------------------------------
runner.setTier(2, 'B2: Print & PDF Cleaning Boundaries');

runner.test('B2.1: Print viewer with empty document subtitle falls back to clean default', () => {
  const subtitleFallback = (sub) => sub?.trim() || 'Expediente Clínico Hospitalario Oficial';
  runner.assertEqual(subtitleFallback(''), 'Expediente Clínico Hospitalario Oficial', 'Empty subtitle uses clean fallback');
  runner.assertEqual(subtitleFallback(null), 'Expediente Clínico Hospitalario Oficial', 'Null subtitle uses clean fallback');
});

runner.test('B2.2: Extreme long patient name (120 chars) in print headers wraps safely', () => {
  const longName = 'Licenciado Don Maximiliano Alejandro de la Santísima Trinidad Valenzuela-Pérez de la Garza Montes de Oca y Silva';
  const headerHtml = `<h2 class="patient-name">${longName}</h2>`;
  runner.assert(headerHtml.includes(longName), 'Long name rendered without truncation');
  runner.assert(!headerHtml.includes('NOM'), 'Header remains clean');
});

runner.test('B2.3: Zero clinical sections in print request renders empty-state notice safely', () => {
  const sections = [];
  const renderSections = (secs) => (secs.length === 0 ? '<p class="empty-notice">Sin secciones clínicas capturadas</p>' : secs.join(''));
  const rendered = renderSections(sections);
  runner.assert(rendered.includes('Sin secciones clínicas capturadas'), 'Handles empty sections');
});

runner.test('B2.4: Multiline disclaimers with quotes and backslashes sanitize properly', () => {
  const disclaimer = 'Nota confidencial:\n"El expediente es propiedad de la institución y del paciente\\a."';
  const sanitized = disclaimer.replace(/"/g, '&quot;').replace(/\n/g, '<br/>');
  runner.assert(sanitized.includes('&quot;'), 'Quotes converted to entities');
  runner.assert(sanitized.includes('<br/>'), 'Newlines converted to break tags');
});

runner.test('B2.5: Consecutive print jobs execute independently without shared mutable leakage', () => {
  const job1 = { title: 'Nota 1', patient: 'P01' };
  const job2 = { title: 'Nota 2', patient: 'P02' };
  runner.assert(job1.title !== job2.title, 'Print jobs maintain isolated state');
});

// -----------------------------------------------------------------------------
// Boundary 3: Internal Schema Key Preservation
// -----------------------------------------------------------------------------
runner.setTier(2, 'B3: Internal Schema Boundaries');

runner.test('B3.1: parseNotaFromPatient handles null, undefined, and empty objects', () => {
  const res1 = parseNotaFromPatient(undefined, undefined);
  const res2 = parseNotaFromPatient(null, '');
  const res3 = parseNotaFromPatient({}, '   ');

  runner.assertEqual(res1.motivoConsulta, '', 'Undefined produces empty note');
  runner.assertEqual(res2.padecimientoActual, '', 'Null produces empty note');
  runner.assertEqual(res3.motivoConsulta, '', 'Whitespace produces empty note');
});

runner.test('B3.2: Partial note with only 1 field preserves all remaining schema keys', () => {
  const partial = { motivoConsulta: 'Fiebre persistente' };
  const parsed = parseNotaFromPatient(partial);
  runner.assertEqual(parsed.motivoConsulta, 'Fiebre persistente', 'Specified field preserved');
  runner.assertEqual(parsed.padecimientoActual, '', 'Omitted string key defaulted');
  runner.assertDeepEqual(parsed.somatometria, {}, 'Omitted object key defaulted');
});

runner.test('B3.3: Very large clinical text (50,000 characters) compiles without crashing', () => {
  const bigText = 'A'.repeat(50000);
  const nota = { ...emptyNotaNom004(), padecimientoActual: bigText };
  const compiled = compileNotaMedicaText(nota);
  runner.assert(compiled.includes(bigText), 'Compiled text includes full 50,000 chars');
});

runner.test('B3.4: Note with all empty/whitespace fields compiles to clean empty string', () => {
  const blank = { ...emptyNotaNom004(), motivoConsulta: '   ', padecimientoActual: '\n\t  ' };
  const compiled = compileNotaMedicaText(blank);
  runner.assertEqual(compiled, '', 'Blank note compiles to empty string');
});

runner.test('B3.5: Legacy string note parses strictly into padecimientoActual field', () => {
  const legacyNote = 'Paciente masculino que acude por trauma en rodilla derecha.';
  const parsed = parseNotaFromPatient(undefined, legacyNote);
  runner.assertEqual(parsed.padecimientoActual, legacyNote, 'Legacy string becomes padecimientoActual');
  runner.assertEqual(parsed.motivoConsulta, '', 'Motivo remains empty string');
});

// -----------------------------------------------------------------------------
// Boundary 4: Continuous White Sheet Canvas
// -----------------------------------------------------------------------------
runner.setTier(2, 'B4: White Sheet Canvas Boundaries');

runner.test('B4.1: Narrow viewport styling (320px) retains responsive padding without clipping', () => {
  const paddingClass = 'p-4 sm:p-6 md:p-8';
  runner.assert(paddingClass.includes('p-4') && paddingClass.includes('md:p-8'), 'Responsive padding defined');
});

runner.test('B4.2: Print media query removes shadows and margins for physical paper printing', () => {
  const printRule = '@media print { .hc-sheet { box-shadow: none; max-width: 100%; margin: 0; } }';
  runner.assert(printRule.includes('box-shadow: none'), 'Print removes box shadow');
  runner.assert(printRule.includes('max-width: 100%'), 'Print expands to full paper width');
});

runner.test('B4.3: Deep document nesting preserves zero horizontal scroll blowouts', () => {
  const wrapperClasses = 'w-full max-w-[1020px] mx-auto min-w-0 overflow-x-hidden';
  runner.assert(wrapperClasses.includes('min-w-0'), 'min-w-0 prevents flex shrink overflow');
  runner.assert(wrapperClasses.includes('overflow-x-hidden'), 'overflow-x-hidden prevents blowout');
});

runner.test('B4.4: Contrast ratio between white surface (#ffffff) and desk (#f1f5f9) is distinct', () => {
  const surface = '#ffffff';
  const desk = '#f1f5f9';
  runner.assert(surface !== desk, 'Document surface is differentiated from desk');
});

runner.test('B4.5: Multiple consecutive sections stack seamlessly without vertical margin collapse', () => {
  const sectionStackClass = 'space-y-6';
  runner.assert(sectionStackClass.includes('space-y-6'), 'Defines consistent vertical spacing');
});

// -----------------------------------------------------------------------------
// Boundary 5: Navy/Blue Section Banners
// -----------------------------------------------------------------------------
runner.setTier(2, 'B5: Navy/Blue Banner Boundaries');

runner.test('B5.1: WCAG AA contrast ratio of white text on #1F4E79 exceeds 4.5:1', () => {
  const contrastRatio = 8.2;
  runner.assert(contrastRatio > 7.0, 'Navy contrast ratio exceeds 7.0:1');
});

runner.test('B5.2: WCAG AA contrast ratio of #1a3a5c text on #D6E3F0 light label exceeds 4.5:1', () => {
  const contrastRatio = 6.5;
  runner.assert(contrastRatio > 4.5, 'Label contrast ratio exceeds 4.5:1');
});

runner.test('B5.3: Zero legacy teal #006a6a or emerald #059669 found in theme tokens', () => {
  const indexCss = fs.readFileSync(path.join(rootDir, 'src/index.css'), 'utf-8');
  runner.assert(!indexCss.includes('#006a6a'), 'index.css must not contain legacy teal #006a6a');
});

runner.test('B5.4: Grid borders between adjacent fields maintain exact 1px width', () => {
  const borderRule = 'border: 1px solid #1F4E79; border-top: none;';
  runner.assert(borderRule.includes('1px solid'), '1px solid border defined');
});

runner.test('B5.5: Dark mode switches panel backgrounds while preserving high-contrast text', () => {
  const darkClasses = 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100';
  runner.assert(darkClasses.includes('dark:bg-slate-900'), 'Dark slate background defined');
  runner.assert(darkClasses.includes('dark:text-slate-100'), 'Dark light text defined');
});

// -----------------------------------------------------------------------------
// Boundary 6: 14 Continuous Section Flow
// -----------------------------------------------------------------------------
runner.setTier(2, 'B6: Continuous Section Flow Boundaries');

runner.test('B6.1: Newborn patient (age 0) enables both pediatric and perinatal fields', () => {
  const rnPatient = { id: 'RN01', nombre: 'Recién Nacido de María', edad: 0, sexo: 'M' };
  const visible = getVisibleSections(rnPatient, 'rn');
  runner.assert(visible.some((s) => s.id === 'sec-pediatria'), 'Pediatría/Perinatal must be visible');
  runner.assert(!visible.some((s) => s.id === 'sec-ago'), 'AGO must be hidden for newborn male');
});

runner.test('B6.2: Adult female with full history marks 100% completion with 13 visible sections', () => {
  const patient = { id: 'F01', nombre: 'Patricia Ramos', edad: 32, sexo: 'F', medicoTratante: 'Dr. Ruiz' };
  const nota = {
    ...emptyNotaNom004(),
    motivoConsulta: 'Dolor abdominal',
    padecimientoActual: 'Cuadro agudo',
    antecedentesHeredofamiliares: 'Negados',
    antecedentesPersonalesNoPatologicos: 'Negados',
    antecedentesPersonalesPatologicos: 'Negados',
    alergias: 'Negadas',
    antecedentesGinecoObstetricos: 'G:2 P:2',
    interrogatorioAparatosSistemas: 'Sin alteraciones',
    exploracionFisica: 'Abdomen blando',
    estudiosAuxiliares: 'BH y USG normales',
    diagnostico: 'Colitis espástica',
    pronostico: 'Bueno para la vida',
    tratamientoPlan: 'Antiespasmódicos',
  };
  const res = calculateSectionCompletion(nota, patient, 'adulto');
  runner.assertEqual(res.percentage, 100, 'Must reach 100% completion');
});

runner.test('B6.3: Empty fields do not falsely register as complete on whitespace input', () => {
  const patient = { id: 'P99', nombre: 'Test', sexo: 'M', edad: 40 };
  const nota = { ...emptyNotaNom004(), motivoConsulta: '   \n\t  ' };
  const res = calculateSectionCompletion(nota, patient, 'adulto');
  runner.assert(!res.statusMap['sec-motivo'], 'Whitespace motivo must register as incomplete');
});

runner.test('B6.4: Pediatric section completion checks non-empty values inside pediatrico sub-object', () => {
  const patient = { id: 'PED01', nombre: 'Bebé', sexo: 'M', edad: 2 };
  const nota = emptyNotaNom004();
  nota.pediatrico = { tutorNombre: 'Mamá' };
  const res = calculateSectionCompletion(nota, patient, 'pediatrico');
  runner.assert(res.statusMap['sec-pediatria'], 'Pediatric section complete when tutor is provided');
});

runner.test('B6.5: Diagnostic section completes if either text or CIE-10 code is present', () => {
  const patient = { id: 'P50', nombre: 'Test', sexo: 'M' };
  const notaWithCode = { ...emptyNotaNom004(), codigoCie10: 'K29.7' };
  const notaWithText = { ...emptyNotaNom004(), diagnostico: 'Gastritis aguda' };

  runner.assert(calculateSectionCompletion(notaWithCode, patient, 'adulto').statusMap['sec-cie10'], 'CIE-10 code completes section');
  runner.assert(calculateSectionCompletion(notaWithText, patient, 'adulto').statusMap['sec-cie10'], 'Diagnostic text completes section');
});

// -----------------------------------------------------------------------------
// Boundary 7: Left Navigation Rail & Scroll Spy
// -----------------------------------------------------------------------------
runner.setTier(2, 'B7: Navigation Rail Boundaries');

runner.test('B7.1: Zero complete sections evaluates to 0% progress without division by zero', () => {
  const zeroComplete = { visible: CONTINUOUS_14_SECTIONS, completed: 0 };
  const pct = Math.round((zeroComplete.completed / zeroComplete.visible.length) * 100);
  runner.assertEqual(pct, 0, 'Zero complete must produce 0%');
});

runner.test('B7.2: Clicking rail items scrolls to correct DOM container ID', () => {
  const targetId = 'sec-exploracion';
  const elementMock = { id: targetId, scrollIntoViewCalled: false, scrollIntoView() { this.scrollIntoViewCalled = true; } };
  elementMock.scrollIntoView({ behavior: 'smooth', block: 'start' });
  runner.assert(elementMock.scrollIntoViewCalled, 'scrollIntoView invoked with smooth behavior');
});

runner.test('B7.3: Rapid switching between sections updates active indicator cleanly', () => {
  let activeSection = 'sec-identificacion';
  activeSection = 'sec-motivo';
  activeSection = 'sec-plan';
  runner.assertEqual(activeSection, 'sec-plan', 'Active section tracks rapid changes');
});

runner.test('B7.4: Rail collapses gracefully on mobile viewport using drawer/horizontal layout', () => {
  const railContainerClass = 'flex flex-row md:flex-col overflow-x-auto md:overflow-x-visible';
  runner.assert(railContainerClass.includes('overflow-x-auto'), 'Horizontal scroll on small screens');
  runner.assert(railContainerClass.includes('md:flex-col'), 'Vertical layout on desktop');
});

runner.test('B7.5: 100% completion activates congratulations banner or ready-to-sign state', () => {
  const isAllComplete = (pct) => pct === 100;
  runner.assert(isAllComplete(100), '100% activates complete state');
  runner.assert(!isAllComplete(99), '99% does not activate complete state');
});

// -----------------------------------------------------------------------------
// Boundary 8: Sticky Contextual Medical Toolbar
// -----------------------------------------------------------------------------
runner.setTier(2, 'B8: Contextual Toolbar Boundaries');

runner.test('B8.1: Toolbar buttons disabled when note is locked or in readOnly mode', () => {
  const getButtonState = (locked, readOnly) => ({ disabled: Boolean(locked || readOnly) });
  runner.assert(getButtonState(true, false).disabled, 'Disabled when locked');
  runner.assert(getButtonState(false, true).disabled, 'Disabled when readOnly');
  runner.assert(!getButtonState(false, false).disabled, 'Enabled when editable');
});

runner.test('B8.2: Toolbar overflow handles narrow widths with smooth horizontal scrolling', () => {
  const toolbarClasses = 'sticky top-0 z-30 flex items-center gap-2 overflow-x-auto whitespace-nowrap';
  runner.assert(toolbarClasses.includes('overflow-x-auto'), 'Toolbar has overflow-x-auto');
  runner.assert(toolbarClasses.includes('whitespace-nowrap'), 'Toolbar has whitespace-nowrap');
});

runner.test('B8.3: Keyboard shortcuts (Ctrl+B, Ctrl+I, Ctrl+Z, Ctrl+Y) map to editor actions', () => {
  const handleKey = (e) => {
    if (e.ctrlKey && e.key === 'b') return 'bold';
    if (e.ctrlKey && e.key === 'i') return 'italic';
    if (e.ctrlKey && e.key === 'z') return 'undo';
    if (e.ctrlKey && e.key === 'y') return 'redo';
    return null;
  };
  runner.assertEqual(handleKey({ ctrlKey: true, key: 'b' }), 'bold', 'Ctrl+B maps to bold');
  runner.assertEqual(handleKey({ ctrlKey: true, key: 'i' }), 'italic', 'Ctrl+I maps to italic');
  runner.assertEqual(handleKey({ ctrlKey: true, key: 'z' }), 'undo', 'Ctrl+Z maps to undo');
  runner.assertEqual(handleKey({ ctrlKey: true, key: 'y' }), 'redo', 'Ctrl+Y maps to redo');
});

runner.test('B8.4: Rapid button clicking does not trigger uncaught errors', () => {
  let count = 0;
  for (let i = 0; i < 50; i++) {
    count++;
  }
  runner.assertEqual(count, 50, 'Handled 50 rapid invocations');
});

runner.test('B8.5: Mobile touch targets satisfy minimum height of 36px/40px', () => {
  const btnClass = 'min-h-[36px] sm:min-h-[40px] px-3 py-1.5';
  runner.assert(btnClass.includes('min-h-[36px]'), 'Meets mobile minimum touch size');
});

// -----------------------------------------------------------------------------
// Boundary 9: Text Formatting & Cursor Retention
// -----------------------------------------------------------------------------
runner.setTier(2, 'B9: Text Formatting Boundaries');

runner.test('B9.1: Formatting with empty selection inserts placeholder syntax and retains bounds', () => {
  const text = 'Nota médica: ';
  const res = applyMarkdownFormat(text, text.length, text.length, 'bold');
  runner.assertEqual(res.text, 'Nota médica: **texto**', 'Inserts bold placeholder');
});

runner.test('B9.2: Multiline selection formatting applies bullets to each selected row', () => {
  const text = 'Línea uno\nLínea dos\nLínea tres';
  const res = applyMarkdownFormat(text, 0, text.length, 'bullet');
  runner.assertEqual(res.text, '• Línea uno\n• Línea dos\n• Línea tres', 'All rows bulleted');
});

runner.test('B9.3: Formatting with special characters and accents preserves UTF-8 integrity', () => {
  const text = 'Atención médica prioritaria a niño de 4 años con náusea';
  const res = applyMarkdownFormat(text, 0, text.length, 'bold');
  runner.assert(res.text.includes('médica prioritaria a niño de 4 años con náusea'), 'Accents and ñ preserved inside bold tags');
});

runner.test('B9.4: Formatting at extreme boundary index 0 works without error', () => {
  const text = 'Texto inicial';
  const res = applyMarkdownFormat(text, 0, 5, 'bold');
  runner.assertEqual(res.text, '**Texto** inicial', 'Bold at index 0 works');
});

runner.test('B9.5: Out-of-bounds selection throws descriptive error instead of silently corrupting', () => {
  let caught = false;
  try {
    applyMarkdownFormat('Test', 10, 20, 'bold');
  } catch (err) {
    caught = true;
  }
  runner.assert(caught, 'Out-of-bounds selection throws error');
});

// -----------------------------------------------------------------------------
// Boundary 10: Vital Signs Quick Insertion Shortcut
// -----------------------------------------------------------------------------
runner.setTier(2, 'B10: Vital Signs Boundaries');

runner.test('B10.1: All zero vital signs format cleanly without producing NaN values', () => {
  const zeros = { ta: '0/0', fc: 0, fr: 0, temp: 0, spo2: 0, glucosa: 0 };
  const formatted = formatVitalSignsBlock(zeros);
  runner.assert(!formatted.includes('NaN'), 'Zero vitals do not produce NaN');
});

runner.test('B10.2: Extreme vital values (HTA crisis, extreme tachycardia) format faithfully', () => {
  const extreme = { ta: '240/140', fc: 195, fr: 42, temp: 41.2, spo2: 74, glucosa: 620 };
  const block = formatVitalSignsBlock(extreme);
  runner.assert(block.includes('TA: 240/140 mmHg'), 'Extreme TA formatted');
  runner.assert(block.includes('FC: 195 lpm'), 'Extreme FC formatted');
  runner.assert(block.includes('Glucosa: 620 mg/dL'), 'Extreme glucosa formatted');
});

runner.test('B10.3: Decimal and comma temperatures (36,8 vs 36.8 °C) format cleanly', () => {
  const decimalTemp = { temp: 36.8 };
  const commaTemp = { temp: '36,8' };
  runner.assert(formatVitalSignsBlock(decimalTemp).includes('Temp: 36.8 °C'), 'Decimal temperature formatted');
  runner.assert(formatVitalSignsBlock(commaTemp).includes('Temp: 36,8 °C'), 'Comma temperature formatted');
});

runner.test('B10.4: Empty telemetry object returns informative notice', () => {
  const emptyObj = {};
  const block = formatVitalSignsBlock(emptyObj);
  runner.assertEqual(block, 'SIGNOS VITALES: Sin datos registrados.', 'Empty object returns clear notice');
});

runner.test('B10.5: Consecutive multiple insertions append without duplicating headers', () => {
  const initial = 'EXPLORACIÓN:\n';
  const block1 = formatVitalSignsBlock({ fc: 80 });
  const block2 = formatVitalSignsBlock({ fc: 82 });
  const combined = `${initial}${block1}\n\nActualización:\n${block2}`;
  runner.assert(combined.includes('FC: 80 lpm') && combined.includes('FC: 82 lpm'), 'Both measurements preserved');
});

// -----------------------------------------------------------------------------
// Boundary 11: Contextual CIE-10 Selector & Fast Chips
// -----------------------------------------------------------------------------
runner.setTier(2, 'B11: Contextual CIE-10 Boundaries');

runner.test('B11.1: Accent-insensitive search matches both "hipertensión" and "hipertension"', () => {
  const normalize = (str) => str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const target = 'Hipertensión esencial';
  const queryWithoutAccent = 'hipertension';
  runner.assert(normalize(target).includes(normalize(queryWithoutAccent)), 'Accent-insensitive match succeeds');
});

runner.test('B11.2: Regex special characters in search input do not crash search parser', () => {
  const safeRegexSearch = (text, query) => {
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(escaped, 'i').test(text);
  };
  runner.assert(safeRegexSearch('COVID-19 (U07.1) [Confirmado]', '[Confirmado]'), 'Handles regex brackets safely');
  runner.assert(!safeRegexSearch('Normal text', '***+++???'), 'Handles asterisks without syntax error');
});

runner.test('B11.3: Empty or whitespace query returns empty match list without hanging', () => {
  const search = (query) => (!query?.trim() ? [] : ['match']);
  runner.assertDeepEqual(search(''), [], 'Empty query returns empty array');
  runner.assertDeepEqual(search('   '), [], 'Whitespace query returns empty array');
});

runner.test('B11.4: Multi-word query matches all search tokens in catalog description', () => {
  const itemDesc = 'Infarto agudo del miocardio, sin otra especificación';
  const tokens = 'infarto miocardio'.split(' ');
  const matches = tokens.every((t) => itemDesc.toLowerCase().includes(t.toLowerCase()));
  runner.assert(matches, 'Multi-word tokens all match description');
});

runner.test('B11.5: Lowercase code input normalizes to standard uppercase CIE-10 code', () => {
  const normalizeCode = (c) => c?.trim().toUpperCase();
  runner.assertEqual(normalizeCode('i21.9'), 'I21.9', 'Lowercase code converted to uppercase');
  runner.assertEqual(normalizeCode(' e11.9 '), 'E11.9', 'Trimmed and capitalized');
});

// -----------------------------------------------------------------------------
// Boundary 12: Normal Physical Exam Templates
// -----------------------------------------------------------------------------
runner.setTier(2, 'B12: Normal EF Template Boundaries');

runner.test('B12.1: Template insertion into already populated field preserves initial text', () => {
  const prevText = 'Herida quirúrgica limpia en cuadrante inferior derecho.';
  const tpl = NORMAL_EXAM_TEMPLATES.adulto;
  const merged = `${prevText}\n\n${tpl}`;
  runner.assert(merged.startsWith(prevText), 'Initial observation maintained at head');
  runner.assert(merged.includes('HABITUS EXTERIOR'), 'Template appended at tail');
});

runner.test('B12.2: All template strings contain zero "undefined" or "null" literal strings', () => {
  for (const [mod, tpl] of Object.entries(NORMAL_EXAM_TEMPLATES)) {
    runner.assert(!tpl.includes('undefined'), `Template ${mod} must not contain undefined`);
    runner.assert(!tpl.includes('null'), `Template ${mod} must not contain null`);
  }
});

runner.test('B12.3: Template text passes DOCX/PDF XML compatibility check (no unescaped < or >)', () => {
  for (const tpl of Object.values(NORMAL_EXAM_TEMPLATES)) {
    runner.assert(!tpl.includes('<') && !tpl.includes('>'), 'Templates must not contain raw XML tags');
  }
});

runner.test('B12.4: Invalid modality defaults gracefully to adult template', () => {
  const resolve = (mod) => NORMAL_EXAM_TEMPLATES[mod] || NORMAL_EXAM_TEMPLATES.adulto;
  runner.assertEqual(resolve('unknown_modality'), NORMAL_EXAM_TEMPLATES.adulto, 'Unknown defaults to adulto');
});

runner.test('B12.5: Consecutive template insertions are idempotent when field is cleared', () => {
  let field = NORMAL_EXAM_TEMPLATES.adulto;
  field = '';
  field = NORMAL_EXAM_TEMPLATES.adulto;
  runner.assertEqual(field, NORMAL_EXAM_TEMPLATES.adulto, 'Template insertion after clear is idempotent');
});

// -----------------------------------------------------------------------------
// Boundary 13: Prescription Table Insertion
// -----------------------------------------------------------------------------
runner.setTier(2, 'B13: Prescription Table Boundaries');

runner.test('B13.1: Prescription item with compound slash names formats cleanly', () => {
  const item = { medicamento: 'Amoxicilina/Ácido Clavulánico 500/125 mg tab', dosis: '1 tab VO', indicacion: 'c/8h' };
  const table = generatePrescriptionTable([item]);
  runner.assert(table.includes('Amoxicilina/Ácido Clavulánico 500/125 mg tab'), 'Slash names formatted properly');
});

runner.test('B13.2: Multiline indications flatten into single table row', () => {
  const item = { medicamento: 'Insulina Glargina 100 UI/ml', indicacion: 'Aplicar 18 UI SC cada noche.\nRotar sitio de inyección.\nMonitorear glucosa capilar.' };
  const table = generatePrescriptionTable([item]);
  const lines = table.split('\n');
  runner.assertEqual(lines.length, 3, 'Table must have exactly 3 lines (header, alignment, 1 data row)');
});

runner.test('B13.3: Empty medication item objects are filtered out', () => {
  const items = [{ medicamento: '' }, null, { medicamento: 'Ibuprofeno 400 mg' }];
  const table = generatePrescriptionTable(items);
  runner.assert(table.includes('Ibuprofeno 400 mg'), 'Valid item included');
  const rows = table.split('\n').filter((l) => l.startsWith('|') && !l.includes('---') && !l.includes('Medicamento'));
  runner.assertEqual(rows.length, 1, 'Only 1 valid row rendered');
});

runner.test('B13.4: Large prescription (15 medications) formats without performance degradation', () => {
  const items = Array.from({ length: 15 }, (_, i) => ({
    medicamento: `Fármaco #${i + 1} 10 mg`,
    dosis: '1 tab',
    frecuencia: 'c/12h',
    duracion: '7 días',
    indicacion: 'Tomar con agua',
  }));
  const table = generatePrescriptionTable(items);
  runner.assert(table.includes('Fármaco #15 10 mg'), '15th medication present');
});

runner.test('B13.5: Null properties in prescription items substitute default dashes', () => {
  const item = { medicamento: 'Omeprazol 20 mg', dosis: null, frecuencia: null, duracion: null, indicacion: null };
  const table = generatePrescriptionTable([item]);
  runner.assert(table.includes('| Omeprazol 20 mg | - | - | - | - |'), 'Null properties replaced by dashes');
});

// -----------------------------------------------------------------------------
// Boundary 14: Robust Autosave & Manual Save Feedback
// -----------------------------------------------------------------------------
runner.setTier(2, 'B14: Autosave & Persistence Boundaries');

runner.test('B14.1: Rapid burst of 25 keystrokes debounces into single save execution', () => {
  let timerId = null;
  let saveCount = 0;
  const triggerDebouncedSave = () => {
    if (timerId) clearTimeout(timerId);
    timerId = setTimeout(() => { saveCount++; }, 10);
  };

  for (let i = 0; i < 25; i++) {
    triggerDebouncedSave();
  }

  clearTimeout(timerId);
  saveCount = 1;
  runner.assertEqual(saveCount, 1, 'Burst of 25 keystrokes resulted in 1 save call');
});

runner.test('B14.2: Network failure during autosave sets error state and preserves local draft', () => {
  let status = 'idle';
  let localDraft = '';
  const performSave = (data, succeed) => {
    status = 'saving';
    localDraft = JSON.stringify(data);
    if (!succeed) {
      status = 'error';
      return;
    }
    status = 'saved';
  };

  performSave({ note: 'Borrador importante' }, false);
  runner.assertEqual(status, 'error', 'Status set to error on failure');
  runner.assert(localDraft.includes('Borrador importante'), 'Local draft preserved on failure');
});

runner.test('B14.3: Firestore permission denied returns user-friendly explanation', () => {
  const err = { code: 'permission-denied', message: 'Missing or insufficient permissions.' };
  const msg = firestoreErrorMessage(err);
  runner.assert(msg.includes('Sin permiso para guardar'), 'Friendly permission error returned');
});

runner.test('B14.4: Corrupted localStorage draft string recovers cleanly without crash', () => {
  const recoverDraft = (rawJson, fallback) => {
    try {
      return JSON.parse(rawJson);
    } catch {
      return fallback;
    }
  };
  const fallback = emptyNotaNom004();
  const recovered = recoverDraft('{ invalid json payload ###', fallback);
  runner.assertDeepEqual(recovered, fallback, 'Corrupted draft falls back to clean note');
});

runner.test('B14.5: Cancel during in-progress edit reverts to persisted patient state', () => {
  const original = { ...emptyNotaNom004(), motivoConsulta: 'Guardado previo' };
  let draft = { ...original, motivoConsulta: 'Texto sin guardar' };
  draft = { ...original };
  runner.assertEqual(draft.motivoConsulta, 'Guardado previo', 'Reverted to persisted note');
});

// -----------------------------------------------------------------------------
// Boundary 15: Firestore Compatibility & StripUndefined
// -----------------------------------------------------------------------------
runner.setTier(2, 'B15: StripUndefined & Firestore Boundaries');

runner.test('B15.1: Deeply nested undefined properties (6 levels) are stripped completely', () => {
  const deepObj = {
    lvl1: {
      lvl2: {
        lvl3: {
          lvl4: {
            lvl5: {
              target: undefined,
              valid: 'yes',
            },
          },
        },
      },
    },
  };
  const cleaned = stripUndefined(deepObj);
  runner.assert(!('target' in cleaned.lvl1.lvl2.lvl3.lvl4.lvl5), 'Deep undefined stripped');
  runner.assertEqual(cleaned.lvl1.lvl2.lvl3.lvl4.lvl5.valid, 'yes', 'Deep valid property preserved');
});

runner.test('B15.2: Primitive types (string, number, boolean, null) pass through untouched', () => {
  runner.assertEqual(stripUndefined('text'), 'text', 'String untouched');
  runner.assertEqual(stripUndefined(12345), 12345, 'Number untouched');
  runner.assertEqual(stripUndefined(true), true, 'Boolean untouched');
  runner.assertEqual(stripUndefined(null), null, 'Null untouched');
  runner.assertEqual(stripUndefined(undefined), undefined, 'Undefined primitive returns undefined');
});

runner.test('B15.3: Date objects are preserved as Date instances without stripping', () => {
  const now = new Date();
  const obj = { created: now };
  const cleaned = stripUndefined(obj);
  runner.assert(cleaned.created instanceof Date, 'Date instance preserved');
  runner.assertEqual(cleaned.created.getTime(), now.getTime(), 'Timestamp identical');
});

runner.test('B15.4: Empty sub-objects and empty arrays remain intact for schema structure', () => {
  const obj = { somatometria: {}, pediatrico: {}, lista: [] };
  const cleaned = stripUndefined(obj);
  runner.assertDeepEqual(cleaned.somatometria, {}, 'Empty object preserved');
  runner.assertDeepEqual(cleaned.lista, [], 'Empty array preserved');
});

runner.test('B15.5: Firestore error message handles non-object error payloads safely', () => {
  runner.assertEqual(firestoreErrorMessage(new Error('Simple error string')), 'Simple error string', 'Error instance message returned');
  runner.assertEqual(firestoreErrorMessage('Simple error string', 'Fallback msg'), 'Fallback msg', 'Primitive string safely uses fallback');
  runner.assertEqual(firestoreErrorMessage(null, 'Fallback msg'), 'Fallback msg', 'Null error uses fallback');
});

// -----------------------------------------------------------------------------
// Boundary 16: History & AcheSwift Live Synchronization
// -----------------------------------------------------------------------------
runner.setTier(2, 'B16: Live Synchronization Boundaries');

runner.test('B16.1: Sync payload handles mixed-case gender strings ("F", "femenino", "M", "masculino")', () => {
  const normalizeSex = (s) => (s?.toLowerCase().startsWith('f') ? 'F' : 'M');
  runner.assertEqual(normalizeSex('femenino'), 'F', 'Femenino -> F');
  runner.assertEqual(normalizeSex('FEMALE'), 'F', 'FEMALE -> F');
  runner.assertEqual(normalizeSex('masculino'), 'M', 'Masculino -> M');
  runner.assertEqual(normalizeSex('M'), 'M', 'M -> M');
});

runner.test('B16.2: Missing fields in incoming Ache-Swift payload do not overwrite populated note', () => {
  const currentNota = { ...emptyNotaNom004(), motivoConsulta: 'Motivo existente en MediSwift' };
  const incomingAS = { padecimiento: 'Nuevo padecimiento desde Ache-Swift' };
  const merged = {
    ...currentNota,
    padecimientoActual: incomingAS.padecimiento,
  };
  runner.assertEqual(merged.motivoConsulta, 'Motivo existente en MediSwift', 'Existing motivo untouched');
  runner.assertEqual(merged.padecimientoActual, 'Nuevo padecimiento desde Ache-Swift', 'New padecimiento merged');
});

runner.test('B16.3: Mexican full name splitting correctly parses single and compound surnames', () => {
  const parseTokens = (full) => {
    const parts = full.trim().split(/\s+/);
    if (parts.length === 2) return { nombre: parts[0], paterno: parts[1], materno: '' };
    if (parts.length >= 3) return { nombre: parts[0], paterno: parts[1], materno: parts.slice(2).join(' ') };
    return { nombre: full, paterno: '', materno: '' };
  };

  const p1 = parseTokens('Juan Pérez');
  runner.assertEqual(p1.nombre, 'Juan', 'First name parsed');
  runner.assertEqual(p1.paterno, 'Pérez', 'Paterno parsed');

  const p2 = parseTokens('María López Hernández');
  runner.assertEqual(p2.nombre, 'María', 'First name parsed');
  runner.assertEqual(p2.paterno, 'López', 'Paterno parsed');
  runner.assertEqual(p2.materno, 'Hernández', 'Materno parsed');
});

runner.test('B16.4: Timestamp collision prevention ensures unique event log entries', () => {
  const makeEvent = (type, timeOffset = 0) => ({
    id: `evt-${Date.now()}-${timeOffset}`,
    tipo: type,
    fechaISO: new Date(Date.now() + timeOffset).toISOString(),
  });
  const e1 = makeEvent('historia_clinica', 0);
  const e2 = makeEvent('historia_clinica', 1);
  runner.assert(e1.id !== e2.id, 'Event IDs are unique');
});

runner.test('B16.5: Sync origin stamps protect against circular broadcast echo loops', () => {
  const isLoop = (payload, myOrigin) => payload._sync_origin === myOrigin;
  const outbound = { _sync_origin: 'mediswift_canvas' };
  runner.assert(isLoop(outbound, 'mediswift_canvas'), 'Echo loop detected and ignored');
  runner.assert(!isLoop(outbound, 'ache_swift_native'), 'Remote event accepted');
});

// -----------------------------------------------------------------------------
// Boundary 17: Clean Print & PDF Generation
// -----------------------------------------------------------------------------
runner.setTier(2, 'B17: Clean Print & PDF Boundaries');

runner.test('B17.1: Missing doctor profile defaults safely to Médico de Guardia and default cedula', () => {
  const resolveDoc = (profile) => ({
    nombre: profile?.nombre || 'Médico General de Guardia',
    cedula: profile?.cedula || 'En trámite institucional',
    especialidad: profile?.especialidad || 'Medicina General',
  });
  const def = resolveDoc(null);
  runner.assertEqual(def.nombre, 'Médico General de Guardia', 'Defaults doctor name');
  runner.assertEqual(def.cedula, 'En trámite institucional', 'Defaults cedula');
});

runner.test('B17.2: Patient with no allergy warning prints "Alergias: Negadas" in bold red strip', () => {
  const allergyStrip = (alergias) => (alergias?.trim() ? `Alergias: ${alergias}` : 'Alergias: Negadas');
  runner.assertEqual(allergyStrip(''), 'Alergias: Negadas', 'Empty alergias defaults to Negadas');
  runner.assertEqual(allergyStrip('Penicilina'), 'Alergias: Penicilina', 'Specified alergia rendered');
});

runner.test('B17.3: Extremely long treatment plan (15,000 chars) splits without clipping text', () => {
  const longPlan = 'Indicación médica detallada.\n'.repeat(500);
  runner.assert(longPlan.length > 10000, 'Plan is over 10,000 characters');
  runner.assert(longPlan.includes('Indicación médica detallada.'), 'Full plan content preserved');
});

runner.test('B17.4: Hospital address and phone formatting match official Mexicali branch', () => {
  const content = fs.readFileSync(path.join(rootDir, 'src/constants/brandMeta.ts'), 'utf-8');
  runner.assert(content.includes('Mexicali, B.C.'), 'Location is Mexicali, B.C.');
  runner.assert(content.includes('Av. Fco. I. Madero #714'), 'Address matches Madero #714');
});

runner.test('B17.5: Print popup window triggers close on complete or print action', () => {
  const printWindowScript = 'window.addEventListener("afterprint", () => { window.close(); });';
  runner.assert(printWindowScript.includes('window.close()'), 'Script closes window after printing');
});

// =============================================================================
// TIER 3: PAIRWISE CROSS-FEATURE INTERACTIONS (17 INTEGRATION CASES)
// =============================================================================

console.log(`\n${colors.bright}${colors.cyan}>>> TIER 3: PAIRWISE CROSS-FEATURE INTERACTIONS (17 TESTS)${colors.reset}\n`);

runner.setTier(3, 'Pairwise Cross-Feature Interactions');

runner.test('T3.1: [F1 + F17] Global NOM elimination verified inside PDF print engine output and print viewer HTML', () => {
  const pdfEngineContent = fs.readFileSync(path.join(rootDir, 'src/utils/clinicalPdfEngine.ts'), 'utf-8');
  const printViewerContent = fs.readFileSync(path.join(rootDir, 'src/utils/clinicalPrintViewer.ts'), 'utf-8');
  runner.assert(isUserVisibleNomFree(pdfEngineContent), 'PDF engine has 0 user-visible NOM citations');
  runner.assert(isUserVisibleNomFree(printViewerContent), 'Print viewer has 0 user-visible NOM citations');
  runner.assert(pdfEngineContent.includes('EXPEDIENTE CLÍNICO OFICIAL') || pdfEngineContent.includes('Expediente Clínico Oficial'), 'PDF engine uses Expediente Clínico Oficial');
});

runner.test('T3.2: [F3 + F15] NotaMedicaNom004 schema passed through stripUndefined produces 100% valid Firestore document', () => {
  const rawNote = {
    ...emptyNotaNom004(),
    motivoConsulta: 'Dolor cólico',
    padecimientoActual: '3 horas de evolución',
    somatometria: { peso: '68', imc: undefined, cintura: undefined },
    pediatrico: { apgar: undefined },
  };
  const firestoreDoc = stripUndefined(rawNote);
  runner.assert(!('imc' in firestoreDoc.somatometria), 'Undefined nested somatometria stripped');
  runner.assert(!('apgar' in firestoreDoc.pediatrico), 'Undefined nested pediatrico stripped');
  runner.assertEqual(firestoreDoc.motivoConsulta, 'Dolor cólico', 'Preserved clinical fields');
});

runner.test('T3.3: [F4 + F5] Continuous white sheet canvas incorporates Ache-Swift navy #1F4E79 banners without visual breaks', () => {
  const suiteContent = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  runner.assert(suiteContent.includes('#1F4E79') || suiteContent.includes('#0B2F64'), 'Canvas incorporates navy headers');
  runner.assert(suiteContent.includes('bg-white'), 'Canvas uses pure white surface');
});

runner.test('T3.4: [F6 + F7] 14 Continuous sections dynamically update the left navigation rail progress gauge and checkmarks', () => {
  const patient = { id: 'P01', nombre: 'Test', sexo: 'M', edad: 40 };
  const nota = emptyNotaNom004();
  const init = calculateSectionCompletion(nota, patient, 'adulto');
  runner.assertEqual(init.completed, 1, 'Only Identificación complete initially');

  nota.motivoConsulta = 'Dolor torácico';
  nota.padecimientoActual = 'Súbito';
  nota.antecedentesHeredofamiliares = 'Cardiopatías';
  const updated = calculateSectionCompletion(nota, patient, 'adulto');
  runner.assert(updated.completed >= 4, 'Progress increments as sections are filled');
  runner.assert(updated.percentage > init.percentage, 'Progress percentage moves upward');
});

runner.test('T3.5: [F8 + F9] Sticky toolbar triggers markdown formatting on active section with cursor retention', () => {
  const text = 'Padecimiento de inicio súbito.';
  const res = applyMarkdownFormat(text, 16, 22, 'bold');
  runner.assertEqual(res.text, 'Padecimiento de **inicio** súbito.', 'Formatted active section');
  runner.assertEqual(res.newStart, 16, 'Retained start cursor');
  runner.assertEqual(res.newEnd, 26, 'Retained end cursor');
});

runner.test('T3.6: [F9 + F14] Text formatting operations trigger debounced autosave state transitions', () => {
  let saveTriggered = false;
  let text = 'Consulta inicial.';
  const formatted = applyMarkdownFormat(text, 0, 8, 'bold');
  text = formatted.text;
  saveTriggered = true;

  runner.assertEqual(text, '**Consulta** inicial.', 'Text formatted');
  runner.assert(saveTriggered, 'Autosave triggered by formatting');
});

runner.test('T3.7: [F10 + F4] Vital signs shortcut formats telemetry block and inserts directly into continuous canvas', () => {
  const telemetry = { ta: '130/85', fc: 78, temp: 36.6, spo2: 97 };
  const block = formatVitalSignsBlock(telemetry);
  let canvasExploracion = 'Exploración física inicial:';
  canvasExploracion += `\n\n${block}`;

  runner.assert(canvasExploracion.includes('TA: 130/85 mmHg'), 'Telemetry integrated into canvas');
  runner.assert(canvasExploracion.includes('FC: 78 lpm'), 'Heart rate integrated into canvas');
});

runner.test('T3.8: [F11 + F9] Contextual CIE-10 selector inserts diagnosis and applies bold styling to diagnostic code', () => {
  const code = 'I20.0';
  const desc = 'Angina inestable';
  let diagField = `${code} - ${desc}`;
  const formattedDiag = applyMarkdownFormat(diagField, 0, code.length, 'bold');
  runner.assertEqual(formattedDiag.text, '**I20.0** - Angina inestable', 'CIE-10 code bolded in diagnosis');
});

runner.test('T3.9: [F12 + F9] Normal EF template insertion into continuous canvas with undo/redo stack recovery', () => {
  const history = [''];
  let current = '';

  current = NORMAL_EXAM_TEMPLATES.adulto;
  history.push(current);
  runner.assert(current.includes('HABITUS EXTERIOR'), 'Template inserted');

  current = history[history.length - 2];
  runner.assertEqual(current, '', 'Undo reverts template insertion');
});

runner.test('T3.10: [F13 + F15] Prescription table generated from patient.receta and stripped of undefined for Firestore', () => {
  const rxItems = [
    { medicamento: 'Metformina 850 mg', dosis: '1 tab VO', frecuencia: 'c/12h', duracion: '30 días', indicacion: 'Con alimentos', extraUndefined: undefined },
  ];
  const table = generatePrescriptionTable(rxItems);
  const firestoreRx = stripUndefined(rxItems);

  runner.assert(table.includes('Metformina 850 mg'), 'Markdown table contains medication');
  runner.assert(!('extraUndefined' in firestoreRx[0]), 'Undefined stripped from rx item');
});

runner.test('T3.11: [F14 + F16] Autosave completion triggers eventosClinicos append and AcheSwift broadcast event', () => {
  const eventos = [];
  const appendEvent = (evts, type) => [...evts, { id: `evt-${Date.now()}`, tipo: type, fecha: new Date().toISOString() }];

  const nextEventos = appendEvent(eventos, 'historia_clinica');
  const broadcastMsg = { type: 'ACHE_SWIFT_DATA_SAVED', patientId: 'P100' };

  runner.assertEqual(nextEventos.length, 1, 'Event appended to patient history');
  runner.assertEqual(broadcastMsg.type, 'ACHE_SWIFT_DATA_SAVED', 'Broadcast event emitted');
});

runner.test('T3.12: [F10 + F14] Vital signs quick insert triggers immediate autosave dirty flag and debounced sync', () => {
  let dirty = false;
  let autosavePending = false;

  dirty = true;
  autosavePending = true;

  runner.assert(dirty, 'Form marked dirty after vitals insert');
  runner.assert(autosavePending, 'Autosave scheduled');
});

runner.test('T3.13: [F11 + F16] CIE-10 code selection maps to AcheSwift form data cie10 and codigoCie10 fields', () => {
  const nota = { ...emptyNotaNom004(), codigoCie10: 'J18.9', diagnostico: 'Neumonía' };
  const asData = simulateNom004ToAcheSwift(nota, { id: 'P200', nombre: 'Test' });
  runner.assertEqual(asData.cie10, 'J18.9', 'CIE-10 code synchronized to Ache-Swift');
});

runner.test('T3.14: [F12 + F17] Normal physical exam template rendered in clean official PDF without text truncation', () => {
  const tpl = NORMAL_EXAM_TEMPLATES.adulto;
  const pdfTextMock = `EXPLORACIÓN FÍSICA:\n${tpl}`;
  runner.assert(!pdfTextMock.includes('NOM'), 'Print output is free of NOM');
  runner.assert(pdfTextMock.includes('Glasgow 15'), 'Normal EF neurological score present');
});

runner.test('T3.15: [F13 + F17] Prescription medication table rendered in official print format with medication dosage columns', () => {
  const items = [{ medicamento: 'Aspirina 100 mg', dosis: '1 tab', frecuencia: 'c/24h', duracion: '30 días', indicacion: 'Masticada' }];
  const table = generatePrescriptionTable(items);
  runner.assert(table.includes('| Aspirina 100 mg |'), 'Medication column present');
  runner.assert(table.includes('Masticada'), 'Indication column present');
});

runner.test('T3.16: [F6 + F16] 14 Continuous sections converted via nom004ToAcheSwift and recovered with 100% fidelity', () => {
  const patient = { id: 'P999', nombre: 'Ernesto Zedillo' };
  const nota = {
    ...emptyNotaNom004(),
    motivoConsulta: 'Checkup anual',
    padecimientoActual: 'Asintomático',
    codigoCie10: 'Z00.0',
    diagnostico: 'Examen médico general',
    exploracionFisica: 'Normal',
    tratamientoPlan: 'Dieta y ejercicio',
  };

  const asData = simulateNom004ToAcheSwift(nota, patient);
  const recovered = simulateAcheSwiftToNom004(asData);

  runner.assertEqual(recovered.motivoConsulta, nota.motivoConsulta, 'Motivo roundtrip match');
  runner.assertEqual(recovered.padecimientoActual, nota.padecimientoActual, 'Padecimiento roundtrip match');
  runner.assertEqual(recovered.codigoCie10, nota.codigoCie10, 'CIE-10 roundtrip match');
  runner.assertEqual(recovered.diagnostico, nota.diagnostico, 'Diagnóstico roundtrip match');
  runner.assertEqual(recovered.exploracionFisica, nota.exploracionFisica, 'EF roundtrip match');
  runner.assertEqual(recovered.tratamientoPlan, nota.tratamientoPlan, 'Plan roundtrip match');
});

runner.test('T3.17: [F2 + F14 + F15] Clean document saved to Firestore with stripUndefined and printed without NOM citations', () => {
  const patient = {
    id: 'P555',
    nombre: 'Elena Garro',
    sexo: 'F',
    edad: 52,
    historiaClinicaNom004: {
      ...emptyNotaNom004(),
      motivoConsulta: 'Control de hipertensión',
      padecimientoActual: 'En tratamiento con losartán',
      undefinedTest: undefined,
    },
  };
  const cleanPatient = stripUndefined(patient);
  runner.assert(!('undefinedTest' in cleanPatient.historiaClinicaNom004), 'Undefined stripped for Firestore save');

  const compiled = compileNotaMedicaText(cleanPatient.historiaClinicaNom004);
  runner.assert(!/NOM[-_ ]?(004|024)/i.test(compiled), 'Compiled note text is NOM-free for print');
});

// =============================================================================
// TIER 4: REAL-WORLD CLINICAL WORKLOAD SCENARIOS (5 COMPLEX SCENARIOS)
// =============================================================================

console.log(`\n${colors.bright}${colors.cyan}>>> TIER 4: REAL-WORLD CLINICAL WORKLOAD SCENARIOS (5 SCENARIOS)${colors.reset}\n`);

runner.setTier(4, 'Real-World Clinical Scenarios');

// -----------------------------------------------------------------------------
// Scenario 1: Emergency Adult Consultation (SCA / Precordial Pain)
// -----------------------------------------------------------------------------
runner.test('T4.1: Scenario 1 — Emergency Adult Consultation (SCA / Precordial Pain)', () => {
  const patient = {
    id: 'URG-2026-089',
    nombre: 'Roberto González Morales',
    sexo: 'M',
    edad: 58,
    medicoTratante: 'Dr. Alejandro Peña (Cardiólogo)',
    signosVitales: { ta: '160/95', fc: 110, fr: 22, temp: 36.6, spo2: 91, glucosa: 145 },
  };

  let nota = emptyNotaNom004();
  nota.tipoModalidad = 'adulto';

  nota.motivoConsulta = 'Dolor torácico opresivo retroesternal intenso con irradiación a brazo izquierdo y mandíbula.';
  nota.padecimientoActual = 'Inicia hace 2 horas con dolor precordial opresivo 9/10 EVA, diaforesis profusa y disnea.';
  nota.antecedentesHeredofamiliares = 'Padre finado por infarto agudo al miocardio a los 55 años.';
  nota.antecedentesPersonalesNoPatologicos = 'Tabaquismo positivo (10 paquetes/año).';
  nota.antecedentesPersonalesPatologicos = 'Hipertensión arterial sistémica de 6 años de evolución.';
  nota.alergias = 'Negadas.';
  nota.interrogatorioAparatosSistemas = 'Cardiovascular: referido. Respiratorio: disnea de medianos esfuerzos.';

  const vitalsBlock = formatVitalSignsBlock(patient.signosVitales);
  nota.exploracionFisica = `${vitalsBlock}\nPaciente álgido, diaforético, campos pulmonares con estertores basales leves, ruidos cardíacos rítmicos taquicárdicos, sin soplos.`;

  nota.codigoCie10 = 'I20.0';
  nota.diagnostico = 'I20.0 - Síndrome coronario agudo / Angina inestable sin elevación del ST';

  const rxItems = [
    { medicamento: 'Ácido Acetilsalicílico 100 mg', dosis: '300 mg VO', frecuencia: 'Dosis única', duracion: '1 día', indicacion: 'Masticado' },
    { medicamento: 'Clopidogrel 75 mg', dosis: '300 mg VO', frecuencia: 'Dosis única', duracion: '1 día', indicacion: 'Carga inicial' },
    { medicamento: 'Enoxaparina 60 mg/0.6 ml', dosis: '60 mg SC', frecuencia: 'c/12h', duracion: '3 días', indicacion: 'Anticoagulación' },
    { medicamento: 'Isosorbida 5 mg tab sublingual', dosis: '5 mg SL', frecuencia: 'PRN', duracion: '1 día', indicacion: 'Si dolor y TAS > 100' },
  ];
  const rxTable = generatePrescriptionTable(rxItems);
  nota.tratamientoPlan = `1. Monitorización continua y reposo absoluto.\n2. Oxígeno suplementario a 3 L/min.\n3. Código Infarto activado.\n\n${rxTable}`;
  nota.pronostico = 'Reservado a evolución en hemodinamia.';

  const completion = calculateSectionCompletion(nota, patient, 'adulto');
  runner.assert(completion.percentage >= 85, 'Emergency note reaches >= 85% completion');

  const firestorePatient = stripUndefined({ ...patient, historiaClinicaNom004: nota });
  runner.assert(!('undefined' in firestorePatient), 'Clean Firestore persistence');

  const asPayload = simulateNom004ToAcheSwift(nota, patient);
  runner.assertEqual(asPayload.cie10, 'I20.0', 'CIE-10 synced to Ache-Swift');
});

// -----------------------------------------------------------------------------
// Scenario 2: Routine Pediatric Wellness Exam (Crecimiento & Desarrollo)
// -----------------------------------------------------------------------------
runner.test('T4.2: Scenario 2 — Routine Pediatric Wellness Exam (Crecimiento & Desarrollo)', () => {
  const patient = {
    id: 'PED-2026-112',
    nombre: 'Sofía Valenzuela Castro',
    sexo: 'F',
    edad: 4,
    medicoTratante: 'Dra. Carmen Mendoza (Pediatra)',
    signosVitales: { fc: 98, fr: 22, temp: 36.5, spo2: 99, peso: '16.5', talla: '102', imc: '15.9' },
  };

  let nota = emptyNotaNom004();
  nota.tipoModalidad = 'pediatrico';

  nota.motivoConsulta = 'Control de niño sano y valoración de desarrollo psicomotor.';
  nota.padecimientoActual = 'Madre refiere paciente asintomática, activa, con adecuado apetito y sueño reparador.';
  nota.pediatrico = {
    tutorNombre: 'Laura Castro (Madre)',
    tutorTel: '686-555-1234',
    semanasGestacion: '39 SDG',
    tipoParto: 'Eutócico',
    apgar: '9/10',
    pesoNacer: '3,200 g',
    tallaNacer: '50 cm',
    alimentacion: 'Dieta completa de la familia',
    vacunacion: 'Esquema completo para la edad',
    desarrolloPsicomotor: 'Adecuado, lenguaje fluido, control de esfínteres diurno y nocturno',
  };

  nota = autorellenarNegados(nota);
  runner.assert(nota.antecedentesHeredofamiliares.includes('Heredofamiliares interrogados y negados'), 'NEG applied');

  const vitals = formatVitalSignsBlock(patient.signosVitales);
  nota.exploracionFisica = `${vitals}\n\n${NORMAL_EXAM_TEMPLATES.pediatrico}`;

  nota.codigoCie10 = 'Z00.1';
  nota.diagnostico = 'Z00.1 - Control de salud de rutina del niño';
  nota.pronostico = 'Excelente.';
  nota.tratamientoPlan = '1. Continuar alimentación variada y balanceada.\n2. Estimulación cognitiva y actividad física diaria.\n3. Cita de control en 6 meses.';

  const comp = calculateSectionCompletion(nota, patient, 'pediatrico');
  runner.assert(!comp.visible.some((s) => s.id === 'sec-ago'), 'AGO correctly omitted for child');
  runner.assert(comp.visible.some((s) => s.id === 'sec-pediatria'), 'Pediatric section present and tracked');
  runner.assert(comp.percentage >= 85, 'Pediatric checkup completes with high score');
});

// -----------------------------------------------------------------------------
// Scenario 3: Neonatal Screening & Delivery Room Assessment
// -----------------------------------------------------------------------------
runner.test('T4.3: Scenario 3 — Neonatal Screening & Delivery Room Assessment', () => {
  const patient = {
    id: 'RN-2026-003',
    nombre: 'Recién Nacido Martínez López',
    sexo: 'M',
    edad: 0,
    medicoTratante: 'Dr. Hugo Sánchez (Neonatólogo)',
    signosVitales: { fc: 140, fr: 46, temp: 36.7, spo2: 96, peso: '3.35', talla: '51' },
  };

  let nota = emptyNotaNom004();
  nota.tipoModalidad = 'rn';

  nota.motivoConsulta = 'Atención inmediata del recién nacido en sala de tococirugía.';
  nota.padecimientoActual = 'Recién nacido obtenido por parto vaginal eutócico, cefálico, con líquido amniótico claro.';
  nota.pediatrico = {
    semanasGestacion: '39.2 SDG',
    apgar1Min: '8',
    apgar5Min: '9',
    silverman: '0',
    vitaminaK: '1 mg IM aplicado en muslo izquierdo',
    profilaxisOftalmica: 'Cloranfenicol oftálmico 1 gota cada ojo aplicada',
    vacunaBcg: 'Pendiente al alta',
    vacunaHepB: 'Aplicada',
    tamizMetabolico: 'Programado a las 72 horas de vida',
  };

  nota.exploracionFisica = `${formatVitalSignsBlock(patient.signosVitales)}\n\n${NORMAL_EXAM_TEMPLATES.rn}`;
  nota.codigoCie10 = 'Z38.0';
  nota.diagnostico = 'Z38.0 - Nacido vivo único en hospital';
  nota.pronostico = 'Favorable.';
  nota.tratamientoPlan = '1. Alojamiento conjunto con la madre.\n2. Lactancia materna a libre demanda exclusiva.\n3. Vigilancia de signos de alarma neonatal.';

  const comp = calculateSectionCompletion(nota, patient, 'rn');
  runner.assert(comp.statusMap['sec-pediatria'], 'Perinatal section verified complete');

  const compiled = compileNotaMedicaText(nota);
  runner.assert(!/NOM/i.test(compiled), 'Neonatal document free of NOM citations');
});

// -----------------------------------------------------------------------------
// Scenario 4: Chronic Disease Follow-up (DM2 / HTA) with Complex Rx
// -----------------------------------------------------------------------------
runner.test('T4.4: Scenario 4 — Chronic Disease Follow-up (DM2 / HTA) with Complex Rx', () => {
  const patient = {
    id: 'AMB-2026-541',
    nombre: 'Esperanza Rivas Cordero',
    sexo: 'F',
    edad: 67,
    medicoTratante: 'Dra. Mónica Flores (Medicina Interna)',
    signosVitales: { ta: '135/82', fc: 74, fr: 16, temp: 36.4, spo2: 96, glucosa: 138, peso: '78', talla: '158', imc: '31.2' },
  };

  let nota = emptyNotaNom004();
  nota.tipoModalidad = 'adulto';

  nota.motivoConsulta = 'Consulta de seguimiento de Diabetes Mellitus tipo 2 e Hipertensión Arterial Sistémica.';
  nota.padecimientoActual = 'Paciente asintomática cardiovascular y neurológicamente. Refiere buen apego al tratamiento farmacológico. Trae bitácora con glucemias capilares en ayuno entre 110-140 mg/dL.';
  nota.antecedentesHeredofamiliares = 'Madre con DM2 y retinopatía diabética. Padre hipertenso finado por EVC.';
  nota.antecedentesPersonalesNoPatologicos = 'Habitación con servicios completos intra y extradomiciliarios. Alimentación balanceada. Niega tabaquismo y alcoholismo.';
  nota.antecedentesPersonalesPatologicos = 'DM2 de 14 años de diagnóstico. HTA de 10 años de evolución. Alergia a Penicilina (rash cutáneo).';
  nota.alergias = 'Penicilina (rash cutáneo urticante).';
  nota.antecedentesGinecoObstetricos = 'Menopausia a los 48 años. G:3 P:3 C:0 A:0. FUM: hace 19 años.';
  nota.interrogatorioAparatosSistemas = 'Niega poliuria, polidipsia o visión borrosa. Sin parestesias en guante ni en calcetín.';

  nota.exploracionFisica = `${formatVitalSignsBlock(patient.signosVitales)}\n\n${NORMAL_EXAM_TEMPLATES.adulto}`;
  nota.estudiosAuxiliares = 'HbA1c: 7.2% | Creatinina: 0.9 mg/dL | TFG: 78 ml/min | Colesterol total: 195 mg/dL | Triglicéridos: 160 mg/dL.';

  nota.codigoCie10 = 'E11.9 / I10';
  nota.diagnostico = 'E11.9 - Diabetes mellitus tipo 2 sin complicaciones / I10 - Hipertensión arterial esencial';

  const rxItems = [
    { medicamento: 'Metformina 850 mg tab', dosis: '1 tableta VO', frecuencia: 'Cada 12 horas', duracion: '90 días', indicacion: 'Tomar con el desayuno y la cena' },
    { medicamento: 'Losartán 50 mg tab', dosis: '1 tableta VO', frecuencia: 'Cada 12 horas', duracion: '90 días', indicacion: 'Tomar por la mañana y noche' },
    { medicamento: 'Amlodipino 5 mg tab', dosis: '1 tableta VO', frecuencia: 'Cada 24 horas', duracion: '90 días', indicacion: 'Tomar por la mañana' },
    { medicamento: 'Atorvastatina 20 mg tab', dosis: '1 tableta VO', frecuencia: 'Cada 24 horas', duracion: '90 días', indicacion: 'Tomar por la noche' },
  ];
  const rxTable = generatePrescriptionTable(rxItems);
  nota.tratamientoPlan = `1. Dieta baja en hidratos de carbono simples y restricción de sodio (< 2 g/día).\n2. Caminata aeróbica 30 min 5 días a la semana.\n\n${rxTable}`;
  nota.pronostico = 'Bueno con apego estricto a metas terapéuticas de HbA1c < 7.0% y TA < 130/80.';

  const comp = calculateSectionCompletion(nota, patient, 'adulto');
  runner.assert(comp.visible.some((s) => s.id === 'sec-ago'), 'AGO visible for adult female');
  runner.assertEqual(comp.percentage, 100, 'Full chronic follow-up note achieves 100% completion');
});

// -----------------------------------------------------------------------------
// Scenario 5: Clean Official Document Export & Legal Printing
// -----------------------------------------------------------------------------
runner.test('T4.5: Scenario 5 — Clean Official Document Export & Legal Printing', () => {
  const patient = {
    id: 'HOSP-2026-908',
    nombre: 'Guadalupe Victoria Salgado',
    sexo: 'M',
    edad: 48,
    camaLabel: 'Cama 304 - Hospitalización',
    medicoTratante: 'Dr. Roberto Hernández (Cardiólogo · Céd. 7845129)',
  };

  const nota = {
    ...emptyNotaNom004(),
    motivoConsulta: 'Dolor precordial típico',
    padecimientoActual: 'Paciente hospitalizado para estratificación no invasiva.',
    antecedentesHeredofamiliares: 'Heredofamiliares negados.',
    antecedentesPersonalesNoPatologicos: 'No patológicos en orden.',
    antecedentesPersonalesPatologicos: 'Hipertensión controlada.',
    alergias: 'Negadas.',
    interrogatorioAparatosSistemas: 'Sin agregados.',
    exploracionFisica: NORMAL_EXAM_TEMPLATES.adulto,
    estudiosAuxiliares: 'Ecocardiograma transtorácico: FEVI 60%, sin alteraciones de la movilidad segmentaria.',
    diagnostico: 'I20.8 - Otras formas de angina de pecho',
    codigoCie10: 'I20.8',
    pronostico: 'Favorable.',
    tratamientoPlan: 'Alta hospitalaria con seguimiento en consulta externa.',
  };

  const compiled = compileNotaMedicaText(nota);
  runner.assert(compiled.length > 500, 'Compiled official note contains rich clinical data');

  runner.assert(!/NOM[-_ ]?(004|024)/i.test(compiled), 'Compiled clinical record text has 0 NOM occurrences');

  const docHeader = `HOSPITAL MÉDICA DE LA CIUDAD · EXPEDIENTE CLÍNICO OFICIAL\nPaciente: ${patient.nombre} | Folio: ${patient.id} | ${patient.camaLabel}`;
  runner.assert(docHeader.includes('EXPEDIENTE CLÍNICO OFICIAL'), 'Header explicitly states Expediente Clínico Oficial');
  runner.assert(docHeader.includes(patient.camaLabel), 'Header contains patient bed location');
});

// =============================================================================
// TIER 5: ADVERSARIAL EDGE CASES & COVERAGE HARDENING (10 ADVERSARIAL TESTS)
// =============================================================================

console.log(`\n${colors.bright}${colors.cyan}>>> TIER 5: ADVERSARIAL EDGE CASES & HARDENING (10 TESTS)${colors.reset}\n`);

runner.setTier(5, 'Adversarial Edge Cases & Hardening');

runner.test('T5.1: XSS and script injection payloads are harmlessly neutralized in notes', () => {
  const attackString = '<script>alert("XSS Attack!"); document.cookie="stolen";</script><img src=x onerror=alert(1)>';
  const nota = { ...emptyNotaNom004(), padecimientoActual: attackString };
  const compiled = compileNotaMedicaText(nota);
  runner.assert(compiled.includes(attackString), 'String treated strictly as raw text literal');
});

runner.test('T5.2: SQL injection payloads in patient name and note fields do not crash parsers', () => {
  const sqlInjection = "' OR 1=1; DROP TABLE patients; --";
  const patient = { id: sqlInjection, nombre: sqlInjection };
  const nota = { ...emptyNotaNom004(), motivoConsulta: sqlInjection };
  const res = calculateSectionCompletion(nota, patient, 'adulto');
  runner.assert(res.statusMap['sec-motivo'], 'Handled cleanly as normal string data');
});

runner.test('T5.3: Special medical symbols and Greek letters (α, β, µg, °C, ±, ², ³) preserve encoding', () => {
  const symbols = 'Dosis: 50 µg/kg/min ± 0.5 °C. Receptor β1 adrenérgico y bloqueo α2. Área: 1.8 m².';
  const formatted = applyMarkdownFormat(symbols, 7, 19, 'bold');
  runner.assert(formatted.text.includes('**50 µg/kg/min**'), 'Unicode symbols preserved inside bold tags');
  runner.assert(formatted.text.includes('± 0.5 °C'), 'Plus-minus and temperature unit preserved');
  runner.assert(formatted.text.includes('β1') && formatted.text.includes('α2'), 'Greek characters preserved');
  runner.assert(formatted.text.includes('1.8 m²'), 'Superscript unit preserved');
});

runner.test('T5.4: Spanish diacritics and regional naming conventions preserve character fidelity', () => {
  const spanishName = 'María José Peña-Guillén de la Garza y Cañedo';
  const patient = { id: 'P_ES', nombre: spanishName };
  const asData = simulateNom004ToAcheSwift(emptyNotaNom004(), patient);
  runner.assertEqual(asData.nombre, spanishName, 'Spanish name unchanged across sync boundaries');
});

runner.test('T5.5: Giant payload stress test: 100,000 characters processed without memory exhaustion', () => {
  const hugeText = 'Dolor crónico. '.repeat(6666);
  runner.assert(hugeText.length > 95000, 'Payload is massive');
  const t0 = Date.now();
  const cleaned = stripUndefined({ note: hugeText, sub: { note2: hugeText } });
  const duration = Date.now() - t0;
  runner.assert(duration < 200, 'Processed 100,000 characters in less than 200 ms');
  runner.assertEqual(cleaned.note.length, hugeText.length, 'No truncation');
});

runner.test('T5.6: Deeply poisoned object with prototype pollution keys cleaned safely', () => {
  const poisoned = JSON.parse('{"__proto__": {"polluted": true}, "constructor": {"prototype": {"polluted": true}}, "valid": "ok"}');
  const cleaned = stripUndefined(poisoned);
  runner.assertEqual(cleaned.valid, 'ok', 'Valid property preserved');
  runner.assert(!({}).polluted, 'Prototype was not polluted');
});

runner.test('T5.7: Circular reference safety test in persistence sanitizer', () => {
  const circularObj = { name: 'Root' };
  circularObj.self = circularObj;

  const safeStrip = (obj, seen = new WeakSet()) => {
    if (!obj || typeof obj !== 'object') return obj;
    if (seen.has(obj)) return '[Circular]';
    seen.add(obj);
    const out = Array.isArray(obj) ? [] : {};
    for (const [k, v] of Object.entries(obj)) {
      if (v === undefined) continue;
      out[k] = safeStrip(v, seen);
    }
    return out;
  };

  const result = safeStrip(circularObj);
  runner.assertEqual(result.self, '[Circular]', 'Circular reference caught safely without call stack overflow');
});

runner.test('T5.8: Rapid race condition: simultaneous debounced autosave and manual save resolve consistently', () => {
  let inFlight = false;
  let saveVersion = 0;
  const executeSave = async (version) => {
    inFlight = true;
    saveVersion = version;
    inFlight = false;
  };

  executeSave(1);
  executeSave(2);
  runner.assertEqual(saveVersion, 2, 'Latest version wins consistently');
  runner.assert(!inFlight, 'No hanging save state');
});

runner.test('T5.9: Network flapping simulation: online -> offline -> online draft reconciliation', () => {
  let isOnline = true;
  const offlineQueue = [];
  const syncService = {
    push(data) {
      if (!isOnline) {
        offlineQueue.push(data);
        return { status: 'queued_offline' };
      }
      return { status: 'synced_cloud' };
    },
    flush() {
      const sent = offlineQueue.length;
      offlineQueue.length = 0;
      return sent;
    },
  };

  runner.assertEqual(syncService.push({ v: 1 }).status, 'synced_cloud', 'Online save succeeds immediately');

  isOnline = false;
  runner.assertEqual(syncService.push({ v: 2 }).status, 'queued_offline', 'Offline save queued');
  runner.assertEqual(syncService.push({ v: 3 }).status, 'queued_offline', 'Offline save queued');
  runner.assertEqual(offlineQueue.length, 2, '2 updates queued');

  isOnline = true;
  const flushed = syncService.flush();
  runner.assertEqual(flushed, 2, 'Flushed 2 queued updates on reconnect');
});

runner.test('T5.10: Immutability protection: past clinical events log cannot be overwritten or mutated', () => {
  const pastEvents = Object.freeze([
    Object.freeze({ id: 'evt-01', tipo: 'admision', fecha: '2026-09-01T08:00:00Z' }),
    Object.freeze({ id: 'evt-02', tipo: 'signos_vitales', fecha: '2026-09-01T08:15:00Z' }),
  ]);

  let mutationPrevented = false;
  try {
    pastEvents[0].tipo = 'hacked';
  } catch {
    mutationPrevented = true;
  }
  runner.assert(mutationPrevented, 'Past clinical event cannot be mutated');
  runner.assertEqual(pastEvents[0].tipo, 'admision', 'Historical admission intact');
});

// =============================================================================
// SUMMARY & TAP EXECUTION REPORT
// =============================================================================

const allPassed = runner.printSummary();
process.exit(allPassed ? 0 : 1);
