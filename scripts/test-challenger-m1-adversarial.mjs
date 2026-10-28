import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import vm from 'vm';
import { performance } from 'perf_hooks';

console.log('================================================================');
console.log('  CHALLENGER M1: EMPIRICAL ADVERSARIAL STRESS TEST SUITE        ');
console.log('================================================================\n');

const masterDir = 'C:\\Users\\Jose\\OneDrive\\Desktop\\ache-swift';
const replicaDir = 'C:\\Users\\Jose\\Desktop\\Proyectos\\MedicaCiudad\\public\\ache-swift';
const mediswiftDir = 'C:\\Users\\Jose\\Desktop\\Proyectos\\MedicaCiudad';

// -----------------------------------------------------------------------------
// EXPERIMENT 1: CLINICAL CALCULATION EDGE CASES & STRESS TEST
// -----------------------------------------------------------------------------
console.log('--- EXPERIMENT 1: Clinical Calculation Edge Cases ---');

const coreCode = fs.readFileSync(path.join(masterDir, 'swifts-clinical-core.js'), 'utf8');
const sandbox = {
  window: {},
  document: {
    addEventListener: () => {},
    querySelectorAll: () => [],
    querySelector: () => null,
    getElementById: () => null
  },
  navigator: {},
  setTimeout: setTimeout,
  clearTimeout: clearTimeout
};
sandbox.window = sandbox;
sandbox.global = sandbox;
vm.createContext(sandbox);
vm.runInContext(coreCode, sandbox);
const core = sandbox.window.SwiftsClinicalCore;

const results = {
  exp1: { passed: 0, failed: 0, findings: [] },
  exp2: { masterHits: [], replicaHits: [] },
  exp3: { masterFiles: 0, replicaFiles: 0, onlyInMaster: [], onlyInReplica: [], mismatches: [] },
  exp4: { totalQueries: 0, avgMs: 0, p50Ms: 0, p95Ms: 0, p99Ms: 0, maxMs: 0, passedSub10ms: true }
};

function recordExp1(testName, success, note = '') {
  if (success) {
    results.exp1.passed++;
    console.log(`  ✔ [PASS] ${testName}`);
  } else {
    results.exp1.failed++;
    console.log(`  ✖ [FAIL/EDGE] ${testName} -> ${note}`);
    results.exp1.findings.push({ testName, note });
  }
}

// 1.1 BMI Edge Cases
console.log('\n[1.1 BMI Somatometry Edge Cases]');
// Zero & negative
recordExp1('Zero weight/height returns null', core.evaluateVitalsScores({ peso: 0, talla: 0 }).imc === null);
recordExp1('Negative weight returns null', core.evaluateVitalsScores({ peso: -70, talla: 1.70 }).imc === null);
recordExp1('Negative height returns null', core.evaluateVitalsScores({ peso: 70, talla: -1.70 }).imc === null);

// Comma formatted height (e.g. "1,75" popular in Latin America)
const imcComma = core.evaluateVitalsScores({ peso: 70, talla: '1,75' });
if (imcComma.imc === 22.9) {
  recordExp1('Height with comma "1,75" parsed correctly as 1.75m', true);
} else {
  recordExp1('Height with comma "1,75" parsed correctly as 1.75m', false, `Evaluated as IMC=${imcComma.imc} (${imcComma.imcCategory}) because parseFloat stopped at comma (talla=1.0m)`);
}

// Extreme obesity
const imcExtremeObese = core.evaluateVitalsScores({ peso: 350, talla: 1.75 });
recordExp1('Extreme obesity 350kg/1.75m gives Obesidad III', imcExtremeObese.imcCategory === 'Obesidad III' && imcExtremeObese.imc === 114.3);

// Extreme low weight
const imcExtremeLow = core.evaluateVitalsScores({ peso: 20, talla: 1.75 });
recordExp1('Extreme low weight 20kg/1.75m gives Bajo peso', imcExtremeLow.imcCategory === 'Bajo peso' && imcExtremeLow.imc === 6.5);

// Infant tallas (cm vs m)
const imcInfant50cm = core.evaluateVitalsScores({ peso: 3.5, talla: 50 });
recordExp1('Infant 50cm / 3.5kg correctly converted from cm to m', imcInfant50cm.imc !== null && imcInfant50cm.imc === 14.0);

