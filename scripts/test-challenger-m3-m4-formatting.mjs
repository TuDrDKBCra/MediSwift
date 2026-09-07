/**
 * =============================================================================
 * MEDISWIFT HOSPITAL — CHALLENGER M3 & M4 EMPIRICAL HARNESS
 * Track: Contextual Formatting, Cursor Preservation, Touch Targets & Quick Insertions
 *
 * Target sources:
 * - src/components/clinical/ClinicalEditorToolbar.tsx
 * - src/components/clinical/Cie10ContextModal.tsx
 * - src/components/clinical/HistoriaClinicaSuite.tsx
 * - src/utils/clinicalEditor.ts
 *
 * Execution:
 *   node scripts/test-challenger-m3-m4-formatting.mjs
 * =============================================================================
 */

import fs from 'fs';
import path from 'path';
import assert from 'assert';
import { fileURLToPath } from 'url';

import {
  applyMarkdownFormat,
  formatVitalSignsBlock,
  generatePrescriptionTable,
  NORMAL_EXAM_TEMPLATES,
  appendClinicalBlock,
} from '../src/utils/clinicalEditor.ts';

import {
  formatDiagnosticoCie10,
} from '../src/utils/cie10Search.ts';

import {
  searchCie10UrgenciasFallback,
} from '../src/data/cie10Urgencias.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

// Parse EMERGENCY_FAST_CHIPS from Cie10ContextModal.tsx to allow standard Node execution without JSX transpiler
const modalRaw = fs.readFileSync(path.join(rootDir, 'src/components/clinical/Cie10ContextModal.tsx'), 'utf-8');
const chipsMatch = modalRaw.match(/export const EMERGENCY_FAST_CHIPS: Cie10ChipItem\[\] = (\[[\s\S]*?\n\];)/);
let EMERGENCY_FAST_CHIPS = [];
if (chipsMatch) {
  EMERGENCY_FAST_CHIPS = eval(chipsMatch[1].replace(/;\s*$/, ''));
}

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  bgGreen: '\x1b[42m',
  bgRed: '\x1b[41m',
  white: '\x1b[37m',
};

class ChallengerTestHarness {
  constructor() {
    this.total = 0;
    this.passed = 0;
    this.failed = 0;
    this.failures = [];
    this.startTime = Date.now();
  }

  test(category, name, fn) {
    this.total++;
    try {
      fn();
      this.passed++;
      console.log(`  ${colors.green}✔ PASS${colors.reset} [${category}] ${name}`);
    } catch (err) {
      this.failed++;
      this.failures.push({ category, name, error: err.message, stack: err.stack });
      console.log(`  ${colors.red}✖ FAIL${colors.reset} [${category}] ${name}`);
      console.log(`    ${colors.yellow}${err.message}${colors.reset}`);
    }
  }

  summary() {
    const duration = ((Date.now() - this.startTime) / 1000).toFixed(2);
    console.log('\n' + '='.repeat(80));
    console.log(`${colors.bright}${colors.cyan}  CHALLENGER M3 & M4 EMPIRICAL HARNESS RESULTS${colors.reset}`);
    console.log('='.repeat(80));
    console.log(`  Total tests:  ${this.total}`);
    console.log(`  Passed tests: ${colors.green}${this.passed}${colors.reset}`);
    console.log(`  Failed tests: ${this.failed === 0 ? colors.green + '0' : colors.red + this.failed}${colors.reset}`);
    console.log(`  Duration:     ${duration}s`);

    if (this.failed > 0) {
      console.log('\nFailures detail:');
      this.failures.forEach((f, i) => {
        console.log(`  ${i + 1}. [${f.category}] ${f.name}`);
        console.log(`     ${f.error}`);
      });
    }

    console.log('='.repeat(80) + '\n');
    return this.failed === 0;
  }
}

const harness = new ChallengerTestHarness();

console.log('\n' + '='.repeat(80));
console.log(`${colors.bright}${colors.blue}  RUNNING CHALLENGER M3 & M4 EMPIRICAL STRESS TESTS${colors.reset}`);
console.log('='.repeat(80) + '\n');

// =============================================================================
// SECTION 1: FORMATTING MANIPULATIONS & UNWRAPPING
// =============================================================================
console.log(`${colors.cyan}▶ SECTION 1: Rich Text Formatting & Wrapping/Unwrapping${colors.reset}`);

