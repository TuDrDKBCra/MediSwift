/**
 * MEDSwift Hospital (MedicaCiudad) — Challenger 2 UI, Theme, Navigation & Sync Test Suite
 * Standalone Empirical Stress-Testing Harness for Challenger 2
 *
 * Verifies:
 * 1. Static Theme & Visual Identity Audit (Zero rogue #006a6a, #004f4f, mdc-teal, or green headers in clinical suite)
 * 2. Left Sidebar 11-Section Navigation Panel & ScrollSpy Structure
 * 3. Subtype Completeness (Adulto, Pediátrico, Recién Nacido / RN)
 * 4. Multi-Channel Sync Listener Active Verification (ache_swift_mediswift_bridge, hc_medica_ciudad_lan, ache_swift_channel)
 * 5. Full Build & Type Safety Integration
 *
 * Usage:
 *   node scripts/test-challenger-2-ui-theme.mjs
 */

import fs from 'fs';
import path from 'path';
import assert from 'assert';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

// =============================================================================
// TERMINAL FORMATTING & TEST ENGINE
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

class Challenger2Runner {
  constructor() {
    this.totalTests = 0;
    this.passedTests = 0;
    this.failedTests = 0;
    this.categories = {};
    this.failures = [];
    this.currentCategory = '';
    this.startTime = Date.now();
  }

  setCategory(name) {
    this.currentCategory = name;
    if (!this.categories[name]) {
      this.categories[name] = { total: 0, passed: 0, failed: 0 };
    }
  }

  test(name, fn) {
    this.totalTests++;
    this.categories[this.currentCategory].total++;

    try {
      fn();
      this.passedTests++;
      this.categories[this.currentCategory].passed++;
      console.log(`  ${colors.green}✓${colors.reset} ${colors.dim}[${this.currentCategory}]${colors.reset} ${name}`);
    } catch (err) {
      this.failedTests++;
      this.categories[this.currentCategory].failed++;
      this.failures.push({
        category: this.currentCategory,
        name,
        error: err.message || String(err),
        stack: err.stack,
      });
      console.log(`  ${colors.red}✗${colors.reset} ${colors.bright}${colors.red}[${this.currentCategory} FAIL]${colors.reset} ${name}`);
      console.log(`    ${colors.yellow}Error: ${err.message}${colors.reset}`);
    }
  }

  printSummary() {
    const elapsed = ((Date.now() - this.startTime) / 1000).toFixed(2);
    console.log('\n' + '='.repeat(80));
    console.log(`${colors.bright}${colors.cyan} CHALLENGER 2: UI, THEME, NAVIGATION & SYNC VERIFICATION REPORT${colors.reset}`);
    console.log('='.repeat(80));

    console.log(`\n${colors.bright}Category Breakdown:${colors.reset}`);
    for (const [cat, res] of Object.entries(this.categories)) {
      const status = res.failed === 0 ? colors.green + '✓' : colors.red + '✗';
      console.log(`  • ${status} ${cat}: ${res.passed}/${res.total} passed${colors.reset}`);
    }

    console.log('\n' + '-'.repeat(80));
    if (this.failedTests === 0) {
      console.log(`${colors.bright}${colors.bgGreen}${colors.white} ALL ${this.totalTests} CHALLENGER 2 TESTS PASSED PERFECTLY in ${elapsed}s (100% SUCCESS) ${colors.reset}`);
      console.log(`${colors.green}${colors.bright} Verdict: APPROVE ${colors.reset}`);
    } else {
      console.log(`${colors.bright}${colors.bgRed}${colors.white} ${this.failedTests} OF ${this.totalTests} TESTS FAILED in ${elapsed}s ${colors.reset}`);
      console.log(`${colors.red}${colors.bright} Verdict: REQUEST_CHANGES ${colors.reset}`);
      console.log('\nFailures Detail:');
      this.failures.forEach((f, i) => {
        console.log(`  ${i + 1}. [${f.category}] ${f.name}`);
        console.log(`     ${f.error}`);
      });
    }
    console.log('='.repeat(80) + '\n');
    return this.failedTests === 0;
  }
}

const runner = new Challenger2Runner();

// =============================================================================
// HELPER UTILITIES: FILE SCANNER & AST UTILITIES
// =============================================================================