const imcPreterm25cm = core.evaluateVitalsScores({ peso: 1.0, talla: 25 });
recordExp1('Preterm infant 25cm discarded by <0.3m guard', imcPreterm25cm.imc === null);

// Boundary exact values
recordExp1('BMI 18.5 is Normal (lower boundary)', core.evaluateVitalsScores({ peso: 53.465, talla: 1.70 }).imcCategory === 'Normal');
recordExp1('BMI 25.0 is Sobrepeso (lower boundary)', core.evaluateVitalsScores({ peso: 72.25, talla: 1.70 }).imcCategory === 'Sobrepeso');
recordExp1('BMI 30.0 is Obesidad I (lower boundary)', core.evaluateVitalsScores({ peso: 86.7, talla: 1.70 }).imcCategory === 'Obesidad I');
recordExp1('BMI 35.0 is Obesidad II (lower boundary)', core.evaluateVitalsScores({ peso: 101.15, talla: 1.70 }).imcCategory === 'Obesidad II');
recordExp1('BMI 40.0 is Obesidad III (lower boundary)', core.evaluateVitalsScores({ peso: 115.6, talla: 1.70 }).imcCategory === 'Obesidad III');

// 1.2 Shock Index Edge Cases
console.log('\n[1.2 Shock Index & Blood Pressure Edge Cases]');
const siZeroPas = core.evaluateVitalsScores({ pa: '0/0', fc: 100 });
recordExp1('Zero PAS does not crash with division by zero', siZeroPas.shockIndex === null && siZeroPas.shockRisk === false);

const siBoundary089 = core.evaluateVitalsScores({ pa: '100/70', fc: 89 });
recordExp1('Shock index 0.89 gives shockRisk=false', siBoundary089.shockIndex === 0.89 && siBoundary089.shockRisk === false);

const siBoundary090 = core.evaluateVitalsScores({ pa: '100/70', fc: 90 });
recordExp1('Shock index 0.90 gives shockRisk=false (threshold is > 0.90)', siBoundary090.shockIndex === 0.90 && siBoundary090.shockRisk === false);

const siBoundary091 = core.evaluateVitalsScores({ pa: '100/70', fc: 91 });
recordExp1('Shock index 0.91 gives shockRisk=true', siBoundary091.shockIndex === 0.91 && siBoundary091.shockRisk === true);

// PAM Edge Cases
const pamInverted = core.evaluateVitalsScores({ pa: '70/110' });
recordExp1('Inverted PA 70/110 still computes mathematically (PAS+2*PAD)/3 = 97', pamInverted.pam === 97);

const pamBoundary64 = core.evaluateVitalsScores({ pa: '80/56' }); // (80 + 112)/3 = 64
recordExp1('PAM 64 is categorized as low (<65)', pamBoundary64.pam === 64 && pamBoundary64.pamStatus === 'low');

const pamBoundary65 = core.evaluateVitalsScores({ pa: '85/55' }); // (85 + 110)/3 = 65
recordExp1('PAM 65 is categorized as normal (>=65 and <=105)', pamBoundary65.pam === 65 && pamBoundary65.pamStatus === 'normal');

const pamBoundary105 = core.evaluateVitalsScores({ pa: '145/85' }); // (145 + 170)/3 = 105
recordExp1('PAM 105 is categorized as normal', pamBoundary105.pam === 105 && pamBoundary105.pamStatus === 'normal');

const pamBoundary106 = core.evaluateVitalsScores({ pa: '148/85' }); // (148 + 170)/3 = 106
recordExp1('PAM 106 is categorized as high (>105)', pamBoundary106.pam === 106 && pamBoundary106.pamStatus === 'high');

