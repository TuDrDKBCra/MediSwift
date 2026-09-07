import fs from 'fs';
import path from 'path';

const SRC_DIR = path.resolve('src');

// Regex targeting NOM 004, NOM 024, Norma Oficial, apego a la nom, etc.
const TARGET_REGEX = /(?:n[oóò]m[\s\-_.:/]*(?:0*4\b|0*24\b)|norma[\s\-_]+oficial|apego\s+(?:a\s+)?(?:la\s+)?n[oóò]m|004-ssa3|024-ssa3)/i;

function walkDir(dir) {
  let files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files = files.concat(walkDir(full));
    } else if (['.tsx', '.ts', '.jsx', '.js', '.json', '.css', '.html'].includes(path.extname(entry.name))) {
      files.push(full);
    }
  }
  return files;
}

const files = walkDir(SRC_DIR);
const classified = [];

for (const file of files) {
  const rel = path.relative(process.cwd(), file).replace(/\\/g, '/');
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    if (TARGET_REGEX.test(line)) {
      const trimmed = line.trim();
      let category = 'UNKNOWN';
      let isUserVisible = false;

      if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*') || trimmed.startsWith('{/*')) {
        category = 'COMMENT';
      } else if (trimmed.startsWith('import ') || trimmed.startsWith('export type ') || trimmed.startsWith('export *')) {
        category = 'IMPORT_EXPORT';
      } else if (/^(?:export\s+)?(?:interface|type)\s+/.test(trimmed)) {
        category = 'TYPE_DECLARATION';
      } else if (/(?:historiaClinicaNom004|somatometriaNom004|somatometriaInfo|nom004ScoreTotal|nom004ScorePromedio)/.test(trimmed)) {
        category = 'DATA_MODEL_OR_METRIC_PROP';
      } else if (/^\s*nom004:\s*['"](?:read|write|admin)['"],?/.test(trimmed) || /^\s*['"]nom004['"],?/.test(trimmed)) {
        category = 'RBAC_PERMISSION_KEY';
      } else if (/^\s*id:\s*['"]nom004['"],?/.test(trimmed) || /^\s*iconKey:\s*['"]nom004['"],?/.test(trimmed) || /^\s*nom004:\s*ClipboardList,?/.test(trimmed)) {
        category = 'INTERNAL_CATALOG_ROUTING_KEY';
      } else if (/activeTab\s*===?\s*['"]nom004['"]/.test(trimmed) || /tab:\s*['"]nota['"]\s*\|\s*['"]nom004['"]/.test(trimmed) || /showNom024Modal/.test(trimmed) || /<Nom024PrintModal/.test(trimmed)) {
        category = 'INTERNAL_UI_STATE_KEY';
      } else if (/function\s+acheSwiftToNom004/.test(trimmed) || /acheSwiftToNom004\(/.test(trimmed) || /mergeNom004\(/.test(trimmed)) {
        category = 'INTERNAL_ADAPTER_FUNCTION';
      } else {
        // Potential leak?
        category = 'SUSPICIOUS_UNCLASSIFIED';
        isUserVisible = true;
      }

      classified.push({
        file: rel,
        line: idx + 1,
        code: trimmed,
        category,
        isUserVisible
      });
    }
  }
}

console.log(`Total occurrences of NOM 004/024 patterns in src/: ${classified.length}`);
const counts = {};
for (const c of classified) {
  counts[c.category] = (counts[c.category] || 0) + 1;
}
console.log('Breakdown by category:', counts);

const suspicious = classified.filter(c => c.isUserVisible);
console.log(`User-visible violations: ${suspicious.length}`);

if (suspicious.length > 0) {
  console.log('\nSUSPICIOUS ENTRIES:');
  for (const s of suspicious) {
    console.log(`❌ ${s.file}:${s.line} [${s.category}]`);
    console.log(`   ${s.code}\n`);
  }
} else {
  console.log('✅ ALL occurrences in src/ are 100% internal identifiers, types, or comments.');
}