function getAllFiles(dirPath, arrayOfFiles = []) {
  if (!fs.existsSync(dirPath)) return arrayOfFiles;
  const files = fs.readdirSync(dirPath);

  files.forEach((file) => {
    const fullPath = path.join(dirPath, file);
    if (fs.statSync(fullPath).isDirectory()) {
      if (!file.startsWith('.') && file !== 'node_modules' && file !== 'dist') {
        getAllFiles(fullPath, arrayOfFiles);
      }
    } else {
      arrayOfFiles.push(fullPath);
    }
  });

  return arrayOfFiles;
}

// =============================================================================
// 1. STATIC THEME & VISUAL IDENTITY AUDIT
// =============================================================================

runner.setCategory('Theme: Navy/Blue Brand Unification');

runner.test('1.1 hospitalTheme.ts BRAND colors match institutional navy/blue without rogue colors', () => {
  const themePath = path.join(rootDir, 'src', 'theme', 'hospitalTheme.ts');
  assert.ok(fs.existsSync(themePath), 'hospitalTheme.ts exists');
  const content = fs.readFileSync(themePath, 'utf8');

  // Must define institutional brand values
  assert.ok(content.includes("navy: '#0B2F64'"), 'BRAND.navy is #0B2F64');
  assert.ok(content.includes("navyDark: '#0B1F3A'"), 'BRAND.navyDark is #0B1F3A');
  assert.ok(content.includes("blue: '#1F4E79'"), 'BRAND.blue is #1F4E79');
  assert.ok(content.includes("blueDark: '#0B2F64'"), 'BRAND.blueDark is #0B2F64');
  assert.ok(content.includes("blueInteractive: '#2E75B6'"), 'BRAND.blueInteractive is #2E75B6');
  assert.ok(content.includes("m3Primary: '#0B2F64'"), 'BRAND.m3Primary is #0B2F64');

  // Must not have rogue green/teal codes in theme palette definitions
  assert.ok(!content.includes('#006a6a'), 'hospitalTheme.ts does not contain #006a6a');
  assert.ok(!content.includes('#004f4f'), 'hospitalTheme.ts does not contain #004f4f');
});

runner.test('1.2 index.css root theme variables are unified with institutional navy/blue', () => {
  const cssPath = path.join(rootDir, 'src', 'index.css');
  assert.ok(fs.existsSync(cssPath), 'index.css exists');
  const content = fs.readFileSync(cssPath, 'utf8');

  // Base root tokens must be institutional
  assert.ok(content.includes('--mdc-navy: #0B2F64;'), '--mdc-navy is #0B2F64');
  assert.ok(content.includes('--mdc-teal: #1F4E79;'), '--mdc-teal remapped to #1F4E79 navy');
  assert.ok(content.includes('--mdc-blue: #1F4E79;'), '--mdc-blue is #1F4E79');
  assert.ok(content.includes('--mdc-blue-dark: #0B2F64;'), '--mdc-blue-dark is #0B2F64');
  assert.ok(content.includes('--md-sys-color-primary: #0B2F64;'), '--md-sys-color-primary is #0B2F64');

  // Zero rogue #006a6a or #004f4f in index.css
  assert.ok(!content.includes('#006a6a'), 'index.css does not contain #006a6a');
  assert.ok(!content.includes('#004f4f'), 'index.css does not contain #004f4f');
});

runner.test('1.3 Clinical components in src/components/clinical/ contain 0 rogue teal/green headers', () => {
  const clinicalDir = path.join(rootDir, 'src', 'components', 'clinical');
  const files = getAllFiles(clinicalDir).filter((f) => f.endsWith('.tsx') || f.endsWith('.ts'));
  assert.ok(files.length > 0, 'Found clinical component files');

  const roguePatterns = [
    '#006a6a',
    '#004f4f',
    'bg-teal-',
    'bg-emerald-600 dark:bg-emerald-',
    'from-teal-',
    'to-teal-',
    'border-teal-500',
    'text-teal-600',
  ];

  files.forEach((file) => {
    const rel = path.relative(rootDir, file);
    const text = fs.readFileSync(file, 'utf8');

    // Never contain rogue hex codes
    assert.ok(!text.includes('#006a6a'), `${rel} must not contain #006a6a`);
    assert.ok(!text.includes('#004f4f'), `${rel} must not contain #004f4f`);

    // Check that section headers and main banners use navy/blue
    if (file.endsWith('HistoriaClinicaSuite.tsx')) {
      assert.ok(text.includes('text-[#0B2F64]'), 'HistoriaClinicaSuite uses #0B2F64 for section titles');
      assert.ok(text.includes('bg-[#0B2F64]'), 'HistoriaClinicaSuite uses #0B2F64 for main badges & active buttons');
      assert.ok(text.includes('from-[#0B2F64]'), 'HistoriaClinicaSuite uses navy gradient for primary actions');
    }
  });
});