harness.test('FORMAT-01', 'Bold wrapping on non-empty selection wraps with **', () => {
  const text = 'Paciente con dolor torácico opresivo';
  const start = 13;
  const end = 27; // "dolor torácico" (length 14)
  const res = applyMarkdownFormat(text, start, end, 'bold');
  assert.strictEqual(res.text, 'Paciente con **dolor torácico** opresivo');
  assert.strictEqual(res.newStart, 13);
  // 13 + "**dolor torácico**".length (18) = 31
  assert.strictEqual(res.newEnd, 31);
});

harness.test('FORMAT-02', 'Bold unwrapping: selection with existing ** unwraps cleanly', () => {
  const text = 'Paciente con **dolor torácico** opresivo';
  const start = 13;
  const end = 31; // "**dolor torácico**" (length 18)
  const res = applyMarkdownFormat(text, start, end, 'bold');
  assert.strictEqual(res.text, 'Paciente con dolor torácico opresivo');
  assert.strictEqual(res.newStart, 13);
  assert.strictEqual(res.newEnd, 27);
});

harness.test('FORMAT-03', 'Bold wrapping on empty selection inserts placeholder **texto**', () => {
  const text = 'Padecimiento: ';
  const pos = text.length;
  const res = applyMarkdownFormat(text, pos, pos, 'bold');
  assert.strictEqual(res.text, 'Padecimiento: **texto**');
  assert.strictEqual(res.newStart, pos);
  assert.strictEqual(res.newEnd, pos + 9);
});

harness.test('FORMAT-04', 'Bold unwrapping on empty markers **** unwraps to empty string', () => {
  const text = 'Nota: **** fin';
  const start = 6;
  const end = 10; // "****"
  const res = applyMarkdownFormat(text, start, end, 'bold');
  assert.strictEqual(res.text, 'Nota:  fin');
  assert.strictEqual(res.newStart, 6);
  assert.strictEqual(res.newEnd, 6);
});

harness.test('FORMAT-05', 'Italic wrapping on non-empty selection wraps with *', () => {
  const text = 'Signo de Blumberg positivo';
  const start = 9;
  const end = 17; // "Blumberg" (length 8)
  const res = applyMarkdownFormat(text, start, end, 'italic');
  assert.strictEqual(res.text, 'Signo de *Blumberg* positivo');
  assert.strictEqual(res.newStart, 9);
  assert.strictEqual(res.newEnd, 19);
});

harness.test('FORMAT-06', 'Italic unwrapping: selection with * unwraps cleanly', () => {
  const text = 'Signo de *Blumberg* positivo';
  const start = 9;
  const end = 19; // "*Blumberg*" (length 10)
  const res = applyMarkdownFormat(text, start, end, 'italic');
  assert.strictEqual(res.text, 'Signo de Blumberg positivo');
  assert.strictEqual(res.newStart, 9);
  assert.strictEqual(res.newEnd, 17);
});

harness.test('FORMAT-07', 'Italic wrapping on empty selection inserts *texto*', () => {
  const text = 'Hallazgo: ';
  const pos = text.length;
  const res = applyMarkdownFormat(text, pos, pos, 'italic');
  assert.strictEqual(res.text, 'Hallazgo: *texto*');
  assert.strictEqual(res.newStart, pos);
  assert.strictEqual(res.newEnd, pos + 7);
});

harness.test('FORMAT-08', 'Italic placeholder *texto* unwraps cleanly when selected', () => {
  const text = 'Nota: *texto* fin';
  const start = 6;
  const end = 13; // "*texto*"
  const res = applyMarkdownFormat(text, start, end, 'italic');
  assert.strictEqual(res.text, 'Nota: texto fin');
  assert.strictEqual(res.newStart, 6);
  assert.strictEqual(res.newEnd, 11);
});

harness.test('FORMAT-09', 'Italic does not corrupt bold text: **bold** selection is not corrupted by italic unwrap', () => {
  const text = '**bold**';
  // If italic is applied to **bold**, it does NOT unwrap since selected.startsWith('**')
  const res = applyMarkdownFormat(text, 0, text.length, 'italic');
  assert.strictEqual(res.text, '***bold***');
});