// 1.3 NEWS2 & qSOFA Boundary Conditions
console.log('\n[1.3 NEWS2 & qSOFA Edge Thresholds]');
// Royal College of Physicians NEWS2:
// FR <= 8 (3), 9-11 (1), 12-20 (0), 21-24 (2), >=25 (3)
const newsFr8 = core.evaluateVitalsScores({ fr: 8 });
const newsFr9 = core.evaluateVitalsScores({ fr: 9 });
const newsFr11 = core.evaluateVitalsScores({ fr: 11 });
const newsFr12 = core.evaluateVitalsScores({ fr: 12 });
const newsFr20 = core.evaluateVitalsScores({ fr: 20 });
const newsFr21 = core.evaluateVitalsScores({ fr: 21 });
const newsFr24 = core.evaluateVitalsScores({ fr: 24 });
const newsFr25 = core.evaluateVitalsScores({ fr: 25 });
recordExp1('NEWS2 FR boundaries: 8(3p), 9(1p), 11(1p), 12(0p), 20(0p), 21(2p), 24(2p), 25(3p)',
  newsFr8.news2Score === 3 &&
  newsFr9.news2Score === 1 &&
  newsFr11.news2Score === 1 &&
  newsFr12.news2Score === 0 &&
  newsFr20.news2Score === 0 &&
  newsFr21.news2Score === 2 &&
  newsFr24.news2Score === 2 &&
  newsFr25.news2Score === 3
);

// SatO2 boundaries: <=91 (3), 92-93 (2), 94-95 (1), >=96 (0)
const newsSat91 = core.evaluateVitalsScores({ sato2: 91 });
const newsSat92 = core.evaluateVitalsScores({ sato2: 92 });
const newsSat93 = core.evaluateVitalsScores({ sato2: 93 });
const newsSat94 = core.evaluateVitalsScores({ sato2: 94 });
const newsSat95 = core.evaluateVitalsScores({ sato2: 95 });
const newsSat96 = core.evaluateVitalsScores({ sato2: 96 });
recordExp1('NEWS2 SatO2 boundaries: 91(3p), 92(2p), 93(2p), 94(1p), 95(1p), 96(0p)',
  newsSat91.news2Score === 3 &&
  newsSat92.news2Score === 2 &&
  newsSat93.news2Score === 2 &&
  newsSat94.news2Score === 1 &&
  newsSat95.news2Score === 1 &&
  newsSat96.news2Score === 0
);

// qSOFA logic:
// qSOFA criteria = FR >= 22, PAS <= 100, (and altered mental state GCS < 15)
const qsofa1 = core.evaluateVitalsScores({ fr: 21, pa: '101/70' });
const qsofa2 = core.evaluateVitalsScores({ fr: 22, pa: '101/70' });
const qsofa3 = core.evaluateVitalsScores({ fr: 21, pa: '100/70' });
const qsofa4 = core.evaluateVitalsScores({ fr: 22, pa: '100/70' });
recordExp1('qSOFA score is 0 when FR=21, PAS=101', qsofa1.qsofaScore === 0 && qsofa1.qsofaAlert === false);
recordExp1('qSOFA score is 1 when FR=22, PAS=101', qsofa2.qsofaScore === 1 && qsofa2.qsofaAlert === false);
recordExp1('qSOFA score is 1 when FR=21, PAS=100', qsofa3.qsofaScore === 1 && qsofa3.qsofaAlert === false);
recordExp1('qSOFA score is 2 with alert when FR=22, PAS=100', qsofa4.qsofaScore === 2 && qsofa4.qsofaAlert === true);

// qSOFA Glasgow evaluation
const qsofaGlasgow = core.evaluateVitalsScores({ fr: 20, pa: '120/80', gcs: 14 });
const qsofaGlasgowCombined = core.evaluateVitalsScores({ fr: 22, pa: '100/70', gcs: 14 });
recordExp1('qSOFA evaluates Glasgow/mental state', qsofaGlasgow.qsofaScore === 1 && qsofaGlasgowCombined.qsofaScore === 3, 'qSOFA implementation fails to check GCS < 15');

// 1.4 Drug Allergy Checking & Pharmacological Families
console.log('\n[1.4 Drug Allergy Cross-Checking]');
// Obscure / specific drugs
const obscureDrugs = [
  { allergy: 'Vancomicina', plan: 'Vancomicina 1g IV c/12h', name: 'Vancomicina' },
  { allergy: 'Metronidazol', plan: 'Metronidazol 500mg IV c/8h', name: 'Metronidazol' },
  { allergy: 'Tramadol', plan: 'Tramadol 50mg IV c/8h', name: 'Tramadol' },
  { allergy: 'Paracetamol', plan: 'Paracetamol 1g c/8h', name: 'Paracetamol' },
  { allergy: 'Clindamicina', plan: 'Clindamicina 600mg c/8h', name: 'Clindamicina' }
];