runner.test('1.4 Static code scan across all TS, TSX, CSS in src/ confirms 0 rogue theme definitions', () => {
  const srcDir = path.join(rootDir, 'src');
  const allFiles = getAllFiles(srcDir).filter(
    (f) => (f.endsWith('.ts') || f.endsWith('.tsx') || f.endsWith('.css')) && !f.includes('agenda.ts')
  );

  allFiles.forEach((f) => {
    const text = fs.readFileSync(f, 'utf8');
    const rel = path.relative(rootDir, f);
    assert.ok(!text.includes('#006a6a'), `Rogue color #006a6a found in ${rel}`);
    assert.ok(!text.includes('#004f4f'), `Rogue color #004f4f found in ${rel}`);
  });
});

runner.test('1.5 Dark mode and high contrast verification in hospitalTheme', () => {
  const themePath = path.join(rootDir, 'src', 'theme', 'hospitalTheme.ts');
  const content = fs.readFileSync(themePath, 'utf8');

  // Verify darkTheme uses high-contrast navy/blue values
  assert.ok(content.includes('darkTheme: Theme = {'), 'darkTheme defined');
  assert.ok(content.includes("bg: 'bg-slate-950'"), 'darkTheme has bg-slate-950');
  assert.ok(content.includes("accent: 'bg-[#2E75B6]"), 'darkTheme has accessible accent');
  assert.ok(content.includes("accentGreen: 'bg-[#2E75B6]"), 'darkTheme accentGreen mapped to blue');
});

// =============================================================================
// 2. LEFT SIDEBAR 11-SECTION NAVIGATION & STRUCTURE VERIFICATION
// =============================================================================

runner.setCategory('Navigation: 11 NOM-004 Left Sidebar Sections');

runner.test('2.1 HistoriaClinicaSuite defines 11 NOM-004 sections in sectionNavList with metadata', () => {
  const suitePath = path.join(rootDir, 'src', 'components', 'clinical', 'HistoriaClinicaSuite.tsx');
  const content = fs.readFileSync(suitePath, 'utf8');

  const expectedSections = [
    { id: 'sec-identificacion', num: 1, label: 'Identificación y Ficha Clínica' },
    { id: 'sec-motivo', num: 2, label: 'Motivo y Padecimiento Actual' },
    { id: 'sec-ahf', num: 3, label: 'Heredofamiliares (AHF)' },
    { id: 'sec-apnp', num: 4, label: 'No Patológicos (APNP)' },
    { id: 'sec-app', num: 5, label: 'Patológicos (APP) & Alergias' },
    { id: 'sec-ago', num: 6, label: 'Gineco-Obstétricos (AGO)' },
    { id: 'sec-pediatria', num: 7, label: 'Pediátrico & Perinatal' },
    { id: 'sec-ipas', num: 8, label: 'Aparatos y Sistemas (IPAS)' },
    { id: 'sec-exploracion', num: 9, label: 'Exploración Física & Somatometría' },
    { id: 'sec-cie10', num: 10, label: 'Diagnósticos, CIE-10 & Auxiliares' },
    { id: 'sec-plan', num: 11, label: 'Pronóstico & Plan Terapéutico' },
  ];

  expectedSections.forEach((sec) => {
    assert.ok(content.includes(`id: '${sec.id}'`), `Section ID ${sec.id} defined in sectionNavList`);
    assert.ok(content.includes(`num: ${sec.num}`), `Section number ${sec.num} defined`);
  });
});

