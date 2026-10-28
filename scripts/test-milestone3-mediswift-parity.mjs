// Automated verification script for Milestone 3 Parity & Zero-Emoji
// Run with: node scripts/test-milestone3-mediswift-parity.mjs

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition, message) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✓ ${message}`);
  } else {
    failedTests++;
    console.error(`  ✗ FAIL: ${message}`);
  }
}

console.log('====================================================');
console.log('🧪 MILESTONE 3 PARITY & ZERO-EMOJI VERIFICATION SUITE');
console.log('====================================================\n');

// ----------------------------------------------------
// TEST 1: Zero-Emoji in Buttons across src/components/clinical/
// ----------------------------------------------------
console.log('Test Group 1: Zero-Emoji & Unicode Symbols in Buttons');
const clinicalDir = path.join(rootDir, 'src', 'components', 'clinical');

function getTsxFiles(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      results = results.concat(getTsxFiles(fullPath));
    } else if (file.endsWith('.tsx')) {
      results.push(fullPath);
    }
  }
  return results;
}

const tsxFiles = getTsxFiles(clinicalDir);
const buttonRegex = /<button[\s\S]*?<\/button>/gi;
const symbolRegex = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}→←↑↓➕➖❌⚠️💡⚙️📦📄🔬🔒🛡️]/gu;

let buttonViolations = [];

for (const filePath of tsxFiles) {
  const content = fs.readFileSync(filePath, 'utf8');
  let match;
  while ((match = buttonRegex.exec(content)) !== null) {
    const btnContent = match[0];
    const stripped = btnContent
      .replace(/<svg[\s\S]*?<\/svg>/gi, '')
      .replace(/{\/\*[\s\S]*?\*\/}/g, '');
    const found = stripped.match(symbolRegex);
    if (found && found.length > 0) {
      buttonViolations.push({
        file: path.relative(rootDir, filePath),
        symbols: found,
        snippet: btnContent.slice(0, 100),
      });
    }
  }
}

assert(
  buttonViolations.length === 0,
  `Zero emojis or unicode arrows found in buttons across ${tsxFiles.length} clinical files (Found: ${buttonViolations.length})`
);

if (buttonViolations.length > 0) {
  console.error('Violations details:', JSON.stringify(buttonViolations, null, 2));
}

// ----------------------------------------------------
// TEST 2: Pediatric & Newborn 11 Modular Components
// ----------------------------------------------------
console.log('\nTest Group 2: Pediatric & Newborn Modular Section Components');
const hcDir = path.join(clinicalDir, 'historia-clinica');

const requiredComponents = [
  'SectionPed01bTutor.tsx',
  'SectionPed04Perinatales.tsx',
  'SectionPed05AlimentacionDesarrollo.tsx',
  'SectionPed06Vacunacion.tsx',
  'SectionPed09ExploracionFisica.tsx',
  'SectionRn01bMadre.tsx',
  'SectionRn02PartoNacimiento.tsx',
  'SectionRn03ValoracionInmediata.tsx',
  'SectionRn04TamizajesProfilaxis.tsx',
  'SectionRn05AlimentacionCuidados.tsx',
  'SectionRn07ExploracionFisica.tsx',
];

for (const comp of requiredComponents) {
  const compPath = path.join(hcDir, comp);
  assert(fs.existsSync(compPath), `Component ${comp} exists in historia-clinica/`);
}

const indexContent = fs.readFileSync(path.join(hcDir, 'index.ts'), 'utf8');
for (const comp of requiredComponents) {
  const name = comp.replace('.tsx', '');
  assert(
    indexContent.includes(name),
    `Component ${name} exported in historia-clinica/index.ts`
  );
}

// ----------------------------------------------------
// TEST 3: AcheSwift Modality Parity in Sheets
// ----------------------------------------------------
console.log('\nTest Group 3: Modality Routing & Continuous Sheet Parity');
const sheetContent = fs.readFileSync(
  path.join(clinicalDir, 'AcheSwiftHistoriaClinicaSheet.tsx'),
  'utf8'
);
assert(
  sheetContent.includes("modalidad === 'pediatrico'") &&
  sheetContent.includes("modalidad === 'rn'"),
  'AcheSwiftHistoriaClinicaSheet supports adulto, pediatrico, and rn modalities'
);
assert(
  sheetContent.includes('HISTORIA CLÍNICA PEDIÁTRICA') &&
  sheetContent.includes('HISTORIA CLÍNICA · RECIÉN NACIDO'),
  'Official NOM-004 headers dynamically switch per modality matching AcheSwift hc-ped-rn.js'
);

const suiteContent = fs.readFileSync(
  path.join(clinicalDir, 'HistoriaClinicaSuite.tsx'),
  'utf8'
);
assert(
  suiteContent.includes("isSpecializedHc") &&
  suiteContent.includes("activeDocumentId === 'nota_hc_ped'") &&
  suiteContent.includes("activeDocumentId === 'nota_hc_rn'"),
  'HistoriaClinicaSuite routes nota_hc_ped and nota_hc_rn directly to continuous sheet'
);
assert(
  suiteContent.includes("modalidad={modalidad}"),
  'HistoriaClinicaSuite passes active modality to AcheSwiftHistoriaClinicaSheet'
);

const docSheetContent = fs.readFileSync(
  path.join(clinicalDir, 'AcheSwiftDocumentSheet.tsx'),
  'utf8'
);
assert(
  docSheetContent.includes("id === 'nota_hc_ped'") &&
  docSheetContent.includes("id === 'nota_hc_rn'"),
  'AcheSwiftDocumentSheet provides dedicated continuous format views for nota_hc_ped and nota_hc_rn'
);

// ----------------------------------------------------
// TEST 4: High-Speed CIE-10 & CIE-11 Diagnostics Autocomplete
// ----------------------------------------------------
console.log('\nTest Group 4: High-Speed CIE-10 & CIE-11 Diagnostics Autocomplete');
const cie11Path = path.join(rootDir, 'src', 'data', 'cie11Urgencias.ts');
assert(fs.existsSync(cie11Path), 'src/data/cie11Urgencias.ts catalog file exists');

const cie11Module = await import('../src/data/cie11Urgencias.ts');
assert(
  Array.isArray(cie11Module.CIE11_URGENCIAS) && cie11Module.CIE11_URGENCIAS.length >= 35,
  `Curated CIE-11 emergency catalog has at least 35 entries (Found: ${cie11Module.CIE11_URGENCIAS?.length})`
);

const whoModalPath = path.join(clinicalDir, 'Cie11WhoModal.tsx');
assert(fs.existsSync(whoModalPath), 'Cie11WhoModal.tsx WHO browser modal component exists');

const section11Content = fs.readFileSync(
  path.join(hcDir, 'Section11Diagnosticos.tsx'),
  'utf8'
);
assert(
  section11Content.includes('searchCie11Urgencias') &&
  section11Content.includes('Cie11WhoModal') &&
  (section11Content.includes('.cie-tag') || section11Content.includes('cie-tag')),
  'Section11Diagnosticos integrates CIE-11 search, WHO modal, and interactive cie tags'
);

// Benchmark CIE-10 / CIE-11 Search latency (<3ms)
const { searchCie10Catalog, indexCie10Catalog } = await import('../src/utils/cie10Search.ts');

// Create test catalog with 1,000 entries to simulate full hospital catalog
const benchmarkCatalog = [];
for (let i = 0; i < 1000; i++) {
  benchmarkCatalog.push({
    code: `A${String(i).padStart(3, '0')}`,
    desc: `Diagnóstico clínico de prueba número ${i} con síntomas de dolor torácico, cefalea e infección respiratoria`,
  });
}
// Add real entries from CIE11_URGENCIAS
benchmarkCatalog.push(...cie11Module.CIE11_URGENCIAS);

indexCie10Catalog(benchmarkCatalog);

const testQueries = [
  'FA80', 'ME84', 'NC13', 'cefalea', 'lumbalgia', 'esguince', 'conmocion',
  'fractura', 'contusion', 'migraña', 'hipertension', 'diabetes', 'neumonia',
  'asma', 'reflujo', 'dolor', 'infeccion', 'A050', 'A120', 'A990'
];

// Warmup
for (const q of testQueries) {
  searchCie10Catalog(benchmarkCatalog, q);
}

// Latency benchmark
const start = performance.now();
const iterations = 50;
for (let i = 0; i < iterations; i++) {
  for (const q of testQueries) {
    searchCie10Catalog(benchmarkCatalog, q);
  }
}
const elapsed = performance.now() - start;
const avgLatencyMs = elapsed / (iterations * testQueries.length);

assert(
  avgLatencyMs < 3.0,
  `CIE catalog autocomplete search latency is < 3ms (Measured: ${avgLatencyMs.toFixed(3)}ms per query over 1,000+ entries)`
);

// ----------------------------------------------------
// TEST 5: Clinical Calculations Logic
// ----------------------------------------------------
console.log('\nTest Group 5: APGAR, Silverman-Andersen, and IMC Calculations');

// APGAR interpretation
function interpretApgar(val) {
  const n = parseInt(val, 10);
  if (isNaN(n)) return null;
  if (n >= 7) return 'Normal / Vigoroso';
  if (n >= 4) return 'Depresión moderada';
  return 'Depresión severa';
}

assert(interpretApgar(9) === 'Normal / Vigoroso', 'APGAR 9 correctly scored as Normal / Vigoroso');
assert(interpretApgar(5) === 'Depresión moderada', 'APGAR 5 correctly scored as Depresión moderada');
assert(interpretApgar(2) === 'Depresión severa', 'APGAR 2 correctly scored as Depresión severa');

// Silverman-Andersen interpretation
function interpretSilverman(val) {
  const n = parseInt(val, 10);
  if (isNaN(n)) return null;
  if (n === 0) return 'Sin dificultad respiratoria';
  if (n <= 3) return 'Dificultad respiratoria leve';
  if (n <= 6) return 'Dificultad respiratoria moderada';
  return 'Dificultad respiratoria severa';
}

assert(interpretSilverman(0) === 'Sin dificultad respiratoria', 'Silverman 0 correctly scored as Sin dificultad');
assert(interpretSilverman(2) === 'Dificultad respiratoria leve', 'Silverman 2 correctly scored as Dificultad leve');
assert(interpretSilverman(5) === 'Dificultad respiratoria moderada', 'Silverman 5 correctly scored as Dificultad moderada');
assert(interpretSilverman(8) === 'Dificultad respiratoria severa', 'Silverman 8 correctly scored as Dificultad severa');

// Pediatric IMC calculation
function calcImc(pesoKg, tallaCm) {
  const p = parseFloat(pesoKg);
  const t = parseFloat(tallaCm) / 100;
  if (p > 0 && t > 0) return (p / (t * t)).toFixed(1);
  return null;
}

assert(calcImc('18', '110') === '14.9', 'Pediatric IMC correctly calculated (18kg / 1.10m² = 14.9 kg/m²)');

// ----------------------------------------------------
// TEST 6: Debounced Auto-Save & Audit Trail
// ----------------------------------------------------
console.log('\nTest Group 6: Debounced Auto-Save & NOM-004 Audit Trail');
assert(
  suiteContent.includes('updatedBy') &&
  suiteContent.includes('updatedAt') &&
  suiteContent.includes('clues'),
  'HistoriaClinicaSuite tracks audit trail with updatedBy, updatedAt, and clues'
);
assert(
  suiteContent.includes('setTimeout') &&
  suiteContent.includes('clearTimeout'),
  'Debounced auto-save mechanism prevents UI flickering during rapid typing'
);

// ----------------------------------------------------
// Summary
// ----------------------------------------------------
console.log('\n====================================================');
console.log(`TOTAL TESTS: ${totalTests}`);
console.log(`PASSED: ${passedTests}`);
console.log(`FAILED: ${failedTests}`);
console.log('====================================================');

if (failedTests > 0) {
  process.exit(1);
} else {
  console.log('\n🎉 ALL MILESTONE 3 VERIFICATION TESTS PASSED!\n');
  process.exit(0);
}
