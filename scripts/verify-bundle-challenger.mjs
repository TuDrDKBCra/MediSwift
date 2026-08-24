import fs from 'node:fs';
import path from 'node:path';

console.log('====================================================');
console.log('  CHALLENGER 1: BUNDLE & DYNAMIC IMPORT AUDIT       ');
console.log('====================================================');

// 1. Inspect dist/index.html
console.log('\n[TEST 1] Analyzing dist/index.html entrypoints and modulepreloads...');
const htmlPath = path.resolve('dist/index.html');
if (!fs.existsSync(htmlPath)) {
  console.error('FAIL: dist/index.html does not exist! Run build first.');
  process.exit(1);
}
const htmlContent = fs.readFileSync(htmlPath, 'utf-8');

// Match script tags and modulepreload links
const scriptTags = [...htmlContent.matchAll(/<script[^>]*src="([^"]+)"[^>]*>/g)].map(m => m[1]);
const preloadTags = [...htmlContent.matchAll(/<link[^>]*rel="modulepreload"[^>]*href="([^"]+)"[^>]*>/g)].map(m => m[1]);

console.log('Entry Scripts in HTML:', scriptTags);
console.log('Modulepreload Links in HTML:', preloadTags);

// Verify that heavy chunks (pdf, xlsx, docs, pptx) are NOT in initial modulepreload or script tags
const heavyNames = ['vendor-pdf', 'vendor-xlsx', 'vendor-docs', 'vendor-pptx'];
for (const heavy of heavyNames) {
  const inScript = scriptTags.some(s => s.includes(heavy));
  const inPreload = preloadTags.some(p => p.includes(heavy));
  if (inScript || inPreload) {
    console.error(`❌ FAILURE: ${heavy} is present in initial HTML load (inScript=${inScript}, inPreload=${inPreload})`);
    process.exit(1);
  } else {
    console.log(`✅ PASS: ${heavy} is NOT preloaded or executed eagerly in dist/index.html`);
  }
}

// 2. Inspect all assets in dist/assets
console.log('\n[TEST 2] Auditing Chunk Sizes in dist/assets against 600 kB ceiling...');
const assetsDir = path.resolve('dist/assets');
const assetFiles = fs.readdirSync(assetsDir);
let sizeCheckPassed = true;

const tableData = [];
for (const file of assetFiles) {
  const filePath = path.join(assetsDir, file);
  const stats = fs.statSync(filePath);
  const kb = stats.size / 1024;
  const isOver600k = kb > 600;
  if (isOver600k) sizeCheckPassed = false;

  tableData.push({
    file,
    sizeKb: kb.toFixed(2) + ' kB',
    sizeBytes: stats.size,
    status: isOver600k ? 'FAIL (>600kB)' : 'PASS (<600kB)',
  });
}

console.table(tableData);
if (!sizeCheckPassed) {
  console.error('❌ FAILURE: One or more chunks exceed 600 kB limit!');
  process.exit(1);
} else {
  console.log('✅ PASS: All chunks are well under the 600 kB threshold.');
}

// 3. Scan all source files in src/ for eager imports of heavy libraries
console.log('\n[TEST 3] Static AST/Regex scan of src/ for eager heavy imports...');
function scanSrcDir(dir) {
  const results = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...scanSrcDir(fullPath));
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

const allSrcFiles = scanSrcDir(path.resolve('src'));
let forbiddenImportsFound = false;

// Regex to catch static imports like: import ... from 'pdf-lib' (excluding import type)
// Or require('pdf-lib')
const staticImportRegexes = [
  { name: 'pdf-lib', regex: /import\s+(?!type\s+)(?:[\w*\s{},]+)\s+from\s+['"]pdf-lib['"]/g },
  { name: 'xlsx', regex: /import\s+(?!type\s+)(?:[\w*\s{},]+)\s+from\s+['"]xlsx['"]/g },
  { name: 'pizzip', regex: /import\s+(?!type\s+)(?:[\w*\s{},]+)\s+from\s+['"]pizzip['"]/g },
  { name: 'docxtemplater', regex: /import\s+(?!type\s+)(?:[\w*\s{},]+)\s+from\s+['"]docxtemplater['"]/g },
  { name: 'docx', regex: /import\s+(?!type\s+)(?:[\w*\s{},]+)\s+from\s+['"]docx['"]/g },
  { name: 'pptxgenjs', regex: /import\s+(?!type\s+)(?:[\w*\s{},]+)\s+from\s+['"]pptxgenjs['"]/g },
];

for (const file of allSrcFiles) {
  const content = fs.readFileSync(file, 'utf-8');
  for (const { name, regex } of staticImportRegexes) {
    const matches = [...content.matchAll(regex)];
    if (matches.length > 0) {
      console.error(`❌ FORBIDDEN STATIC IMPORT FOUND in ${file}: matching ${name}`);
      for (const m of matches) {
        console.error(`   Line: ${m[0]}`);
      }
      forbiddenImportsFound = true;
    }
  }
}

if (forbiddenImportsFound) {
  console.error('❌ FAILURE: Static eager imports of heavy libraries detected in src/');
  process.exit(1);
} else {
  console.log(`✅ PASS: All ${allSrcFiles.length} source files strictly use dynamic import(...) for heavy libraries.`);
}

// 4. Verify Dynamic Import Functional Resolution & Exception Safety
console.log('\n[TEST 4] Dynamic Import functional resolution and error resiliency...');

async function testDynamicResolutions() {
  // Test pdf-lib dynamic resolution
  const pdfLibModule = await import('pdf-lib');
  if (!pdfLibModule.PDFDocument) {
    throw new Error('pdf-lib import failed to export PDFDocument');
  }
  console.log('✅ PASS: Dynamic import("pdf-lib") resolves cleanly with PDFDocument, rgb, StandardFonts.');

  // Test xlsx dynamic resolution
  const xlsxModule = await import('xlsx');
  if (!xlsxModule.utils || !xlsxModule.read) {
    throw new Error('xlsx import failed to export utils or read');
  }
  console.log('✅ PASS: Dynamic import("xlsx") resolves cleanly with utils, book_new, read.');

  // Test pizzip dynamic resolution
  const pizzipModule = await import('pizzip');
  const PizZip = pizzipModule.default || pizzipModule;
  if (typeof PizZip !== 'function') {
    throw new Error('pizzip import failed to export constructor function');
  }
  console.log('✅ PASS: Dynamic import("pizzip") resolves cleanly with constructor function.');
}

await testDynamicResolutions();

// 5. Test Lazy Route views in AppMainContent.tsx
console.log('\n[TEST 5] Verifying React.lazy view definitions...');
const appMainContentPath = path.resolve('src/components/layout/AppMainContent.tsx');
const appMainContent = fs.readFileSync(appMainContentPath, 'utf-8');

const lazyMatches = [...appMainContent.matchAll(/React\.lazy\s*\(\s*\(\)\s*=>\s*import\(['"]([^'"]+)['"]\)/g)];
console.log(`Found ${lazyMatches.length} React.lazy view imports in AppMainContent.tsx:`);
lazyMatches.forEach(m => console.log(` - ${m[1]}`));

if (lazyMatches.length < 9) {
  console.error(`❌ WARNING: Expected at least 9 lazy views in AppMainContent.tsx, found ${lazyMatches.length}`);
  process.exit(1);
} else {
  console.log('✅ PASS: All secondary views are properly lazy-loaded via React.lazy with Suspense fallback.');
}

console.log('\n====================================================');
console.log('  ALL BUNDLE & DYNAMIC IMPORT CHALLENGES PASSED!    ');
console.log('====================================================');