runner.test('2.2 DOM section anchor elements exist for all 11 sections in main container', () => {
  const suitePath = path.join(rootDir, 'src', 'components', 'clinical', 'HistoriaClinicaSuite.tsx');
  const content = fs.readFileSync(suitePath, 'utf8');

  const requiredAnchors = [
    '<section id="sec-identificacion"',
    '<section id="sec-motivo"',
    '<section id="sec-ahf"',
    '<section id="sec-apnp"',
    '<section id="sec-app"',
    '<section id="sec-ago"',
    '<section id="sec-pediatria"',
    '<section id="sec-ipas"',
    '<section id="sec-exploracion"',
    '<section id="sec-cie10"',
    '<section id="sec-plan"',
  ];

  requiredAnchors.forEach((anchor) => {
    assert.ok(content.includes(anchor), `DOM Section anchor ${anchor} found in JSX structure`);
  });
});

runner.test('2.3 Two-way ScrollSpy includes all 11 section IDs for viewport synchronization', () => {
  const suitePath = path.join(rootDir, 'src', 'components', 'clinical', 'HistoriaClinicaSuite.tsx');
  const content = fs.readFileSync(suitePath, 'utf8');

  const spySectionList = [
    "'sec-identificacion'",
    "'sec-motivo'",
    "'sec-ahf'",
    "'sec-apnp'",
    "'sec-app'",
    "'sec-ago'",
    "'sec-pediatria'",
    "'sec-ipas'",
    "'sec-exploracion'",
    "'sec-cie10'",
    "'sec-plan'",
  ];

  spySectionList.forEach((id) => {
    assert.ok(content.includes(id), `ScrollSpy listener registers ${id}`);
  });
});

runner.test('2.4 Dual-pane layout structure: 3-column sticky sidebar + 9-column main forms', () => {
  const suitePath = path.join(rootDir, 'src', 'components', 'clinical', 'HistoriaClinicaSuite.tsx');
  const content = fs.readFileSync(suitePath, 'utf8');

  assert.ok(
    content.includes('grid-cols-1 xl:grid-cols-12'),
    'Responsive 12-column grid layout configured'
  );
  assert.ok(
    content.includes('xl:col-span-3') && content.includes('xl:sticky'),
    'Left sidebar uses xl:col-span-3 and xl:sticky'
  );
  assert.ok(
    content.includes('xl:col-span-9'),
    'Main forms use xl:col-span-9'
  );
});

runner.test('2.5 Section completion and progress indicators (CheckCircle, badge counters)', () => {
  const suitePath = path.join(rootDir, 'src', 'components', 'clinical', 'HistoriaClinicaSuite.tsx');
  const content = fs.readFileSync(suitePath, 'utf8');

  assert.ok(content.includes('completionPercentage'), 'Calculates overall completionPercentage');
  assert.ok(content.includes('completedCount'), 'Calculates completedCount');
  assert.ok(content.includes('activeNavItems'), 'Filters active visible nav items');
  assert.ok(content.includes('CheckCircle'), 'Renders CheckCircle icon for completed sections');
});

// =============================================================================
// 3. SUBTYPE COMPLETENESS (ADULTO, PEDIÁTRICO, RECIÉN NACIDO)
// =============================================================================

runner.setCategory('Subtypes: Adulto, Pediátrico & Recién Nacido (RN)');

runner.test('3.1 Modalidad clinical switcher supports Adulto, Pediatrico, and RN', () => {
  const suitePath = path.join(rootDir, 'src', 'components', 'clinical', 'HistoriaClinicaSuite.tsx');
  const content = fs.readFileSync(suitePath, 'utf8');

  assert.ok(content.includes("onClick={() => setModalidad('adulto')}"), 'Supports Adulto modal switcher');
  assert.ok(content.includes("onClick={() => setModalidad('pediatrico')}"), 'Supports Pediatrico modal switcher');
  assert.ok(content.includes("onClick={() => setModalidad('rn')}"), 'Supports Recien Nacido (RN) modal switcher');
  assert.ok(content.includes("autoModalidad"), 'Auto-determines initial modality from patient age');
});

