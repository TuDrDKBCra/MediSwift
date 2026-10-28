import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import vm from 'vm';

console.log('================================================================');
console.log('  CHALLENGER M1: DEEP ADVERSARIAL STRESS HARNESS                ');
console.log('================================================================\n');

const masterDir = 'C:\\Users\\Jose\\OneDrive\\Desktop\\ache-swift';
const replicaDir = 'C:\\Users\\Jose\\Desktop\\Proyectos\\MedicaCiudad\\public\\ache-swift';

// Load both SwiftsClinicalCore implementations
// 1. JS implementation
const coreCode = fs.readFileSync(path.join(masterDir, 'swifts-clinical-core.js'), 'utf8');
const sandbox = {
  window: {},
  document: { addEventListener: () => {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => null },
  navigator: {},
  setTimeout: setTimeout,
  clearTimeout: clearTimeout
};
sandbox.window = sandbox;
sandbox.global = sandbox;
vm.createContext(sandbox);
vm.runInContext(coreCode, sandbox);
const coreJs = sandbox.window.SwiftsClinicalCore;

let passCount = 0;
let failCount = 0;
const failureDetails = [];

function assertTest(name, condition, extra = '') {
  if (condition) {
    passCount++;
    console.log(`  ✔ [PASS] ${name}`);
  } else {
    failCount++;
    console.log(`  ✖ [FAIL] ${name} ${extra ? `-> ${extra}` : ''}`);
    failureDetails.push({ name, extra });
  }
}

// -----------------------------------------------------------------------------
// 1. DEEP STRESS: COMMA IN HEIGHT AND WEIGHT
// -----------------------------------------------------------------------------
console.log('\n--- 1. DEEP STRESS: Decimal Comma Handling ---');

const somatoCases = [
  { peso: 70, talla: '1,75', expectedImc: 22.9, cat: 'Normal', desc: 'Standard 70kg, "1,75"' },
  { peso: '70,0', talla: '1,75', expectedImc: 22.9, cat: 'Normal', desc: 'Weight with comma "70,0", "1,75"' },
  { peso: '70,5', talla: '1,75', expectedImc: 23.0, cat: 'Normal', desc: 'Weight with comma decimal "70,5", "1,75"' },
  { peso: 70, talla: ' 1,75 ', expectedImc: 22.9, cat: 'Normal', desc: 'Whitespace padded " 1,75 "' },
  { peso: 80, talla: '1,8', expectedImc: 24.7, cat: 'Normal', desc: 'Single digit decimal "1,8"' },
  { peso: 80, talla: '1,80', expectedImc: 24.7, cat: 'Normal', desc: 'Two digit decimal "1,80"' },
  { peso: 100, talla: '1,70', expectedImc: 34.6, cat: 'Obesidad I', desc: 'Comma in height with Obesidad I' },
  { peso: '115,6', talla: '1,70', expectedImc: 40.0, cat: 'Obesidad III', desc: 'Comma in weight and height Obesidad III boundary' },
  { peso: 70, talla: '175', expectedImc: 22.9, cat: 'Normal', desc: 'Centimeters integer 175' },
  { peso: 70, talla: '175,0', expectedImc: 22.9, cat: 'Normal', desc: 'Centimeters with comma "175,0"' }
];

for (const sc of somatoCases) {
  const res = coreJs.evaluateVitalsScores({ peso: sc.peso, talla: sc.talla });
  assertTest(
    `Somatometry [${sc.desc}]: imc=${res.imc} (${res.imcCategory})`,
    res.imc === sc.expectedImc && res.imcCategory === sc.cat,
    `Got imc=${res.imc}, cat=${res.imcCategory}, expected imc=${sc.expectedImc}, cat=${sc.cat}`
  );
}

// -----------------------------------------------------------------------------
// 2. DEEP STRESS: qSOFA AND GLASGOW COMA SCALE (< 15)
// -----------------------------------------------------------------------------
console.log('\n--- 2. DEEP STRESS: qSOFA and GCS (< 15) ---');

const qsofaMatrix = [
  // Normal baseline
  { input: { fr: 18, pa: '120/80', gcs: 15 }, expectedScore: 0, alert: false, desc: 'All normal: FR 18, PAS 120, GCS 15' },
  // Single parameters
  { input: { fr: 22, pa: '120/80', gcs: 15 }, expectedScore: 1, alert: false, desc: 'Tachypnea alone: FR 22' },
  { input: { fr: 18, pa: '100/60', gcs: 15 }, expectedScore: 1, alert: false, desc: 'Hypotension alone: PAS 100' },
  { input: { fr: 18, pa: '120/80', gcs: 14 }, expectedScore: 1, alert: false, desc: 'Altered GCS alone: GCS 14' },
  { input: { fr: 18, pa: '120/80', gcs: 3 }, expectedScore: 1, alert: false, desc: 'Severe altered GCS alone: GCS 3' },
  { input: { fr: 18, pa: '120/80', gcs: '14' }, expectedScore: 1, alert: false, desc: 'GCS as string "14"' },
  { input: { fr: 18, pa: '120/80', glasgow: 13 }, expectedScore: 1, alert: false, desc: 'Field alias glasgow: 13' },
  { input: { fr: 18, pa: '120/80', glasgowScore: 12 }, expectedScore: 1, alert: false, desc: 'Field alias glasgowScore: 12' },
  { input: { fr: 18, pa: '120/80', alteracionMental: true }, expectedScore: 1, alert: false, desc: 'Flag alteracionMental: true' },
  { input: { fr: 18, pa: '120/80', estadoMentalAlterado: true }, expectedScore: 1, alert: false, desc: 'Flag estadoMentalAlterado: true' },
  { input: { fr: 18, pa: '120/80', mentalAltered: true }, expectedScore: 1, alert: false, desc: 'Flag mentalAltered: true' },
  // Invalid GCS inputs should not trigger point
  { input: { fr: 18, pa: '120/80', gcs: 0 }, expectedScore: 0, alert: false, desc: 'GCS 0 (invalid/missing physiological minimum is 3) gives 0' },
  { input: { fr: 18, pa: '120/80', gcs: -5 }, expectedScore: 0, alert: false, desc: 'Negative GCS gives 0' },
  { input: { fr: 18, pa: '120/80', gcs: 'N/A' }, expectedScore: 0, alert: false, desc: 'NaN string GCS gives 0' },
  // Combinations (Threshold >= 2 triggers alert)
  { input: { fr: 24, pa: '95/60', gcs: 15 }, expectedScore: 2, alert: true, desc: 'FR 24 + PAS 95 -> score 2 (Alert)' },
  { input: { fr: 24, pa: '120/80', gcs: 14 }, expectedScore: 2, alert: true, desc: 'FR 24 + GCS 14 -> score 2 (Alert)' },
  { input: { fr: 18, pa: '90/50', gcs: 13 }, expectedScore: 2, alert: true, desc: 'PAS 90 + GCS 13 -> score 2 (Alert)' },
  { input: { fr: 26, pa: '85/50', gcs: 11 }, expectedScore: 3, alert: true, desc: 'FR 26 + PAS 85 + GCS 11 -> score 3 (Alert)' }
];

for (const q of qsofaMatrix) {
  const res = coreJs.evaluateVitalsScores(q.input);
  assertTest(
    `qSOFA [${q.desc}]: score=${res.qsofaScore}, alert=${res.qsofaAlert}`,
    res.qsofaScore === q.expectedScore && res.qsofaAlert === q.alert,
    `Got score=${res.qsofaScore}, alert=${res.qsofaAlert}; expected score=${q.expectedScore}, alert=${q.alert}`
  );
}

// -----------------------------------------------------------------------------
// 3. DEEP STRESS: UNCATALOGED DRUG ALLERGIES & NEGATION GUARDS
// -----------------------------------------------------------------------------
console.log('\n--- 3. DEEP STRESS: Medication Safety & Custom Allergy Tokens ---');

const allergyStressTests = [
  // Critical alerts for uncataloged drugs
  {
    allergy: 'Tramadol',
    plan: 'Tramadol 50mg IV c/8h por dolor intenso',
    expectedCritical: true,
    expectedTokens: ['TRAMADOL'],
    desc: 'Uncataloged Tramadol'
  },
  {
    allergy: 'Vancomicina',
    plan: 'Iniciar Vancomicina 1g IV infusión cada 12 horas previa toma de cultivos',
    expectedCritical: true,
    expectedTokens: ['VANCOMICINA'],
    desc: 'Uncataloged Vancomicina'
  },
  {
    allergy: 'Metronidazol',
    plan: 'Metronidazol 500mg IV cada 8 horas por 7 días',
    expectedCritical: true,
    expectedTokens: ['METRONIDAZOL'],
    desc: 'Uncataloged Metronidazol'
  },
  {
    allergy: 'Clindamicina',
    plan: 'Solución fisiológica 100ml + Clindamicina 600mg IV c/8h',
    expectedCritical: true,
    expectedTokens: ['CLINDAMICINA'],
    desc: 'Uncataloged Clindamicina'
  },
  {
    allergy: 'Paracetamol',
    plan: 'Paracetamol comprimidos 1g VO si dolor o fiebre',
    expectedCritical: true,
    expectedTokens: ['PARACETAMOL'],
    desc: 'Uncataloged Paracetamol'
  },
  // Multiple uncataloged drugs with standard punctuation
  {
    allergy: 'Alergico a Tramadol, Vancomicina, Metronidazol',
    plan: 'Indicaciones: 1. Ayuno. 2. Tramadol 50mg IV. 3. Metronidazol 500mg IV.',
    expectedCritical: true,
    expectedCount: 2,
    desc: 'Multiple uncataloged comma separated in single patient string'
  },
  // Cataloged drug families still work
  {
    allergy: 'Penicilina',
    plan: 'Amoxicilina 500mg con ácido clavulánico VO cada 8 hrs',
    expectedCritical: true,
    desc: 'Cataloged cross-reactive Penicilina -> Amoxicilina'
  },
  {
    allergy: 'Aspirina',
    plan: 'Ketorolaco 30mg IV dosis única',
    expectedCritical: true,
    desc: 'Cataloged cross-reactive Aspirina -> Ketorolaco (AINE)'
  },
  // Negation guard phrases MUST NOT generate false alerts
  {
    allergy: 'Niega alergias medicamentosas',
    plan: 'Tramadol 50mg IV y Paracetamol 1g VO',
    expectedCritical: false,
    desc: 'Negation "Niega alergias medicamentosas"'
  },
  {
    allergy: 'Alergias: ninguna',
    plan: 'Vancomicina 1g IV c/12h',
    expectedCritical: false,
    desc: 'Negation "Alergias: ninguna"'
  },
  {
    allergy: 'Sin alergias conocidas',
    plan: 'Metronidazol 500mg IV',
    expectedCritical: false,
    desc: 'Negation "Sin alergias conocidas"'
  },
  {
    allergy: 'No refiere alergias',
    plan: 'Clindamicina 600mg IV',
    expectedCritical: false,
    desc: 'Negation "No refiere alergias"'
  },
  {
    allergy: 'Negados',
    plan: 'Amoxicilina 500mg',
    expectedCritical: false,
    desc: 'Negation "Negados"'
  },
  // Environmental / non-drug allergies should not falsely flag medications
  {
    allergy: 'Alergia al polvo y polen',
    plan: 'Tramadol 50mg IV',
    expectedCritical: false,
    desc: 'Environmental: polvo y polen with Tramadol plan'
  },
  {
    allergy: 'Alergia a mariscos y alimentos',
    plan: 'Vancomicina 1g IV',
    expectedCritical: false,
    desc: 'Food: mariscos y alimentos with Vancomicina plan'
  }
];

for (const at of allergyStressTests) {
  const alerts = coreJs.checkMedicationSafety(at.allergy, at.plan);
  const criticalAlerts = alerts.filter(a => a.level === 'critical');
  if (at.expectedCritical) {
    const passed = criticalAlerts.length > 0 && (!at.expectedCount || criticalAlerts.length === at.expectedCount);
    assertTest(
      `Allergy [${at.desc}]: expected critical alert`,
      passed,
      `Critical alerts count=${criticalAlerts.length}`
    );
  } else {
    assertTest(
      `Allergy [${at.desc}]: zero false alerts`,
      criticalAlerts.length === 0,
      `Got ${criticalAlerts.length} false critical alerts: ${JSON.stringify(criticalAlerts)}`
    );
  }
}

// -----------------------------------------------------------------------------
// 4. DEEP STRESS: AGGRESSIVE MULTILINE BUTTON SCAN FOR ZERO EMOJIS
// -----------------------------------------------------------------------------
console.log('\n--- 4. DEEP STRESS: Aggressive Button Unicode/Emoji Scan ---');

// Comprehensive Unicode regex targeting emojis, symbols, pictographs, dingbats, and arrows
const forbiddenSymbolsRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{2300}-\u{23FF}✓✕✖✗✔🏛🌐⚡📋📌⚙🔒✏💾📄📱☰🔍➕🗑👁🔄⭐🚀💡🔔♻•×＋←→↑↓▲▼◀▶★☆📐]/u;