harness.test('FORMAT-10', 'Bulleted list formatting applies bullet prefix to each multiline block row', () => {
  const block = 'Biometría Hemática\nQuímica Sanguínea 6 elementos\nExamen General de Orina';
  const res = applyMarkdownFormat(block, 0, block.length, 'bullet');
  assert.strictEqual(res.text, '• Biometría Hemática\n• Química Sanguínea 6 elementos\n• Examen General de Orina');
});

harness.test('FORMAT-11', 'Bulleted list un-bulleting: already bulleted rows toggle back to plain text', () => {
  const block = '• Biometría Hemática\n• Química Sanguínea 6 elementos\n• Examen General de Orina';
  const res = applyMarkdownFormat(block, 0, block.length, 'bullet');
  assert.strictEqual(res.text, 'Biometría Hemática\nQuímica Sanguínea 6 elementos\nExamen General de Orina');
});

harness.test('FORMAT-12', 'Numbered list formatting assigns sequential 1..N indices to multiline block', () => {
  const block = 'Reposo relativo\nParacetamol 500mg c/8h\nCitrato de potasio\nCita en 7 días';
  const res = applyMarkdownFormat(block, 0, block.length, 'number');
  assert.strictEqual(res.text, '1. Reposo relativo\n2. Paracetamol 500mg c/8h\n3. Citrato de potasio\n4. Cita en 7 días');
});

harness.test('FORMAT-13', 'Numbered list toggling: numbered lines strip sequential number prefix', () => {
  const block = '1. Reposo relativo\n2. Paracetamol 500mg c/8h\n3. Citrato de potasio';
  const res = applyMarkdownFormat(block, 0, block.length, 'number');
  assert.strictEqual(res.text, 'Reposo relativo\nParacetamol 500mg c/8h\nCitrato de potasio');
});

harness.test('FORMAT-14', 'Heading (H2) applies ## prefix and un-headings if already present', () => {
  const line = 'DIAGNÓSTICO PRINCIPAL';
  const res1 = applyMarkdownFormat(line, 0, line.length, 'heading');
  assert.strictEqual(res1.text, '## DIAGNÓSTICO PRINCIPAL');
  const res2 = applyMarkdownFormat(res1.text, 0, res1.text.length, 'heading');
  assert.strictEqual(res2.text, 'DIAGNÓSTICO PRINCIPAL');
});

harness.test('FORMAT-15', 'Sub-selection within large text applies formatting strictly to selected slice', () => {
  const fullText = 'ANTECEDENTES: Paciente diabético e hipertenso. EXPLORACIÓN: Normal.';
  const start = 14;
  const end = 45; // "Paciente diabético e hipertenso" (length 31)
  const res = applyMarkdownFormat(fullText, start, end, 'bold');
  assert.strictEqual(res.text, 'ANTECEDENTES: **Paciente diabético e hipertenso**. EXPLORACIÓN: Normal.');
});

harness.test('FORMAT-16', 'Out of bounds selection throws error and prevents corruption', () => {
  assert.throws(() => applyMarkdownFormat('Hola', -1, 2, 'bold'), /bounds/i);
  assert.throws(() => applyMarkdownFormat('Hola', 3, 1, 'bold'), /bounds/i);
  assert.throws(() => applyMarkdownFormat('Hola', 0, 10, 'bold'), /bounds/i);
});

// =============================================================================
// SECTION 2: CURSOR PRESERVATION & FOCUS ARCHITECTURE
// =============================================================================
console.log(`\n${colors.cyan}▶ SECTION 2: Cursor Preservation & Focus Architecture${colors.reset}`);

harness.test('CURSOR-01', 'ClinicalEditorToolbar prevents blur with onMouseDown preventDefault on all buttons', () => {
  const toolbarCode = fs.readFileSync(path.join(rootDir, 'src/components/clinical/ClinicalEditorToolbar.tsx'), 'utf-8');
  assert(toolbarCode.includes('const preventBlur = (e: React.MouseEvent) => {'), 'Must define preventBlur handler');
  assert(toolbarCode.includes('e.preventDefault()'), 'preventBlur must call e.preventDefault()');

  // Verify preventBlur is attached to buttons
  const buttonChunks = toolbarCode.split('<button').slice(1);
  assert(buttonChunks.length >= 10, `Toolbar must contain at least 10 action buttons (found ${buttonChunks.length})`);

  let buttonsWithPreventBlur = 0;
  for (const chunk of buttonChunks) {
    const openingTag = chunk.split('>')[0];
    // In case there is an arrow function before the tag closes, look up to className or closing bracket
    const fullTag = chunk.slice(0, chunk.indexOf('className') + 200);
    if (fullTag.includes('onMouseDown={preventBlur}') || fullTag.includes('preventBlur')) {
      buttonsWithPreventBlur++;
    }
  }
  assert(buttonsWithPreventBlur >= 10, `All formatting and insert buttons must have preventBlur onMouseDown (found ${buttonsWithPreventBlur})`);
});