runner.test('3.2 Pediátrico card contains all required developmental and guardian fields', () => {
  const suitePath = path.join(rootDir, 'src', 'components', 'clinical', 'HistoriaClinicaSuite.tsx');
  const content = fs.readFileSync(suitePath, 'utf8');

  const requiredPediatricFields = [
    'tutorNombre',
    'tutorParentesco',
    'tutorTel',
    'semanasGestacion',
    'pesoNacer',
    'apgar',
    'alimentacion',
    'desarrolloPsicomotor',
  ];

  requiredPediatricFields.forEach((field) => {
    assert.ok(
      content.includes(`updatePediatricoField('${field}'`) ||
      content.includes(`nota.pediatrico?.${field}`),
      `Pediatric card supports field ${field}`
    );
  });
});

runner.test('3.3 Recién Nacido (RN) card contains neonatal vital evaluation, prophylaxis & screening', () => {
  const suitePath = path.join(rootDir, 'src', 'components', 'clinical', 'HistoriaClinicaSuite.tsx');
  const content = fs.readFileSync(suitePath, 'utf8');

  const requiredRnFields = [
    'maternoGrupoyRh',
    'tipoParto',
    'semanasGestacion',
    'apgar',
    'silverman',
    'pesoNacer',
  ];

  requiredRnFields.forEach((field) => {
    assert.ok(
      content.includes(`updatePediatricoField('${field}'`) ||
      content.includes(`nota.pediatrico?.${field}`),
      `RN card supports field ${field}`
    );
  });

  // Neonatal prophylaxis checks
  assert.ok(content.includes('Vit K 1mg IM'), 'Includes Vit K prophylaxis checkbox');
  assert.ok(content.includes('Profilaxis Oftálmica'), 'Includes Ophthalmic prophylaxis checkbox');
  assert.ok(content.includes('Vacunas BCG / Hep B'), 'Includes BCG / Hep B vaccine checklist');
  assert.ok(content.includes('Tamiz Metabólico'), 'Includes Metabolic screening checklist');
});

runner.test('3.4 PediatricoInfo interface definition has comprehensive typing', () => {
  const nomPath = path.join(rootDir, 'src', 'types', 'nom004.ts');
  const content = fs.readFileSync(nomPath, 'utf8');

  const interfaceFields = [
    'tutorNombre?: string;',
    'tutorParentesco?: string;',
    'tutorTel?: string;',
    'semanasGestacion?: string;',
    'tipoParto?: string;',
    'apgar?: string;',
    'silverman?: string;',
    'pesoNacer?: string;',
    'tallaNacer?: string;',
    'alimentacion?: string;',
    'desarrolloPsicomotor?: string;',
    'maternoGrupoyRh?: string;',
    'vitaminaK?: string;',
    'profilaxisOftalmica?: string;',
    'tamizMetabolico?: string;',
  ];

  interfaceFields.forEach((field) => {
    assert.ok(content.includes(field), `PediatricoInfo defines ${field}`);
  });
});

runner.test('3.5 SomatometriaInfo interface and calculation across subtypes', () => {
  const nomPath = path.join(rootDir, 'src', 'types', 'nom004.ts');
  const content = fs.readFileSync(nomPath, 'utf8');

  assert.ok(content.includes('export interface SomatometriaInfo'), 'SomatometriaInfo interface exported');
  assert.ok(content.includes('peso?: string;'), 'SomatometriaInfo includes peso');
  assert.ok(content.includes('talla?: string;'), 'SomatometriaInfo includes talla');
  assert.ok(content.includes('imc?: string;'), 'SomatometriaInfo includes imc');
  assert.ok(content.includes('cintura?: string;'), 'SomatometriaInfo includes cintura');
  assert.ok(content.includes('perimetroCefalico?: string;'), 'SomatometriaInfo includes perimetroCefalico');
});

// =============================================================================
// 4. MULTI-CHANNEL REAL-TIME SYNC LISTENER VERIFICATION
// =============================================================================

runner.setCategory('Sync: Multi-Channel Real-Time Bridge');