function deepScanDirectory(dir, label) {
  const hits = [];
  function walk(currentDir) {
    const entries = fs.readdirSync(currentDir);
    for (const entry of entries) {
      if (['node_modules', '.git', '.firebase', 'test-results', 'dist'].includes(entry)) continue;
      const full = path.join(currentDir, entry);
      const stat = fs.statSync(full);
      if (stat.isDirectory()) {
        walk(full);
      } else if (stat.isFile() && /\.(html|js|jsx|ts|tsx)$/i.test(entry)) {
        const content = fs.readFileSync(full, 'utf8');

        // Check HTML buttons: <button ...>...</button>
        const btnTagRegex = /<button\b[^>]*>([\s\S]*?)<\/button>/gi;
        let match;
        while ((match = btnTagRegex.exec(content)) !== null) {
          const innerClean = match[1].replace(/<svg[\s\S]*?<\/svg>/gi, '');
          if (forbiddenSymbolsRegex.test(innerClean)) {
            const line = content.slice(0, match.index).split('\n').length;
            hits.push({
              file: path.relative(dir, full),
              line,
              snippet: innerClean.trim().slice(0, 80)
            });
          }
        }

        // Check JS dynamic button assignments: btn.textContent = '...', btn.innerHTML = '...'
        const jsAssignRegex = /(btn\w*|button\w*)\.(textContent|innerHTML|innerText)\s*=\s*(['"`])([\s\S]*?)\3/gi;
        while ((match = jsAssignRegex.exec(content)) !== null) {
          const textClean = match[4].replace(/<svg[\s\S]*?<\/svg>/gi, '');
          if (forbiddenSymbolsRegex.test(textClean)) {
            const line = content.slice(0, match.index).split('\n').length;
            hits.push({
              file: path.relative(dir, full),
              line,
              snippet: textClean.trim().slice(0, 80)
            });
          }
        }
      }
    }
  }
  walk(dir);
  return hits;
}

const masterHits = deepScanDirectory(masterDir, 'Master');
const replicaHits = deepScanDirectory(replicaDir, 'Replica');

assertTest('Master directory has 0 emoji/symbol buttons', masterHits.length === 0, `${masterHits.length} hits found: ${JSON.stringify(masterHits)}`);
assertTest('Replica directory has 0 emoji/symbol buttons', replicaHits.length === 0, `${replicaHits.length} hits found: ${JSON.stringify(replicaHits)}`);

// -----------------------------------------------------------------------------
// 5. DEEP STRESS: 23 CORE FILES SHA-256 PARITY AUDIT
// -----------------------------------------------------------------------------
console.log('\n--- 5. DEEP STRESS: Master vs Replica SHA-256 Parity ---');

const syncFiles = [
  'index.html',
  'sw.js',
  'swifts-clinical-core.js',
  'instituciones-manager.js',
  'medicos-catalog.js',
  'hc-ped-rn.js',
  'clinical-print-suite.js',
  'expediente-hub.js',
  'farmacia-rx-engine.js',
  'consulta-flow.js',
  'resumen-engine.js',
  'session-profile.js',
  'ipas-engine.js',
  'quality-suite.js',
  'boot-idle.js',
  'mobile-portrait.css',
  'cie10-catalog-es.json',
  'ache_form.html',
  'ache_form_jsx.tsx',
  'icons/icon.svg',
  'scripts/generate-icons.js',
  'tests/smoke.spec.js',
  'tests/SMOKE_CHECKLIST.md'
];

let mismatches = 0;
for (const rel of syncFiles) {
  const mPath = path.join(masterDir, rel);
  const rPath = path.join(replicaDir, rel);
  if (!fs.existsSync(mPath)) {
    mismatches++;
    assertTest(`File exists in Master: ${rel}`, false, 'Missing in Master');
    continue;
  }
  if (!fs.existsSync(rPath)) {
    mismatches++;
    assertTest(`File exists in Replica: ${rel}`, false, 'Missing in Replica');
    continue;
  }
  const mHash = crypto.createHash('sha256').update(fs.readFileSync(mPath)).digest('hex');
  const rHash = crypto.createHash('sha256').update(fs.readFileSync(rPath)).digest('hex');
  const mSize = fs.statSync(mPath).size;
  const rSize = fs.statSync(rPath).size;

  const match = mHash === rHash && mSize === rSize;
  if (!match) mismatches++;
  assertTest(`SHA-256 byte parity: ${rel} (${mSize} bytes)`, match, `Master: ${mHash} != Replica: ${rHash}`);
}

// -----------------------------------------------------------------------------
// SUMMARY
// -----------------------------------------------------------------------------
console.log('\n================================================================');
console.log(`TOTAL TESTS: ${passCount + failCount}`);
console.log(`PASSED: ${passCount}`);
console.log(`FAILED: ${failCount}`);
console.log('================================================================');

if (failCount > 0) {
  console.error('\nCRITICAL FAILURE: Adversarial stress test discovered bugs:');
  failureDetails.forEach(f => console.error(`  - ${f.name}: ${f.extra}`));
  process.exit(1);
} else {
  console.log('\nVERDICT: 100% PASS - ALL ADVERSARIAL STRESS CHALLENGES SATISFIED CLEANLY.');
  process.exit(0);
}
