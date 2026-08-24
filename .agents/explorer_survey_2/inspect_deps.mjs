import fs from 'node:fs';
import path from 'node:path';

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const full = path.join(dir, file);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      results = results.concat(walk(full));
    } else if (file.endsWith('.ts') || file.endsWith('.tsx') || file.endsWith('.js') || file.endsWith('.mjs')) {
      results.push(full);
    }
  }
  return results;
}

const files = walk('./src');
const packageJson = JSON.parse(fs.readFileSync('./package.json', 'utf8'));

console.log('--- PACKAGE.JSON DEPENDENCIES ---');
console.log(Object.keys(packageJson.dependencies || {}));

console.log('\n--- SCANNING IMPORT STATEMENTS IN SRC ---');
const importedPackages = new Set();
const importMap = {};

const importRegex = /import\s+(?:(?:[\w*\s{},]*)\s+from\s+)?['"]([^'"]+)['"]/g;
const dynamicImportRegex = /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

for (const file of files) {
  const content = fs.readFileSync(file, 'utf8');
  let match;
  while ((match = importRegex.exec(content)) !== null) {
    const specifier = match[1];
    if (!specifier.startsWith('.') && !specifier.startsWith('/')) {
      const pkg = specifier.startsWith('@') ? specifier.split('/').slice(0, 2).join('/') : specifier.split('/')[0];
      importedPackages.add(pkg);
      if (!importMap[pkg]) importMap[pkg] = [];
      importMap[pkg].push({ file: file.replace(/\\/g, '/'), specifier, raw: match[0] });
    }
  }
  while ((match = dynamicImportRegex.exec(content)) !== null) {
    const specifier = match[1];
    if (!specifier.startsWith('.') && !specifier.startsWith('/')) {
      const pkg = specifier.startsWith('@') ? specifier.split('/').slice(0, 2).join('/') : specifier.split('/')[0];
      importedPackages.add(pkg);
      if (!importMap[pkg]) importMap[pkg] = [];
      importMap[pkg].push({ file: file.replace(/\\/g, '/'), specifier, raw: match[0], dynamic: true });
    }
  }
}

console.log('\n--- ALL THIRD-PARTY PACKAGES IMPORTED IN SRC/ ---');
console.log(Array.from(importedPackages).sort());

console.log('\n--- DETAILED USAGES PER PACKAGE ---');
for (const pkg of Object.keys(importMap).sort()) {
  console.log(`\nPackage: ${pkg} (${importMap[pkg].length} call sites)`);
  for (const call of importMap[pkg]) {
    console.log(`  - [${call.file}] ${call.raw} ${call.dynamic ? '(DYNAMIC)' : '(STATIC)'}`);
  }
}

console.log('\n--- UNUSED DEPENDENCIES IN PACKAGE.JSON ---');
for (const dep of Object.keys(packageJson.dependencies || {})) {
  if (!importedPackages.has(dep)) {
    console.log(`  UNUSED IN SRC: ${dep}`);
  }
}