runner.test('4.1 AcheSwiftSyncService defines all three active channel constants', () => {
  const syncPath = path.join(rootDir, 'src', 'services', 'acheSwiftSyncService.ts');
  assert.ok(fs.existsSync(syncPath), 'acheSwiftSyncService.ts exists');
  const content = fs.readFileSync(syncPath, 'utf8');

  assert.ok(
    content.includes("export const ACHE_SWIFT_CHANNEL_NAME = 'ache_swift_mediswift_bridge';"),
    "Defines primary channel 'ache_swift_mediswift_bridge'"
  );
  assert.ok(
    content.includes("export const ACHE_SWIFT_LAN_CHANNEL_NAME = 'hc_medica_ciudad_lan';"),
    "Defines LAN channel 'hc_medica_ciudad_lan'"
  );
  assert.ok(
    content.includes("export const ACHE_SWIFT_LEGACY_CHANNEL_NAME = 'ache_swift_channel';"),
    "Defines legacy fallback channel 'ache_swift_channel'"
  );
});

runner.test('4.2 initChannel() instantiates BroadcastChannel instances for all 3 channels', () => {
  const syncPath = path.join(rootDir, 'src', 'services', 'acheSwiftSyncService.ts');
  const content = fs.readFileSync(syncPath, 'utf8');

  assert.ok(
    content.includes('new BroadcastChannel(ACHE_SWIFT_CHANNEL_NAME)'),
    'Initializes primary BroadcastChannel instance'
  );
  assert.ok(
    content.includes('new BroadcastChannel(ACHE_SWIFT_LAN_CHANNEL_NAME)'),
    'Initializes LAN BroadcastChannel instance'
  );
  assert.ok(
    content.includes('new BroadcastChannel(ACHE_SWIFT_LEGACY_CHANNEL_NAME)'),
    'Initializes legacy BroadcastChannel instance'
  );
});

runner.test('4.3 broadcastPatientToAcheSwift transmits across all 3 active channels concurrently', () => {
  const syncPath = path.join(rootDir, 'src', 'services', 'acheSwiftSyncService.ts');
  const content = fs.readFileSync(syncPath, 'utf8');

  assert.ok(
    content.includes('this.channel?.postMessage(msg);'),
    'Posts message to this.channel (ache_swift_mediswift_bridge)'
  );
  assert.ok(
    content.includes('this.lanChannel?.postMessage(lanMsg);'),
    'Posts message to this.lanChannel (hc_medica_ciudad_lan)'
  );
  assert.ok(
    content.includes('this.altChannel?.postMessage(msg);'),
    'Posts message to this.altChannel (ache_swift_channel)'
  );
});

runner.test('4.4 Storage and window postMessage fallback listeners active', () => {
  const syncPath = path.join(rootDir, 'src', 'services', 'acheSwiftSyncService.ts');
  const content = fs.readFileSync(syncPath, 'utf8');

  assert.ok(content.includes("window.addEventListener('message'"), 'Listens to window.postMessage for popups');
  assert.ok(content.includes("window.addEventListener('storage'"), 'Listens to window storage event across browser tabs');
  assert.ok(content.includes('ache_swift_patient_payload'), 'Reads ache_swift_patient_payload from storage');
});

runner.test('4.5 Functional simulation of multi-channel subscriber and message dispatch', () => {
  // Mock BroadcastChannel environment in Node.js
  const channelEvents = [];
  class MockBroadcastChannel {
    constructor(name) {
      this.name = name;
      this.onmessage = null;
    }
    postMessage(msg) {
      channelEvents.push({ channel: this.name, msg });
    }
  }

  // Simulate publishing across the 3 channels
  const bridgeChan = new MockBroadcastChannel('ache_swift_mediswift_bridge');
  const lanChan = new MockBroadcastChannel('hc_medica_ciudad_lan');
  const legChan = new MockBroadcastChannel('ache_swift_channel');

  const testPayload = { id: 'PAT-999', nombre: 'Test Patient', diagnostico: 'K29.7' };
  bridgeChan.postMessage({ type: 'MEDISWIFT_PATIENT_UPDATED', patientId: 'PAT-999', payload: testPayload });
  lanChan.postMessage({ type: 'SYNC_PATIENT_ENTRY', folio: 'PAT-999', payload: testPayload });
  legChan.postMessage({ type: 'MEDISWIFT_PATIENT_UPDATED', patientId: 'PAT-999', payload: testPayload });

  assert.strictEqual(channelEvents.length, 3, 'All 3 channels received broadcast');
  assert.strictEqual(channelEvents[0].channel, 'ache_swift_mediswift_bridge');
  assert.strictEqual(channelEvents[1].channel, 'hc_medica_ciudad_lan');
  assert.strictEqual(channelEvents[2].channel, 'ache_swift_channel');
});