obscureDrugs.forEach(d => {
  const alerts = core.checkMedicationSafety(d.allergy, d.plan);
  if (alerts.length > 0) {
    recordExp1(`Allergy detection for un-cataloged drug: ${d.name}`, true);
  } else {
    recordExp1(`Allergy detection for un-cataloged drug: ${d.name}`, false, `AcheSwift core missed allergy to ${d.name} because it is not in the 5 DRUG_FAMILIES`);
  }
});

// Negation phrases
const negations = [
  'Niega alergias',
  'Alergias negadas',
  'Sin alergias',
  'No refiere',
  'Negados'
];

negations.forEach(neg => {
  // If allergy is negated but plan contains Penicilina, should it trigger? NO!
  const alerts = core.checkMedicationSafety(neg, 'Amoxicilina 500mg');
  const isTriggered = alerts.some(a => a.level === 'critical');
  if (!isTriggered) {
    recordExp1(`Negation phrase: "${neg}" does not trigger false allergy alert`, true);
  } else {
    recordExp1(`Negation phrase: "${neg}" does not trigger false allergy alert`, false, `Triggered alert despite negation`);
  }
});

// AINE duplicity with 2, 3, or 4 NSAIDs
const aine2 = core.checkMedicationSafety('Ninguna', 'Ketorolaco 30mg y Paracetamol 1g y Ibuprofeno 400mg');
recordExp1('NSAID duplicity detected for Ketorolaco + Ibuprofeno', aine2.some(a => a.level === 'warning' && a.title.includes('Duplicidad')));

// -----------------------------------------------------------------------------
// EXPERIMENT 2: AGGRESSIVE MULTI-LINE EMOJI & ICON SCANNER
// -----------------------------------------------------------------------------
console.log('\n--- EXPERIMENT 2: Aggressive Multi-Line Button & Icon Scanner ---');

const strictUnicodeIconRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{2300}-\u{23FF}✓✕✖✗✔🏛🌐⚡📋📌⚙🔒✏💾📄📱☰🔍➕🗑👁🔄⭐🚀💡🔔♻•×＋←→↑↓▲▼◀▶★☆]/u;

