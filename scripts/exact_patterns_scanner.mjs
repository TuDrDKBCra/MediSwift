import fs from 'fs';
import path from 'path';

const SRC_DIR = path.resolve('src');

const EXACT_PATTERNS = [
  "NOM 004", "NOM004", "NOM-004", "NOM_004",
  "NOM 024", "NOM024", "NOM-024", "NOM_024",
  "Norma Oficial", "apego a la nom", "apego a nom"
];

function walkDir(dir) {
  let files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files = files.concat(walkDir(full));
    } else if (['.tsx', '.ts', '.jsx', '.js', '.json', '.html'].includes(path.extname(entry.name))) {
      files.push(full);
    }
  }
  return files;
}

const files = walkDir(SRC_DIR);
console.log(`Checking ${files.length} files in src/ for EXACT string literal matches...`);

const matches = [];

for (const file of files) {
  const rel = path.relative(process.cwd(), file).replace(/\\/g, '/');
  const content = fs.readFileSync(file, 'utf8');
  const lines = content.split(/\r?\n/);

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    for (const pat of EXACT_PATTERNS) {
      // Case insensitive check
      const re = new RegExp(pat.replace(/\s+/g, '\\s+'), 'i');
      if (re.test(line)) {
        // Is it inside a string literal or JSX text?
        matches.push({
          file: rel,
          line: idx + 1,
          pattern: pat,
          snippet: line.trim()
        });
      }
    }
  }
}

console.log(`\nMatches found: ${matches.length}`);
for (const m of matches) {
  console.log(`- ${m.file}:${m.line} [Pattern: "${m.pattern}"]`);
  console.log(`    ${m.snippet}`);
}