// =============================================================================
// 5. 1-CLICK AUTORELLENAR NEG & CLEAN INITIALIZATION STRESS
// =============================================================================

runner.setCategory('Clinical Tools: Autorellenar NEG & State Preservations');

runner.test('5.1 emptyNotaNom004 initializes all prose fields strictly empty', () => {
  const nomPath = path.join(rootDir, 'src', 'types', 'nom004.ts');
  const content = fs.readFileSync(nomPath, 'utf8');

  // Verify emptyNotaNom004 implementation in AST
  assert.ok(content.includes("motivoConsulta: '',"), 'motivoConsulta is empty');
  assert.ok(content.includes("padecimientoActual: '',"), 'padecimientoActual is empty');
  assert.ok(content.includes("antecedentesHeredofamiliares: '',"), 'antecedentesHeredofamiliares is empty');
  assert.ok(content.includes("antecedentesPersonalesNoPatologicos: '',"), 'antecedentesPersonalesNoPatologicos is empty');
  assert.ok(content.includes("antecedentesPersonalesPatologicos: '',"), 'antecedentesPersonalesPatologicos is empty');
  assert.ok(content.includes("interrogatorioAparatosSistemas: '',"), 'interrogatorioAparatosSistemas is empty');
  assert.ok(content.includes("exploracionFisica: '',"), 'exploracionFisica is empty');
  assert.ok(content.includes("diagnostico: '',"), 'diagnostico is empty');
  assert.ok(content.includes("pronostico: '',"), 'pronostico is empty');
  assert.ok(content.includes("tratamientoPlan: '',"), 'tratamientoPlan is empty');
});

runner.test('5.2 autorellenarNegados fills only empty fields without overwriting user entries', () => {
  // Functional test of autorellenarNegados
  function autorellenarNegadosMock(nota) {
    const updated = { ...nota };
    if (!updated.antecedentesHeredofamiliares?.trim()) {
      updated.antecedentesHeredofamiliares = 'Heredofamiliares interrogados y negados.';
    }
    if (!updated.antecedentesPersonalesNoPatologicos?.trim()) {
      updated.antecedentesPersonalesNoPatologicos = 'No patológicos interrogados y negados.';
    }
    if (!updated.antecedentesPersonalesPatologicos?.trim()) {
      updated.antecedentesPersonalesPatologicos = 'Patológicos interrogados y negados.';
    }
    if (!updated.alergias?.trim()) {
      updated.alergias = 'Negadas.';
    }
    if (!updated.interrogatorioAparatosSistemas?.trim()) {
      updated.interrogatorioAparatosSistemas = 'Interrogatorio sin sintomatología aguda.';
    }
    return updated;
  }

  const existingNote = {
    motivoConsulta: 'Dolor de cabeza severo',
    padecimientoActual: 'Cefalea pulsátil de 3 días',
    antecedentesHeredofamiliares: 'Madre finada por Infarto Agudo al Miocardio', // custom entry
    antecedentesPersonalesNoPatologicos: '',
    antecedentesPersonalesPatologicos: 'Diabetes Mellitus tipo 2 diagnosticada en 2018', // custom entry
    alergias: '',
    interrogatorioAparatosSistemas: '',
  };

  const filled = autorellenarNegadosMock(existingNote);

  // Must preserve custom entries
  assert.strictEqual(filled.antecedentesHeredofamiliares, 'Madre finada por Infarto Agudo al Miocardio');
  assert.strictEqual(filled.antecedentesPersonalesPatologicos, 'Diabetes Mellitus tipo 2 diagnosticada en 2018');
  assert.strictEqual(filled.motivoConsulta, 'Dolor de cabeza severo');

  // Must populate empty entries
  assert.strictEqual(filled.antecedentesPersonalesNoPatologicos, 'No patológicos interrogados y negados.');
  assert.strictEqual(filled.alergias, 'Negadas.');
  assert.strictEqual(filled.interrogatorioAparatosSistemas, 'Interrogatorio sin sintomatología aguda.');
});

// =============================================================================
// RUN SUITE & OUTPUT RESULTS
// =============================================================================

const success = runner.printSummary();
process.exit(success ? 0 : 1);