function scanAllButtonsForEmojis(dir, label) {
  const hits = [];
  function walk(currentDir) {
    const entries = fs.readdirSync(currentDir);
    for (const entry of entries) {
      if (entry === 'node_modules' || entry === '.git' || entry === '.firebase' || entry === 'test-results' || entry === 'dist') continue;
      const full = path.join(currentDir, entry);
      const stat = fs.statSync(full);
      if (stat.isDirectory()) {
        walk(full);
      } else if (stat.isFile() && /\.(html|js|jsx|ts|tsx)$/i.test(entry)) {
        const content = fs.readFileSync(full, 'utf8');
        
        // Match multi-line <button ...>...</button>
        const btnTagRegex = /<button\b[^>]*>([\s\S]*?)<\/button>/gi;
        let match;
        while ((match = btnTagRegex.exec(content)) !== null) {
          const inner = match[1].replace(/<svg[\s\S]*?<\/svg>/gi, ''); // ignore SVGs
          if (strictUnicodeIconRegex.test(inner)) {
            const line = content.slice(0, match.index).split('\n').length;
            hits.push({
              file: path.relative(dir, full),
              line,
              snippet: inner.trim().slice(0, 80)
            });
          }
        }

        // Match JS string assignments: .textContent = '...', .innerHTML = '...'
        const jsAssignRegex = /(btn\w*|button\w*)\.(textContent|innerHTML|innerText)\s*=\s*(['"`])([\s\S]*?)\3/gi;
        while ((match = jsAssignRegex.exec(content)) !== null) {
          const text = match[4].replace(/<svg[\s\S]*?<\/svg>/gi, '');
          if (strictUnicodeIconRegex.test(text)) {
            const line = content.slice(0, match.index).split('\n').length;
            hits.push({
              file: path.relative(dir, full),
              line,
              snippet: text.trim().slice(0, 80)
            });
          }
        }
      }
    }
  }
  walk(dir);
  return hits;
}

const masterButtonHits = scanAllButtonsForEmojis(masterDir, 'Master');
const replicaButtonHits = scanAllButtonsForEmojis(replicaDir, 'Replica');

console.log(`\nAggressive Multi-Line Scan Results:`);
console.log(`  Master Emoji/Icon Button Hits : ${masterButtonHits.length}`);
console.log(`  Replica Emoji/Icon Button Hits: ${replicaButtonHits.length}`);

if (masterButtonHits.length > 0) {
  console.log('  Master Hits Detail:');
  masterButtonHits.forEach(h => console.log(`    - ${h.file}:${h.line} -> "${h.snippet}"`));
}
if (replicaButtonHits.length > 0) {
  console.log('  Replica Hits Detail:');
  replicaButtonHits.forEach(h => console.log(`    - ${h.file}:${h.line} -> "${h.snippet}"`));
}

results.exp2.masterHits = masterButtonHits;
results.exp2.replicaHits = replicaButtonHits;

// -----------------------------------------------------------------------------
// EXPERIMENT 3: INDEPENDENT FULL-TREE SHA-256 PARITY AUDIT
// -----------------------------------------------------------------------------
console.log('\n--- EXPERIMENT 3: Independent Full-Tree SHA-256 Parity Audit ---');

function sha256(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function getAllFiles(dir, base = '') {
  let list = [];
  const entries = fs.readdirSync(dir);
  for (const entry of entries) {
    if (entry === '.git' || entry === 'node_modules' || entry === '.firebase' || entry === 'test-results') continue;
    const full = path.join(dir, entry);
    const rel = base ? `${base}/${entry}` : entry;
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      list = list.concat(getAllFiles(full, rel));
    } else if (stat.isFile()) {
      list.push(rel);
    }
  }
  return list;
}

const masterFiles = getAllFiles(masterDir);
const replicaFiles = getAllFiles(replicaDir);

results.exp3.masterFiles = masterFiles.length;
results.exp3.replicaFiles = replicaFiles.length;

const onlyInMaster = masterFiles.filter(f => !replicaFiles.includes(f));
const onlyInReplica = replicaFiles.filter(f => !masterFiles.includes(f));
const commonFiles = masterFiles.filter(f => replicaFiles.includes(f));

results.exp3.onlyInMaster = onlyInMaster;
results.exp3.onlyInReplica = onlyInReplica;

console.log(`Total Master files: ${masterFiles.length}`);
console.log(`Total Replica files: ${replicaFiles.length}`);
console.log(`Files present in Master but missing in Replica: ${onlyInMaster.length}`);
console.log(`Files present in Replica but missing in Master: ${onlyInReplica.length}`);
console.log(`Common files to compare: ${commonFiles.length}`);

const parityMismatches = [];
for (const rel of commonFiles) {
  const mPath = path.join(masterDir, rel);
  const rPath = path.join(replicaDir, rel);
  const mHash = sha256(mPath);
  const rHash = sha256(rPath);
  if (mHash !== rHash) {
    parityMismatches.push({
      file: rel,
      masterHash: mHash,
      replicaHash: rHash,
      masterSize: fs.statSync(mPath).size,
      replicaSize: fs.statSync(rPath).size
    });
  }
}

results.exp3.mismatches = parityMismatches;
console.log(`\nSHA-256 Parity Mismatches: ${parityMismatches.length}`);
parityMismatches.forEach(m => {
  console.log(`  ✖ [MISMATCH] ${m.file}`);
  console.log(`      Master : size=${m.masterSize} B | sha256=${m.masterHash}`);
  console.log(`      Replica: size=${m.replicaSize} B | sha256=${m.replicaHash}`);
});

// -----------------------------------------------------------------------------
// EXPERIMENT 4: CIE-10 HEAVY LOAD STRESS & BENCHMARK HARNESS
// -----------------------------------------------------------------------------
console.log('\n--- EXPERIMENT 4: CIE-10 Heavy Load Stress & Benchmark (10,000 queries) ---');

const cieCatalogPath = path.join(masterDir, 'cie10-catalog-es.json');
const cieRaw = JSON.parse(fs.readFileSync(cieCatalogPath, 'utf8'));

function normText(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

const cieIndexed = cieRaw.entries.map(e => ({
  c: e.c,
  n: e.n,
  _nc: normText(e.c),
  _nd: normText(e.n),
  _ncClean: normText(e.c).replace(/[.\-\s]/g, '')
}));

console.log(`Indexed catalog loaded: ${cieIndexed.length} entries.`);

// Corpus of diverse realistic, edge, and adversarial queries
const testQueries = [
  'diabetes', 'diabetes mellitus', 'e11', 'e11.9', 'e119',
  'hipertension', 'hipertensión arterial', 'i10', 'i15',
  'apendicitis', 'k35', 'k35.8', 'apendicitis aguda',
  'fractura', 'fractura de femur', 's72', 's72.0',
  'cefalea', 'g43', 'migraña', 'r51',
  'covid', 'u07', 'u07.1',
  'faringitis', 'j02', 'j02.9',
  'infeccion de vias urinarias', 'n39.0',
  'gastroenteritis', 'a09',
  'embarazo', 'o80', 'parto unico espontaneo',
  'chikungunya', 'a92.0',
  'leishmaniasis', 'b55',
  'kwashiorkor', 'e40',
  'feocromocitoma', 'c74.0',
  'wolf-hirschhorn',
  'cancer de mama', 'c50', 'tumor maligno',
  'insuficiencia renal', 'n18', 'n18.5',
  // Edge cases & stress
  'a', 'e', 'm', '1', '9',
  'xyz_no_match_query_123',
  '   ',
  "'; DROP TABLE cie10; --",
  '<script>alert("xss")</script>',
  '!!!###$$$%%%^^^&&&***',
  'ñandú', 'otorrinolaringología'
];

const TOTAL_ITERATIONS = 10000;
const latencies = [];
let totalMatches = 0;

console.log(`Executing ${TOTAL_ITERATIONS} queries in tight benchmarking harness...`);
const tStartBenchmark = performance.now();

for (let i = 0; i < TOTAL_ITERATIONS; i++) {
  const query = testQueries[i % testQueries.length];
  const nq = normText(query).trim();
  const nqClean = nq.replace(/[.\-\s]/g, '');

  const t0 = performance.now();
  let matches = [];
  if (nq.length > 0) {
    matches = cieIndexed.filter(x => 
      x._nc === nq || 
      x._ncClean === nqClean || 
      x._nd.includes(nq)
    ).slice(0, 50);
  }
  const dt = performance.now() - t0;
  latencies.push(dt);
  totalMatches += matches.length;
}

const tTotalBenchmark = performance.now() - tStartBenchmark;
latencies.sort((a, b) => a - b);

const sumLatencies = latencies.reduce((a, b) => a + b, 0);
const avgLatency = sumLatencies / latencies.length;
const p50 = latencies[Math.floor(latencies.length * 0.50)];
const p90 = latencies[Math.floor(latencies.length * 0.90)];
const p95 = latencies[Math.floor(latencies.length * 0.95)];
const p99 = latencies[Math.floor(latencies.length * 0.99)];
const maxLatency = latencies[latencies.length - 1];

results.exp4.totalQueries = TOTAL_ITERATIONS;
results.exp4.avgMs = Math.round(avgLatency * 1000) / 1000;
results.exp4.p50Ms = Math.round(p50 * 1000) / 1000;
results.exp4.p90Ms = Math.round(p90 * 1000) / 1000;
results.exp4.p95Ms = Math.round(p95 * 1000) / 1000;
results.exp4.p99Ms = Math.round(p99 * 1000) / 1000;
results.exp4.maxMs = Math.round(maxLatency * 1000) / 1000;
results.exp4.passedSub10ms = p99 < 10.0;

console.log(`\nBenchmark Results (${TOTAL_ITERATIONS} queries in ${tTotalBenchmark.toFixed(1)}ms):`);
console.log(`  Throughput: ${Math.round((TOTAL_ITERATIONS / (tTotalBenchmark / 1000)))} queries/sec`);
console.log(`  Average Latency: ${results.exp4.avgMs} ms`);
console.log(`  p50 (Median)   : ${results.exp4.p50Ms} ms`);
console.log(`  p90 Latency    : ${results.exp4.p90Ms} ms`);
console.log(`  p95 Latency    : ${results.exp4.p95Ms} ms`);
console.log(`  p99 Latency    : ${results.exp4.p99Ms} ms`);
console.log(`  Max Latency    : ${results.exp4.maxMs} ms`);
console.log(`  Sub-10ms Target: ${results.exp4.passedSub10ms ? 'PASSED (p99 < 10ms)' : 'FAILED'}`);

console.log('\n================================================================');
console.log('  EMPIRICAL CHALLENGER EXPERIMENTS COMPLETE                     ');
console.log('================================================================');