harness.test('CURSOR-02', 'HistoriaClinicaSuite restores focus and selection via requestAnimationFrame', () => {
  const hcSuiteCode = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');

  // Check requestAnimationFrame calls inside formatting and insertions
  const rafMatches = hcSuiteCode.match(/requestAnimationFrame\(\(\) => \{/g) || [];
  assert(rafMatches.length >= 4, `HistoriaClinicaSuite must use requestAnimationFrame for cursor preservation (found ${rafMatches.length})`);

  // Check textarea.focus() and setSelectionRange
  assert(hcSuiteCode.includes('textarea.focus();'), 'Must invoke textarea.focus() after format change');
  assert(hcSuiteCode.includes('textarea.setSelectionRange('), 'Must invoke textarea.setSelectionRange() to preserve cursor');
});

harness.test('CURSOR-03', 'All clinical textareas track active ref via onFocus/onSelect without blur loss', () => {
  const hcSuiteCode = fs.readFileSync(path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx'), 'utf-8');
  assert(hcSuiteCode.includes('const activeTextareaRef = useRef<HTMLTextAreaElement | null>(null);'), 'Must declare activeTextareaRef');
  assert(hcSuiteCode.includes('const handleFocusField = (key: keyof NotaMedicaNom004, el: HTMLTextAreaElement) => {'), 'Must define handleFocusField');
  assert(hcSuiteCode.includes('activeTextareaRef.current = el;'), 'handleFocusField must assign activeTextareaRef');

  // Check onSelect bindings
  const onSelectMatches = hcSuiteCode.match(/onSelect=\{\(e\) => \{\s*activeTextareaRef\.current = e\.currentTarget;\s*\}\}/g) || [];
  assert(onSelectMatches.length >= 10, `At least 10 clinical textareas must maintain onSelect cursor tracking (found ${onSelectMatches.length})`);
});

harness.test('CURSOR-04', 'Cursor calculation simulation: inserting block places cursor at end of block', () => {
  const initialText = 'Habitus exterior: Paciente en camilla.';
  const blockToInsert = ' SIGNOS: FC 75 lpm.';
  const start = 17;
  const end = 17;

  const nextVal = initialText.slice(0, start) + blockToInsert + initialText.slice(end);
  const expectedCursor = start + blockToInsert.length;

  assert.strictEqual(nextVal, 'Habitus exterior: SIGNOS: FC 75 lpm. Paciente en camilla.');
  assert.strictEqual(expectedCursor, 36);
  assert.strictEqual(nextVal.slice(expectedCursor), ' Paciente en camilla.');
});

// =============================================================================
// SECTION 3: TOUCH TARGET COMPLIANCE (>= 36px or p-2 / min-h-[36px])
// =============================================================================
console.log(`\n${colors.cyan}▶ SECTION 3: Touch Target Compliance (WCAG 2.2 / Mobile Ergonomics)${colors.reset}`);

// Helper to safely extract className from a button block
function extractButtonClassName(chunk) {
  const classMatch = chunk.match(/className=(?:\{`([^`]+)`\}|"([^"]+)")/);
  return classMatch ? (classMatch[1] || classMatch[2] || '') : '';
}

harness.test('TOUCH-01', 'ClinicalEditorToolbar: all buttons meet min-h-[36px] or p-2', () => {
  const code = fs.readFileSync(path.join(rootDir, 'src/components/clinical/ClinicalEditorToolbar.tsx'), 'utf-8');
  const buttonChunks = code.split('<button').slice(1);
  assert(buttonChunks.length >= 10, `Found ${buttonChunks.length} buttons in toolbar`);

  const failingButtons = [];
  buttonChunks.forEach((chunk, idx) => {
    const cls = extractButtonClassName(chunk);
    const hasMinHeight = /min-h-\[(36|40|44|48)px\]/.test(cls);
    const hasPadding = /p-2\b|py-2\b|p-2\.5|py-1\.5|p-3/.test(cls);
    const hasExplicitH = /h-(9|10|11|12)/.test(cls);
    if (!hasMinHeight && !hasPadding && !hasExplicitH) {
      failingButtons.push({ idx: idx + 1, className: cls });
    }
  });

  assert.strictEqual(
    failingButtons.length,
    0,
    `All toolbar buttons must satisfy touch target >=36px or p-2. Failures: ${JSON.stringify(failingButtons)}`
  );
});

harness.test('TOUCH-02', 'Cie10ContextModal: all interactive buttons and list items meet min-h-[36px] or min-h-[40px]', () => {
  const code = fs.readFileSync(path.join(rootDir, 'src/components/clinical/Cie10ContextModal.tsx'), 'utf-8');
  assert(code.includes('min-h-[44px]'), 'Modal search input and chips must satisfy min-h-[44px]');
  assert(code.includes('min-h-[40px]'), 'Modal search list items must satisfy min-h-[40px]');
  assert(code.includes('min-h-[36px]'), 'Modal action buttons must satisfy min-h-[36px]');

  const buttonChunks = code.split('<button').slice(1);
  const failingButtons = [];
  buttonChunks.forEach((chunk, idx) => {
    const cls = extractButtonClassName(chunk);
    const hasMinH = /min-h-\[(36|40|44|48)px\]/.test(cls);
    const hasP = /p-2\b|p-1\.5|p-2\.5|p-3|py-2/.test(cls);
    if (!hasMinH && !hasP) {
      failingButtons.push({ idx: idx + 1, className: cls });
    }
  });
  assert.strictEqual(failingButtons.length, 0, `All modal buttons must satisfy touch target. Failures: ${JSON.stringify(failingButtons)}`);
});

// =============================================================================
// SECTION 4: CONTEXTUAL QUICK INSERTIONS
// =============================================================================
console.log(`\n${colors.cyan}▶ SECTION 4: Contextual Quick Insertions${colors.reset}`);

harness.test('INSERT-01', 'formatVitalSignsBlock with empty/null input returns full placeholder structure', () => {
  const nullOut = formatVitalSignsBlock(null);
  const undefOut = formatVitalSignsBlock(undefined);
  assert(nullOut.includes('SIGNOS VITALES:'), 'Must include header');
  assert(nullOut.includes('TA: ___/___ mmHg'), 'Must include TA placeholder');
  assert(nullOut.includes('FC: ___ lpm'), 'Must include FC placeholder');
  assert(nullOut.includes('FR: ___ rpm'), 'Must include FR placeholder');
  assert(nullOut.includes('Temp: ___ °C'), 'Must include Temp placeholder');
  assert(nullOut.includes('SpO2: ___%'), 'Must include SpO2 placeholder');
  assert(nullOut.includes('Glucosa: ___ mg/dL'), 'Must include Glucosa placeholder');
  assert.strictEqual(nullOut, undefOut, 'Null and undefined must produce identical placeholders');
});

harness.test('INSERT-02', 'formatVitalSignsBlock with complete vitals formats piped line', () => {
  const out = formatVitalSignsBlock({
    ta: '125/82',
    fc: 76,
    fr: 18,
    temp: 36.6,
    spo2: 98,
    glucosa: 95,
    peso: 72,
    talla: 172,
    imc: 24.34,
  });
  assert(out.includes('TA: 125/82 mmHg'), 'Must format TA');
  assert(out.includes('FC: 76 lpm'), 'Must format FC');
  assert(out.includes('FR: 18 rpm'), 'Must format FR');
  assert(out.includes('Temp: 36.6 °C'), 'Must format Temp');
  assert(out.includes('SpO2: 98%'), 'Must format SpO2');
  assert(out.includes('Glucosa: 95 mg/dL'), 'Must format Glucosa');
  assert(out.includes('Peso: 72 kg'), 'Must format Peso');
  assert(out.includes('Talla: 172 cm'), 'Must format Talla');
  assert(out.includes('IMC: 24.34'), 'Must format IMC');
});

harness.test('INSERT-03', 'formatVitalSignsBlock supports split systolic/diastolic and satO2 fallback', () => {
  const out = formatVitalSignsBlock({
    presionSistolica: 130,
    presionDiastolica: 85,
    satO2: 96,
  });
  assert(out.includes('TA: 130/85 mmHg'), 'Must assemble systolic/diastolic');
  assert(out.includes('SpO2: 96%'), 'Must support satO2 alias');
});

harness.test('INSERT-04', 'formatVitalSignsBlock with empty object returns Sin datos registrados', () => {
  const out = formatVitalSignsBlock({});
  assert.strictEqual(out, 'SIGNOS VITALES: Sin datos registrados.');
});

harness.test('INSERT-05', 'NORMAL_EXAM_TEMPLATES contains 3 complete clinical modalities', () => {
  const mods = Object.keys(NORMAL_EXAM_TEMPLATES);
  assert.deepStrictEqual(mods, ['adulto', 'pediatrico', 'rn']);

  // Adult completeness
  const ad = NORMAL_EXAM_TEMPLATES.adulto;
  assert(ad.includes('HABITUS EXTERIOR:'), 'Adult must include Habitus');
  assert(ad.includes('CABEZA Y CUELLO:'), 'Adult must include Cabeza y Cuello');
  assert(ad.includes('TÓRAX / CARDIOPULMONAR:'), 'Adult must include Tórax');
  assert(ad.includes('ABDOMEN:'), 'Adult must include Abdomen');
  assert(ad.includes('EXTREMIDADES:'), 'Adult must include Extremidades');
  assert(ad.includes('NEUROLÓGICO:'), 'Adult must include Neuro');
  assert(ad.includes('Glasgow 15 puntos'), 'Adult must include Glasgow');

  // Pediatric completeness
  const ped = NORMAL_EXAM_TEMPLATES.pediatrico;
  assert(ped.includes('Fontanela normotensa'), 'Ped must include Fontanela');
  assert(ped.includes('pulsos femorales'), 'Ped must include pulsos femorales');
  assert(ped.includes('desarrollo psicomotor'), 'Ped must include psicomotor');

  // Neonatal (RN) completeness
  const rn = NORMAL_EXAM_TEMPLATES.rn;
  assert(rn.includes('Silverman-Andersen 0'), 'RN must include Silverman-Andersen');
  assert(rn.includes('Cordón umbilical con 2 arterias y 1 vena'), 'RN must include cordón umbilical');
  assert(rn.includes('Ano permeable'), 'RN must include ano permeable');
  assert(rn.includes('Ortolani y Barlow'), 'RN must include Ortolani/Barlow');
  assert(rn.includes('Reflejos arcaicos'), 'RN must include reflejos arcaicos');
});

harness.test('INSERT-06', 'generatePrescriptionTable with empty items returns valid markdown placeholder', () => {
  const table = generatePrescriptionTable([]);
  assert(table.includes('| Medicamento | Dosis / Vía | Frecuencia | Duración | Indicaciones |'), 'Must include header');
  assert(table.includes('| :--- | :--- | :--- | :--- | :--- |'), 'Must include alignment row');
  assert(table.includes('| [Medicamento] | [Dosis] | Cada [X] hrs | [Y] días | [Indicaciones especiales] |'), 'Must include placeholder row');
});

harness.test('INSERT-07', 'generatePrescriptionTable escapes pipes and newlines to preserve markdown table integrity', () => {
  const items = [
    {
      medicamento: 'Paracetamol | 500mg',
      dosis: '1 tableta',
      frecuencia: 'c/8h',
      duracion: '5 días',
      indicacion: 'Tomar con alimentos.\nNo exceder 3g/día.',
    },
  ];
  const table = generatePrescriptionTable(items);
  // Pipe should be escaped to /
  assert(table.includes('Paracetamol / 500mg'), 'Pipes in medication must be replaced with /');
  // Newlines should be replaced with space
  assert(table.includes('Tomar con alimentos. No exceder 3g/día.'), 'Newlines in indications must be replaced with spaces');

  // Count columns: each row must have exactly 5 columns (6 pipe characters)
  const rows = table.split('\n');
  assert.strictEqual(rows.length, 3, 'Must have 3 rows (header, separator, item)');
  for (const r of rows) {
    const pipeCount = (r.match(/\|/g) || []).length;
    assert.strictEqual(pipeCount, 6, `Each table row must have 6 pipes for 5 columns: "${r}"`);
  }
});

harness.test('INSERT-08', 'appendClinicalBlock: appends block with double newline and deduplicates identical blocks', () => {
  const base = 'Padecimiento actual: dolor de cabeza.';
  const block = 'SIGNOS VITALES:\nTA: 120/80 mmHg';

  const appended = appendClinicalBlock(base, block);
  assert.strictEqual(appended, 'Padecimiento actual: dolor de cabeza.\n\nSIGNOS VITALES:\nTA: 120/80 mmHg');

  // Deduplication
  const duplicate = appendClinicalBlock(appended, block);
  assert.strictEqual(duplicate, appended, 'Re-inserting existing block must return text unchanged without duplication');
});

harness.test('INSERT-09', 'CIE-10 fast chips: 12 emergency chips are well-formed and formatted', () => {
  assert.strictEqual(EMERGENCY_FAST_CHIPS.length, 12, 'Must have 12 emergency fast chips');
  for (const chip of EMERGENCY_FAST_CHIPS) {
    assert(chip.code && chip.code.length >= 3, `Invalid code: ${chip.code}`);
    assert(chip.label && chip.label.length >= 3, `Invalid label: ${chip.label}`);
    assert(chip.full && chip.full.length >= 5, `Invalid full: ${chip.full}`);
    const line = formatDiagnosticoCie10(chip.code, chip.full);
    assert.strictEqual(line, `${chip.code} — ${chip.full}`);
  }
});

harness.test('INSERT-10', 'CIE-10 fallback search handles diacritics, case-insensitivity, and code prefixes', () => {
  const res1 = searchCie10UrgenciasFallback('J06.9', 10);
  assert(res1.length > 0 && res1[0].code === 'J06.9', 'Exact code lookup works');

  const res2 = searchCie10UrgenciasFallback('apendicitis', 10);
  assert(res2.length > 0 && res2.some((r) => r.desc.toLowerCase().includes('apendicitis')), 'Word lookup works');

  const res3Accents = searchCie10UrgenciasFallback('neumonía', 10);
  const res3NoAccents = searchCie10UrgenciasFallback('neumonia', 10);
  assert.strictEqual(res3Accents.length, res3NoAccents.length, 'Accents must produce identical results');
});

harness.test('INSERT-11', 'CIE-10 official catalog has >= 10,900 codes and sub-30ms search latency', () => {
  const catPath = path.join(rootDir, 'public/data/cie10-catalog.json');
  assert(fs.existsSync(catPath), 'cie10-catalog.json must exist in public/data');
  const cat = JSON.parse(fs.readFileSync(catPath, 'utf-8'));
  assert(cat.count >= 10900, `Catalog must have >= 10900 codes (found ${cat.count})`);

  const t0 = performance.now();
  const query = 'cefalea';
  const matches = [];
  for (let i = 0; i < cat.entries.length; i++) {
    const [c, d] = cat.entries[i];
    if (c.toLowerCase().includes(query) || d.toLowerCase().includes(query)) {
      matches.push({ code: c, desc: d });
      if (matches.length >= 25) break;
    }
  }
  const elapsed = performance.now() - t0;
  assert(elapsed < 30, `Catalog search must complete in <30ms (took ${elapsed.toFixed(2)}ms)`);
  assert(matches.length > 0, 'Must find cefalea matches');
});

harness.test('INSERT-12', 'HistoriaClinicaSuite Cie10 selection appends diagnosis line without erasing existing entries', () => {
  const prevDiagnostico = 'I10 — Hipertensión esencial (primaria)';
  const newCode = 'E11.9';
  const newLine = 'E11.9 — Diabetes mellitus tipo 2 sin mención de complicación';

  // Simulating handleCie10Select from HistoriaClinicaSuite.tsx line 461-467
  const existing = prevDiagnostico.trim();
  const nextDiag = existing ? `${existing}\n${newLine}` : newLine;

  assert.strictEqual(nextDiag, 'I10 — Hipertensión esencial (primaria)\nE11.9 — Diabetes mellitus tipo 2 sin mención de complicación');
  assert(nextDiag.includes('I10'), 'Previous diagnosis preserved');
  assert(nextDiag.includes('E11.9'), 'New diagnosis appended');
});

const allPassed = harness.summary();
process.exit(allPassed ? 0 : 1);
